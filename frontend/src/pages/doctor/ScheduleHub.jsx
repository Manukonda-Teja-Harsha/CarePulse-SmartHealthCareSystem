import { useState } from 'react';
import { Calendar, Clock, BellRing } from 'lucide-react';
import { motion } from 'framer-motion';
import DoctorAppointments from './Appointments';
import DoctorSchedule from './Schedule';
import LiveQueuePanel from './LiveQueuePanel';
import { PageTransition } from '../../components/ui/page-transition';
import { cn } from '../../lib/utils';

const TABS = [
  { key: 'appointments', label: 'Appointments', icon: Calendar },
  { key: 'queue', label: 'Live Queue', icon: BellRing },
  { key: 'availability', label: 'Availability', icon: Clock },
];

export default function ScheduleHub({ defaultTab = 'appointments' }) {
  const [tab, setTab] = useState(defaultTab);

  return (
    <PageTransition>
      <div className="pt-8 px-6 md:px-10 lg:px-14">
        <div className="flex gap-1.5 p-1.5 mac-surface rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll">
          {TABS.map(item => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={cn(
                  'relative flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors',
                  active ? 'text-neutral-950' : 'text-white/60 hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="schedule-hub-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 bg-white rounded-xl"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        {tab === 'appointments' && <DoctorAppointments />}
        {tab === 'queue' && <LiveQueuePanel />}
        {tab === 'availability' && <DoctorSchedule />}
      </div>
    </PageTransition>
  );
}
