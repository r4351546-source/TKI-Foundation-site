import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { COOKIE, hash, newToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const ip = req.headers.get('x-real-ip')?.trim() || 'unknown';
  const ipHash = hash(ip);
  const attempt = await db.adminLoginAttempt.findUnique({ where: { ipHash } });
  if (attempt?.blockedUntil && attempt.blockedUntil > new Date()) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  let data: unknown;
  try { data = await req.json(); } catch { return NextResponse.json({ error: 'invalid' }, { status: 400 }); }
  if (!data || typeof data !== 'object' || !('password' in data) || typeof data.password !== 'string' || data.password.length > 200) {
    return NextResponse.json({ error: 'invalid' }, { status: 400 });
  }

  const admin = await db.admin.findFirst({ orderBy: { createdAt: 'asc' } });
  const valid = admin ? await bcrypt.compare(data.password, admin.passwordHash) : false;
  if (!admin || !valid) {
    await db.$executeRaw`
      INSERT INTO "AdminLoginAttempt" ("ipHash", "failedCount", "blockedUntil")
      VALUES (${ipHash}, 1, NULL)
      ON CONFLICT ("ipHash") DO UPDATE SET
        "failedCount" = CASE
          WHEN "AdminLoginAttempt"."blockedUntil" IS NOT NULL AND "AdminLoginAttempt"."blockedUntil" <= NOW() THEN 1
          ELSE "AdminLoginAttempt"."failedCount" + 1
        END,
        "blockedUntil" = CASE
          WHEN "AdminLoginAttempt"."blockedUntil" IS NOT NULL AND "AdminLoginAttempt"."blockedUntil" > NOW()
            THEN "AdminLoginAttempt"."blockedUntil"
          WHEN "AdminLoginAttempt"."blockedUntil" IS NOT NULL AND "AdminLoginAttempt"."blockedUntil" <= NOW()
            THEN NULL
          WHEN "AdminLoginAttempt"."failedCount" + 1 >= 2
            THEN NOW() + INTERVAL '10 minutes'
          ELSE NULL
        END
    `;
    const updatedAttempt = await db.adminLoginAttempt.findUnique({ where: { ipHash } });
    if (updatedAttempt?.blockedUntil && updatedAttempt.blockedUntil > new Date()) {
      return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
    }
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }

  await db.adminLoginAttempt.deleteMany({ where: { ipHash } });
  const token = newToken(), csrf = newToken();
  await db.session.create({ data: { tokenHash: hash(token), csrfToken: csrf, adminId: admin.id, expiresAt: new Date(Date.now() + 7 * 86400_000) } });
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 7 * 86400 });
  response.cookies.set('tki_csrf', csrf, { httpOnly: false, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: 7 * 86400 });
  return response;
}
