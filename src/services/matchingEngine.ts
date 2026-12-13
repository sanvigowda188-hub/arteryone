import {getDistrictCoords, haversineKm} from '../mock-data/karnataka';
import type {
  BloodComponent,
  BloodGroup,
  DonorHealthProfile,
  DonorProfile,
  Institution,
  User,
} from '../types';

// RBC / Whole Blood donor -> compatible recipients
const RBC_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

export function isBloodCompatible(
  donorGroup: BloodGroup,
  requestedGroup: BloodGroup,
  component: BloodComponent
): boolean {
  if (component === 'FFP') {
    // Plasma compatibility is inverse (AB is universal plasma donor)
    if (donorGroup.startsWith('AB')) return true;
    if (donorGroup.startsWith('A') && (requestedGroup.startsWith('A') || requestedGroup.startsWith('O'))) return true;
    if (donorGroup.startsWith('B') && (requestedGroup.startsWith('B') || requestedGroup.startsWith('O'))) return true;
    return donorGroup.startsWith('O') && requestedGroup.startsWith('O');
  }
  return RBC_COMPATIBILITY[donorGroup]?.includes(requestedGroup) ?? false;
}

export function calculateAge(dobIso: string): number {
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

export function daysSinceDate(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.floor((Date.now() - dt.getTime()) / (24 * 60 * 60 * 1000));
}

export function getNextEligibleDate(lastDonationDate: string | null): {
  eligibleNow: boolean;
  daysRemaining: number;
  nextDateIso: string | null;
} {
  if (!lastDonationDate) {
    return {eligibleNow: true, daysRemaining: 0, nextDateIso: null};
  }
  const days = daysSinceDate(lastDonationDate);
  if (days === null || days >= 90) {
    return {eligibleNow: true, daysRemaining: 0, nextDateIso: null};
  }
  const remaining = Math.max(1, 90 - days);
  const nextDate = new Date(new Date(lastDonationDate).getTime() + 90 * 24 * 60 * 60 * 1000);
  return {
    eligibleNow: false,
    daysRemaining: remaining,
    nextDateIso: nextDate.toISOString().slice(0, 10),
  };
}

export interface RankedDonorMatch {
  donor: DonorProfile;
  user: User;
  score: number;
  approxDistanceKm: number;
  explanationEn: string;
  explanationKn: string;
  compatible: boolean;
  intervalEligible: boolean;
  ageEligible: boolean;
}

export function computeRankedDonors(params: {
  hospital: Institution;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  donors: DonorProfile[];
  users: User[];
  healthProfiles: DonorHealthProfile[];
  maxRadiusKm?: number;
}): RankedDonorMatch[] {
  const {hospital, bloodGroup, component, donors, users, healthProfiles} = params;

  const matches: RankedDonorMatch[] = [];

  for (const donor of donors) {
    const user = users.find((u) => u.id === donor.user_id && u.is_active);
    if (!user) continue;

    const compatible = isBloodCompatible(donor.blood_group, bloodGroup, component);
    if (!compatible) continue;

    const age = calculateAge(donor.date_of_birth);
    const ageEligible = age >= 18 && age <= 65;
    if (!ageEligible) continue;

    const health = healthProfiles.find((h) => h.user_id === donor.user_id);
    if (health && !health.health_consent_given) continue;

    const daysSince = daysSinceDate(donor.last_donation_date);
    const intervalEligible = daysSince === null || daysSince >= 90;

    const coords =
      donor.gps_consent && donor.latitude !== null && donor.longitude !== null
        ? {lat: donor.latitude, lng: donor.longitude}
        : getDistrictCoords(donor.district);

    const distanceKm = haversineKm(coords.lat, coords.lng, hospital.lat, hospital.lng);

    let score = 0;
    const isExact = donor.blood_group === bloodGroup;
    score += isExact ? 45 : 32;

    if (distanceKm <= 5) score += 30;
    else if (distanceKm <= 15) score += 24;
    else if (distanceKm <= 40) score += 16;
    else if (distanceKm <= 120) score += 10;
    else score += 4;

    if (donor.is_available) score += 15;
    if (intervalEligible) score += 10;
    else score -= 35;

    score = Math.max(5, Math.min(99, score));

    const matchLabelEn = isExact ? `Exact ${donor.blood_group} match` : `Compatible ${donor.blood_group} for ${bloodGroup}`;
    const matchLabelKn = isExact ? `ನಿಖರ ${donor.blood_group} ಹೊಂದಾಣಿಕೆ` : `${bloodGroup} ಗೆ ಹೊಂದಾಣಿಕೆಯ ${donor.blood_group}`;

    const distLabelEn = `${distanceKm} km from ${hospital.name}`;
    const distLabelKn = `${hospital.name_kn} ಇಂದ ${distanceKm} ಕಿ.ಮೀ`;

    const availEn = donor.is_available ? 'Available' : 'Paused';
    const availKn = donor.is_available ? 'ಲಭ್ಯ' : 'ವಿರಾಮದಲ್ಲಿ';

    const intervalEn =
      daysSince === null
        ? 'First-time eligible'
        : intervalEligible
          ? `${daysSince} days since last donation`
          : `Cooldown (${90 - daysSince}d left)`;
    const intervalKn =
      daysSince === null
        ? 'ಮೊದಲ ದಾನಕ್ಕೆ ಅರ್ಹ'
        : intervalEligible
          ? `ಕೊನೆಯ ದಾನಕ್ಕೆ ${daysSince} ದಿನಗಳು`
          : `ವಿರಾಮ (${90 - daysSince} ದಿನ ಬಾಕಿ)`;

    matches.push({
      donor,
      user,
      score,
      approxDistanceKm: distanceKm,
      explanationEn: `${matchLabelEn} · ${distLabelEn} · ${availEn} · ${intervalEn}`,
      explanationKn: `${matchLabelKn} · ${distLabelKn} · ${availKn} · ${intervalKn}`,
      compatible,
      intervalEligible,
      ageEligible,
    });
  }

  return matches.sort((a, b) => {
    if (a.intervalEligible !== b.intervalEligible) return a.intervalEligible ? -1 : 1;
    if (a.donor.is_available !== b.donor.is_available) return a.donor.is_available ? -1 : 1;
    return b.score - a.score;
  });
}
