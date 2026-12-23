import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, Heart, Moon, Wind, Clock, ArrowRight, Pill, Stethoscope, FolderHeart, Sparkles } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { Button } from '../../components/ui/button';
import { PageTransition } from '../../components/ui/page-transition';
import { PatientBackground } from '../../components/backgrounds/PatientBackground';
import { AiExplainerModal } from '../../components/ai/AiExplainerModal';
import { appointmentsService } from '../../services/appointments';
import { patientService } from '../../services/patient';
import { queueService } from '../../services/queue';
import { http } from '../../services/http';
import { useRealtimeEvents } from '../../lib/realtime';
import { DoctorStatusBanner } from '../../components/clinic/DoctorStatusControl';
import { StatusPill } from '../../components/ui/status-pill';
import { toast } from '../../components/ui/toast-store';

export default function PatientDashboard() {
  const user = useAuthStore(state => state.user);
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [labs, setLabs] = useState([]);
  const [liveQueue, setLiveQueue] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [explainItem, setExplainItem] = useState(null);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [apts, rxs, labData, queueData, docs] = await Promise.all([
          appointmentsService.getPatientAppointments(),
          patientService.getPrescriptions(),
          patientService.getLabs(),
          queueService.getPatientLiveToken(),
          http.get('/doctors', { auth: false }).catch(() => []),
        ]);
        setAppointments(apts);
        setPrescriptions(rxs);
        setLabs(labData);
        setLiveQueue(queueData);
        if (Array.isArray(docs)) setDoctors(docs);
      } catch (err) {
        console.error('Failed to load patient dashboard data:', err);
      }
    }
    loadDashboardData();
  }, []);

  useRealtimeEvents(['QUEUE_UPDATED', 'PHARMACY_DISPENSED', 'APPOINTMENT_UPDATED', 'DOCTOR_STATUS_CHANGED'], () => {
    queueService.getPatientLiveToken().then(setLiveQueue);
    patientService.getPrescriptions().then(setPrescriptions);
    appointmentsService.getPatientAppointments().then(setAppointments);
    http.get('/doctors', { auth: false }).then(d => Array.isArray(d) && setDoctors(d)).catch(() => {});
  });

  const upcomingAppointments = appointments
    .filter(a => a.status === 'Upcoming' || a.rawStatus === 'PENDING' || a.rawStatus === 'CONFIRMED')
    .slice(0, 3);
  const activePrescriptions = prescriptions.filter(p => p.status === 'Active');

  const handleMarkTaken = (id) => {
    setPrescriptions(prev => prev.map(p => p.id === id ? { ...p, takenToday: true } : p));
    toast.success('Medication marked as taken today.');
  };

  const activeDoctor = doctors.find(
    d => String(d.id) === String(liveQueue?.token?.doctorId || upcomingAppointments[0]?.doctorId)
  );

  const firstName = (user?.name || 'Patient').split(' ')[0];

  return (
    <PageTransition>
      <div className="relative min-h-[calc(100vh-5rem)] overflow-hidden">
        {/* Infinite looping patient healthcare background video */}
        <PatientBackground />

        <div className="relative z-10 px-6 md:px-10 lg:px-12 py-10 max-w-7xl space-y-8">
        {/* Header + Quick Actions */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent mb-2">Patient Portal</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">
              Good day, {firstName}
            </h1>
            <p className="text-muted-foreground text-base">Here is what matters for your health today.</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/patient/doctors">
              <Button className="rounded-full gap-2 px-5"><Stethoscope className="w-4 h-4" /> Book Doctor</Button>
            </Link>
            <Link to="/patient/records">
              <Button variant="outline" className="rounded-full gap-2 px-5"><FolderHeart className="w-4 h-4" /> My Records</Button>
            </Link>
            <Link to="/patient/ai">
              <Button variant="outline" className="rounded-full gap-2 px-5 border-accent/40 text-accent hover:bg-accent/10">
                <Sparkles className="w-4 h-4" /> AI Assistant
              </Button>
            </Link>
          </div>
        </header>

        {activeDoctor && (
          <DoctorStatusBanner
            doctorName={activeDoctor.name}
            clinicStatus={activeDoctor.clinicStatus}
            delayMinutes={activeDoctor.delayMinutes}
          />
        )}

        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 8 cols */}
          <div className="lg:col-span-8 space-y-6">
            {/* Cardio Feature Card */}
            <Link
              to="/patient/health"
              className="block mac-surface mac-surface-hover rounded-[2rem] p-8 md:p-9 group relative overflow-hidden"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 relative z-10">
                <div>
                  <div className="flex items-center gap-2.5 mb-4">
                    <span className="w-10 h-10 rounded-xl bg-accent/15 text-accent flex items-center justify-center"><Heart className="w-5 h-5" /></span>
                    <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Cardio Health</span>
                  </div>
                  <div className="text-5xl md:text-6xl font-display font-medium leading-none mb-2">
                    72 <span className="text-2xl text-muted-foreground font-normal">bpm</span>
                  </div>
                  <p className="text-sm text-muted-foreground">Resting heart rate is in an optimal zone.</p>
                </div>

                <div className="w-full md:w-1/2 h-28 flex items-end gap-2">
                  {[42, 62, 48, 82, 54, 74, 46, 68].map((h, i) => (
                    <motion.div
                      key={i}
                      initial={{ scaleY: 0, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ delay: i * 0.06, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                      className="flex-1 rounded-t-lg bg-gradient-to-t from-teal-600 via-teal-400 to-teal-200 shadow-[0_0_16px_rgba(20,184,166,0.28)] relative"
                      style={{ height: `${h}%`, transformOrigin: 'bottom' }}
                    >
                      <motion.div
                        animate={{ opacity: [0.1, 0.45, 0.1] }}
                        transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.18, ease: 'easeInOut' }}
                        className="absolute inset-0 rounded-t-lg bg-gradient-to-t from-transparent to-white/40"
                      />
                    </motion.div>
                  ))}
                </div>
              </div>
            </Link>

            {/* Compact Vitals Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Sleep', value: '7h 20m', sub: 'Rest target met', icon: Moon },
                { label: 'Activity', value: '2,400', sub: 'kcal burned', icon: Activity },
                { label: 'Oxygen', value: '98%', sub: 'Healthy SpO₂', icon: Wind },
              ].map(v => (
                <Link
                  key={v.label}
                  to="/patient/health"
                  className="mac-surface mac-surface-hover rounded-3xl p-6 group"
                >
                  <div className="flex items-center justify-between mb-5">
                    <span className="text-sm text-muted-foreground">{v.label}</span>
                    <v.icon className="w-4 h-4 text-accent" />
                  </div>
                  <p className="text-3xl font-display font-medium">{v.value}</p>
                  <p className="text-xs text-muted-foreground mt-1">{v.sub}</p>
                </Link>
              ))}
            </div>

            {/* Medication Today */}
            <div className="mac-surface rounded-[2rem] p-7 md:p-8">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-display font-medium">Medication Today</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">{activePrescriptions.length} active prescriptions</p>
                </div>
                <Link to="/patient/prescriptions" className="text-sm text-accent font-medium hover:underline">
                  View all
                </Link>
              </div>

              {activePrescriptions.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No active medications scheduled for today.</p>
              ) : (
                <div className="space-y-3">
                  {activePrescriptions.map(p => (
                    <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-border rounded-2xl bg-background/50 hover:border-accent/40 transition-colors">
                      <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 bg-accent/10 text-accent rounded-xl flex items-center justify-center shrink-0">
                          <Pill className="w-5 h-5" />
                        </div>
                        <div>
                          <h4 className="font-semibold text-base">{p.medicine}</h4>
                          <p className="text-xs text-muted-foreground">{p.dosage} · {p.frequency}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-xl gap-1.5 border-accent/30 text-accent hover:bg-accent/10"
                          onClick={() => setExplainItem({ kind: 'medication', title: p.medicine, details: `${p.dosage}, ${p.frequency}. ${p.instructions}` })}
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Explain
                        </Button>
                        <Button
                          size="sm"
                          variant={p.takenToday ? 'default' : 'outline'}
                          onClick={() => handleMarkTaken(p.id)}
                          disabled={p.takenToday}
                          className={p.takenToday ? 'rounded-xl bg-emerald-600 hover:bg-emerald-600 text-white border-0' : 'rounded-xl'}
                        >
                          {p.takenToday ? 'Taken' : 'Mark Taken'}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 4 cols — High Contrast Upcoming Card */}
          <div className="lg:col-span-4 flex flex-col gap-6">
            <div className="bg-neutral-950/90 backdrop-blur-md border border-white/10 text-white rounded-[2rem] p-8 flex flex-col justify-between flex-1">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Next Care</p>
                <h2 className="text-3xl font-display font-medium mb-8">Upcoming</h2>

                <div className="space-y-5">
                  {upcomingAppointments.length > 0 ? (
                    upcomingAppointments.map(apt => {
                      const doctorName = apt.doctor?.name || 'Doctor';
                      const dateObj = new Date(apt.date.includes('T') ? apt.date : `${apt.date}T00:00:00`);
                      const month = isNaN(dateObj.getTime()) ? '' : dateObj.toLocaleString('en-US', { month: 'short' });
                      const day = isNaN(dateObj.getTime()) ? apt.date : dateObj.getDate();

                      return (
                        <Link
                          to={`/patient/appointments/${apt.id}`}
                          key={apt.id}
                          className="flex gap-4 p-3 rounded-2xl hover:bg-white/10 transition-colors group"
                        >
                          <div className="w-14 h-14 bg-white/10 rounded-2xl flex flex-col items-center justify-center shrink-0">
                            <span className="text-[10px] font-bold uppercase text-teal-400">{month}</span>
                            <span className="text-xl font-display leading-none mt-0.5">{day}</span>
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-medium text-base group-hover:text-teal-400 transition-colors truncate">{doctorName}</h4>
                            <p className="text-xs text-white/60 flex items-center gap-1.5 mt-1"><Clock className="w-3.5 h-3.5" /> {apt.time}</p>
                            <p className="text-[11px] text-white/45 mt-0.5">{apt.type}</p>
                          </div>
                        </Link>
                      );
                    })
                  ) : (
                    <p className="text-sm text-white/55">No upcoming appointments yet.</p>
                  )}
                </div>
              </div>

              <Link
                to="/patient/appointments"
                className="flex items-center justify-between w-full mt-10 pt-5 border-t border-white/15 text-sm font-medium hover:text-teal-400 transition-colors group"
              >
                <span>All Appointments</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>

            {/* Live OPD Queue Token Card */}
            {liveQueue && (
              <div className="mac-surface mac-surface-hover rounded-[2rem] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-white/55">Live OPD Token</span>
                  <StatusPill
                    label={liveQueue.token.status === 'IN_ROOM' ? 'Your Turn' : liveQueue.token.status === 'DONE' ? 'Completed' : 'Waiting'}
                    tone={liveQueue.token.status === 'IN_ROOM' ? 'emerald' : liveQueue.token.status === 'DONE' ? 'muted' : 'amber'}
                    pulse={liveQueue.token.status !== 'DONE'}
                  />
                </div>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <p className="text-4xl font-display font-medium tabular-nums text-white">#{liveQueue.token.tokenNumber}</p>
                    <p className="text-xs text-white/55 mt-1">{liveQueue.doctorName} · {liveQueue.token.room}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-white/45">Now Serving</p>
                    <p className="text-xl font-display font-medium tabular-nums text-teal-400">
                      {liveQueue.nowServing ? `#${liveQueue.nowServing.tokenNumber}` : '—'}
                    </p>
                  </div>
                </div>
                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-white/55 tabular-nums">
                    {liveQueue.token.status === 'IN_ROOM' ? 'Head into the consultation room' : liveQueue.token.status === 'DONE' ? 'Visit finished' : `${liveQueue.patientsAhead} ahead in queue`}
                  </span>
                  <span className="font-semibold text-teal-300 tabular-nums">
                    {liveQueue.token.status === 'IN_ROOM' ? 'Now' : `~${liveQueue.estimatedWaitMinutes} min`}
                  </span>
                </div>
              </div>
            )}

            {/* Latest Lab Snapshot */}
            {labs[0] && (
              <div className="mac-surface mac-surface-hover rounded-[2rem] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Latest Lab</span>
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-accent/15 text-accent">{labs[0].status}</span>
                </div>
                <p className="font-display font-medium text-lg leading-snug">{labs[0].name}</p>
                <p className="text-xs text-muted-foreground">{labs[0].lab} · {labs[0].date}</p>
                <button
                  type="button"
                  onClick={() => setExplainItem({ kind: 'lab', title: labs[0].name, details: labs[0].result })}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline pt-1"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Explain this report
                </button>
              </div>
            )}
          </div>
        </div>

        <AiExplainerModal item={explainItem} onClose={() => setExplainItem(null)} />
        </div>
      </div>
    </PageTransition>
  );
}
