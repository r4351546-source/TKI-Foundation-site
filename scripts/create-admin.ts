import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const io = createInterface({ input, output });
async function main() {
try {
  const username = (process.env.TKI_ADMIN_USERNAME || (await io.question('Admin username: '))).trim();
  const password = process.env.TKI_ADMIN_PASSWORD || await io.question('Admin password (minimum 14 characters): ');
  if (!/^[a-zA-Z0-9_-]{3,40}$/.test(username) || password.length < 14) throw new Error('Invalid username or password length.');
  const db = new PrismaClient();
  await db.admin.upsert({ where: { username }, update: { passwordHash: await bcrypt.hash(password, 12) }, create: { username, passwordHash: await bcrypt.hash(password, 12) } });
  await db.$disconnect();
  console.log('Admin account saved.');
} finally { io.close(); }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : 'Admin setup failed.'); process.exitCode = 1; });
