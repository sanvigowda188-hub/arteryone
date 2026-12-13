import React, {useCallback, useEffect, useState} from 'react';
import {Eye, Lock, ShieldCheck, ShieldOff} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {LanguageToggle} from '../components/layout/AppShell';
import {Button, Card} from '../components/ui/Primitives';
import {decryptHealthField} from '../mock-data/seed';
import {logHealthProfileView} from '../services/adminService';
import {getDonorDashboardData, updateHealthConsent} from '../services/donorService';
import type {DonorHealthProfile, DonorProfile, Language, User} from '../types';

export const ProfileConsentPage: React.FC<{
  user: User;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
}> = ({user, lang, onLanguageChange}) => {
  const {t} = useTranslation();
  const [profile, setProfile] = useState<DonorProfile | null>(null);
  const [health, setHealth] = useState<DonorHealthProfile | null>(null);
  const [revealed, setRevealed] = useState(false);

  const load = useCallback(async () => {
    const res = await getDonorDashboardData(user.id);
    setProfile(res.profile);
    setHealth(res.healthProfile);
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevealHealth = async () => {
    if (!revealed && health) {
      await logHealthProfileView(user, user.id);
    }
    setRevealed(!revealed);
  };

  const handleToggleConsent = async () => {
    if (!health) return;
    const updated = await updateHealthConsent(user.id, !health.health_consent_given);
    setHealth(updated);
    if (!updated.health_consent_given) {
      setRevealed(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <h1 className="font-display text-2xl font-bold text-slate-900">{t('profile.title')}</h1>

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#C62828]">{t(`roles.${user.role}`)}</p>
            <h2 className="text-lg font-bold text-slate-900">{user.display_name}</h2>
            <p className="text-xs text-slate-500">
              {user.email} · {user.phone_number}
            </p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500">{t('profile.preferredLang')}</p>
            <LanguageToggle lang={lang} onChange={onLanguageChange} />
          </div>
        </div>

        {profile && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 text-xs">
            <div>
              <span className="text-slate-500">Blood Group</span>
              <p className="font-bold text-[#C62828] text-base">{profile.blood_group}</p>
            </div>
            <div>
              <span className="text-slate-500">{t('donorReg.district')}</span>
              <p className="font-semibold text-slate-900">{profile.district}</p>
            </div>
            <div>
              <span className="text-slate-500">{t('donorReg.cityLocality')}</span>
              <p className="font-semibold text-slate-900">{profile.city_locality}</p>
            </div>
            <div>
              <span className="text-slate-500">GPS Consent</span>
              <p className="font-semibold text-slate-900">{profile.gps_consent ? 'Enabled' : 'District Only'}</p>
            </div>
          </div>
        )}
      </Card>

      {health && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#C62828]" />
              <h2 className="text-base font-bold text-slate-900">
                DPDP Health Vault ({t('profile.encryptedBadge')})
              </h2>
            </div>

            <Button size="sm" variant="outline" onClick={handleRevealHealth} disabled={!health.health_consent_given}>
              <Eye className="w-3.5 h-3.5" />
              <span>{revealed ? 'Hide' : t('profile.revealHealth')}</span>
            </Button>
          </div>

          {!health.health_consent_given ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-medium text-amber-900 flex items-center gap-2">
              <ShieldOff className="w-4 h-4 shrink-0" />
              <span>{t('profile.consentWithdrawnMsg')}</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">Conditions</p>
                <p className="mt-1 font-mono-tabular text-slate-800 break-all">
                  {revealed ? decryptHealthField(health.conditions_encrypted) : health.conditions_encrypted}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">Medications</p>
                <p className="mt-1 font-mono-tabular text-slate-800 break-all">
                  {revealed ? decryptHealthField(health.medications_encrypted) : health.medications_encrypted}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">Allergies</p>
                <p className="mt-1 font-mono-tabular text-slate-800 break-all">
                  {revealed ? decryptHealthField(health.allergies_encrypted) : health.allergies_encrypted}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="font-semibold text-slate-500">{t('donorReg.emergencyContact')}</p>
                <p className="mt-1 font-mono-tabular text-slate-800">{health.emergency_contact}</p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <span className="text-xs text-slate-500 font-mono-tabular">
              Consent updated: {new Date(health.consent_updated_at).toLocaleString()}
            </span>
            <Button
              size="sm"
              variant={health.health_consent_given ? 'outline' : 'primary'}
              onClick={handleToggleConsent}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {health.health_consent_given
                  ? t('profile.withdrawConsent')
                  : t('profile.restoreConsent')}
              </span>
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
};
