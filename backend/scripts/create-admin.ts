/**
 * Жаңы ADMIN колдонуучусун түзөт (production'до биринчи кирүү үчүн).
 * Колдонуу:
 *   ADMIN_USERNAME=baiel ADMIN_NAME="Байэл" ADMIN_PASSWORD='...' npm run create-admin
 * Сырсөз берилбесе, кокус сырсөз түзүлүп, экранга бир жолу чыгат.
 * База бош болсо, баштапкы этаптар, булактар жана тапшырма түрлөрү да кошулат
 * (кийин Жөндөөлөрдөн өзгөртүлөт).
 */
import 'dotenv/config';
import { randomBytes } from 'crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** Этап, булак же тапшырма түрү такыр жок болсо гана баштапкы маанилерди кошот. */
async function ensureDefaults() {
  if ((await prisma.pipelineStage.count()) === 0) {
    const pipeline = (await prisma.pipeline.findFirst()) ?? (await prisma.pipeline.create({ data: { name: 'Ноутбук сатуу' } }));
    const stages = [
      ['Жаңы кардар', '#5170FF', 'OPEN'],
      ['Иштелүүдө', '#14B8A6', 'OPEN'],
      ['Байланышылды', '#0EA5E9', 'OPEN'],
      ['Кызыгып жатат', '#8B5CF6', 'OPEN'],
      ['Дүкөнгө келет', '#F59E0B', 'OPEN'],
      ['Сатылды', '#1F7A4D', 'WON'],
      ['Баш тартты', '#8A2A2A', 'LOST'],
    ] as const;
    await prisma.pipelineStage.createMany({ data: stages.map(([name, color, kind], i) => ({ pipelineId: pipeline.id, name, color, kind, sortOrder: i })) });
    console.log('Баштапкы этаптар кошулду');
  }
  if ((await prisma.leadSource.count()) === 0) {
    const sources = [
      ['Instagram', '#E1306C'],
      ['WhatsApp', '#25D366'],
      ['TikTok', '#141A33'],
      ['Телефон чалуу', '#5170FF'],
      ['Дүкөнгө өзү келди', '#F59E0B'],
      ['Тааныштар аркылуу', '#8B5CF6'],
    ];
    await prisma.leadSource.createMany({ data: sources.map(([name, color], i) => ({ name, color, sortOrder: i })) });
    console.log('Баштапкы булактар кошулду');
  }
  if ((await prisma.taskType.count()) === 0) {
    const types = [
      ['Чалуу', 'phone'],
      ["WhatsApp'ка жазуу", 'message'],
      ['Жолугушуу', 'meeting'],
      ['Башка', 'other'],
    ];
    await prisma.taskType.createMany({ data: types.map(([name, icon], i) => ({ name, icon, sortOrder: i })) });
    console.log('Баштапкы тапшырма түрлөрү кошулду');
  }
}

async function main() {
  const username = (process.env.ADMIN_USERNAME ?? '').trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? 'Дүкөн ээси').trim();
  if (!/^[a-z0-9._]{3,50}$/.test(username)) {
    throw new Error('ADMIN_USERNAME талап кылынат: латын тамгалары, цифралар, «.», «_» (3–50 белги)');
  }
  const generated = !process.env.ADMIN_PASSWORD;
  const password = process.env.ADMIN_PASSWORD ?? randomBytes(12).toString('base64url');
  if (password.length < 10) throw new Error('Сырсөз кеминде 10 белги болушу керек');

  await prisma.setting.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
  await ensureDefaults();

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.upsert({
    where: { username },
    create: { username, name, role: 'ADMIN', passwordHash },
    update: { role: 'ADMIN', passwordHash, isActive: true, failedLoginCount: 0, lockedUntil: null, tokenVersion: { increment: 1 } },
  });
  // Башкы админ жок болсо (жаңы база), ушул админ башкы болот
  if ((await prisma.user.count({ where: { isOwner: true } })) === 0) {
    await prisma.user.update({ where: { id: user.id }, data: { isOwner: true } });
    console.log('Бул админ башкы админ (ээси) болуп белгиленди');
  }
  await prisma.auditLog.create({ data: { action: 'script.createAdmin', entity: 'User', entityId: user.id, data: { username } } });

  console.log(`ADMIN даяр: ${username}`);
  if (generated) console.log(`Убактылуу сырсөз (бир жолу көрсөтүлөт): ${password}`);
}

main()
  .catch((e) => {
    console.error(e.message ?? e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
