import { db } from '@/database/db';
import type { Category, CategoryKind } from '@/types';
import { uuid } from '@/utils/id';
import { categoryInputSchema, fieldErrors, ValidationError, type CategoryInput } from '@/services/validation';

function validate(input: CategoryInput): CategoryInput {
  const r = categoryInputSchema.safeParse(input);
  if (!r.success) throw new ValidationError(fieldErrors(r.error));
  return r.data;
}

export const categoryRepository = {
  list(): Promise<Category[]> {
    return db.categories.orderBy('order').toArray();
  },
  listByKind(kind: CategoryKind) {
    return db.categories.where('kind').equals(kind).sortBy('order');
  },
  get(id: string) {
    return db.categories.get(id);
  },

  async create(input: CategoryInput): Promise<Category> {
    const v = validate(input);
    return db.transaction('rw', db.categories, async () => {
      if (v.parentId) {
        const parent = await db.categories.get(v.parentId);
        if (!parent) throw new Error('Parent category not found');
        if (parent.parentId) throw new Error('Subcategories can only be one level deep');
        if (parent.kind !== v.kind) throw new Error('Parent must be in the same section');
      }
      const siblings = await db.categories.where('kind').equals(v.kind).toArray();
      if (siblings.some((c) => c.name.toLowerCase() === v.name.toLowerCase() && c.parentId === v.parentId)) {
        throw new ValidationError({ name: 'A category with this name already exists here' });
      }
      const t = Date.now();
      const cat: Category = { id: uuid(), ...v, isActive: true, isDefault: false, order: siblings.length ? Math.max(...siblings.map((s) => s.order)) + 1 : 0, createdAt: t, updatedAt: t };
      await db.categories.add(cat);
      return cat;
    });
  },

  async update(id: string, input: CategoryInput): Promise<void> {
    const v = validate(input);
    await db.transaction('rw', db.categories, async () => {
      const cur = await db.categories.get(id);
      if (!cur) throw new Error('Category not found');
      if (v.parentId === id) throw new Error('A category cannot be its own parent');
      if (v.parentId) {
        const parent = await db.categories.get(v.parentId);
        if (!parent || parent.parentId) throw new Error('Choose a top-level parent');
        const children = await db.categories.where('parentId').equals(id).count();
        if (children > 0) throw new Error('This category has subcategories, so it must stay top-level');
      }
      await db.categories.update(id, { name: v.name, icon: v.icon, color: v.color, parentId: v.parentId, kind: cur.kind, updatedAt: Date.now() });
    });
  },

  /** Deactivating keeps all historical transactions intact (they hold a snapshot of name/icon/colour). */
  async setActive(id: string, isActive: boolean): Promise<void> {
    await db.transaction('rw', db.categories, async () => {
      const t = Date.now();
      await db.categories.update(id, { isActive, updatedAt: t });
      // children follow the parent when deactivated
      if (!isActive) {
        const kids = await db.categories.where('parentId').equals(id).toArray();
        await Promise.all(kids.map((k) => db.categories.update(k.id, { isActive: false, updatedAt: t })));
      }
    });
  },

  async usageCount(id: string): Promise<number> {
    return db.transactions.where('categoryId').equals(id).count();
  },

  /**
   * Deletes a category only if nothing references it. If transactions use it, it is
   * deactivated instead so history is preserved. Returns what happened.
   */
  async remove(id: string): Promise<'deleted' | 'deactivated'> {
    return db.transaction('rw', db.categories, db.transactions, async () => {
      const used = await db.transactions.where('categoryId').equals(id).count();
      const kids = await db.categories.where('parentId').equals(id).toArray();
      let kidsUsed = 0;
      for (const k of kids) kidsUsed += await db.transactions.where('categoryId').equals(k.id).count();
      if (used > 0 || kidsUsed > 0) {
        const t = Date.now();
        await db.categories.update(id, { isActive: false, updatedAt: t });
        for (const k of kids) await db.categories.update(k.id, { isActive: false, updatedAt: t });
        return 'deactivated';
      }
      await db.categories.bulkDelete([id, ...kids.map((k) => k.id)]);
      return 'deleted';
    });
  },
};
