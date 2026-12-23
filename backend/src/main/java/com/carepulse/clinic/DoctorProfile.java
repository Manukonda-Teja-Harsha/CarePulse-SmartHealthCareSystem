package com.carepulse.clinic;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "doctor_profiles")
public class DoctorProfile {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(nullable = false, length = 120)
    private String specialty;

    @Column(nullable = false, length = 80)
    private String department;

    @Column(length = 160)
    private String qualifications;

    @Column(length = 60)
    private String room;

    @Column(nullable = false, length = 12)
    private String gender = "male";

    @Column(name = "experience_years", nullable = false)
    private int experienceYears = 5;

    @Column(name = "fee_inr", nullable = false)
    private int feeInr = 500;

    @Column(nullable = false, precision = 3, scale = 2)
    private BigDecimal rating = BigDecimal.valueOf(4.8);

    @Column(name = "offline_hours", length = 60)
    private String offlineHours;

    @Column(name = "online_hours", length = 60)
    private String onlineHours;

    @Column(name = "offline_slots", columnDefinition = "TEXT")
    private String offlineSlots;

    @Column(name = "online_slots", columnDefinition = "TEXT")
    private String onlineSlots;

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Column(name = "clinic_status", nullable = false, length = 24)
    private String clinicStatus = "ON_TIME"; // ON_TIME | DELAYED_15 | DELAYED_30 | EMERGENCY

    @Column(name = "delay_minutes", nullable = false)
    private int delayMinutes = 0;

    @Column(name = "status_note", length = 160)
    private String statusNote;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getSpecialty() { return specialty; }
    public void setSpecialty(String specialty) { this.specialty = specialty; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public String getQualifications() { return qualifications; }
    public void setQualifications(String qualifications) { this.qualifications = qualifications; }
    public String getRoom() { return room; }
    public void setRoom(String room) { this.room = room; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public int getExperienceYears() { return experienceYears; }
    public void setExperienceYears(int experienceYears) { this.experienceYears = experienceYears; }
    public int getFeeInr() { return feeInr; }
    public void setFeeInr(int feeInr) { this.feeInr = feeInr; }
    public BigDecimal getRating() { return rating; }
    public void setRating(BigDecimal rating) { this.rating = rating; }
    public String getOfflineHours() { return offlineHours; }
    public void setOfflineHours(String offlineHours) { this.offlineHours = offlineHours; }
    public String getOnlineHours() { return onlineHours; }
    public void setOnlineHours(String onlineHours) { this.onlineHours = onlineHours; }
    public String getOfflineSlots() { return offlineSlots; }
    public void setOfflineSlots(String offlineSlots) { this.offlineSlots = offlineSlots; }
    public String getOnlineSlots() { return onlineSlots; }
    public void setOnlineSlots(String onlineSlots) { this.onlineSlots = onlineSlots; }
    public String getBio() { return bio; }
    public void setBio(String bio) { this.bio = bio; }
    public String getClinicStatus() { return clinicStatus; }
    public void setClinicStatus(String clinicStatus) { this.clinicStatus = clinicStatus; }
    public int getDelayMinutes() { return delayMinutes; }
    public void setDelayMinutes(int delayMinutes) { this.delayMinutes = delayMinutes; }
    public String getStatusNote() { return statusNote; }
    public void setStatusNote(String statusNote) { this.statusNote = statusNote; }
}
