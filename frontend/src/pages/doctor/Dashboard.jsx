import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, FileText, Calendar as CalendarIcon, ArrowRight, Search, Activity, Loader2, Sparkles, ClipboardList } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { Button } from '../../components/ui/button';
import { PageTransition } from '../../components/ui/page-transition';
import { DoctorBackground } from '../../components/backgrounds/DoctorBackground';
import { doctorService } from '../../services/doctor';

export default function DoctorDashboard() {
  const user = useAuthStore(state => state.user);
  const [labs, setLabs] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [availabilitySlots, setAvailabilitySlots] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    async function loadDoctorData() {
      setIsLoading(true);
      try {
        const [apts, pats, avail, labData] = await Promise.all([
          doctorService.getAppointments(),
          doctorService.getPatients(),
          doctorService.getAvailability(),
          doctorService.getLabs(),
        ]);
        setAppointments(apts);
        setPatients(pats);
        setAvailabilitySlots(avail);
        setLabs(labData);
      } catch (err) {
        console.error('Failed to load doctor dashboard data:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadDoctorData();
  }, []);

  const myAppointments = appointments.filter(a => {
    const isNotCompleted = a.status !== 'Completed' && a.rawStatus !== 'COMPLETED';
    const patientName = a.patient?.name || '';
    return isNotCompleted && patientName.toLowerCase().includes(searchTerm.toLowerCase());
  });
  const pendingLabs = labs.filter(l => l.status !== 'Completed');
  const displayName = user?.name?.startsWith('Dr.') ? user.name : `Dr. ${user?.name || 'Doctor'}`;

  return (
    <PageTransition>
      <div className="relative min-h-[calc(100vh-5rem)] overflow-hidden">
        {/* Infinite looping clinical/doctor background video */}
        <DoctorBackground />

        <div className="relative z-10 px-6 md:px-10 lg:px-12 py-10 max-w-7xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent mb-2">Clinical Workspace</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">{displayName}</h1>
            <p className="text-muted-foreground text-base">Your schedule, patients, and pending reviews in one view.</p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/doctor/clinical">
              <Button variant="outline" className="rounded-full gap-2 px-5"><ClipboardList className="w-4 h-4" /> Clinical Hub</Button>
            </Link>
            <Link to="/doctor/ai">
              <Button className="rounded-full gap-2 px-5"><Sparkles className="w-4 h-4" /> AI Scribe</Button>
            </Link>
          </div>
        </header>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          {[
            { label: 'Active Appointments', value: isLoading ? '—' : String(myAppointments.length), icon: Users, path: '/doctor/schedule', note: 'Upcoming visits' },
            { label: 'Pending Lab Reviews', value: isLoading ? '—' : String(pendingLabs.length), icon: FileText, path: '/doctor/clinical', note: 'Needs attention' },
            { label: 'Availability Slots', value: isLoading ? '—' : String(availabilitySlots.length), icon: CalendarIcon, path: '/doctor/schedule', note: 'Weekly schedule' },
          ].map(stat => (
            <Link
              to={stat.path}
              key={stat.label}
              className="mac-surface mac-surface-hover rounded-[2rem] p-7 flex items-center justify-between group"
            >
              <div>
                <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                <p className="text-4xl font-display font-medium">{stat.value}</p>
                <p className="text-xs text-accent mt-1">{stat.note}</p>
              </div>
              <div className="w-14 h-14 rounded-2xl bg-muted/70 flex items-center justify-center group-hover:bg-accent group-hover:text-white transition-colors">
                <stat.icon className="w-6 h-6" />
              </div>
            </Link>
          ))}
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Schedule List */}
          <div className="lg:col-span-8 mac-surface rounded-[2rem] p-7 md:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-2xl font-display font-medium">Upcoming Schedule</h2>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60 z-10 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Filter patient..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-10 bg-background border border-border rounded-full pl-10 pr-4 text-sm focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-2">
                <Loader2 className="w-7 h-7 animate-spin text-accent" />
                <p className="text-sm">Loading schedule…</p>
              </div>
            ) : myAppointments.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No upcoming appointments match your filter.</p>
            ) : (
              <div className="space-y-3">
                {myAppointments.map(apt => (
                  <Link
                    key={apt.id}
                    to={`/doctor/patients/${apt.patientId}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border border-border rounded-2xl hover:border-accent hover:bg-muted/30 transition-all gap-4 group"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-20 text-xs font-mono text-muted-foreground shrink-0">{apt.time}</div>
                      <div>
                        <h4 className="font-semibold text-base group-hover:text-accent transition-colors">{apt.patient?.name || 'Patient'}</h4>
                        <p className="text-xs text-muted-foreground">{apt.reason || 'General Consultation'} · {apt.type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-full text-xs font-medium bg-accent/15 text-accent">{apt.status}</span>
                      <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-accent group-hover:translate-x-1 transition-all" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* High Contrast Recent Labs Panel */}
          <div className="lg:col-span-4 bg-neutral-950/90 backdrop-blur-md border border-white/10 text-white rounded-[2rem] p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Diagnostics</p>
              <h2 className="text-2xl font-display font-medium mb-6">Recent Labs</h2>
              <div className="space-y-4">
                {labs.slice(0, 4).map(lab => {
                  const p = patients.find(pt => pt.id === lab.patientId);
                  return (
                    <Link
                      to="/doctor/clinical"
                      key={lab.id}
                      className="block p-3.5 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors group"
                    >
                      <h4 className="text-sm font-medium group-hover:text-teal-400 transition-colors">{lab.patientName || p?.name}</h4>
                      <p className="text-xs text-white/60 mt-0.5">{lab.test || lab.testName}</p>
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase text-teal-400 mt-2">
                        <Activity className="w-3 h-3" /> {lab.status}
                      </span>
                    </Link>
                  );
                })}
                {labs.length === 0 && <p className="text-sm text-white/50">No lab reports yet.</p>}
              </div>
            </div>

            <Link
              to="/doctor/clinical"
              className="flex items-center justify-between w-full mt-8 pt-5 border-t border-white/15 text-sm font-medium hover:text-teal-400 transition-colors group"
            >
              <span>Open Clinical Hub</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
        </div>
      </div>
    </PageTransition>
  );
}
