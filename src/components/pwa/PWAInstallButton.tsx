import React, {useState} from 'react';
import {Download, X} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {usePWAInstall} from '../../hooks/usePWAInstall';
import {Button} from '../ui/Primitives';

export const PWAInstallButton: React.FC<{compact?: boolean}> = ({compact = false}) => {
  const {t} = useTranslation();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button
        size="sm"
        variant="outline"
        onClick={install}
        className="border-[#C62828]/30 text-[#C62828] hover:bg-red-50"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{compact ? 'PWA' : t('app.installApp')}</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button size="sm" variant="outline" onClick={() => setShowIOSGuide(true)}>
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('app.installIos')}</span>
        </Button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">{t('app.installIos')}</h3>
                <button
                  onClick={() => setShowIOSGuide(false)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
                  aria-label={t('app.close')}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-sm text-slate-600 list-decimal pl-4">
                <li>Tap the Share button in Safari toolbar.</li>
                <li>Scroll down and tap Add to Home Screen.</li>
              </ol>
              <Button className="mt-5 w-full" onClick={() => setShowIOSGuide(false)}>
                {t('app.close')}
              </Button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
