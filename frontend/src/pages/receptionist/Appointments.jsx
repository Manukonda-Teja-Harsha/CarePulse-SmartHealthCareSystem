import { useEffect, useMemo, useState } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { accountsService } from '../../services/receptionist';
import { adminService } from '../../services/admin';
import { useRealtimeEvents } from '../../lib/realtime';
import { DayPickerBar } from '../../components/appointments/DayPickerBar';
import { getUpcomingSevenDays } from '../../lib/utils';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';
import { Button } from '../../components/ui/button';
import { SlideDrawer } from '../../components/ui/slide-drawer';
import { MacSelect } from '../../components/ui/select';
import { DatePicker } from '../../components/ui/date-picker';
import { toast } from '../../components/ui/toast-store';

export default function ReceptionistAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('week');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [form, setForm] = useState({
    patientId: '',
    doctorId: '',
    appointmentDate: new Date().toISOString().split('T')[0],
    startTime: '10:30 AM',
    appointmentType: 'In-Person',
    reason: 'Front-desk consultation booking',
  });

  const load = async () => {
    setLoading(true);
    try {
      const [apts, accts] = await Promise.all([adminService.getAppointments(), accountsService.getAllAccounts()]);
      setAppointments(apts);
      setPatients(accts.patients);
      const activeDocs = accts.doctors.filter(d => d.isActive);
      setDoctors(activeDocs);
      if (activeDocs[0]) {
        setForm(prev => (prev.doctorId ? prev : { ...prev, doctorId: String(activeDocs[0].doctorId) }));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  useRealtimeEvents(['APPOINTMENT_CHANGED', 'APPOINTMENT_UPDATED'], () => {
    adminService.getAppointments().then(setAppointments);
  });

  const weekSet = useMemo(() => new Set(getUpcomingSevenDays().map(d => d.iso)), []);

  const filtered = appointments
    .filter(a => {
      const iso = String(a.date || '').split('T')[0];
      if (selectedDate === 'all') return true;
      if (selectedDate === 'week') return weekSet.has(iso) && a.status !== 'Cancelled';
      return iso === selectedDate;
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const handleBook = async (e) => {
    e.preventDefault();
    try {
      await accountsService.bookPatientAppointment(form);
      toast.success('Appointment booked for patient.');
      setDrawerOpen(false);
      load();
    } catch (err) {
      toast.error(err?.message || 'Unable to book');
    }
  };

  const viewLabel = selectedDate === 'week' ? 'next-7-days' : selectedDate === 'all' ? 'all' : selectedDate;

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-6">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Scheduling</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Appointments</h1>
            <p className="text-white/55 text-sm">Click any day to view patient counts and scheduled visits.</p>
          </div>
          <Button className="rounded-full h-11 px-6 gap-2" onClick={() => setDrawerOpen(true)}>
            <Plus className="w-4 h-4" /> Book Appointment
          </Button>
        </header>

        <DayPickerBar
          appointments={appointments}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`reception / ${viewLabel}`} />
            <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} patients</span>
          </div>
          {loading ? (
            <div className="py-16 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-accent" /></div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">No appointments scheduled for this date.</div>
          ) : (
            <div>
              {filtered.map((apt, idx) => (
                <EditorialListRow
                  key={apt.id}
                  index={idx}
                  title={apt.patientName}
                  subtitle={`${apt.doctorName} · ${apt.type}`}
                  meta={`${apt.date} · ${apt.time}`}
                  delay={idx * 0.04}
                  action={
                    <StatusPill
                      label={apt.status}
                      tone={apt.status === 'Completed' ? 'emerald' : apt.status === 'Cancelled' ? 'red' : 'teal'}
                    />
                  }
                />
              ))}
            </div>
          )}
        </div>

        <SlideDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} windowLabel="appointments / new" title="Book Appointment" subtitle="Schedule a visit on behalf of a patient.">
          <form onSubmit={handleBook} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Patient (UHID)</label>
              <MacSelect
                required
                value={form.patientId}
                onChange={(val) => setForm({ ...form, patientId: val })}
                placeholder="Select patient..."
                ariaLabel="Patient (UHID)"
                options={patients.map(p => ({ value: p.patientId, label: `${p.loginId} — ${p.name}` }))}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Doctor</label>
              <MacSelect
                required
                value={form.doctorId}
                onChange={(val) => setForm({ ...form, doctorId: val })}
                placeholder="Select doctor..."
                ariaLabel="Doctor"
                options={doctors.map(d => ({ value: d.doctorId, label: `${d.loginId} — ${d.name}`, sublabel: d.department }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Date</label>
                <DatePicker
                  required
                  value={form.appointmentDate}
                  onChange={(iso) => setForm({ ...form, appointmentDate: iso })}
                  placeholder="Select date"
                  ariaLabel="Appointment date"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/70">Time Slot</label>
                <MacSelect
                  value={form.startTime}
                  onChange={(val) => setForm({ ...form, startTime: val })}
                  ariaLabel="Time Slot"
                  options={['09:00 AM', '09:30 AM', '10:00 AM', '10:30 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM']}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Consultation Type</label>
              <MacSelect
                value={form.appointmentType}
                onChange={(val) => setForm({ ...form, appointmentType: val })}
                ariaLabel="Consultation Type"
                options={['In-Person', 'Video Consultation']}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-white/70">Reason</label>
              <input value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className="w-full h-11 bg-background border border-white/15 rounded-xl px-3.5 text-sm" />
            </div>
            <Button type="submit" className="w-full h-12 rounded-xl mt-2">Confirm Booking</Button>
          </form>
        </SlideDrawer>
      </div>
    </PageTransition>
  );
}
