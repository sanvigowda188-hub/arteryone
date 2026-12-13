import React from 'react';
import {ShieldCheck} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Card} from '../components/ui/Primitives';

export const PrivacyPolicyPage: React.FC = () => {
  const {t} = useTranslation();

  const sections = [
    {title: t('privacy.sec1Title'), body: t('privacy.sec1Body')},
    {title: t('privacy.sec2Title'), body: t('privacy.sec2Body')},
    {title: t('privacy.sec3Title'), body: t('privacy.sec3Body')},
    {title: t('privacy.sec4Title'), body: t('privacy.sec4Body')},
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-6 h-6 text-[#C62828]" />
        <h1 className="font-display text-2xl font-bold text-slate-900">{t('privacy.title')}</h1>
      </div>

      <p className="text-sm text-slate-600 leading-relaxed">{t('privacy.intro')}</p>

      <div className="space-y-4">
        {sections.map((s) => (
          <Card key={s.title} className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900">{s.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{s.body}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
