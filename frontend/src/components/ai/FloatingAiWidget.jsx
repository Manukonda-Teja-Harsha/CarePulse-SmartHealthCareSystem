import { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Send, ArrowRight, Loader2, RotateCcw, AlertTriangle, CheckCircle2, Star, Mic, Square, Trash2, Volume2, VolumeX, ChevronLeft, ChevronRight } from 'lucide-react';
import { DoctorAvatar } from '../doctors/DoctorAvatar';
import { aiService, normalizeToEnglish } from '../../services/ai';
import { useAuthStore } from '../../store/auth';
import { useTranslation } from '../../i18n/useTranslation';
import { cn, formatINR } from '../../lib/utils';

function getPageContext(pathname, role) {
  if (role === 'patient') {
    return {
      label: 'Patient AI · Private',
      placeholder: 'Ask about your appointments, medicines, labs, or delays...',
      chips: ['My upcoming appointments', 'My prescriptions & status', 'My latest lab reports', 'Is my doctor delayed?'],
    };
  }
  if (role === 'doctor') {
    return {
      label: 'Doctor Clinical AI',
      placeholder: 'Ask about your schedule, queue, SOAP notes, or triage...',
      chips: ['My today schedule summary', 'How many patients in my queue?', 'Classify chest pain symptoms', 'Draft a quick SOAP note'],
    };
  }
  if (role === 'receptionist') {
    return {
      label: 'Reception AI',
      placeholder: 'Ask about doctor delays, OPD queue, or UHID intake...',
      chips: ['Which doctors are delayed?', 'Live OPD queue summary', 'How to register a UHID?', 'Doctors available today'],
    };
  }
  if (role === 'admin') {
    return {
      label: 'Admin Analytics AI',
      placeholder: 'Ask about visits, departments, pharmacy, or billing...',
      chips: ['Hospital overview stats', 'Visits by department', 'Pending pharmacy & billing', 'How many active doctors?'],
    };
  }
  if (pathname.startsWith('/doctors')) {
    return {
      label: 'Hospital AI',
      placeholder: 'Ask about doctors, fees, timings, or symptoms...',
      chips: ['Find a cardiologist', 'Doctor fees & timings', 'How to register for UHID?', 'Chest discomfort'],
    };
  }
  return {
    label: 'CarePulse AI',
    placeholder: 'Ask about doctors, timings, symptoms, or booking...',
    chips: ['List your departments', 'Doctor fees & timings', 'How do I book a doctor?', 'I have a headache'],
  };
}

export function FloatingAiWidget() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const [open, setOpen] = useState(false);
  const { t, lang, language } = useTranslation();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceReply, setVoiceReply] = useState(true);
  const [availableVoices, setAvailableVoices] = useState([]);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [voiceNoticeDismissed, setVoiceNoticeDismissed] = useState(false);
  const endRef = useRef(null);
  const chipsRef = useRef(null);
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef('');
  const liveTranscriptRef = useRef('');
  const discardedRef = useRef(false);

  // Option A: Load & cache browser TTS voices (Chrome/Edge populate them asynchronously)
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) setAvailableVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
  }, []);

  // Reset voice notice when user switches language
  useEffect(() => {
    setVoiceNoticeDismissed(false);
  }, [lang]);

  // Cancel active speech when widget closes
  useEffect(() => {
    if (!open && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
    }
  }, [open]);

  const pickBestVoice = (locale) => {
    const voices = availableVoices.length
      ? availableVoices
      : (typeof window !== 'undefined' && 'speechSynthesis' in window
          ? window.speechSynthesis.getVoices() || []
          : []);
    if (!voices.length) return null;

    const target = (locale || 'en-IN').toLowerCase();
    const prefix = target.split('-')[0];
    const score = (v) => {
      const vl = (v.lang || '').toLowerCase();
      const vn = (v.name || '').toLowerCase();
      let s = 0;
      if (vl === target) s += 100;
      else if (vl.startsWith(`${prefix}-`) || vl === prefix) s += 70;
      else return 0;
      if (vn.includes('natural')) s += 25;
      if (vn.includes('online')) s += 15;
      if (vn.includes('google')) s += 12;
      if (vn.includes('microsoft')) s += 10;
      if (v.localService === false) s += 5;
      return s;
    };
    const matches = voices
      .map((v) => ({ v, s: score(v) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s);
    return matches[0]?.v || null;
  };

  const matchedNativeVoice = pickBestVoice(language.speechLocale || 'en-IN');
  const missingNativeVoice = lang !== 'en' && availableVoices.length > 0 && !matchedNativeVoice;

  useEffect(() => {
    if (!listening) {
      setRecordSeconds(0);
      return;
    }
    const timer = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [listening]);

  const formatTimer = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  const speakText = (text, msgId = null, force = false) => {
    if ((!force && !voiceReply) || typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
    try {
      // Toggle off if user clicks Replay on the message currently being spoken
      if (force && msgId && speakingMsgId === msgId) {
        window.speechSynthesis.cancel();
        setSpeakingMsgId(null);
        return;
      }
      const targetLocale = language.speechLocale || 'en-IN';
      const voice = pickBestVoice(targetLocale);
      // Avoid reading Telugu/Hindi/Kannada/Malayalam/Tamil scripts with an English voice
      if (lang !== 'en' && availableVoices.length > 0 && !voice) {
        setSpeakingMsgId(null);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = voice?.lang || targetLocale;
      if (voice) utter.voice = voice;
      utter.rate = lang === 'en' ? 1.0 : 0.96;
      utter.onstart = () => setSpeakingMsgId(msgId);
      utter.onend = () => setSpeakingMsgId(null);
      utter.onerror = () => setSpeakingMsgId(null);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingMsgId(null);
    }
  };

  // WhatsApp-style recorder: keeps listening across pauses, NEVER auto-sends until user clicks Send
  const startVoiceRecording = () => {
    if (listening) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages(prev => [...prev, {
        id: `sys-${Date.now()}`,
        role: 'assistant',
        intro: 'Voice input is supported in Chrome & Edge. You can still type in any of the 6 languages.',
      }]);
      return;
    }
    discardedRef.current = false;
    finalTranscriptRef.current = input.trim() ? `${input.trim()} ` : '';
    liveTranscriptRef.current = input.trim();
    const rec = new SpeechRecognition();
    rec.lang = language.speechLocale || 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onerror = () => setListening(false);
    rec.onend = () => {
      setListening(false);
      if (discardedRef.current) {
        finalTranscriptRef.current = '';
        liveTranscriptRef.current = '';
        setInput('');
      }
    };
    rec.onresult = (event) => {
      if (discardedRef.current) return;
      let interim = '';
      let finalText = finalTranscriptRef.current;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += `${piece.trim()} `;
        } else {
          interim += piece;
        }
      }
      finalTranscriptRef.current = finalText;
      const combined = (finalText + interim).trim();
      liveTranscriptRef.current = combined;
      setInput(combined);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const stopVoiceRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  };

  const cancelVoiceRecording = () => {
    discardedRef.current = true;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
    finalTranscriptRef.current = '';
    liveTranscriptRef.current = '';
    setInput('');
  };

  const scrollChips = (dir) => {
    chipsRef.current?.scrollBy({ left: dir * 180, behavior: 'smooth' });
  };

  const context = getPageContext(location.pathname, user?.role);

  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, loading]);

  const handleReset = () => {
    setMessages([]);
  };

  const handleSend = async (rawText) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;

    setInput('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    try {
      const englishPivot = normalizeToEnglish(text, lang);
      const lower = englishPivot.toLowerCase();

      // 1. Explicit navigation commands only
      if (lower.startsWith('open ai scribe')) {
        setOpen(false);
        navigate('/doctor/ai');
        setLoading(false);
        return;
      }

      // 2. Symptom triage only when describing actual symptoms
      const isSymptomQuery = /\b(chest pain|chest discomfort|headache|migraine|fever|cough|rash|knee pain|back pain|dizzy|stomach pain|breathing|symptom)\b/i.test(englishPivot)
        && !lower.includes('classify') && !lower.includes('my schedule') && !lower.includes('overview') && !lower.includes('stats');

      if (isSymptomQuery && (!user?.role || user.role === 'patient')) {
        const triage = await aiService.analyzeSymptoms(text, lang);
        const msgId = `a-${Date.now()}`;
        setMessages(prev => [...prev, { id: msgId, role: 'assistant', triage }]);
        speakText(triage.summary, msgId);
        setLoading(false);
        return;
      }

      // 3. Default: Role-Scoped Live Gemini AI grounded in authorized TiDB Cloud records
      const res = await aiService.askAssistant(text, lang, user?.role === 'doctor' && lower.includes('soap') ? 'SOAP_NOTE' : 'CHAT');
      const msgId = `a-${Date.now()}`;
      setMessages(prev => [...prev, {
        id: msgId,
        role: 'assistant',
        reply: { text: res.reply, role: (res.role || user?.role || 'public').toUpperCase() },
      }]);
      speakText(res.reply, msgId);
    } catch (err) {
      setMessages(prev => [...prev, {
        id: `a-${Date.now()}`,
        role: 'assistant',
        reply: { text: err?.message || 'Unable to reach CarePulse AI right now. Please try again.', role: (user?.role || 'public').toUpperCase() },
      }]);
    } finally {
      setLoading(false);
    }
  };

  const quickChips = lang === 'en'
    ? context.chips
    : [t('ai.quick1'), t('ai.quick2'), t('ai.quick3'), t('ai.quick4')];

  return (
    <>
      {/* Floating launcher button — always accessible on every page */}
      <motion.button
        type="button"
        onClick={() => setOpen(v => !v)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        aria-label={open ? 'Close CarePulse AI' : 'Open CarePulse AI'}
        className={cn(
          'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[95] flex items-center gap-2.5 rounded-full shadow-2xl border transition-colors',
          open
            ? 'w-12 h-12 sm:w-14 sm:h-14 justify-center bg-foreground text-background border-border'
            : 'h-12 pl-3.5 pr-4 sm:h-14 sm:pl-4 sm:pr-5 bg-accent text-white border-accent/40 hover:bg-accent/90'
        )}
      >
        {open ? (
          <X className="w-5 h-5" />
        ) : (
          <>
            <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight hidden sm:inline">{t('common.askAi')}</span>
          </>
        )}
      </motion.button>

      {/* Slide-up Floating AI Assistant Panel */}
      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="fixed bottom-20 right-3 sm:bottom-24 sm:right-6 z-[94] w-[calc(100vw-1.5rem)] sm:w-[400px] h-[540px] max-h-[calc(100dvh-6.5rem)] sm:max-h-[calc(100dvh-8rem)] bg-card border border-border rounded-[1.75rem] sm:rounded-[2rem] shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-border flex items-center justify-between bg-foreground text-background shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-accent text-white flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-medium text-sm leading-tight">{context.label}</h3>
                  <p className="text-[11px] opacity-70 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" /> Always on · Clears any doubt
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const next = !voiceReply;
                    setVoiceReply(next);
                    if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
                  }}
                  title={voiceReply ? 'Mute voice replies' : 'Speak AI replies'}
                  className="w-8 h-8 rounded-lg hover:bg-background/15 flex items-center justify-center transition-colors opacity-85 hover:opacity-100"
                >
                  {voiceReply ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  title="Reset chat"
                  className="w-8 h-8 rounded-lg hover:bg-background/15 flex items-center justify-center transition-colors opacity-80 hover:opacity-100"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Native browser voice availability notice (Option A) */}
            {voiceReply && missingNativeVoice && !voiceNoticeDismissed && (
              <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-400/20 flex items-center justify-between gap-2 shrink-0">
                <p className="text-[11px] text-amber-200/90 leading-snug">
                  No <strong>{language.nativeLabel}</strong> voice installed in this browser. Open in <strong>Microsoft Edge</strong> for built-in Indian voices.
                </p>
                <button
                  type="button"
                  onClick={() => setVoiceNoticeDismissed(true)}
                  aria-label="Dismiss voice notice"
                  className="text-amber-200/70 hover:text-amber-100 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-background/50">
              <div className="flex justify-start">
                <div className="bg-card border border-border px-4 py-3 rounded-2xl rounded-bl-sm max-w-[92%] text-sm leading-relaxed text-foreground/90">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-teal-400 mb-1">
                    {language.nativeLabel} · {language.label}
                  </p>
                  {t('ai.greeting')}
                </div>
              </div>
              {messages.map(msg => (
                <div key={msg.id} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {msg.role === 'user' && (
                    <div className="bg-foreground text-background px-4 py-2.5 rounded-2xl rounded-br-sm max-w-[82%] text-sm">
                      {msg.text}
                    </div>
                  )}

                  {msg.reply && (
                    <div className="bg-card border border-accent/30 px-4 py-3.5 rounded-2xl rounded-bl-sm max-w-[94%] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-mono uppercase tracking-wider text-teal-400">
                          {msg.reply.role === 'PUBLIC' ? 'CarePulse AI' : `${msg.reply.role} AI · Scoped`}
                        </p>
                        <button
                          type="button"
                          onClick={() => speakText(msg.reply.text, msg.id, true)}
                          title={speakingMsgId === msg.id ? 'Stop voice' : `Listen (${language.nativeLabel})`}
                          aria-label={speakingMsgId === msg.id ? 'Stop voice' : 'Listen to reply'}
                          className={cn(
                            'w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0',
                            speakingMsgId === msg.id
                              ? 'bg-teal-500/20 text-teal-300'
                              : 'text-white/50 hover:text-white hover:bg-white/10'
                          )}
                        >
                          {speakingMsgId === msg.id ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                      <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">{msg.reply.text}</p>
                    </div>
                  )}

                  {msg.intro && (
                    <div className="bg-card border border-border px-4 py-3 rounded-2xl rounded-bl-sm max-w-[90%] text-sm leading-relaxed text-foreground/90">
                      {msg.intro}
                    </div>
                  )}

                  {msg.help && (
                    <div className="bg-card border border-accent/30 px-4 py-3.5 rounded-2xl rounded-bl-sm max-w-[94%] space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">{msg.help.title}</p>
                      <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">{msg.help.body}</p>
                      {msg.help.actions?.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {msg.help.actions.map(act => (
                            <button
                              key={act.to}
                              type="button"
                              onClick={() => { setOpen(false); navigate(act.to); }}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-accent text-white hover:bg-accent/90 transition-colors"
                            >
                              {act.label} <ArrowRight className="w-3 h-3" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {msg.explained && (
                    <div className="bg-card border border-accent/30 px-4 py-3.5 rounded-2xl rounded-bl-sm max-w-[94%] space-y-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Plain-Language Summary</p>
                      <p className="text-sm font-medium">{msg.explained.plainTitle}</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{msg.explained.summary}</p>
                      {msg.explained.keyPoints?.map((pt, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                          <span>{pt}</span>
                        </div>
                      ))}
                      {msg.explained.tip && (
                        <p className="text-xs bg-accent/10 rounded-xl p-2.5 text-foreground">
                          <span className="font-semibold text-accent">Tip: </span>{msg.explained.tip}
                        </p>
                      )}
                    </div>
                  )}

                  {msg.triage && (
                    <div className="bg-card border border-accent/30 px-4 py-3.5 rounded-2xl rounded-bl-sm max-w-[96%] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-accent">{msg.triage.department}</span>
                        <span className={cn(
                          'text-[10px] font-semibold px-2 py-0.5 rounded-full',
                          msg.triage.urgency === 'High' ? 'bg-red-500/15 text-red-500' :
                          msg.triage.urgency === 'Moderate' ? 'bg-amber-500/15 text-amber-500' :
                          'bg-emerald-500/15 text-emerald-500'
                        )}>
                          {msg.triage.urgencyLabel || msg.triage.urgency}
                        </span>
                      </div>
                      {msg.triage.targetLang !== 'en' && (
                        <p className="text-[10px] font-mono px-2 py-1 rounded-lg bg-teal-500/10 text-teal-300 border border-teal-500/20">
                          {t('ai.pivotNote')} {msg.triage.targetLangName}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground leading-relaxed">{msg.triage.summary}</p>
                      {msg.triage.recommendedDoctors?.slice(0, 2).map(doc => (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => { setOpen(false); navigate(`/doctors/${doc.id}`); }}
                          className="w-full flex items-center justify-between p-2 rounded-xl bg-background border border-border hover:border-accent text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <DoctorAvatar doctor={doc} className="w-8 h-8 rounded-lg" textClassName="text-[10px]" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold truncate">{doc.name}</p>
                              <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                                <Star className="w-2.5 h-2.5 text-amber-500 fill-current" /> {doc.rating} · {formatINR(doc.fee)}
                              </p>
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        </button>
                      ))}
                      <p className="text-[10px] text-muted-foreground flex items-center gap-1 pt-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" /> {msg.triage.disclaimer || t('ai.disclaimer')}
                      </p>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground px-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" /> {t('ai.thinking')}
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Scrollable Context Chips Bar (mouse wheel + arrows + touch swipe) */}
            <div className="px-2 pt-2 pb-1.5 border-t border-border/60 flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollChips(-1)}
                aria-label="Scroll prompts left"
                className="w-6 h-6 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div
                ref={chipsRef}
                onWheel={(e) => {
                  if (e.deltaY !== 0 && chipsRef.current) {
                    e.preventDefault();
                    chipsRef.current.scrollLeft += e.deltaY;
                  }
                }}
                className="flex-1 flex flex-nowrap items-center gap-1.5 overflow-x-auto sidebar-no-scroll scroll-smooth"
              >
                {quickChips.map(chip => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSend(chip)}
                    className="px-3 py-1 rounded-full text-[11px] font-medium whitespace-nowrap shrink-0 bg-muted/60 hover:bg-accent/15 hover:text-accent border border-border transition-colors cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => scrollChips(1)}
                aria-label="Scroll prompts right"
                className="w-6 h-6 rounded-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Composer with WhatsApp-Style Voice Recorder */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (listening) {
                  const captured = (liveTranscriptRef.current || input).trim();
                  stopVoiceRecording();
                  if (captured) handleSend(captured);
                  return;
                }
                handleSend();
              }}
              className="p-3 pt-1.5 flex items-center gap-2 shrink-0"
            >
              {listening ? (
                <>
                  <button
                    type="button"
                    onClick={cancelVoiceRecording}
                    aria-label="Discard recording"
                    title="Discard"
                    className="w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] border border-white/15 text-red-400 hover:bg-red-500/15 shrink-0 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <div className="flex-1 min-w-0 h-11 rounded-xl bg-red-500/10 border border-red-400/40 px-3 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shrink-0" />
                    <span className="text-xs font-mono text-red-300 shrink-0 tabular-nums">{formatTimer(recordSeconds)}</span>
                    <span className="text-xs text-white/75 truncate">
                      {input || `Listening (${language.nativeLabel})…`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={stopVoiceRecording}
                    aria-label="Stop recording"
                    title="Stop & review"
                    className="w-10 h-10 rounded-full bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 cursor-pointer hover:bg-amber-300 transition-colors"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    aria-label={t('ai.send')}
                    className="w-10 h-10 rounded-full bg-emerald-500 text-neutral-950 flex items-center justify-center disabled:opacity-40 hover:bg-emerald-400 transition-colors shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={lang === 'en' ? context.placeholder : t('ai.placeholder')}
                    className="flex-1 h-11 bg-background border border-border rounded-xl px-3.5 text-sm focus:outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={startVoiceRecording}
                    aria-label="Start voice recording"
                    title={`Record voice (${language.nativeLabel})`}
                    className="w-11 h-11 rounded-xl flex items-center justify-center border bg-white/[0.06] border-border text-white/80 hover:text-white hover:border-teal-400 transition-colors shrink-0 cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    className="w-11 h-11 rounded-xl bg-accent text-white flex items-center justify-center disabled:opacity-40 hover:bg-accent/90 transition-colors shrink-0 cursor-pointer"
                    aria-label={t('ai.send')}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </>
              )}
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
