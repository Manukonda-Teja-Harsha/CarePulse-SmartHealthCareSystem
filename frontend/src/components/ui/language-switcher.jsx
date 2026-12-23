import { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useTranslation } from '../../i18n/useTranslation';
import { cn } from '../../lib/utils';

export function LanguageSwitcher({ className, compact = false }) {
  const { lang, setLang, language, languages } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  return (
    <div ref={ref} data-no-translate="true" className={cn('relative', className)}>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-label="Select language"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] hover:bg-white/10 text-white/85 hover:text-white transition-colors text-xs font-medium',
          compact ? 'h-9 px-3' : 'h-9 px-3.5'
        )}
      >
        <Globe className="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span>{compact ? language.short : language.nativeLabel}</span>
        <ChevronDown className={cn('w-3 h-3 text-white/50 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 rounded-2xl bg-[#121216]/95 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 z-[95]">
          <p className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-white/40">
            Language / భాష
          </p>
          {languages.map(item => {
            const active = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLang(item.code);
                  setOpen(false);
                }}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-sm transition-colors',
                  active ? 'bg-teal-500/20 text-teal-300 font-semibold' : 'text-white/80 hover:bg-white/[0.07] hover:text-white'
                )}
              >
                <span className="flex flex-col leading-tight">
                  <span>{item.nativeLabel}</span>
                  <span className="text-[10px] text-white/45 font-normal">{item.label}</span>
                </span>
                {active && <Check className="w-4 h-4 text-teal-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
