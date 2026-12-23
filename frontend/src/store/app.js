import { create } from 'zustand';
import { persist } from 'zustand/middleware';
const mockDoctors = [
    { id: 'd1', name: 'Dr. Ananya Rao', gender: 'female', specialty: 'Cardiology', experience: '15 years', hospital: 'City General Hospital', rating: 4.9, reviews: 124, fee: 1200, image: '/doctors/doc-1.jpg', about: 'Expert in cardiovascular health.' },
    { id: 'd2', name: 'Dr. Rajesh Kumar', gender: 'male', specialty: 'General Medicine', experience: '10 years', hospital: 'City General Hospital', rating: 4.8, reviews: 89, fee: 500, image: '/doctors/doc-2.jpg', about: 'Dedicated general physician.' },
    { id: 'd3', name: 'Dr. Kavitha Nair', gender: 'female', specialty: 'Neurology', experience: '12 years', hospital: 'City General Hospital', rating: 4.7, reviews: 200, fee: 1000, image: '/doctors/doc-3.jpg', about: 'Specialist in neurological disorders.' },
];
const mockPatients = [
    { id: 'p1', name: 'Riya Sharma', age: 32, gender: 'Female', bloodGroup: 'O+', allergies: ['Penicillin'] },
    { id: 'p2', name: 'Arjun Reddy', age: 45, gender: 'Male', bloodGroup: 'A+', allergies: [] },
    { id: 'p3', name: 'Sneha Patel', age: 28, gender: 'Female', bloodGroup: 'B-', allergies: ['Peanuts'] },
];
export const useAppStore = create()(persist((set) => ({
    doctors: mockDoctors,
    patients: mockPatients,
    appointments: [
        { id: 'a1', doctorId: 'd1', patientId: 'p1', date: '2026-10-12', time: '10:00 AM', type: 'Video Consultation', status: 'Upcoming', reason: 'Routine checkup' },
        { id: 'a2', doctorId: 'd1', patientId: 'p2', date: '2026-10-12', time: '11:00 AM', type: 'In-Person', status: 'Upcoming', reason: 'Follow up' },
    ],
    prescriptions: [
        { id: 'pr1', doctorId: 'd1', patientId: 'p1', medicine: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', duration: '30 days', startDate: '2026-09-01', endDate: '2026-10-01', instructions: 'Take in the morning with water.', status: 'Active', takenToday: false }
    ],
    notes: [],
    labs: [
        { id: 'l1', patientId: 'p1', test: 'Complete Blood Count (CBC)', date: 'Oct 05, 2026', status: 'Completed', result: 'Normal' },
    ],
    notifications: [
        { id: 'n1', message: 'Upcoming appointment with Dr. Ananya Rao tomorrow.', read: false, type: 'appointment' },
    ],
    bookAppointment: (apt) => set((state) => ({
        appointments: [...state.appointments, { ...apt, id: Math.random().toString(36).substr(2, 9), status: 'Upcoming' }]
    })),
    cancelAppointment: (id) => set((state) => ({
        appointments: state.appointments.map(a => a.id === id ? { ...a, status: 'Cancelled' } : a)
    })),
    rescheduleAppointment: (id, date, time) => set((state) => ({
        appointments: state.appointments.map(a => a.id === id ? { ...a, date, time } : a)
    })),
    markMedicationTaken: (id) => set((state) => ({
        prescriptions: state.prescriptions.map(p => p.id === id ? { ...p, takenToday: true } : p)
    })),
    markNotificationRead: (id) => set((state) => ({
        notifications: state.notifications.map(n => n.id === id ? { ...n, read: true } : n)
    })),
    clearNotifications: () => set({ notifications: [] }),
    updateAppointmentStatus: (id, status) => set((state) => ({
        appointments: state.appointments.map(a => a.id === id ? { ...a, status } : a)
    })),
    addPrescription: (p) => set((state) => ({
        prescriptions: [...state.prescriptions, { ...p, id: Math.random().toString(36).substr(2, 9), status: 'Active', takenToday: false }]
    })),
    addNote: (n) => set((state) => ({
        notes: [...state.notes, { ...n, id: Math.random().toString(36).substr(2, 9) }]
    })),
    addLab: (l) => set((state) => ({
        labs: [...state.labs, { ...l, id: Math.random().toString(36).substr(2, 9) }]
    })),
    updateLabStatus: (id, status) => set((state) => ({
        labs: state.labs.map(l => l.id === id ? { ...l, status } : l)
    })),
}), {
    name: 'app-storage',
}));
