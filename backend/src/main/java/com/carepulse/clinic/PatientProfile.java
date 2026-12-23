package com.carepulse.clinic;

import jakarta.persistence.*;

@Entity
@Table(name = "patient_profiles")
public class PatientProfile {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @Column(length = 20)
    private String dob;

    @Column(name = "blood_group", length = 10)
    private String bloodGroup;

    @Column(length = 16)
    private String gender;

    @Column(length = 255)
    private String address;

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getDob() { return dob; }
    public void setDob(String dob) { this.dob = dob; }
    public String getBloodGroup() { return bloodGroup; }
    public void setBloodGroup(String bloodGroup) { this.bloodGroup = bloodGroup; }
    public String getGender() { return gender; }
    public void setGender(String gender) { this.gender = gender; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
}
