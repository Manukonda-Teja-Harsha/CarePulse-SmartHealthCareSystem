import { useEffect, useState } from 'react';
import { Sparkles, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { aiService } from '../../services/ai';
import { useTranslation } from '../../i18n/useTranslation';

export function AiExplainerModal({ item, onClose }) {
  const { lang } = useTranslation();
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!item) return;
    let active = true;
    aiService.explainMedicalItem({ ...item, lang }).then((data) => {
      if (active) setResult(data);
    });
    return () => {
      active = false;
      setResult(null);
    };
  }, [item, lang]);

  const loading = Boolean(item && !result);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-background/75 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-card border border-border rounded-[2rem] shadow-2xl p-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-accent/15 text-accent flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">CarePulse AI Explainer</p>
              <h3 className="text-xl font-display font-medium">{item.title}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading || !result ? (
          <div className="py-12 flex flex-col items-center justify-center text-muted-foreground gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-accent" />
            <p className="text-sm">Translating medical details into plain language…</p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-muted/40 border border-border/60">
              <p className="text-sm leading-relaxed text-foreground">{result.summary}</p>
            </div>

            {result.keyPoints?.length > 0 && (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Key Takeaways</p>
                {result.keyPoints.map((pt, i) => (
                  <div key={i} className="flex items-start gap-2.5 text-sm">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                    <span className="text-foreground/90">{pt}</span>
                  </div>
                ))}
              </div>
            )}

            {result.tip && (
              <div className="p-4 rounded-2xl bg-accent/10 border border-accent/20 text-sm text-foreground">
                <span className="font-semibold text-accent">Helpful tip: </span>
                {result.tip}
              </div>
            )}

            <div className="flex items-start gap-2 text-xs text-muted-foreground pt-2 border-t border-border/50">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{result.disclaimer}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
