# ArteryOne — Karnataka Community Blood Donor & Volunteer Network

Bilingual (**English / ಕನ್ನಡ**), Android-first, installable Progressive Web App (PWA) for coordinating verified blood donors, hospitals, blood banks, and NGO camps across Karnataka, India.

## Architecture Overview

- **Frontend**: React 19 + TypeScript + Vite, Tailwind CSS v4, `react-i18next` (`src/i18n/en.json`, `src/i18n/kn.json`), React-Leaflet + OpenStreetMap tiles, Recharts, Framer Motion, and a lightweight React Three Fiber (`@react-three/fiber` + `three`) 3D blood-drop showcase/indicator.
- **PWA**: Configured via `vite-plugin-pwa` (`vite.config.ts`), Web App Manifest, Workbox precaching, offline indicator, and in-app install prompt (`src/hooks/usePWAInstall.ts`).
- **AI Multilingual Chatbot**: Server-side Express route `POST /api/chat` (`server.ts`) calling `@google/genai` (`gemini-4-hydrogen`) with strict non-diagnosis and 112/108 emergency safety rules, paired with Web Speech API voice input and speech synthesis output (`en-IN` / `kn-IN`).
- **Persistence & Real-Time Simulation**: In-memory + `localStorage` persistence (`arteryone_db_v1`) with an event bus + `BroadcastChannel` (`src/services/eventBus.ts`) for instant cross-role notification updates.

## Mock Service Layer → Future FastAPI Endpoint Mapping

| Mock Service Function | Planned FastAPI Endpoint | Description |
| :--- | :--- | :--- |
| `authService.login(identifier, password)` | `POST /api/v1/auth/login` | Authenticates donor/institution/admin via email or mobile and issues JWT access + refresh tokens. |
| `authService.registerDonor(payload)` | `POST /api/v1/auth/register-donor` | Multi-step onboarding enforcing 18–65 age check, DPDP consent, and encrypted health field storage. |
| `authService.refreshSessionIfNeeded()` | `POST /api/v1/auth/refresh` | Validates and rotates expiring JWT session tokens. |
| `authService.updatePreferredLanguage(userId, lang)` | `PATCH /api/v1/users/me/language` | Persists `en` or `kn` preference on the user record. |
| `donorService.getDonorDashboardData(userId)` | `GET /api/v1/donors/me` | Returns donor profile, 90-day eligibility status, and donation history timeline. |
| `donorService.toggleDonorAvailability(userId, flag)` | `PATCH /api/v1/donors/me/availability` | Toggles emergency alert availability. |
| `donorService.updateHealthConsent(userId, granted)` | `POST /api/v1/donors/me/consent` | Grants or withdraws DPDP health data consent with audit trail entry. |
| `requestService.listRequests(user)` | `GET /api/v1/requests` | RBAC-isolated listing (hospitals see only own requests; `patient_ref_code` stripped for donors). |
| `requestService.createBloodRequest(payload)` | `POST /api/v1/requests` | Prevents duplicate open `patient_ref_code + blood_group + component` requests, runs smart matching, and dispatches alerts. |
| `requestService.getRequestDetail(id, user)` | `GET /api/v1/requests/{id}` | Returns tracking timeline, ranked donors with "Why this donor?", and phone masking until acceptance. |
| `requestService.respondToInvitation(id, status)` | `POST /api/v1/donor-invitations/{id}/respond` | Records `ACCEPTED`/`DECLINED`, updates `units_confirmed`, and transitions `OPEN → PARTIAL → FULFILLED`. |
| `requestService.listSecureMessages(...)` / `sendSecureMessage(...)` | `GET/POST /api/v1/requests/{id}/messages` | Hospital-to-accepted-donor messaging without exposing patient identity. |
| `inventoryService.listInventory(...)` | `GET /api/v1/inventory` | Auto-marks expired units and hides expired/quarantined batches by default. |
| `inventoryService.addInventoryBatch(...)` / `updateInventoryBatch(...)` | `POST /api/v1/inventory`, `PATCH /api/v1/inventory/{id}` | Adds batches and emits low-stock alerts (< 4 units). |
| `locatorService.searchLocatorCentres(...)` | `GET /api/v1/locator/centres` | Radius-filtered (2–50 km) hospitals, blood banks, and approved camps with Haversine distance. |
| `ngoService.listCampaigns(...)` / `createCampaign(...)` | `GET/POST /api/v1/campaigns` | Bilingual camp scheduling entering Admin moderation (`PENDING_APPROVAL`). |
| `ngoService.registerAsVolunteer(...)` / `messageCampaignVolunteers(...)` | `POST /api/v1/campaigns/{id}/volunteer`, `POST /api/v1/campaigns/{id}/broadcast` | Volunteer sign-ups and organizer broadcasts. |
| `adminService.verifyInstitution(...)` / `moderateCampaign(...)` | `PATCH /api/v1/admin/institutions/{id}/verify`, `PATCH /api/v1/admin/campaigns/{id}/moderate` | Admin verification and camp moderation with audit logging. |
| `adminService.getAdminOverview()` / `logHealthProfileView(...)` | `GET /api/v1/admin/overview`, `POST /api/v1/audit-logs/health-view` | Audit log querying and mandatory logging for encrypted health-field decryption. |
