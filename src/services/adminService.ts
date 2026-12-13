import type {AuditLog, Institution, ModerationStatus, NgoCampaign, User, VerificationStatus} from '../types';
import {eventBus} from './eventBus';
import {
  syncAdminModerateCampaignToFirestore,
  syncAdminVerifyInstitutionToFirestore,
  writeAuditLogToFirestore,
} from './firebaseSync';
import {loadDb, makeId, saveDb, simulateLatency} from './storage';

/** Maps to: GET /admin/overview */
export async function getAdminOverview(): Promise<{
  institutions: Institution[];
  campaigns: NgoCampaign[];
  users: User[];
  auditLogs: AuditLog[];
}> {
  await simulateLatency(120);
  const db = loadDb();
  return {
    institutions: [...db.institutions],
    campaigns: [...db.ngo_campaigns],
    users: db.users.map((u) => ({...u, password: '***'})),
    auditLogs: [...db.audit_logs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
  };
}

/** Maps to: PATCH /admin/institutions/{id}/verify */
export async function verifyInstitution(
  institutionId: string,
  status: VerificationStatus,
  adminUser: User
): Promise<Institution> {
  await simulateLatency(140);
  const db = loadDb();
  const inst = db.institutions.find((i) => i.id === institutionId);
  if (!inst) throw new Error('INSTITUTION_NOT_FOUND');
  inst.verification_status = status;

  const auditEntry: AuditLog = {
    id: makeId('aud'),
    actor_user_id: adminUser.id,
    actor_name: adminUser.display_name,
    actor_role: adminUser.role,
    action: status === 'VERIFIED' ? 'VERIFY_INSTITUTION' : 'REJECT_INSTITUTION',
    target_table: 'institutions',
    target_record_id: institutionId,
    details: `${inst.name} marked ${status}`,
    created_at: new Date().toISOString(),
  };
  db.audit_logs.unshift(auditEntry);

  saveDb(db);
  await syncAdminVerifyInstitutionToFirestore(institutionId, status, auditEntry);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'institutions'}});
  return inst;
}

/** Maps to: PATCH /admin/campaigns/{id}/moderate */
export async function moderateCampaign(
  campaignId: string,
  status: ModerationStatus,
  adminUser: User
): Promise<NgoCampaign> {
  await simulateLatency(140);
  const db = loadDb();
  const camp = db.ngo_campaigns.find((c) => c.id === campaignId);
  if (!camp) throw new Error('CAMPAIGN_NOT_FOUND');
  camp.moderation_status = status;

  const auditEntry: AuditLog = {
    id: makeId('aud'),
    actor_user_id: adminUser.id,
    actor_name: adminUser.display_name,
    actor_role: adminUser.role,
    action: status === 'APPROVED' ? 'APPROVE_CAMPAIGN' : 'REJECT_CAMPAIGN',
    target_table: 'ngo_campaigns',
    target_record_id: campaignId,
    details: `${camp.title_en} moderated as ${status}`,
    created_at: new Date().toISOString(),
  };
  db.audit_logs.unshift(auditEntry);

  saveDb(db);
  await syncAdminModerateCampaignToFirestore(campaignId, status, auditEntry);
  eventBus.emit({type: 'CAMPAIGN_UPDATED', payload: {campaignId}});
  return camp;
}

/** Maps to: POST /audit-logs/health-view */
export async function logHealthProfileView(actor: User, targetUserId: string): Promise<void> {
  await simulateLatency(80);
  const db = loadDb();
  const auditEntry: AuditLog = {
    id: makeId('aud'),
    actor_user_id: actor.id,
    actor_name: actor.display_name,
    actor_role: actor.role,
    action: 'VIEW_HEALTH_PROFILE',
    target_table: 'donor_health_profiles',
    target_record_id: targetUserId,
    details: 'Encrypted donor health fields decrypted for view',
    created_at: new Date().toISOString(),
  };
  db.audit_logs.unshift(auditEntry);
  saveDb(db);
  await writeAuditLogToFirestore(auditEntry);
  eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'audit_logs'}});
}
