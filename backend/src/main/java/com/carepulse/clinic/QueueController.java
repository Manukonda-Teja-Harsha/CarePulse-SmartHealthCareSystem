package com.carepulse.clinic;

import com.carepulse.auth.User;
import com.carepulse.config.ReferenceCache;
import com.carepulse.realtime.SseHub;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1/queue")
public class QueueController {
    private final QueueTokenRepository tokens;
    private final ReferenceCache cache;
    private final SseHub sseHub;

    public QueueController(QueueTokenRepository tokens, ReferenceCache cache, SseHub sseHub) {
        this.tokens = tokens;
        this.cache = cache;
        this.sseHub = sseHub;
    }

    public record IssueTokenRequest(@NotNull Long patientId, @NotNull Long doctorId, String visitType) {}
    public record SignalNextRequest(Long doctorId, String doctorName, String room) {}

    @GetMapping
    public List<Map<String, Object>> list(
            @RequestParam(required = false) Long doctorId,
            Authentication auth
    ) {
        Long uid = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();

        List<QueueToken> rows = switch (role) {
            case "ROLE_DOCTOR" -> tokens.findByDoctorIdOrderByIdAsc(uid);
            case "ROLE_PATIENT" -> tokens.findByPatientIdOrderByIdDesc(uid);
            default -> doctorId != null
                    ? tokens.findByDoctorIdOrderByIdAsc(doctorId)
                    : tokens.findAllByOrderByIdDesc();
        };
        Map<Long, User> userMap = cache.getUserMap();
        Map<Long, DoctorProfile> docProfiles = cache.getDoctorProfileMap();
        return rows.stream().map(t -> toDto(t, userMap, docProfiles)).toList();
    }

    @PostMapping("/tokens")
    @PreAuthorize("hasAnyRole('RECEPTIONIST','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> issue(@Valid @RequestBody IssueTokenRequest req) {
        long count = tokens.count() + 1;
        QueueToken t = new QueueToken();
        t.setTokenNo(String.format("OPD-%03d", count));
        t.setPatientId(req.patientId());
        t.setDoctorId(req.doctorId());
        t.setVisitType(req.visitType() != null && !req.visitType().isBlank() ? req.visitType() : "In-Person · Walk-In");
        t.setStatus("WAITING");
        t = tokens.save(t);

        sseHub.broadcast("QUEUE_UPDATED", Map.of("tokenId", t.getId(), "tokenNo", t.getTokenNo(), "status", t.getStatus()));
        return toDto(t, cache.getUserMap(), cache.getDoctorProfileMap());
    }

    @PatchMapping("/tokens/{id}/status")
    @PreAuthorize("hasAnyRole('DOCTOR','RECEPTIONIST','ADMIN')")
    @Transactional
    public Map<String, Object> updateStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        QueueToken t = tokens.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Token not found."));
        String st = body.getOrDefault("status", "CALLED").toUpperCase();
        t.setStatus(st);
        if ("CALLED".equals(st)) t.setSignaledAt(Instant.now());
        t = tokens.save(t);

        sseHub.broadcast("QUEUE_UPDATED", Map.of("tokenId", t.getId(), "tokenNo", t.getTokenNo(), "status", st));
        return toDto(t, cache.getUserMap(), cache.getDoctorProfileMap());
    }

    @PostMapping("/signal-next")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    public Map<String, Object> signalReception(@RequestBody SignalNextRequest req, Authentication auth) {
        Long doctorId = req.doctorId() != null ? req.doctorId() : (Long) auth.getPrincipal();
        User doc = cache.getUserMap().get(doctorId);
        DoctorProfile dp = cache.getDoctorProfileMap().get(doctorId);
        String doctorName = req.doctorName() != null ? req.doctorName()
                : (doc != null ? doc.getName() : "Doctor");
        String room = req.room() != null ? req.room()
                : (dp != null && dp.getRoom() != null ? dp.getRoom() : "OPD Consultation Room");
        Map<String, Object> payload = Map.of(
                "doctorId", doctorId,
                "doctorName", doctorName,
                "room", room,
                "signaledAt", Instant.now().toString()
        );
        // Live alert pushes immediately to every open Receptionist queue screen
        sseHub.broadcast("CALL_NEXT_SIGNAL", payload);
        return payload;
    }

    private Map<String, Object> toDto(QueueToken t, Map<Long, User> userMap, Map<Long, DoctorProfile> docProfiles) {
        User p = userMap.get(t.getPatientId());
        User d = userMap.get(t.getDoctorId());
        DoctorProfile dp = docProfiles.get(t.getDoctorId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("tokenNo", t.getTokenNo());
        m.put("patientId", t.getPatientId());
        m.put("patientUhid", p != null ? p.getLoginId() : "");
        m.put("patientName", p != null ? p.getName() : "Patient");
        m.put("doctorId", t.getDoctorId());
        m.put("doctorName", d != null ? d.getName() : "Doctor");
        m.put("room", dp != null && dp.getRoom() != null ? dp.getRoom() : "OPD Consultation Room");
        m.put("visitType", t.getVisitType());
        m.put("status", t.getStatus());
        m.put("signaledAt", t.getSignaledAt());
        m.put("createdAt", t.getCreatedAt());
        return m;
    }
}
