import { http } from './http';
import { publishEvent } from '../lib/realtime';

function mapStatus(raw) {
  const s = String(raw || '').toUpperCase();
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'CANCELLED') return 'Cancelled';
  return 'Upcoming';
}

function hydrateAppointment(a) {
  const isVideo = String(a.mode || a.type || '').toUpperCase().includes('VIDEO');
  return {
    id: String(a.id),
    patientId: String(a.patientId),
    doctorId: String(a.doctorId),
    date: a.date || a.appointmentDate,
    time: a.time || a.startTime,
    type: isVideo ? 'Video Consultation' : 'In-Person',
    mode: isVideo ? 'VIDEO' : 'IN_PERSON',
    status: mapStatus(a.status),
    rawStatus: String(a.status || 'CONFIRMED').toUpperCase(),
    reason: a.reason || 'Consultation',
    doctor: {
      id: String(a.doctorId),
      name: a.doctorName || 'Doctor',
    },
    patient: {
      id: String(a.patientId),
      name: a.patientName || 'Patient',
      loginId: a.patientLoginId || '',
    },
  };
}

async function resolveDoctorDbId(rawDoctorId) {
  if (/^\d+$/.test(String(rawDoctorId || ''))) return Number(rawDoctorId);
  const docs = await http.get('/doctors', { auth: false });
  const matchIdx = String(rawDoctorId || '').match(/doc-(\d+)/i);
  if (matchIdx) {
    const code = `DOC${String(matchIdx[1]).padStart(3, '0')}`;
    const byCode = docs.find((d) => String(d.loginId).toUpperCase() === code);
    if (byCode) return byCode.id;
  }
  return docs[0]?.id || 1;
}

export const appointmentsService = {
  async bookAppointment(payload) {
    const doctorId = await resolveDoctorDbId(payload.doctorId);
    const created = await http.post('/appointments', {
      doctorId,
      appointmentDate: payload.appointmentDate,
      startTime: payload.startTime,
      mode: String(payload.appointmentType || '').toLowerCase().includes('video') ? 'VIDEO' : 'IN_PERSON',
      reason: payload.reason || 'General consultation',
    });
    const hydrated = hydrateAppointment(created);
    publishEvent('APPOINTMENT_UPDATED', hydrated);
    return hydrated;
  },

  async getPatientAppointments() {
    const rows = await http.get('/appointments');
    return Array.isArray(rows) ? rows.map(hydrateAppointment) : [];
  },

  async getDoctorAppointments() {
    const rows = await http.get('/appointments');
    return Array.isArray(rows) ? rows.map(hydrateAppointment) : [];
  },

  async cancelAppointment(id) {
    const updated = await http.patch(`/appointments/${id}`, { status: 'CANCELLED' });
    const hydrated = hydrateAppointment(updated);
    publishEvent('APPOINTMENT_UPDATED', hydrated);
    return hydrated;
  },

  async rescheduleAppointment(id, payload) {
    const updated = await http.patch(`/appointments/${id}`, {
      appointmentDate: payload.appointmentDate,
      startTime: payload.startTime,
      status: 'CONFIRMED',
    });
    const hydrated = hydrateAppointment(updated);
    publishEvent('APPOINTMENT_UPDATED', hydrated);
    return hydrated;
  },
};
