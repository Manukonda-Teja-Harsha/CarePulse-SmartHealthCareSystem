import { useState } from 'react';
import { Pill, Edit3, FlaskConical } from 'lucide-react';
import DoctorPrescriptions from './Prescriptions';
import DoctorNotes from './Notes';
import DoctorLabs from './Labs';
import { PageTransition } from '../../components/ui/page-transition';
import { cn } from '../../lib/utils';

const TABS = [
  { key: 'prescriptions', label: 'Prescriptions', icon: Pill },
  { key: 'notes', label: 'Clinical Notes', icon: Edit3 },
  { key: 'labs', label: 'Lab Reports', icon: FlaskConical },
];

export default function ClinicalHub({ defaultTab = 'prescriptions' }) {
  const [tab, setTab] = useState(defaultTab);

  return (
    <PageTransition>
      <div className="pt-8 px-6 md:px-10">
        <div className="flex gap-2 p-1.5 bg-card border border-border rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll mb-2">
          {TABS.map(item => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setTab(item.key)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                  active ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                )}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="-mt-6">
        {tab === 'prescriptions' && <DoctorPrescriptions />}
        {tab === 'notes' && <DoctorNotes />}
        {tab === 'labs' && <DoctorLabs />}
      </div>
    </PageTransition>
  );
}
