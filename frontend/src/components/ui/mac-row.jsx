import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

export function MacWindowDots({ label }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span className="w-2.5 h-2.5 rounded-full bg-white/15 group-hover:bg-rose-500/80 transition-colors" />
        <span className="w-2.5 h-2.5 rounded-full bg-white/15 group-hover:bg-amber-400/80 transition-colors" />
        <span className="w-2.5 h-2.5 rounded-full bg-white/15 group-hover:bg-emerald-500/80 transition-colors" />
      </div>
      {label && <span className="text-[11px] font-mono tracking-wider uppercase text-white/40">{label}</span>}
    </div>
  );
}

export function EditorialListRow({
  index,
  title,
  subtitle,
  meta,
  badge,
  badgeClass,
  to,
  onClick,
  delay = 0,
  action,
  className,
}) {
  const num = typeof index === 'number' ? String(index + 1).padStart(2, '0') : index;

  const content = (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 w-full">
      <div className="flex items-start sm:items-center gap-4 md:gap-8 min-w-0">
        {num && (
          <span className="font-mono text-xs md:text-sm text-teal-400/80 group-hover:text-teal-300 shrink-0 w-7 pt-1 sm:pt-0 transition-colors">
            {num}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-lg md:text-2xl font-display font-medium text-white group-hover:text-teal-300 transition-colors break-words">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs md:text-sm text-white/55 mt-0.5 line-clamp-2 sm:truncate">{subtitle}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 md:gap-6 shrink-0 pl-11 md:pl-0">
        {meta && <span className="text-xs md:text-sm text-white/60 whitespace-nowrap">{meta}</span>}
        {badge && (
          <span className={cn('px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap', badgeClass || 'bg-white/10 text-white/80')}>
            {badge}
          </span>
        )}
        {action ? (
          <div onClick={(e) => e.stopPropagation()}>{action}</div>
        ) : (
          <span className="w-10 h-10 md:w-11 md:h-11 rounded-full border border-white/15 flex items-center justify-center text-white/70 group-hover:bg-accent group-hover:border-accent group-hover:text-white group-hover:rotate-12 transition-all duration-300 shrink-0">
            <ArrowUpRight className="w-4 h-4 md:w-5 md:h-5" />
          </span>
        )}
      </div>
    </div>
  );

  const rowClasses = cn(
    'group editorial-row flex items-center py-6 md:py-7 border-b border-white/10 rounded-xl cursor-pointer',
    className
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, delay: Math.min(delay, 0.35), ease: [0.16, 1, 0.3, 1] }}
    >
      {to ? (
        <Link to={to} className={rowClasses}>
          {content}
        </Link>
      ) : (
        <div onClick={onClick} className={rowClasses} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
          {content}
        </div>
      )}
    </motion.div>
  );
}
