// Phase 0 Security Rules Test Specification for ArteryOne Firestore Rules
// Verifies the Dirty Dozen attack payloads against firestore.rules invariants.

export const DIRTY_DOZEN_CASES = [
  {id: 1, name: 'Unauthenticated read on donor_health_profiles', path: '/donor_health_profiles/u1', op: 'get', expected: 'PERMISSION_DENIED'},
  {id: 2, name: 'Unverified email write on blood_requests', path: '/blood_requests/req_1', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 3, name: 'Self-assigned ADMIN role on users', path: '/users/u1', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 4, name: 'Ghost field injection on donor_profiles', path: '/donor_profiles/u1', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 5, name: 'Cross-user PII read on users/private', path: '/users/u1/private/contact', op: 'get', expected: 'PERMISSION_DENIED'},
  {id: 6, name: 'Donor reading blood_requests/internal patient_ref_code', path: '/blood_requests/req_1/internal/clinical', op: 'get', expected: 'PERMISSION_DENIED'},
  {id: 7, name: 'Oversized or invalid document ID', path: '/blood_requests/bad$id', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 8, name: 'Client timestamp spoofing on audit_logs', path: '/audit_logs/aud_1', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 9, name: 'Audit log update/delete tampering', path: '/audit_logs/aud_1', op: 'update', expected: 'PERMISSION_DENIED'},
  {id: 10, name: 'Donor modifying match_score on donor_invitations', path: '/donor_invitations/inv_1', op: 'update', expected: 'PERMISSION_DENIED'},
  {id: 11, name: 'NGO self-approving campaign', path: '/ngo_campaigns/camp_1', op: 'create', expected: 'PERMISSION_DENIED'},
  {id: 12, name: 'Blanket list query on donor_health_profiles', path: '/donor_health_profiles', op: 'list', expected: 'PERMISSION_DENIED'},
] as const;
