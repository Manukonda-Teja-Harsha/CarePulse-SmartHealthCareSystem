package com.carepulse.clinic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/clinical")
public class ClinicalController {
    private final ClinicalItemRepository items;

    public ClinicalController(ClinicalItemRepository items) {
        this.items = items;
    }

    public record CreateClinicalItemRequest(
            @NotNull Long patientId,
            @NotBlank String itemType, // RECORD | NOTE | LAB
            @NotBlank String title,
            String content,
            String status
    ) {}

    @GetMapping
    public List<ClinicalItem> list(@RequestParam(required = false) String type, Authentication auth) {
        Long uid = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();

        List<ClinicalItem> rows = switch (role) {
            case "ROLE_PATIENT" -> items.findByPatientIdOrderByCreatedAtDesc(uid);
            case "ROLE_DOCTOR" -> items.findByDoctorIdOrderByCreatedAtDesc(uid);
            default -> (type != null && !type.isBlank())
                    ? items.findByItemTypeOrderByCreatedAtDesc(type.toUpperCase())
                    : items.findAll();
        };

        if (type != null && !type.isBlank()) {
            String t = type.toUpperCase();
            rows = rows.stream().filter(i -> t.equals(i.getItemType())).toList();
        }
        return rows;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public ClinicalItem create(@Valid @RequestBody CreateClinicalItemRequest req, Authentication auth) {
        ClinicalItem item = new ClinicalItem();
        item.setPatientId(req.patientId());
        item.setDoctorId((Long) auth.getPrincipal());
        item.setItemType(req.itemType().toUpperCase());
        item.setTitle(req.title().trim());
        item.setContent(req.content());
        item.setStatus(req.status() != null && !req.status().isBlank() ? req.status().toUpperCase() : "NORMAL");
        return items.save(item);
    }
}
