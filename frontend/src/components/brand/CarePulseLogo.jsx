import { cn } from '../../lib/utils';

export function CarePulseLogo({ className, size = 'md', showTagline = false }) {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <span
        className={cn(
          'rounded-xl bg-accent flex items-center justify-center shadow-sm shadow-accent/25 shrink-0',
          iconSizes[size]
        )}
      >
        <svg viewBox="0 0 32 32" fill="none" className="w-[68%] h-[68%]" aria-hidden="true">
          <path
            d="M4 17h6l3-9 5 16 3-7h7"
            stroke="#FFFFFF"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className={cn('font-display font-bold tracking-tight text-foreground', textSizes[size])}>
          Care<span className="text-accent">Pulse</span>
        </span>
        {showTagline && (
          <span className="text-[10px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">
            Smart Healthcare
          </span>
        )}
      </span>
    </span>
  );
}
