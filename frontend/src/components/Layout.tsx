import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCheck,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  Shield,
  Truck,
  UserCircle2,
  Utensils,
  X,
  HeartHandshake,
} from 'lucide-react';
import { BrandLogo } from './ui/BrandLogo';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { NotificationItem } from '../types';
import { formatDateTime } from '../lib/format';

interface LayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ title, subtitle, children }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const res = await api.get<{ unread_count: number; items: NotificationItem[] }>('/notifications');
      setNotifications(res.data.items);
      setUnreadCount(res.data.unread_count);
    } catch {
      // ignore transient polling failure
    }
  };

  useEffect(() => {
    loadNotifications();
    const id = window.setInterval(loadNotifications, 25000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  };

  const handleMarkOne = async (n: NotificationItem) => {
    if (!n.is_read) {
      try {
        await api.patch(`/notifications/${n.id}/read`);
        setUnreadCount((c) => Math.max(0, c - 1));
        setNotifications((prev) => prev.map((item) => (item.id === n.id ? { ...item, is_read: true } : item)));
      } catch {
        // ignore
      }
    }
    if (n.link) {
      setNotifOpen(false);
      navigate(n.link);
    }
  };

  const roleHome = user ? `/${user.role}` : '/';
  const navItems = [
    {
      label:
        user?.role === 'donor'
          ? 'Donor Hub'
          : user?.role === 'ngo'
          ? 'NGO Hub'
          : user?.role === 'volunteer'
          ? 'Volunteer Hub'
          : 'Admin Console',
      to: roleHome,
      icon:
        user?.role === 'donor'
          ? Utensils
          : user?.role === 'ngo'
          ? HeartHandshake
          : user?.role === 'volunteer'
          ? Truck
          : Shield,
    },
    { label: 'Live Food Map', to: '/map', icon: Map },
    { label: 'Impact & AI Forecast', to: '/analytics', icon: BarChart3 },
    { label: 'Profile Settings', to: '/profile', icon: UserCircle2 },
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar — Rich Deep Forest Texture */}
      <aside className="bg-forest-texture hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-emeraldBrand-900/60 text-white shadow-xl">
        <div className="flex h-16 items-center px-5 border-b border-white/10">
          <BrandLogo to="/" dark />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5">
          <div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-emeraldBrand-200/75">
            Workspace
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                  active
                    ? 'bg-cream-50 text-emeraldBrand-800 shadow-sm'
                    : 'text-emeraldBrand-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-harvest-500' : ''}`} />
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-emeraldBrand-100/85 transition hover:bg-white/10 hover:text-white"
          >
            <LayoutDashboard className="h-4 w-4" />
            Public Home
          </Link>
        </nav>

        <div className="border-t border-white/10 p-4">
          {user && (
            <div className="mb-3 rounded-xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm">
              <div className="truncate text-sm font-bold text-white">{user.full_name}</div>
              <div className="truncate text-xs text-emeraldBrand-100/80">{user.email}</div>
              <span className="mt-2 inline-flex rounded-full bg-harvest-500 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {user.role}
              </span>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition hover:bg-rose-500/90 hover:border-rose-400"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-ink-900/40 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between px-5 border-b border-cream-200">
              <BrandLogo to="/" />
              <button onClick={() => setSidebarOpen(false)} className="text-ink-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      active ? 'bg-emeraldBrand-50 text-emeraldBrand-700' : 'text-ink-600'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-cream-200 p-4">
              <button onClick={handleLogout} className="fb-btn-secondary w-full">
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-cream-300/80 bg-cream-50/80 px-4 sm:px-6 lg:px-8 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-ink-700 hover:bg-cream-200 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-extrabold text-ink-900 sm:text-xl">
                {title}
              </h1>
              {subtitle && <p className="hidden truncate text-xs text-ink-500 sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="relative flex items-center gap-2.5">
            <button
              onClick={() => {
                setNotifOpen((v) => !v);
                if (!notifOpen) loadNotifications();
              }}
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-cream-300 bg-white text-ink-700 transition hover:bg-cream-50"
              aria-label="Notifications"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-harvest-500 px-1 text-[10px] font-bold text-white shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setNotifOpen(false)} />
                <div className="absolute right-0 top-12 z-50 w-80 sm:w-96 rounded-2xl border border-cream-300 bg-white shadow-cardHover overflow-hidden">
                  <div className="flex items-center justify-between border-b border-cream-200 px-4 py-3">
                    <div className="font-display text-sm font-bold text-ink-900">Notifications</div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-emeraldBrand-700 hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-cream-200">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-ink-500">You're all caught up!</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => handleMarkOne(n)}
                          className={`w-full px-4 py-3 text-left transition hover:bg-cream-50 ${
                            n.is_read ? '' : 'bg-emeraldBrand-50/45'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-ink-900">{n.title}</span>
                            {!n.is_read && <span className="h-2 w-2 rounded-full bg-harvest-500 shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-xs text-ink-600 leading-relaxed">{n.message}</p>
                          <div className="mt-1 text-[10px] text-ink-400">{formatDateTime(n.created_at)}</div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
};
