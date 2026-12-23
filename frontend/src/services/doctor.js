import { http } from './http';
import { publishEvent } from '../lib/realtime';

function formatDisplayDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).split('T')[0];
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function mapStatus(raw) {
  const s = String(raw || '').toUpperCase();
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'CANCELLED') return 'Cancelled';
  return 'Upcoming';
}

export const doctorService = {
  async getProfile() {
    const me = await http.get('/auth/me');
    const docs = await http.get('/doctors', { auth: false });
    const d = (Array.isArray(docs) ? docs : []).find((doc) => doc.id === me.id) || {};
    return {
      id: me.id,
      userId: me.id,
      loginId: me.loginId,
      name: me.name,
      email: me.email,
      phone: me.phone,
      specialization: d.specialty || 'Physician',
      department: d.department || 'General Medicine',
      qualification: d.qualifications || 'MBBS, MD',
      experience: `${d.experience || 8} years`,
      bio: d.bio || '',
      consultationFee: d.fee || 500,
      hospital: 'CarePulse General Hospital',
      room: d.room || 'OPD Room',
      rating: d.rating || 4.8,
    };
  },

  async getAppointments() {
    const rows = await http.get('/appointments');
    return (Array.isArray(rows) ? rows : []).map((a) => {
      const isVideo = String(a.mode || '').toUpperCase().includes('VIDEO');
      return {
        id: String(a.id),
        patientId: String(a.patientId),
        doctorId: String(a.doctorId),
        date: a.date,
        time: a.time,
        type: isVideo ? 'Video Consultation' : 'In-Person',
        status: mapStatus(a.status),
        rawStatus: String(a.status || 'CONFIRMED').toUpperCase(),
        reason: a.reason || '',
        patient: {
          id: String(a.patientId),
          name: a.patientName || 'Patient',
          loginId: a.patientLoginId || '',
        },
      };
    });
  },

  async getPatients() {
    const list = await http.get('/accounts?role=PATIENT');
    return (Array.isArray(list) ? list : []).map((p) => ({
      id: String(p.id),
      patientId: p.id,
      userId: p.id,
      loginId: p.loginId,
      name: p.name,
      email: p.email || '',
      phone: p.phone || '',
      age: '—',
      gender: '—',
      bloodGroup: '—',
      allergies: [],
    }));
  },

  async getAvailability() {
    const me = await http.get('/auth/me');
    const docs = await http.get('/doctors', { auth: false });
    const d = (Array.isArray(docs) ? docs : []).find((doc) => doc.id === me.id) || {};
    const slots = [];
    if (d.offlineHours) {
      slots.push({ id: 1, day: 'MON–FRI', start: '09:00', end: '13:00', type: 'In-Person', rawType: 'IN_PERSON' });
    }
    if (d.onlineHours) {
      slots.push({ id: 2, day: 'MON–FRI', start: '14:00', end: '17:30', type: 'Video Consultation', rawType: 'VIDEO' });
    }
    return slots;
  },

  async updateAvailability(payload) {
    return Array.isArray(payload?.slots) ? payload.slots : [];
  },

  async getPrescriptions() {
    const [rxList, patients] = await Promise.all([
      http.get('/prescriptions'),
      http.get('/accounts?role=PATIENT'),
    ]);
    const patMap = new Map((Array.isArray(patients) ? patients : []).map((p) => [p.id, p]));
    return (Array.isArray(rxList) ? rxList : []).map((p) => ({
      id: String(p.id),
      prescriptionId: String(p.id),
      verificationCode: p.verificationCode,
      patientId: String(p.patientId),
      patientName: patMap.get(p.patientId)?.name || 'Patient',
      medicine: p.medicine,
      dosage: p.dosage || '',
      frequency: p.frequency || '',
      duration: p.duration || '',
      instructions: p.notes || '',
      startDate: formatDisplayDate(p.createdAt),
      status: 'Active',
      pharmacyStatus: String(p.dispenseStatus || '').toUpperCase() === 'DISPENSED' ? 'Dispensed' : 'Pending',
    }));
  },

  async createPrescription(payload) {
    const created = await http.post('/prescriptions', {
      patientId: Number(payload.patientId),
      medicine: payload.medication,
      dosage: payload.dosage || 'As directed',
      frequency: payload.frequency || 'Daily',
      duration: payload.duration || '30 days',
      notes: payload.instructions || '',
    });
    publishEvent('PRESCRIPTION_CREATED', { prescriptionId: created.id, medicine: created.medicine });
    return {
      id: String(created.id),
      prescriptionId: String(created.id),
      verificationCode: created.verificationCode,
      patientId: String(created.patientId),
      medicine: created.medicine,
      dosage: created.dosage,
      frequency: created.frequency,
      duration: created.duration,
      instructions: created.notes,
      status: 'Active',
      pharmacyStatus: 'Pending',
    };
  },

  async getRecords() {
    const [rows, patients] = await Promise.all([
      http.get('/clinical?type=NOTE'),
      http.get('/accounts?role=PATIENT'),
    ]);
    const patMap = new Map((Array.isArray(patients) ? patients : []).map((p) => [p.id, p]));
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      id: String(r.id),
      patientId: String(r.patientId),
      patientName: patMap.get(r.patientId)?.name || 'Patient',
      type: r.itemType,
      title: r.title,
      description: r.content || '',
      notes: r.content || '',
      date: formatDisplayDate(r.createdAt),
      rawDate: r.createdAt,
    }));
  },

  async createRecord(payload) {
    const created = await http.post('/clinical', {
      patientId: Number(payload.patientId),
      itemType: 'NOTE',
      title: payload.title,
      content: payload.description || payload.notes || payload.diagnosis || '',
      status: 'NORMAL',
    });
    publishEvent('NOTE_CREATED', { noteId: created.id, title: created.title });
    return {
      id: String(created.id),
      patientId: String(created.patientId),
      title: created.title,
      description: created.content,
      notes: created.content,
      date: formatDisplayDate(created.createdAt),
    };
  },

  async getLabs() {
    const [rows, patients] = await Promise.all([
      http.get('/clinical?type=LAB'),
      http.get('/accounts?role=PATIENT'),
    ]);
    const patMap = new Map((Array.isArray(patients) ? patients : []).map((p) => [p.id, p]));
    return (Array.isArray(rows) ? rows : []).map((l) => ({
      id: String(l.id),
      patientId: String(l.patientId),
      patientName: patMap.get(l.patientId)?.name || 'Patient',
      test: l.title,
      testName: l.title,
      result: l.content || '',
      status: l.status === 'ATTENTION' ? 'Attention' : l.status === 'PENDING' ? 'Pending' : 'Normal',
      rawStatus: l.status,
      date: formatDisplayDate(l.createdAt),
    }));
  },

  async createLab(payload) {
    const created = await http.post('/clinical', {
      patientId: Number(payload.patientId),
      itemType: 'LAB',
      title: payload.testName,
      content: payload.result || payload.notes || 'Pending analysis',
      status: (payload.status || 'NORMAL').toUpperCase(),
    });
    publishEvent('LAB_CREATED', { labId: created.id, testName: created.title });
    return {
      id: String(created.id),
      patientId: String(created.patientId),
      test: created.title,
      testName: created.title,
      result: created.content,
      status: created.status === 'ATTENTION' ? 'Attention' : created.status === 'PENDING' ? 'Pending' : 'Normal',
      rawStatus: created.status,
      date: formatDisplayDate(created.createdAt),
    };
  },

  async updateLabStatus(id, status) {
    return { id: String(id), status };
  },
};
