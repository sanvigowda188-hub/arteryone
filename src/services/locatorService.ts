import {haversineKm, KARNATAKA_DISTRICTS} from '../mock-data/karnataka';
import {loadDb, simulateLatency} from './storage';

export interface LocatorMarker {
  id: string;
  kind: 'HOSPITAL' | 'BLOOD_BANK' | 'CAMP';
  name: string;
  name_kn: string;
  district: string;
  address: string;
  lat: number;
  lng: number;
  verified: boolean;
  distanceKm: number;
  travelMins: number;
  phone?: string;
  schedule?: string;
}

/** Maps to: GET /locator/centres */
export async function searchLocatorCentres(params: {
  originLat: number;
  originLng: number;
  radiusKm: number;
  query: string;
  kindFilter: 'ALL' | 'HOSPITAL' | 'BLOOD_BANK' | 'CAMP';
}): Promise<LocatorMarker[]> {
  await simulateLatency(110);
  const db = loadDb();
  const q = params.query.trim().toLowerCase();

  const markers: LocatorMarker[] = [];

  for (const inst of db.institutions) {
    if (inst.type === 'NGO') continue;
    if (params.kindFilter !== 'ALL' && inst.type !== params.kindFilter) continue;

    const dist = haversineKm(params.originLat, params.originLng, inst.lat, inst.lng);
    if (dist > params.radiusKm) continue;

    if (
      q &&
      !inst.name.toLowerCase().includes(q) &&
      !inst.district.toLowerCase().includes(q) &&
      !inst.city_locality.toLowerCase().includes(q) &&
      !inst.address.toLowerCase().includes(q)
    ) {
      continue;
    }

    markers.push({
      id: inst.id,
      kind: inst.type,
      name: inst.name,
      name_kn: inst.name_kn,
      district: inst.district,
      address: inst.address,
      lat: inst.lat,
      lng: inst.lng,
      verified: inst.verification_status === 'VERIFIED',
      distanceKm: dist,
      travelMins: Math.max(4, Math.round((dist / 32) * 60)),
      phone: inst.phone,
    });
  }

  if (params.kindFilter === 'ALL' || params.kindFilter === 'CAMP') {
    for (const camp of db.ngo_campaigns) {
      if (camp.moderation_status !== 'APPROVED') continue;
      const dist = haversineKm(params.originLat, params.originLng, camp.lat, camp.lng);
      if (dist > params.radiusKm) continue;
      if (
        q &&
        !camp.title_en.toLowerCase().includes(q) &&
        !camp.venue.toLowerCase().includes(q) &&
        !camp.district.toLowerCase().includes(q)
      ) {
        continue;
      }
      markers.push({
        id: camp.id,
        kind: 'CAMP',
        name: camp.title_en,
        name_kn: camp.title_kn,
        district: camp.district,
        address: camp.venue,
        lat: camp.lat,
        lng: camp.lng,
        verified: true,
        distanceKm: dist,
        travelMins: Math.max(4, Math.round((dist / 32) * 60)),
        schedule: `${camp.start_time.replace('T', ' ')} → ${camp.end_time.slice(11)}`,
      });
    }
  }

  return markers.sort((a, b) => a.distanceKm - b.distanceKm);
}

/** Nominatim-style place lookup with offline Karnataka district fallback */
export async function geocodeKarnatakaPlace(query: string): Promise<{lat: number; lng: number; label: string} | null> {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  for (const dist of KARNATAKA_DISTRICTS) {
    if (dist.name.toLowerCase().includes(q) || dist.name_kn.includes(query.trim())) {
      return {lat: dist.lat, lng: dist.lng, label: dist.name};
    }
    const loc = dist.localities.find((l) => l.toLowerCase().includes(q));
    if (loc) {
      return {lat: dist.lat, lng: dist.lng, label: `${loc}, ${dist.name}`};
    }
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query + ', Karnataka, India')}`,
      {headers: {'Accept-Language': 'en'}}
    );
    if (res.ok) {
      const data = (await res.json()) as Array<{lat: string; lon: string; display_name: string}>;
      if (data[0]) {
        return {
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
          label: data[0].display_name.split(',').slice(0, 2).join(', '),
        };
      }
    }
  } catch {
    // Offline or blocked network falls back silently
  }
  return null;
}
