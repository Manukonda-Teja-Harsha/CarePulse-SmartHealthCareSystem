import { useEffect, useMemo, useState } from 'react';
import { Search, Loader2, Video, Megaphone } from 'lucide-react';
import { appointmentsService } from '../../services/appointments';
import { queueService } from '../../services/queue';
import { useRealtimeEvents } from '../../lib/realtime';
import { openConsultationWindow } from '../../lib/consultationWindow';
import { DayPickerBar } from '../../components/appointments/DayPickerBar';
import { getUpcomingSevenDays } from '../../lib/utils';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { Button } from '../../components/ui/button';
import { toast } from '../../components/ui/toast-store';

export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('week'); // 'week' | 'all' | 'YYYY-MM-DD'
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function loadDoctorAppointments() {
      try {
        setLoading(true);
        const data = await appointmentsService.getDoctorAppointments();
        setAppointments(data);
      } catch (err) {
        console.error('Failed to load doctor appointments:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDoctorAppointments();
  }, []);

  useRealtimeEvents(['APPOINTMENT_UPDATED'], () => {
    appointmentsService.getDoctorAppointments().then(setAppointments);
  });

  const weekSet = useMemo(() => new Set(getUpcomingSevenDays().map(d => d.iso)), []);

  const filtered = appointments
    .filter(a => {
      const iso = String(a.date || '').split('T')[0];
      const matchesDate = selectedDate === 'all'
        ? true
        : selectedDate === 'week'
          ? weekSet.has(iso) && a.status !== 'Cancelled'
          : iso === selectedDate;
      const patientName = a.patient?.name || '';
      return matchesDate && patientName.toLowerCase().includes(searchTerm.toLowerCase());
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const handleOfflineSignal = async (apt) => {
    await queueService.signalReceptionNext(`Send ${apt.patient?.name || 'patient'} for ${apt.time} in-person visit.`);
    toast.success('Reception signaled', `Asked front desk to send ${apt.patient?.name || 'patient'}.`);
  };

  const viewLabel = selectedDate === 'week' ? 'next-7-days' : selectedDate === 'all' ? 'all' : selectedDate;

  return (
    <div className="px-6 md:px-10 lg:px-14 py-8 max-w-6xl space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">Appointments</h1>
          <p className="text-sm text-white/55">Click any day to view scheduled patients for that date.</p>
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/60 w-4 h-4 z-10 pointer-events-none" />
          <input
            type="text"
            placeholder="Search patients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-11 mac-surface rounded-full pl-11 pr-4 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
          />
        </div>
      </div>

      <DayPickerBar
        appointments={appointments}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-white/10">
          <MacWindowDots label={`schedule / ${viewLabel}`} />
          <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} patients</span>
        </div>

        {loading ? (
          <div className="py-16 flex justify-center items-center text-white/55">
            <Loader2 className="w-7 h-7 animate-spin text-accent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-white/50 text-sm">
            No appointments scheduled for this selection.
          </div>
        ) : (
          <div>
            {filtered.map((apt, idx) => (
              <EditorialListRow
                key={apt.id}
                index={idx}
                title={apt.patient?.name || 'Patient'}
                subtitle={`${apt.reason || 'General Consultation'} · ${apt.type}`}
                meta={`${apt.date} · ${apt.time}`}
                badge={apt.status}
                badgeClass={
                  apt.status === 'Completed'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : apt.status === 'Cancelled'
                      ? 'bg-red-500/15 text-red-400'
                      : 'bg-teal-500/15 text-teal-300'
                }
                to={`/doctor/patients/${apt.patientId}`}
                delay={idx * 0.04}
                action={
                  apt.status === 'Upcoming' ? (
                    apt.type === 'Video Consultation' ? (
                      <Button
                        size="sm"
                        className="rounded-full gap-1.5 h-8 px-3.5 text-xs bg-sky-500 hover:bg-sky-400 text-neutral-950"
                        onClick={() => openConsultationWindow(apt.id, 'doctor')}
                      >
                        <Video className="w-3.5 h-3.5" /> Start Video
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="rounded-full gap-1.5 h-8 px-3.5 text-xs border-amber-400/40 text-amber-300 hover:bg-amber-500/15"
                        onClick={() => handleOfflineSignal(apt)}
                      >
                        <Megaphone className="w-3.5 h-3.5" /> Signal Desk
                      </Button>
                    )
                  ) : null
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
