import React, {useState} from 'react';
import {AlertCircle, ArrowLeft, CheckCircle2, MapPin, ShieldCheck} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {LanguageToggle, type AppRoute} from '../components/layout/AppShell';
import {Button, Card, Input, Select} from '../components/ui/Primitives';
import {getDistrictCoords, KARNATAKA_DISTRICTS} from '../mock-data/karnataka';
import {DEMO_CREDENTIALS} from '../mock-data/seed';
import {login, registerDonor} from '../services/authService';
import {signInWithGoogleAccount} from '../services/firebaseSync';
import {calculateAge} from '../services/matchingEngine';
import type {AuthSession, BloodGroup, Language, UserRole} from '../types';

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const AuthPage: React.FC<{
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  onAuthenticated: (session: AuthSession) => void;
  onNavigate: (route: AppRoute) => void;
}> = ({lang, onLanguageChange, onAuthenticated, onNavigate}) => {
  const {t} = useTranslation();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Login state
  const [identifier, setIdentifier] = useState(DEMO_CREDENTIALS[0].email);
  const [password, setPassword] = useState(DEMO_CREDENTIALS[0].password);
  const [googleRole, setGoogleRole] = useState<UserRole>('DONOR');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Multi-step Donor Registration state (6 steps: 0..5)
  const [step, setStep] = useState(0);
  const [regError, setRegError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('1997-05-15');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [district, setDistrict] = useState(KARNATAKA_DISTRICTS[1].name);
  const [cityLocality, setCityLocality] = useState('Vidyanagar');
  const [gpsConsent, setGpsConsent] = useState(false);
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [lastDonationDate, setLastDonationDate] = useState('');
  const [conditions, setConditions] = useState('');
  const [medications, setMedications] = useState('');
  const [allergies, setAllergies] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [dpdpConsent, setDpdpConsent] = useState(false);

  const calculatedAge = calculateAge(dob);
  const ageValid = calculatedAge >= 18 && calculatedAge <= 65;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    if (!identifier.trim() || !password) {
      setLoginError(t('auth.requiredField'));
      return;
    }
    setSubmitting(true);
    try {
      const session = await login(identifier, password);
      onAuthenticated(session);
    } catch {
      setLoginError(t('auth.invalidCredentials'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoginError(null);
    setSubmitting(true);
    try {
      const session = await signInWithGoogleAccount(googleRole, lang);
      onAuthenticated(session);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const prefillRole = (cred: (typeof DEMO_CREDENTIALS)[number]) => {
    setMode('login');
    setIdentifier(cred.email);
    setPassword(cred.password);
    setLoginError(null);
  };

  const captureBrowserGps = () => {
    if (!navigator.geolocation) {
      const fallback = getDistrictCoords(district);
      setLat(fallback.lat);
      setLng(fallback.lng);
      setGpsConsent(true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Math.round(pos.coords.latitude * 10000) / 10000);
        setLng(Math.round(pos.coords.longitude * 10000) / 10000);
        setGpsConsent(true);
      },
      () => {
        const fallback = getDistrictCoords(district);
        setLat(fallback.lat);
        setLng(fallback.lng);
        setGpsConsent(true);
      }
    );
  };

  const validateStep = (): boolean => {
    setRegError(null);
    if (step === 0) {
      const clean = email.trim();
      const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
      const validPhone = /^[6-9]\d{9}$/.test(phone.trim());
      if (!validEmail || !validPhone) {
        setRegError(t('auth.invalidPhoneOrEmail'));
        return false;
      }
      if (regPassword.length < 6) {
        setRegError(t('auth.passwordMin'));
        return false;
      }
    } else if (step === 1) {
      if (!fullName.trim()) {
        setRegError(t('auth.requiredField'));
        return false;
      }
      if (!ageValid) {
        setRegError(t('donorReg.ageIneligible'));
        return false;
      }
    } else if (step === 3) {
      if (!cityLocality.trim()) {
        setRegError(t('auth.requiredField'));
        return false;
      }
    } else if (step === 4) {
      if (!dpdpConsent) {
        setRegError(t('donorReg.consentRequired'));
        return false;
      }
    }
    return true;
  };

  const handleCompleteRegistration = async () => {
    if (!dpdpConsent) {
      setRegError(t('donorReg.consentRequired'));
      return;
    }
    setSubmitting(true);
    setRegError(null);
    try {
      const session = await registerDonor({
        email,
        phone_number: phone,
        password: regPassword,
        preferred_lang: lang,
        full_name: fullName,
        date_of_birth: dob,
        blood_group: bloodGroup,
        district,
        city_locality: cityLocality,
        latitude: gpsConsent ? lat : null,
        longitude: gpsConsent ? lng : null,
        gps_consent: gpsConsent,
        last_donation_date: lastDonationDate || null,
        conditions,
        medications,
        allergies,
        emergency_contact: emergencyContact || phone,
        health_consent_given: dpdpConsent,
      });
      onAuthenticated(session);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabels = [
    t('donorReg.stepAccount'),
    t('donorReg.stepPersonal'),
    t('donorReg.stepBlood'),
    t('donorReg.stepLocation'),
    t('donorReg.stepHealth'),
    t('donorReg.stepReview'),
  ];

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('landing')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
              aria-label={t('app.back')}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <span className="font-display text-lg font-extrabold text-slate-900">ArteryOne</span>
          </div>
          <LanguageToggle lang={lang} onChange={onLanguageChange} />
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7">
          <Card className="p-6 sm:p-8 space-y-6">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                {mode === 'login' ? t('auth.signInTitle') : t('auth.registerTitle')}
              </h1>
              <p className="text-sm text-slate-600 mt-1">{t('auth.signInSubtitle')}</p>
            </div>

            {mode === 'login' ? (
              <div className="space-y-5">
                {/* Google Auth (Firebase) */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <Select
                    label={t('auth.googleRoleLabel')}
                    value={googleRole}
                    onChange={(e) => setGoogleRole(e.target.value as UserRole)}
                  >
                    <option value="DONOR">{t('roles.DONOR')}</option>
                    <option value="HOSPITAL">{t('roles.HOSPITAL')}</option>
                    <option value="BLOOD_BANK">{t('roles.BLOOD_BANK')}</option>
                    <option value="NGO">{t('roles.NGO')}</option>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full bg-white hover:bg-slate-50 border-slate-300 text-slate-900"
                    disabled={submitting}
                    onClick={handleGoogleLogin}
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>{t('auth.googleSignIn')}</span>
                  </Button>
                  <p className="text-[11px] text-slate-500 leading-relaxed">{t('auth.googleHint')}</p>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    OR
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <Input
                    label={t('auth.emailOrPhone')}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="ananya.rao@arteryone.in or 9845011001"
                  />
                  <Input
                    label={t('auth.password')}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {loginError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{loginError}</span>
                    </div>
                  )}
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? t('app.loading') : t('auth.signInBtn')}
                  </Button>
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="text-sm font-semibold text-[#C62828] hover:underline cursor-pointer"
                    >
                      {t('auth.switchToRegister')}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Stepper */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {stepLabels.map((lbl, idx) => (
                    <div
                      key={lbl}
                      className={`rounded-lg px-2 py-1.5 text-center text-[11px] font-semibold border ${
                        idx === step
                          ? 'border-[#C62828] bg-red-50 text-[#C62828]'
                          : idx < step
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {idx + 1}. {lbl}
                    </div>
                  ))}
                </div>

                {step === 0 && (
                  <div className="space-y-4">
                    <Input
                      label="Email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                    <Input
                      label="Mobile (10 digits)"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="9845012345"
                    />
                    <Input
                      label={t('auth.password')}
                      type="password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                    />
                  </div>
                )}

                {step === 1 && (
                  <div className="space-y-4">
                    <Input
                      label={t('donorReg.fullName')}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                    <Input
                      label={t('donorReg.dob')}
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                    />
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 ${
                        ageValid
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {ageValid ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>
                        {t('donorReg.calculatedAge', {age: calculatedAge})} —{' '}
                        {ageValid ? t('donorReg.ageEligible') : t('donorReg.ageIneligible')}
                      </span>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-4">
                    <p className="text-sm font-medium text-slate-800">{t('donorReg.selectBloodGroup')}</p>
                    <div className="grid grid-cols-4 gap-2.5">
                      {BLOOD_GROUPS.map((bg) => (
                        <button
                          key={bg}
                          type="button"
                          onClick={() => setBloodGroup(bg)}
                          className={`min-h-[48px] rounded-xl border text-base font-bold transition-colors cursor-pointer ${
                            bloodGroup === bg
                              ? 'border-[#C62828] bg-[#C62828] text-white'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300'
                          }`}
                        >
                          {bg}
                        </button>
                      ))}
                    </div>
                    <Input
                      label={t('donorReg.lastDonation')}
                      type="date"
                      value={lastDonationDate}
                      onChange={(e) => setLastDonationDate(e.target.value)}
                    />
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-4">
                    <Select
                      label={t('donorReg.district')}
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                    >
                      {KARNATAKA_DISTRICTS.map((d) => (
                        <option key={d.name} value={d.name}>
                          {lang === 'kn' ? `${d.name_kn} (${d.name})` : d.name}
                        </option>
                      ))}
                    </Select>
                    <Input
                      label={t('donorReg.cityLocality')}
                      value={cityLocality}
                      onChange={(e) => setCityLocality(e.target.value)}
                    />
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                      <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={gpsConsent}
                          onChange={(e) => setGpsConsent(e.target.checked)}
                          className="mt-1 h-4 w-4 accent-[#C62828]"
                        />
                        <span>{t('donorReg.gpsConsent')}</span>
                      </label>
                      <Button type="button" size="sm" variant="outline" onClick={captureBrowserGps}>
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{t('donorReg.useCurrentLocation')}</span>
                      </Button>
                      {gpsConsent && lat !== null && lng !== null && (
                        <p className="text-xs font-mono-tabular text-emerald-700">
                          GPS: {lat}, {lng}
                        </p>
                      )}
                      <p className="text-xs text-slate-500">{t('donorReg.gpsFallbackNote')}</p>
                    </div>
                  </div>
                )}

                {step === 4 && (
                  <div className="space-y-4">
                    <Input
                      label={t('donorReg.conditions')}
                      value={conditions}
                      onChange={(e) => setConditions(e.target.value)}
                      placeholder="None"
                    />
                    <Input
                      label={t('donorReg.medications')}
                      value={medications}
                      onChange={(e) => setMedications(e.target.value)}
                      placeholder="None"
                    />
                    <Input
                      label={t('donorReg.allergies')}
                      value={allergies}
                      onChange={(e) => setAllergies(e.target.value)}
                      placeholder="None"
                    />
                    <Input
                      label={t('donorReg.emergencyContact')}
                      value={emergencyContact}
                      onChange={(e) => setEmergencyContact(e.target.value)}
                      placeholder="+91 98..."
                    />
                    <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dpdpConsent}
                        onChange={(e) => setDpdpConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 accent-[#C62828]"
                      />
                      <span>{t('donorReg.dpdpConsent')}</span>
                    </label>
                  </div>
                )}

                {step === 5 && (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <h2 className="font-bold text-slate-900">{t('donorReg.reviewHeading')}</h2>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <span className="text-slate-500">{t('donorReg.fullName')}:</span>
                      <span className="font-semibold text-slate-900">{fullName}</span>
                      <span className="text-slate-500">Age / Blood Group:</span>
                      <span className="font-semibold text-[#C62828]">
                        {calculatedAge} yrs · {bloodGroup}
                      </span>
                      <span className="text-slate-500">{t('donorReg.district')}:</span>
                      <span className="font-semibold text-slate-900">
                        {cityLocality}, {district}
                      </span>
                      <span className="text-slate-500">DPDP Consent:</span>
                      <span className="font-semibold text-emerald-700">Granted</span>
                    </div>
                  </div>
                )}

                {regError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {regError}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => (step === 0 ? setMode('login') : setStep(step - 1))}
                  >
                    {t('app.back')}
                  </Button>
                  {step < 5 ? (
                    <Button
                      type="button"
                      onClick={() => {
                        if (validateStep()) setStep(step + 1);
                      }}
                    >
                      {t('app.next')}
                    </Button>
                  ) : (
                    <Button type="button" disabled={submitting} onClick={handleCompleteRegistration}>
                      {submitting ? t('app.loading') : t('auth.registerBtn')}
                    </Button>
                  )}
                </div>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
                  >
                    {t('auth.switchToLogin')}
                  </button>
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* Role Switcher / Demo Credentials */}
        <div className="lg:col-span-5">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#C62828]">
              <ShieldCheck className="w-5 h-5" />
              <h2 className="text-base font-bold text-slate-900">{t('auth.quickDemoTitle')}</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{t('auth.quickDemoDesc')}</p>
            <div className="space-y-2">
              {DEMO_CREDENTIALS.map((cred) => (
                <button
                  key={cred.role}
                  type="button"
                  onClick={() => prefillRole(cred)}
                  className="w-full text-left rounded-xl border border-slate-200 bg-slate-50/70 hover:border-[#C62828]/50 hover:bg-red-50/40 p-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#C62828]">{t(`roles.${cred.role}`)}</span>
                    <span className="text-[11px] font-mono-tabular text-slate-500">{cred.phone}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {lang === 'kn' ? cred.label_kn : cred.label_en}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {cred.email} · pw: {cred.password}
                  </p>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
};
