import type {
  AppNotification,
  AuditLog,
  DonationHistoryItem,
  DonorHealthProfile,
  DonorProfile,
  FcmDeviceRegistration,
} from '../types';
import {eventBus} from './eventBus';
import {
  syncDonorAvailabilityToFirestore,
  syncFcmDeviceToFirestore,
  syncHealthConsentToFirestore,
  syncMarkNotificationRead,
} from './firebaseSync';
import {loadDb, makeId, saveDb, simulateLatency} from './storage';

/** Maps to: GET /donors/me */
export async function getDonorDashboardData(userId: string): Promise<{
  profile: DonorProfile | null;
  healthProfile: DonorHealthProfile | null;
  history: DonationHistoryItem[];
}> {
  await simulateLatency(110);
  const db = loadDb();
  return {
    profile: db.donor_profiles.find((d) => d.user_id === userId) || null,
    healthProfile: db.donor_health_profiles.find((h) => h.user_id === userId) || null,
    history: db.donation_history
      .filter((h) => h.donor_id === userId)
      .sort((a, b) => b.donated_at.localeCompare(a.donated_at)),
  };
}

/** Maps to: PATCH /donors/me/availability */
export async function toggleDonorAvailability(userId: string, isAvailable: boolean): Promise<DonorProfile> {
  await simulateLatency(100);
  const db = loadDb();
  const profile = db.donor_profiles.find((d) => d.user_id === userId);
  if (!profile) throw new Error('DONOR_NOT_FOUND');
  profile.is_available = isAvailable;
  saveDb(db);
  await syncDonorAvailabilityToFirestore(isAvailable);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'donor_profiles'}});
  return profile;
}

/** Maps to: POST /donors/me/consent */
export async function updateHealthConsent(userId: string, granted: boolean): Promise<DonorHealthProfile> {
  await simulateLatency(120);
  const db = loadDb();
  const hp = db.donor_health_profiles.find((h) => h.user_id === userId);
  if (!hp) throw new Error('HEALTH_PROFILE_NOT_FOUND');
  const now = new Date().toISOString();
  hp.health_consent_given = granted;
  hp.consent_updated_at = now;

  const user = db.users.find((u) => u.id === userId);
  const auditEntry: AuditLog = {
    id: makeId('aud'),
    actor_user_id: userId,
    actor_name: user?.display_name || userId,
    actor_role: user?.role || 'DONOR',
    action: granted ? 'GRANT_HEALTH_CONSENT' : 'WITHDRAW_HEALTH_CONSENT',
    target_table: 'donor_health_profiles',
    target_record_id: userId,
    details: granted ? 'DPDP consent granted' : 'DPDP consent withdrawn by donor',
    created_at: now,
  };
  db.audit_logs.unshift(auditEntry);

  saveDb(db);
  await syncHealthConsentToFirestore(granted, auditEntry);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'donor_health_profiles'}});
  return hp;
}

/** Maps to: GET /notifications */
export async function listNotifications(userId: string): Promise<AppNotification[]> {
  await simulateLatency(80);
  const db = loadDb();
  return db.notifications
    .filter((n) => n.recipient_user_id === userId)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/** Maps to: POST /notifications/{id}/read */
export async function markNotificationRead(notificationId: string): Promise<void> {
  await simulateLatency(60);
  const db = loadDb();
  const notif = db.notifications.find((n) => n.id === notificationId);
  if (notif) {
    notif.is_read = true;
    saveDb(db);
  }
  await syncMarkNotificationRead(notificationId);
}

/** Maps to: POST /notifications/read-all */
export async function markAllNotificationsRead(userId: string): Promise<void> {
  await simulateLatency(80);
  const db = loadDb();
  const unreadIds: string[] = [];
  for (const n of db.notifications) {
    if (n.recipient_user_id === userId && !n.is_read) {
      n.is_read = true;
      unreadIds.push(n.id);
    }
  }
  saveDb(db);
  await Promise.all(unreadIds.map((id) => syncMarkNotificationRead(id)));
}

/** Maps to: GET /fcm/token */
export async function getFcmRegistration(userId: string): Promise<FcmDeviceRegistration | null> {
  const db = loadDb();
  return db.fcm_devices.find((d) => d.user_id === userId) || null;
}

/** Maps to: POST /fcm/register */
export async function registerFcmToken(userId: string, deviceLabel: string): Promise<FcmDeviceRegistration> {
  await simulateLatency(130);
  const db = loadDb();
  const existing = db.fcm_devices.find((d) => d.user_id === userId);
  const record: FcmDeviceRegistration = {
    user_id: userId,
    device_label: deviceLabel,
    token: `fcm_ka_${Math.random().toString(36).slice(2, 14)}`,
    registered_at: new Date().toISOString(),
    enabled: true,
  };
  if (existing) {
    Object.assign(existing, record);
  } else {
    db.fcm_devices.push(record);
  }
  saveDb(db);
  await syncFcmDeviceToFirestore(record);
  return record;
}
