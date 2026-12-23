import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Send, AlertTriangle, CheckCircle2, Star, ArrowRight, Loader2 } from 'lucide-react';
import { DoctorAvatar } from '../../components/doctors/DoctorAvatar';
import { aiService } from '../../services/ai';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../../components/ui/button';
import { PageTransition } from '../../components/ui/page-transition';
import { cn, formatINR } from '../../lib/utils';

const STARTERS = [
  'Persistent headache and eye strain',
  'Mild chest tightness after exercise',
  'Itchy skin rash on forearm',
  'Knee pain when climbing stairs',
  'Fever and cough for 2 days',
];

export default function AiAssistant() {
  const { t, lang, language } = useTranslation();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      intro: 'Hi! Describe how you are feeling in plain English. I will suggest urgency level, practical next steps, and matching CarePulse specialists.',
    },
  ]);

  const sendQuery = async (text) => {
    const query = (text ?? input).trim();
    if (!query || loading) return;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: query }]);
    setLoading(true);
    try {
      const result = await aiService.analyzeSymptoms(query, lang);
      setMessages(prev => [...prev, { role: 'assistant', triage: result }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="p-6 md:p-10 lg:p-12 max-w-4xl">
        <header className="mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-semibold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" /> CarePulse AI Triage
          </div>
          <h1 className="text-4xl md:text-5xl font-display font-medium tracking-tight mb-2">{t('ai.title')}</h1>
          <p className="text-muted-foreground">{t('ai.greeting')} ({language.nativeLabel})</p>
        </header>

        {/* Disclaimer Banner */}
        <div className="mb-6 flex items-start gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-foreground/90">
            Informational triage only — not a medical diagnosis. For severe chest pain, breathing trouble, or emergencies, contact local emergency services immediately.
          </p>
        </div>

        {/* Starter Prompts */}
        <div className="flex flex-wrap gap-2 mb-6">
          {STARTERS.map(s => (
            <button
              key={s}
              type="button"
              onClick={() => sendQuery(s)}
              className="px-3.5 py-2 rounded-full text-xs font-medium bg-card border border-border hover:border-accent hover:text-accent transition-colors"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Conversation Area */}
        <div className="bg-card border border-border rounded-[2rem] p-6 space-y-5 min-h-[340px] max-h-[520px] overflow-y-auto mb-5">
          {messages.map((msg, idx) => (
            <div key={idx} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
              {msg.role === 'user' ? (
                <div className="bg-foreground text-background px-5 py-3 rounded-2xl rounded-br-sm max-w-[80%] text-sm">
                  {msg.text}
                </div>
              ) : msg.intro ? (
                <div className="bg-muted/50 border border-border/60 px-5 py-4 rounded-2xl rounded-bl-sm max-w-[85%] text-sm leading-relaxed">
                  {msg.intro}
                </div>
              ) : (
                <div className="bg-background border border-accent/30 rounded-2xl p-5 w-full space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Suggested Department</p>
                      <h3 className="text-2xl font-display font-medium">{msg.triage.department}</h3>
                    </div>
                    <span className={cn(
                      'px-3 py-1 rounded-full text-xs font-semibold',
                      msg.triage.urgency === 'High' ? 'bg-red-500/15 text-red-500' :
                      msg.triage.urgency === 'Moderate' ? 'bg-amber-500/15 text-amber-500' :
                      'bg-emerald-500/15 text-emerald-500'
                    )}>
                      {msg.triage.urgency} Priority
                    </span>
                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed">{msg.triage.summary}</p>

                  {msg.triage.nextSteps?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Recommended Next Steps</p>
                      {msg.triage.nextSteps.map((step, i) => (
                        <div key={i} className="flex items-start gap-2 text-sm">
                          <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                          <span>{step}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {msg.triage.recommendedDoctors?.length > 0 && (
                    <div className="pt-3 border-t border-border/60 space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Matching Specialists</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {msg.triage.recommendedDoctors.map(doc => (
                          <Link
                            key={doc.id}
                            to={`/doctors/${doc.id}`}
                            className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-card border border-border hover:border-accent transition-colors group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <DoctorAvatar doctor={doc} className="w-11 h-11 rounded-xl" textClassName="text-xs" />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold truncate">{doc.name}</p>
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Star className="w-3 h-3 text-amber-500 fill-current" /> {doc.rating} · {formatINR(doc.fee)}
                                </p>
                              </div>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-accent shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              Analyzing symptoms and matching specialists…
            </div>
          )}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => { e.preventDefault(); sendQuery(); }}
          className="flex items-center gap-3 bg-card border border-border rounded-2xl p-2 focus-within:border-accent transition-colors"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your symptoms (duration, severity, location)..."
            className="flex-1 h-12 bg-transparent px-4 text-sm focus:outline-none"
          />
          <Button type="submit" className="h-11 px-5 rounded-xl gap-2" disabled={!input.trim() || loading}>
            <Send className="w-4 h-4" /> Send
          </Button>
        </form>
      </div>
    </PageTransition>
  );
}
