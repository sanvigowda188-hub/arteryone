import {createInitialSeedState} from '../mock-data/seed';
import type {ArteryDatabaseState, AuthSession} from '../types';

const DB_KEY = 'arteryone_db_v1';
const SESSION_KEY = 'arteryone_session_v1';

let memoryCache: ArteryDatabaseState | null = null;

export async function simulateLatency(ms = 140): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export function loadDb(): ArteryDatabaseState {
  if (memoryCache) return memoryCache;
  if (typeof window !== 'undefined') {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as ArteryDatabaseState;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.donor_profiles)) {
          memoryCache = parsed;
          return parsed;
        }
      } catch {
        // Fallback to fresh seed
      }
    }
  }
  const seeded = createInitialSeedState();
  saveDb(seeded);
  return seeded;
}

export function saveDb(next: ArteryDatabaseState): void {
  memoryCache = next;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(DB_KEY, JSON.stringify(next));
  }
}

export function resetDb(): ArteryDatabaseState {
  const seeded = createInitialSeedState();
  saveDb(seeded);
  return seeded;
}

export function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(SESSION_KEY);
  } else {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function reloadDbFromStorage(): void {
  memoryCache = null;
  loadDb();
}
