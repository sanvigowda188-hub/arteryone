import React, {useMemo, useState} from 'react';
import {AlertTriangle, Info} from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {useTranslation} from 'react-i18next';
import {Card} from '../components/ui/Primitives';
import {getSyntheticForecasts} from '../mock-data/seed';
import type {BloodGroup} from '../types';

export const AnalyticsPage: React.FC = () => {
  const {t} = useTranslation();
  const forecasts = useMemo(() => getSyntheticForecasts(), []);
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup>('O-');
  const [horizon, setHorizon] = useState<'7d' | '30d'>('7d');

  const activeForecast = forecasts.find((f) => f.blood_group === selectedGroup) || forecasts[0];
  const rawSeries = horizon === '7d' ? activeForecast.horizon_7d : activeForecast.horizon_30d;

  const chartData = rawSeries.map((pt) => ({
    ...pt,
    ci_range: [pt.ci_low, pt.ci_high],
  }));

  const shortageGroups = forecasts.filter((f) => f.shortage_warning);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">{t('analytics.title')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">{t('analytics.subtitle')}</p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
          <Info className="w-3.5 h-3.5 text-[#C62828]" />
          <span>{t('app.syntheticNotice')}</span>
        </div>
      </div>

      {/* Shortage Warning Banners */}
      <div className="space-y-2">
        <h2 className="text-sm font-bold text-slate-800">{t('analytics.shortageAlertTitle')}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shortageGroups.map((sg) => (
            <button
              key={sg.blood_group}
              onClick={() => setSelectedGroup(sg.blood_group)}
              className={`text-left rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                selectedGroup === sg.blood_group
                  ? 'border-[#C62828] bg-red-50/70'
                  : 'border-amber-200 bg-amber-50/60 hover:bg-amber-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-base font-extrabold text-[#C62828]">{sg.blood_group}</span>
                <AlertTriangle className="w-4 h-4 text-amber-700" />
              </div>
              <p className="text-xs font-semibold text-slate-800 mt-1 tabular-nums">
                Projected deficit: -{sg.projected_deficit_units} {t('app.units')}
              </p>
              <p className="text-[11px] text-slate-500">{t('app.syntheticNotice')}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Controls + Chart */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {forecasts.map((f) => (
              <button
                key={f.blood_group}
                onClick={() => setSelectedGroup(f.blood_group)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                  selectedGroup === f.blood_group
                    ? 'bg-[#C62828] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {f.blood_group}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => setHorizon('7d')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                horizon === '7d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('analytics.horizon7')}
            </button>
            <button
              onClick={() => setHorizon('30d')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                horizon === '30d' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t('analytics.horizon30')}
            </button>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{top: 10, right: 16, left: -12, bottom: 0}}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="day" tick={{fontSize: 12, fill: '#475569'}} />
              <YAxis tick={{fontSize: 12, fill: '#475569'}} />
              <Tooltip />
              <Legend />
              <Area
                type="monotone"
                dataKey="ci_high"
                name={t('analytics.confidenceBand')}
                fill="#FCA5A5"
                stroke="none"
                fillOpacity={0.28}
              />
              <Line
                type="monotone"
                dataKey="baseline"
                name={t('analytics.baseline')}
                stroke="#475569"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                name={t('analytics.forecast')}
                stroke="#C62828"
                strokeWidth={3}
                dot={{r: 3}}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
};
