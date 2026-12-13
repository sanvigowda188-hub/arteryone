import React, {useCallback, useEffect, useState} from 'react';
import {AlertCircle, ArrowLeft, CheckCircle2, Lock, Plus, Send, ShieldAlert} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {BloodDrop3D} from '../components/three/BloodDrop3D';
import {Button, Card, EmptyState, Input, Select, SkeletonBlock, UrgencyLabel, VerifiedIndicator} from '../components/ui/Primitives';
import {
  createBloodRequest,
  getRequestDetail,
  inviteSpecificDonor,
  listRequests,
  listSecureMessages,
  sendSecureMessage,
  type RequestDetailResult,
} from '../services/requestService';
import {eventBus} from '../services/eventBus';
import {loadDb} from '../services/storage';
import type {BloodComponent, BloodGroup, BloodRequest, SecureMessage, UrgencyLevel, User} from '../types';

const BLOOD_GROUPS: BloodGroup[] = ['O-', 'O+', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const COMPONENTS: BloodComponent[] = ['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'];
const URGENCIES: UrgencyLevel[] = ['CRITICAL', 'URGENT', 'ROUTINE'];

export const HospitalDashboardPage: React.FC<{
  user: User;
  onCreateNew: () => void;
  onSelectRequest: (requestId: string) => void;
  refreshTick: number;
}> = ({user, onCreateNew, onSelectRequest, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const db = loadDb();
  const institution = db.institutions.find((i) => i.id === user.institution_id);

  const load = useCallback(async () => {
    const list = await listRequests(user);
    setRequests(list);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {t('hospital.dashboardTitle')}
            </h1>
            {institution && (
              <VerifiedIndicator
                verified={institution.verification_status === 'VERIFIED'}
                label={t(`app.${institution.verification_status.toLowerCase()}`)}
              />
            )}
          </div>
          {institution && (
            <p className="text-xs text-slate-500 mt-0.5">
              {isKn ? institution.name_kn : institution.name} · {institution.license_reg_number}
            </p>
          )}
        </div>

        {user.role === 'HOSPITAL' && (
          <Button onClick={onCreateNew}>
            <Plus className="w-4 h-4" />
            <span>{t('hospital.createTitle')}</span>
          </Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">
          <SkeletonBlock className="h-28 w-full" />
          <SkeletonBlock className="h-28 w-full" />
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="w-5 h-5" />}
          title={t('hospital.noRequests')}
          action={
            user.role === 'HOSPITAL' ? (
              <Button onClick={onCreateNew}>{t('hospital.createTitle')}</Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-700">{t('hospital.activeRequests')}</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {requests.map((req) => {
              const pct = Math.min(100, Math.round((req.units_confirmed / req.units_required) * 100));
              const isCritical = req.urgency_level === 'CRITICAL' && (req.status === 'OPEN' || req.status === 'PARTIAL');
              return (
                <Card key={req.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {isCritical && (
                        <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center shrink-0 overflow-hidden">
                          <BloodDrop3D variant="indicator" emergencyPulse={true} className="w-11 h-11" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <UrgencyLabel
                            urgency={req.urgency_level}
                            label={t(`enums.${req.urgency_level}`)}
                          />
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-700">{t(`enums.${req.status}`)}</span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                          {req.blood_group} · {t(`enums.${req.component}`)}
                        </h3>
                        {user.role !== 'DONOR' && (
                          <p className="text-xs font-mono-tabular text-slate-500">
                            Ref: {req.patient_ref_code}
                          </p>
                        )}
                      </div>
                    </div>

                    <Button size="sm" variant="outline" onClick={() => onSelectRequest(req.id)}>
                      {t('app.next')}
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium text-slate-600 tabular-nums">
                      <span>
                        {t('hospital.fulfilmentProgress', {
                          confirmed: req.units_confirmed,
                          required: req.units_required,
                        })}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          req.status === 'FULFILLED' ? 'bg-emerald-600' : 'bg-[#C62828]'
                        }`}
                        style={{width: `${pct}%`}}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
                    <span className="truncate max-w-[60%]">{req.notes || 'Clinical request'}</span>
                    <span className="font-mono-tabular">
                      Due: {new Date(req.required_by).toLocaleString()}
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const CreateRequestPage: React.FC<{
  user: User;
  onCancel: () => void;
  onCreated: (requestId: string) => void;
}> = ({user, onCancel, onCreated}) => {
  const {t} = useTranslation();
  const [patientRefCode, setPatientRefCode] = useState('');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O-');
  const [component, setComponent] = useState<BloodComponent>('PRBC');
  const [unitsRequired, setUnitsRequired] = useState(2);
  const [urgency, setUrgency] = useState<UrgencyLevel>('CRITICAL');
  const [requiredBy, setRequiredBy] = useState(
    new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!patientRefCode.trim()) {
      setError(t('auth.requiredField'));
      return;
    }
    if (!user.institution_id) {
      setError('No hospital institution bound to this account.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createBloodRequest({
        hospital_id: user.institution_id,
        actor_user_id: user.id,
        actor_name: user.display_name,
        patient_ref_code: patientRefCode,
        blood_group: bloodGroup,
        component,
        units_required: unitsRequired,
        urgency_level: urgency,
        required_by: new Date(requiredBy).toISOString(),
        notes,
      });
      onCreated(res.request.id);
    } catch (err) {
      if (err instanceof Error && err.message === 'DUPLICATE_OPEN_REQUEST') {
        setError(t('hospital.duplicateError'));
      } else {
        setError(err instanceof Error ? err.message : 'Unable to create request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={onCancel}>
          <ArrowLeft className="w-4 h-4" />
          <span>{t('app.back')}</span>
        </Button>
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('hospital.createTitle')}</h1>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label={t('hospital.patientRefCode')}
            value={patientRefCode}
            onChange={(e) => setPatientRefCode(e.target.value)}
            placeholder="SMG-ER-9021"
            hint={t('hospital.patientRefHint')}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('hospital.bloodGroup')}
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </Select>

            <Select
              label={t('hospital.component')}
              value={component}
              onChange={(e) => setComponent(e.target.value as BloodComponent)}
            >
              {COMPONENTS.map((c) => (
                <option key={c} value={c}>
                  {t(`enums.${c}`)}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input
              label={t('hospital.unitsRequired')}
              type="number"
              min={1}
              max={12}
              value={unitsRequired}
              onChange={(e) => setUnitsRequired(Number(e.target.value))}
            />

            <Select
              label={t('hospital.urgency')}
              value={urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
            >
              {URGENCIES.map((u) => (
                <option key={u} value={u}>
                  {t(`enums.${u}`)}
                </option>
              ))}
            </Select>

            <Input
              label={t('hospital.requiredBy')}
              type="datetime-local"
              value={requiredBy}
              onChange={(e) => setRequiredBy(e.target.value)}
            />
          </div>

          <Input
            label={t('hospital.notes')}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Gate 2 Blood Desk · Cross-match sample ready"
          />

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              {t('app.cancel')}
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? t('app.loading') : t('app.submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export const RequestDetailPage: React.FC<{
  requestId: string;
  user: User;
  onBack: () => void;
  refreshTick: number;
}> = ({requestId, user, onBack, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';
  const [detail, setDetail] = useState<RequestDetailResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatDonorId, setChatDonorId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SecureMessage[]>([]);
  const [msgText, setMsgText] = useState('');

  const load = useCallback(async () => {
    const res = await getRequestDetail(requestId, user);
    setDetail(res);
    setLoading(false);
  }, [requestId, user]);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  const openDonorChat = async (donorUserId: string) => {
    setChatDonorId(donorUserId);
    const msgs = await listSecureMessages(requestId, donorUserId);
    setMessages(msgs);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDonorId || !msgText.trim()) return;
    const sent = await sendSecureMessage({
      requestId,
      sender: user,
      recipientUserId: chatDonorId,
      content: msgText,
    });
    setMessages((prev) => [...prev, sent]);
    setMsgText('');
  };

  if (loading) return <SkeletonBlock className="h-64 w-full" />;
  if (!detail) {
    return (
      <div className="space-y-4">
        <Button size="sm" variant="outline" onClick={onBack}>
          {t('app.back')}
        </Button>
        <EmptyState icon={<AlertCircle className="w-5 h-5" />} title="Request not found" />
      </div>
    );
  }

  const {request, hospital, invitations, additionalRankedDonors} = detail;
  const pct = Math.min(100, Math.round((request.units_confirmed / request.units_required) * 100));
  const stages = ['OPEN', 'PARTIAL', 'FULFILLED'] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button size="sm" variant="outline" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" />
          <span>{t('app.back')}</span>
        </Button>
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {request.blood_group} · {t(`enums.${request.component}`)}
          </h1>
          <p className="text-xs text-slate-500">
            {isKn ? hospital.name_kn : hospital.name} · Ref: {request.patient_ref_code}
          </p>
        </div>
      </div>

      {/* Fulfilment & Timeline */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <UrgencyLabel urgency={request.urgency_level} label={t(`enums.${request.urgency_level}`)} />
            <span className="text-xs font-semibold text-slate-700">{t(`enums.${request.status}`)}</span>
          </div>
          <span className="text-sm font-bold text-slate-900 tabular-nums">
            {t('hospital.fulfilmentProgress', {
              confirmed: request.units_confirmed,
              required: request.units_required,
            })}
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full bg-[#C62828] rounded-full transition-all" style={{width: `${pct}%`}} />
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-600 mb-2">{t('hospital.trackingTimeline')}</p>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {stages.map((st, idx) => {
              const reached =
                request.status === st ||
                (request.status === 'PARTIAL' && idx === 0) ||
                (request.status === 'FULFILLED' && idx <= 2);
              return (
                <div
                  key={st}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold flex items-center gap-1.5 ${
                    reached
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t(`enums.${st}`)}</span>
                </div>
              );
            })}
            {request.status === 'EXPIRED' && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {t('enums.EXPIRED')}
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Invited / Ranked Donors */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900">{t('hospital.rankedDonors')}</h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {invitations.map((row) => (
            <Card key={row.invitation.id} className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-slate-900">{row.donorName}</span>
                    <span className="text-xs font-bold text-[#C62828]">{row.bloodGroup}</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {row.cityLocality}, {row.district} · {t('app.kmAway', {km: row.invitation.approx_distance_km})}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-extrabold text-[#C62828] tabular-nums">
                    {row.invitation.match_score}/100
                  </span>
                  <p className="text-[11px] font-semibold text-slate-600">{row.invitation.response_status}</p>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs text-slate-700">
                <span className="font-semibold">{t('donorDash.whyMatched')}: </span>
                {isKn ? row.invitation.match_explanation_kn : row.invitation.match_explanation_en}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                <span className="inline-flex items-center gap-1.5 font-mono-tabular text-slate-700">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{row.maskedOrRevealedPhone}</span>
                  {!row.phoneRevealed && (
                    <span className="text-slate-400">({t('hospital.phoneMasked')})</span>
                  )}
                </span>

                {row.phoneRevealed && user.role === 'HOSPITAL' && (
                  <Button size="sm" variant="outline" onClick={() => openDonorChat(row.invitation.donor_id)}>
                    {t('hospital.secureMessaging')}
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Secure Messaging */}
      {chatDonorId && (
        <Card className="space-y-3 border-slate-300">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">{t('hospital.secureMessaging')}</h3>
            <Button size="sm" variant="ghost" onClick={() => setChatDonorId(null)}>
              {t('app.close')}
            </Button>
          </div>
          <div className="max-h-52 overflow-y-auto space-y-2 bg-slate-50 rounded-xl p-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${m.sender_user_id === user.id ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] text-slate-500">{m.sender_name}</span>
                <div
                  className={`rounded-xl px-3 py-2 text-xs max-w-[80%] ${
                    m.sender_user_id === user.id
                      ? 'bg-[#C62828] text-white'
                      : 'bg-white border border-slate-200 text-slate-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder={t('hospital.messagePlaceholder')}
              className="flex-1 min-h-[42px] rounded-xl border border-slate-300 px-3 text-sm"
            />
            <Button type="submit" size="sm">
              <Send className="w-3.5 h-3.5" />
              <span>{t('hospital.sendMessage')}</span>
            </Button>
          </form>
        </Card>
      )}

      {/* Additional Compatible Donors */}
      {additionalRankedDonors.length > 0 && user.role === 'HOSPITAL' && (
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-700">Additional Compatible Karnataka Donors</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {additionalRankedDonors.map((m) => (
              <Card key={m.donor.user_id} className="flex items-center justify-between gap-3 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {m.donor.full_name} · {m.donor.blood_group}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {isKn ? m.explanationKn : m.explanationEn}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await inviteSpecificDonor(requestId, m.donor.user_id);
                    await load();
                  }}
                >
                  {t('hospital.notifyTopDonors')}
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
