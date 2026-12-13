import React, {useCallback, useEffect, useState} from 'react';
import {ExternalLink, LocateFixed, MapPin, Navigation, Search} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {getNavigationUrl, KarnatakaMap} from '../components/map/KarnatakaMap';
import {Button, Card, EmptyState, VerifiedIndicator} from '../components/ui/Primitives';
import {KARNATAKA_DISTRICTS} from '../mock-data/karnataka';
import {geocodeKarnatakaPlace, searchLocatorCentres, type LocatorMarker} from '../services/locatorService';

export const LocatorPage: React.FC = () => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';

  const [originLat, setOriginLat] = useState(13.9299); // Shivamogga default
  const [originLng, setOriginLng] = useState(75.5681);
  const [originLabel, setOriginLabel] = useState('Shivamogga');
  const [radiusKm, setRadiusKm] = useState(35);
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'ALL' | 'HOSPITAL' | 'BLOOD_BANK' | 'CAMP'>('ALL');
  const [markers, setMarkers] = useState<LocatorMarker[]>([]);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const loadCentres = useCallback(async () => {
    const res = await searchLocatorCentres({
      originLat,
      originLng,
      radiusKm,
      query,
      kindFilter,
    });
    setMarkers(res);
  }, [originLat, originLng, radiusKm, query, kindFilter]);

  useEffect(() => {
    loadCentres();
  }, [loadCentres]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable — using manual Karnataka district.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOriginLat(pos.coords.latitude);
        setOriginLng(pos.coords.longitude);
        setOriginLabel('Current GPS');
        setGpsStatus(null);
      },
      () => {
        setGpsStatus('GPS permission denied — using manual district fallback.');
      }
    );
  };

  const handlePlaceSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const hit = await geocodeKarnatakaPlace(query);
    if (hit) {
      setOriginLat(hit.lat);
      setOriginLng(hit.lng);
      setOriginLabel(hit.label);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t('locator.title')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {originLabel} ({originLat.toFixed(3)}, {originLng.toFixed(3)})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={handleUseGps}>
            <LocateFixed className="w-4 h-4 text-[#C62828]" />
            <span>{t('locator.useMyLocation')}</span>
          </Button>
          <select
            aria-label={t('locator.manualDistrict')}
            value={originLabel}
            onChange={(e) => {
              const dist = KARNATAKA_DISTRICTS.find((d) => d.name === e.target.value);
              if (dist) {
                setOriginLat(dist.lat);
                setOriginLng(dist.lng);
                setOriginLabel(dist.name);
              }
            }}
            className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800"
          >
            {KARNATAKA_DISTRICTS.map((d) => (
              <option key={d.name} value={d.name}>
                {isKn ? d.name_kn : d.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {gpsStatus && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          {gpsStatus}
        </div>
      )}

      {/* Search + Radius + Kind Filter */}
      <Card className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <form onSubmit={handlePlaceSearch} className="md:col-span-6 flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('locator.searchPlaceholder')}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 pl-10 pr-3 text-sm"
              />
            </div>
            <Button type="submit" variant="secondary">
              {t('app.search')}
            </Button>
          </form>

          <div className="md:col-span-3 space-y-1">
            <div className="flex justify-between text-xs font-medium text-slate-700">
              <span>{t('locator.radiusLabel', {km: radiusKm})}</span>
            </div>
            <input
              type="range"
              min={2}
              max={50}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full accent-[#C62828]"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto">
            {(['ALL', 'HOSPITAL', 'BLOOD_BANK', 'CAMP'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKindFilter(k)}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  kindFilter === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {k === 'ALL'
                  ? t('app.all')
                  : k === 'HOSPITAL'
                    ? t('locator.typeHospital')
                    : k === 'BLOOD_BANK'
                      ? t('locator.typeBloodBank')
                      : t('locator.typeCamp')}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <KarnatakaMap
        originLat={originLat}
        originLng={originLng}
        radiusKm={radiusKm}
        markers={markers}
      />

      {markers.length === 0 ? (
        <EmptyState
          icon={<MapPin className="w-5 h-5" />}
          title="No centres within this radius"
          description="Increase the search radius or switch Karnataka district."
          action={
            <Button size="sm" variant="outline" onClick={() => setRadiusKm(50)}>
              Expand to 50 km
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {markers.map((m) => {
            const displayName = isKn ? m.name_kn : m.name;
            return (
              <Card key={m.id} className="flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#C62828]">
                      {m.kind === 'HOSPITAL'
                        ? t('locator.typeHospital')
                        : m.kind === 'BLOOD_BANK'
                          ? t('locator.typeBloodBank')
                          : t('locator.typeCamp')}
                    </span>
                    <VerifiedIndicator verified={m.verified} label={t('app.verified')} />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{displayName}</h3>
                  <p className="text-xs text-slate-600">{m.address}</p>
                  {m.schedule && (
                    <p className="text-xs font-mono-tabular text-emerald-700">{m.schedule}</p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  <div className="text-xs text-slate-700 font-medium tabular-nums">
                    {t('app.kmAway', {km: m.distanceKm})} · {t('locator.approxDrive', {mins: m.travelMins})}
                  </div>
                  <a
                    href={getNavigationUrl(m.lat, m.lng, displayName)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#C62828] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B71C1C]"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>{t('locator.navigateBtn')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
