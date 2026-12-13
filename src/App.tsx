import React, {useCallback, useEffect, useState} from 'react';
import {onAuthStateChanged, type User as FirebaseUser} from 'firebase/auth';
import {ArrowLeft} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {BilingualChatbot} from './components/chatbot/BilingualChatbot';
import {DemoModePanel} from './components/demo/DemoModePanel';
import {AppShell, LanguageToggle, type AppRoute} from './components/layout/AppShell';
import {CriticalAlertOverlay} from './components/notifications/CriticalAlertOverlay';
import {Button} from './components/ui/Primitives';
import {auth} from './firebase';
import {AdminDashboardPage, AuditLogsPage} from './pages/AdminPages';
import {AnalyticsPage} from './pages/AnalyticsPage';
import {AuthPage} from './pages/AuthPage';
import {BloodBankInventoryPage} from './pages/BloodBankInventoryPage';
import {DonorDashboardPage} from './pages/DonorDashboardPage';
import {CreateRequestPage, HospitalDashboardPage, RequestDetailPage} from './pages/HospitalPages';
import {LandingPage} from './pages/LandingPage';
import {LocatorPage} from './pages/LocatorPage';
import {NgoCampsPage} from './pages/NgoCampsPage';
import {NotificationsPage} from './pages/NotificationsPage';
import {PrivacyPolicyPage} from './pages/PrivacyPolicyPage';
import {ProfileConsentPage} from './pages/ProfileConsentPage';
import {logout, refreshSessionIfNeeded, updatePreferredLanguage} from './services/authService';
import {listNotifications} from './services/donorService';
import {eventBus} from './services/eventBus';
import {
  hydrateFromFirestore,
  loadSessionUserFromFirestore,
  startRealtimeFirestoreListeners,
} from './services/firebaseSync';
import {reloadDbFromStorage, saveSession} from './services/storage';
import type {AuthSession, BloodRequest, Language, UserRole} from './types';

function defaultRouteForRole(role: UserRole): AppRoute {
  switch (role) {
    case 'DONOR':
      return 'dashboard';
    case 'HOSPITAL':
      return 'dashboard';
    case 'BLOOD_BANK':
      return 'inventory';
    case 'NGO':
      return 'camps';
    case 'ADMIN':
      return 'admin';
  }
}

export default function App() {
  const {t, i18n} = useTranslation();
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [booting, setBooting] = useState(true);
  const [route, setRoute] = useState<AppRoute>('landing');
  const [selectedRequestId, setSelectedRequestId] = useState<string>('req_1');
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [criticalAlert, setCriticalAlert] = useState<{
    request: BloodRequest;
    hospitalName: string;
  } | null>(null);

  const lang: Language = i18n.language === 'kn' ? 'kn' : 'en';

  const applyLanguage = useCallback(
    async (nextLang: Language) => {
      await i18n.changeLanguage(nextLang);
      window.localStorage.setItem('arteryone_lang', nextLang);
      if (session?.user) {
        await updatePreferredLanguage(session.user.id, nextLang);
        setSession((prev) =>
          prev ? {...prev, user: {...prev.user, preferred_lang: nextLang}} : prev
        );
      }
    },
    [i18n, session]
  );

  const refreshUnread = useCallback(async (userId?: string) => {
    if (!userId) {
      setUnreadCount(0);
      return;
    }
    const list = await listNotifications(userId);
    setUnreadCount(list.filter((n) => !n.is_read).length);
  }, []);

  // Auth readiness gate for Firebase Auth
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          const fsUser = await loadSessionUserFromFirestore(fbUser);
          if (fsUser) {
            await hydrateFromFirestore(fbUser, fsUser);
            const token = await fbUser.getIdToken();
            const fsSession: AuthSession = {
              access_token: token,
              refresh_token: fbUser.refreshToken || `fb_${fbUser.uid}`,
              expires_at: Date.now() + 55 * 60 * 1000,
              user: fsUser,
            };
            saveSession(fsSession);
            setSession(fsSession);
            if (fsUser.preferred_lang && fsUser.preferred_lang !== i18n.language) {
              await i18n.changeLanguage(fsUser.preferred_lang);
            }
            await refreshUnread(fsUser.id);
          }
        } catch (err) {
          console.error('Firebase hydration failed:', err);
        }
      } else {
        const existing = await refreshSessionIfNeeded();
        if (existing) {
          setSession(existing);
          if (existing.user.preferred_lang && existing.user.preferred_lang !== i18n.language) {
            await i18n.changeLanguage(existing.user.preferred_lang);
          }
          await refreshUnread(existing.user.id);
        }
      }
      setBooting(false);
    });
    return unsubAuth;
  }, [i18n, refreshUnread]);

  // Real-time Firestore listeners (strictly gated on authReady && firebaseUser)
  useEffect(() => {
    if (!authReady || !firebaseUser || !session?.user) return;
    const unsub = startRealtimeFirestoreListeners(firebaseUser, session.user.role, () => {
      setRefreshTick((n) => n + 1);
      refreshUnread(firebaseUser.uid);
    });
    return unsub;
  }, [authReady, firebaseUser, session?.user?.id, session?.user?.role, refreshUnread]);

  useEffect(() => {
    const unsub = eventBus.subscribe((evt) => {
      setRefreshTick((n) => n + 1);
      if (session?.user) {
        refreshUnread(session.user.id);
      }
      if (evt.type === 'CRITICAL_ALERT') {
        const isTargetDonor =
          session?.user.role === 'DONOR' && evt.payload.matchedDonorIds.includes(session.user.id);
        if (isTargetDonor || !session || session.user.role === 'DONOR') {
          setCriticalAlert({
            request: evt.payload.request,
            hospitalName: evt.payload.hospitalName,
          });
        }
      }
    });

    const onStorage = () => {
      reloadDbFromStorage();
      setRefreshTick((n) => n + 1);
      if (session?.user) refreshUnread(session.user.id);
    };
    window.addEventListener('storage', onStorage);

    return () => {
      unsub();
      window.removeEventListener('storage', onStorage);
    };
  }, [session, refreshUnread]);

  const handleAuthenticated = async (nextSession: AuthSession) => {
    setSession(nextSession);
    if (nextSession.user.preferred_lang) {
      await i18n.changeLanguage(nextSession.user.preferred_lang);
      window.localStorage.setItem('arteryone_lang', nextSession.user.preferred_lang);
    }
    await refreshUnread(nextSession.user.id);
    setRoute(defaultRouteForRole(nextSession.user.role));
  };

  const handleLogout = async () => {
    await logout();
    setSession(null);
    setUnreadCount(0);
    setRoute('landing');
  };

  if (booting) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] text-sm font-medium text-slate-600">
        {t('app.loading')}
      </div>
    );
  }

  const renderPublicTopBar = () => (
    <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button size="sm" variant="outline" onClick={() => setRoute('landing')}>
            <ArrowLeft className="w-4 h-4" />
            <span>{t('app.back')}</span>
          </Button>
          <span className="font-display text-lg font-extrabold text-slate-900">ArteryOne</span>
        </div>
        <div className="flex items-center gap-3">
          <LanguageToggle lang={lang} onChange={applyLanguage} />
          <Button size="sm" onClick={() => setRoute('auth')}>
            {t('nav.login')}
          </Button>
        </div>
      </div>
    </header>
  );

  // Public Routes
  if (!session || route === 'landing' || route === 'auth') {
    if (route === 'auth') {
      return (
        <>
          <AuthPage
            lang={lang}
            onLanguageChange={applyLanguage}
            onAuthenticated={handleAuthenticated}
            onNavigate={setRoute}
          />
          <BilingualChatbot />
          <DemoModePanel
            currentRole={session?.user.role}
            onSessionChange={handleAuthenticated}
            onReset={() => setRefreshTick((n) => n + 1)}
          />
        </>
      );
    }

    if (!session && (route === 'locator' || route === 'camps' || route === 'privacy')) {
      return (
        <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
          {renderPublicTopBar()}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-8 sm:px-6 lg:px-8">
            {route === 'locator' && <LocatorPage />}
            {route === 'camps' && <NgoCampsPage user={null} refreshTick={refreshTick} />}
            {route === 'privacy' && <PrivacyPolicyPage />}
          </main>
          <BilingualChatbot />
          <DemoModePanel
            onSessionChange={handleAuthenticated}
            onReset={() => setRefreshTick((n) => n + 1)}
          />
        </div>
      );
    }

    return (
      <>
        <LandingPage
          lang={lang}
          onLanguageChange={applyLanguage}
          onNavigate={(next) => {
            if (next === 'dashboard' && session) {
              setRoute(defaultRouteForRole(session.user.role));
            } else {
              setRoute(next);
            }
          }}
          isLoggedIn={!!session}
        />
        <BilingualChatbot userRole={session?.user.role} />
        <DemoModePanel
          currentRole={session?.user.role}
          onSessionChange={handleAuthenticated}
          onReset={() => setRefreshTick((n) => n + 1)}
        />
        <CriticalAlertOverlay
          alert={criticalAlert}
          onDismiss={() => setCriticalAlert(null)}
          onViewRequest={() => setRoute('auth')}
        />
      </>
    );
  }

  // Authenticated Workspace with RBAC Route Guards
  const user = session.user;

  const renderWorkspaceContent = () => {
    switch (route) {
      case 'dashboard':
        if (user.role === 'DONOR') return <DonorDashboardPage user={user} refreshTick={refreshTick} />;
        if (user.role === 'HOSPITAL')
          return (
            <HospitalDashboardPage
              user={user}
              onCreateNew={() => setRoute('create-request')}
              onSelectRequest={(id) => {
                setSelectedRequestId(id);
                setRoute('request-detail');
              }}
              refreshTick={refreshTick}
            />
          );
        if (user.role === 'BLOOD_BANK')
          return <BloodBankInventoryPage user={user} refreshTick={refreshTick} />;
        if (user.role === 'NGO') return <NgoCampsPage user={user} refreshTick={refreshTick} />;
        return <AdminDashboardPage user={user} refreshTick={refreshTick} />;

      case 'locator':
        return <LocatorPage />;

      case 'create-request':
        if (user.role !== 'HOSPITAL') {
          return <DonorDashboardPage user={user} refreshTick={refreshTick} />;
        }
        return (
          <CreateRequestPage
            user={user}
            onCancel={() => setRoute('dashboard')}
            onCreated={(id) => {
              setSelectedRequestId(id);
              setRoute('request-detail');
            }}
          />
        );

      case 'requests':
        if (user.role === 'DONOR') {
          return <DonorDashboardPage user={user} refreshTick={refreshTick} />;
        }
        return (
          <HospitalDashboardPage
            user={user}
            onCreateNew={() => setRoute('create-request')}
            onSelectRequest={(id) => {
              setSelectedRequestId(id);
              setRoute('request-detail');
            }}
            refreshTick={refreshTick}
          />
        );

      case 'request-detail':
        return (
          <RequestDetailPage
            requestId={selectedRequestId}
            user={user}
            onBack={() => setRoute('requests')}
            refreshTick={refreshTick}
          />
        );

      case 'inventory':
        return <BloodBankInventoryPage user={user} refreshTick={refreshTick} />;

      case 'camps':
      case 'ngo':
        return <NgoCampsPage user={user} refreshTick={refreshTick} />;

      case 'analytics':
        return <AnalyticsPage />;

      case 'notifications':
        return (
          <NotificationsPage
            user={user}
            onChanged={() => refreshUnread(user.id)}
            onOpenRequest={(id) => {
              setSelectedRequestId(id);
              setRoute('request-detail');
            }}
            refreshTick={refreshTick}
          />
        );

      case 'profile':
        return (
          <ProfileConsentPage user={user} lang={lang} onLanguageChange={applyLanguage} />
        );

      case 'admin':
        if (user.role !== 'ADMIN') {
          return <PrivacyPolicyPage />;
        }
        return <AdminDashboardPage user={user} refreshTick={refreshTick} />;

      case 'audit-logs':
        if (user.role !== 'ADMIN') {
          return <PrivacyPolicyPage />;
        }
        return <AuditLogsPage refreshTick={refreshTick} />;

      case 'privacy':
        return <PrivacyPolicyPage />;

      default:
        return <DonorDashboardPage user={user} refreshTick={refreshTick} />;
    }
  };

  return (
    <>
      <AppShell
        user={user}
        activeRoute={route}
        unreadCount={unreadCount}
        lang={lang}
        onLanguageChange={applyLanguage}
        onNavigate={setRoute}
        onLogout={handleLogout}
      >
        {renderWorkspaceContent()}
      </AppShell>

      <BilingualChatbot userRole={user.role} />

      <DemoModePanel
        currentRole={user.role}
        onSessionChange={handleAuthenticated}
        onReset={() => {
          setRefreshTick((n) => n + 1);
          refreshUnread(user.id);
        }}
      />

      <CriticalAlertOverlay
        alert={criticalAlert}
        onDismiss={() => setCriticalAlert(null)}
        onViewRequest={(reqId) => {
          if (user.role === 'DONOR') {
            setRoute('dashboard');
          } else {
            setSelectedRequestId(reqId);
            setRoute('request-detail');
          }
        }}
      />
    </>
  );
}
