package com.carepulse.clinic;

import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    List<Appointment> findByAppointmentDateBetweenOrderByAppointmentDateAscStartTimeAsc(LocalDate from, LocalDate to);
    List<Appointment> findAllByOrderByAppointmentDateAscStartTimeAsc();
    List<Appointment> findByDoctorIdOrderByAppointmentDateAscStartTimeAsc(Long doctorId);
    List<Appointment> findByPatientIdOrderByAppointmentDateAscStartTimeAsc(Long patientId);
    List<Appointment> findByDoctorIdAndAppointmentDateAndStatusNot(Long doctorId, LocalDate date, String excludedStatus);
}
