import React, {useCallback, useEffect, useState} from 'react';
import {Bell, CheckCheck, Smartphone} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Button, Card, EmptyState, UrgencyLabel} from '../components/ui/Primitives';
import {
  getFcmRegistration,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerFcmToken,
} from '../services/donorService';
import {eventBus} from '../services/eventBus';
import type {AppNotification, FcmDeviceRegistration, User} from '../types';

export const NotificationsPage: React.FC<{
  user: User;
  onChanged: () => void;
  onOpenRequest?: (requestId: string) => void;
  refreshTick: number;
}> = ({user, onChanged, onOpenRequest, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';
  const [items, setItems] = useState<AppNotification[]>([]);
  const [fcm, setFcm] = useState<FcmDeviceRegistration | null>(null);
  const [registering, setRegistering] = useState(false);

  const load = useCallback(async () => {
    const [notifs, fcmRec] = await Promise.all([
      listNotifications(user.id),
      getFcmRegistration(user.id),
    ]);
    setItems(notifs);
    setFcm(fcmRec);
  }, [user.id]);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    onChanged();
    await load();
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead(user.id);
    onChanged();
    await load();
  };

  const handleRegisterDevice = async () => {
    setRegistering(true);
    try {
      const label = navigator.userAgent.includes('Android')
        ? 'Android Chrome PWA'
        : 'Web Browser PWA';
      const rec = await registerFcmToken(user.id, label);
      setFcm(rec);
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('notifications.title')}</h1>
        {items.some((i) => !i.is_read) && (
          <Button size="sm" variant="outline" onClick={handleMarkAll}>
            <CheckCheck className="w-4 h-4" />
            <span>{t('notifications.markAllRead')}</span>
          </Button>
        )}
      </div>

      {/* FCM-ready Device Token Registration */}
      <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/70">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#C62828] shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{t('notifications.fcmTitle')}</h2>
            <p className="text-xs text-slate-600 mt-0.5">{t('notifications.fcmDesc')}</p>
            {fcm && (
              <p className="text-xs font-mono-tabular text-emerald-700 mt-1">
                {t('notifications.tokenActive')}: {fcm.token} ({fcm.device_label})
              </p>
            )}
          </div>
        </div>
        <Button size="sm" variant={fcm ? 'outline' : 'primary'} disabled={registering} onClick={handleRegisterDevice}>
          {registering ? t('app.loading') : t('notifications.registerDevice')}
        </Button>
      </Card>

      {items.length === 0 ? (
        <EmptyState icon={<Bell className="w-5 h-5" />} title={t('notifications.empty')} />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card
              key={n.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !n.is_read ? 'border-[#C62828]/40 bg-red-50/20' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {n.payload.urgency && (
                    <UrgencyLabel urgency={n.payload.urgency} label={t(`enums.${n.payload.urgency}`)} />
                  )}
                  <span>{n.event_type}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{new Date(n.created_at).toLocaleString()}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{isKn ? n.title_kn : n.title_en}</h3>
                <p className="text-xs text-slate-600">{isKn ? n.body_kn : n.body_en}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.payload.request_id && onOpenRequest && user.role === 'HOSPITAL' && (
                  <Button size="sm" variant="outline" onClick={() => onOpenRequest(n.payload.request_id!)}>
                    {t('app.next')}
                  </Button>
                )}
                {!n.is_read && (
                  <Button size="sm" variant="ghost" onClick={() => handleMarkRead(n.id)}>
                    Mark read
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
