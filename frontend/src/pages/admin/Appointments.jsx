import { useEffect, useMemo, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { PageTransition } from '../../components/ui/page-transition';
import { EditorialListRow, MacWindowDots } from '../../components/ui/mac-row';
import { DayPickerBar } from '../../components/appointments/DayPickerBar';
import { getUpcomingSevenDays } from '../../lib/utils';
import { adminService } from '../../services/admin';
import { useRealtimeEvents } from '../../lib/realtime';

export default function AdminAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDate, setSelectedDate] = useState('week');

  useEffect(() => {
    async function loadAppointments() {
      try {
        setIsLoading(true);
        const data = await adminService.getAppointments();
        setAppointments(data);
      } catch (err) {
        console.error('Failed to load admin appointments:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadAppointments();
  }, []);

  useRealtimeEvents(['APPOINTMENT_CHANGED', 'APPOINTMENT_UPDATED'], () => {
    adminService.getAppointments().then(setAppointments);
  });

  const weekSet = useMemo(() => new Set(getUpcomingSevenDays().map(d => d.iso)), []);

  const filtered = appointments
    .filter(a => {
      const iso = String(a.date || '').split('T')[0];
      const matchDate = selectedDate === 'all'
        ? true
        : selectedDate === 'week'
          ? weekSet.has(iso) && a.status !== 'Cancelled'
          : iso === selectedDate;
      const matchSearch = !searchTerm ||
        a.doctorName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        a.patientName?.toLowerCase().includes(searchTerm.toLowerCase());
      return matchDate && matchSearch;
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  const viewLabel = selectedDate === 'week' ? 'next-7-days' : selectedDate === 'all' ? 'all' : selectedDate;

  return (
    <PageTransition>
      <div className="px-6 md:px-10 lg:px-14 py-10 max-w-6xl space-y-6">
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-2">Operations</p>
            <h1 className="text-4xl md:text-6xl font-display font-medium tracking-tight mb-2">Appointments</h1>
            <p className="text-white/55 text-sm">Click any day or pick a date to view scheduled visits.</p>
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/60 w-4 h-4 z-10 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by doctor or patient..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full h-11 mac-surface rounded-full pl-11 pr-9 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-accent"
            />
            {searchTerm && (
              <button onClick={() => setSearchTerm('')} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white z-10">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <DayPickerBar
          appointments={appointments}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />

        <div className="group mac-surface rounded-[2.25rem] p-6 md:p-9 space-y-4">
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <MacWindowDots label={`admin / ${viewLabel}`} />
            <span className="text-xs font-mono text-white/45 tabular-nums">{filtered.length} patients</span>
          </div>

          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-white/55 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-accent" />
              <p className="text-sm">Loading appointments...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-white/50 text-sm">No appointments scheduled for this date.</div>
          ) : (
            <div>
              {filtered.map((apt, idx) => (
                <EditorialListRow
                  key={apt.id}
                  index={idx}
                  title={apt.patientName}
                  subtitle={`with ${apt.doctorName} · ${apt.type}`}
                  meta={`${apt.date} · ${apt.time}`}
                  badge={apt.status}
                  badgeClass={
                    apt.status === 'Completed'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : apt.status === 'Cancelled'
                        ? 'bg-red-500/15 text-red-400'
                        : 'bg-teal-500/15 text-teal-300'
                  }
                  delay={idx * 0.04}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
