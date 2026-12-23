import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, Stethoscope, Calendar, FolderHeart, Receipt, Pill,
  Sparkles, Users, LayoutDashboard, Clock, ArrowRight, Command
} from 'lucide-react';
import { DOCTORS } from '../../data/doctors';
import { useAuthStore } from '../../store/auth';

export function CommandPalette() {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(prev => !prev);
        setQuery('');
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const commands = useMemo(() => {
    const base = [
      { label: 'Home', group: 'Navigate', to: '/', icon: LayoutDashboard },
      { label: 'Find Doctors', group: 'Navigate', to: '/doctors', icon: Stethoscope },
      ...(user ? [] : [{ label: 'Sign In', group: 'Navigate', to: '/login', icon: Users }]),
    ];

    const receptionCmds = [
      { label: 'Front Desk Overview', group: 'Reception', to: '/receptionist', icon: LayoutDashboard },
      { label: 'Register New Patient (UHID)', group: 'Reception', to: '/receptionist/patients?new=1', icon: Users },
      { label: 'OPD Queue & Walk-In Tokens', group: 'Reception', to: '/receptionist/queue', icon: Clock },
      { label: 'Book Patient Appointment', group: 'Reception', to: '/receptionist/appointments', icon: Calendar },
    ];

    const patientCmds = [
      { label: 'Patient Overview & Live Token', group: 'Patient', to: '/patient', icon: Clock },
      { label: 'My Appointments', group: 'Patient', to: '/patient/appointments', icon: Calendar },
      { label: 'My Records (Records · Rx · Labs)', group: 'Patient', to: '/patient/records', icon: FolderHeart },
      { label: 'Billing & Insurance Invoices', group: 'Patient', to: '/patient/records?tab=billing', icon: Receipt },
      { label: 'AI Health Assistant', group: 'Patient', to: '/patient/ai', icon: Sparkles },
    ];

    const doctorCmds = [
      { label: 'Doctor Workspace', group: 'Doctor', to: '/doctor', icon: LayoutDashboard },
      { label: 'Live OPD Queue & Schedule', group: 'Doctor', to: '/doctor/schedule', icon: Clock },
      { label: 'Patients Directory', group: 'Doctor', to: '/doctor/patients', icon: Users },
      { label: 'Clinical Hub (Rx · Notes · Labs)', group: 'Doctor', to: '/doctor/clinical', icon: Pill },
      { label: 'AI SOAP Scribe', group: 'Doctor', to: '/doctor/ai', icon: Sparkles },
    ];

    const adminCmds = [
      { label: 'Admin Overview', group: 'Admin', to: '/admin', icon: LayoutDashboard },
      { label: 'All Accounts (Patients · Doctors · Staff)', group: 'Admin', to: '/admin/accounts', icon: Users },
      { label: 'Pharmacy Dispense Desk', group: 'Admin', to: '/admin/pharmacy', icon: Pill },
      { label: 'All Appointments', group: 'Admin', to: '/admin/appointments', icon: Calendar },
    ];

    const docShortcuts = DOCTORS.slice(0, 5).map(d => ({
      label: `${d.name} — ${d.department}`,
      group: 'Specialists',
      to: `/doctors/${d.id}`,
      icon: Stethoscope,
    }));

    if (user?.role === 'receptionist') return [...receptionCmds, ...base, ...docShortcuts];
    if (user?.role === 'doctor') return [...doctorCmds, ...base, ...docShortcuts];
    if (user?.role === 'admin') return [...adminCmds, ...base, ...docShortcuts];
    return [...patientCmds, ...base, ...docShortcuts];
  }, [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands.slice(0, 9);
    return commands.filter(c => c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)).slice(0, 10);
  }, [commands, query]);

  const go = (to) => {
    setOpen(false);
    setQuery('');
    navigate(to);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[14vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl bg-[#121216]/95 backdrop-blur-2xl border border-white/[0.12] rounded-[1.75rem] shadow-2xl overflow-hidden"
          >
            {/* Input Row */}
            <div className="flex items-center gap-3 px-5 py-4 border-b border-white/[0.08]">
              <Search className="w-5 h-5 text-white/60 shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a page, specialist, invoice, or pharmacy..."
                className="flex-1 bg-transparent text-white text-sm placeholder:text-white/40 focus:outline-none"
              />
              <kbd className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.08] text-white/55 border border-white/[0.1]">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <p className="py-10 text-center text-sm text-white/45">No matching commands found.</p>
              ) : (
                filtered.map(item => (
                  <button
                    key={`${item.group}-${item.label}`}
                    type="button"
                    onClick={() => go(item.to)}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left hover:bg-white/[0.07] transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-white/[0.06] text-teal-400 flex items-center justify-center shrink-0">
                        <item.icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-white font-medium truncate">{item.label}</p>
                        <p className="text-[11px] text-white/45">{item.group}</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-white/30 group-hover:text-teal-400 shrink-0 transition-colors" />
                  </button>
                ))
              )}
            </div>

            {/* Footer hint */}
            <div className="px-5 py-2.5 border-t border-white/[0.07] flex items-center justify-between text-[11px] text-white/40">
              <span className="inline-flex items-center gap-1.5"><Command className="w-3 h-3" /> CarePulse Spotlight</span>
              <span>Press ⌘K / Ctrl+K anywhere</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
