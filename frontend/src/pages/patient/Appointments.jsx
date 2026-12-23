import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarX2, Video } from 'lucide-react';
import { motion } from 'framer-motion';
import { appointmentsService } from '../../services/appointments';
import { http } from '../../services/http';
import { useRealtimeEvents } from '../../lib/realtime';
import { DoctorStatusBanner } from '../../components/clinic/DoctorStatusControl';
import { openConsultationWindow } from '../../lib/consultationWindow';
import { PageTransition } from '../../components/ui/page-transition';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { cn } from '../../lib/utils';

export default function Appointments() {
  const navigate = useNavigate();
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('Upcoming');

  const fetchAppointments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [data, docs] = await Promise.all([
        appointmentsService.getPatientAppointments(),
        http.get('/doctors', { auth: false }).catch(() => []),
      ]);
      setAppointments(data);
      if (Array.isArray(docs)) setDoctors(docs);
    } catch {
      setError('Unable to load appointments.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  useRealtimeEvents(['APPOINTMENT_UPDATED', 'DOCTOR_STATUS_CHANGED'], () => {
    appointmentsService.getPatientAppointments().then(setAppointments);
    http.get('/doctors', { auth: false }).then(d => Array.isArray(d) && setDoctors(d)).catch(() => {});
  });

  const filtered = appointments.filter(a => a.status === filter);
  const nextUpcoming = appointments.find(a => a.status === 'Upcoming');
  const nextDoctor = nextUpcoming ? doctors.find(d => String(d.id) === String(nextUpcoming.doctorId)) : null;

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Care Schedule</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight">Appointments</h1>
          </div>

          <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit">
            {['Upcoming', 'Completed', 'Cancelled'].map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={cn(
                  'relative px-5 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap',
                  filter === f ? 'text-neutral-950' : 'text-white/60 hover:text-white'
                )}
              >
                {filter === f && (
                  <motion.span
                    layoutId="patient-apt-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-xl"
                  />
                )}
                <span className="relative z-10">{f}</span>
              </button>
            ))}
          </div>
        </header>

        {nextDoctor && (
          <DoctorStatusBanner
            doctorName={nextDoctor.name}
            clinicStatus={nextDoctor.clinicStatus}
            delayMinutes={nextDoctor.delayMinutes}
          />
        )}

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`${filter} visits`} />
            <span className="text-xs font-mono text-white/45">{filtered.length} total</span>
          </div>

          {isLoading ? (
            <div className="text-center py-20">
              <div className="w-8 h-8 border-2 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-white/55 text-sm">Loading appointments...</p>
            </div>
          ) : error ? (
            <div className="text-center py-20">
              <p className="text-red-400 mb-4">{error}</p>
              <button onClick={fetchAppointments} className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-sm transition-colors">
                Try Again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10">
              <EmptyState
                icon={CalendarX2}
                title={`No ${filter.toLowerCase()} appointments`}
                description={filter === 'Upcoming' ? "You don't have any appointments scheduled right now." : `You have no ${filter.toLowerCase()} appointments in your history.`}
                actionLabel={filter === 'Upcoming' ? 'Find a Doctor' : undefined}
                onAction={filter === 'Upcoming' ? () => navigate('/patient/doctors') : undefined}
              />
            </div>
          ) : (
            <div>
              {filtered.map((apt, idx) => (
                <EditorialListRow
                  key={apt.id}
                  index={idx}
                  title={apt.doctor?.name || 'Specialist Doctor'}
                  subtitle={`${apt.doctor?.specialty || apt.doctor?.department || 'Consultation'} · ${apt.type}`}
                  meta={`${apt.date} · ${apt.time}`}
                  badge={apt.status}
                  badgeClass={
                    apt.status === 'Completed'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : apt.status === 'Cancelled'
                        ? 'bg-red-500/15 text-red-400'
                        : 'bg-teal-500/15 text-teal-300'
                  }
                  to={`/patient/appointments/${apt.id}`}
                  delay={idx * 0.05}
                  action={
                    apt.status === 'Upcoming' && apt.type === 'Video Consultation' ? (
                      <Button
                        size="sm"
                        className="rounded-full gap-1.5 h-8 px-3.5 text-xs bg-sky-500 hover:bg-sky-400 text-neutral-950"
                        onClick={() => openConsultationWindow(apt.id, 'patient')}
                      >
                        <Video className="w-3.5 h-3.5" /> Join Video
                      </Button>
                    ) : null
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
