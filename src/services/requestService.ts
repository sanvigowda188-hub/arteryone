import type {
  AppNotification,
  AuditLog,
  BloodComponent,
  BloodGroup,
  BloodRequest,
  DonorInvitation,
  Institution,
  SecureMessage,
  UrgencyLevel,
  User,
} from '../types';
import {eventBus} from './eventBus';
import {
  syncBloodRequestCreateToFirestore,
  syncInvitationResponseToFirestore,
  syncSecureMessageToFirestore,
} from './firebaseSync';
import {computeRankedDonors, type RankedDonorMatch} from './matchingEngine';
import {loadDb, makeId, saveDb, simulateLatency} from './storage';

const URGENCY_WEIGHT: Record<UrgencyLevel, number> = {
  CRITICAL: 3,
  URGENT: 2,
  ROUTINE: 1,
};

function autoExpireRequests(): boolean {
  const db = loadDb();
  const now = Date.now();
  let changed = false;
  for (const req of db.blood_requests) {
    if (
      (req.status === 'OPEN' || req.status === 'PARTIAL') &&
      new Date(req.required_by).getTime() < now
    ) {
      req.status = 'EXPIRED';
      changed = true;
    }
  }
  if (changed) saveDb(db);
  return changed;
}

export function sortRequestsByPriority(requests: BloodRequest[]): BloodRequest[] {
  return [...requests].sort((a, b) => {
    const aActive = a.status === 'OPEN' || a.status === 'PARTIAL' ? 1 : 0;
    const bActive = b.status === 'OPEN' || b.status === 'PARTIAL' ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    const uw = URGENCY_WEIGHT[b.urgency_level] - URGENCY_WEIGHT[a.urgency_level];
    if (uw !== 0) return uw;
    return new Date(a.required_by).getTime() - new Date(b.required_by).getTime();
  });
}

/** Maps to: GET /requests (RBAC-isolated: hospitals only see own requests; donors never receive patient_ref_code) */
export async function listRequests(currentUser: User): Promise<BloodRequest[]> {
  await simulateLatency(120);
  autoExpireRequests();
  const db = loadDb();
  let list = db.blood_requests;

  if (currentUser.role === 'HOSPITAL' && currentUser.institution_id) {
    list = list.filter((r) => r.hospital_id === currentUser.institution_id);
  } else if (currentUser.role === 'DONOR') {
    const myInviteIds = new Set(
      db.donor_invitations.filter((inv) => inv.donor_id === currentUser.id).map((inv) => inv.request_id)
    );
    list = list
      .filter((r) => myInviteIds.has(r.id))
      .map((r) => ({...r, patient_ref_code: 'CONFIDENTIAL'}));
  }

  return sortRequestsByPriority(list);
}

export interface CreateRequestPayload {
  hospital_id: string;
  actor_user_id: string;
  actor_name: string;
  patient_ref_code: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_required: number;
  urgency_level: UrgencyLevel;
  required_by: string;
  notes?: string;
}

/** Maps to: POST /requests */
export async function createBloodRequest(payload: CreateRequestPayload): Promise<{
  request: BloodRequest;
  matchedCount: number;
}> {
  await simulateLatency(200);
  autoExpireRequests();
  const db = loadDb();

  const normalizedRef = payload.patient_ref_code.trim().toUpperCase();
  const duplicate = db.blood_requests.some(
    (r) =>
      r.hospital_id === payload.hospital_id &&
      r.patient_ref_code.toUpperCase() === normalizedRef &&
      r.blood_group === payload.blood_group &&
      r.component === payload.component &&
      (r.status === 'OPEN' || r.status === 'PARTIAL')
  );
  if (duplicate) {
    throw new Error('DUPLICATE_OPEN_REQUEST');
  }

  const hospital = db.institutions.find((i) => i.id === payload.hospital_id);
  if (!hospital) {
    throw new Error('HOSPITAL_NOT_FOUND');
  }

  const now = new Date().toISOString();
  const newRequest: BloodRequest = {
    id: makeId('req'),
    hospital_id: payload.hospital_id,
    patient_ref_code: normalizedRef,
    blood_group: payload.blood_group,
    component: payload.component,
    units_required: Math.max(1, payload.units_required),
    units_confirmed: 0,
    urgency_level: payload.urgency_level,
    status: 'OPEN',
    required_by: payload.required_by,
    created_at: now,
    notes: payload.notes?.trim() || undefined,
  };

  db.blood_requests.unshift(newRequest);

  // Smart Donor Matching + Smart Throttled Notifications
  const ranked = computeRankedDonors({
    hospital,
    bloodGroup: newRequest.blood_group,
    component: newRequest.component,
    donors: db.donor_profiles,
    users: db.users,
    healthProfiles: db.donor_health_profiles,
  });

  const eligibleAvailable = ranked.filter(
    (m) => m.intervalEligible && m.donor.is_available && m.approxDistanceKm <= 120
  );
  const targetMatches = (eligibleAvailable.length > 0 ? eligibleAvailable : ranked.filter((m) => m.intervalEligible)).slice(0, 6);

  const notifiedIds: string[] = [];
  const createdInvitations: DonorInvitation[] = [];
  const createdNotifications: AppNotification[] = [];
  const thirtyMinsAgo = Date.now() - 30 * 60 * 1000;

  for (const match of targetMatches) {
    const invitation: DonorInvitation = {
      id: `${newRequest.id}_${match.donor.user_id}`,
      request_id: newRequest.id,
      donor_id: match.donor.user_id,
      match_score: match.score,
      match_explanation_en: match.explanationEn,
      match_explanation_kn: match.explanationKn,
      approx_distance_km: match.approxDistanceKm,
      response_status: 'PENDING',
      responded_at: null,
      created_at: now,
    };
    db.donor_invitations.unshift(invitation);
    createdInvitations.push(invitation);

    // Throttle repeat emergency notifications to the same donor unless CRITICAL
    const recentlyAlerted = db.notifications.some(
      (n) =>
        n.recipient_user_id === match.donor.user_id &&
        n.event_type === 'EMERGENCY_REQUEST' &&
        new Date(n.created_at).getTime() > thirtyMinsAgo &&
        payload.urgency_level !== 'CRITICAL'
    );

    if (!recentlyAlerted) {
      const notif: AppNotification = {
        id: makeId('notif'),
        recipient_user_id: match.donor.user_id,
        event_type: 'EMERGENCY_REQUEST',
        title_en: `${payload.urgency_level} ${payload.blood_group} ${payload.component} needed`,
        title_kn: `${payload.urgency_level === 'CRITICAL' ? 'ಅತ್ಯಂತ ತುರ್ತು' : 'ತುರ್ತು'} ${payload.blood_group} ${payload.component} ಅಗತ್ಯವಿದೆ`,
        body_en: `${hospital.name} (${match.approxDistanceKm} km away) needs ${payload.units_required} unit(s). Match score: ${match.score}/100.`,
        body_kn: `${hospital.name_kn} (${match.approxDistanceKm} ಕಿ.ಮೀ ದೂರ) ಗೆ ${payload.units_required} ಯೂನಿಟ್ ಅಗತ್ಯವಿದೆ. ಹೊಂದಾಣಿಕೆ ಅಂಕ: ${match.score}/100.`,
        payload: {
          request_id: newRequest.id,
          urgency: newRequest.urgency_level,
          blood_group: newRequest.blood_group,
        },
        is_read: false,
        created_at: now,
      };
      db.notifications.unshift(notif);
      createdNotifications.push(notif);
      notifiedIds.push(match.donor.user_id);
    }
  }

  const auditEntry: AuditLog = {
    id: makeId('aud'),
    actor_user_id: payload.actor_user_id,
    actor_name: payload.actor_name,
    actor_role: 'HOSPITAL',
    action: 'CREATE_EMERGENCY',
    target_table: 'blood_requests',
    target_record_id: newRequest.id,
    details: `${newRequest.urgency_level} ${newRequest.blood_group} ${newRequest.component} (${newRequest.units_required}u) · ${targetMatches.length} donors matched`,
    created_at: now,
  };
  db.audit_logs.unshift(auditEntry);

  saveDb(db);
  await syncBloodRequestCreateToFirestore({
    request: newRequest,
    invitations: createdInvitations,
    notifications: createdNotifications,
    auditLog: auditEntry,
  });

  if (newRequest.urgency_level === 'CRITICAL') {
    eventBus.emit({
      type: 'CRITICAL_ALERT',
      payload: {
        request: {...newRequest, patient_ref_code: 'CONFIDENTIAL'},
        hospitalName: hospital.name,
        matchedDonorIds: notifiedIds,
      },
    });
  } else if (notifiedIds.length > 0) {
    eventBus.emit({
      type: 'NOTIFICATION_CREATED',
      payload: {recipientUserIds: notifiedIds, notification: db.notifications[0]},
    });
  }

  eventBus.emit({type: 'REQUEST_UPDATED', payload: {requestId: newRequest.id}});

  return {request: newRequest, matchedCount: targetMatches.length};
}

export interface RequestDetailResult {
  request: BloodRequest;
  hospital: Institution;
  invitations: Array<{
    invitation: DonorInvitation;
    donorName: string;
    bloodGroup: BloodGroup;
    district: string;
    cityLocality: string;
    maskedOrRevealedPhone: string;
    phoneRevealed: boolean;
  }>;
  additionalRankedDonors: RankedDonorMatch[];
}

/** Maps to: GET /requests/{id} */
export async function getRequestDetail(requestId: string, currentUser: User): Promise<RequestDetailResult | null> {
  await simulateLatency(120);
  autoExpireRequests();
  const db = loadDb();
  const req = db.blood_requests.find((r) => r.id === requestId);
  if (!req) return null;

  if (currentUser.role === 'HOSPITAL' && currentUser.institution_id && req.hospital_id !== currentUser.institution_id) {
    throw new Error('FORBIDDEN_REQUEST_ACCESS');
  }

  const hospital = db.institutions.find((i) => i.id === req.hospital_id)!;
  const reqInvites = db.donor_invitations.filter((inv) => inv.request_id === requestId);
  const invitedDonorIds = new Set(reqInvites.map((inv) => inv.donor_id));

  const invitations = reqInvites
    .map((inv) => {
      const donor = db.donor_profiles.find((d) => d.user_id === inv.donor_id);
      const user = db.users.find((u) => u.id === inv.donor_id);
      if (!donor || !user) return null;
      const revealed = inv.response_status === 'ACCEPTED';
      const masked = `${user.phone_number.slice(0, 2)}••••${user.phone_number.slice(-2)}`;
      return {
        invitation: inv,
        donorName: donor.full_name,
        bloodGroup: donor.blood_group,
        district: donor.district,
        cityLocality: donor.city_locality,
        maskedOrRevealedPhone: revealed ? user.phone_number : masked,
        phoneRevealed: revealed,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.invitation.match_score - a.invitation.match_score);

  const allRanked = computeRankedDonors({
    hospital,
    bloodGroup: req.blood_group,
    component: req.component,
    donors: db.donor_profiles,
    users: db.users,
    healthProfiles: db.donor_health_profiles,
  }).filter((m) => !invitedDonorIds.has(m.donor.user_id));

  const safeRequest = currentUser.role === 'DONOR' ? {...req, patient_ref_code: 'CONFIDENTIAL'} : req;

  return {
    request: safeRequest,
    hospital,
    invitations,
    additionalRankedDonors: allRanked.slice(0, 5),
  };
}

/** Maps to: POST /requests/{id}/invite/{donorId} */
export async function inviteSpecificDonor(requestId: string, donorId: string): Promise<DonorInvitation> {
  await simulateLatency(140);
  const db = loadDb();
  const req = db.blood_requests.find((r) => r.id === requestId);
  const hospital = req ? db.institutions.find((i) => i.id === req.hospital_id) : undefined;
  if (!req || !hospital) throw new Error('REQUEST_NOT_FOUND');

  const existing = db.donor_invitations.find((inv) => inv.request_id === requestId && inv.donor_id === donorId);
  if (existing) return existing;

  const ranked = computeRankedDonors({
    hospital,
    bloodGroup: req.blood_group,
    component: req.component,
    donors: db.donor_profiles.filter((d) => d.user_id === donorId),
    users: db.users,
    healthProfiles: db.donor_health_profiles,
  })[0];

  const now = new Date().toISOString();
  const invitation: DonorInvitation = {
    id: `${requestId}_${donorId}`,
    request_id: requestId,
    donor_id: donorId,
    match_score: ranked?.score ?? 75,
    match_explanation_en: ranked?.explanationEn ?? 'Compatible blood donor notified by hospital',
    match_explanation_kn: ranked?.explanationKn ?? 'ಆಸ್ಪತ್ರೆಯಿಂದ ಹೊಂದಾಣಿಕೆಯ ರಕ್ತದಾನಿಗೆ ಸೂಚಿಸಲಾಗಿದೆ',
    approx_distance_km: ranked?.approxDistanceKm ?? 15,
    response_status: 'PENDING',
    responded_at: null,
    created_at: now,
  };

  db.donor_invitations.unshift(invitation);
  const notif: AppNotification = {
    id: makeId('notif'),
    recipient_user_id: donorId,
    event_type: 'EMERGENCY_REQUEST',
    title_en: `${req.urgency_level} ${req.blood_group} ${req.component} Request`,
    title_kn: `${req.urgency_level} ${req.blood_group} ${req.component} ವಿನಂತಿ`,
    body_en: `${hospital.name} requested your compatible blood support.`,
    body_kn: `${hospital.name_kn} ನಿಮ್ಮ ಹೊಂದಾಣಿಕೆಯ ರಕ್ತ ಸಹಾಯವನ್ನು ಕೋರಿದೆ.`,
    payload: {request_id: req.id, urgency: req.urgency_level, blood_group: req.blood_group},
    is_read: false,
    created_at: now,
  };
  db.notifications.unshift(notif);
  saveDb(db);

  eventBus.emit({type: 'NOTIFICATION_CREATED', payload: {recipientUserIds: [donorId], notification: notif}});
  eventBus.emit({type: 'REQUEST_UPDATED', payload: {requestId}});
  return invitation;
}

export interface DonorInvitationView {
  invitation: DonorInvitation;
  request: BloodRequest; // patient_ref_code strictly redacted
  hospital: Institution;
}

/** Maps to: GET /donor/invitations */
export async function listDonorInvitations(donorUserId: string): Promise<DonorInvitationView[]> {
  await simulateLatency(120);
  autoExpireRequests();
  const db = loadDb();
  const mine = db.donor_invitations.filter((inv) => inv.donor_id === donorUserId);

  return mine
    .map((inv) => {
      const req = db.blood_requests.find((r) => r.id === inv.request_id);
      if (!req) return null;
      const hospital = db.institutions.find((i) => i.id === req.hospital_id);
      if (!hospital) return null;
      return {
        invitation: inv,
        request: {...req, patient_ref_code: 'CONFIDENTIAL'},
        hospital,
      };
    })
    .filter((x): x is DonorInvitationView => x !== null)
    .sort((a, b) => {
      if (a.invitation.response_status === 'PENDING' && b.invitation.response_status !== 'PENDING') return -1;
      if (b.invitation.response_status === 'PENDING' && a.invitation.response_status !== 'PENDING') return 1;
      return URGENCY_WEIGHT[b.request.urgency_level] - URGENCY_WEIGHT[a.request.urgency_level];
    });
}

/** Maps to: POST /donor-invitations/{id}/respond */
export async function respondToInvitation(
  invitationId: string,
  responseStatus: 'ACCEPTED' | 'DECLINED'
): Promise<DonorInvitation> {
  await simulateLatency(160);
  const db = loadDb();
  const inv = db.donor_invitations.find((x) => x.id === invitationId);
  if (!inv) throw new Error('INVITATION_NOT_FOUND');

  const prev = inv.response_status;
  inv.response_status = responseStatus;
  inv.responded_at = new Date().toISOString();

  const req = db.blood_requests.find((r) => r.id === inv.request_id);
  const donor = db.donor_profiles.find((d) => d.user_id === inv.donor_id);

  let createdNotif: AppNotification | undefined;
  let hospitalOwnerUid: string | undefined;

  if (req && responseStatus === 'ACCEPTED' && prev !== 'ACCEPTED') {
    req.units_confirmed = Math.min(req.units_required, req.units_confirmed + 1);
    if (req.units_confirmed >= req.units_required) {
      req.status = 'FULFILLED';
    } else if (req.units_confirmed > 0) {
      req.status = 'PARTIAL';
    }

    const hospital = db.institutions.find((i) => i.id === req.hospital_id);
    if (hospital) {
      hospitalOwnerUid = hospital.owner_user_id;
      createdNotif = {
        id: makeId('notif'),
        recipient_user_id: hospital.owner_user_id,
        event_type: 'DONOR_ACCEPTED',
        title_en: `Donor Accepted ${req.blood_group} Request`,
        title_kn: `ರಕ್ತದಾನಿ ${req.blood_group} ವಿನಂತಿಯನ್ನು ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ`,
        body_en: `${donor?.full_name || 'A compatible donor'} confirmed 1 unit (${req.units_confirmed}/${req.units_required} confirmed). Contact is now visible.`,
        body_kn: `${donor?.full_name || 'ಹೊಂದಾಣಿಕೆಯ ದಾನಿ'} 1 ಯೂನಿಟ್ ದೃಢಪಡಿಸಿದ್ದಾರೆ (${req.units_confirmed}/${req.units_required}). ಸಂಪರ್ಕ ಸಂಖ್ಯೆ ಈಗ ಲಭ್ಯವಿದೆ.`,
        payload: {request_id: req.id, urgency: req.urgency_level, blood_group: req.blood_group},
        is_read: false,
        created_at: new Date().toISOString(),
      };
      db.notifications.unshift(createdNotif);
      eventBus.emit({
        type: 'NOTIFICATION_CREATED',
        payload: {recipientUserIds: [hospital.owner_user_id], notification: createdNotif},
      });
    }
  }

  saveDb(db);
  await syncInvitationResponseToFirestore({
    invitation: inv,
    request: req,
    hospitalOwnerUid,
    notification: createdNotif,
  });
  eventBus.emit({type: 'REQUEST_UPDATED', payload: {requestId: inv.request_id}});
  return inv;
}

/** Maps to: GET /requests/{id}/messages */
export async function listSecureMessages(requestId: string, participantUserId: string): Promise<SecureMessage[]> {
  await simulateLatency(90);
  const db = loadDb();
  return db.secure_messages
    .filter(
      (m) =>
        m.request_id === requestId &&
        (m.sender_user_id === participantUserId || m.recipient_user_id === participantUserId)
    )
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
}

/** Maps to: POST /requests/{id}/messages */
export async function sendSecureMessage(params: {
  requestId: string;
  sender: User;
  recipientUserId: string;
  content: string;
}): Promise<SecureMessage> {
  await simulateLatency(100);
  const db = loadDb();
  const msg: SecureMessage = {
    id: makeId('msg'),
    request_id: params.requestId,
    sender_user_id: params.sender.id,
    sender_role: params.sender.role,
    sender_name: params.sender.display_name,
    recipient_user_id: params.recipientUserId,
    content: params.content.trim(),
    created_at: new Date().toISOString(),
  };
  db.secure_messages.push(msg);
  saveDb(db);
  await syncSecureMessageToFirestore(msg);
  eventBus.emit({type: 'REQUEST_UPDATED', payload: {requestId: params.requestId}});
  return msg;
}
