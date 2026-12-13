import React, {useEffect} from 'react';
import L from 'leaflet';
import {Circle, MapContainer, Marker, Popup, TileLayer, useMap} from 'react-leaflet';
import {ExternalLink, Navigation, Phone} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {LocatorMarker} from '../../services/locatorService';

function createPinIcon(color: string, symbol: string): L.DivIcon {
  return L.divIcon({
    className: 'arteryone-map-pin',
    html: `<div style="width:32px;height:32px;border-radius:9999px;background:${color};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;color:#ffffff;font-weight:700;font-size:13px;font-family:system-ui,sans-serif;">${symbol}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

const HOSPITAL_ICON = createPinIcon('#C62828', 'H');
const BLOOD_BANK_ICON = createPinIcon('#0F172A', 'B');
const CAMP_ICON = createPinIcon('#15803D', 'C');
const ORIGIN_ICON = createPinIcon('#2563EB', '●');

const RecenterMap: React.FC<{lat: number; lng: number}> = ({lat, lng}) => {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], map.getZoom(), {animate: true});
  }, [lat, lng, map]);
  return null;
};

export function getNavigationUrl(lat: number, lng: number, label: string): string {
  const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
  if (isAndroid) {
    return `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label)})`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export const KarnatakaMap: React.FC<{
  originLat: number;
  originLng: number;
  radiusKm: number;
  markers: LocatorMarker[];
  heightClass?: string;
}> = ({originLat, originLng, radiusKm, markers, heightClass = 'h-[400px]'}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';

  return (
    <div className={`w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 ${heightClass}`}>
      <MapContainer
        center={[originLat, originLng]}
        zoom={10}
        scrollWheelZoom={true}
        className="h-full w-full"
      >
        <RecenterMap lat={originLat} lng={originLng} />
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <Circle
          center={[originLat, originLng]}
          radius={radiusKm * 1000}
          pathOptions={{color: '#C62828', fillColor: '#C62828', fillOpacity: 0.06, weight: 1.5}}
        />

        <Marker position={[originLat, originLng]} icon={ORIGIN_ICON}>
          <Popup>
            <div className="text-xs font-semibold text-slate-900">Your Search Origin</div>
          </Popup>
        </Marker>

        {markers.map((m) => {
          const icon =
            m.kind === 'HOSPITAL' ? HOSPITAL_ICON : m.kind === 'BLOOD_BANK' ? BLOOD_BANK_ICON : CAMP_ICON;
          const displayName = isKn ? m.name_kn : m.name;
          return (
            <Marker key={m.id} position={[m.lat, m.lng]} icon={icon}>
              <Popup>
                <div className="min-w-[200px] space-y-1.5 py-0.5">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#C62828]">
                    {m.kind === 'HOSPITAL'
                      ? t('locator.typeHospital')
                      : m.kind === 'BLOOD_BANK'
                        ? t('locator.typeBloodBank')
                        : t('locator.typeCamp')}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{displayName}</div>
                  <div className="text-xs text-slate-600">{m.address}</div>
                  <div className="text-xs font-medium text-slate-700">
                    {t('app.kmAway', {km: m.distanceKm})} · {t('locator.approxDrive', {mins: m.travelMins})}
                  </div>
                  {m.phone && (
                    <div className="flex items-center gap-1 text-xs text-slate-600">
                      <Phone className="w-3 h-3" />
                      <span>{m.phone}</span>
                    </div>
                  )}
                  <a
                    href={getNavigationUrl(m.lat, m.lng, displayName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#C62828] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#B71C1C]"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{t('locator.navigateBtn')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
