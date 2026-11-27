import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';
export const COOKIE = 'tki_session';
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export async function currentAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: hash(token) }, include: { admin: true } });
  if (!session || session.expiresAt < new Date()) { if (session) await db.session.delete({ where: { id: session.id } }); return null; }
  return { admin: session.admin, session };
}
export function newToken() { return randomBytes(32).toString('base64url'); }
