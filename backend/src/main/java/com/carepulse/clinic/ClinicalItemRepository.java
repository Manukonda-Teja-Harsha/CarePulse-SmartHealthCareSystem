package com.carepulse.clinic;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClinicalItemRepository extends JpaRepository<ClinicalItem, Long> {
    List<ClinicalItem> findByPatientIdOrderByCreatedAtDesc(Long patientId);
    List<ClinicalItem> findByDoctorIdOrderByCreatedAtDesc(Long doctorId);
    List<ClinicalItem> findByItemTypeOrderByCreatedAtDesc(String itemType);
}
