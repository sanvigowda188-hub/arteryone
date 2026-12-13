import React, {useCallback, useEffect, useState} from 'react';
import {CheckCircle2, FileLock2, ShieldCheck, XCircle} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Button, Card, Select, VerifiedIndicator} from '../components/ui/Primitives';
import {getAdminOverview, moderateCampaign, verifyInstitution} from '../services/adminService';
import {eventBus} from '../services/eventBus';
import type {AuditLog, Institution, NgoCampaign, User} from '../types';

export const AdminDashboardPage: React.FC<{user: User; refreshTick: number}> = ({user, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';
  const [tab, setTab] = useState<'institutions' | 'campaigns' | 'users'>('institutions');
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [campaigns, setCampaigns] = useState<NgoCampaign[]>([]);
  const [users, setUsers] = useState<User[]>([]);

  const load = useCallback(async () => {
    const res = await getAdminOverview();
    setInstitutions(res.institutions);
    setCampaigns(res.campaigns);
    setUsers(res.users);
  }, []);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('admin.dashboardTitle')}</h1>
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {(['institutions', 'campaigns', 'users'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t(`admin.${key}Tab`)}
            </button>
          ))}
        </div>
      </div>

      {tab === 'institutions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {institutions.map((inst) => (
            <Card key={inst.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[#C62828]">{inst.type}</span>
                  <h2 className="text-base font-bold text-slate-900">
                    {isKn ? inst.name_kn : inst.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {inst.district} · {inst.license_reg_number}
                  </p>
                </div>
                <VerifiedIndicator
                  verified={inst.verification_status === 'VERIFIED'}
                  label={t(`app.${inst.verification_status.toLowerCase()}`)}
                />
              </div>
              <p className="text-xs text-slate-600">
                Doc: <span className="font-mono-tabular">{inst.verification_doc_name || 'Pending'}</span>
              </p>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await verifyInstitution(inst.id, 'VERIFIED', user);
                    await load();
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{t('admin.approve')}</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await verifyInstitution(inst.id, 'REJECTED', user);
                    await load();
                  }}
                >
                  <XCircle className="w-3.5 h-3.5 text-red-700" />
                  <span>{t('admin.reject')}</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((camp) => (
            <Card key={camp.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {isKn ? camp.title_kn : camp.title_en}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {camp.venue} · {camp.district}
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-700">
                  {t(`enums.${camp.moderation_status}`)}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                {isKn ? camp.description_kn : camp.description_en}
              </p>
              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await moderateCampaign(camp.id, 'APPROVED', user);
                    await load();
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{t('admin.approve')}</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await moderateCampaign(camp.id, 'REJECTED', user);
                    await load();
                  }}
                >
                  <XCircle className="w-3.5 h-3.5 text-red-700" />
                  <span>{t('admin.reject')}</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'users' && (
        <Card className="p-0 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Lang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.display_name}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#C62828]">{t(`roles.${u.role}`)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 text-xs font-mono-tabular text-slate-600">{u.phone_number}</td>
                  <td className="px-4 py-3 text-xs uppercase">{u.preferred_lang}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
};

export const AuditLogsPage: React.FC<{refreshTick: number}> = ({refreshTick}) => {
  const {t} = useTranslation();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [actionFilter, setActionFilter] = useState('ALL');

  const load = useCallback(async () => {
    const res = await getAdminOverview();
    setLogs(res.auditLogs);
  }, []);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action)));
  const filtered = actionFilter === 'ALL' ? logs : logs.filter((l) => l.action === actionFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <FileLock2 className="w-5 h-5 text-[#C62828]" />
          <h1 className="font-display text-2xl font-bold text-slate-900">{t('admin.auditTitle')}</h1>
        </div>
        <div className="w-56">
          <Select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="ALL">{t('app.all')}</option>
            {uniqueActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <Card className="p-0 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((log) => (
              <tr key={log.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
                  {new Date(log.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                  {log.actor_name} ({log.actor_role})
                </td>
                <td className="px-4 py-3 text-xs font-mono-tabular font-semibold text-[#C62828]">
                  {log.action}
                </td>
                <td className="px-4 py-3 text-xs font-mono-tabular text-slate-600">
                  {log.target_table}:{log.target_record_id}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
