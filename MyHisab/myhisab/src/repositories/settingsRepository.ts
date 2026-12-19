import { db } from '@/database/db';

export interface AppSettings {
  defaultWalletId: string;
  lastBackupAt: number | null;
  installedAt: number | null;
  backupReminderDays: number;
  theme: string;
  contrast: 'standard' | 'high';
}

export const DEFAULT_SETTINGS: AppSettings = {
  defaultWalletId: 'wallet-cash',
  lastBackupAt: null,
  installedAt: null,
  backupReminderDays: 7,
  theme: 'midnight',
  contrast: 'standard',
};

export const settingsRepository = {
  async getAll(): Promise<AppSettings> {
    const rows = await db.settings.toArray();
    const out: AppSettings = { ...DEFAULT_SETTINGS };
    for (const r of rows) if (r.key in out) (out as unknown as Record<string, unknown>)[r.key] = r.value;
    return out;
  },
  async set<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    await db.settings.put({ key, value });
  },
};
