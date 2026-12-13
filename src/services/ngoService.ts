import type {AppNotification, Institution, NgoCampaign, User} from '../types';
import {eventBus} from './eventBus';
import {
  syncCampaignCreateToFirestore,
  syncInstitutionDocUploadToFirestore,
  syncVolunteerSignupToFirestore,
} from './firebaseSync';
import {loadDb, makeId, saveDb, simulateLatency} from './storage';

/** Maps to: GET /campaigns */
export async function listCampaigns(options?: {
  approvedOnly?: boolean;
  organizerInstitutionId?: string;
}): Promise<{campaigns: NgoCampaign[]; institutions: Institution[]; volunteersMap: Record<string, User>}> {
  await simulateLatency(110);
  const db = loadDb();
  let campaigns = db.ngo_campaigns;
  if (options?.approvedOnly) {
    campaigns = campaigns.filter((c) => c.moderation_status === 'APPROVED');
  }
  if (options?.organizerInstitutionId) {
    campaigns = campaigns.filter((c) => c.organizer_institution_id === options.organizerInstitutionId);
  }
  const volunteersMap: Record<string, User> = {};
  for (const u of db.users) {
    volunteersMap[u.id] = {...u, password: '***'};
  }
  return {
    campaigns: [...campaigns].sort((a, b) => a.start_time.localeCompare(b.start_time)),
    institutions: db.institutions,
    volunteersMap,
  };
}

export interface CreateCampaignPayload {
  organizer_institution_id: string;
  partner_hospital_id?: string;
  title_en: string;
  title_kn: string;
  description_en: string;
  description_kn: string;
  venue: string;
  district: string;
  lat: number;
  lng: number;
  start_time: string;
  end_time: string;
}

/** Maps to: POST /campaigns */
export async function createCampaign(payload: CreateCampaignPayload): Promise<NgoCampaign> {
  await simulateLatency(160);
  const db = loadDb();
  const camp: NgoCampaign = {
    id: makeId('camp'),
    ...payload,
    moderation_status: 'PENDING_APPROVAL',
    registered_volunteers: [],
    image_url: '/src/assets/images/camp_donation_drive_1797178659499.jpg',
  };
  db.ngo_campaigns.unshift(camp);
  saveDb(db);
  await syncCampaignCreateToFirestore(camp);
  eventBus.emit({type: 'CAMPAIGN_UPDATED', payload: {campaignId: camp.id}});
  return camp;
}

/** Maps to: POST /campaigns/{id}/volunteer */
export async function registerAsVolunteer(campaignId: string, userId: string): Promise<NgoCampaign> {
  await simulateLatency(120);
  const db = loadDb();
  const camp = db.ngo_campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error('CAMPAIGN_NOT_FOUND');
  if (!camp.registered_volunteers.includes(userId)) {
    camp.registered_volunteers.push(userId);
    saveDb(db);
    const volUser = db.users.find((u) => u.id === userId);
    await syncVolunteerSignupToFirestore(campaignId, volUser?.display_name || userId);
    eventBus.emit({type: 'CAMPAIGN_UPDATED', payload: {campaignId}});
  }
  return camp;
}

/** Maps to: POST /campaigns/{id}/broadcast */
export async function messageCampaignVolunteers(
  campaignId: string,
  messageEn: string,
  messageKn?: string
): Promise<number> {
  await simulateLatency(140);
  const db = loadDb();
  const camp = db.ngo_campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error('CAMPAIGN_NOT_FOUND');

  const now = new Date().toISOString();
  for (const volId of camp.registered_volunteers) {
    const notif: AppNotification = {
      id: makeId('notif'),
      recipient_user_id: volId,
      event_type: 'CAMPAIGN',
      title_en: `Volunteer Update: ${camp.title_en}`,
      title_kn: `ಸ್ವಯಂಸೇವಕ ಮಾಹಿತಿ: ${camp.title_kn}`,
      body_en: messageEn,
      body_kn: messageKn || messageEn,
      payload: {campaign_id: camp.id},
      is_read: false,
      created_at: now,
    };
    db.notifications.unshift(notif);
  }
  saveDb(db);
  if (camp.registered_volunteers.length > 0) {
    eventBus.emit({
      type: 'NOTIFICATION_CREATED',
      payload: {recipientUserIds: camp.registered_volunteers, notification: db.notifications[0]},
    });
  }
  return camp.registered_volunteers.length;
}

/** Maps to: POST /institutions/{id}/upload-doc */
export async function uploadVerificationDoc(institutionId: string, fileName: string): Promise<Institution> {
  await simulateLatency(150);
  const db = loadDb();
  const inst = db.institutions.find((i) => i.id === institutionId);
  if (!inst) throw new Error('INSTITUTION_NOT_FOUND');
  inst.verification_doc_name = fileName;
  if (inst.verification_status === 'REJECTED') {
    inst.verification_status = 'PENDING';
  }
  saveDb(db);
  await syncInstitutionDocUploadToFirestore(institutionId, fileName, inst.verification_status);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'institutions'}});
  return inst;
}
