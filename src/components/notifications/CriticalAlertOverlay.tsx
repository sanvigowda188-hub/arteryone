import React from 'react';
import {ShieldAlert, X} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import type {BloodRequest} from '../../types';
import {BloodDrop3D} from '../three/BloodDrop3D';
import {Button} from '../ui/Primitives';

export const CriticalAlertOverlay: React.FC<{
  alert: {request: BloodRequest; hospitalName: string} | null;
  onDismiss: () => void;
  onViewRequest: (requestId: string) => void;
}> = ({alert, onDismiss, onViewRequest}) => {
  const {t} = useTranslation();

  if (!alert) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="critical-alert-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white border-2 border-[#C62828] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center overflow-hidden">
              <BloodDrop3D variant="indicator" emergencyPulse={true} className="w-14 h-14" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#C62828]">
                <ShieldAlert className="w-4 h-4" />
                <span>{t('notifications.criticalBannerTitle')}</span>
              </div>
              <h2 id="critical-alert-title" className="text-xl font-bold text-slate-900 mt-0.5">
                {alert.request.blood_group} · {t(`enums.${alert.request.component}`)}
              </h2>
            </div>
          </div>
          <button
            onClick={onDismiss}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label={t('app.close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-sm">
          <p className="font-semibold text-slate-900">{alert.hospitalName}</p>
          <p className="text-slate-600">
            {alert.request.units_required} {t('app.units')} ·{' '}
            {new Date(alert.request.required_by).toLocaleString()}
          </p>
          <p className="text-xs text-slate-500">{t('donorDash.patientPrivacyNote')}</p>
        </div>

        <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
          <Button
            className="flex-1"
            onClick={() => {
              onViewRequest(alert.request.id);
              onDismiss();
            }}
          >
            {t('donorDash.acceptRequest')}
          </Button>
          <Button variant="outline" onClick={onDismiss}>
            {t('notifications.dismiss')}
          </Button>
        </div>
      </div>
    </div>
  );
};
