import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
try {
  const email = (process.env.ADMIN_EMAIL || 'admin@kores.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 12) throw new Error('Set ADMIN_PASSWORD in .env (at least 12 characters) before seeding.');
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({ where: { email }, update: {}, create: { name: process.env.ADMIN_NAME || 'KORES Administrator', email, passwordHash, role: 'ADMIN' } });
  console.log(`Admin ready: ${user.email}`);
} finally { await prisma.$disconnect(); }
