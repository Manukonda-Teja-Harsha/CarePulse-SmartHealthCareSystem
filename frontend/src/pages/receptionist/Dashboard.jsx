import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Calendar, BellRing, UserPlus, ArrowRight } from 'lucide-react';
import { accountsService } from '../../services/receptionist';
import { adminService } from '../../services/admin';
import { useRealtimeEvents } from '../../lib/realtime';
import { queueService } from '../../services/queue';
import { PageTransition } from '../../components/ui/page-transition';
import { Button } from '../../components/ui/button';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { StatusPill } from '../../components/ui/status-pill';

export default function ReceptionistDashboard() {
  const [counts, setCounts] = useState({ patients: 0, doctors: 0, appointments: 0, waiting: 0 });
  const [recentTokens, setRecentTokens] = useState([]);

  const refresh = () => {
    Promise.all([
      accountsService.getAllAccounts(),
      adminService.getAppointments(),
      queueService.getDoctorQueue(),
    ]).then(([accts, apts, tokens]) => {
      setCounts({
        patients: accts.patients.length,
        doctors: accts.doctors.filter(d => d.isActive).length,
        appointments: apts.filter(a => a.status === 'Upcoming').length,
        waiting: tokens.filter(t => t.status === 'WAITING').length,
      });
      setRecentTokens(tokens);
    }).catch(() => {});
  };

  useEffect(() => { refresh(); }, []);

  useRealtimeEvents(['QUEUE_UPDATED', 'RECEPTION_SIGNAL', 'CALL_NEXT_SIGNAL', 'APPOINTMENT_UPDATED', 'APPOINTMENT_CHANGED'], () => {
    refresh();
  });

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-8">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Front Desk</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Reception</h1>
            <p className="text-white/55 text-sm md:text-base">Register walk-in patients, issue UHIDs & OPD tokens, and manage bookings.</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/receptionist/patients?new=1">
              <Button className="rounded-full h-11 px-5 gap-2"><UserPlus className="w-4 h-4" /> Register Patient</Button>
            </Link>
            <Link to="/receptionist/queue">
              <Button variant="outline" className="rounded-full h-11 px-5 gap-2 border-white/15"><BellRing className="w-4 h-4" /> Issue Token</Button>
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Patients', val: counts.patients, icon: Users, to: '/receptionist/patients', note: 'UHID registered' },
            { label: 'Upcoming Visits', val: counts.appointments, icon: Calendar, to: '/receptionist/appointments', note: 'Scheduled' },
            { label: 'Waiting in OPD', val: counts.waiting, icon: BellRing, to: '/receptionist/queue', note: 'Live queue' },
            { label: 'Active Doctors', val: counts.doctors, icon: Users, to: '/receptionist/appointments', note: 'On duty' },
          ].map(item => (
            <Link key={item.label} to={item.to} className="mac-surface mac-surface-hover rounded-[2rem] p-6 group">
              <item.icon className="w-5 h-5 text-teal-400 mb-4" />
              <p className="text-xs text-white/55">{item.label}</p>
              <p className="text-4xl font-display font-medium tabular-nums mt-1">{item.val}</p>
              <p className="text-xs text-teal-400 mt-1">{item.note}</p>
            </Link>
          ))}
        </div>

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label="front-desk / live-queue" />
            <Link to="/receptionist/queue" className="text-xs text-teal-400 hover:underline inline-flex items-center gap-1">
              Manage Queue <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div>
            {recentTokens.slice(0, 5).map((tok, idx) => (
              <EditorialListRow
                key={tok.id}
                index={`#${tok.tokenNumber}`}
                title={tok.patientName}
                subtitle={`${tok.patientUhid || ''} · ${tok.visitType} · ${tok.room}`}
                delay={idx * 0.04}
                action={
                  <StatusPill
                    label={tok.status === 'IN_ROOM' ? 'In Room' : tok.status === 'DONE' ? 'Done' : 'Waiting'}
                    tone={tok.status === 'IN_ROOM' ? 'teal' : tok.status === 'DONE' ? 'emerald' : 'amber'}
                    pulse={tok.status === 'IN_ROOM'}
                  />
                }
              />
            ))}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
