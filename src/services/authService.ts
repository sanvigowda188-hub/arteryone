import {encryptHealthField} from '../mock-data/seed';
import type {
  AuthSession,
  BloodGroup,
  DonorHealthProfile,
  DonorProfile,
  Language,
  User,
  UserRole,
} from '../types';
import {eventBus} from './eventBus';
import {signOutFirebase, syncLanguageToFirestore} from './firebaseSync';
import {calculateAge, daysSinceDate} from './matchingEngine';
import {loadDb, loadSession, makeId, saveDb, saveSession, simulateLatency} from './storage';

function buildJwtSession(user: User): AuthSession {
  const safeUser = {...user, password: '***'};
  return {
    access_token: `eyJhbGciOiJIUzI1NiJ9.${btoa(user.id + ':' + user.role)}.demo_sig`,
    refresh_token: `rt_${makeId('jwt')}`,
    expires_at: Date.now() + 2 * 60 * 60 * 1000,
    user: safeUser,
  };
}

/** Maps to: POST /auth/login */
export async function login(identifier: string, password: string): Promise<AuthSession> {
  await simulateLatency(160);
  const db = loadDb();
  const cleanId = identifier.trim().toLowerCase();
  const user = db.users.find(
    (u) =>
      (u.email.toLowerCase() === cleanId || u.phone_number === identifier.trim()) &&
      u.password === password &&
      u.is_active
  );
  if (!user) {
    throw new Error('INVALID_CREDENTIALS');
  }
  const session = buildJwtSession(user);
  saveSession(session);
  return session;
}

/** Maps to: POST /auth/login-role (Demo helper using pre-filled credentials) */
export async function switchDemoRole(role: UserRole): Promise<AuthSession> {
  await simulateLatency(100);
  const db = loadDb();
  const user = db.users.find((u) => u.role === role && u.is_active);
  if (!user) {
    throw new Error('ROLE_USER_NOT_FOUND');
  }
  const session = buildJwtSession(user);
  saveSession(session);
  return session;
}

export interface RegisterDonorPayload {
  email: string;
  phone_number: string;
  password: string;
  preferred_lang: Language;
  full_name: string;
  date_of_birth: string;
  blood_group: BloodGroup;
  district: string;
  city_locality: string;
  latitude: number | null;
  longitude: number | null;
  gps_consent: boolean;
  last_donation_date: string | null;
  conditions: string;
  medications: string;
  allergies: string;
  emergency_contact: string;
  health_consent_given: boolean;
}

/** Maps to: POST /auth/register-donor */
export async function registerDonor(payload: RegisterDonorPayload): Promise<AuthSession> {
  await simulateLatency(220);
  const age = calculateAge(payload.date_of_birth);
  if (age < 18 || age > 65) {
    throw new Error('INELIGIBLE_AGE');
  }
  if (!payload.health_consent_given) {
    throw new Error('CONSENT_REQUIRED');
  }

  const db = loadDb();
  const exists = db.users.some(
    (u) =>
      u.email.toLowerCase() === payload.email.trim().toLowerCase() ||
      u.phone_number === payload.phone_number.trim()
  );
  if (exists) {
    throw new Error('USER_EXISTS');
  }

  const userId = makeId('u_d');
  const now = new Date().toISOString();
  const daysSince = daysSinceDate(payload.last_donation_date);
  const eligibilityStatus =
    daysSince !== null && daysSince < 90 ? 'DEFERRED_INTERVAL' : 'PENDING_REVIEW';

  const newUser: User = {
    id: userId,
    email: payload.email.trim(),
    phone_number: payload.phone_number.trim(),
    password: payload.password,
    role: 'DONOR',
    preferred_lang: payload.preferred_lang,
    is_active: true,
    created_at: now,
    display_name: payload.full_name.trim(),
  };

  const newProfile: DonorProfile = {
    user_id: userId,
    full_name: payload.full_name.trim(),
    date_of_birth: payload.date_of_birth,
    blood_group: payload.blood_group,
    district: payload.district,
    city_locality: payload.city_locality.trim(),
    latitude: payload.gps_consent ? payload.latitude : null,
    longitude: payload.gps_consent ? payload.longitude : null,
    gps_consent: payload.gps_consent,
    is_available: true,
    last_donation_date: payload.last_donation_date || null,
    eligibility_status: eligibilityStatus,
    donation_count: 0,
  };

  const newHealth: DonorHealthProfile = {
    user_id: userId,
    conditions_encrypted: encryptHealthField(payload.conditions || 'None reported'),
    medications_encrypted: encryptHealthField(payload.medications || 'None reported'),
    allergies_encrypted: encryptHealthField(payload.allergies || 'None reported'),
    emergency_contact: payload.emergency_contact.trim(),
    health_consent_given: true,
    consent_updated_at: now,
  };

  db.users.push(newUser);
  db.donor_profiles.push(newProfile);
  db.donor_health_profiles.push(newHealth);
  db.audit_logs.unshift({
    id: makeId('aud'),
    actor_user_id: userId,
    actor_name: newUser.display_name,
    actor_role: 'DONOR',
    action: 'REGISTER_DONOR_CONSENT',
    target_table: 'donor_profiles',
    target_record_id: userId,
    details: 'New donor registered with DPDP health consent',
    created_at: now,
  });

  saveDb(db);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'users'}});

  const session = buildJwtSession(newUser);
  saveSession(session);
  return session;
}

/** Maps to: POST /auth/refresh */
export async function refreshSessionIfNeeded(): Promise<AuthSession | null> {
  const session = loadSession();
  if (!session) return null;
  const db = loadDb();
  const latestUser = db.users.find((u) => u.id === session.user.id && u.is_active);
  if (!latestUser) {
    saveSession(null);
    return null;
  }
  if (Date.now() > session.expires_at - 5 * 60 * 1000) {
    const refreshed = buildJwtSession(latestUser);
    saveSession(refreshed);
    return refreshed;
  }
  const synced: AuthSession = {
    ...session,
    user: {...latestUser, password: '***'},
  };
  saveSession(synced);
  return synced;
}

/** Maps to: PATCH /users/me/language */
export async function updatePreferredLanguage(userId: string, lang: Language): Promise<void> {
  await simulateLatency(80);
  const db = loadDb();
  const user = db.users.find((u) => u.id === userId);
  if (user) {
    user.preferred_lang = lang;
    saveDb(db);
    const session = loadSession();
    if (session && session.user.id === userId) {
      session.user.preferred_lang = lang;
      saveSession(session);
    }
  }
  await syncLanguageToFirestore(lang);
}

/** Maps to: POST /auth/logout */
export async function logout(): Promise<void> {
  await simulateLatency(60);
  saveSession(null);
  await signOutFirebase();
}
