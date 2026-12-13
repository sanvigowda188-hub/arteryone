import type {User as FirebaseUser} from 'firebase/auth';
import {signInWithPopup, signOut} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {auth, db, googleProvider, handleFirestoreError, OperationType} from '../firebase';
import {encryptHealthField} from '../mock-data/seed';
import type {
  AppNotification,
  AuditLog,
  AuthSession,
  BloodInventoryItem,
  BloodRequest,
  DonationHistoryItem,
  DonorHealthProfile,
  DonorInvitation,
  DonorProfile,
  FcmDeviceRegistration,
  Institution,
  Language,
  ModerationStatus,
  NgoCampaign,
  SecureMessage,
  StorageStatus,
  User,
  UserRole,
  VerificationStatus,
} from '../types';
import {eventBus} from './eventBus';
import {loadDb, makeId, saveDb, saveSession} from './storage';

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as {toDate: () => Date}).toDate === 'function') {
    return (val as {toDate: () => Date}).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned.slice(0, 128) || 'id_0';
}

function clampStr(val: string | undefined | null, minFallback: string, maxLen: number): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return minFallback.slice(0, maxLen);
  return trimmed.slice(0, maxLen);
}

function mergeById<T extends {id: string}>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

function mergeByUserId<T extends {user_id: string}>(existing: T[], incoming: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.user_id, item);
  for (const item of incoming) map.set(item.user_id, item);
  return Array.from(map.values());
}

function isBootstrappedAdmin(fbUser: FirebaseUser): boolean {
  return fbUser.email === 'sanvigowda188@gmail.com' && fbUser.emailVerified === true;
}

export async function signInWithGoogleAccount(
  requestedRole: UserRole,
  preferredLang: Language
): Promise<AuthSession> {
  const credential = await signInWithPopup(auth, googleProvider);
  const fbUser = credential.user;
  const uid = fbUser.uid;
  const userPath = `users/${uid}`;

  let userSnap;
  try {
    userSnap = await getDoc(doc(db, 'users', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  let appUser: User;

  if (!userSnap.exists()) {
    const role: UserRole =
      requestedRole === 'ADMIN'
        ? isBootstrappedAdmin(fbUser)
          ? 'ADMIN'
          : 'DONOR'
        : requestedRole;

    const displayName = clampStr(
      fbUser.displayName || fbUser.email?.split('@')[0],
      'ArteryOne User',
      120
    );
    const email = clampStr(fbUser.email, 'member@arteryone.in', 160);
    const phone = clampStr(fbUser.phoneNumber, '+91 9000000000', 20);
    const instId =
      role === 'HOSPITAL' || role === 'BLOOD_BANK' || role === 'NGO'
        ? sanitizeId(`inst_${uid.slice(0, 24)}`)
        : undefined;

    const publicPayload: Record<string, unknown> = {
      uid,
      role,
      preferred_lang: preferredLang,
      display_name: displayName,
      is_active: true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    };
    if (instId) publicPayload.institution_id = instId;

    try {
      await setDoc(doc(db, 'users', uid), publicPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    const contactPath = `users/${uid}/private/contact`;
    try {
      await setDoc(doc(db, 'users', uid, 'private', 'contact'), {
        uid,
        email,
        phone_number: phone,
        updated_at: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, contactPath);
    }

    if (role === 'DONOR') {
      const donorProfilePayload: Record<string, unknown> = {
        user_id: uid,
        full_name: displayName.length >= 2 ? displayName : 'Donor Member',
        date_of_birth: '1996-01-15',
        blood_group: 'O+',
        district: 'Bengaluru Urban',
        city_locality: 'Indiranagar',
        gps_consent: false,
        is_available: true,
        eligibility_status: 'PENDING_REVIEW',
        donation_count: 0,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'donor_profiles', uid), donorProfilePayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `donor_profiles/${uid}`);
      }

      try {
        await setDoc(doc(db, 'donor_health_profiles', uid), {
          user_id: uid,
          conditions_encrypted: encryptHealthField('None reported'),
          medications_encrypted: encryptHealthField('None reported'),
          allergies_encrypted: encryptHealthField('None reported'),
          emergency_contact: phone,
          health_consent_given: true,
          consent_updated_at: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `donor_health_profiles/${uid}`);
      }
    }

    if (instId && (role === 'HOSPITAL' || role === 'BLOOD_BANK' || role === 'NGO')) {
      const suffix =
        role === 'HOSPITAL' ? 'Hospital' : role === 'BLOOD_BANK' ? 'Blood Bank' : 'Foundation';
      try {
        await setDoc(doc(db, 'institutions', instId), {
          id: instId,
          owner_user_id: uid,
          type: role,
          name: clampStr(`${displayName} ${suffix}`, 'Karnataka Clinical Centre', 160),
          name_kn: clampStr(`${displayName} ಕೇಂದ್ರ`, 'ಕರ್ನಾಟಕ ಕೇಂದ್ರ', 160),
          license_reg_number: `KA-REG-${uid.slice(0, 6).toUpperCase()}`,
          district: 'Bengaluru Urban',
          city_locality: 'Bengaluru',
          address: 'Bengaluru, Karnataka',
          lat: 12.9716,
          lng: 77.5946,
          verification_status: 'PENDING',
          phone,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `institutions/${instId}`);
      }
    }

    appUser = {
      id: uid,
      email,
      phone_number: phone,
      password: '***',
      role,
      preferred_lang: preferredLang,
      is_active: true,
      created_at: new Date().toISOString(),
      display_name: displayName,
      ...(instId ? {institution_id: instId} : {}),
    };
  } else {
    const data = userSnap.data();
    let email = fbUser.email || '';
    let phone = fbUser.phoneNumber || '+91 9000000000';
    try {
      const contactSnap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
      if (contactSnap.exists()) {
        email = (contactSnap.data().email as string) || email;
        phone = (contactSnap.data().phone_number as string) || phone;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}/private/contact`);
    }

    appUser = {
      id: uid,
      email,
      phone_number: phone,
      password: '***',
      role: (data.role as UserRole) || 'DONOR',
      preferred_lang: (data.preferred_lang as Language) || preferredLang,
      is_active: data.is_active !== false,
      created_at: tsToIso(data.created_at),
      display_name: (data.display_name as string) || fbUser.displayName || 'ArteryOne User',
      ...(typeof data.institution_id === 'string' ? {institution_id: data.institution_id} : {}),
    };
  }

  await hydrateFromFirestore(fbUser, appUser);

  const token = await fbUser.getIdToken();
  const session: AuthSession = {
    access_token: token,
    refresh_token: fbUser.refreshToken || `fb_${uid}`,
    expires_at: Date.now() + 55 * 60 * 1000,
    user: appUser,
  };
  saveSession(session);
  return session;
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export async function loadSessionUserFromFirestore(fbUser: FirebaseUser): Promise<User | null> {
  const uid = fbUser.uid;
  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (!userSnap.exists()) return null;
    const data = userSnap.data();
    let email = fbUser.email || '';
    let phone = fbUser.phoneNumber || '+91 9000000000';
    const contactSnap = await getDoc(doc(db, 'users', uid, 'private', 'contact'));
    if (contactSnap.exists()) {
      email = (contactSnap.data().email as string) || email;
      phone = (contactSnap.data().phone_number as string) || phone;
    }
    return {
      id: uid,
      email,
      phone_number: phone,
      password: '***',
      role: (data.role as UserRole) || 'DONOR',
      preferred_lang: (data.preferred_lang as Language) || 'en',
      is_active: data.is_active !== false,
      created_at: tsToIso(data.created_at),
      display_name: (data.display_name as string) || fbUser.displayName || 'ArteryOne User',
      ...(typeof data.institution_id === 'string' ? {institution_id: data.institution_id} : {}),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }
}

export async function hydrateFromFirestore(fbUser: FirebaseUser, appUser: User): Promise<void> {
  const uid = fbUser.uid;
  const local = loadDb();

  // Merge user record into local cache
  local.users = mergeById(local.users, [appUser]);

  // 1. Donor Profile & Health Profile (owner or admin)
  try {
    const dpSnap = await getDoc(doc(db, 'donor_profiles', uid));
    if (dpSnap.exists()) {
      const d = dpSnap.data();
      const profile: DonorProfile = {
        user_id: uid,
        full_name: d.full_name as string,
        date_of_birth: d.date_of_birth as string,
        blood_group: d.blood_group as DonorProfile['blood_group'],
        district: d.district as string,
        city_locality: d.city_locality as string,
        gps_consent: Boolean(d.gps_consent),
        latitude: typeof d.latitude === 'number' ? d.latitude : null,
        longitude: typeof d.longitude === 'number' ? d.longitude : null,
        is_available: Boolean(d.is_available),
        last_donation_date: typeof d.last_donation_date === 'string' ? d.last_donation_date : null,
        eligibility_status: d.eligibility_status as DonorProfile['eligibility_status'],
        donation_count: Number(d.donation_count || 0),
      };
      local.donor_profiles = mergeByUserId(local.donor_profiles, [profile]);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `donor_profiles/${uid}`);
  }

  try {
    const hpSnap = await getDoc(doc(db, 'donor_health_profiles', uid));
    if (hpSnap.exists()) {
      const h = hpSnap.data();
      const health: DonorHealthProfile = {
        user_id: uid,
        conditions_encrypted: h.conditions_encrypted as string,
        medications_encrypted: h.medications_encrypted as string,
        allergies_encrypted: h.allergies_encrypted as string,
        emergency_contact: h.emergency_contact as string,
        health_consent_given: Boolean(h.health_consent_given),
        consent_updated_at: tsToIso(h.consent_updated_at),
      };
      local.donor_health_profiles = mergeByUserId(local.donor_health_profiles, [health]);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `donor_health_profiles/${uid}`);
  }

  // 2. Institutions (verified + own)
  try {
    const verifiedQ = query(
      collection(db, 'institutions'),
      where('verification_status', '==', 'VERIFIED'),
      limit(50)
    );
    const ownQ = query(
      collection(db, 'institutions'),
      where('owner_user_id', '==', uid),
      limit(20)
    );
    const [verSnap, ownSnap] = await Promise.all([getDocs(verifiedQ), getDocs(ownQ)]);
    const mapped: Institution[] = [...verSnap.docs, ...ownSnap.docs].map((s) => {
      const d = s.data();
      return {
        id: d.id as string,
        owner_user_id: d.owner_user_id as string,
        type: d.type as Institution['type'],
        name: d.name as string,
        name_kn: d.name_kn as string,
        license_reg_number: d.license_reg_number as string,
        district: d.district as string,
        city_locality: d.city_locality as string,
        address: d.address as string,
        lat: Number(d.lat),
        lng: Number(d.lng),
        verification_status: d.verification_status as VerificationStatus,
        ...(typeof d.verification_doc_name === 'string'
          ? {verification_doc_name: d.verification_doc_name}
          : {}),
        phone: d.phone as string,
      };
    });
    local.institutions = mergeById(local.institutions, mapped);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'institutions');
  }

  // 3. Blood Inventory (available + own)
  try {
    const availQ = query(
      collection(db, 'blood_inventory'),
      where('storage_status', '==', 'AVAILABLE'),
      limit(50)
    );
    const ownInvQ = query(
      collection(db, 'blood_inventory'),
      where('owner_user_id', '==', uid),
      limit(50)
    );
    const [availSnap, ownInvSnap] = await Promise.all([getDocs(availQ), getDocs(ownInvQ)]);
    const mapped: BloodInventoryItem[] = [...availSnap.docs, ...ownInvSnap.docs].map((s) => {
      const d = s.data();
      return {
        id: d.id as string,
        blood_bank_id: d.blood_bank_id as string,
        blood_group: d.blood_group as BloodInventoryItem['blood_group'],
        component: d.component as BloodInventoryItem['component'],
        available_units: Number(d.available_units),
        collection_date: d.collection_date as string,
        expiry_date: d.expiry_date as string,
        storage_status: d.storage_status as StorageStatus,
      };
    });
    local.blood_inventory = mergeById(local.blood_inventory, mapped);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'blood_inventory');
  }

  // 4. NGO Campaigns (approved + own)
  try {
    const appCampQ = query(
      collection(db, 'ngo_campaigns'),
      where('moderation_status', '==', 'APPROVED'),
      limit(50)
    );
    const ownCampQ = query(
      collection(db, 'ngo_campaigns'),
      where('organizer_owner_uid', '==', uid),
      limit(50)
    );
    const [appSnap, ownCampSnap] = await Promise.all([getDocs(appCampQ), getDocs(ownCampQ)]);
    const mapped: NgoCampaign[] = [...appSnap.docs, ...ownCampSnap.docs].map((s) => {
      const d = s.data();
      return {
        id: d.id as string,
        organizer_institution_id: d.organizer_institution_id as string,
        title_en: d.title_en as string,
        title_kn: d.title_kn as string,
        description_en: d.description_en as string,
        description_kn: d.description_kn as string,
        venue: d.venue as string,
        district: d.district as string,
        lat: Number(d.lat),
        lng: Number(d.lng),
        start_time: d.start_time as string,
        end_time: d.end_time as string,
        moderation_status: d.moderation_status as ModerationStatus,
        registered_volunteers: [],
        image_url: '/src/assets/images/camp_donation_drive_1797178659499.jpg',
      };
    });
    local.ngo_campaigns = mergeById(local.ngo_campaigns, mapped);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'ngo_campaigns');
  }

  // 5. Donation History & FCM Device (owner)
  try {
    const histSnap = await getDocs(
      query(collection(db, 'donation_history'), where('donor_id', '==', uid), limit(50))
    );
    const histItems: DonationHistoryItem[] = histSnap.docs.map((s) => {
      const d = s.data();
      return {
        id: d.id as string,
        donor_id: d.donor_id as string,
        institution_name: d.institution_name as string,
        district: d.district as string,
        component: d.component as DonationHistoryItem['component'],
        units: Number(d.units),
        donated_at: d.donated_at as string,
        lives_impacted: Number(d.lives_impacted),
      };
    });
    local.donation_history = mergeById(local.donation_history, histItems);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'donation_history');
  }

  try {
    const fcmSnap = await getDoc(doc(db, 'fcm_devices', uid));
    if (fcmSnap.exists()) {
      const d = fcmSnap.data();
      const rec: FcmDeviceRegistration = {
        user_id: uid,
        device_label: d.device_label as string,
        token: d.token as string,
        registered_at: tsToIso(d.registered_at),
        enabled: Boolean(d.enabled),
      };
      local.fcm_devices = mergeByUserId(local.fcm_devices, [rec]);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `fcm_devices/${uid}`);
  }

  // 6. Admin collections (only when verified admin)
  if (appUser.role === 'ADMIN' && isBootstrappedAdmin(fbUser)) {
    try {
      const [usersSnap, instSnap, campSnap, logSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'institutions'), limit(50))),
        getDocs(query(collection(db, 'ngo_campaigns'), limit(50))),
        getDocs(query(collection(db, 'audit_logs'), limit(50))),
      ]);
      const cloudUsers: User[] = usersSnap.docs.map((s) => {
        const d = s.data();
        return {
          id: d.uid as string,
          email: '',
          phone_number: '',
          password: '***',
          role: d.role as UserRole,
          preferred_lang: (d.preferred_lang as Language) || 'en',
          is_active: d.is_active !== false,
          created_at: tsToIso(d.created_at),
          display_name: d.display_name as string,
          ...(typeof d.institution_id === 'string' ? {institution_id: d.institution_id} : {}),
        };
      });
      local.users = mergeById(local.users, cloudUsers);
      local.institutions = mergeById(
        local.institutions,
        instSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: d.id as string,
            owner_user_id: d.owner_user_id as string,
            type: d.type as Institution['type'],
            name: d.name as string,
            name_kn: d.name_kn as string,
            license_reg_number: d.license_reg_number as string,
            district: d.district as string,
            city_locality: d.city_locality as string,
            address: d.address as string,
            lat: Number(d.lat),
            lng: Number(d.lng),
            verification_status: d.verification_status as VerificationStatus,
            ...(typeof d.verification_doc_name === 'string'
              ? {verification_doc_name: d.verification_doc_name}
              : {}),
            phone: d.phone as string,
          };
        })
      );
      local.ngo_campaigns = mergeById(
        local.ngo_campaigns,
        campSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: d.id as string,
            organizer_institution_id: d.organizer_institution_id as string,
            title_en: d.title_en as string,
            title_kn: d.title_kn as string,
            description_en: d.description_en as string,
            description_kn: d.description_kn as string,
            venue: d.venue as string,
            district: d.district as string,
            lat: Number(d.lat),
            lng: Number(d.lng),
            start_time: d.start_time as string,
            end_time: d.end_time as string,
            moderation_status: d.moderation_status as ModerationStatus,
            registered_volunteers: [],
            image_url: '/src/assets/images/camp_donation_drive_1797178659499.jpg',
          };
        })
      );
      local.audit_logs = mergeById(
        local.audit_logs,
        logSnap.docs.map((s) => {
          const d = s.data();
          return {
            id: d.id as string,
            actor_user_id: d.actor_user_id as string,
            actor_name: d.actor_name as string,
            actor_role: d.actor_role as UserRole,
            action: d.action as string,
            target_table: d.target_table as string,
            target_record_id: d.target_record_id as string,
            ...(typeof d.details === 'string' ? {details: d.details} : {}),
            created_at: tsToIso(d.created_at),
          };
        })
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_overview');
    }
  }

  saveDb(local);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'all'}});
}

export function startRealtimeFirestoreListeners(
  fbUser: FirebaseUser,
  role: UserRole,
  onSync: () => void
): Unsubscribe {
  const uid = fbUser.uid;
  const unsubs: Unsubscribe[] = [];

  // 1. Live Notifications for current user
  const notifQuery = query(
    collection(db, 'notifications'),
    where('recipient_user_id', '==', uid),
    limit(50)
  );
  unsubs.push(
    onSnapshot(
      notifQuery,
      (snap) => {
        const local = loadDb();
        const mapped: AppNotification[] = snap.docs.map((s) => {
          const d = s.data();
          return {
            id: d.id as string,
            recipient_user_id: d.recipient_user_id as string,
            event_type: d.event_type as AppNotification['event_type'],
            title_en: d.title_en as string,
            title_kn: d.title_kn as string,
            body_en: d.body_en as string,
            body_kn: d.body_kn as string,
            payload: {
              ...(typeof d.request_id === 'string' ? {request_id: d.request_id} : {}),
              ...(typeof d.urgency === 'string'
                ? {urgency: d.urgency as AppNotification['payload']['urgency']}
                : {}),
              ...(typeof d.blood_group === 'string'
                ? {blood_group: d.blood_group as AppNotification['payload']['blood_group']}
                : {}),
              ...(typeof d.campaign_id === 'string' ? {campaign_id: d.campaign_id} : {}),
              ...(typeof d.blood_bank_id === 'string' ? {blood_bank_id: d.blood_bank_id} : {}),
            },
            is_read: Boolean(d.is_read),
            created_at: tsToIso(d.created_at),
          };
        });
        local.notifications = mergeById(local.notifications, mapped);
        saveDb(local);
        onSync();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    )
  );

  // 2. Live Blood Requests (own hospital requests or OPEN/PARTIAL)
  const reqQuery =
    role === 'HOSPITAL'
      ? query(collection(db, 'blood_requests'), where('hospital_owner_uid', '==', uid), limit(50))
      : query(collection(db, 'blood_requests'), where('status', 'in', ['OPEN', 'PARTIAL']), limit(50));

  unsubs.push(
    onSnapshot(
      reqQuery,
      (snap) => {
        const local = loadDb();
        const mapped: BloodRequest[] = snap.docs.map((s) => {
          const d = s.data();
          const prev = local.blood_requests.find((r) => r.id === d.id);
          return {
            id: d.id as string,
            hospital_id: d.hospital_id as string,
            patient_ref_code: prev?.patient_ref_code || 'CONFIDENTIAL',
            blood_group: d.blood_group as BloodRequest['blood_group'],
            component: d.component as BloodRequest['component'],
            units_required: Number(d.units_required),
            units_confirmed: Number(d.units_confirmed),
            urgency_level: d.urgency_level as BloodRequest['urgency_level'],
            status: d.status as BloodRequest['status'],
            required_by: d.required_by as string,
            created_at: tsToIso(d.created_at),
            ...(typeof d.notes === 'string' ? {notes: d.notes} : {}),
          };
        });
        local.blood_requests = mergeById(local.blood_requests, mapped);
        saveDb(local);
        onSync();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'blood_requests');
      }
    )
  );

  // 3. Live Donor Invitations (scoped to donor or hospital owner)
  const invField = role === 'HOSPITAL' ? 'hospital_owner_uid' : 'donor_id';
  const invQuery = query(
    collection(db, 'donor_invitations'),
    where(invField, '==', uid),
    limit(50)
  );
  unsubs.push(
    onSnapshot(
      invQuery,
      (snap) => {
        const local = loadDb();
        const mapped: DonorInvitation[] = snap.docs.map((s) => {
          const d = s.data();
          return {
            id: d.id as string,
            request_id: d.request_id as string,
            donor_id: d.donor_id as string,
            match_score: Number(d.match_score),
            match_explanation_en: d.match_explanation_en as string,
            match_explanation_kn: d.match_explanation_kn as string,
            approx_distance_km: Number(d.approx_distance_km),
            response_status: d.response_status as DonorInvitation['response_status'],
            responded_at: typeof d.responded_at === 'string' ? d.responded_at : null,
            created_at: tsToIso(d.created_at),
          };
        });
        local.donor_invitations = mergeById(local.donor_invitations, mapped);
        saveDb(local);
        onSync();
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'donor_invitations');
      }
    )
  );

  return () => {
    for (const u of unsubs) u();
  };
}

// ---------- Write-Through Helpers (Active when Firebase Auth is Signed In) ----------

function isFirebaseUserVerified(): FirebaseUser | null {
  const u = auth.currentUser;
  if (!u || !u.emailVerified) return null;
  return u;
}

export async function syncLanguageToFirestore(lang: Language): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const path = `users/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', fbUser.uid));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'users', fbUser.uid), {
      preferred_lang: lang,
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncDonorAvailabilityToFirestore(isAvailable: boolean): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const path = `donor_profiles/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'donor_profiles', fbUser.uid));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'donor_profiles', fbUser.uid), {
      is_available: isAvailable,
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncHealthConsentToFirestore(
  granted: boolean,
  auditLog: AuditLog
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const path = `donor_health_profiles/${fbUser.uid}`;
  try {
    const snap = await getDoc(doc(db, 'donor_health_profiles', fbUser.uid));
    if (snap.exists()) {
      await updateDoc(doc(db, 'donor_health_profiles', fbUser.uid), {
        health_consent_given: granted,
        consent_updated_at: serverTimestamp(),
      });
    }
    await writeAuditLogToFirestore(auditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncMarkNotificationRead(notificationId: string): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const path = `notifications/${notificationId}`;
  try {
    const snap = await getDoc(doc(db, 'notifications', notificationId));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'notifications', notificationId), {
      is_read: true,
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncFcmDeviceToFirestore(record: FcmDeviceRegistration): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const path = `fcm_devices/${fbUser.uid}`;
  try {
    await setDoc(doc(db, 'fcm_devices', fbUser.uid), {
      user_id: fbUser.uid,
      device_label: clampStr(record.device_label, 'Web Browser', 120),
      token: clampStr(record.token, 'fcm_token_placeholder', 256),
      enabled: Boolean(record.enabled),
      registered_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function syncBloodRequestCreateToFirestore(params: {
  request: BloodRequest;
  invitations: DonorInvitation[];
  notifications: AppNotification[];
  auditLog: AuditLog;
}): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const reqId = sanitizeId(params.request.id);
  const reqPath = `blood_requests/${reqId}`;

  const reqPayload: Record<string, unknown> = {
    id: reqId,
    hospital_id: sanitizeId(params.request.hospital_id),
    hospital_owner_uid: fbUser.uid,
    blood_group: params.request.blood_group,
    component: params.request.component,
    units_required: Math.max(1, Math.min(50, Math.round(params.request.units_required))),
    units_confirmed: 0,
    urgency_level: params.request.urgency_level,
    status: 'OPEN',
    required_by: clampStr(params.request.required_by, new Date().toISOString(), 40),
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };
  if (params.request.notes && params.request.notes.trim()) {
    reqPayload.notes = params.request.notes.trim().slice(0, 300);
  }

  try {
    // Write parent blood request first so Master Gate exists()/get() rules pass cleanly
    await setDoc(doc(db, 'blood_requests', reqId), reqPayload);

    const batch = writeBatch(db);
    batch.set(doc(db, 'blood_requests', reqId, 'internal', 'clinical'), {
      patient_ref_code: clampStr(params.request.patient_ref_code, 'REF-01', 64),
      hospital_owner_uid: fbUser.uid,
      updated_at: serverTimestamp(),
    });

    for (const inv of params.invitations) {
      const invId = sanitizeId(inv.id);
      batch.set(doc(db, 'donor_invitations', invId), {
        id: invId,
        request_id: reqId,
        hospital_owner_uid: fbUser.uid,
        donor_id: sanitizeId(inv.donor_id),
        match_score: Math.max(0, Math.min(100, Math.round(inv.match_score))),
        match_explanation_en: clampStr(inv.match_explanation_en, 'Matched blood donor', 300),
        match_explanation_kn: clampStr(inv.match_explanation_kn, 'ಹೊಂದಾಣಿಕೆಯ ರಕ್ತದಾನಿ', 300),
        approx_distance_km: Math.max(0, Number(inv.approx_distance_km || 0)),
        response_status: 'PENDING',
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    for (const notif of params.notifications) {
      const notifId = sanitizeId(notif.id);
      const notifDoc: Record<string, unknown> = {
        id: notifId,
        sender_user_id: fbUser.uid,
        recipient_user_id: sanitizeId(notif.recipient_user_id),
        event_type: notif.event_type,
        title_en: clampStr(notif.title_en, 'Blood Request Alert', 180),
        title_kn: clampStr(notif.title_kn, 'ರಕ್ತ ವಿನಂತಿ ಎಚ್ಚರಿಕೆ', 180),
        body_en: clampStr(notif.body_en, 'Hospital needs compatible donor.', 400),
        body_kn: clampStr(notif.body_kn, 'ಆಸ್ಪತ್ರೆಗೆ ರಕ್ತದಾನಿ ಅಗತ್ಯವಿದೆ.', 400),
        is_read: false,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      };
      if (notif.payload.request_id) notifDoc.request_id = sanitizeId(notif.payload.request_id);
      if (notif.payload.urgency) notifDoc.urgency = notif.payload.urgency;
      if (notif.payload.blood_group) notifDoc.blood_group = notif.payload.blood_group;
      batch.set(doc(db, 'notifications', notifId), notifDoc);
    }

    const audId = sanitizeId(params.auditLog.id);
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actor_user_id: fbUser.uid,
      actor_name: clampStr(params.auditLog.actor_name, 'Hospital User', 120),
      actor_role: params.auditLog.actor_role,
      action: clampStr(params.auditLog.action, 'CREATE_EMERGENCY', 64),
      target_table: 'blood_requests',
      target_record_id: reqId,
      ...(params.auditLog.details ? {details: params.auditLog.details.slice(0, 300)} : {}),
      created_at: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, reqPath);
  }
}

export async function syncInvitationResponseToFirestore(params: {
  invitation: DonorInvitation;
  request?: BloodRequest;
  hospitalOwnerUid?: string;
  notification?: AppNotification;
}): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const invId = sanitizeId(params.invitation.id);
  const invPath = `donor_invitations/${invId}`;

  try {
    const invSnap = await getDoc(doc(db, 'donor_invitations', invId));
    if (!invSnap.exists()) return;

    const batch = writeBatch(db);
    batch.update(doc(db, 'donor_invitations', invId), {
      response_status: params.invitation.response_status,
      responded_at: (params.invitation.responded_at || new Date().toISOString()).slice(0, 40),
      updated_at: serverTimestamp(),
    });

    if (
      params.request &&
      params.invitation.response_status === 'ACCEPTED' &&
      invId === `${sanitizeId(params.request.id)}_${fbUser.uid}`
    ) {
      const reqRef = doc(db, 'blood_requests', sanitizeId(params.request.id));
      const reqSnap = await getDoc(reqRef);
      if (reqSnap.exists()) {
        batch.update(reqRef, {
          units_confirmed: params.request.units_confirmed,
          status: params.request.status,
          updated_at: serverTimestamp(),
        });
      }
    }

    if (params.notification && params.hospitalOwnerUid) {
      const notifId = sanitizeId(params.notification.id);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        sender_user_id: fbUser.uid,
        recipient_user_id: sanitizeId(params.hospitalOwnerUid),
        event_type: params.notification.event_type,
        title_en: clampStr(params.notification.title_en, 'Donor Accepted', 180),
        title_kn: clampStr(params.notification.title_kn, 'ರಕ್ತದಾನಿ ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ', 180),
        body_en: clampStr(params.notification.body_en, 'A donor accepted your blood request.', 400),
        body_kn: clampStr(params.notification.body_kn, 'ದಾನಿ ನಿಮ್ಮ ವಿನಂತಿಯನ್ನು ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ.', 400),
        ...(params.notification.payload.request_id
          ? {request_id: sanitizeId(params.notification.payload.request_id)}
          : {}),
        ...(params.notification.payload.blood_group
          ? {blood_group: params.notification.payload.blood_group}
          : {}),
        is_read: false,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, invPath);
  }
}

export async function syncSecureMessageToFirestore(msg: SecureMessage): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const reqId = sanitizeId(msg.request_id);
  const msgId = sanitizeId(msg.id);
  const path = `blood_requests/${reqId}/messages/${msgId}`;
  try {
    const reqSnap = await getDoc(doc(db, 'blood_requests', reqId));
    if (!reqSnap.exists()) return;
    await setDoc(doc(db, 'blood_requests', reqId, 'messages', msgId), {
      id: msgId,
      request_id: reqId,
      sender_user_id: fbUser.uid,
      sender_name: clampStr(msg.sender_name, 'Member', 120),
      recipient_user_id: sanitizeId(msg.recipient_user_id),
      content: clampStr(msg.content, '-', 600),
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncInventoryAddToFirestore(item: BloodInventoryItem): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const id = sanitizeId(item.id);
  const path = `blood_inventory/${id}`;
  try {
    const instSnap = await getDoc(doc(db, 'institutions', sanitizeId(item.blood_bank_id)));
    if (!instSnap.exists()) return;
    await setDoc(doc(db, 'blood_inventory', id), {
      id,
      blood_bank_id: sanitizeId(item.blood_bank_id),
      owner_user_id: fbUser.uid,
      blood_group: item.blood_group,
      component: item.component,
      available_units: Math.max(0, Math.min(5000, Math.round(item.available_units))),
      collection_date: item.collection_date.slice(0, 10),
      expiry_date: item.expiry_date.slice(0, 10),
      storage_status: item.storage_status,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncInventoryUpdateToFirestore(
  item: BloodInventoryItem,
  lowStockNotif?: AppNotification
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const id = sanitizeId(item.id);
  const path = `blood_inventory/${id}`;
  try {
    const snap = await getDoc(doc(db, 'blood_inventory', id));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'blood_inventory', id), {
      available_units: Math.max(0, Math.min(5000, Math.round(item.available_units))),
      storage_status: item.storage_status,
      updated_at: serverTimestamp(),
    });
    if (lowStockNotif) {
      const notifId = sanitizeId(lowStockNotif.id);
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        sender_user_id: fbUser.uid,
        recipient_user_id: fbUser.uid,
        event_type: 'STOCK_ALERT',
        title_en: clampStr(lowStockNotif.title_en, 'Low Stock Alert', 180),
        title_kn: clampStr(lowStockNotif.title_kn, 'ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆ', 180),
        body_en: clampStr(lowStockNotif.body_en, 'Stock below safety buffer', 400),
        body_kn: clampStr(lowStockNotif.body_kn, 'ದಾಸ್ತಾನು ಸುರಕ್ಷತಾ ಮಿತಿಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ', 400),
        ...(lowStockNotif.payload.blood_group
          ? {blood_group: lowStockNotif.payload.blood_group}
          : {}),
        ...(lowStockNotif.payload.blood_bank_id
          ? {blood_bank_id: sanitizeId(lowStockNotif.payload.blood_bank_id)}
          : {}),
        is_read: false,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncCampaignCreateToFirestore(camp: NgoCampaign): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const campId = sanitizeId(camp.id);
  const path = `ngo_campaigns/${campId}`;
  try {
    const instSnap = await getDoc(
      doc(db, 'institutions', sanitizeId(camp.organizer_institution_id))
    );
    if (!instSnap.exists()) return;
    await setDoc(doc(db, 'ngo_campaigns', campId), {
      id: campId,
      organizer_institution_id: sanitizeId(camp.organizer_institution_id),
      organizer_owner_uid: fbUser.uid,
      title_en: clampStr(camp.title_en, 'Blood Camp', 160),
      title_kn: clampStr(camp.title_kn, 'ರಕ್ತದಾನ ಶಿಬಿರ', 160),
      description_en: clampStr(camp.description_en, 'Community blood camp', 500),
      description_kn: clampStr(camp.description_kn, 'ಸಮುದಾಯ ರಕ್ತದಾನ ಶಿಬಿರ', 500),
      venue: clampStr(camp.venue, 'Karnataka Venue', 200),
      district: clampStr(camp.district, 'Bengaluru Urban', 80),
      lat: Number(camp.lat),
      lng: Number(camp.lng),
      start_time: clampStr(camp.start_time, new Date().toISOString(), 40),
      end_time: clampStr(camp.end_time, new Date().toISOString(), 40),
      moderation_status: 'PENDING_APPROVAL',
      created_at: serverTimestamp(),
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncVolunteerSignupToFirestore(
  campaignId: string,
  displayName: string
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const campId = sanitizeId(campaignId);
  const path = `ngo_campaigns/${campId}/volunteers/${fbUser.uid}`;
  try {
    const campSnap = await getDoc(doc(db, 'ngo_campaigns', campId));
    if (!campSnap.exists() || campSnap.data().moderation_status !== 'APPROVED') return;
    await setDoc(doc(db, 'ngo_campaigns', campId, 'volunteers', fbUser.uid), {
      user_id: fbUser.uid,
      display_name: clampStr(displayName, 'Volunteer', 120),
      registered_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function syncInstitutionDocUploadToFirestore(
  institutionId: string,
  fileName: string,
  nextStatus: VerificationStatus
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const instId = sanitizeId(institutionId);
  const path = `institutions/${instId}`;
  try {
    const snap = await getDoc(doc(db, 'institutions', instId));
    if (!snap.exists()) return;
    await updateDoc(doc(db, 'institutions', instId), {
      verification_doc_name: clampStr(fileName, 'registration.pdf', 160),
      verification_status: nextStatus === 'REJECTED' ? 'PENDING' : 'PENDING',
      updated_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function syncAdminVerifyInstitutionToFirestore(
  institutionId: string,
  status: VerificationStatus,
  auditLog: AuditLog
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser || !isBootstrappedAdmin(fbUser)) return;
  const instId = sanitizeId(institutionId);
  try {
    const snap = await getDoc(doc(db, 'institutions', instId));
    if (snap.exists()) {
      await updateDoc(doc(db, 'institutions', instId), {
        verification_status: status,
        updated_at: serverTimestamp(),
      });
    }
    await writeAuditLogToFirestore(auditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `institutions/${instId}`);
  }
}

export async function syncAdminModerateCampaignToFirestore(
  campaignId: string,
  status: ModerationStatus,
  auditLog: AuditLog
): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser || !isBootstrappedAdmin(fbUser)) return;
  const campId = sanitizeId(campaignId);
  try {
    const snap = await getDoc(doc(db, 'ngo_campaigns', campId));
    if (snap.exists()) {
      await updateDoc(doc(db, 'ngo_campaigns', campId), {
        moderation_status: status,
        updated_at: serverTimestamp(),
      });
    }
    await writeAuditLogToFirestore(auditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `ngo_campaigns/${campId}`);
  }
}

export async function writeAuditLogToFirestore(log: AuditLog): Promise<void> {
  const fbUser = isFirebaseUserVerified();
  if (!fbUser) return;
  const audId = sanitizeId(log.id || makeId('aud'));
  const path = `audit_logs/${audId}`;
  try {
    await setDoc(doc(db, 'audit_logs', audId), {
      id: audId,
      actor_user_id: fbUser.uid,
      actor_name: clampStr(log.actor_name, 'ArteryOne User', 120),
      actor_role: log.actor_role,
      action: clampStr(log.action, 'ACTION', 64),
      target_table: clampStr(log.target_table, 'system', 64),
      target_record_id: sanitizeId(log.target_record_id),
      ...(log.details ? {details: log.details.slice(0, 300)} : {}),
      created_at: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
