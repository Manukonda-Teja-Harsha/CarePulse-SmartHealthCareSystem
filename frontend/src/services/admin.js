import { http } from './http';

function mapStatus(raw) {
  const s = String(raw || '').toUpperCase();
  if (s === 'COMPLETED') return 'Completed';
  if (s === 'CANCELLED') return 'Cancelled';
  return 'Upcoming';
}

export const adminService = {
  async getStats() {
    const [users, doctors, appointments, prescriptions, records, labs] = await Promise.all([
      http.get('/accounts'),
      http.get('/doctors', { auth: false }),
      http.get('/appointments'),
      http.get('/prescriptions'),
      http.get('/clinical?type=RECORD'),
      http.get('/clinical?type=LAB'),
    ]);
    const apts = Array.isArray(appointments) ? appointments : [];
    const usrs = Array.isArray(users) ? users : [];
    return {
      totalUsers: usrs.length,
      totalPatients: usrs.filter((u) => String(u.role).toLowerCase() === 'patient').length,
      totalDoctors: (Array.isArray(doctors) ? doctors : []).length,
      totalAppointments: apts.length,
      upcomingAppointments: apts.filter((a) => mapStatus(a.status) === 'Upcoming').length,
      completedAppointments: apts.filter((a) => mapStatus(a.status) === 'Completed').length,
      cancelledAppointments: apts.filter((a) => mapStatus(a.status) === 'Cancelled').length,
      totalPrescriptions: Array.isArray(prescriptions) ? prescriptions.length : 0,
      totalMedicalRecords: Array.isArray(records) ? records.length : 0,
      totalLabReports: Array.isArray(labs) ? labs.length : 0,
    };
  },

  async getUsers() {
    const list = await http.get('/accounts');
    return (Array.isArray(list) ? list : []).map((u) => ({
      id: String(u.id),
      userId: u.id,
      loginId: u.loginId,
      name: u.name,
      email: u.email || '',
      role: String(u.role || '').charAt(0).toUpperCase() + String(u.role || '').slice(1),
      rawRole: String(u.role || '').toUpperCase(),
      phone: u.phone || '',
      status: u.active !== false ? 'Active' : 'Inactive',
      isActive: u.active !== false,
    }));
  },

  async deleteUser(id) {
    await http.patch(`/accounts/${id}/toggle`);
    return { success: true };
  },

  async getDoctors() {
    const docs = await http.get('/doctors', { auth: false });
    return (Array.isArray(docs) ? docs : []).map((d) => ({
      id: String(d.id),
      doctorId: d.id,
      userId: d.id,
      loginId: d.loginId,
      name: d.name,
      email: d.email || '',
      phone: d.phone || '',
      specialization: d.specialty || d.department,
      specialty: d.specialty || d.department,
      department: d.department || 'General Medicine',
      qualification: d.qualifications || 'MBBS, MD',
      experience: `${d.experience || 5} years`,
      bio: d.bio || '',
      gender: d.gender || 'male',
      consultationFee: d.fee || 500,
      fee: d.fee || 500,
      room: d.room || 'OPD Room',
      rating: d.rating || 4.8,
      status: d.active !== false ? 'Active' : 'Inactive',
      isActive: d.active !== false,
    }));
  },

  async updateDoctorStatus(id) {
    const updated = await http.patch(`/accounts/${id}/toggle`);
    return { status: updated.active !== false ? 'Active' : 'Inactive' };
  },

  async getAppointments() {
    const rows = await http.get('/appointments');
    return (Array.isArray(rows) ? rows : []).map((a) => {
      const isVideo = String(a.mode || '').toUpperCase().includes('VIDEO');
      return {
        id: String(a.id),
        patientId: String(a.patientId),
        doctorId: String(a.doctorId),
        patientName: a.patientName || 'Patient',
        doctorName: a.doctorName || 'Doctor',
        date: a.date,
        time: a.time,
        type: isVideo ? 'Video Consultation' : 'In-Person',
        status: mapStatus(a.status),
        rawStatus: String(a.status || 'CONFIRMED').toUpperCase(),
        reason: a.reason || '',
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
      status: p.active !== false ? 'Active' : 'Inactive',
    }));
  },
};
