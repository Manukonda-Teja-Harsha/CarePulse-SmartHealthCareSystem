package com.carepulse.clinic;

import com.carepulse.auth.User;
import com.carepulse.config.ReferenceCache;
import com.carepulse.realtime.SseHub;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/v1/doctors")
public class DoctorController {
    private final ReferenceCache cache;
    private final DoctorProfileRepository profiles;
    private final AppointmentRepository appointments;
    private final SseHub sseHub;
    private final ObjectMapper mapper;

    public DoctorController(
            ReferenceCache cache,
            DoctorProfileRepository profiles,
            AppointmentRepository appointments,
            SseHub sseHub,
            ObjectMapper mapper
    ) {
        this.cache = cache;
        this.profiles = profiles;
        this.appointments = appointments;
        this.sseHub = sseHub;
        this.mapper = mapper;
    }

    public record UpdateClinicStatusRequest(Long doctorId, String clinicStatus, Integer delayMinutes, String statusNote) {}

    @GetMapping
    public List<Map<String, Object>> list() {
        Map<Long, DoctorProfile> profileMap = cache.getDoctorProfileMap();
        return cache.getAllUsers().stream()
                .filter(u -> "DOCTOR".equals(u.getRole()))
                .map(u -> toDoctorDto(u, profileMap.get(u.getId())))
                .toList();
    }

    @GetMapping("/{id}")
    public Map<String, Object> detail(@PathVariable Long id) {
        User d = cache.getUserMap().get(id);
        if (d == null || !"DOCTOR".equals(d.getRole())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found.");
        }
        return toDoctorDto(d, cache.getDoctorProfileMap().get(d.getId()));
    }

    @PatchMapping("/status")
    @PreAuthorize("hasAnyRole('DOCTOR','RECEPTIONIST','ADMIN')")
    public Map<String, Object> updateClinicStatus(@RequestBody UpdateClinicStatusRequest req, Authentication auth) {
        Long targetId = req.doctorId() != null ? req.doctorId() : (Long) auth.getPrincipal();
        DoctorProfile profile = profiles.findById(targetId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor profile not found."));

        String status = req.clinicStatus() != null && !req.clinicStatus().isBlank()
                ? req.clinicStatus().toUpperCase() : "ON_TIME";
        int delay = req.delayMinutes() != null ? Math.max(0, req.delayMinutes()) : switch (status) {
            case "DELAYED_15" -> 15;
            case "DELAYED_30" -> 30;
            case "EMERGENCY" -> 30;
            default -> 0;
        };

        profile.setClinicStatus(status);
        profile.setDelayMinutes(delay);
        profile.setStatusNote(req.statusNote() != null ? req.statusNote().trim() : null);
        profiles.save(profile);
        cache.evictAll();

        User docUser = cache.getUserMap().get(targetId);
        Map<String, Object> event = Map.of(
                "doctorId", targetId,
                "doctorName", docUser != null ? docUser.getName() : "Doctor",
                "clinicStatus", status,
                "delayMinutes", delay,
                "statusNote", profile.getStatusNote() != null ? profile.getStatusNote() : ""
        );
        sseHub.broadcast("DOCTOR_STATUS_CHANGED", event);
        return event;
    }

    @GetMapping("/{id}/booked-slots")
    public Map<String, Object> bookedSlots(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        List<String> booked = appointments
                .findByDoctorIdAndAppointmentDateAndStatusNot(id, date, "CANCELLED")
                .stream()
                .map(Appointment::getStartTime)
                .toList();
        return Map.of("doctorId", id, "date", date.toString(), "bookedSlots", booked);
    }

    private Map<String, Object> toDoctorDto(User u, DoctorProfile p) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", u.getId());
        dto.put("loginId", u.getLoginId());
        dto.put("name", u.getName());
        dto.put("email", u.getEmail());
        dto.put("phone", u.getPhone());
        dto.put("active", u.isActive());
        if (p != null) {
            dto.put("specialty", p.getSpecialty());
            dto.put("department", p.getDepartment());
            dto.put("qualifications", p.getQualifications());
            dto.put("room", p.getRoom());
            dto.put("gender", p.getGender());
            dto.put("experience", p.getExperienceYears());
            dto.put("fee", p.getFeeInr());
            dto.put("rating", p.getRating());
            dto.put("offlineHours", p.getOfflineHours());
            dto.put("onlineHours", p.getOnlineHours());
            dto.put("offlineSlots", parseSlots(p.getOfflineSlots()));
            dto.put("onlineSlots", parseSlots(p.getOnlineSlots()));
            dto.put("bio", p.getBio());
            dto.put("clinicStatus", p.getClinicStatus());
            dto.put("delayMinutes", p.getDelayMinutes());
            dto.put("statusNote", p.getStatusNote());
        }
        return dto;
    }

    private List<String> parseSlots(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return mapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
