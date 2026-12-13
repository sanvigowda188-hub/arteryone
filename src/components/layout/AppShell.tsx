import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarHeart,
  Droplets,
  FileLock2,
  Home,
  LogOut,
  MapPin,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {useOnlineStatus} from '../../hooks/useOnlineStatus';
import type {Language, User, UserRole} from '../../types';
import {PWAInstallButton} from '../pwa/PWAInstallButton';

export type AppRoute =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'locator'
  | 'requests'
  | 'create-request'
  | 'request-detail'
  | 'inventory'
  | 'ngo'
  | 'camps'
  | 'notifications'
  | 'analytics'
  | 'profile'
  | 'admin'
  | 'audit-logs'
  | 'privacy';

interface NavItem {
  route: AppRoute;
  labelKey: string;
  icon: React.ComponentType<{className?: string}>;
  roles: UserRole[];
}

const NAV_ITEMS: NavItem[] = [
  {route: 'dashboard', labelKey: 'nav.dashboard', icon: Home, roles: ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
  {route: 'locator', labelKey: 'nav.locator', icon: MapPin, roles: ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
  {route: 'create-request', labelKey: 'nav.createRequest', icon: PlusCircle, roles: ['HOSPITAL']},
  {route: 'requests', labelKey: 'nav.requests', icon: Activity, roles: ['HOSPITAL', 'DONOR', 'ADMIN']},
  {route: 'inventory', labelKey: 'nav.inventory', icon: Droplets, roles: ['BLOOD_BANK', 'HOSPITAL', 'ADMIN']},
  {route: 'camps', labelKey: 'nav.camps', icon: CalendarHeart, roles: ['DONOR', 'NGO', 'HOSPITAL', 'ADMIN']},
  {route: 'analytics', labelKey: 'nav.analytics', icon: BarChart3, roles: ['HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
  {route: 'notifications', labelKey: 'nav.notifications', icon: Bell, roles: ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
  {route: 'profile', labelKey: 'nav.profile', icon: UserCheck, roles: ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
  {route: 'admin', labelKey: 'nav.admin', icon: ShieldCheck, roles: ['ADMIN']},
  {route: 'audit-logs', labelKey: 'nav.auditLogs', icon: FileLock2, roles: ['ADMIN']},
  {route: 'privacy', labelKey: 'nav.privacy', icon: FileLock2, roles: ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN']},
];

export const LanguageToggle: React.FC<{
  lang: Language;
  onChange: (lang: Language) => void;
}> = ({lang, onChange}) => (
  <div
    className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 shrink-0"
    role="group"
    aria-label="Language"
  >
    <button
      type="button"
      onClick={() => onChange('en')}
      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
        lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
      }`}
    >
      EN
    </button>
    <button
      type="button"
      onClick={() => onChange('kn')}
      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
        lang === 'kn' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
      }`}
    >
      ಕನ್ನಡ
    </button>
  </div>
);

export const AppShell: React.FC<{
  user: User;
  activeRoute: AppRoute;
  unreadCount: number;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}> = ({
  user,
  activeRoute,
  unreadCount,
  lang,
  onLanguageChange,
  onNavigate,
  onLogout,
  children,
}) => {
  const {t} = useTranslation();
  const isOnline = useOnlineStatus();

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const mobileTabs = visibleNav.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white z-30">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-200">
          <button
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <img src="/icon.svg" alt="" className="w-8 h-8 rounded-lg" />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              ArteryOne
            </span>
          </button>
        </div>

        <div className="px-4 py-3 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500">{t(`roles.${user.role}`)}</p>
          <p className="text-sm font-bold text-slate-900 truncate">{user.display_name}</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Primary">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeRoute === item.route ||
              (activeRoute === 'request-detail' && item.route === 'requests');
            return (
              <button
                key={item.route}
                onClick={() => onNavigate(item.route)}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-red-50 text-[#C62828] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-3 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{t(item.labelKey)}</span>
                </span>
                {item.route === 'notifications' && unreadCount > 0 && (
                  <span className="tabular-nums rounded-md bg-[#C62828] px-1.5 py-0.5 text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <LanguageToggle lang={lang} onChange={onLanguageChange} />
            <PWAInstallButton compact />
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('app.signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Compact Mobile + Desktop Top Bar */}
        <header className="sticky top-0 z-30 h-13 lg:h-16 border-b border-slate-200 bg-white/95 backdrop-blur-sm px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0 lg:hidden">
            <button onClick={() => onNavigate('landing')} className="flex items-center gap-2 cursor-pointer">
              <img src="/icon.svg" alt="" className="w-7 h-7 rounded-lg" />
              <span className="font-display text-base font-bold text-slate-900">ArteryOne</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-sm text-slate-500">
            <span className="font-medium text-slate-800">{t(`roles.${user.role}`)}</span>
            <span aria-hidden="true">·</span>
            <span>{user.display_name}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <LanguageToggle lang={lang} onChange={onLanguageChange} />
            </div>
            <div className="hidden sm:block lg:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              onClick={() => onNavigate('notifications')}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label={t('nav.notifications')}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C62828] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              onClick={onLogout}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label={t('app.signOut')}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {!isOnline && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-900 flex items-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>{t('app.offlineBanner')}</span>
          </div>
        )}

        <main className="flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Android-first Mobile Bottom Navigation (<= 56px tall to keep sticky surfaces < 15%) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 lg:hidden border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-4 h-14">
          {mobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                onClick={() => onNavigate(item.route)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] cursor-pointer transition-colors ${
                  isActive ? 'text-[#C62828]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold truncate max-w-[76px]">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
