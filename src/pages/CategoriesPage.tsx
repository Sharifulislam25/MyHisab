import { useMemo, useState } from 'react';
import { Plus, Pencil, Power, Trash2, CornerDownRight } from 'lucide-react';
import type { Category, CategoryKind } from '@/types';
import { useCategories } from '@/hooks/useData';
import { PageHeader } from '@/components/PageHeader';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';
import { FieldError, Input, Label, NativeSelect } from '@/components/ui/input';
import { COLOR_CHOICES, ICON_CHOICES, Icon, IconBadge } from '@/components/Icon';
import { useFeedback } from '@/components/Feedback';
import { categoryRepository } from '@/repositories/categoryRepository';
import { ValidationError } from '@/services/validation';
import { cn } from '@/lib/utils';

const TABS: { kind: CategoryKind; label: string }[] = [
  { kind: 'expense', label: 'Expense' },
  { kind: 'income', label: 'Income' },
  { kind: 'debt', label: 'Debt / Loan' },
];

interface Draft { id?: string; name: string; icon: string; color: string; parentId: string | null }

export default function CategoriesPage() {
  const [kind, setKind] = useState<CategoryKind>('expense');
  const cats = useCategories();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { confirm, toast } = useFeedback();

  const { active, inactive, parents } = useMemo(() => {
    const list = (cats ?? []).filter((c) => c.kind === kind);
    const top = list.filter((c) => !c.parentId);
    const tree = (filter: (c: Category) => boolean) =>
      top.filter((p) => filter(p) || list.some((ch) => ch.parentId === p.id && filter(ch))).map((p) => ({ parent: p, children: list.filter((ch) => ch.parentId === p.id && filter(ch)) }));
    return {
      active: tree((c) => c.isActive).map((g) => ({ ...g, parentShown: g.parent.isActive })),
      inactive: list.filter((c) => !c.isActive),
      parents: top.filter((p) => p.isActive),
    };
  }, [cats, kind]);

  const openNew = (parentId: string | null = null) => {
    setErrors({});
    const parent = parentId ? cats?.find((c) => c.id === parentId) : undefined;
    setDraft({ name: '', icon: parent?.icon ?? 'Tag', color: parent?.color ?? COLOR_CHOICES[(cats?.length ?? 0) % COLOR_CHOICES.length], parentId });
  };
  const openEdit = (c: Category) => {
    setErrors({});
    setDraft({ id: c.id, name: c.name, icon: c.icon, color: c.color, parentId: c.parentId });
  };

  const save = async () => {
    if (!draft) return;
    try {
      const input = { name: draft.name, kind, icon: draft.icon, color: draft.color, parentId: draft.parentId };
      if (draft.id) await categoryRepository.update(draft.id, input);
      else await categoryRepository.create(input);
      toast(draft.id ? 'Category updated' : 'Category created');
      setDraft(null);
    } catch (e) {
      if (e instanceof ValidationError) setErrors(e.fields);
      else setErrors({ name: (e as Error).message });
    }
  };

  const toggle = async (c: Category) => {
    if (c.isActive) {
      const ok = await confirm({ title: `Deactivate “${c.name}”?`, message: 'It will be hidden when adding transactions. Past transactions keep this category. You can reactivate it any time.', confirmText: 'Deactivate' });
      if (!ok) return;
    }
    if (!c.isActive && c.parentId) {
      const parent = cats?.find((p) => p.id === c.parentId);
      if (parent && !parent.isActive) await categoryRepository.setActive(parent.id, true);
    }
    await categoryRepository.setActive(c.id, !c.isActive);
    toast(c.isActive ? 'Deactivated' : 'Reactivated');
    setDraft(null);
  };

  const remove = async (c: Category) => {
    const used = await categoryRepository.usageCount(c.id);
    const ok = await confirm({
      title: `Delete “${c.name}”?`,
      message: used > 0 ? `${used} transaction(s) use this category, so it will be deactivated instead of deleted to keep your history intact.` : 'This category and any subcategories will be removed permanently.',
      confirmText: used > 0 ? 'Deactivate' : 'Delete',
      destructive: used === 0,
    });
    if (!ok) return;
    const res = await categoryRepository.remove(c.id);
    toast(res === 'deleted' ? 'Category deleted' : 'Category deactivated (in use)');
    setDraft(null);
  };

  const editing = draft?.id ? cats?.find((c) => c.id === draft.id) : undefined;
  const hasChildren = !!editing && !!cats?.some((c) => c.parentId === editing.id);

  return (
    <>
      <PageHeader title="Categories" back action={<Button size="sm" onClick={() => openNew()}><Plus /> New</Button>} />
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1">
        {TABS.map((t) => (
          <button key={t.kind} onClick={() => setKind(t.kind)} className={cn('h-9 rounded-xl text-[13px] font-semibold', kind === t.kind ? 'bg-primary text-primary-foreground' : 'text-muted')}>{t.label}</button>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {active.map(({ parent, children, parentShown }) => (
          <div key={parent.id} className="overflow-hidden rounded-2xl bg-card shadow-card">
            {parentShown && (
              <div className="flex items-center gap-3 px-4 py-3">
                <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => openEdit(parent)}>
                  <IconBadge name={parent.icon} color={parent.color} />
                  <span className="truncate text-[15px] font-medium">{parent.name}</span>
                  {parent.isDefault && <Badge>Default</Badge>}
                </button>
                <button onClick={() => openNew(parent.id)} className="rounded-full p-2 text-muted active:bg-white/10" aria-label={`Add subcategory to ${parent.name}`}><Plus className="size-4" /></button>
              </div>
            )}
            {children.map((ch) => (
              <button key={ch.id} onClick={() => openEdit(ch)} className="flex w-full items-center gap-3 border-t border-border/50 py-2.5 pl-8 pr-4 text-left">
                <CornerDownRight className="size-4 text-muted" />
                <IconBadge name={ch.icon} color={ch.color} size={30} />
                <span className="truncate text-[14px]">{ch.name}</span>
              </button>
            ))}
          </div>
        ))}
      </div>

      {inactive.length > 0 && (
        <>
          <h2 className="mb-2 mt-6 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted">Inactive</h2>
          <div className="divide-y divide-border/50 overflow-hidden rounded-2xl bg-card">
            {inactive.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3 opacity-70">
                <IconBadge name={c.icon} color={c.color} size={34} />
                <span className="flex-1 truncate text-[14px]">{c.name}</span>
                <Button size="sm" variant="secondary" onClick={() => toggle(c)}>Reactivate</Button>
              </div>
            ))}
          </div>
        </>
      )}

      <Sheet open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        {draft && (
          <SheetContent title={draft.id ? 'Edit category' : draft.parentId ? 'New subcategory' : 'New category'}>
            <div className="space-y-4 pb-2">
              <div className="flex items-center gap-3">
                <IconBadge name={draft.icon} color={draft.color} size={52} />
                <div className="flex-1">
                  <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Category name" maxLength={40} autoCapitalize="words" />
                </div>
              </div>
              <FieldError>{errors.name}</FieldError>

              <div>
                <Label>Parent</Label>
                <NativeSelect value={draft.parentId ?? ''} disabled={hasChildren} onChange={(e) => setDraft({ ...draft, parentId: e.target.value || null })}>
                  <option value="">None (top-level)</option>
                  {parents.filter((p) => p.id !== draft.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </NativeSelect>
                {hasChildren && <p className="mt-1 text-[12px] text-muted">Has subcategories, so it stays top-level.</p>}
              </div>

              <div>
                <Label>Colour</Label>
                <div className="grid grid-cols-9 gap-2">
                  {COLOR_CHOICES.map((col) => (
                    <button key={col} onClick={() => setDraft({ ...draft, color: col })} className={cn('aspect-square rounded-full ring-offset-2 ring-offset-card', draft.color === col && 'ring-2 ring-fg')} style={{ background: col }} aria-label={`Colour ${col}`} />
                  ))}
                </div>
              </div>

              <div>
                <Label>Icon</Label>
                <div className="grid grid-cols-7 gap-2">
                  {ICON_CHOICES.map((name) => (
                    <button key={name} onClick={() => setDraft({ ...draft, icon: name })} className={cn('flex aspect-square items-center justify-center rounded-xl bg-elevated', draft.icon === name && 'ring-2 ring-primary')} style={draft.icon === name ? { color: draft.color } : undefined} aria-label={name}>
                      <Icon name={name} className="size-5" />
                    </button>
                  ))}
                </div>
              </div>

              <Button className="w-full" onClick={save}>{draft.id ? 'Save' : 'Create'}</Button>
              {editing && (
                <div className="grid grid-cols-2 gap-3">
                  <Button variant="secondary" onClick={() => toggle(editing)}><Power /> {editing.isActive ? 'Deactivate' : 'Reactivate'}</Button>
                  <Button variant="secondary" className="text-expense" onClick={() => remove(editing)}><Trash2 /> Delete</Button>
                </div>
              )}
              {editing && <p className="flex items-center gap-1 text-[12px] text-muted"><Pencil className="size-3" /> Renaming won’t change past transactions — they keep their original label.</p>}
            </div>
          </SheetContent>
        )}
      </Sheet>
    </>
  );
}
