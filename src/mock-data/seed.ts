import type {
  ArteryDatabaseState,
  BloodGroup,
  BloodGroupForecast,
  DonorHealthProfile,
  DonorProfile,
  User,
} from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * DAY_MS).toISOString();
}

function daysAheadIso(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

function hoursAheadIso(hours: number): string {
  return new Date(Date.now() + hours * HOUR_MS).toISOString();
}

// Simulated AES-256 display encoding for demo clarity
export function encryptHealthField(plainText: string): string {
  if (!plainText.trim()) return '';
  return `enc_v1::${btoa(unescape(encodeURIComponent(plainText)))}`;
}

export function decryptHealthField(cipherText: string): string {
  if (!cipherText) return 'None recorded';
  if (!cipherText.startsWith('enc_v1::')) return cipherText;
  try {
    return decodeURIComponent(escape(atob(cipherText.replace('enc_v1::', ''))));
  } catch {
    return 'Protected record';
  }
}

export const DEMO_CREDENTIALS: Array<{
  role: User['role'];
  email: string;
  phone: string;
  password: string;
  label_en: string;
  label_kn: string;
}> = [
  {
    role: 'DONOR',
    email: 'ananya.rao@arteryone.in',
    phone: '9845011001',
    password: 'demo123',
    label_en: 'Ananya Rao (O- Donor · Shivamogga)',
    label_kn: 'ಅನನ್ಯ ರಾವ್ (O- ದಾನಿ · ಶಿವಮೊಗ್ಗ)',
  },
  {
    role: 'HOSPITAL',
    email: 'emergency@mcgann.karnataka.gov.in',
    phone: '0818222100',
    password: 'demo123',
    label_en: 'McGann District Hospital (Shivamogga)',
    label_kn: 'ಮೆಕ್‌ಗ್ಯಾನ್ ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ (ಶಿವಮೊಗ್ಗ)',
  },
  {
    role: 'BLOOD_BANK',
    email: 'lab@kscbt-bengaluru.org',
    phone: '0802221100',
    password: 'demo123',
    label_en: 'KSCBT Central Blood Bank (Bengaluru)',
    label_kn: 'ಕೆಎಸ್‌ಸಿಬಿಟಿ ಕೇಂದ್ರ ರಕ್ತನಿಧಿ (ಬೆಂಗಳೂರು)',
  },
  {
    role: 'NGO',
    email: 'care@malnadraksha.org',
    phone: '9448122001',
    password: 'demo123',
    label_en: 'Malnad Jeeva Raksha NGO (Shivamogga)',
    label_kn: 'ಮಲೆನಾಡು ಜೀವ ರಕ್ಷಾ NGO (ಶಿವಮೊಗ್ಗ)',
  },
  {
    role: 'ADMIN',
    email: 'admin@arteryone.in',
    phone: '9900000001',
    password: 'demo123',
    label_en: 'State Nodal Admin (Karnataka)',
    label_kn: 'ರಾಜ್ಯ ನೋಡಲ್ ನಿರ್ವಾಹಕರು (ಕರ್ನಾಟಕ)',
  },
];

interface RawDonorSeed {
  id: string;
  name: string;
  email: string;
  phone: string;
  dob: string;
  blood_group: BloodGroup;
  district: string;
  city_locality: string;
  lat: number | null;
  lng: number | null;
  gps_consent: boolean;
  is_available: boolean;
  last_donation_days_ago: number | null;
  lang: 'en' | 'kn';
  donations: number;
}

const RAW_DONORS: RawDonorSeed[] = [
  {id: 'u_d1', name: 'Ananya Rao', email: 'ananya.rao@arteryone.in', phone: '9845011001', dob: '1997-04-12', blood_group: 'O-', district: 'Shivamogga', city_locality: 'Vidyanagar', lat: 13.9345, lng: 75.5712, gps_consent: true, is_available: true, last_donation_days_ago: 120, lang: 'en', donations: 5},
  {id: 'u_d2', name: 'Karthik Gowda', email: 'karthik.gowda@arteryone.in', phone: '9845011002', dob: '1994-09-21', blood_group: 'O+', district: 'Shivamogga', city_locality: 'Gopala', lat: 13.9182, lng: 75.5542, gps_consent: true, is_available: true, last_donation_days_ago: 145, lang: 'kn', donations: 7},
  {id: 'u_d3', name: 'Meghana Kulkarni', email: 'meghana.k@arteryone.in', phone: '9845011003', dob: '1999-01-18', blood_group: 'A+', district: 'Bengaluru Urban', city_locality: 'Jayanagar', lat: 12.9298, lng: 77.5838, gps_consent: true, is_available: true, last_donation_days_ago: 98, lang: 'en', donations: 3},
  {id: 'u_d4', name: 'Darshan Shetty', email: 'darshan.s@arteryone.in', phone: '9845011004', dob: '1992-07-05', blood_group: 'B+', district: 'Bengaluru Urban', city_locality: 'Indiranagar', lat: 12.9784, lng: 77.6408, gps_consent: true, is_available: true, last_donation_days_ago: 210, lang: 'en', donations: 9},
  {id: 'u_d5', name: 'Divya Hegde', email: 'divya.hegde@arteryone.in', phone: '9845011005', dob: '1996-11-30', blood_group: 'O-', district: 'Shivamogga', city_locality: 'Vinoba Nagar', lat: 13.9421, lng: 75.561, gps_consent: true, is_available: true, last_donation_days_ago: 35, lang: 'kn', donations: 4},
  {id: 'u_d6', name: 'Prashanth Patil', email: 'prashanth.p@arteryone.in', phone: '9845011006', dob: '1991-03-14', blood_group: 'AB+', district: 'Hubballi-Dharwad', city_locality: 'Keshwapur', lat: 15.3712, lng: 75.1342, gps_consent: true, is_available: true, last_donation_days_ago: 180, lang: 'kn', donations: 6},
  {id: 'u_d7', name: 'Nandini Bhat', email: 'nandini.b@arteryone.in', phone: '9845011007', dob: '2000-08-22', blood_group: 'A-', district: 'Mysuru', city_locality: 'Saraswathipuram', lat: 12.3041, lng: 76.6295, gps_consent: true, is_available: true, last_donation_days_ago: null, lang: 'en', donations: 1},
  {id: 'u_d8', name: 'Rakesh Nayak', email: 'rakesh.n@arteryone.in', phone: '9845011008', dob: '1995-05-09', blood_group: 'B-', district: 'Davanagere', city_locality: 'PJ Extension', lat: 14.4621, lng: 75.9188, gps_consent: true, is_available: true, last_donation_days_ago: 112, lang: 'kn', donations: 4},
  {id: 'u_d9', name: 'Sahana Urs', email: 'sahana.urs@arteryone.in', phone: '9845011009', dob: '1998-02-26', blood_group: 'O+', district: 'Mysuru', city_locality: 'Vijayanagar', lat: 12.3264, lng: 76.6122, gps_consent: true, is_available: true, last_donation_days_ago: 132, lang: 'en', donations: 3},
  {id: 'u_d10', name: 'Vivek Deshpande', email: 'vivek.d@arteryone.in', phone: '9845011010', dob: '1989-12-03', blood_group: 'A+', district: 'Hubballi-Dharwad', city_locality: 'Deshpande Nagar', lat: 15.352, lng: 75.137, gps_consent: true, is_available: false, last_donation_days_ago: 160, lang: 'en', donations: 8},
  {id: 'u_d11', name: 'Aishwarya Murthy', email: 'aishwarya.m@arteryone.in', phone: '9845011011', dob: '1997-10-17', blood_group: 'B+', district: 'Bengaluru Urban', city_locality: 'Koramangala', lat: 12.9352, lng: 77.6245, gps_consent: true, is_available: true, last_donation_days_ago: 105, lang: 'en', donations: 2},
  {id: 'u_d12', name: 'Chetan Gowda', email: 'chetan.g@arteryone.in', phone: '9845011012', dob: '1993-06-11', blood_group: 'O+', district: 'Shivamogga', city_locality: 'Sagar Road', lat: 13.948, lng: 75.552, gps_consent: true, is_available: true, last_donation_days_ago: 95, lang: 'kn', donations: 5},
  {id: 'u_d13', name: 'Pooja Kamath', email: 'pooja.k@arteryone.in', phone: '9845011013', dob: '1996-01-29', blood_group: 'AB-', district: 'Mangaluru', city_locality: 'Kadri', lat: 12.885, lng: 74.855, gps_consent: true, is_available: true, last_donation_days_ago: 150, lang: 'en', donations: 4},
  {id: 'u_d14', name: 'Harsha Hiremath', email: 'harsha.h@arteryone.in', phone: '9845011014', dob: '1990-04-19', blood_group: 'O-', district: 'Davanagere', city_locality: 'Vidyanagar', lat: null, lng: null, gps_consent: false, is_available: true, last_donation_days_ago: 190, lang: 'kn', donations: 10},
  {id: 'u_d15', name: 'Keerthana Acharya', email: 'keerthana.a@arteryone.in', phone: '9845011015', dob: '2001-03-08', blood_group: 'A+', district: 'Shivamogga', city_locality: 'Bhadravati', lat: 13.8485, lng: 75.705, gps_consent: true, is_available: true, last_donation_days_ago: 115, lang: 'kn', donations: 2},
  {id: 'u_d16', name: 'Nikhil Joshi', email: 'nikhil.j@arteryone.in', phone: '9845011016', dob: '1995-09-14', blood_group: 'B+', district: 'Bengaluru Urban', city_locality: 'Malleshwaram', lat: 13.0031, lng: 77.5643, gps_consent: true, is_available: true, last_donation_days_ago: 48, lang: 'en', donations: 5},
  {id: 'u_d17', name: 'Rashmi Shankar', email: 'rashmi.s@arteryone.in', phone: '9845011017', dob: '1998-07-23', blood_group: 'O+', district: 'Bengaluru Urban', city_locality: 'Whitefield', lat: 12.9698, lng: 77.7499, gps_consent: true, is_available: true, last_donation_days_ago: 170, lang: 'en', donations: 3},
  {id: 'u_d18', name: 'Siddharth Biradar', email: 'siddharth.b@arteryone.in', phone: '9845011018', dob: '1992-11-02', blood_group: 'A-', district: 'Belagavi', city_locality: 'Tilakwadi', lat: 15.839, lng: 74.504, gps_consent: true, is_available: true, last_donation_days_ago: 125, lang: 'kn', donations: 6},
  {id: 'u_d19', name: 'Tejaswini Raju', email: 'tejaswini.r@arteryone.in', phone: '9845011019', dob: '1999-06-27', blood_group: 'B-', district: 'Mysuru', city_locality: 'Gokulam', lat: null, lng: null, gps_consent: false, is_available: true, last_donation_days_ago: 140, lang: 'en', donations: 2},
  {id: 'u_d20', name: 'Mahesh Kattimani', email: 'mahesh.k@arteryone.in', phone: '9845011020', dob: '1994-02-15', blood_group: 'O-', district: 'Bengaluru Urban', city_locality: 'Victoria Road', lat: 12.9634, lng: 77.5738, gps_consent: true, is_available: true, last_donation_days_ago: 118, lang: 'kn', donations: 6},
];

export function createInitialSeedState(): ArteryDatabaseState {
  const donorUsers: User[] = RAW_DONORS.map((d) => ({
    id: d.id,
    email: d.email,
    phone_number: d.phone,
    password: 'demo123',
    role: 'DONOR',
    preferred_lang: d.lang,
    is_active: true,
    created_at: daysAgoIso(180),
    display_name: d.name,
  }));

  const staffUsers: User[] = [
    {
      id: 'u_h1',
      email: 'emergency@mcgann.karnataka.gov.in',
      phone_number: '0818222100',
      password: 'demo123',
      role: 'HOSPITAL',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(240),
      display_name: 'McGann District Hospital',
      institution_id: 'inst_h1',
    },
    {
      id: 'u_h2',
      email: 'blooddesk@victoria.karnataka.gov.in',
      phone_number: '0802670115',
      password: 'demo123',
      role: 'HOSPITAL',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(240),
      display_name: 'Victoria Hospital Bengaluru',
      institution_id: 'inst_h2',
    },
    {
      id: 'u_h3',
      email: 'desk@krhospitalmysuru.org',
      phone_number: '0821252055',
      password: 'demo123',
      role: 'HOSPITAL',
      preferred_lang: 'kn',
      is_active: true,
      created_at: daysAgoIso(220),
      display_name: 'K.R. Hospital Mysuru',
      institution_id: 'inst_h3',
    },
    {
      id: 'u_bb1',
      email: 'lab@kscbt-bengaluru.org',
      phone_number: '0802221100',
      password: 'demo123',
      role: 'BLOOD_BANK',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(240),
      display_name: 'KSCBT Central Blood Bank',
      institution_id: 'inst_bb1',
    },
    {
      id: 'u_bb2',
      email: 'rotary@shivamoggablood.org',
      phone_number: '0818227788',
      password: 'demo123',
      role: 'BLOOD_BANK',
      preferred_lang: 'kn',
      is_active: true,
      created_at: daysAgoIso(200),
      display_name: 'Rotary Malnad Blood Centre',
      institution_id: 'inst_bb2',
    },
    {
      id: 'u_bb3',
      email: 'hubballi@kimsbloodbank.org',
      phone_number: '0836237222',
      password: 'demo123',
      role: 'BLOOD_BANK',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(200),
      display_name: 'KIMS Regional Blood Bank',
      institution_id: 'inst_bb3',
    },
    {
      id: 'u_ngo1',
      email: 'care@malnadraksha.org',
      phone_number: '9448122001',
      password: 'demo123',
      role: 'NGO',
      preferred_lang: 'kn',
      is_active: true,
      created_at: daysAgoIso(190),
      display_name: 'Malnad Jeeva Raksha NGO',
      institution_id: 'inst_ngo1',
    },
    {
      id: 'u_ngo2',
      email: 'hello@sankalpseva.org',
      phone_number: '9880133002',
      password: 'demo123',
      role: 'NGO',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(120),
      display_name: 'Sankalp Seva Trust',
      institution_id: 'inst_ngo2',
    },
    {
      id: 'u_admin1',
      email: 'admin@arteryone.in',
      phone_number: '9900000001',
      password: 'demo123',
      role: 'ADMIN',
      preferred_lang: 'en',
      is_active: true,
      created_at: daysAgoIso(365),
      display_name: 'Dr. Kavitha Rao (State Nodal Admin)',
    },
  ];

  const donor_profiles: DonorProfile[] = RAW_DONORS.map((d) => ({
    user_id: d.id,
    full_name: d.name,
    date_of_birth: d.dob,
    blood_group: d.blood_group,
    district: d.district,
    city_locality: d.city_locality,
    latitude: d.lat,
    longitude: d.lng,
    gps_consent: d.gps_consent,
    is_available: d.is_available,
    last_donation_date: d.last_donation_days_ago !== null ? daysAgoIso(d.last_donation_days_ago).slice(0, 10) : null,
    eligibility_status:
      d.last_donation_days_ago !== null && d.last_donation_days_ago < 90 ? 'DEFERRED_INTERVAL' : 'ELIGIBLE',
    donation_count: d.donations,
  }));

  const donor_health_profiles: DonorHealthProfile[] = RAW_DONORS.map((d) => ({
    user_id: d.id,
    conditions_encrypted: encryptHealthField('No chronic hematologic conditions'),
    medications_encrypted: encryptHealthField('None active'),
    allergies_encrypted: encryptHealthField('No known drug allergies'),
    emergency_contact: `+91 98${d.phone.slice(2, 10)}`,
    health_consent_given: true,
    consent_updated_at: daysAgoIso(30),
  }));

  const institutions = [
    {
      id: 'inst_h1',
      owner_user_id: 'u_h1',
      type: 'HOSPITAL' as const,
      name: 'McGann Teaching District Hospital',
      name_kn: 'ಮೆಕ್‌ಗ್ಯಾನ್ ಬೋಧನಾ ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆ',
      license_reg_number: 'KA-HOSP-SMG-1042',
      district: 'Shivamogga',
      city_locality: 'Sagar Road',
      address: 'Sagar Road, Shivamogga, Karnataka 577201',
      lat: 13.9325,
      lng: 75.5656,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'karnataka_clinical_est_smg.pdf',
      phone: '08182-221004',
    },
    {
      id: 'inst_h2',
      owner_user_id: 'u_h2',
      type: 'HOSPITAL' as const,
      name: 'Victoria Hospital (BMCRI)',
      name_kn: 'ವಿಕ್ಟೋರಿಯಾ ಆಸ್ಪತ್ರೆ (ಬಿಎಂಸಿಆರ್‌ಐ)',
      license_reg_number: 'KA-HOSP-BLR-0098',
      district: 'Bengaluru Urban',
      city_locality: 'K.R. Market',
      address: 'Fort Road, New Tharagupet, Bengaluru 560002',
      lat: 12.9636,
      lng: 77.5736,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'bmcri_clinical_license.pdf',
      phone: '080-26701150',
    },
    {
      id: 'inst_h3',
      owner_user_id: 'u_h3',
      type: 'HOSPITAL' as const,
      name: 'K.R. Hospital Mysuru',
      name_kn: 'ಕೆ.ಆರ್. ಆಸ್ಪತ್ರೆ ಮೈಸೂರು',
      license_reg_number: 'KA-HOSP-MYS-0312',
      district: 'Mysuru',
      city_locality: 'Irwin Road',
      address: 'Irwin Road, Mandi Mohalla, Mysuru 570001',
      lat: 12.3147,
      lng: 76.6524,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'mysuru_govt_hosp_cert.pdf',
      phone: '0821-2520551',
    },
    {
      id: 'inst_bb1',
      owner_user_id: 'u_bb1',
      type: 'BLOOD_BANK' as const,
      name: 'KSCBT Central Blood Bank',
      name_kn: 'ಕೆಎಸ್‌ಸಿಬಿಟಿ ಕೇಂದ್ರ ರಕ್ತನಿಧಿ',
      license_reg_number: 'SBTC-KA-BLR-2024-11',
      district: 'Bengaluru Urban',
      city_locality: 'Jayanagar',
      address: '4th Block, Jayanagar, Bengaluru 560011',
      lat: 12.9279,
      lng: 77.5825,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'cdsco_blood_bank_blr.pdf',
      phone: '080-22211008',
    },
    {
      id: 'inst_bb2',
      owner_user_id: 'u_bb2',
      type: 'BLOOD_BANK' as const,
      name: 'Rotary Malnad Blood Centre',
      name_kn: 'ರೋಟರಿ ಮಲೆನಾಡು ರಕ್ತ ಕೇಂದ್ರ',
      license_reg_number: 'SBTC-KA-SMG-2023-04',
      district: 'Shivamogga',
      city_locality: 'Tilak Nagar',
      address: 'B.H. Road, Tilak Nagar, Shivamogga 577201',
      lat: 13.9278,
      lng: 75.5732,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'sbtc_rotary_smg.pdf',
      phone: '08182-277889',
    },
    {
      id: 'inst_bb3',
      owner_user_id: 'u_bb3',
      type: 'BLOOD_BANK' as const,
      name: 'KIMS Regional Blood Bank',
      name_kn: 'ಕಿಮ್ಸ್ ಪ್ರಾದೇಶಿಕ ರಕ್ತನಿಧಿ',
      license_reg_number: 'SBTC-KA-HBL-2024-19',
      district: 'Hubballi-Dharwad',
      city_locality: 'Vidyanagar',
      address: 'P.B. Road, Vidyanagar, Hubballi 580021',
      lat: 15.3607,
      lng: 75.1286,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'kims_blood_centre_cert.pdf',
      phone: '0836-2372221',
    },
    {
      id: 'inst_ngo1',
      owner_user_id: 'u_ngo1',
      type: 'NGO' as const,
      name: 'Malnad Jeeva Raksha Trust',
      name_kn: 'ಮಲೆನಾಡು ಜೀವ ರಕ್ಷಾ ಟ್ರಸ್ಟ್',
      license_reg_number: 'KA-NGO-SMG-8841',
      district: 'Shivamogga',
      city_locality: 'Vinoba Nagar',
      address: '100ft Road, Vinoba Nagar, Shivamogga 577204',
      lat: 13.9435,
      lng: 75.5621,
      verification_status: 'VERIFIED' as const,
      verification_doc_name: 'trust_deed_malnad_2022.pdf',
      phone: '9448122001',
    },
    {
      id: 'inst_ngo2',
      owner_user_id: 'u_ngo2',
      type: 'NGO' as const,
      name: 'Sankalp Seva Volunteer Network',
      name_kn: 'ಸಂಕಲ್ಪ ಸೇವಾ ಸ್ವಯಂಸೇವಕ ಜಾಲ',
      license_reg_number: 'KA-NGO-BLR-9210',
      district: 'Bengaluru Urban',
      city_locality: 'Indiranagar',
      address: '12th Main, HAL 2nd Stage, Bengaluru 560038',
      lat: 12.9718,
      lng: 77.6412,
      verification_status: 'PENDING' as const,
      verification_doc_name: 'sankalp_12a_registration.pdf',
      phone: '9880133002',
    },
  ];

  const blood_inventory = [
    {id: 'inv_1', blood_bank_id: 'inst_bb1', blood_group: 'O+' as const, component: 'PRBC' as const, available_units: 14, collection_date: daysAgoIso(6).slice(0, 10), expiry_date: daysAheadIso(29).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_2', blood_bank_id: 'inst_bb1', blood_group: 'O-' as const, component: 'PRBC' as const, available_units: 2, collection_date: daysAgoIso(10).slice(0, 10), expiry_date: daysAheadIso(25).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_3', blood_bank_id: 'inst_bb1', blood_group: 'A+' as const, component: 'PLATELETS' as const, available_units: 3, collection_date: daysAgoIso(2).slice(0, 10), expiry_date: daysAheadIso(3).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_4', blood_bank_id: 'inst_bb1', blood_group: 'B+' as const, component: 'FFP' as const, available_units: 18, collection_date: daysAgoIso(30).slice(0, 10), expiry_date: daysAheadIso(180).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_5', blood_bank_id: 'inst_bb1', blood_group: 'AB-' as const, component: 'WHOLE_BLOOD' as const, available_units: 1, collection_date: daysAgoIso(38).slice(0, 10), expiry_date: daysAgoIso(3).slice(0, 10), storage_status: 'EXPIRED' as const},
    {id: 'inv_6', blood_bank_id: 'inst_bb2', blood_group: 'O-' as const, component: 'WHOLE_BLOOD' as const, available_units: 2, collection_date: daysAgoIso(8).slice(0, 10), expiry_date: daysAheadIso(27).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_7', blood_bank_id: 'inst_bb2', blood_group: 'A+' as const, component: 'PRBC' as const, available_units: 9, collection_date: daysAgoIso(5).slice(0, 10), expiry_date: daysAheadIso(30).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_8', blood_bank_id: 'inst_bb2', blood_group: 'B+' as const, component: 'PLATELETS' as const, available_units: 2, collection_date: daysAgoIso(3).slice(0, 10), expiry_date: daysAheadIso(2).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_9', blood_bank_id: 'inst_bb2', blood_group: 'O+' as const, component: 'WHOLE_BLOOD' as const, available_units: 4, collection_date: daysAgoIso(12).slice(0, 10), expiry_date: daysAheadIso(23).slice(0, 10), storage_status: 'QUARANTINED' as const},
    {id: 'inv_10', blood_bank_id: 'inst_bb3', blood_group: 'AB+' as const, component: 'PRBC' as const, available_units: 8, collection_date: daysAgoIso(7).slice(0, 10), expiry_date: daysAheadIso(28).slice(0, 10), storage_status: 'AVAILABLE' as const},
    {id: 'inv_11', blood_bank_id: 'inst_bb3', blood_group: 'B-' as const, component: 'WHOLE_BLOOD' as const, available_units: 2, collection_date: daysAgoIso(14).slice(0, 10), expiry_date: daysAheadIso(21).slice(0, 10), storage_status: 'AVAILABLE' as const},
  ];

  const blood_requests = [
    {
      id: 'req_1',
      hospital_id: 'inst_h1',
      patient_ref_code: 'SMG-ER-8842',
      blood_group: 'O-' as const,
      component: 'PRBC' as const,
      units_required: 3,
      units_confirmed: 1,
      urgency_level: 'CRITICAL' as const,
      status: 'PARTIAL' as const,
      required_by: hoursAheadIso(4),
      created_at: daysAgoIso(0.1),
      notes: 'Trauma surgical ward · Cross-match desk gate 2',
    },
    {
      id: 'req_2',
      hospital_id: 'inst_h1',
      patient_ref_code: 'SMG-OB-4419',
      blood_group: 'O+' as const,
      component: 'WHOLE_BLOOD' as const,
      units_required: 2,
      units_confirmed: 0,
      urgency_level: 'URGENT' as const,
      status: 'OPEN' as const,
      required_by: hoursAheadIso(12),
      created_at: daysAgoIso(0.3),
      notes: 'Maternity ICU standby',
    },
    {
      id: 'req_3',
      hospital_id: 'inst_h2',
      patient_ref_code: 'BLR-ONC-3107',
      blood_group: 'A+' as const,
      component: 'PLATELETS' as const,
      units_required: 4,
      units_confirmed: 4,
      urgency_level: 'ROUTINE' as const,
      status: 'FULFILLED' as const,
      required_by: hoursAheadIso(36),
      created_at: daysAgoIso(2),
      notes: 'Scheduled hematology support',
    },
  ];

  const donor_invitations = [
    {
      id: 'invit_1',
      request_id: 'req_1',
      donor_id: 'u_d1',
      match_score: 96,
      match_explanation_en: 'Exact O- match · 0.6 km from McGann Hospital · Available · 120 days since last donation',
      match_explanation_kn: 'ನಿಖರ O- ಹೊಂದಾಣಿಕೆ · ಮೆಕ್‌ಗ್ಯಾನ್ ಆಸ್ಪತ್ರೆಯಿಂದ 0.6 ಕಿ.ಮೀ · ಲಭ್ಯ · ಕೊನೆಯ ದಾನಕ್ಕೆ 120 ದಿನಗಳು',
      approx_distance_km: 0.6,
      response_status: 'PENDING' as const,
      responded_at: null,
      created_at: daysAgoIso(0.08),
    },
    {
      id: 'invit_2',
      request_id: 'req_1',
      donor_id: 'u_d20',
      match_score: 79,
      match_explanation_en: 'Exact O- match · Cross-district backup · Available · 118 days since last donation',
      match_explanation_kn: 'ನಿಖರ O- ಹೊಂದಾಣಿಕೆ · ಅಂತರ-ಜಿಲ್ಲಾ ಬ್ಯಾಕಪ್ · ಲಭ್ಯ · ಕೊನೆಯ ದಾನಕ್ಕೆ 118 ದಿನಗಳು',
      approx_distance_km: 238.4,
      response_status: 'ACCEPTED' as const,
      responded_at: daysAgoIso(0.04),
      created_at: daysAgoIso(0.08),
    },
    {
      id: 'invit_3',
      request_id: 'req_2',
      donor_id: 'u_d2',
      match_score: 94,
      match_explanation_en: 'Exact O+ match · 2.0 km away · Available · 145 days since last donation',
      match_explanation_kn: 'ನಿಖರ O+ ಹೊಂದಾಣಿಕೆ · 2.0 ಕಿ.ಮೀ ದೂರ · ಲಭ್ಯ · ಕೊನೆಯ ದಾನಕ್ಕೆ 145 ದಿನಗಳು',
      approx_distance_km: 2.0,
      response_status: 'PENDING' as const,
      responded_at: null,
      created_at: daysAgoIso(0.25),
    },
  ];

  const audit_logs = [
    {
      id: 'aud_1',
      actor_user_id: 'u_h1',
      actor_name: 'McGann District Hospital',
      actor_role: 'HOSPITAL' as const,
      action: 'CREATE_EMERGENCY',
      target_table: 'blood_requests',
      target_record_id: 'req_1',
      details: 'CRITICAL O- PRBC (3 units) created',
      created_at: daysAgoIso(0.1),
    },
    {
      id: 'aud_2',
      actor_user_id: 'u_admin1',
      actor_name: 'Dr. Kavitha Rao (State Nodal Admin)',
      actor_role: 'ADMIN' as const,
      action: 'VERIFY_INSTITUTION',
      target_table: 'institutions',
      target_record_id: 'inst_ngo1',
      details: 'Verified Malnad Jeeva Raksha Trust license KA-NGO-SMG-8841',
      created_at: daysAgoIso(12),
    },
    {
      id: 'aud_3',
      actor_user_id: 'u_d1',
      actor_name: 'Ananya Rao',
      actor_role: 'DONOR' as const,
      action: 'GRANT_HEALTH_CONSENT',
      target_table: 'donor_health_profiles',
      target_record_id: 'u_d1',
      details: 'DPDP explicit health consent recorded',
      created_at: daysAgoIso(30),
    },
  ];

  const notifications = [
    {
      id: 'notif_1',
      recipient_user_id: 'u_d1',
      event_type: 'EMERGENCY_REQUEST' as const,
      title_en: 'CRITICAL O- PRBC Request near Vidyanagar',
      title_kn: 'ವಿದ್ಯಾನಗರದ ಬಳಿ ಅತ್ಯಂತ ತುರ್ತು O- PRBC ವಿನಂತಿ',
      body_en: 'McGann Teaching District Hospital needs O- PRBC (0.6 km away). Tap to respond.',
      body_kn: 'ಮೆಕ್‌ಗ್ಯಾನ್ ಜಿಲ್ಲಾ ಆಸ್ಪತ್ರೆಗೆ O- PRBC ಅಗತ್ಯವಿದೆ (0.6 ಕಿ.ಮೀ ದೂರ). ಪ್ರತಿಕ್ರಿಯಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ.',
      payload: {request_id: 'req_1', urgency: 'CRITICAL' as const, blood_group: 'O-' as const},
      is_read: false,
      created_at: daysAgoIso(0.08),
    },
    {
      id: 'notif_2',
      recipient_user_id: 'u_h1',
      event_type: 'DONOR_ACCEPTED' as const,
      title_en: 'Compatible O- Donor Accepted Request',
      title_kn: 'ಹೊಂದಾಣಿಕೆಯ O- ದಾನಿ ವಿನಂತಿಯನ್ನು ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ',
      body_en: 'Donor Mahesh Kattimani confirmed 1 unit for your O- PRBC request.',
      body_kn: 'ರಕ್ತದಾನಿ ಮಹೇಶ್ ಕಟ್ಟಿಮನಿ ನಿಮ್ಮ O- PRBC ವಿನಂತಿಗೆ 1 ಯೂನಿಟ್ ದೃಢಪಡಿಸಿದ್ದಾರೆ.',
      payload: {request_id: 'req_1', urgency: 'CRITICAL' as const, blood_group: 'O-' as const},
      is_read: false,
      created_at: daysAgoIso(0.04),
    },
    {
      id: 'notif_3',
      recipient_user_id: 'u_bb1',
      event_type: 'STOCK_ALERT' as const,
      title_en: 'Low Stock Alert: O- PRBC (2 units)',
      title_kn: 'ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆ: O- PRBC (2 ಯೂನಿಟ್)',
      body_en: 'O- PRBC inventory at KSCBT Central Blood Bank has dropped below threshold.',
      body_kn: 'ಕೆಎಸ್‌ಸಿಬಿಟಿ ಕೇಂದ್ರ ರಕ್ತನಿಧಿಯಲ್ಲಿ O- PRBC ದಾಸ್ತಾನು ಮಿತಿಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.',
      payload: {blood_group: 'O-' as const, blood_bank_id: 'inst_bb1'},
      is_read: false,
      created_at: daysAgoIso(0.5),
    },
    {
      id: 'notif_4',
      recipient_user_id: 'u_d1',
      event_type: 'CAMPAIGN' as const,
      title_en: 'Community Blood Drive at Kuvempu Rangamandira',
      title_kn: 'ಕುವೆಂಪು ರಂಗಮಂದಿರದಲ್ಲಿ ಸಮುದಾಯ ರಕ್ತದಾನ ಶಿಬಿರ',
      body_en: 'Malnad Jeeva Raksha Trust is hosting a voluntary donation camp this Sunday.',
      body_kn: 'ಮಲೆನಾಡು ಜೀವ ರಕ್ಷಾ ಟ್ರಸ್ಟ್ ಈ ಭಾನುವಾರ ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನ ಶಿಬಿರವನ್ನು ಆಯೋಜಿಸಿದೆ.',
      payload: {campaign_id: 'camp_1'},
      is_read: true,
      created_at: daysAgoIso(1),
    },
  ];

  const ngo_campaigns = [
    {
      id: 'camp_1',
      organizer_institution_id: 'inst_ngo1',
      partner_hospital_id: 'inst_h1',
      title_en: 'Malnad Monsoon Voluntary Blood Camp',
      title_kn: 'ಮಲೆನಾಡು ಮುಂಗಾರು ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನ ಶಿಬಿರ',
      description_en: 'Open voluntary blood donation camp with refreshment zone, haemoglobin screening, and Rotary Malnad Blood Centre medical team.',
      description_kn: 'ಹಿಮೋಗ್ಲೋಬಿನ್ ತಪಾಸಣೆ, ಉಪಹಾರ ವ್ಯವಸ್ಥೆ ಮತ್ತು ರೋಟರಿ ಮಲೆನಾಡು ರಕ್ತ ಕೇಂದ್ರದ ವೈದ್ಯಕೀಯ ತಂಡದೊಂದಿಗೆ ತೆರೆದ ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನ ಶಿಬಿರ.',
      venue: 'Kuvempu Rangamandira, Shivamogga',
      district: 'Shivamogga',
      lat: 13.9308,
      lng: 75.5688,
      start_time: daysAheadIso(4).slice(0, 10) + 'T09:00',
      end_time: daysAheadIso(4).slice(0, 10) + 'T16:00',
      moderation_status: 'APPROVED' as const,
      registered_volunteers: ['u_d1', 'u_d2', 'u_d12'],
      image_url: '/src/assets/images/camp_donation_drive_1797178659499.jpg',
    },
    {
      id: 'camp_2',
      organizer_institution_id: 'inst_ngo2',
      partner_hospital_id: 'inst_h2',
      title_en: 'Bengaluru Tech Park Community Drive',
      title_kn: 'ಬೆಂಗಳೂರು ಟೆಕ್ ಪಾರ್ಕ್ ಸಮುದಾಯ ರಕ್ತದಾನ ಅಭಿಯಾನ',
      description_en: 'Weekend blood donation & youth volunteer orientation in partnership with Victoria Hospital.',
      description_kn: 'ವಿಕ್ಟೋರಿಯಾ ಆಸ್ಪತ್ರೆಯ ಸಹಯೋಗದೊಂದಿಗೆ ವಾರಾಂತ್ಯದ ರಕ್ತದಾನ ಮತ್ತು ಯುವ ಸ್ವಯಂಸೇವಕ ತರಬೇತಿ.',
      venue: 'Indiranagar Civic Auditorium, Bengaluru',
      district: 'Bengaluru Urban',
      lat: 12.9718,
      lng: 77.6412,
      start_time: daysAheadIso(8).slice(0, 10) + 'T09:30',
      end_time: daysAheadIso(8).slice(0, 10) + 'T17:00',
      moderation_status: 'PENDING_APPROVAL' as const,
      registered_volunteers: ['u_d3', 'u_d4'],
      image_url: '/src/assets/images/hero_karnataka_community_1797178659361.jpg',
    },
  ];

  const secure_messages = [
    {
      id: 'msg_1',
      request_id: 'req_1',
      sender_user_id: 'u_h1',
      sender_role: 'HOSPITAL' as const,
      sender_name: 'McGann Hospital Blood Desk',
      recipient_user_id: 'u_d20',
      content: 'Thank you for accepting. Please report to Gate 2 Blood Bank Counter with valid photo ID.',
      created_at: daysAgoIso(0.03),
    },
    {
      id: 'msg_2',
      request_id: 'req_1',
      sender_user_id: 'u_d20',
      sender_role: 'DONOR' as const,
      sender_name: 'Mahesh Kattimani',
      recipient_user_id: 'u_h1',
      content: 'On my way, coordinating arrival for screening.',
      created_at: daysAgoIso(0.02),
    },
  ];

  const donation_history = [
    {
      id: 'dh_1',
      donor_id: 'u_d1',
      institution_name: 'Rotary Malnad Blood Centre',
      district: 'Shivamogga',
      component: 'WHOLE_BLOOD' as const,
      units: 1,
      donated_at: daysAgoIso(120).slice(0, 10),
      lives_impacted: 3,
    },
    {
      id: 'dh_2',
      donor_id: 'u_d1',
      institution_name: 'McGann Teaching District Hospital',
      district: 'Shivamogga',
      component: 'PRBC' as const,
      units: 1,
      donated_at: daysAgoIso(235).slice(0, 10),
      lives_impacted: 3,
    },
    {
      id: 'dh_3',
      donor_id: 'u_d1',
      institution_name: 'KSCBT Central Blood Bank',
      district: 'Bengaluru Urban',
      component: 'WHOLE_BLOOD' as const,
      units: 1,
      donated_at: daysAgoIso(360).slice(0, 10),
      lives_impacted: 3,
    },
  ];

  const fcm_devices = [
    {
      user_id: 'u_d1',
      device_label: 'Pixel / Android Chrome PWA',
      token: 'fcm_demo_ka_smg_9a82f1b4c2e9',
      registered_at: daysAgoIso(14),
      enabled: true,
    },
  ];

  return {
    users: [...donorUsers, ...staffUsers],
    donor_profiles,
    donor_health_profiles,
    institutions,
    blood_inventory,
    blood_requests,
    donor_invitations,
    audit_logs,
    notifications,
    ngo_campaigns,
    secure_messages,
    donation_history,
    fcm_devices,
  };
}

export function getSyntheticForecasts(): BloodGroupForecast[] {
  const configs: Array<{group: BloodGroup; base: number; spike: number; deficit: number}> = [
    {group: 'O+', base: 24, spike: 31, deficit: 4},
    {group: 'O-', base: 7, spike: 13, deficit: 6},
    {group: 'A+', base: 18, spike: 22, deficit: 2},
    {group: 'A-', base: 5, spike: 8, deficit: 3},
    {group: 'B+', base: 20, spike: 24, deficit: 0},
    {group: 'B-', base: 4, spike: 7, deficit: 2},
    {group: 'AB+', base: 8, spike: 10, deficit: 0},
    {group: 'AB-', base: 3, spike: 5, deficit: 1},
  ];

  return configs.map((cfg, idx) => {
    const horizon_7d = Array.from({length: 7}, (_, d) => {
      const wave = Math.sin((d + idx) * 0.7) * 2;
      const baseline = Math.max(2, Math.round(cfg.base + wave * 0.6));
      const forecast = Math.max(2, Math.round(cfg.base + (cfg.spike - cfg.base) * ((d + 1) / 7) + wave));
      const spread = Math.max(2, Math.round(forecast * 0.18));
      return {
        day: `D+${d + 1}`,
        baseline,
        forecast,
        ci_low: Math.max(1, forecast - spread),
        ci_high: forecast + spread,
      };
    });

    const horizon_30d = Array.from({length: 10}, (_, step) => {
      const dayNum = (step + 1) * 3;
      const wave = Math.cos((step + idx) * 0.65) * 2.5;
      const baseline = Math.max(2, Math.round(cfg.base + wave * 0.5));
      const forecast = Math.max(2, Math.round(cfg.base + (cfg.spike - cfg.base) * ((step + 1) / 10) + wave));
      const spread = Math.max(2, Math.round(forecast * 0.22));
      return {
        day: `D+${dayNum}`,
        baseline,
        forecast,
        ci_low: Math.max(1, forecast - spread),
        ci_high: forecast + spread,
      };
    });

    return {
      blood_group: cfg.group,
      horizon_7d,
      horizon_30d,
      shortage_warning: cfg.deficit > 0,
      projected_deficit_units: cfg.deficit,
    };
  });
}
