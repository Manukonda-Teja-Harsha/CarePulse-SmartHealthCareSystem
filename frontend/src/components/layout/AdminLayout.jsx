import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Calendar, Pill, User, Shield, LogOut, ChevronRight, Menu, X } from 'lucide-react';
import { useAuthStore } from '../../store/auth';
import { useTranslation } from '../../i18n/useTranslation';
import { cn } from '../../lib/utils';

const navItems = [
  { to: '/admin', icon: LayoutDashboard, label: 'Overview', end: true },
  { to: '/admin/accounts', icon: Users, label: 'Accounts' },
  { to: '/admin/appointments', icon: Calendar, label: 'Appointments' },
  { to: '/admin/pharmacy', icon: Pill, label: 'Pharmacy Desk' },
  { to: '/admin/profile', icon: User, label: 'Profile & Password' },
];

export default function AdminLayout() {
  const { t } = useTranslation();
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const labelKey = {
    '/admin': 'sidebar.overview',
    '/admin/accounts': 'sidebar.accounts',
    '/admin/appointments': 'sidebar.appointments',
    '/admin/pharmacy': 'sidebar.pharmacyDesk',
    '/admin/profile': 'sidebar.profilePassword',
  };

  const handleLogout = async () => {
    setMobileOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex flex-col md:flex-row flex-1 min-h-[calc(100vh-5rem)]">
      {/* Mobile Portal Strip (prevents overlapping page titles) */}
      <div className="md:hidden sticky top-20 z-30 flex items-center justify-between px-4 py-2.5 bg-neutral-950/90 backdrop-blur-xl border-b border-white/[0.08]">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm font-medium text-white"
          aria-label="Open admin menu"
        >
          <Menu className="w-4 h-4" /> {t('common.menu')}
        </button>
        <span className="text-xs font-mono text-teal-400">Admin · {user?.loginId || 'ADMIN01'}</span>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:sticky md:top-[5rem] md:h-[calc(100vh-5rem)] w-64 shrink-0 border-r border-white/[0.08] bg-neutral-950/85 backdrop-blur-2xl flex-col py-7 px-4 overflow-y-auto">
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className="w-10 h-10 bg-foreground rounded-xl flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-background" />
          </div>
          <div className="min-w-0">
            <div className="font-display font-semibold text-base leading-tight">Admin Portal</div>
            <div className="text-[11px] font-mono text-teal-400 truncate">{user?.loginId || 'ADMIN01'}</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all group',
                  isActive
                    ? 'bg-foreground text-background shadow-sm'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                )
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="flex-1">{t(labelKey[to] || label, label)}</span>
              <ChevronRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
            </NavLink>
          ))}
        </nav>

        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div className="md:hidden fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="md:hidden fixed left-0 top-0 bottom-0 w-72 z-[85] bg-neutral-950 border-r border-white/[0.08] flex flex-col shadow-2xl p-4">
            <div className="flex items-center justify-between px-2 py-3 mb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-foreground rounded-xl flex items-center justify-center shrink-0">
                  <Shield className="w-4 h-4 text-background" />
                </div>
                <div>
                  <p className="font-semibold text-sm">Admin Portal</p>
                  <p className="text-[11px] font-mono text-teal-400">{user?.loginId || 'ADMIN01'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1.5">
              {navItems.map(({ to, icon: Icon, label, end }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all',
                      isActive
                        ? 'bg-foreground text-background shadow-sm'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )
                  }
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{t(labelKey[to] || label, label)}</span>
                </NavLink>
              ))}
            </nav>
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </aside>
        </>
      )}

      <main className="flex-1 min-w-0 overflow-x-clip">
        <Outlet />
      </main>
    </div>
  );
}
