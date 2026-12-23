import { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ChevronDown, KeyRound, Loader2, Lock } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { MacWindowDots } from '../../components/ui/mac-row';
import { LanguageSwitcher } from '../../components/ui/language-switcher';
import { useTranslation } from '../../i18n/useTranslation';

const DEMO_ACCOUNTS = [
  { role: 'Admin', id: 'ADMIN01', pass: 'admin123', hint: 'Hospital Admin' },
  { role: 'Reception', id: 'REC001', pass: 'rec123', hint: 'REC001–REC002' },
  { role: 'Doctor', id: 'DOC001', pass: 'doctor123', hint: 'DOC001–DOC008' },
  { role: 'Patient', id: 'UHID000001', pass: '9876543210', hint: 'UHID000001–000028' },
];

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore(state => state.login);
  const completePasswordChange = useAuthStore(state => state.completePasswordChange);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // First-login forced password setup for newly registered patients
  const [pendingUser, setPendingUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCreds, setShowCreds] = useState(false);

  const fillCredentials = (id, pass) => {
    setIdentifier(id);
    setPassword(pass);
    setError('');
  };

  const from = location.state?.from;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim()) {
      setError('Enter your Hospital ID (UHID, REC, DOC, or ADMIN01).');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsLoading(true);
    try {
      const user = await login(identifier.trim(), password);
      if (user.mustChangePassword) {
        setPendingUser(user);
        setIsLoading(false);
        return;
      }
      const dest = from && from.startsWith(`/${user.role}`) ? from : `/${user.role}`;
      navigate(dest, { replace: true });
    } catch (err) {
      setError(err?.message || 'Incorrect ID or password.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSetPermanentPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    try {
      const updated = await completePasswordChange({ newPassword, skipCurrent: true });
      navigate(`/${updated.role}`, { replace: true });
    } catch (err) {
      setError(err?.message || 'Unable to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#050507] text-white flex flex-col items-center justify-center gap-4 p-4 sm:p-8 lg:p-10">
      <div className="w-full max-w-6xl mac-surface rounded-[2rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-2xl shadow-black/50">
        {/* ════════════════════════════════════════════════════════════════
            LEFT PANEL — HOSPITAL INFO
        ════════════════════════════════════════════════════════════════ */}
        <section className="group lg:col-span-5 p-6 sm:p-10 flex flex-col justify-between gap-8 sm:gap-10 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-white/[0.015]">
          <div className="space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <MacWindowDots label="carepulse.his" />
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] text-xs font-medium text-white/75 hover:text-white hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> {t('common.home')}
              </Link>
            </div>

            <Link to="/" className="inline-flex items-center gap-2.5 select-none pt-1">
              <span className="w-9 h-9 rounded-full bg-teal-500 flex items-center justify-center shrink-0">
                <svg viewBox="0 0 32 32" fill="none" className="w-[62%] h-[62%]" aria-hidden="true">
                  <path d="M4 17h6l3-9 5 16 3-7h7" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="font-display font-bold tracking-tight text-lg text-white">
                Care<span className="text-teal-400">Pulse</span>
              </span>
            </Link>
          </div>

          <div className="space-y-7">
            <div className="space-y-3.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-teal-400">
                {t('login.hospital')}
              </p>
              <h1 className="text-4xl sm:text-5xl font-display font-medium leading-[0.98] tracking-tight text-white">
                {t('login.title1')}<br />
                <span className="text-teal-400">{t('login.title2')}</span>
              </h1>
              <p className="text-sm text-white/55 leading-relaxed">
                {t('login.subtitle')}
              </p>
            </div>

            <div className="border-t border-white/[0.08] pt-5 space-y-4">
              {[
                { num: '01', title: 'Live OPD Queue', desc: 'Walk-in tokens and real-time wait estimates.' },
                { num: '02', title: 'Pharmacy Accountability', desc: 'Dispense updates sync to patient, doctor & billing.' },
                { num: '03', title: 'Transparent Billing', desc: 'Insurance splits and printable INR receipts.' },
              ].map(item => (
                <div key={item.num} className="flex items-start gap-4">
                  <span className="font-mono text-xs text-teal-400 pt-0.5">{item.num}</span>
                  <div>
                    <p className="text-sm font-medium text-white">{item.title}</p>
                    <p className="text-xs text-white/50 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-white/50 pt-4 border-t border-white/[0.08]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> {t('login.systemsOk')}
            </span>
            <span className="font-mono text-teal-400">4 Roles</span>
          </div>
        </section>

        {/* ════════════════════════════════════════════════════════════════
            RIGHT PANEL — SIGN IN FORM
        ════════════════════════════════════════════════════════════════ */}
        <section className="group lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-8 sm:gap-10">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
            <span className="text-xs font-mono text-white/45 tracking-wide">auth / sign-in</span>
            <div className="flex items-center gap-2">
              <LanguageSwitcher compact />
              <span className="hidden sm:inline px-3.5 py-1 rounded-full border border-teal-500/30 bg-teal-500/10 text-[11px] font-mono text-teal-300">
                {t('login.unifiedAccess')}
              </span>
            </div>
          </div>

          <div className="w-full max-w-md mx-auto">
            {pendingUser ? (
              <form onSubmit={handleSetPermanentPassword} className="space-y-6">
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-full bg-teal-500 text-neutral-950 flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-mono uppercase tracking-widest text-teal-400 pt-2">
                    {pendingUser.loginId} · First Login
                  </p>
                  <h2 className="text-3xl font-display font-medium tracking-tight text-white">Set your password</h2>
                  <p className="text-sm text-white/55">
                    Welcome, {pendingUser.name}. Replace your temporary phone password before entering.
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/60 pl-3">New Password</label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full h-12 rounded-full bg-white/[0.05] border border-white/15 px-5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-teal-400 focus:bg-white/[0.08] transition-all"
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/60 pl-3">Confirm Password</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full h-12 rounded-full bg-white/[0.05] border border-white/15 px-5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-teal-400 focus:bg-white/[0.08] transition-all"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-red-400 border border-red-500/25 bg-red-500/10 rounded-full px-4 py-2.5 text-center">{error}</p>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-12 rounded-full bg-white text-neutral-950 text-sm font-semibold hover:bg-neutral-200 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Save & Continue <ArrowRight className="w-4 h-4" /></>}
                </button>
              </form>
            ) : (
              <div className="space-y-7">
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-teal-400">Hospital Access</p>
                  <h2 className="text-4xl font-display font-medium tracking-tight text-white">{t('login.welcome')}</h2>
                  <p className="text-sm text-white/55">{t('login.welcomeSub')}</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-white/60 pl-3">{t('login.idLabel')}</label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={e => setIdentifier(e.target.value)}
                      placeholder="ID"
                      className="w-full h-12 rounded-full bg-white/[0.05] border border-white/15 px-5 text-sm font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-teal-400 focus:bg-white/[0.08] transition-all"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between px-3">
                      <label className="text-xs font-medium text-white/60">{t('login.passwordLabel')}</label>
                      <button
                        type="button"
                        onClick={() => setShowPassword(v => !v)}
                        className="text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors"
                      >
                        {showPassword ? t('login.hide') : t('login.show')}
                      </button>
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="Password"
                      className="w-full h-12 rounded-full bg-white/[0.05] border border-white/15 px-5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-teal-400 focus:bg-white/[0.08] transition-all"
                      required
                    />
                  </div>

                  {error && (
                    <p className="text-xs text-red-400 border border-red-500/25 bg-red-500/10 rounded-full px-4 py-2.5 text-center">{error}</p>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full h-12 rounded-full bg-white text-neutral-950 text-sm font-semibold hover:bg-neutral-200 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
                  >
                    {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>{t('login.continue')} <ArrowRight className="w-4 h-4" /></>}
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/45 border-t border-white/[0.08] pt-4">
            <span>{t('login.receptionNote')} <span className="font-mono text-teal-400">UHID</span>.</span>
            <span className="font-mono text-white/35">City General · HMS</span>
          </div>
        </section>
      </div>

      {/* Collapsible Demo Credentials Bar — bottom of login page only */}
      {!pendingUser && (
        <div className="w-full max-w-6xl">
          <button
            type="button"
            onClick={() => setShowCreds(v => !v)}
            className="w-full flex items-center justify-between px-5 py-3 rounded-2xl bg-white/[0.03] border border-white/[0.08] hover:border-white/20 hover:bg-white/[0.05] text-xs text-white/60 hover:text-white transition-all cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <KeyRound className="w-3.5 h-3.5 text-teal-400" />
              Demo Credentials
              <span className="text-white/35 hidden sm:inline">· Click to view or auto-fill</span>
            </span>
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showCreds ? 'rotate-180 text-teal-400' : ''}`} />
          </button>

          {showCreds && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {DEMO_ACCOUNTS.map(acc => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => fillCredentials(acc.id, acc.pass)}
                  className="text-left p-3.5 rounded-2xl bg-white/[0.03] border border-white/[0.08] hover:border-teal-400/50 hover:bg-teal-500/[0.06] transition-all cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-semibold text-teal-400 uppercase tracking-wider">{acc.role}</span>
                    <span className="text-[10px] text-white/35 group-hover:text-teal-300 transition-colors">Use</span>
                  </div>
                  <p className="text-xs font-mono text-white">ID: <span className="text-white/90">{acc.id}</span></p>
                  <p className="text-xs font-mono text-white/65 mt-0.5">Pass: <span className="text-white/85">{acc.pass}</span></p>
                  <p className="text-[10px] text-white/35 mt-1.5">{acc.hint}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
