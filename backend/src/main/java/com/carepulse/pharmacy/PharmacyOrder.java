package com.carepulse.pharmacy;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "pharmacy_orders")
public class PharmacyOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "prescription_id", nullable = false, unique = true)
    private Long prescriptionId;

    @Column(nullable = false, length = 24)
    private String status = "PENDING"; // PENDING | DISPENSED

    @Column(name = "batch_number", length = 40)
    private String batchNumber;

    @Column(nullable = false)
    private int quantity = 30;

    @Column(name = "unit_price_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPriceInr = BigDecimal.valueOf(12.00);

    @Column(name = "dispensed_at")
    private Instant dispensedAt;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getPrescriptionId() { return prescriptionId; }
    public void setPrescriptionId(Long prescriptionId) { this.prescriptionId = prescriptionId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getBatchNumber() { return batchNumber; }
    public void setBatchNumber(String batchNumber) { this.batchNumber = batchNumber; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public BigDecimal getUnitPriceInr() { return unitPriceInr; }
    public void setUnitPriceInr(BigDecimal unitPriceInr) { this.unitPriceInr = unitPriceInr; }
    public Instant getDispensedAt() { return dispensedAt; }
    public void setDispensedAt(Instant dispensedAt) { this.dispensedAt = dispensedAt; }
}
