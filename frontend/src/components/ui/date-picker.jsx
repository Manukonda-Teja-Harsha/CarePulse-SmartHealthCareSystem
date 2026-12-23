import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { MacSelect } from './select';
import { cn } from '../../lib/utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function toIso(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIso(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatDisplay(iso) {
  const d = parseIso(iso);
  if (!d) return '';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

const SIZE_CLASSES = {
  sm: 'h-9 px-3 text-xs rounded-xl',
  md: 'h-11 px-3.5 text-sm rounded-xl',
  lg: 'h-14 px-4 text-sm rounded-xl',
  pill: 'h-10 px-3.5 text-xs rounded-2xl',
};

/**
 * Custom dark MacBook frosted-glass Calendar DatePicker popover.
 * Supports appointment dot indicators, Today/Clear shortcuts, and fast month/year jumps.
 */
export function DatePicker({
  value = '',
  onChange,
  placeholder = 'Select date',
  size = 'md',
  variant = 'field',
  className,
  appointmentCounts,
  required = false,
  disabled = false,
  clearable = true,
  align = 'left',
  id,
  name,
  ariaLabel,
}) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const todayIso = useMemo(() => toIso(new Date()), []);
  const selectedDate = useMemo(() => parseIso(value), [value]);
  const [viewYear, setViewYear] = useState(() => (selectedDate || new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (selectedDate || new Date()).getMonth());
  const [coords, setCoords] = useState({ top: 0, left: 0, openUp: false });

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const list = [];
    for (let y = current + 5; y >= current - 105; y--) list.push(y);
    return list;
  }, []);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 308;
    const popH = 340;
    const openUp = window.innerHeight - rect.bottom < popH + 14 && rect.top > popH + 14;
    let left = align === 'right' ? rect.right - popW : rect.left;
    left = Math.max(12, Math.min(left, window.innerWidth - popW - 12));
    setCoords({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      left,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popoverRef.current?.contains(e.target) ||
        e.target.closest?.('[data-mac-popover="true"]')
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onReposition = () => updatePosition();

    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onReposition);
    window.addEventListener('scroll', onReposition, true);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onReposition);
      window.removeEventListener('scroll', onReposition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, align]);

  const calendarDays = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthDays - i);
      cells.push({ date: d, iso: toIso(d), outside: true });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ date: d, iso: toIso(d), outside: false });
    }
    const remainder = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remainder; i++) {
      const d = new Date(viewYear, viewMonth + 1, i);
      cells.push({ date: d, iso: toIso(d), outside: true });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      const base = selectedDate || new Date();
      setViewYear(base.getFullYear());
      setViewMonth(base.getMonth());
      updatePosition();
    }
    setOpen((v) => !v);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePick = (iso) => {
    onChange?.(iso);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const isPill = variant === 'pill';

  return (
    <div className={cn('relative', isPill ? 'inline-block shrink-0' : 'w-full', className)}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        onClick={handleToggle}
        className={cn(
          'inline-flex items-center justify-between gap-2 border transition-all duration-200 cursor-pointer',
          isPill
            ? 'mac-surface h-10 px-3.5 rounded-2xl text-xs text-white/80 hover:text-white hover:border-teal-400/55'
            : 'w-full bg-[#131317]/95 border-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] hover:border-white/28 hover:bg-[#1a1a20]/95',
          'focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/25',
          open && 'border-teal-400/80 ring-2 ring-teal-500/20',
          disabled && 'opacity-50 cursor-not-allowed',
          !isPill && (SIZE_CLASSES[size] || SIZE_CLASSES.md)
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <CalendarDays className={cn('shrink-0 text-teal-400', isPill ? 'w-3.5 h-3.5' : 'w-4 h-4')} />
          <span className={cn('truncate', !value && 'text-white/45')}>
            {value ? formatDisplay(value) : placeholder}
          </span>
        </span>
        {clearable && value && !disabled && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              onChange?.('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.stopPropagation();
                e.preventDefault();
                onChange?.('');
              }
            }}
            className="p-0.5 rounded-full text-white/40 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </span>
        )}
      </button>

      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          required
          value={value ?? ''}
          onChange={() => {}}
          className="sr-only pointer-events-none"
        />
      )}

      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={popoverRef}
              role="dialog"
              aria-label="Calendar date picker"
              initial={{ opacity: 0, y: coords.openUp ? 8 : -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                left: coords.left,
                width: 308,
                zIndex: 9999,
              }}
              className={cn(
                'p-4 rounded-[1.5rem] select-none',
                'bg-[#131317]/95 backdrop-blur-2xl border border-white/14',
                'shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_28px_70px_-18px_rgba(0,0,0,0.88)]'
              )}
            >
              {/* Header: Prev / Month + Year selectors / Next */}
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Previous month"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center border border-white/10 bg-white/[0.04] text-white/75 hover:text-white hover:bg-white/[0.1] hover:border-white/25 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-1.5">
                  <MacSelect
                    size="sm"
                    ariaLabel="Month"
                    value={String(viewMonth)}
                    onChange={(val) => setViewMonth(Number(val))}
                    className="w-[82px]"
                    menuClassName="max-h-[210px]"
                    options={MONTHS.map((m, idx) => ({ value: String(idx), label: m.slice(0, 3), sublabel: m }))}
                  />
                  <MacSelect
                    size="sm"
                    ariaLabel="Year"
                    value={String(viewYear)}
                    onChange={(val) => setViewYear(Number(val))}
                    className="w-[82px]"
                    menuClassName="max-h-[210px]"
                    options={yearOptions.map((y) => ({ value: String(y), label: String(y) }))}
                  />
                </div>

                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Next month"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center border border-white/10 bg-white/[0.04] text-white/75 hover:text-white hover:bg-white/[0.1] hover:border-white/25 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Weekday row */}
              <div className="grid grid-cols-7 gap-1 mb-1.5">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd}
                    className="h-7 flex items-center justify-center text-[10px] font-semibold uppercase tracking-wider text-white/40"
                  >
                    {wd}
                  </div>
                ))}
              </div>

              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1">
                {calendarDays.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  const count = appointmentCounts?.[cell.iso] || 0;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => handlePick(cell.iso)}
                      title={count > 0 ? `${count} appointment${count > 1 ? 's' : ''}` : undefined}
                      className={cn(
                        'relative h-9 w-full rounded-xl flex flex-col items-center justify-center text-xs tabular-nums transition-all duration-150 cursor-pointer',
                        isSelected
                          ? 'bg-white text-neutral-950 font-bold shadow-[0_2px_12px_rgba(255,255,255,0.22)]'
                          : isToday
                            ? 'ring-1 ring-teal-400/75 text-teal-300 font-semibold bg-teal-500/10 hover:bg-teal-500/20'
                            : cell.outside
                              ? 'text-white/22 hover:text-white/60 hover:bg-white/[0.06]'
                              : 'text-white/85 hover:bg-white/[0.1] hover:text-white'
                      )}
                    >
                      <span>{cell.date.getDate()}</span>
                      {count > 0 && (
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full absolute bottom-1',
                            isSelected ? 'bg-teal-600' : 'bg-teal-400'
                          )}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Footer shortcuts */}
              <div className="flex items-center justify-between gap-2 mt-3.5 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => handlePick(todayIso)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-teal-500/15 text-teal-300 hover:bg-teal-500/25 border border-teal-500/30 transition-colors cursor-pointer"
                >
                  Today
                </button>
                {clearable && (
                  <button
                    type="button"
                    onClick={() => handlePick('')}
                    className="px-3 py-1.5 rounded-full text-xs font-medium text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
