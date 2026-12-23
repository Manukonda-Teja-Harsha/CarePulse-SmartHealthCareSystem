import { http } from './http';
import { publishEvent } from '../lib/realtime';

function mapPatientUser(u) {
  return {
    userId: u.id,
    patientId: u.id,
    loginId: u.loginId,
    name: u.name,
    phone: u.phone || '',
    email: u.email || '',
    gender: '—',
    age: '—',
    bloodGroup: '—',
    role: 'patient',
    isActive: u.active !== false,
    mustChangePassword: Boolean(u.mustChangePassword),
    appointments: 0,
  };
}

function mapDoctorUser(d) {
  return {
    userId: d.id,
    doctorId: d.id,
    loginId: d.loginId,
    name: d.name,
    phone: d.phone || '',
    email: d.email || '',
    specialization: d.specialty || d.department || 'Specialist',
    department: d.department || 'General Medicine',
    room: d.room || 'OPD Room',
    role: 'doctor',
    isActive: d.active !== false,
    mustChangePassword: false,
  };
}

function mapReceptionistUser(u) {
  return {
    userId: u.id,
    loginId: u.loginId,
    name: u.name,
    phone: u.phone || '',
    email: u.email || '',
    role: 'receptionist',
    isActive: u.active !== false,
    mustChangePassword: Boolean(u.mustChangePassword),
  };
}

export const accountsService = {
  async getAllAccounts() {
    const [allUsers, docs] = await Promise.all([
      http.get('/accounts'),
      http.get('/doctors', { auth: false }),
    ]);
    const list = Array.isArray(allUsers) ? allUsers : [];
    const patients = list.filter((u) => String(u.role).toLowerCase() === 'patient').map(mapPatientUser);
    const receptionists = list.filter((u) => String(u.role).toLowerCase() === 'receptionist').map(mapReceptionistUser);
    const doctors = (Array.isArray(docs) ? docs : []).map(mapDoctorUser);
    return { patients, doctors, receptionists };
  },

  async registerPatient({ name, phone, email = '', dateOfBirth = '', gender = 'OTHER', bloodGroup = 'O+', address = '' }) {
    const res = await http.post('/accounts', {
      role: 'PATIENT',
      name,
      phone,
      email,
      dob: dateOfBirth,
      gender,
      bloodGroup,
      address,
    });
    const u = res.user || {};
    return {
      userId: u.id,
      patientId: u.id,
      uhid: u.loginId,
      loginId: u.loginId,
      name: u.name,
      phone: u.phone,
      tempPassword: res.tempPassword,
      mustChangePassword: true,
    };
  },

  async createDoctor({ name, phone, department, specialization, room = 'Room 201' }) {
    const res = await http.post('/accounts', {
      role: 'DOCTOR',
      name,
      phone,
      department,
      specialty: specialization,
      room,
    });
    return { loginId: res.user.loginId, name: res.user.name, tempPassword: res.tempPassword };
  },

  async createReceptionist({ name, phone }) {
    const res = await http.post('/accounts', {
      role: 'RECEPTIONIST',
      name,
      phone,
    });
    return { loginId: res.user.loginId, name: res.user.name, tempPassword: res.tempPassword };
  },

  async resetPassword(userId) {
    return http.post(`/accounts/${userId}/reset-password`);
  },

  async toggleAccountStatus(userId) {
    const updated = await http.patch(`/accounts/${userId}/toggle`);
    return { userId: updated.id, isActive: updated.active !== false };
  },

  async issueWalkInToken({ patientId, doctorId, visitType = 'In-Person · Walk-In' }) {
    const token = await http.post('/queue/tokens', {
      patientId: Number(patientId),
      doctorId: Number(doctorId),
      visitType,
    });
    publishEvent('QUEUE_UPDATED', token);
    return token;
  },

  async bookPatientAppointment({ patientId, doctorId, appointmentDate, startTime, appointmentType = 'In-Person', reason = 'Front-desk booking' }) {
    const created = await http.post('/appointments', {
      patientId: Number(patientId),
      doctorId: Number(doctorId),
      appointmentDate,
      startTime,
      mode: String(appointmentType).toLowerCase().includes('video') ? 'VIDEO' : 'IN_PERSON',
      reason,
    });
    publishEvent('APPOINTMENT_UPDATED', created);
    return created;
  },
};
