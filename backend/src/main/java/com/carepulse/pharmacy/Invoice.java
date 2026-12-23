package com.carepulse.pharmacy;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "invoices")
public class Invoice {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "prescription_id")
    private Long prescriptionId;

    @Column(name = "verification_code", nullable = false, unique = true, length = 40)
    private String verificationCode;

    @Column(name = "items_json", columnDefinition = "TEXT")
    private String itemsJson;

    @Column(name = "total_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal totalInr;

    @Column(name = "insurance_covered_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal insuranceCoveredInr;

    @Column(name = "patient_payable_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal patientPayableInr;

    @Column(nullable = false, length = 24)
    private String status = "ISSUED"; // ISSUED | PAID

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getPatientId() { return patientId; }
    public void setPatientId(Long patientId) { this.patientId = patientId; }
    public Long getPrescriptionId() { return prescriptionId; }
    public void setPrescriptionId(Long prescriptionId) { this.prescriptionId = prescriptionId; }
    public String getVerificationCode() { return verificationCode; }
    public void setVerificationCode(String verificationCode) { this.verificationCode = verificationCode; }
    public String getItemsJson() { return itemsJson; }
    public void setItemsJson(String itemsJson) { this.itemsJson = itemsJson; }
    public BigDecimal getTotalInr() { return totalInr; }
    public void setTotalInr(BigDecimal totalInr) { this.totalInr = totalInr; }
    public BigDecimal getInsuranceCoveredInr() { return insuranceCoveredInr; }
    public void setInsuranceCoveredInr(BigDecimal insuranceCoveredInr) { this.insuranceCoveredInr = insuranceCoveredInr; }
    public BigDecimal getPatientPayableInr() { return patientPayableInr; }
    public void setPatientPayableInr(BigDecimal patientPayableInr) { this.patientPayableInr = patientPayableInr; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
