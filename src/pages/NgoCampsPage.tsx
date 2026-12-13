import React, {useCallback, useEffect, useState} from 'react';
import {CalendarHeart, CheckCircle2, FileUp, MapPin, Send, Users} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Button, Card, Input, Select, VerifiedIndicator} from '../components/ui/Primitives';
import {getDistrictCoords, KARNATAKA_DISTRICTS} from '../mock-data/karnataka';
import {eventBus} from '../services/eventBus';
import {
  createCampaign,
  listCampaigns,
  messageCampaignVolunteers,
  registerAsVolunteer,
  uploadVerificationDoc,
} from '../services/ngoService';
import type {Institution, NgoCampaign, User} from '../types';

export const NgoCampsPage: React.FC<{user: User | null; refreshTick: number}> = ({user, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';

  const [campaigns, setCampaigns] = useState<NgoCampaign[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [volunteersMap, setVolunteersMap] = useState<Record<string, User>>({});
  const [showCreate, setShowCreate] = useState(false);

  const [titleEn, setTitleEn] = useState('');
  const [titleKn, setTitleKn] = useState('');
  const [descEn, setDescEn] = useState('');
  const [descKn, setDescKn] = useState('');
  const [venue, setVenue] = useState('');
  const [district, setDistrict] = useState(KARNATAKA_DISTRICTS[1].name);
  const [startTime, setStartTime] = useState('2026-12-20T09:00');
  const [endTime, setEndTime] = useState('2026-12-20T16:00');

  const [broadcastCampId, setBroadcastCampId] = useState<string | null>(null);
  const [broadcastText, setBroadcastText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const approvedOnly = !user || user.role === 'DONOR';
    const res = await listCampaigns({approvedOnly});
    setCampaigns(res.campaigns);
    setInstitutions(res.institutions);
    setVolunteersMap(res.volunteersMap);
  }, [user]);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  const myNgo = user?.role === 'NGO' ? institutions.find((i) => i.id === user.institution_id) : undefined;

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleEn.trim() || !venue.trim() || !user?.institution_id) return;
    const coords = getDistrictCoords(district);
    await createCampaign({
      organizer_institution_id: user.institution_id,
      title_en: titleEn.trim(),
      title_kn: titleKn.trim() || titleEn.trim(),
      description_en: descEn.trim() || 'Community voluntary blood donation camp.',
      description_kn: descKn.trim() || 'ಸಮುದಾಯ ಸ್ವಯಂಪ್ರೇರಿತ ರಕ್ತದಾನ ಶಿಬಿರ.',
      venue: venue.trim(),
      district,
      lat: coords.lat,
      lng: coords.lng,
      start_time: startTime,
      end_time: endTime,
    });
    setShowCreate(false);
    setTitleEn('');
    setTitleKn('');
    setDescEn('');
    setDescKn('');
    setVenue('');
    setNotice(t('ngo.moderationNotice'));
    await load();
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !myNgo) return;
    await uploadVerificationDoc(myNgo.id, file.name);
    setNotice(`Uploaded ${file.name} for Admin verification.`);
    await load();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastCampId || !broadcastText.trim()) return;
    const count = await messageCampaignVolunteers(broadcastCampId, broadcastText.trim());
    setBroadcastText('');
    setBroadcastCampId(null);
    setNotice(`Sent update to ${count} registered volunteers.`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t('ngo.dashboardTitle')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('ngo.moderationNotice')}</p>
        </div>

        {user?.role === 'NGO' && (
          <Button onClick={() => setShowCreate(!showCreate)}>
            <CalendarHeart className="w-4 h-4" />
            <span>{t('ngo.createCampaign')}</span>
          </Button>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {myNgo && (
        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-base font-bold text-slate-900">
                {isKn ? myNgo.name_kn : myNgo.name}
              </span>
              <VerifiedIndicator
                verified={myNgo.verification_status === 'VERIFIED'}
                label={t(`app.${myNgo.verification_status.toLowerCase()}`)}
              />
            </div>
            <p className="text-xs text-slate-500">
              {myNgo.license_reg_number} · Doc: {myNgo.verification_doc_name || 'None'}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer">
            <FileUp className="w-4 h-4 text-[#C62828]" />
            <span>{t('ngo.uploadDoc')}</span>
            <input type="file" accept=".pdf,.png,.jpg" className="sr-only" onChange={handleDocUpload} />
          </label>
        </Card>
      )}

      {showCreate && (
        <Card className="p-6">
          <form onSubmit={handleCreateCampaign} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('ngo.campTitleEn')}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                required
              />
              <Input
                label={t('ngo.campTitleKn')}
                value={titleKn}
                onChange={(e) => setTitleKn(e.target.value)}
              />
              <Input
                label={t('ngo.campDescEn')}
                value={descEn}
                onChange={(e) => setDescEn(e.target.value)}
              />
              <Input
                label={t('ngo.campDescKn')}
                value={descKn}
                onChange={(e) => setDescKn(e.target.value)}
              />
              <Input
                label={t('ngo.venue')}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                required
              />
              <Select
                label={t('donorReg.district')}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
              >
                {KARNATAKA_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>
                    {isKn ? d.name_kn : d.name}
                  </option>
                ))}
              </Select>
              <Input
                label="Start Time"
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
              <Input
                label="End Time"
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                {t('app.cancel')}
              </Button>
              <Button type="submit">{t('app.submit')}</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {campaigns.map((camp) => {
          const org = institutions.find((i) => i.id === camp.organizer_institution_id);
          const isVolunteered = user ? camp.registered_volunteers.includes(user.id) : false;
          const isOrganizer = user?.role === 'NGO' && user.institution_id === camp.organizer_institution_id;

          return (
            <Card key={camp.id} className="overflow-hidden p-0 flex flex-col">
              {camp.image_url && (
                <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
                  <img
                    src={camp.image_url}
                    alt={isKn ? camp.title_kn : camp.title_en}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{org ? (isKn ? org.name_kn : org.name) : ''}</span>
                    <span
                      className={`font-semibold ${
                        camp.moderation_status === 'APPROVED'
                          ? 'text-emerald-700'
                          : camp.moderation_status === 'PENDING_APPROVAL'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {t(`enums.${camp.moderation_status}`)}
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {isKn ? camp.title_kn : camp.title_en}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {isKn ? camp.description_kn : camp.description_en}
                  </p>
                  <div className="text-xs text-slate-600 space-y-1 pt-1">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#C62828]" />
                      <span>
                        {camp.venue} · {camp.district}
                      </span>
                    </p>
                    <p className="font-mono-tabular text-slate-500">
                      {camp.start_time.replace('T', ' ')} → {camp.end_time.slice(11)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 tabular-nums">
                      <Users className="w-4 h-4 text-[#C62828]" />
                      <span>
                        {camp.registered_volunteers.length} {t('ngo.volunteersTitle')}
                      </span>
                    </span>

                    {user && user.role === 'DONOR' && (
                      <Button
                        size="sm"
                        variant={isVolunteered ? 'outline' : 'primary'}
                        disabled={isVolunteered}
                        onClick={async () => {
                          await registerAsVolunteer(camp.id, user.id);
                          await load();
                        }}
                      >
                        {isVolunteered && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                        <span>
                          {isVolunteered ? t('ngo.alreadyRegistered') : t('ngo.registerVolunteer')}
                        </span>
                      </Button>
                    )}

                    {(isOrganizer || user?.role === 'ADMIN') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setBroadcastCampId(camp.id)}
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{t('ngo.messageVolunteers')}</span>
                      </Button>
                    )}
                  </div>

                  {(isOrganizer || user?.role === 'ADMIN') && camp.registered_volunteers.length > 0 && (
                    <div className="text-xs text-slate-600 bg-slate-50 rounded-xl p-2.5">
                      <span className="font-semibold">{t('ngo.volunteersTitle')}: </span>
                      {camp.registered_volunteers
                        .map((id) => volunteersMap[id]?.display_name || id)
                        .join(', ')}
                    </div>
                  )}

                  {broadcastCampId === camp.id && (
                    <form onSubmit={handleBroadcast} className="flex gap-2">
                      <input
                        type="text"
                        value={broadcastText}
                        onChange={(e) => setBroadcastText(e.target.value)}
                        placeholder="Reporting time or venue gate instructions..."
                        className="flex-1 min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs"
                      />
                      <Button type="submit" size="sm">
                        {t('hospital.sendMessage')}
                      </Button>
                    </form>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
