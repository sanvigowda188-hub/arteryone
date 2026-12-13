import React, {useState} from 'react';
import {RotateCcw, ShieldAlert, SlidersHorizontal, X} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {switchDemoRole} from '../../services/authService';
import {createBloodRequest} from '../../services/requestService';
import {resetDb} from '../../services/storage';
import {eventBus} from '../../services/eventBus';
import type {AuthSession, UserRole} from '../../types';
import {Button} from '../ui/Primitives';

const ROLES: UserRole[] = ['DONOR', 'HOSPITAL', 'BLOOD_BANK', 'NGO', 'ADMIN'];

export const DemoModePanel: React.FC<{
  currentRole?: UserRole;
  onSessionChange: (session: AuthSession) => void;
  onReset: () => void;
}> = ({currentRole, onSessionChange, onReset}) => {
  const {t} = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleRoleSwitch = async (role: UserRole) => {
    setBusy(true);
    setFeedback(null);
    try {
      const session = await switchDemoRole(role);
      onSessionChange(session);
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerCritical = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const randomRef = `SMG-DEMO-${Math.floor(1000 + Math.random() * 8999)}`;
      const res = await createBloodRequest({
        hospital_id: 'inst_h1',
        actor_user_id: 'u_h1',
        actor_name: 'McGann Teaching District Hospital',
        patient_ref_code: randomRef,
        blood_group: 'O-',
        component: 'PRBC',
        units_required: 2,
        urgency_level: 'CRITICAL',
        required_by: new Date(Date.now() + 3 * 3600 * 1000).toISOString(),
        notes: 'Demo mode simulated CRITICAL trauma emergency',
      });
      setFeedback(`Triggered CRITICAL O- PRBC (${res.matchedCount} donors matched)`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => {
    resetDb();
    eventBus.emit({type: 'DATA_CHANGED', payload: {table: 'all'}});
    onReset();
    setFeedback('Demo dataset reset.');
  };

  return (
    <div className="fixed bottom-20 left-3 lg:bottom-6 lg:left-6 z-40">
      {!expanded ? (
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-md hover:bg-slate-50 cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#C62828]" />
          <span>{t('app.demoMode')}</span>
        </button>
      ) : (
        <div className="w-[300px] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">{t('app.demoMode')}</span>
            <button
              onClick={() => setExpanded(false)}
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label={t('app.close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <p className="text-[11px] font-medium text-slate-500 mb-1.5">{t('app.switchRole')}</p>
            <div className="flex flex-wrap gap-1.5">
              {ROLES.map((r) => (
                <button
                  key={r}
                  disabled={busy}
                  onClick={() => handleRoleSwitch(r)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    currentRole === r
                      ? 'bg-[#C62828] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {t(`roles.${r}`)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1 border-t border-slate-100">
            <Button
              size="sm"
              variant="danger"
              disabled={busy}
              onClick={handleTriggerCritical}
              className="w-full"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{t('app.triggerCritical')}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={handleReset}
              className="w-full"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('app.resetDemo')}</span>
            </Button>
          </div>

          {feedback && <p className="text-[11px] text-emerald-700 font-medium">{feedback}</p>}
        </div>
      )}
    </div>
  );
};
