import React, {useCallback, useEffect, useState} from 'react';
import {AlertTriangle, Droplets, Plus} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Button, Card, Input, Select} from '../components/ui/Primitives';
import {eventBus} from '../services/eventBus';
import {addInventoryBatch, listInventory, updateInventoryBatch} from '../services/inventoryService';
import {loadDb} from '../services/storage';
import type {BloodComponent, BloodGroup, BloodInventoryItem, User} from '../types';

const BLOOD_GROUPS: BloodGroup[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const COMPONENTS: BloodComponent[] = ['WHOLE_BLOOD', 'PRBC', 'PLATELETS', 'FFP'];

export const BloodBankInventoryPage: React.FC<{user: User; refreshTick: number}> = ({user, refreshTick}) => {
  const {t, i18n} = useTranslation();
  const isKn = i18n.language === 'kn';

  const [items, setItems] = useState<BloodInventoryItem[]>([]);
  const [hideUnsafe, setHideUnsafe] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [component, setComponent] = useState<BloodComponent>('PRBC');
  const [units, setUnits] = useState(5);
  const [collectionDate, setCollectionDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 35 * 24 * 3600 * 1000).toISOString().slice(0, 10)
  );

  const db = loadDb();
  const bankFilter = user.role === 'BLOOD_BANK' ? user.institution_id : undefined;
  const myBank = db.institutions.find((i) => i.id === user.institution_id);

  const load = useCallback(async () => {
    const res = await listInventory({
      bloodBankId: bankFilter,
      includeUnsafe: !hideUnsafe,
    });
    setItems(res);
  }, [bankFilter, hideUnsafe]);

  useEffect(() => {
    load();
    return eventBus.subscribe(() => load());
  }, [load, refreshTick]);

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBankId = user.institution_id || 'inst_bb1';
    await addInventoryBatch({
      blood_bank_id: targetBankId,
      actor_user_id: user.id,
      blood_group: bloodGroup,
      component,
      available_units: units,
      collection_date: collectionDate,
      expiry_date: expiryDate,
    });
    setShowAddForm(false);
    await load();
  };

  const lowStockCount = items.filter(
    (i) => i.storage_status === 'AVAILABLE' && i.available_units < 4
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t('bloodBank.dashboardTitle')}
          </h1>
          {myBank && (
            <p className="text-xs text-slate-500 mt-0.5">
              {isKn ? myBank.name_kn : myBank.name} · {myBank.license_reg_number}
            </p>
          )}
        </div>
        {(user.role === 'BLOOD_BANK' || user.role === 'ADMIN') && (
          <Button onClick={() => setShowAddForm(!showAddForm)}>
            <Plus className="w-4 h-4" />
            <span>{t('bloodBank.addStock')}</span>
          </Button>
        )}
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900 flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
          <span>{t('bloodBank.lowStockBanner', {count: lowStockCount})}</span>
        </div>
      )}

      {showAddForm && (
        <Card className="p-5">
          <form onSubmit={handleAddBatch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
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
            <Input
              label={t('app.units')}
              type="number"
              min={1}
              value={units}
              onChange={(e) => setUnits(Number(e.target.value))}
            />
            <Input
              label={t('bloodBank.expiryDate')}
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
            />
            <Button type="submit">{t('app.save')}</Button>
          </form>
        </Card>
      )}

      <div className="flex items-center justify-between gap-4">
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={hideUnsafe}
            onChange={(e) => setHideUnsafe(e.target.checked)}
            className="h-4 w-4 accent-[#C62828]"
          />
          <span>{t('bloodBank.hideExpiredToggle')}</span>
        </label>
      </div>

      <Card className="p-0 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-4 py-3">{t('hospital.bloodGroup')}</th>
              <th className="px-4 py-3">{t('hospital.component')}</th>
              <th className="px-4 py-3">Blood Bank</th>
              <th className="px-4 py-3 text-right">{t('app.units')}</th>
              <th className="px-4 py-3">{t('bloodBank.expiryDate')}</th>
              <th className="px-4 py-3">{t('bloodBank.storageStatus')}</th>
              {(user.role === 'BLOOD_BANK' || user.role === 'ADMIN') && (
                <th className="px-4 py-3 text-right">{t('bloodBank.adjustUnits')}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => {
              const bank = db.institutions.find((b) => b.id === item.blood_bank_id);
              const daysLeft = Math.ceil(
                (new Date(item.expiry_date).getTime() - Date.now()) / (24 * 3600 * 1000)
              );
              const isLow = item.storage_status === 'AVAILABLE' && item.available_units < 4;
              return (
                <tr key={item.id} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3 font-bold text-[#C62828]">
                    <span className="inline-flex items-center gap-1.5">
                      <Droplets className="w-3.5 h-3.5" />
                      {item.blood_group}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{t(`enums.${item.component}`)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {bank ? (isKn ? bank.name_kn : bank.name) : item.blood_bank_id}
                  </td>
                  <td className={`px-4 py-3 text-right font-bold tabular-nums ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                    {item.available_units}
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-xs">
                    {daysLeft < 0 ? (
                      <span className="text-red-700 font-semibold">{t('bloodBank.expiredLabel')}</span>
                    ) : (
                      <span className={daysLeft <= 4 ? 'text-amber-700 font-semibold' : 'text-slate-600'}>
                        {item.expiry_date} ({t('bloodBank.expiresInDays', {days: daysLeft})})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold">
                    <span
                      className={
                        item.storage_status === 'AVAILABLE'
                          ? 'text-emerald-700'
                          : item.storage_status === 'QUARANTINED'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }
                    >
                      {t(`enums.${item.storage_status}`)}
                    </span>
                  </td>
                  {(user.role === 'BLOOD_BANK' || user.role === 'ADMIN') && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() =>
                            updateInventoryBatch(item.id, {available_units: item.available_units - 1})
                          }
                          className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                          aria-label="Decrease units"
                        >
                          -
                        </button>
                        <button
                          onClick={() =>
                            updateInventoryBatch(item.id, {available_units: item.available_units + 1})
                          }
                          className="h-8 w-8 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                          aria-label="Increase units"
                        >
                          +
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
