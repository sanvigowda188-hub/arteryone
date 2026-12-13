import type {AppNotification, BloodComponent, BloodGroup, BloodInventoryItem, StorageStatus} from '../types';
import {eventBus} from './eventBus';
import {syncInventoryAddToFirestore, syncInventoryUpdateToFirestore} from './firebaseSync';
import {loadDb, makeId, saveDb, simulateLatency} from './storage';

function refreshExpiryStatuses(): void {
  const db = loadDb();
  const today = new Date().toISOString().slice(0, 10);
  let changed = false;
  for (const item of db.blood_inventory) {
    if (item.expiry_date < today && item.storage_status !== 'EXPIRED') {
      item.storage_status = 'EXPIRED';
      changed = true;
    }
  }
  if (changed) saveDb(db);
}

/** Maps to: GET /inventory */
export async function listInventory(options?: {
  bloodBankId?: string;
  includeUnsafe?: boolean;
}): Promise<BloodInventoryItem[]> {
  await simulateLatency(110);
  refreshExpiryStatuses();
  const db = loadDb();
  let items = db.blood_inventory;
  if (options?.bloodBankId) {
    items = items.filter((i) => i.blood_bank_id === options.bloodBankId);
  }
  if (!options?.includeUnsafe) {
    items = items.filter((i) => i.storage_status === 'AVAILABLE' && i.available_units > 0);
  }
  return [...items].sort((a, b) => a.expiry_date.localeCompare(b.expiry_date));
}

export interface AddInventoryPayload {
  blood_bank_id: string;
  actor_user_id: string;
  blood_group: BloodGroup;
  component: BloodComponent;
  available_units: number;
  collection_date: string;
  expiry_date: string;
}

/** Maps to: POST /inventory */
export async function addInventoryBatch(payload: AddInventoryPayload): Promise<BloodInventoryItem> {
  await simulateLatency(140);
  const db = loadDb();
  const today = new Date().toISOString().slice(0, 10);
  const status: StorageStatus = payload.expiry_date < today ? 'EXPIRED' : 'AVAILABLE';
  const item: BloodInventoryItem = {
    id: makeId('inv'),
    blood_bank_id: payload.blood_bank_id,
    blood_group: payload.blood_group,
    component: payload.component,
    available_units: Math.max(0, payload.available_units),
    collection_date: payload.collection_date,
    expiry_date: payload.expiry_date,
    storage_status: status,
  };
  db.blood_inventory.unshift(item);
  saveDb(db);
  await syncInventoryAddToFirestore(item);
  eventBus.emit({type: 'INVENTORY_UPDATED', payload: {bloodBankId: payload.blood_bank_id}});
  return item;
}

/** Maps to: PATCH /inventory/{id} */
export async function updateInventoryBatch(
  id: string,
  updates: {available_units?: number; storage_status?: StorageStatus}
): Promise<BloodInventoryItem> {
  await simulateLatency(120);
  const db = loadDb();
  const item = db.blood_inventory.find((i) => i.id === id);
  if (!item) throw new Error('INVENTORY_NOT_FOUND');

  if (typeof updates.available_units === 'number') {
    item.available_units = Math.max(0, updates.available_units);
  }
  if (updates.storage_status) {
    item.storage_status = updates.storage_status;
  }

  let lowStockNotif: AppNotification | undefined;
  if (item.available_units < 4 && item.storage_status === 'AVAILABLE') {
    const bank = db.institutions.find((i) => i.id === item.blood_bank_id);
    if (bank) {
      lowStockNotif = {
        id: makeId('notif'),
        recipient_user_id: bank.owner_user_id,
        event_type: 'STOCK_ALERT',
        title_en: `Low Stock Alert: ${item.blood_group} ${item.component} (${item.available_units} units)`,
        title_kn: `ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆ: ${item.blood_group} ${item.component} (${item.available_units} ಯೂನಿಟ್)`,
        body_en: `${bank.name} has fallen below the 4-unit safety buffer.`,
        body_kn: `${bank.name_kn} ನಲ್ಲಿ ಸುರಕ್ಷತಾ ಮಿತಿ 4 ಯೂನಿಟ್‌ಗಿಂತ ಕಡಿಮೆಯಾಗಿದೆ.`,
        payload: {blood_group: item.blood_group, blood_bank_id: bank.id},
        is_read: false,
        created_at: new Date().toISOString(),
      };
      db.notifications.unshift(lowStockNotif);
      eventBus.emit({
        type: 'NOTIFICATION_CREATED',
        payload: {recipientUserIds: [bank.owner_user_id], notification: lowStockNotif},
      });
    }
  }

  saveDb(db);
  await syncInventoryUpdateToFirestore(item, lowStockNotif);
  eventBus.emit({type: 'INVENTORY_UPDATED', payload: {bloodBankId: item.blood_bank_id}});
  return item;
}
