import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../ui/button';
import { CarePulseLogo } from '../brand/CarePulseLogo';
import { useAuthStore } from '../../store/auth';
import { Bell, Menu, X, Check, User, Settings, LayoutDashboard, LogOut, ChevronDown } from 'lucide-react';
import { LanguageSwitcher } from '../ui/language-switcher';
import { useTranslation } from '../../i18n/useTranslation';
import { useEffect, useState, useCallback, useRef } from 'react';
import { cn } from '../../lib/utils';
import { notificationService } from '../../services/notifications';

export default function Navbar() {
  const { t } = useTranslation();
  const { isAuthenticated, user, logout } = useAuthStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch {
      // Quiet fail for navbar polling
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 15000);
      return () => clearInterval(interval);
    }
  }, [isAuthenticated, fetchNotifications]);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true, isRead: true } : n));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true, isRead: true })));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Scrollspy on homepage
  useEffect(() => {
    if (location.pathname !== '/') {
      setActiveSection(null);
      return;
    }

    const handleScroll = () => {
      const sections = ['roles', 'services', 'faq'];
      const scrollPosition = window.scrollY + 200;

      let currentSection = null;
      for (const sectionId of sections) {
        const el = document.getElementById(sectionId);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            currentSection = sectionId;
            break;
          }
        }
      }
      setActiveSection(currentSection);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [location.pathname]);

  const handleSectionClick = useCallback((e, sectionId) => {
    e.preventDefault();
    setMobileMenuOpen(false);

    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        window.history.pushState(null, '', `/#${sectionId}`);
      }
    } else {
      navigate(`/#${sectionId}`);
      setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [location.pathname, navigate]);

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const isDoctorsActive = location.pathname.startsWith('/doctors');
  const dashboardPath = user?.role ? `/${user.role}` : '/login';
  const profilePath = `/${user?.role || 'patient'}/profile`;
  const settingsPath = `/${user?.role || 'patient'}/settings`;

  if (location.pathname === '/login' || location.pathname === '/register' || location.pathname.startsWith('/verify/') || location.pathname.startsWith('/consultation/')) {
    return null;
  }

  return (
    <nav className="sticky top-0 w-full z-[70] bg-neutral-950/80 backdrop-blur-2xl border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-10">
          <Link
            to="/"
            onClick={() => {
              setMobileMenuOpen(false);
              if (location.pathname === '/') {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="hover:opacity-90 transition-opacity"
          >
            <CarePulseLogo size="md" />
          </Link>

          <div className="hidden md:flex items-center gap-7 text-sm font-medium">
            <Link
              to="/doctors"
              className={cn(
                'relative py-1 transition-colors',
                isDoctorsActive ? 'text-foreground font-semibold' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t('nav.findDoctors')}
              {isDoctorsActive && (
                <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-accent rounded-full" />
              )}
            </Link>

            {[
              { id: 'roles', label: t('nav.roles') },
              { id: 'services', label: t('nav.services') },
              { id: 'faq', label: t('nav.faq') },
            ].map(sec => (
              <a
                key={sec.id}
                href={`/#${sec.id}`}
                onClick={(e) => handleSectionClick(e, sec.id)}
                className={cn(
                  'relative py-1 transition-colors',
                  location.pathname === '/' && activeSection === sec.id
                    ? 'text-foreground font-semibold'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {sec.label}
                {location.pathname === '/' && activeSection === sec.id && (
                  <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-accent rounded-full" />
                )}
              </a>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-2.5">
          <LanguageSwitcher compact />

          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))}
            aria-label="Open command palette"
            className="hidden lg:inline-flex items-center gap-2 h-9 px-3 rounded-full bg-white/[0.06] border border-white/[0.1] text-xs text-white/60 hover:text-white hover:border-white/25 transition-colors"
          >
            <span>{t('nav.quickJump')}</span>
            <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-white/75">⌘K</kbd>
          </button>

          {isAuthenticated && user ? (
            <div className="hidden sm:flex items-center gap-2.5">
              {/* Notifications popover */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => {
                    setNotificationsOpen(prev => !prev);
                    setProfileMenuOpen(false);
                  }}
                  aria-label="Notifications"
                  className="w-10 h-10 rounded-full bg-muted/70 flex items-center justify-center hover:bg-muted transition-colors relative"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-accent text-white text-[10px] flex items-center justify-center font-bold">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-card border border-border shadow-2xl rounded-2xl p-4 z-50">
                    <div className="flex items-center justify-between pb-3 border-b border-border/60 mb-3">
                      <div className="flex items-center gap-2">
                        <h4 className="font-display font-medium text-base">Notifications</h4>
                        {unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-accent/10 text-accent">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs text-accent hover:underline flex items-center gap-1 font-medium"
                        >
                          <Check className="w-3.5 h-3.5" /> Mark all read
                        </button>
                      )}
                    </div>

                    <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                      {notifications.length === 0 ? (
                        <div className="py-8 text-center text-muted-foreground text-sm">
                          No notifications yet
                        </div>
                      ) : (
                        notifications.slice(0, 8).map(notif => (
                          <div
                            key={notif.id}
                            onClick={() => !notif.read && handleMarkRead(notif.id)}
                            className={cn(
                              'p-3 rounded-xl transition-colors cursor-pointer text-left border',
                              notif.read
                                ? 'bg-muted/20 border-border/30 opacity-70'
                                : 'bg-card border-border hover:border-accent/40 shadow-sm'
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className={cn('text-xs font-semibold leading-snug', !notif.read ? 'text-foreground' : 'text-muted-foreground')}>
                                {notif.title}
                              </p>
                              {!notif.read && <span className="w-2 h-2 rounded-full bg-accent shrink-0 mt-1" />}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{notif.message}</p>
                            <p className="text-[10px] text-muted-foreground/60 mt-1.5 font-mono">
                              {new Date(notif.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Avatar dropdown (Profile, Settings, Dashboard, Logout) */}
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => {
                    setProfileMenuOpen(prev => !prev);
                    setNotificationsOpen(false);
                  }}
                  className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-border bg-card hover:border-accent/50 transition-colors"
                  aria-label="Account menu"
                >
                  <span className="w-8 h-8 rounded-full bg-accent text-white flex items-center justify-center font-display font-semibold text-sm">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden md:block text-sm font-medium max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-3 w-56 bg-card border border-border shadow-2xl rounded-2xl p-2 z-50">
                    <div className="px-3 py-2.5 border-b border-border/60 mb-1">
                      <p className="text-sm font-semibold truncate">{user.name}</p>
                      <p className="text-xs text-muted-foreground capitalize">{user.role} Account</p>
                    </div>
                    <Link
                      to={dashboardPath}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-muted transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4 text-muted-foreground" /> Dashboard
                    </Link>
                    <Link
                      to={profilePath}
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-muted transition-colors"
                    >
                      <User className="w-4 h-4 text-muted-foreground" /> Profile
                    </Link>
                    {user.role !== 'receptionist' && (
                      <Link
                        to={settingsPath}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm hover:bg-muted transition-colors"
                      >
                        <Settings className="w-4 h-4 text-muted-foreground" /> Settings
                      </Link>
                    )}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-red-500 hover:bg-red-500/10 transition-colors mt-1"
                    >
                      <LogOut className="w-4 h-4" /> Logout
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2.5">
              <Link to="/login">
                <Button className="rounded-full px-6">{t('nav.signIn')}</Button>
              </Link>
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-muted/60 text-foreground hover:bg-muted transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-border bg-background/95 backdrop-blur-xl px-6 py-5">
          <div className="flex flex-col space-y-2">
            <Link
              to="/doctors"
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                'px-4 py-3 rounded-xl text-base font-medium transition-colors',
                isDoctorsActive ? 'bg-accent/10 text-accent font-semibold' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              {t('nav.findDoctors')}
            </Link>
            {[
              { id: 'roles', label: t('nav.roles') },
              { id: 'services', label: t('nav.services') },
              { id: 'faq', label: t('nav.faq') },
            ].map(sec => (
              <a
                key={sec.id}
                href={`/#${sec.id}`}
                onClick={(e) => handleSectionClick(e, sec.id)}
                className="px-4 py-3 rounded-xl text-base font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                {sec.label}
              </a>
            ))}

            <div className="pt-3 border-t border-border/60 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <Link to={dashboardPath} onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="ghost" className="w-full justify-start gap-2"><LayoutDashboard className="w-4 h-4" /> Dashboard</Button>
                  </Link>
                  {user.role !== 'admin' && (
                    <Link to={profilePath} onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start gap-2"><User className="w-4 h-4" /> Profile</Button>
                    </Link>
                  )}
                  <Link to={settingsPath} onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="ghost" className="w-full justify-start gap-2"><Settings className="w-4 h-4" /> Settings</Button>
                  </Link>
                  <Button variant="outline" className="w-full justify-start gap-2 text-red-500" onClick={handleLogout}>
                    <LogOut className="w-4 h-4" /> Logout
                  </Button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button className="w-full">Sign In</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
