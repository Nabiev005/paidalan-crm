/**
 * Seed түзгөн демо аккаунттарды (isDemo = true) өчүрөт жана алардын сессияларын жокко чыгарат.
 * Тарых (заказдар, аудит) сакталат — аккаунт өчүрүлбөйт, бөгөттөлөт.
 * Колдонуу: npm run disable-demo
 * Өчүрүүдөн мурун жок дегенде бир демо эмес ADMIN бар экени текшерилет.
 */
import 'dotenv/config';
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const realOwner = await prisma.user.findFirst({ where: { role: 'ADMIN', isDemo: false, isActive: true } });
  if (!realOwner) {
    throw new Error('Демо эмес активдүү ADMIN жок. Адегенде `npm run create-admin` менен өзүңүздүн аккаунтуңузду түзүңүз.');
  }

  const demo = await prisma.user.findMany({ where: { isDemo: true, isActive: true } });
  if (!demo.length) {
    console.log('Активдүү демо аккаунт жок.');
    return;
  }

  for (const u of demo) {
    // Сырсөз кокус мааниге алмашат, токендер жараксыз болот
    const passwordHash = await bcrypt.hash(randomBytes(24).toString('hex'), 12);
    await prisma.user.update({
      where: { id: u.id },
      data: { isActive: false, passwordHash, tokenVersion: { increment: 1 } },
    });
    await prisma.auditLog.create({ data: { action: 'script.disableDemo', entity: 'User', entityId: u.id, data: { username: u.username } } });
    console.log(`Өчүрүлдү: ${u.username} (${u.role})`);
  }
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
