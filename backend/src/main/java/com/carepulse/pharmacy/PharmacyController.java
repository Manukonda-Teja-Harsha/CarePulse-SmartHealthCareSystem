package com.carepulse.pharmacy;

import com.carepulse.auth.User;
import com.carepulse.config.ReferenceCache;
import com.carepulse.realtime.SseHub;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class PharmacyController {
    private final PrescriptionRepository prescriptions;
    private final PharmacyOrderRepository orders;
    private final InvoiceRepository invoices;
    private final NotificationRepository notifications;
    private final ReferenceCache cache;
    private final SseHub sseHub;

    public PharmacyController(
            PrescriptionRepository prescriptions,
            PharmacyOrderRepository orders,
            InvoiceRepository invoices,
            NotificationRepository notifications,
            ReferenceCache cache,
            SseHub sseHub
    ) {
        this.prescriptions = prescriptions;
        this.orders = orders;
        this.invoices = invoices;
        this.notifications = notifications;
        this.cache = cache;
        this.sseHub = sseHub;
    }

    public record CreateRxRequest(
            @NotNull Long patientId,
            @NotBlank String medicine,
            String dosage,
            String frequency,
            String duration,
            String notes
    ) {}

    public record DispenseRequest(String batchNumber, Integer quantity, BigDecimal unitPriceInr) {}

    @GetMapping("/prescriptions")
    public List<Prescription> listRx(Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();
        return switch (role) {
            case "ROLE_PATIENT" -> prescriptions.findByPatientIdOrderByCreatedAtDesc(uid);
            case "ROLE_DOCTOR" -> prescriptions.findByDoctorIdOrderByCreatedAtDesc(uid);
            default -> prescriptions.findAll();
        };
    }

    @PostMapping("/prescriptions")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Prescription createRx(@Valid @RequestBody CreateRxRequest req, Authentication auth) {
        Long doctorId = (Long) auth.getPrincipal();
        String qrCode = "RX-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();

        Prescription rx = new Prescription();
        rx.setPatientId(req.patientId());
        rx.setDoctorId(doctorId);
        rx.setMedicine(req.medicine().trim());
        rx.setDosage(req.dosage());
        rx.setFrequency(req.frequency());
        rx.setDuration(req.duration());
        rx.setNotes(req.notes());
        rx.setVerificationCode(qrCode);
        rx.setDispenseStatus("PENDING");
        rx = prescriptions.save(rx);

        PharmacyOrder order = new PharmacyOrder();
        order.setPrescriptionId(rx.getId());
        order.setStatus("PENDING");
        order.setQuantity(30);
        order.setUnitPriceInr(BigDecimal.valueOf(12.00));
        orders.save(order);

        notifyUser(req.patientId(), "New Prescription Issued",
                "Dr. prescribed " + rx.getMedicine() + ". Sent to Hospital Pharmacy.");
        sseHub.broadcast("PRESCRIPTION_CREATED", Map.of("prescriptionId", rx.getId(), "verificationCode", qrCode));
        return rx;
    }

    @GetMapping("/pharmacy/orders")
    @PreAuthorize("hasAnyRole('ADMIN','DOCTOR','RECEPTIONIST')")
    public List<Map<String, Object>> listOrders() {
        Map<Long, User> userCache = cache.getUserMap();
        List<PharmacyOrder> allOrders = orders.findAllByOrderByIdDesc();
        Set<Long> rxIds = new HashSet<>();
        for (PharmacyOrder o : allOrders) rxIds.add(o.getPrescriptionId());
        Map<Long, Prescription> rxCache = new HashMap<>();
        prescriptions.findAllById(rxIds).forEach(r -> rxCache.put(r.getId(), r));

        return allOrders.stream().map(o -> {
            Prescription rx = rxCache.get(o.getPrescriptionId());
            User p = rx != null ? userCache.get(rx.getPatientId()) : null;
            User d = rx != null ? userCache.get(rx.getDoctorId()) : null;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", o.getId());
            m.put("prescriptionId", o.getPrescriptionId());
            m.put("status", o.getStatus());
            m.put("batchNumber", o.getBatchNumber());
            m.put("quantity", o.getQuantity());
            m.put("unitPriceInr", o.getUnitPriceInr());
            m.put("dispensedAt", o.getDispensedAt());
            if (rx != null) {
                m.put("medicine", rx.getMedicine());
                m.put("dosage", rx.getDosage());
                m.put("verificationCode", rx.getVerificationCode());
                m.put("patientName", p != null ? p.getName() : "Patient");
                m.put("doctorName", d != null ? d.getName() : "Doctor");
            }
            return m;
        }).toList();
    }

    /**
     * ACID closed-loop dispense:
     * Updates order -> marks prescription DISPENSED -> auto-generates INR invoice (70% insurance split)
     * -> notifies Patient & Doctor -> pushes live SSE event.
     */
    @PostMapping("/pharmacy/orders/{orderId}/dispense")
    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public Map<String, Object> dispense(@PathVariable Long orderId, @RequestBody(required = false) DispenseRequest req) {
        PharmacyOrder order = orders.findById(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Pharmacy order not found."));
        if ("DISPENSED".equals(order.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Order already dispensed.");
        }
        Prescription rx = prescriptions.findById(order.getPrescriptionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Linked prescription not found."));

        int qty = req != null && req.quantity() != null && req.quantity() > 0 ? req.quantity() : order.getQuantity();
        BigDecimal unit = req != null && req.unitPriceInr() != null && req.unitPriceInr().compareTo(BigDecimal.ZERO) > 0
                ? req.unitPriceInr() : order.getUnitPriceInr();
        String batch = req != null && req.batchNumber() != null && !req.batchNumber().isBlank()
                ? req.batchNumber().trim() : "CP-" + (2500 + orderId);

        order.setStatus("DISPENSED");
        order.setBatchNumber(batch);
        order.setQuantity(qty);
        order.setUnitPriceInr(unit);
        order.setDispensedAt(Instant.now());
        orders.save(order);

        rx.setDispenseStatus("DISPENSED");
        prescriptions.save(rx);

        BigDecimal total = unit.multiply(BigDecimal.valueOf(qty)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal insurance = total.multiply(BigDecimal.valueOf(0.70)).setScale(2, RoundingMode.HALF_UP);
        BigDecimal payable = total.subtract(insurance);

        Invoice inv = new Invoice();
        inv.setPatientId(rx.getPatientId());
        inv.setPrescriptionId(rx.getId());
        inv.setVerificationCode("INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        inv.setItemsJson("[{\"name\":\"" + rx.getMedicine().replace("\"", "") + "\",\"qty\":" + qty + ",\"unitPrice\":" + unit + "}]");
        inv.setTotalInr(total);
        inv.setInsuranceCoveredInr(insurance);
        inv.setPatientPayableInr(payable);
        inv.setStatus("ISSUED");
        inv = invoices.save(inv);

        notifyUser(rx.getPatientId(), "Medicine Dispensed",
                rx.getMedicine() + " (Batch " + batch + ") dispensed. Payable: ₹" + payable + ".");
        notifyUser(rx.getDoctorId(), "Prescription Fulfilled",
                "Pharmacy dispensed " + rx.getMedicine() + " (Batch " + batch + ").");

        sseHub.broadcast("RX_DISPENSED", Map.of(
                "orderId", order.getId(),
                "prescriptionId", rx.getId(),
                "invoiceId", inv.getId(),
                "verificationCode", inv.getVerificationCode()
        ));

        return Map.of("order", order, "prescription", rx, "invoice", inv);
    }

    @GetMapping("/invoices")
    public List<Invoice> listInvoices(Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();
        return "ROLE_PATIENT".equals(role) ? invoices.findByPatientIdOrderByCreatedAtDesc(uid) : invoices.findAll();
    }

    @PatchMapping("/invoices/{id}/pay")
    @Transactional
    public Invoice payInvoice(@PathVariable Long id, Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();
        Invoice inv = invoices.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invoice not found."));
        if ("ROLE_PATIENT".equals(role) && !inv.getPatientId().equals(uid)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not allowed to pay this invoice.");
        }
        inv.setStatus("PAID");
        inv = invoices.save(inv);
        sseHub.broadcast("INVOICE_PAID", Map.of("invoiceId", inv.getId(), "verificationCode", inv.getVerificationCode()));
        return inv;
    }

    @GetMapping("/notifications")
    public List<Notification> myNotifications(Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        return notifications.findByUserIdOrderByCreatedAtDesc(uid);
    }

    @PatchMapping("/notifications/{id}/read")
    public Notification markRead(@PathVariable Long id, Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        Notification n = notifications.findById(id)
                .filter(item -> item.getUserId().equals(uid))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found."));
        n.setRead(true);
        return notifications.save(n);
    }

    @PostMapping("/notifications/read-all")
    @Transactional
    public Map<String, Object> markAllRead(Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        List<Notification> list = notifications.findByUserIdOrderByCreatedAtDesc(uid);
        for (Notification n : list) {
            if (!n.isRead()) {
                n.setRead(true);
                notifications.save(n);
            }
        }
        return Map.of("updated", list.size());
    }

    private void notifyUser(Long userId, String title, String message) {
        Notification n = new Notification();
        n.setUserId(userId);
        n.setTitle(title);
        n.setMessage(message);
        notifications.save(n);
        sseHub.sendToUser(userId, "NOTIFICATION_CREATED", Map.of("title", title, "message", message));
    }
}
