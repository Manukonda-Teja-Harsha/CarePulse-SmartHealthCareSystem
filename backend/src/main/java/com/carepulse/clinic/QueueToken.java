package com.carepulse.clinic;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "queue_tokens")
public class QueueToken {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "token_no", nullable = false, length = 24)
    private String tokenNo;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "doctor_id", nullable = false)
    private Long doctorId;

    @Column(name = "visit_type", nullable = false, length = 60)
    private String visitType;

    @Column(nullable = false, length = 24)
    private String status = "WAITING"; // WAITING | CALLED | IN_CONSULT | DONE

    @Column(name = "signaled_at")
    private Instant signaledAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTokenNo() { return tokenNo; }
    public void setTokenNo(String tokenNo) { this.tokenNo = tokenNo; }
    public Long getPatientId() { return patientId; }
    public void setPatientId(Long patientId) { this.patientId = patientId; }
    public Long getDoctorId() { return doctorId; }
    public void setDoctorId(Long doctorId) { this.doctorId = doctorId; }
    public String getVisitType() { return visitType; }
    public void setVisitType(String visitType) { this.visitType = visitType; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getSignaledAt() { return signaledAt; }
    public void setSignaledAt(Instant signaledAt) { this.signaledAt = signaledAt; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
