import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Calendar, Users, ClipboardList, Sparkles, User, Settings, LogOut, Menu, X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../store/auth';
import { useTranslation } from '../../i18n/useTranslation';

// Simplified Doctor Navigation: 5 focused clinical workflow items
const navItems = [
  { icon: LayoutDashboard, label: 'Workspace', path: '/doctor', match: ['/doctor'] },
  { icon: Calendar, label: 'Schedule', path: '/doctor/schedule', match: ['/doctor/schedule', '/doctor/appointments'] },
  { icon: Users, label: 'Patients', path: '/doctor/patients', match: ['/doctor/patients'] },
  { icon: ClipboardList, label: 'Clinical Hub', path: '/doctor/clinical', match: ['/doctor/clinical', '/doctor/prescriptions', '/doctor/notes', '/doctor/labs'] },
  { icon: Sparkles, label: 'AI Scribe', path: '/doctor/ai', match: ['/doctor/ai'] },
];

export default function DoctorLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const logout = useAuthStore(s => s.logout);
  const user = useAuthStore(s => s.user);
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const labelKey = {
    '/doctor': 'sidebar.workspace',
    '/doctor/schedule': 'sidebar.schedule',
    '/doctor/patients': 'sidebar.patients',
    '/doctor/clinical': 'sidebar.clinicalHub',
    '/doctor/ai': 'sidebar.aiScribe',
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActiveItem = (item) => {
    if (item.path === '/doctor') return location.pathname === '/doctor';
    return item.match.some(prefix => location.pathname.startsWith(prefix));
  };

  const displayName = user?.name?.startsWith('Dr.') ? user.name : `Dr. ${user?.name ?? 'Doctor'}`;

  const NavItem = ({ item }) => {
    const active = isActiveItem(item);
    return (
      <Link
        to={item.path}
        onClick={() => setMobileOpen(false)}
        className={cn(
          'flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium text-sm',
          active
            ? 'bg-foreground text-background shadow-sm'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        <item.icon className={cn('w-5 h-5 shrink-0', item.path === '/doctor/ai' && !active && 'text-accent')} />
        <span>{t(labelKey[item.path] || item.label, item.label)}</span>
        {item.path === '/doctor/ai' && (
          <span className={cn(
            'ml-auto text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full',
            active ? 'bg-accent text-white' : 'bg-accent/15 text-accent'
          )}>
            AI
          </span>
        )}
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
        <span className="text-xs font-mono text-teal-400 truncate max-w-[160px]">{user?.loginId || 'Doctor'}</span>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col md:sticky md:top-[5rem] md:h-[calc(100vh-5rem)] w-64 shrink-0 bg-neutral-950/85 backdrop-blur-2xl border-r border-white/[0.08] overflow-y-auto sidebar-no-scroll z-40">
        <div className="px-6 pt-6 pb-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center text-accent font-semibold text-sm shrink-0">
              {displayName.replace('Dr. ', '').charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{displayName}</p>
              <p className="text-xs text-muted-foreground truncate">Clinical Portal</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-4 py-5 space-y-1.5">
          {navItems.map(item => <NavItem key={item.path} item={item} />)}
        </nav>

        <div className="px-4 pb-5 pt-3 border-t border-border space-y-1 shrink-0">
          <Link
            to="/doctor/profile"
            onClick={() => setMobileOpen(false)}
            className={cn(
              'flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors',
              location.pathname === '/doctor/profile' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <User className="w-4 h-4 shrink-0" /> Profile
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-full text-left text-sm font-medium text-muted-foreground hover:bg-red-500/10 hover:text-red-500 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-[55] bg-background/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="md:hidden fixed left-0 top-0 bottom-0 w-72 z-[60] bg-card border-r border-border flex flex-col shadow-2xl overflow-y-auto sidebar-no-scroll">
            <div className="flex items-center justify-between px-6 py-5 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center text-accent font-semibold text-sm">
                  {displayName.replace('Dr. ', '').charAt(0)}
                </div>
                <div>
                  <p className="font-semibold text-sm">{displayName}</p>
                  <p className="text-xs text-muted-foreground">Clinical Portal</p>
                </div>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center transition-colors"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 px-4 py-4 space-y-1.5">
              {navItems.map(item => <NavItem key={item.path} item={item} />)}
            </nav>

            <div className="px-4 pb-6 pt-3 border-t border-border space-y-1">
              <Link to="/doctor/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                <User className="w-4 h-4" /> Profile
              </Link>
              <Link to="/doctor/settings" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                <Settings className="w-4 h-4" /> Settings
              </Link>
              <button
                onClick={handleLogout}
                className="flex items-center gap-3 px-4 py-2.5 rounded-xl w-full text-left text-sm font-medium text-red-500 hover:bg-red-500/10 transition-colors"
              >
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
