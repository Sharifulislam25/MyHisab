import { db } from '@/database/db';
import type { Profile } from '@/types';

export const profileRepository = {
  get(): Promise<Profile | undefined> {
    return db.profiles.get('me');
  },
  async save(p: { name: string; email: string; avatar: string }): Promise<void> {
    const name = p.name.trim();
    if (!name) throw new Error('Please enter your name');
    const email = p.email.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('That email doesn’t look right');
    const cur = await db.profiles.get('me');
    const t = Date.now();
    await db.profiles.put({ id: 'me', name: name.slice(0, 60), email, avatar: p.avatar, createdAt: cur?.createdAt ?? t, updatedAt: t });
  },
};
