import { http } from './http';

function formatDisplayDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).split('T')[0];
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const patientService = {
  async getProfile() {
    const me = await http.get('/auth/me');
    return {
      id: String(me.id),
      patientId: me.id,
      userId: me.id,
      loginId: me.loginId,
      name: me.name,
      email: me.email || '',
      phone: me.phone || '',
      dateOfBirth: '',
      gender: '',
      bloodGroup: '',
      allergies: '',
      emergencyContact: '',
      address: '',
      insuranceProvider: 'CarePulse Health Shield',
      insuranceNumber: 'CP-INS-70',
    };
  },

  async updateProfile(payload) {
    const updated = await http.put('/auth/me', {
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      preferredLanguage: payload.preferredLanguage,
    });
    localStorage.setItem('user', JSON.stringify(updated));
    return patientService.getProfile();
  },

  async getRecords() {
    const [rows, docs] = await Promise.all([
      http.get('/clinical?type=RECORD'),
      http.get('/doctors', { auth: false }),
    ]);
    const docMap = new Map((Array.isArray(docs) ? docs : []).map((d) => [d.id, d]));
    return (Array.isArray(rows) ? rows : []).map((r) => ({
      id: String(r.id),
      type: 'Consultation',
      rawType: r.itemType,
      title: r.title,
      description: r.content || '',
      date: formatDisplayDate(r.createdAt),
      rawDate: r.createdAt,
      doctor: docMap.get(r.doctorId)?.name || 'Attending Physician',
      doctorId: String(r.doctorId),
    }));
  },

  async getPrescriptions() {
    const [rows, docs] = await Promise.all([
      http.get('/prescriptions'),
      http.get('/doctors', { auth: false }),
    ]);
    const docMap = new Map((Array.isArray(docs) ? docs : []).map((d) => [d.id, d]));
    return (Array.isArray(rows) ? rows : []).map((p) => {
      const doc = docMap.get(p.doctorId);
      const dispensed = String(p.dispenseStatus || '').toUpperCase() === 'DISPENSED';
      return {
        id: String(p.id),
        prescriptionId: String(p.id),
        verificationCode: p.verificationCode,
        medicine: p.medicine,
        dosage: p.dosage || '',
        frequency: p.frequency || '',
        duration: p.duration || '',
        instructions: p.notes || '',
        startDate: formatDisplayDate(p.createdAt),
        status: 'Active',
        pharmacyStatus: dispensed ? 'Dispensed' : 'Pending',
        doctor: {
          id: String(p.doctorId),
          name: doc?.name || 'CarePulse Physician',
          specialty: doc?.specialty || 'General Medicine',
        },
        doctorId: String(p.doctorId),
      };
    });
  },

  async getLabs() {
    const [rows, docs] = await Promise.all([
      http.get('/clinical?type=LAB'),
      http.get('/doctors', { auth: false }),
    ]);
    const docMap = new Map((Array.isArray(docs) ? docs : []).map((d) => [d.id, d]));
    return (Array.isArray(rows) ? rows : []).map((l) => ({
      id: String(l.id),
      name: l.title,
      result: l.content || '',
      status: l.status === 'ATTENTION' ? 'Attention' : l.status === 'PENDING' ? 'Pending' : 'Normal',
      rawStatus: l.status,
      date: formatDisplayDate(l.createdAt),
      rawDate: l.createdAt,
      lab: 'CarePulse Central Diagnostics',
      doctor: docMap.get(l.doctorId)?.name || 'CarePulse Physician',
    }));
  },
};
