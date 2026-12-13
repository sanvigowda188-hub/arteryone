# ArteryOne Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Catch-All**: All unmatched paths deny read and write.
2. **PII Isolation**: User email and phone reside strictly in `/users/{userId}/private/contact`, readable/writable only by `isOwner(userId)` or `isAdmin()`.
3. **Patient Confidentiality**: `patient_ref_code` resides strictly in `/blood_requests/{requestId}/internal/clinical`, readable/writable only by the owning hospital (`hospital_owner_uid == request.auth.uid`) or `isAdmin()`. Donors can never read `patient_ref_code`.
4. **Prevent Self-Assigned Admin/Verified Status**: Non-admin users cannot create `/users/{userId}` with `role == 'ADMIN'`, cannot verify their own `/institutions/{institutionId}`, and cannot approve their own `/ngo_campaigns/{campaignId}`.
5. **Immutable Audit Logs**: `/audit_logs/{logId}` entries allow `create` only when `actor_user_id == request.auth.uid` and `created_at == request.time`, and strictly forbid `update` or `delete`.
6. **Terminal State Locking**: Once a `BloodRequest` reaches `FULFILLED` or `EXPIRED`, non-admins cannot mutate it.
7. **Master Gate Subcollections**: Messages, private contact records, internal clinical records, and camp volunteer records validate parent document existence via `exists()` / `get()`.
8. **Strict Server Timestamps**: `created_at == request.time` on create and `updated_at == request.time` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read/write** on `/donor_health_profiles/u1`.
2. **Unverified email write** (`email_verified: false`) creating `/blood_requests/req1`.
3. **Self-assigned ADMIN role** creating `/users/u1` with `{ role: "ADMIN" }`.
4. **Shadow/Ghost Field injection** creating `/donor_profiles/u1` with extra `isVerifiedAdmin: true`.
5. **Cross-user PII read** where user `u2` reads `/users/u1/private/contact`.
6. **Donor reading clinical ref code** where donor `u1` reads `/blood_requests/req1/internal/clinical`.
7. **Oversized ID poisoning** creating `/blood_requests/${'a'.repeat(200)}` or non-alphanumeric ID `req$1`.
8. **Invalid timestamp spoofing** creating `/audit_logs/aud1` with `created_at` != `request.time`.
9. **Audit log tampering** updating or deleting `/audit_logs/aud1`.
10. **Donor mutating match_score** on `/donor_invitations/inv1` (only `response_status`, `responded_at`, `updated_at` allowed).
11. **NGO self-approving campaign** creating `/ngo_campaigns/c1` with `moderation_status: "APPROVED"`.
12. **Blanket list scraping** querying `/donor_health_profiles` without `where('user_id', '==', auth.uid)`.
