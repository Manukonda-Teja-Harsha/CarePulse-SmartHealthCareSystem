import { cn } from '../../lib/utils';

const TONES = {
  emerald: { wrap: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20', dot: 'bg-emerald-400' },
  amber: { wrap: 'bg-amber-500/15 text-amber-300 border-amber-500/20', dot: 'bg-amber-400' },
  teal: { wrap: 'bg-teal-500/15 text-teal-300 border-teal-500/20', dot: 'bg-teal-400' },
  red: { wrap: 'bg-red-500/15 text-red-400 border-red-500/20', dot: 'bg-red-400' },
  muted: { wrap: 'bg-white/10 text-white/65 border-white/10', dot: 'bg-white/50' },
};

export function StatusPill({ label, tone = 'muted', pulse = false, className }) {
  const style = TONES[tone] || TONES.muted;
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap', style.wrap, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', style.dot, pulse && 'animate-pulse')} />
      {label}
    </span>
  );
}
