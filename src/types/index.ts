export type UserRole = 'DONOR' | 'HOSPITAL' | 'BLOOD_BANK' | 'NGO' | 'ADMIN';
export type Language = 'en' | 'kn';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
export type BloodComponent = 'WHOLE_BLOOD' | 'PRBC' | 'PLATELETS' | 'FFP';
export type EligibilityStatus = 'ELIGIBLE' | 'PENDING_REVIEW' | 'DEFERRED_INTERVAL' | 'INELIGIBLE_AGE';
export type InstitutionType = 'HOSPITAL' | 'BLOOD_BANK' | 'NGO';
export type VerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';
export type StorageStatus = 'AVAILABLE' | 'QUARANTINED' | 'EXPIRED';
export type UrgencyLevel = 'ROUTINE' | 'URGENT' | 'CRITICAL';
export type RequestStatus = 'OPEN' | 'PARTIAL' | 'FULFILLED' | 'EXPIRED';
export type InvitationResponseStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type ModerationStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
export type NotificationEventType = 'EMERGENCY_REQUEST' | 'DONOR_ACCEPTED' | 'STOCK_ALERT' | 'CAMPAIGN';

export interface User {
  id: string;
  email: string;
  phone_number: string;
  password: string;
  role: UserRole;
  preferred_lang: Language;
  is_active: boolean;
  created_at: string;
  display_name: string;
  institution_id?: string;
}

export interface DonorProfile {
  user_id: string;
  full_name: string;
  date_of_birth: string;
  blood_group: BloodGroup;
  district: string;
  city_locality: string;
  latitude: number | null;
  longitude: number | null;
  gps_consent: boolean;
  is_available: boolean;
  last_donation_date: string | null;
  eligibility_status: EligibilityStatus;
  donation_count: number;
}

export interface DonorHealthProfile {
  user_id: string;
  conditions_encrypted: string;
  medications_encrypted: string;
  allergies_encrypted: string;
  emergency_contact: string;
  health_consent_given: boolean;
  consent_updated_at: string;
}

export interface Institution {
  id: string;
  owner_user_id: string;
  type: InstitutionType;
  name: string;
  name_kn: string;
  license_reg_number: string;
  district: string;
  city_locality: string;
  address: string;
  lat: number;
  lng: number;
  verification_status: VerificationStatus;
  verification_doc_name?: string;
  phone: string;
}

export interface BloodInventoryItem {
  id: string;
  blood_bank_id: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  available_units: number;
  collection_date: string;
  expiry_date: string;
  storage_status: StorageStatus;
}

export interface BloodRequest {
  id: string;
  hospital_id: string;
  patient_ref_code: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  units_required: number;
  units_confirmed: number;
  urgency_level: UrgencyLevel;
  status: RequestStatus;
  required_by: string;
  created_at: string;
  notes?: string;
}

export interface DonorInvitation {
  id: string;
  request_id: string;
  donor_id: string;
  match_score: number;
  match_explanation_en: string;
  match_explanation_kn: string;
  approx_distance_km: number;
  response_status: InvitationResponseStatus;
  responded_at: string | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_user_id: string;
  actor_name: string;
  actor_role: UserRole;
  action: string;
  target_table: string;
  target_record_id: string;
  details?: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  recipient_user_id: string;
  event_type: NotificationEventType;
  title_en: string;
  title_kn: string;
  body_en: string;
  body_kn: string;
  payload: {
    request_id?: string;
    urgency?: UrgencyLevel;
    blood_group?: BloodGroup;
    campaign_id?: string;
    blood_bank_id?: string;
  };
  is_read: boolean;
  created_at: string;
}

export interface NgoCampaign {
  id: string;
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
  moderation_status: ModerationStatus;
  registered_volunteers: string[];
  image_url?: string;
}

export interface SecureMessage {
  id: string;
  request_id: string;
  sender_user_id: string;
  sender_role: UserRole;
  sender_name: string;
  recipient_user_id: string;
  content: string;
  created_at: string;
}

export interface DonationHistoryItem {
  id: string;
  donor_id: string;
  institution_name: string;
  district: string;
  component: BloodComponent;
  units: number;
  donated_at: string;
  lives_impacted: number;
}

export interface FcmDeviceRegistration {
  user_id: string;
  device_label: string;
  token: string;
  registered_at: string;
  enabled: boolean;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: User;
}

export interface ForecastPoint {
  day: string;
  baseline: number;
  forecast: number;
  ci_low: number;
  ci_high: number;
}

export interface BloodGroupForecast {
  blood_group: BloodGroup;
  horizon_7d: ForecastPoint[];
  horizon_30d: ForecastPoint[];
  shortage_warning: boolean;
  projected_deficit_units: number;
}

export interface ArteryDatabaseState {
  users: User[];
  donor_profiles: DonorProfile[];
  donor_health_profiles: DonorHealthProfile[];
  institutions: Institution[];
  blood_inventory: BloodInventoryItem[];
  blood_requests: BloodRequest[];
  donor_invitations: DonorInvitation[];
  audit_logs: AuditLog[];
  notifications: AppNotification[];
  ngo_campaigns: NgoCampaign[];
  secure_messages: SecureMessage[];
  donation_history: DonationHistoryItem[];
  fcm_devices: FcmDeviceRegistration[];
}
