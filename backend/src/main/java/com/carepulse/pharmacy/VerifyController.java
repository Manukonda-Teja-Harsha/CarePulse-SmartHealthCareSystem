package com.carepulse.pharmacy;

import com.carepulse.auth.User;
import com.carepulse.auth.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Public read-only QR verification endpoint backing /verify/:code.
 * Returns masked patient details and authentic issuance info.
 */
@RestController
@RequestMapping("/api/v1/verify")
public class VerifyController {
    private final PrescriptionRepository prescriptions;
    private final InvoiceRepository invoices;
    private final UserRepository users;

    public VerifyController(
            PrescriptionRepository prescriptions,
            InvoiceRepository invoices,
            UserRepository users
    ) {
        this.prescriptions = prescriptions;
        this.invoices = invoices;
        this.users = users;
    }

    @GetMapping("/{code}")
    public Map<String, Object> verify(@PathVariable String code) {
        var rxOpt = prescriptions.findByVerificationCodeIgnoreCase(code);
        if (rxOpt.isPresent()) {
            Prescription rx = rxOpt.get();
            User p = users.findById(rx.getPatientId()).orElse(null);
            User d = users.findById(rx.getDoctorId()).orElse(null);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("valid", true);
            res.put("type", "PRESCRIPTION");
            res.put("code", rx.getVerificationCode());
            res.put("patientMasked", p != null ? maskName(p.getName()) : "Verified Patient");
            res.put("issuedBy", d != null ? d.getName() : "CarePulse Physician");
            res.put("summary", rx.getMedicine() + (rx.getDosage() != null ? " · " + rx.getDosage() : ""));
            res.put("status", rx.getDispenseStatus());
            res.put("issuedAt", rx.getCreatedAt());
            return res;
        }

        var invOpt = invoices.findByVerificationCodeIgnoreCase(code);
        if (invOpt.isPresent()) {
            Invoice inv = invOpt.get();
            User p = users.findById(inv.getPatientId()).orElse(null);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("valid", true);
            res.put("type", "INVOICE");
            res.put("code", inv.getVerificationCode());
            res.put("patientMasked", p != null ? maskName(p.getName()) : "Verified Patient");
            res.put("issuedBy", "CarePulse Hospital Billing");
            res.put("summary", "Total ₹" + inv.getTotalInr() + " (Payable ₹" + inv.getPatientPayableInr() + ")");
            res.put("status", inv.getStatus());
            res.put("issuedAt", inv.getCreatedAt());
            return res;
        }

        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No authentic CarePulse document matches code: " + code);
    }

    private String maskName(String name) {
        if (name == null || name.isBlank()) return "***";
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            String p = parts[i];
            if (i > 0) sb.append(' ');
            sb.append(p.charAt(0)).append("***");
        }
        return sb.toString();
    }
}
