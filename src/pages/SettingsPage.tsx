import { useEffect, useRef, useState } from 'react';
import { Check, Download, FileJson, FileSpreadsheet, Info, Moon, ShieldCheck, Sun, Trash2, Upload } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/database/db';
import { useSettings, useWallets } from '@/hooks/useData';
import { settingsRepository, DEFAULT_SETTINGS } from '@/repositories/settingsRepository';
import { Textarea } from '@/components/ui/input';
import { THEMES, type ThemePreset } from '@/lib/themes';
import {
  backupFileName, buildBackup, buildTransactionsCsv, clearAllData, csvFileName, describeCounts, inspectBackup, restoreBackup, shareOrDownload, type BackupCheck,
} from '@/services/backupService';
import { PageHeader } from '@/components/PageHeader';
import { Card, SectionTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/input';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { useFeedback } from '@/components/Feedback';
import { cn } from '@/lib/utils';

const APP_VERSION = '1.2.0';

export default function SettingsPage() {
  const settings = useSettings();
  const wallets = useWallets();
  const { toast, confirm } = useFeedback();
  const fileRef = useRef<HTMLInputElement>(null);
  const [check, setCheck] = useState<BackupCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const counts = useLiveQuery(async () => ({ tx: await db.transactions.count(), debts: await db.debts.count(), cats: await db.categories.count() }), []);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, []);

  const exportJson = async () => {
    try {
      const b = await buildBackup();
      const how = await shareOrDownload(backupFileName(), JSON.stringify(b, null, 2), 'application/json');
      await settingsRepository.set('lastBackupAt', Date.now());
      toast(how === 'shared' ? 'Backup ready' : 'Backup downloaded');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Export failed', 'error');
    }
  };

  const exportCsv = async () => {
    try {
      await shareOrDownload(csvFileName(), await buildTransactionsCsv(), 'text/csv');
      toast('CSV exported');
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Export failed', 'error');
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setCheck(await inspectBackup(await file.text()));
    if (fileRef.current) fileRef.current.value = '';
  };

  const doRestore = async (mode: 'replace' | 'merge') => {
    if (!check?.backup) return;
    const ok = await confirm(
      mode === 'replace'
        ? { title: 'Replace all data?', message: 'Everything currently in MyHisab on this device will be deleted and replaced by this backup.', confirmText: 'Replace', destructive: true }
        : { title: 'Merge backup?', message: 'Records from the backup are added. Records that already exist (same ID) are updated, not duplicated.', confirmText: 'Merge' },
    );
    if (!ok) return;
    setBusy(true);
    try {
      await restoreBackup(check.backup, mode);
      toast('Backup restored');
      setCheck(null);
    } catch (e) {
      toast(`Restore failed: ${(e as Error).message}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Clear all data?',
      message: 'Every transaction, debt, contact and custom category on this device will be deleted. Default wallets and categories will be recreated. Export a backup first if you might need it.',
      confirmText: 'Delete everything', destructive: true, typeToConfirm: 'DELETE',
    });
    if (!ok) return;
    await clearAllData();
    toast('All data cleared');
  };

  const last = settings.lastBackupAt ? new Date(settings.lastBackupAt) : null;
  const dark = THEMES.filter((t) => t.mode === 'dark');
  const light = THEMES.filter((t) => t.mode === 'light');

  return (
    <>
      <PageHeader title="Settings" back="/profile" />

      <SectionTitle><span id="appearance" className="scroll-mt-24">Appearance</span></SectionTitle>
      <Card className="shadow-card">
        <p className="mb-2 flex items-center gap-1.5 text-[13px] font-medium text-muted"><Moon className="size-3.5" /> Dark themes</p>
        <div className="grid grid-cols-2 gap-2">{dark.map((t) => <ThemeTile key={t.id} t={t} active={settings.theme === t.id} />)}</div>
        <p className="mb-2 mt-4 flex items-center gap-1.5 text-[13px] font-medium text-muted"><Sun className="size-3.5" /> Light themes</p>
        <div className="grid grid-cols-2 gap-2">{light.map((t) => <ThemeTile key={t.id} t={t} active={settings.theme === t.id} />)}</div>
        <p className="mb-2 mt-4 text-[13px] font-medium text-muted">Contrast</p>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-elevated p-1">
          {(['standard', 'high'] as const).map((c) => (
            <button key={c} onClick={() => settingsRepository.set('contrast', c)} className={cn('h-9 rounded-lg text-[14px] font-semibold capitalize', settings.contrast === c ? 'bg-card text-fg shadow' : 'text-muted')}>{c}</button>
          ))}
        </div>
      </Card>

      <SectionTitle>General</SectionTitle>
      <Card className="space-y-4 shadow-card">
        <div className="flex items-center justify-between">
          <span className="text-[15px]">Currency</span>
          <span className="text-[15px] font-semibold">BDT (৳)</span>
        </div>
        <div>
          <p className="mb-1.5 text-[15px]">Default wallet</p>
          <NativeSelect value={settings.defaultWalletId} onChange={(e) => settingsRepository.set('defaultWalletId', e.target.value)}>
            {wallets?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </NativeSelect>
        </div>
      </Card>

      <SectionTitle><span id="reminders" className="scroll-mt-24">Reminders & messages</span></SectionTitle>
      <Card className="space-y-4 shadow-card">
        <div>
          <p className="mb-1.5 text-[15px]">Extra alert before a due date</p>
          <NativeSelect value={String(settings.reminderDaysBefore)} onChange={(e) => settingsRepository.set('reminderDaysBefore', Number(e.target.value))}>
            {[0, 1, 2, 3, 7].map((d) => <option key={d} value={d}>{d === 0 ? 'Only on the day' : `${d} day${d > 1 ? 's' : ''} before`}</option>)}
          </NativeSelect>
          <p className="mt-1.5 text-[12px] text-muted">Used for “Add to Calendar” and for what counts as “coming up”.</p>
        </div>
        <TemplateField label="Asking someone to pay you back" value={settings.askTemplate} onSave={(v) => settingsRepository.set('askTemplate', v)} fallback={DEFAULT_SETTINGS.askTemplate} />
        <TemplateField label="Message to someone you owe" value={settings.oweTemplate} onSave={(v) => settingsRepository.set('oweTemplate', v)} fallback={DEFAULT_SETTINGS.oweTemplate} />
        <p className="text-[12px] text-muted">Placeholders: <b>{'{name}'}</b> first name, <b>{'{amount}'}</b> amount due, <b>{'{due}'}</b> due date, <b>{'{me}'}</b> your name.</p>
      </Card>

      <SectionTitle><span id="backup" className="scroll-mt-24">Backup & restore</span></SectionTitle>
      <Card className="shadow-card">
        <div className={cn('mb-4 flex gap-3 rounded-xl p-3 text-[13px]', last ? 'bg-primary/10 text-primary' : 'bg-amber-500/10 text-amber-500')}>
          <ShieldCheck className="size-5 shrink-0" />
          <p>
            {last ? `Last backup: ${last.toLocaleDateString()} ${last.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.` : 'You have never backed up.'} Your data is stored only on this device — export a backup weekly and save it to Files or iCloud Drive.
          </p>
        </div>
        <div className="space-y-2">
          <Button className="w-full" onClick={exportJson}><FileJson /> Export full backup (JSON)</Button>
          <Button variant="secondary" className="w-full" onClick={exportCsv}><FileSpreadsheet /> Export transactions (CSV)</Button>
          <Button variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}><Upload /> Restore from backup</Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <div className="mt-4">
          <p className="mb-1.5 text-[13px] text-muted">Remind me to back up every</p>
          <NativeSelect value={String(settings.backupReminderDays)} onChange={(e) => settingsRepository.set('backupReminderDays', Number(e.target.value))}>
            {[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
          </NativeSelect>
        </div>
      </Card>

      <SectionTitle><span id="about" className="scroll-mt-24">About</span></SectionTitle>
      <Card className="space-y-2 text-[14px] shadow-card">
        <Row label="App">MyHisab v{APP_VERSION}</Row>
        <Row label="Storage">IndexedDB (on this device)</Row>
        <Row label="Persistent storage">{persisted == null ? 'Unknown' : persisted ? 'Granted' : 'Not granted'}</Row>
        <Row label="Records">{counts ? `${counts.tx} transactions · ${counts.debts} debts` : '—'}</Row>
        <p className="flex gap-1.5 pt-1 text-[12px] text-muted"><Info className="mt-0.5 size-3.5 shrink-0" /> Works offline once installed. On iPhone: Safari → Share → Add to Home Screen.</p>
      </Card>

      <SectionTitle>Danger zone</SectionTitle>
      <Button variant="secondary" className="w-full text-expense" onClick={clearAll}><Trash2 /> Clear all data</Button>

      <Sheet open={!!check} onOpenChange={(o) => !o && setCheck(null)}>
        {check && (
          <SheetContent title={check.ok ? 'Backup looks good' : 'Backup has problems'}>
            <div className="space-y-3 pb-2 text-[14px]">
              {check.backup && (
                <div className="rounded-xl bg-elevated p-3">
                  <p className="font-medium">Made {new Date(check.backup.exportedAt).toLocaleString()}</p>
                  {check.counts && <p className="mt-1 text-muted">{describeCounts(check.counts)}</p>}
                  {!!check.alreadyPresent && <p className="mt-1 text-muted">{check.alreadyPresent} transaction(s) already exist on this device — merging will update them, not duplicate.</p>}
                </div>
              )}
              {check.errors.length > 0 && (
                <ul className="list-disc space-y-1 rounded-xl bg-expense/10 p-3 pl-7 text-expense">
                  {check.errors.map((e) => <li key={e}>{e}</li>)}
                </ul>
              )}
              {check.ok ? (
                <div className="grid gap-2 pt-1">
                  <Button variant="destructive" disabled={busy} onClick={() => doRestore('replace')}><Download /> Replace all data</Button>
                  <Button variant="secondary" disabled={busy} onClick={() => doRestore('merge')}>Merge into existing data</Button>
                </div>
              ) : (
                <p className="text-muted">Nothing was changed. Pick a valid MyHisab backup file.</p>
              )}
            </div>
          </SheetContent>
        )}
      </Sheet>
    </>
  );
}

function TemplateField({ label, value, onSave, fallback }: { label: string; value: string; onSave: (v: string) => void; fallback: string }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  const dirty = v !== value;
  return (
    <div>
      <p className="mb-1.5 text-[15px]">{label}</p>
      <Textarea value={v} onChange={(e) => setV(e.target.value)} className="min-h-[96px] text-[15px]" maxLength={600} />
      <div className="mt-1.5 flex justify-between">
        <button className="text-[13px] text-muted" onClick={() => { setV(fallback); onSave(fallback); }}>Reset</button>
        {dirty && <button className="text-[13px] font-semibold text-primary" onClick={() => onSave(v.trim() || fallback)}>Save message</button>}
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3"><span className="text-muted">{label}</span><span className="text-right">{children}</span></div>;
}

function ThemeTile({ t, active }: { t: ThemePreset; active: boolean }) {
  return (
    <button onClick={() => settingsRepository.set('theme', t.id)} className={cn('relative overflow-hidden rounded-xl p-2.5 text-left ring-2', active ? 'ring-primary' : 'ring-transparent')} style={{ background: t.bg }} aria-pressed={active}>
      <div className="rounded-lg p-2" style={{ background: t.card }}>
        <div className="h-1.5 w-10 rounded-full" style={{ background: t.fg, opacity: 0.8 }} />
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="h-4 w-8 rounded-full" style={{ background: t.primary }} />
          <span className="h-1.5 w-6 rounded-full" style={{ background: t.fg, opacity: 0.35 }} />
        </div>
      </div>
      <p className="mt-2 text-[12px] font-semibold" style={{ color: t.fg }}>{t.name}</p>
      {active && <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full" style={{ background: t.primary }}><Check className="size-3" style={{ color: t.bg }} /></span>}
    </button>
  );
}
