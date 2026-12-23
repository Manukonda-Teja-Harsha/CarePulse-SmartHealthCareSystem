package com.carepulse.clinic;

import com.carepulse.auth.User;
import com.carepulse.config.ReferenceCache;
import com.carepulse.realtime.SseHub;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1/appointments")
public class AppointmentController {
    private final AppointmentRepository appointments;
    private final ReferenceCache cache;
    private final SseHub sseHub;

    public AppointmentController(AppointmentRepository appointments, ReferenceCache cache, SseHub sseHub) {
        this.appointments = appointments;
        this.cache = cache;
        this.sseHub = sseHub;
    }

    public record CreateAppointmentRequest(
            Long patientId,
            @NotNull Long doctorId,
            @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate appointmentDate,
            @NotBlank String startTime,
            String mode, // IN_PERSON | VIDEO
            String reason
    ) {}

    public record UpdateAppointmentRequest(
            String status,
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate appointmentDate,
            String startTime
    ) {}

    @GetMapping
    public List<Map<String, Object>> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            Authentication auth
    ) {
        Long currentUserId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();

        List<Appointment> rows;
        if ("ROLE_PATIENT".equals(role)) {
            rows = appointments.findByPatientIdOrderByAppointmentDateAscStartTimeAsc(currentUserId);
        } else if ("ROLE_DOCTOR".equals(role)) {
            rows = appointments.findByDoctorIdOrderByAppointmentDateAscStartTimeAsc(currentUserId);
        } else if (from != null && to != null) {
            rows = appointments.findByAppointmentDateBetweenOrderByAppointmentDateAscStartTimeAsc(from, to);
        } else {
            rows = appointments.findAllByOrderByAppointmentDateAscStartTimeAsc();
        }

        if (from != null && to != null) {
            rows = rows.stream()
                    .filter(a -> !a.getAppointmentDate().isBefore(from) && !a.getAppointmentDate().isAfter(to))
                    .toList();
        }

        Map<Long, User> userCache = cache.getUserMap();
        return rows.stream().map(a -> toDto(a, userCache)).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> create(@Valid @RequestBody CreateAppointmentRequest req, Authentication auth) {
        Long currentUserId = (Long) auth.getPrincipal();
        Long patientId = req.patientId() != null ? req.patientId() : currentUserId;

        Appointment a = new Appointment();
        a.setPatientId(patientId);
        a.setDoctorId(req.doctorId());
        a.setAppointmentDate(req.appointmentDate());
        a.setStartTime(req.startTime().trim());
        a.setMode(req.mode() != null && req.mode().toUpperCase().contains("VIDEO") ? "VIDEO" : "IN_PERSON");
        a.setStatus("CONFIRMED");
        a.setReason(req.reason());
        a.setActiveSlotFlag((byte) 1);

        try {
            a = appointments.saveAndFlush(a);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This time slot is already booked for the selected doctor. Please choose another slot.");
        }

        sseHub.broadcast("APPOINTMENT_CHANGED", Map.of("appointmentId", a.getId(), "action", "CREATED"));
        return toDto(a, cache.getUserMap());
    }

    @PatchMapping("/{id}")
    @Transactional
    public Map<String, Object> update(@PathVariable Long id, @RequestBody UpdateAppointmentRequest req) {
        Appointment a = appointments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found."));

        if (req.appointmentDate() != null) a.setAppointmentDate(req.appointmentDate());
        if (req.startTime() != null && !req.startTime().isBlank()) a.setStartTime(req.startTime().trim());
        if (req.status() != null && !req.status().isBlank()) {
            String st = req.status().toUpperCase();
            a.setStatus(st);
            // Release the slot lock when cancelled so others can book it
            a.setActiveSlotFlag("CANCELLED".equals(st) ? null : (byte) 1);
        }

        try {
            a = appointments.saveAndFlush(a);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Target slot is already booked.");
        }

        sseHub.broadcast("APPOINTMENT_CHANGED", Map.of("appointmentId", a.getId(), "status", a.getStatus()));
        return toDto(a, cache.getUserMap());
    }

    private Map<String, Object> toDto(Appointment a, Map<Long, User> cache) {
        User p = cache.get(a.getPatientId());
        User d = cache.get(a.getDoctorId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("patientId", a.getPatientId());
        m.put("patientName", p != null ? p.getName() : "Patient");
        m.put("patientLoginId", p != null ? p.getLoginId() : "");
        m.put("doctorId", a.getDoctorId());
        m.put("doctorName", d != null ? d.getName() : "Doctor");
        m.put("date", a.getAppointmentDate().toString());
        m.put("time", a.getStartTime());
        m.put("mode", a.getMode());
        m.put("status", a.getStatus());
        m.put("reason", a.getReason());
        return m;
    }
}
