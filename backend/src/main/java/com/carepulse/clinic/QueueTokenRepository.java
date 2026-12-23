package com.carepulse.clinic;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QueueTokenRepository extends JpaRepository<QueueToken, Long> {
    List<QueueToken> findAllByOrderByIdDesc();
    List<QueueToken> findByDoctorIdOrderByIdAsc(Long doctorId);
    List<QueueToken> findByPatientIdOrderByIdDesc(Long patientId);
}
