import { useMemo } from 'react';
import { DatePicker } from '../ui/date-picker';
import { cn, getUpcomingSevenDays } from '../../lib/utils';

export function DayPickerBar({ appointments = [], selectedDate, onSelectDate }) {
  const days = useMemo(() => getUpcomingSevenDays(), []);
  const weekSet = useMemo(() => new Set(days.map(d => d.iso)), [days]);

  const counts = useMemo(() => {
    const map = {};
    let weekTotal = 0;
    for (const apt of appointments) {
      if (apt.status === 'Cancelled' || apt.rawStatus === 'CANCELLED') continue;
      const iso = String(apt.date || '').split('T')[0];
      map[iso] = (map[iso] || 0) + 1;
      if (weekSet.has(iso)) weekTotal++;
    }
    return { map, weekTotal };
  }, [appointments, weekSet]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5 p-1.5 mac-surface rounded-2xl max-w-full overflow-x-auto sidebar-no-scroll">
        <button
          type="button"
          onClick={() => onSelectDate('week')}
          className={cn(
            'inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors',
            selectedDate === 'week'
              ? 'bg-white text-neutral-950 font-semibold'
              : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
          )}
        >
          <span>Next 7 Days</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
              selectedDate === 'week' ? 'bg-neutral-950/15 text-neutral-950' : 'bg-teal-500/20 text-teal-300'
            )}
          >
            {counts.weekTotal}
          </span>
        </button>

        {days.map(d => {
          const active = selectedDate === d.iso;
          const cnt = counts.map[d.iso] || 0;
          return (
            <button
              key={d.iso}
              type="button"
              onClick={() => onSelectDate(d.iso)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors',
                active
                  ? 'bg-white text-neutral-950 font-semibold'
                  : 'text-white/65 hover:text-white hover:bg-white/[0.06]'
              )}
            >
              <span>{d.label}</span>
              <span
                className={cn(
                  'px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
                  active
                    ? 'bg-neutral-950/15 text-neutral-950'
                    : cnt > 0
                      ? 'bg-teal-500/20 text-teal-300'
                      : 'bg-white/[0.06] text-white/35'
                )}
              >
                {cnt}
              </span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onSelectDate('all')}
          className={cn(
            'px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors',
            selectedDate === 'all'
              ? 'bg-white text-neutral-950 font-semibold'
              : 'text-white/55 hover:text-white hover:bg-white/[0.06]'
          )}
        >
          All
        </button>
      </div>

      {/* Styled MacBook calendar date picker with live appointment dots */}
      <DatePicker
        variant="pill"
        align="right"
        value={selectedDate !== 'week' && selectedDate !== 'all' ? selectedDate : ''}
        onChange={(iso) => onSelectDate(iso || 'week')}
        placeholder="Pick date"
        appointmentCounts={counts.map}
        ariaLabel="Pick a specific date"
      />
    </div>
  );
}
