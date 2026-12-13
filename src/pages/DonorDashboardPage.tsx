import React, {useCallback, useEffect, useState} from 'react';
import {Calendar, CheckCircle2, Clock, Droplets, HeartHandshake, MessageSquare, Send, XCircle} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {BloodDrop3D} from '../components/three/BloodDrop3D';
import {Button, Card, EmptyState, SkeletonBlock, UrgencyLabel} from '../components/ui/Primitives';
import {getDonorDashboardData, toggleDonorAvailability} from '../services/donorService';
import {eventBus} from '../services/eventBus';
import {getNextEligibleDate} from '../services/matchingEngine';
import {
  listDonorInvitations,
  listSecureMessages,
  respondToInvitation,
  sendSecureMessage,
  type DonorInvitationView,
} from '../services/requestService';
import type {DonationHistoryItem, DonorProfile, SecureMessage, User} from '../types';

export const DonorDashboardPage: React.FC<{
  user: User;
  refreshTick: number;
}> = ({user, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<DonorProfile | null>(null);
  const [history, setHistory] = useState<DonationHistoryItem[]>([]);
  const [invitations, setInvitations] = useState<DonorInvitationView[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Secure chat drawer for an accepted request
  const [activeChat, setActiveChat] = useState<DonorInvitationView | null>(null);
  const [messages, setMessages] = useState<SecureMessage[]>([]);
  const [msgText, setMsgText] = useState('');

  const loadData = useCallback(async () => {
    const [dash, invs] = await Promise.all([
      getDonorDashboardData(user.id),
      listDonorInvitations(user.id),
    ]);
    setProfile(dash.profile);
    setHistory(dash.history);
    setInvitations(invs);
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    loadData();
    const unsub = eventBus.subscribe(() => {
      loadData();
    });
    return unsub;
  }, [loadData, refreshTick]);

  const handleToggleAvailability = async () => {
    if (!profile) return;
    const updated = await toggleDonorAvailability(user.id, !profile.is_available);
    setProfile(updated);
  };

  const handleRespond = async (invId: string, status: 'ACCEPTED' | 'DECLINED') => {
    setBusyId(invId);
    try {
      await respondToInvitation(invId, status);
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const openMessaging = async (view: DonorInvitationView) => {
    setActiveChat(view);
    const msgs = await listSecureMessages(view.request.id, user.id);
    setMessages(msgs);
  };

  const handleSendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChat || !msgText.trim()) return;
    const sent = await sendSecureMessage({
      requestId: activeChat.request.id,
      sender: user,
      recipientUserId: activeChat.hospital.owner_user_id,
      content: msgText,
    });
    setMessages((prev) => [...prev, sent]);
    setMsgText('');
  };

  if (loading || !profile) {
    return (
      <div className="space-y-4">
        <SkeletonBlock className="h-28 w-full" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-32" />
        </div>
      </div>
    );
  }

  const nextElig = getNextEligibleDate(profile.last_donation_date);
  const livesImpacted = Math.max(history.reduce((s, h) => s + h.lives_impacted, 0), profile.donation_count * 3);

  return (
    <div className="space-y-6">
      {/* Top Welcome & Availability Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t('donorDash.welcome', {name: profile.full_name})}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {profile.city_locality}, {profile.district} · {t(`enums.${profile.eligibility_status}`)}
          </p>
        </div>

        <button
          onClick={handleToggleAvailability}
          className={`min-h-[44px] inline-flex items-center gap-3 rounded-2xl border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            profile.is_available
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : 'border-slate-300 bg-white text-slate-600'
          }`}
          role="switch"
          aria-checked={profile.is_available}
        >
          <span>{t('donorDash.availabilityLabel')}:</span>
          <span className="font-bold">
            {profile.is_available ? t('donorDash.availableOn') : t('donorDash.availableOff')}
          </span>
        </button>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="flex items-center justify-between bg-gradient-to-br from-white to-red-50/40">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('donorReg.stepBlood')}</p>
            <p className="text-3xl font-extrabold text-[#C62828] mt-1">{profile.blood_group}</p>
          </div>
          <Droplets className="w-8 h-8 text-[#C62828]/80" />
        </Card>

        <Card>
          <p className="text-xs font-medium text-slate-500">{t('donorDash.nextEligible')}</p>
          <p className="text-base font-bold text-slate-900 mt-1">
            {nextElig.eligibleNow
              ? t('donorDash.eligibleNow')
              : t('donorDash.daysRemaining', {days: nextElig.daysRemaining})}
          </p>
          {nextElig.nextDateIso && (
            <p className="text-xs font-mono-tabular text-slate-500 mt-1">{nextElig.nextDateIso}</p>
          )}
        </Card>

        <Card>
          <p className="text-xs font-medium text-slate-500">{t('donorDash.livesImpacted')}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{livesImpacted}</p>
            <HeartHandshake className="w-5 h-5 text-[#C62828]" />
          </div>
        </Card>

        <Card>
          <p className="text-xs font-medium text-slate-500">{t('donorDash.totalDonations')}</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums mt-1">
            {profile.donation_count}
          </p>
        </Card>
      </div>

      {/* Matched Requests */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {t('donorDash.pendingInvitations')}
          </h2>
          <span className="text-xs text-slate-500">{t('donorDash.patientPrivacyNote')}</span>
        </div>

        {invitations.length === 0 ? (
          <EmptyState
            icon={<Clock className="w-5 h-5" />}
            title={t('donorDash.noInvitations')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {invitations.map((view) => {
              const {invitation, request, hospital} = view;
              const isCritical = request.urgency_level === 'CRITICAL';
              return (
                <Card key={invitation.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {isCritical && (
                        <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center shrink-0 overflow-hidden">
                          <BloodDrop3D variant="indicator" emergencyPulse={true} className="w-11 h-11" />
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <UrgencyLabel
                            urgency={request.urgency_level}
                            label={t(`enums.${request.urgency_level}`)}
                          />
                          <span aria-hidden="true">·</span>
                          <span>{t(`enums.${request.status}`)}</span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-0.5">
                          {request.blood_group} · {t(`enums.${request.component}`)} ({request.units_required}{' '}
                          {t('app.units')})
                        </h3>
                        <p className="text-xs font-medium text-slate-600">
                          {isKn ? hospital.name_kn : hospital.name} · {t('app.kmAway', {km: invitation.approx_distance_km})}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-semibold text-slate-500">Match</span>
                      <p className="text-lg font-extrabold text-[#C62828] tabular-nums">
                        {invitation.match_score}/100
                      </p>
                    </div>
                  </div>

                  {/* Why this donor? */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs space-y-1">
                    <p className="font-semibold text-slate-800">{t('donorDash.whyMatched')}</p>
                    <p className="text-slate-600">
                      {isKn ? invitation.match_explanation_kn : invitation.match_explanation_en}
                    </p>
                  </div>

                  {invitation.response_status === 'PENDING' ? (
                    <div className="flex items-center gap-2.5">
                      <Button
                        className="flex-1"
                        disabled={busyId === invitation.id}
                        onClick={() => handleRespond(invitation.id, 'ACCEPTED')}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t('donorDash.acceptRequest')}</span>
                      </Button>
                      <Button
                        variant="outline"
                        disabled={busyId === invitation.id}
                        onClick={() => handleRespond(invitation.id, 'DECLINED')}
                      >
                        <XCircle className="w-4 h-4" />
                        <span>{t('donorDash.declineRequest')}</span>
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                      <span
                        className={`text-xs font-semibold ${
                          invitation.response_status === 'ACCEPTED' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {invitation.response_status === 'ACCEPTED'
                          ? t('donorDash.phoneRevealed')
                          : invitation.response_status}
                      </span>
                      {invitation.response_status === 'ACCEPTED' && (
                        <Button size="sm" variant="outline" onClick={() => openMessaging(view)}>
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{t('donorDash.openChat')}</span>
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Secure Messaging Drawer */}
      {activeChat && (
        <Card className="space-y-4 border-slate-300">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {t('hospital.secureMessaging')} —{' '}
                {isKn ? activeChat.hospital.name_kn : activeChat.hospital.name}
              </h3>
              <p className="text-xs text-slate-500">{t('donorDash.patientPrivacyNote')}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setActiveChat(null)}>
              {t('app.close')}
            </Button>
          </div>
          <div className="max-h-56 overflow-y-auto space-y-2 bg-slate-50 rounded-xl p-3">
            {messages.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">No messages yet.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.sender_user_id === user.id ? 'items-end' : 'items-start'}`}
                >
                  <span className="text-[10px] text-slate-500 mb-0.5">{m.sender_name}</span>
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
              ))
            )}
          </div>
          <form onSubmit={handleSendMsg} className="flex gap-2">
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

      {/* Donation History Timeline */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900">{t('donorDash.historyTitle')}</h2>
        <Card className="divide-y divide-slate-100 p-0">
          {history.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">No recorded donations yet.</div>
          ) : (
            history.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-red-50 text-[#C62828] flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{item.institution_name}</p>
                    <p className="text-xs text-slate-500">
                      {item.district} · {t(`enums.${item.component}`)} · {item.units} {t('app.units')}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-mono-tabular font-semibold text-slate-800">{item.donated_at}</p>
                  <p className="text-[11px] text-emerald-700 font-medium">
                    +{item.lives_impacted} lives
                  </p>
                </div>
              </div>
            ))
          )}
        </Card>
      </section>
    </div>
  );
};
