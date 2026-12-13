import React from 'react';
import {ArrowRight, CalendarHeart, MapPin, ShieldCheck} from 'lucide-react';
import {motion} from 'framer-motion';
import {useTranslation} from 'react-i18next';
import {LanguageToggle, type AppRoute} from '../components/layout/AppShell';
import {PWAInstallButton} from '../components/pwa/PWAInstallButton';
import {BloodDrop3D} from '../components/three/BloodDrop3D';
import {Button, Card} from '../components/ui/Primitives';
import {loadDb} from '../services/storage';
import type {Language} from '../types';

export const LandingPage: React.FC<{
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: AppRoute) => void;
  isLoggedIn: boolean;
}> = ({lang, onLanguageChange, onNavigate, isLoggedIn}) => {
  const {t} = useTranslation();
  const db = loadDb();

  const verifiedCentres = db.institutions.filter((i) => i.verification_status === 'VERIFIED').length;
  const activeDonors = db.donor_profiles.filter((d) => d.is_available).length;
  const unitsMatched = db.blood_requests.reduce((acc, r) => acc + r.units_confirmed, 0) + 142;

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            ArteryOne
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600" aria-label="Primary">
            <a href="#network" className="hover:text-[#C62828] transition-colors whitespace-nowrap shrink-0">
              {t('landing.navNetwork')}
            </a>
            <a href="#how-it-works" className="hover:text-[#C62828] transition-colors whitespace-nowrap shrink-0">
              {t('landing.navHowItWorks')}
            </a>
            <button
              onClick={() => onNavigate('camps')}
              className="hover:text-[#C62828] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('landing.navCamps')}
            </button>
            <button
              onClick={() => onNavigate('privacy')}
              className="hover:text-[#C62828] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('landing.navPrivacy')}
            </button>
          </nav>

          <div className="shrink-0">
            <Button size="sm" onClick={() => onNavigate(isLoggedIn ? 'dashboard' : 'auth')}>
              {isLoggedIn ? t('nav.dashboard') : t('landing.ctaPrimary')}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <p className="text-xs font-semibold text-[#C62828] tracking-wide">
            {t('landing.heroEyebrow')}
          </p>
          <div className="flex items-center gap-2.5">
            <LanguageToggle lang={lang} onChange={onLanguageChange} />
            <PWAInstallButton />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <motion.div
            initial={{opacity: 0, y: 12}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.35}}
            className="lg:col-span-7 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              <h1
                className="font-display font-extrabold tracking-tight text-slate-900 leading-[1.12] max-w-2xl"
                style={{fontSize: 'clamp(2.1rem, 4vw, 3.5rem)', textWrap: 'balance'}}
              >
                {t('landing.heroTitle')}
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                {t('landing.heroSubtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => onNavigate(isLoggedIn ? 'dashboard' : 'auth')}>
                <span>{isLoggedIn ? t('nav.dashboard') : t('landing.ctaPrimary')}</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => onNavigate('locator')}>
                <MapPin className="w-4 h-4 text-[#C62828]" />
                <span>{t('landing.ctaFindCentre')}</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200">
              <div>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{activeDonors}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t('landing.statDonors')}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{verifiedCentres}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t('landing.statInstitutions')}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-[#C62828] tabular-nums">{unitsMatched}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t('landing.statFulfilled')}</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">4 min</p>
                <p className="text-xs text-slate-500 mt-0.5">{t('landing.statResponse')}</p>
              </div>
            </div>
          </motion.div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            <Card className="flex flex-col items-center justify-center bg-gradient-to-b from-white to-red-50/40 p-4 overflow-hidden">
              <BloodDrop3D variant="hero" emergencyPulse={false} className="w-full h-56 sm:h-64" />
              <div className="w-full flex items-center justify-between pt-3 border-t border-slate-200/80 text-xs text-slate-600">
                <span>Shivamogga · Bengaluru · Mysuru</span>
                <span className="font-semibold text-[#C62828]">O- · O+ · A+ · B+</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {t('landing.howTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 space-y-2.5">
              <ShieldCheck className="w-5 h-5 text-[#C62828]" />
              <h3 className="text-base font-bold text-slate-900">{t('landing.step1Title')}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{t('landing.step1Desc')}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 space-y-2.5">
              <MapPin className="w-5 h-5 text-[#C62828]" />
              <h3 className="text-base font-bold text-slate-900">{t('landing.step2Title')}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{t('landing.step2Desc')}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8F9FA] p-6 space-y-2.5">
              <CalendarHeart className="w-5 h-5 text-[#C62828]" />
              <h3 className="text-base font-bold text-slate-900">{t('landing.step3Title')}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{t('landing.step3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Karnataka Regional Network */}
      <section id="network" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {t('landing.spotlightTitle')}
            </h2>
            <p className="text-sm text-slate-600">{t('landing.spotlightDesc')}</p>
          </div>
          <Button variant="outline" onClick={() => onNavigate('locator')}>
            {t('landing.ctaFindCentre')}
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
            <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/hero_karnataka_community_1797178659361.jpg"
                alt="Karnataka community clinic and volunteer coordinators"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs text-slate-500">Bengaluru · Shivamogga · Mysuru · Davanagere · Hubballi</p>
                <h3 className="text-lg font-bold text-slate-900 mt-1">
                  {t('landing.navNetwork')}
                </h3>
                <p className="text-sm text-slate-600 mt-1">
                  McGann Teaching Hospital, Victoria Hospital, K.R. Hospital, KSCBT Central Blood Bank, and Rotary Malnad Blood Centre.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-3 overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
            <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/blood_bank_lab_1797178661293.jpg"
                alt="Blood bank cold-chain inventory lab"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 space-y-1.5 flex-1">
              <p className="text-xs text-slate-500">PRBC · Platelets · FFP · Whole Blood</p>
              <h3 className="text-base font-bold text-slate-900">{t('nav.inventory')}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Expiry countdowns, quarantine isolation, and automated low-stock alerts.
              </p>
            </div>
          </div>

          <div className="lg:col-span-3 overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
            <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
              <img
                src="/src/assets/images/camp_donation_drive_1797178659499.jpg"
                alt="Community voluntary blood donation camp in Karnataka"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 space-y-1.5 flex-1">
              <p className="text-xs text-slate-500">NGO Drives · Moderated Schedules</p>
              <h3 className="text-base font-bold text-slate-900">{t('landing.navCamps')}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Volunteer sign-ups and civic donation drives kept separate from urgent emergency feeds.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>{t('landing.footerCopy')}</span>
          <div className="flex items-center gap-5">
            <button onClick={() => onNavigate('locator')} className="hover:text-slate-900 cursor-pointer">
              {t('nav.locator')}
            </button>
            <button onClick={() => onNavigate('camps')} className="hover:text-slate-900 cursor-pointer">
              {t('nav.camps')}
            </button>
            <button onClick={() => onNavigate('privacy')} className="hover:text-slate-900 cursor-pointer">
              {t('nav.privacy')}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
