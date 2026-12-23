import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock } from 'lucide-react';
import { cn } from '../../lib/utils';

const SIZE_CLASSES = {
  sm: 'h-9 px-3 text-xs rounded-xl',
  md: 'h-11 px-3.5 text-sm rounded-xl',
  lg: 'h-14 px-4 text-sm rounded-xl',
};

function parse24h(val) {
  if (!val || !val.includes(':')) return { hour12: 9, minute: 0, period: 'AM' };
  const [hStr, mStr] = val.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return { hour12: 9, minute: 0, period: 'AM' };
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return { hour12, minute: m, period };
}

function to24h(hour12, minute, period) {
  let h = hour12 % 12;
  if (period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function formatDisplay(val) {
  if (!val) return '';
  const { hour12, minute, period } = parse24h(val);
  return `${String(hour12).padStart(2, '0')}:${String(minute).padStart(2, '0')} ${period}`;
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = [0, 15, 30, 45];

/**
 * Custom dark MacBook frosted-glass TimePicker popover.
 * Stores standard 24-hour "HH:mm" string for full HTML/backend compatibility.
 */
export function TimePicker({
  value = '',
  onChange,
  placeholder = 'Select time',
  size = 'md',
  className,
  required = false,
  disabled = false,
  id,
  name,
  ariaLabel,
}) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, openUp: false });

  const parsed = useMemo(() => parse24h(value), [value]);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const popW = 248;
    const popH = 264;
    const openUp = window.innerHeight - rect.bottom < popH + 14 && rect.top > popH + 14;
    let left = rect.left;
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
      if (triggerRef.current?.contains(e.target) || popoverRef.current?.contains(e.target)) return;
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
  }, [open]);

  const updatePart = (next) => {
    const hour12 = next.hour12 ?? parsed.hour12;
    const minute = next.minute ?? parsed.minute;
    const period = next.period ?? parsed.period;
    onChange?.(to24h(hour12, minute, period));
  };

  return (
    <div className={cn('relative w-full', className)}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={ariaLabel || placeholder}
        onClick={() => {
          if (disabled) return;
          if (!open) updatePosition();
          setOpen((v) => !v);
        }}
        className={cn(
          'w-full inline-flex items-center justify-between gap-2 border transition-all duration-200 cursor-pointer',
          'bg-[#131317]/95 border-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
          'hover:border-white/28 hover:bg-[#1a1a20]/95',
          'focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/25',
          open && 'border-teal-400/80 ring-2 ring-teal-500/20',
          disabled && 'opacity-50 cursor-not-allowed',
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        )}
      >
        <span className="inline-flex items-center gap-2 min-w-0 tabular-nums">
          <Clock className="w-4 h-4 shrink-0 text-teal-400" />
          <span className={cn('truncate', !value && 'text-white/45')}>
            {value ? formatDisplay(value) : placeholder}
          </span>
        </span>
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
              aria-label="Time picker"
              initial={{ opacity: 0, y: coords.openUp ? 8 : -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                left: coords.left,
                width: 248,
                zIndex: 9999,
              }}
              className={cn(
                'p-3.5 rounded-[1.5rem] select-none',
                'bg-[#131317]/95 backdrop-blur-2xl border border-white/14',
                'shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_28px_70px_-18px_rgba(0,0,0,0.88)]'
              )}
            >
              {/* AM / PM toggle */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-white/[0.06] mb-3">
                {['AM', 'PM'].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updatePart({ period: p })}
                    className={cn(
                      'py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer',
                      parsed.period === p
                        ? 'bg-white text-neutral-950 shadow-sm'
                        : 'text-white/60 hover:text-white'
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Hours */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40 px-2 mb-1.5">
                    Hour
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => updatePart({ hour12: h })}
                        className={cn(
                          'h-8 rounded-lg text-xs tabular-nums transition-colors cursor-pointer',
                          parsed.hour12 === h
                            ? 'bg-teal-500/25 text-teal-200 font-semibold border border-teal-400/50'
                            : 'text-white/75 hover:bg-white/[0.08] hover:text-white border border-transparent'
                        )}
                      >
                        {String(h).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Minutes */}
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40 px-2 mb-1.5">
                    Min
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    {MINUTES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updatePart({ minute: m })}
                        className={cn(
                          'h-8 rounded-lg text-xs tabular-nums transition-colors cursor-pointer',
                          parsed.minute === m
                            ? 'bg-teal-500/25 text-teal-200 font-semibold border border-teal-400/50'
                            : 'text-white/75 hover:bg-white/[0.08] hover:text-white border border-transparent'
                        )}
                      >
                        :{String(m).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!value) onChange?.(to24h(parsed.hour12, parsed.minute, parsed.period));
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="w-full mt-3 h-9 rounded-full bg-white text-neutral-950 text-xs font-semibold hover:bg-white/90 transition-colors cursor-pointer"
              >
                Done
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
