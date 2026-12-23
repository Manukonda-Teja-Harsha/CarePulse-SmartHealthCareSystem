import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Calendar, BellRing, User, LogOut, Menu, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../store/auth';
import { useTranslation } from '../../i18n/useTranslation';

const navItems = [
  { icon: LayoutDashboard, label: 'Front Desk', path: '/receptionist' },
  { icon: Users, label: 'Patients', path: '/receptionist/patients' },
  { icon: Calendar, label: 'Appointments', path: '/receptionist/appointments' },
  { icon: BellRing, label: 'OPD Queue', path: '/receptionist/queue' },
];

export default function ReceptionistLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore(s => s.logout);
  const user = useAuthStore(s => s.user);
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const labelKey = {
    '/receptionist': 'sidebar.frontDesk',
    '/receptionist/patients': 'sidebar.patients',
    '/receptionist/appointments': 'sidebar.appointments',
    '/receptionist/queue': 'sidebar.opdQueue',
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const NavItem = ({ item }) => {
    const active = item.path === '/receptionist'
      ? location.pathname === '/receptionist'
      : location.pathname.startsWith(item.path);
    return (
      <Link
        to={item.path}
        onClick={() => setMobileOpen(false)}
        className={cn(
          'flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm',
          active ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        <item.icon className="w-5 h-5 shrink-0" />
        <span>{t(labelKey[item.path] || item.label, item.label)}</span>
      </Link>
    );
  };

  return (
    <div className="flex flex-col md:flex-row flex-1 min-h-[calc(100vh-5rem)] bg-background">
      {/* Mobile Portal Strip */}
      <div className="md:hidden sticky top-20 z-30 flex items-center justify-between px-4 py-2.5 bg-neutral-950/90 backdrop-blur-xl border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm font-medium text-white"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" /> {t('common.menu')}
        </button>
        <span className="text-xs font-mono text-teal-400 truncate max-w-[160px]">{user?.loginId || 'REC001'}</span>
      </div>

      <aside className="hidden md:flex flex-col md:sticky md:top-[5rem] md:h-[calc(100vh-5rem)] w-64 shrink-0 bg-neutral-950/85 backdrop-blur-2xl border-r border-white/[0.08] overflow-y-auto sidebar-no-scroll z-40">
        <div className="px-6 pt-6 pb-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 font-semibold text-sm shrink-0">
              {user?.name?.charAt(0) ?? 'R'}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{user?.name ?? 'Receptionist'}</p>
              <p className="text-[11px] font-mono text-teal-400 truncate">{user?.loginId || 'REC001'}</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 py-5 space-y-1.5">
          {navItems.map(item => <NavItem key={item.path} item={item} />)}
        </nav>

        <div className="px-4 pb-5 pt-3 border-t border-white/[0.08] space-y-1 shrink-0">
          <Link
            to="/receptionist/profile"
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <User className="w-4 h-4" /> Profile & Password
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-full text-left text-sm font-medium text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <>
          <div className="md:hidden fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="md:hidden fixed left-0 top-0 bottom-0 w-72 z-[60] bg-neutral-950 border-r border-white/[0.08] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.08]">
              <div>
                <p className="font-semibold text-sm">{user?.name}</p>
                <p className="text-xs font-mono text-teal-400">{user?.loginId}</p>
              </div>
              <button onClick={() => setMobileOpen(false)} className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-4 py-4 space-y-1.5">
              {navItems.map(item => <NavItem key={item.path} item={item} />)}
            </nav>
            <div className="px-4 pb-6 pt-3 border-t border-white/[0.08] space-y-1">
              <Link to="/receptionist/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
                <User className="w-4 h-4" /> Profile & Password
              </Link>
              <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-full text-left text-sm text-red-400 hover:bg-red-500/10">
                <LogOut className="w-4 h-4" /> Logout
              </button>
            </div>
          </aside>
        </>
      )}

      <main className="flex-1 min-w-0 w-full relative overflow-x-clip min-h-[calc(100vh-5rem)]">
        <Outlet />
      </main>
    </div>
  );
}
