import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

const SIZE_CLASSES = {
  sm: 'h-9 px-3 text-xs rounded-xl',
  md: 'h-11 px-3.5 text-sm rounded-xl',
  lg: 'h-14 px-4 text-sm rounded-xl',
  pill: 'h-10 px-4 text-sm rounded-full',
};

function normalizeOptions(options = []) {
  return options.map((opt) =>
    typeof opt === 'string' || typeof opt === 'number'
      ? { value: String(opt), label: String(opt) }
      : {
          value: String(opt.value),
          label: opt.label,
          sublabel: opt.sublabel,
          disabled: Boolean(opt.disabled),
        }
  );
}

/**
 * Reusable frosted-glass dark MacBook dropdown menu.
 * Renders its popover into document.body via portal so it never clips inside drawers/modals.
 */
export function MacSelect({
  value,
  onChange,
  options = [],
  placeholder = 'Select...',
  size = 'md',
  className,
  menuClassName,
  required = false,
  disabled = false,
  id,
  name,
  ariaLabel,
  align = 'left',
}) {
  const autoId = useId();
  const controlId = id || autoId;
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 200, openUp: false });

  const normalized = useMemo(() => normalizeOptions(options), [options]);
  const selected = useMemo(
    () => normalized.find((o) => o.value === String(value ?? '')),
    [normalized, value]
  );

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedHeight = Math.min(normalized.length * 40 + 16, 280);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estimatedHeight + 16 && rect.top > estimatedHeight + 16;
    const minWidth = Math.max(rect.width, size === 'sm' ? 110 : 180);
    let left = align === 'right' ? rect.right - minWidth : rect.left;
    left = Math.max(12, Math.min(left, window.innerWidth - minWidth - 12));
    setCoords({
      top: openUp ? rect.top - 8 : rect.bottom + 8,
      left,
      width: minWidth,
      openUp,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onOutside = (e) => {
      if (triggerRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => {
          const next = (prev + 1) % normalized.length;
          return next;
        });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (prev <= 0 ? normalized.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && activeIndex >= 0 && normalized[activeIndex] && !normalized[activeIndex].disabled) {
        e.preventDefault();
        onChange?.(normalized[activeIndex].value);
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
  }, [open, activeIndex, normalized.length]);

  const handleToggle = () => {
    if (disabled) return;
    if (!open) {
      const idx = normalized.findIndex((o) => o.value === String(value ?? ''));
      setActiveIndex(idx);
      updatePosition();
    }
    setOpen((v) => !v);
  };

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    onChange?.(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={cn('relative', size === 'pill' ? 'inline-block' : 'w-full', className)}>
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={handleToggle}
        className={cn(
          'w-full inline-flex items-center justify-between gap-2.5 border text-left transition-all duration-200 cursor-pointer',
          'bg-[#131317]/95 border-white/14 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
          'hover:border-white/28 hover:bg-[#1a1a20]/95',
          'focus:outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-500/25',
          open && 'border-teal-400/80 ring-2 ring-teal-500/20 bg-[#1a1a20]',
          disabled && 'opacity-50 cursor-not-allowed',
          SIZE_CLASSES[size] || SIZE_CLASSES.md
        )}
      >
        <span className={cn('truncate', !selected && 'text-white/45')}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cn(
            'w-4 h-4 shrink-0 text-teal-400/85 transition-transform duration-200',
            open && 'rotate-180 text-teal-300'
          )}
        />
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
            <motion.ul
              ref={menuRef}
              role="listbox"
              aria-labelledby={controlId}
              data-mac-popover="true"
              initial={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: coords.openUp ? 4 : -4, scale: 0.97 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'fixed',
                top: coords.openUp ? undefined : coords.top,
                bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
                left: coords.left,
                minWidth: coords.width,
                maxWidth: 'min(92vw, 360px)',
                zIndex: 10010,
              }}
              className={cn(
                'max-h-[268px] overflow-y-auto p-1.5 rounded-2xl',
                'bg-[#131317]/95 backdrop-blur-2xl border border-white/14',
                'shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_60px_-16px_rgba(0,0,0,0.85)]',
                menuClassName
              )}
            >
              {normalized.length === 0 ? (
                <li className="px-3 py-2.5 text-xs text-white/40 text-center">No options available</li>
              ) : (
                normalized.map((opt, idx) => {
                  const isSelected = opt.value === String(value ?? '');
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={`${opt.value}-${idx}`}
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(opt)}
                      className={cn(
                        'flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer select-none',
                        opt.disabled && 'opacity-35 cursor-not-allowed',
                        isSelected
                          ? 'bg-teal-500/18 text-teal-200 font-medium'
                          : isActive
                            ? 'bg-white/[0.08] text-white'
                            : 'text-white/80 hover:bg-white/[0.07] hover:text-white'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{opt.label}</div>
                        {opt.sublabel && (
                          <div className="text-[11px] text-white/45 truncate mt-0.5">{opt.sublabel}</div>
                        )}
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-teal-400 shrink-0" />}
                    </li>
                  );
                })
              )}
            </motion.ul>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
