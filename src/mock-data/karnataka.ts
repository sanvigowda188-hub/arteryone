export interface DistrictCoords {
  name: string;
  name_kn: string;
  lat: number;
  lng: number;
  localities: string[];
}

export const KARNATAKA_DISTRICTS: DistrictCoords[] = [
  {
    name: 'Bengaluru Urban',
    name_kn: 'ಬೆಂಗಳೂರು ನಗರ',
    lat: 12.9716,
    lng: 77.5946,
    localities: ['Jayanagar', 'Indiranagar', 'Koramangala', 'Malleshwaram', 'Victoria Road', 'Whitefield'],
  },
  {
    name: 'Shivamogga',
    name_kn: 'ಶಿವಮೊಗ್ಗ',
    lat: 13.9299,
    lng: 75.5681,
    localities: ['Gopala', 'Vidyanagar', 'Sagar Road', 'Vinoba Nagar', 'Bhadravati'],
  },
  {
    name: 'Mysuru',
    name_kn: 'ಮೈಸೂರು',
    lat: 12.2958,
    lng: 76.6394,
    localities: ['Vijayanagar', 'Saraswathipuram', 'Gokulam', 'K.R. Circle', 'Nazarbad'],
  },
  {
    name: 'Davanagere',
    name_kn: 'ದಾವಣಗೆರೆ',
    lat: 14.4644,
    lng: 75.9218,
    localities: ['PJ Extension', 'Vidyanagar', 'MCC B Block', 'Nittuvalli'],
  },
  {
    name: 'Hubballi-Dharwad',
    name_kn: 'ಹುಬ್ಬಳ್ಳಿ-ಧಾರವಾಡ',
    lat: 15.3647,
    lng: 75.124,
    localities: ['Vidyanagar Hubballi', 'Keshwapur', 'Deshpande Nagar', 'Saptapur'],
  },
  {
    name: 'Mangaluru',
    name_kn: 'ಮಂಗಳೂರು',
    lat: 12.9141,
    lng: 74.856,
    localities: ['Hampankatta', 'Kadri', 'Bejai', 'Falnir'],
  },
  {
    name: 'Belagavi',
    name_kn: 'ಬೆಳಗಾವಿ',
    lat: 15.8497,
    lng: 74.4977,
    localities: ['Tilakwadi', 'Camp', 'Nehru Nagar', 'Shahapur'],
  },
  {
    name: 'Tumakuru',
    name_kn: 'ತುಮಕೂರು',
    lat: 13.3379,
    lng: 77.1173,
    localities: ['S.S. Puram', 'B.H. Road', 'Kyathasandra'],
  },
];

export function getDistrictCoords(districtName: string): {lat: number; lng: number} {
  const found = KARNATAKA_DISTRICTS.find(
    (d) =>
      d.name.toLowerCase() === districtName.toLowerCase() ||
      d.name.toLowerCase().includes(districtName.toLowerCase()) ||
      districtName.toLowerCase().includes(d.name.toLowerCase())
  );
  return found ? {lat: found.lat, lng: found.lng} : {lat: 12.9716, lng: 77.5946};
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}
