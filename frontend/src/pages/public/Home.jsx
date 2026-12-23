import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, Plus, Minus, Heart, Moon, Wind,
  CheckCircle2, Sparkles, Calendar, ShieldCheck, Clock
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { MacWindowDots } from '../../components/ui/mac-row';
import { DoctorAvatar } from '../../components/doctors/DoctorAvatar';
import { useTranslation } from '../../i18n/useTranslation';
import { cn } from '../../lib/utils';

const HERO_METRICS = {
  heart: { label: 'Heart Rate', value: '72', unit: 'BPM', note: 'Optimal resting rhythm', icon: Heart, bars: [42, 58, 49, 76, 55, 68, 46, 74] },
  sleep: { label: 'Sleep Quality', value: '7h 20m', unit: '', note: 'Deep recovery target met', icon: Moon, bars: [62, 74, 68, 82, 77, 85, 70, 79] },
  oxygen: { label: 'Blood Oxygen', value: '98', unit: '%', note: 'Healthy SpO₂ saturation', icon: Wind, bars: [95, 97, 96, 98, 97, 99, 98, 98] },
};

const ROLE_SHOWCASES = {
  patient: {
    label: 'For Patients',
    title: 'Care without the clutter.',
    description: 'Book verified specialists in seconds, view records, prescriptions, and labs in one clean tabbed hub, and use the floating Ask AI assistant on any screen.',
    bullets: ['Instant specialist search & video booking', 'Unified Records, Rx & Lab Reports', '24/7 floating AI assistant across all pages'],
    cta: { label: 'Open Patient Portal', to: '/login' },
    preview: (
      <div className="space-y-4">
        <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.04] border border-white/10">
          <div className="flex items-center gap-3">
            <DoctorAvatar name="Dr. Ananya Rao" gender="female" className="w-11 h-11 rounded-xl" />
            <div>
              <p className="font-semibold text-sm text-white">Dr. Ananya Rao</p>
              <p className="text-xs text-white/55">Cardiology · Video Consult</p>
            </div>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300">Dec 28</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10">
            <p className="text-xs text-white/55 mb-1">Active Meds</p>
            <p className="font-display text-3xl font-medium text-white">2</p>
            <p className="text-xs text-teal-400 mt-1">Lisinopril · Amlodipine</p>
          </div>
          <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10">
            <p className="text-xs text-white/55 mb-1">Latest Lab</p>
            <p className="font-display text-3xl font-medium text-emerald-400">Normal</p>
            <p className="text-xs text-white/55 mt-1">Complete Blood Count</p>
          </div>
        </div>
      </div>
    ),
  },
  doctor: {
    label: 'For Doctors',
    title: 'A calmer clinical workspace.',
    description: 'Manage daily appointments, patient charts, prescriptions, clinical notes, and lab reviews from one streamlined hub with built-in AI SOAP drafting.',
    bullets: ['Combined Appointments & Availability', 'Clinical Hub for Rx, Notes & Labs', 'One-click AI SOAP note generation'],
    cta: { label: 'Open Doctor Portal', to: '/login' },
    preview: (
      <div className="space-y-3">
        {[
          { time: '09:30 AM', patient: 'Arjun Reddy', type: 'In-Person · ECG Review', status: 'Confirmed' },
          { time: '10:00 AM', patient: 'Riya Sharma', type: 'Video · BP Follow-up', status: 'Next Up' },
          { time: '11:30 AM', patient: 'Sneha Patel', type: 'Video · Migraine Plan', status: 'Scheduled' },
        ].map(row => (
          <div key={row.time} className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.04] border border-white/10">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-white/50 w-16">{row.time}</span>
              <div>
                <p className="text-sm font-medium text-white">{row.patient}</p>
                <p className="text-xs text-white/55">{row.type}</p>
              </div>
            </div>
            <span className={cn(
              'text-[11px] font-medium px-2.5 py-1 rounded-full',
              row.status === 'Next Up' ? 'bg-teal-500/20 text-teal-300' : 'bg-white/10 text-white/60'
            )}>
              {row.status}
            </span>
          </div>
        ))}
      </div>
    ),
  },
  admin: {
    label: 'For Admins',
    title: 'Total operational clarity.',
    description: 'Monitor registered patients, doctor availability, active appointments, and clinic capacity from one crisp oversight dashboard.',
    bullets: ['Real-time patient & doctor counts', 'Activate or pause physician accounts', 'Filterable appointment history'],
    cta: { label: 'Open Admin Portal', to: '/login' },
    preview: (
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Total Patients', value: '3', tone: 'text-white' },
          { label: 'Active Doctors', value: '8', tone: 'text-teal-400' },
          { label: 'Pending Rx', value: '2', tone: 'text-white' },
          { label: 'OPD Queue', value: 'Live', tone: 'text-emerald-400' },
        ].map(item => (
          <div key={item.label} className="p-5 rounded-2xl bg-white/[0.04] border border-white/10">
            <p className="text-xs text-white/55 mb-1">{item.label}</p>
            <p className={cn('font-display text-3xl font-medium', item.tone)}>{item.value}</p>
          </div>
        ))}
      </div>
    ),
  },
};

const FAQS = [
  { q: 'How do I book an appointment?', a: 'Open Find Doctors from the top bar, choose a specialist, pick In-Person or Video Consultation, select a date and time slot, and confirm instantly.' },
  { q: 'Can I access my medical records and lab reports?', a: 'Yes. Inside your Patient Portal, open My Records to switch between Records, Prescriptions (with pharmacy status), Lab Reports, and Billing.' },
  { q: 'How does the floating Ask AI assistant help?', a: 'Click the Ask AI button in the bottom-right corner on any page to check symptoms, understand lab results in plain language, or jump straight to a page.' },
  { q: 'How do doctors manage schedules and notes?', a: 'Doctors manage appointments, live OPD queues, prescriptions, clinical notes, lab orders, and AI SOAP notes from one portal.' },
];

export default function Home() {
  const { t } = useTranslation();
  const [activeMetric, setActiveMetric] = useState('heart');
  const [activeRole, setActiveRole] = useState('patient');
  const [openFaq, setOpenFaq] = useState(0);

  const metric = HERO_METRICS[activeMetric];
  const MetricIcon = metric.icon;
  const roleData = ROLE_SHOWCASES[activeRole];

  const localizedServices = [
    { id: '01', title: t('home.service1Title'), desc: t('home.service1Desc'), to: '/doctors' },
    { id: '02', title: t('home.service2Title'), desc: t('home.service2Desc'), to: '/doctors' },
    { id: '03', title: t('home.service3Title'), desc: t('home.service3Desc'), to: '/patient/records' },
    { id: '04', title: t('home.service4Title'), desc: t('home.service4Desc'), to: '/patient/ai' },
  ];

  const roleLabels = {
    patient: t('home.rolePatient'),
    doctor: t('home.roleDoctor'),
    admin: t('home.roleAdmin'),
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* ════════════════════════════════════════════════════════════════════
          SLIDE 1 — BLACK (#0a0a0a)
      ════════════════════════════════════════════════════════════════════ */}
      <section className="relative min-h-[calc(100vh-5rem)] flex items-center py-12 sm:py-16 md:py-24 px-5 sm:px-6 bg-neutral-950 text-white">
        <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-6 sm:space-y-8"
          >
            <h1 className="text-4xl sm:text-6xl xl:text-[5.5rem] font-display font-medium leading-[0.98] tracking-oversized text-balance">
              {t('home.heroLine1')}<br />
              <span className="text-white/45">{t('home.heroLine2')}</span> {t('home.heroLine2b')}<br />
              <span className="text-teal-400">{t('home.heroLine3')}</span>
            </h1>

            <p className="text-base sm:text-lg md:text-xl text-white/60 max-w-xl leading-relaxed">
              {t('home.heroSubtitle')}
            </p>

            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3.5 pt-2">
              <Link to="/doctors" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto h-14 rounded-full px-8 text-base font-semibold gap-2.5 shadow-lg shadow-teal-500/20">
                  {t('home.ctaBook')} <ArrowRight className="w-4 h-4 shrink-0" />
                </Button>
              </Link>
              <Link to="/login" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full sm:w-auto h-14 rounded-full px-8 text-base font-semibold border-white/25 bg-white/[0.04] text-white hover:bg-white/10 hover:text-white">
                  {t('home.ctaSignIn')}
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* MacBook Glass Live Snapshot Card */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <div className="group mac-surface mac-surface-hover rounded-[2.25rem] p-7 md:p-8 space-y-6 relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-56 h-56 rounded-full bg-teal-500/15 blur-3xl pointer-events-none" />

              <div className="flex items-center justify-between gap-2 relative z-10 pb-4 border-b border-white/10">
                <MacWindowDots label="carepulse.os" />
                <div className="flex gap-1 p-1 bg-white/5 rounded-full border border-white/10">
                  {Object.keys(HERO_METRICS).map(key => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveMetric(key)}
                      className={cn(
                        'px-3 py-1 rounded-full text-xs font-medium capitalize transition-all relative',
                        activeMetric === key ? 'bg-white text-neutral-950' : 'text-white/60 hover:text-white'
                      )}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-4 relative z-10">
                <div className="w-14 h-14 rounded-2xl bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0">
                  <MetricIcon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-white/55">{metric.label}</p>
                  <p className="text-4xl font-display font-medium leading-tight text-white">
                    {metric.value} <span className="text-lg text-white/45 font-normal">{metric.unit}</span>
                  </p>
                  <p className="text-xs text-teal-400 font-medium">{metric.note}</p>
                </div>
              </div>

              <div className="h-32 flex items-end gap-2 relative z-10">
                {metric.bars.map((h, i) => (
                  <motion.div
                    key={`${activeMetric}-${i}`}
                    initial={{ scaleY: 0, opacity: 0.4 }}
                    animate={{
                      scaleY: [0, 1.04, 1],
                      opacity: 1,
                    }}
                    transition={{
                      delay: i * 0.05,
                      duration: 0.65,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className="flex-1 rounded-t-lg bg-gradient-to-t from-teal-600 via-teal-400 to-teal-200 shadow-[0_0_16px_rgba(20,184,166,0.25)] relative"
                    style={{ height: `${h}%`, transformOrigin: 'bottom' }}
                  >
                    <motion.div
                      animate={{ opacity: [0.15, 0.45, 0.15] }}
                      transition={{
                        duration: 2.6,
                        repeat: Infinity,
                        delay: i * 0.18,
                        ease: 'easeInOut',
                      }}
                      className="absolute inset-0 rounded-t-lg bg-gradient-to-t from-transparent to-white/40"
                    />
                  </motion.div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 relative z-10 text-xs text-white/60">
                <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" /> Role-based portals</div>
                <div className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-teal-400 shrink-0" /> On-screen AI helper</div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SLIDE 2 — WHITE (#FFFFFF)
      ════════════════════════════════════════════════════════════════════ */}
      <section className="py-16 sm:py-24 md:py-32 bg-white text-neutral-950 overflow-hidden">
        <motion.div
          initial={{ opacity: 0, x: -60 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="flex whitespace-nowrap mb-12 sm:mb-20"
        >
          {['CARE', 'TRUST', 'HEALTH', 'CLARITY', 'SPEED'].map((word) => (
            <span
              key={word}
              className="text-5xl sm:text-7xl md:text-[10rem] font-display font-bold px-5 sm:px-8 md:px-12 tracking-tighter text-neutral-950/90 hover:text-teal-600 transition-colors select-none"
            >
              {word}
            </span>
          ))}
        </motion.div>

        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 border-t border-neutral-200 pt-14">
          {[
            { num: '50K+', label: t('home.statPatients') },
            { num: '8', label: t('home.statSpecialties') },
            { num: '24/7', label: t('home.statAi') },
            { num: '98%', label: t('home.statSatisfaction') },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            >
              <p className="text-4xl md:text-6xl font-display font-medium text-teal-600 mb-2">{stat.num}</p>
              <p className="text-sm text-neutral-500 uppercase tracking-wider">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SLIDE 3 — BLACK (#0a0a0a)
      ════════════════════════════════════════════════════════════════════ */}
      <section id="roles" className="py-24 md:py-32 px-6 bg-neutral-950 text-white">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-3">{t('home.rolesEyebrow')}</p>
              <h2 className="text-4xl md:text-6xl font-display font-medium tracking-tight text-white">
                {t('home.rolesTitle1')}<br />{t('home.rolesTitle2')}
              </h2>
            </div>

            <div className="flex gap-1.5 p-1.5 bg-white/[0.06] rounded-2xl w-fit max-w-full overflow-x-auto sidebar-no-scroll border border-white/10">
              {Object.entries(ROLE_SHOWCASES).map(([key, data]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveRole(key)}
                  className={cn(
                    'relative px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    activeRole === key ? 'text-neutral-950' : 'text-white/65 hover:text-white'
                  )}
                >
                  {activeRole === key && (
                    <motion.span
                      layoutId="home-role-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-xl"
                    />
                  )}
                  <span className="relative z-10">{roleLabels[key] || data.label}</span>
                </button>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeRole}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
            >
              <div className="lg:col-span-5 space-y-6">
                <h3 className="text-3xl font-display font-medium text-white">{roleData.title}</h3>
                <p className="text-white/65 leading-relaxed text-base">{roleData.description}</p>
                <div className="space-y-3">
                  {roleData.bullets.map(b => (
                    <div key={b} className="flex items-center gap-2.5 text-sm text-white/85">
                      <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
                <Link to={roleData.cta.to} className="inline-block pt-2">
                  <button className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-white text-neutral-950 text-sm font-medium hover:bg-teal-400 hover:text-neutral-950 transition-colors">
                    {roleData.cta.label} <ArrowRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
              <div className="lg:col-span-7 group mac-surface rounded-[2rem] p-6 md:p-9 space-y-5">
                <MacWindowDots label={`${activeRole} portal`} />
                {roleData.preview}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SLIDE 4 — WHITE (#FFFFFF) — Services with Smooth Editorial Hover Motion
      ════════════════════════════════════════════════════════════════════ */}
      <section id="services" className="py-24 md:py-32 px-6 bg-white text-neutral-950">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-teal-600 mb-3">{t('home.servicesEyebrow')}</p>
              <h2 className="text-4xl md:text-6xl font-display font-medium tracking-tight text-neutral-950">
                {t('home.servicesTitle')}
              </h2>
            </div>
            <p className="text-neutral-500 max-w-sm text-sm leading-relaxed">
              {t('home.servicesSub')}
            </p>
          </div>

          <div className="border-t border-neutral-200">
            {localizedServices.map((s, idx) => (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  to={s.to}
                  className="group flex flex-col md:flex-row md:items-center justify-between gap-4 py-9 border-b border-neutral-200 hover:px-5 hover:bg-neutral-50 transition-all duration-300 ease-out rounded-2xl"
                >
                  <div className="flex items-baseline gap-6 md:gap-10">
                    <span className="font-mono text-sm text-teal-600">{s.id}</span>
                    <div>
                      <h3 className="text-2xl md:text-4xl font-display font-medium text-neutral-950 group-hover:text-teal-700 transition-colors">
                        {s.title}
                      </h3>
                      <p className="text-sm text-neutral-500 mt-1">{s.desc}</p>
                    </div>
                  </div>
                  <span className="w-12 h-12 rounded-full border border-neutral-300 text-neutral-700 flex items-center justify-center group-hover:bg-neutral-950 group-hover:border-neutral-950 group-hover:text-white group-hover:rotate-12 transition-all duration-300 shrink-0">
                    <ArrowUpRight className="w-5 h-5" />
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          SLIDE 5 — BLACK (#0a0a0a) — Original Editorial FAQ
      ════════════════════════════════════════════════════════════════════ */}
      <section id="faq" className="py-24 md:py-32 px-6 bg-neutral-950 text-white">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400 mb-3">{t('home.faqEyebrow')}</p>
            <h2 className="text-5xl md:text-7xl font-display font-medium tracking-tight mb-5 text-white">{t('home.faqTitle')}</h2>
            <p className="text-white/60 text-base leading-relaxed max-w-sm mb-8">
              {t('home.faqSub')}
            </p>
            <div className="flex items-center gap-3 text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                <Clock className="w-3.5 h-3.5 text-teal-400" /> 24/7 AI Help
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                <Calendar className="w-3.5 h-3.5 text-teal-400" /> Instant Booking
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 border-t border-white/15">
            {FAQS.map((faq, idx) => {
              const open = openFaq === idx;
              return (
                <div key={faq.q} className="border-b border-white/15">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full py-7 flex items-center justify-between gap-6 text-left group"
                  >
                    <span className={cn('text-xl md:text-2xl font-display font-medium transition-colors', open ? 'text-teal-400' : 'text-white group-hover:text-teal-400')}>
                      {faq.q}
                    </span>
                    <span className={cn(
                      'w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition-all',
                      open ? 'bg-teal-500 border-teal-500 text-white' : 'border-white/20 text-white/60 group-hover:border-teal-400 group-hover:text-teal-400'
                    )}>
                      {open ? <Minus className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </span>
                  </button>
                  <AnimatePresence>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-7 text-base text-white/65 leading-relaxed max-w-2xl">
                          {faq.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════════
          FOOTER — WHITE (#FFFFFF)
      ════════════════════════════════════════════════════════════════════ */}
      <footer className="bg-white text-neutral-950 border-t border-neutral-200 py-14 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div>
            <span className="inline-flex items-center gap-2.5 select-none">
              <span className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center shadow-sm">
                <svg viewBox="0 0 32 32" fill="none" className="w-[68%] h-[68%]" aria-hidden="true">
                  <path d="M4 17h6l3-9 5 16 3-7h7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display font-bold tracking-tight text-xl text-neutral-950">
                  Care<span className="text-teal-600">Pulse</span>
                </span>
                <span className="text-[10px] font-medium tracking-wider uppercase text-neutral-500 mt-0.5">
                  Smart Healthcare
                </span>
              </span>
            </span>
            <p className="text-xs text-neutral-500 mt-3 max-w-sm">
              {t('home.footerTagline')}
            </p>
          </div>
          <div className="flex flex-wrap gap-7 text-sm text-neutral-600">
            <Link to="/doctors" className="hover:text-neutral-950 transition-colors">{t('nav.findDoctors')}</Link>
            <Link to="/login" className="hover:text-neutral-950 transition-colors">{t('nav.signIn')}</Link>
            <Link to="/my-appointments" className="hover:text-neutral-950 transition-colors">{t('nav.myAppointments')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
