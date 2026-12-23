import { http } from './http';
import { publishEvent } from '../lib/realtime';

function mapToken(t) {
  const raw = String(t.status || 'WAITING').toUpperCase();
  const uiStatus = raw === 'CALLED' || raw === 'IN_CONSULT' ? 'IN_ROOM' : raw === 'DONE' ? 'DONE' : 'WAITING';
  const numMatch = String(t.tokenNo || '').match(/(\d+)/);
  return {
    id: t.id,
    tokenNo: t.tokenNo,
    tokenNumber: numMatch ? Number(numMatch[1]) : t.id,
    patientId: t.patientId,
    patientUhid: t.patientUhid || '',
    patientName: t.patientName || 'Patient',
    doctorId: t.doctorId,
    doctorName: t.doctorName || 'Doctor',
    visitType: t.visitType || 'In-Person · Walk-In',
    room: t.room || 'OPD Consultation Room',
    status: uiStatus,
    rawStatus: raw,
    signaledAt: t.signaledAt,
    createdAt: t.createdAt,
  };
}

export const queueService = {
  async getDoctorQueue(doctorId) {
    const query = doctorId && doctorId !== 'all' ? `?doctorId=${encodeURIComponent(doctorId)}` : '';
    const rows = await http.get(`/queue${query}`);
    return Array.isArray(rows) ? rows.map(mapToken) : [];
  },

  async getPatientLiveToken() {
    const rows = await http.get('/queue');
    const list = Array.isArray(rows) ? rows.map(mapToken) : [];
    const myToken = list.find((t) => t.status !== 'DONE') || list[0];
    if (!myToken) return null;

    const ahead = myToken.status === 'DONE' || myToken.status === 'IN_ROOM'
      ? 0
      : list.filter((t) => t.status === 'WAITING' && t.id < myToken.id).length;

    return {
      token: myToken,
      nowServing: list.find((t) => t.status === 'IN_ROOM') || null,
      doctorName: myToken.doctorName || 'CarePulse Physician',
      department: 'Outpatient Clinic',
      patientsAhead: ahead,
      estimatedWaitMinutes: ahead * 6,
    };
  },

  async callNextPatient() {
    const list = await this.getDoctorQueue();
    const current = list.find((t) => t.status === 'IN_ROOM');
    if (current) {
      await http.patch(`/queue/tokens/${current.id}/status`, { status: 'DONE' });
    }
    const next = list.find((t) => t.status === 'WAITING');
    if (next) {
      await http.patch(`/queue/tokens/${next.id}/status`, { status: 'CALLED' });
    }
    publishEvent('QUEUE_UPDATED', { nowServing: next || null });
    return this.getDoctorQueue();
  },

  async signalReceptionNext() {
    const res = await http.post('/queue/signal-next', {});
    publishEvent('RECEPTION_SIGNAL', res);
    return res;
  },

  async dismissReceptionSignal() {
    publishEvent('RECEPTION_SIGNAL_CLEARED', {});
    return [];
  },

  async resetDemoQueue() {
    return this.getDoctorQueue();
  },

  async updateDoctorStatus({ doctorId, clinicStatus, delayMinutes, statusNote = '' }) {
    const res = await http.patch('/doctors/status', {
      doctorId,
      clinicStatus,
      delayMinutes,
      statusNote,
    });
    publishEvent('DOCTOR_STATUS_CHANGED', res);
    return res;
  },
};
