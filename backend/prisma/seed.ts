/**
 * Демо маалымат: ноутбук сатуучу дүкөндүн кардарлар базасы.
 * Эскертүү: бардык маалыматты өчүрүп, кайра түзөт. Production'до SEED_FORCE=1 болбосо иштебейт.
 */
import { PrismaClient, type ActivityType, type Prisma, type Role, type StageKind } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

/** Бардык демо аккаунттар бир сырсөз менен кирет (login барагындагы тез кирүү баскычтары ушуну колдонот) */
const DEMO_PASSWORD = 'Demo2026!';
const DAY = 86_400_000;
const NOW = new Date();

// Кайталануучу кокус сандар (ар бир seed бирдей натыйжа берет)
let seed = 20261212;
const rand = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
function weighted<T>(items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [item, w] of items) {
    r -= w;
    if (r <= 0) return item;
  }
  return items[items.length - 1][0];
}
const som = (n: number) => n * 100;

const FIRST_M = ['Азамат', 'Бакыт', 'Нурлан', 'Эрлан', 'Тимур', 'Айбек', 'Данияр', 'Улан', 'Мирлан', 'Талант', 'Жыргалбек', 'Самат', 'Бекжан', 'Адилет', 'Эмир', 'Бактыбек', 'Кубаныч', 'Нурсултан', 'Алмаз', 'Руслан'];
const FIRST_F = ['Айгерим', 'Бегимай', 'Жылдыз', 'Нургүл', 'Айпери', 'Мээрим', 'Чолпон', 'Асель', 'Каныкей', 'Айзат', 'Гүлзат', 'Динара', 'Элнура', 'Нуриза', 'Акмарал', 'Сезим'];
const LAST = ['Асанов', 'Токтогулов', 'Мамытов', 'Жумабеков', 'Сыдыков', 'Абдыраев', 'Осмонов', 'Бейшеналиев', 'Кадыров', 'Турдубаев', 'Эсенов', 'Акматов', 'Байызбеков', 'Ташиев', 'Рысбеков', 'Жолдошев', 'Султанов', 'Иманалиев', 'Мусаев', 'Шамшиев'];
const PREFIXES = ['700', '701', '702', '705', '707', '709', '550', '551', '555', '557', '770', '772', '775', '777', '220', '222', '500', '505', '999'];

const LAPTOPS: [string, number][] = [
  ['Lenovo IdeaPad Slim 3 15 (i5-12450H, 16/512)', 54900],
  ['Lenovo IdeaPad Gaming 3 (Ryzen 5 7535HS, RTX 3050)', 69900],
  ['Lenovo ThinkPad E14 Gen 5 (i5-1335U, 16/512)', 72000],
  ['Lenovo Legion 5 (Ryzen 7 7745HX, RTX 4060)', 124900],
  ['HP 15s (Ryzen 5 5500U, 8/512)', 39900],
  ['HP Pavilion 15 (i5-1335U, 16/512)', 58900],
  ['HP Victus 15 (i5-12450H, RTX 3050)', 67500],
  ['ASUS Vivobook 15 (i3-1215U, 8/256)', 32900],
  ['ASUS Vivobook 16X (i5-12500H, 16/512)', 56000],
  ['ASUS TUF Gaming F15 (i5-12500H, RTX 4050)', 84900],
  ['ASUS ROG Strix G16 (i7-13650HX, RTX 4060)', 139000],
  ['Acer Aspire 3 (i3-N305, 8/256)', 27900],
  ['Acer Aspire 5 (i5-1335U, 16/512)', 49900],
  ['Acer Nitro V 15 (i5-13420H, RTX 4050)', 79900],
  ['Apple MacBook Air 13 M2 (8/256)', 89900],
  ['Apple MacBook Air 13 M3 (16/512)', 124000],
  ['Apple MacBook Pro 14 M3 Pro (18/512)', 189000],
  ['MSI Modern 15 (i5-1235U, 8/512)', 44900],
  ['MSI Thin GF63 (i5-12450H, RTX 4050)', 74900],
  ['Huawei MateBook D 15 (i5-1155G7, 8/512)', 47900],
  ['Dell Inspiron 15 3520 (i5-1235U, 8/512)', 46500],
  ['Колдонулган ThinkPad T480 (i5-8350U, 8/256)', 21000],
];

const PURPOSES = ['Окуу', 'Иш / офис', 'Оюндар', 'Дизайн / монтаж', 'Программалоо'];
const CITIES = ['Бишкек', 'Бишкек', 'Бишкек', 'Бишкек', 'Кант', 'Токмок', 'Кара-Балта', 'Ош', 'Башка'];
const PAYMENTS = ['Накталай', 'Карта', 'Мбанк QR', 'O!Деньги', 'Насыя'];
const LOST_REASONS = ['Баасы кымбат', 'Башка дүкөндөн алды', 'Жооп бербей калды', 'Азырынча керек эмес', 'Насыяга ылайык келген жок', 'Керектүү модель жок болду'];
const NOTES = [
  'Окуу үчүн арзаныраак ноутбук издеп жатат',
  'Видео монтаж үчүн, 16 ГБ эстутум сурады',
  'Ата-энеси менен келем деди',
  'Насыяга алууну ойлонуп жатат, айлык төлөмдү сурады',
  'Instagram\'дагы постту көрүп жазды',
  'Оюн үчүн RTX видеокарта керек',
  'MacBook жана Windows ортосунда тандай албай жатат',
  'Кепилдик мөөнөтүн сурады',
];
const TASK_TITLES: Record<string, string[]> = {
  phone: ['Кайра чалуу', 'Баасын айтып чалуу', 'Насыянын шарттарын айтуу'],
  message: ['Сүрөттөрүн WhatsApp\'ка жөнөтүү', 'Мүнөздөмөлөрүн жазып жиберүү', 'Жаңы келген моделдерди жөнөтүү'],
  meeting: ['Дүкөнгө келет — ноутбукту көрсөтүү', 'Жолугушуу: моделдерди салыштыруу'],
  other: ['Кампадан модель бар-жогун текшерүү', 'Жеткирүүнү уюштуруу'],
};

async function main() {
  // Seed базадагынын баарын өчүрөт: жергиликтүү базадан башкасында (Neon ж.б.) иштебейт
  const host = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? '').hostname;
    } catch {
      return '';
    }
  })();
  const local = ['localhost', '127.0.0.1', '::1'].includes(host);
  if ((process.env.NODE_ENV === 'production' || !local) && process.env.SEED_FORCE !== '1') {
    throw new Error(`Seed жергиликтүү базада гана иштейт (азыркы база: ${host || 'белгисиз'}). Чын эле керек болсо, SEED_FORCE=1 коюңуз`);
  }
  const t0 = Date.now();
  console.log('Эски маалымат өчүрүлүүдө...');
  await prisma.activity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.purchase.deleteMany();
  await prisma.cashMovement.deleteMany();
  await prisma.cashShift.deleteMany();
  await prisma.client.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.customField.deleteMany();
  await prisma.taskType.deleteMany();
  await prisma.leadSource.deleteMany();
  await prisma.pipelineStage.deleteMany();
  await prisma.pipeline.deleteMany();
  await prisma.reportPage.deleteMany();
  await prisma.user.deleteMany();
  await prisma.setting.deleteMany();

  console.log('Жөндөөлөр...');
  await prisma.setting.create({ data: { id: 1, companyName: 'Paidalan Techno', phone: '+996 555 123 456', address: 'Бишкек ш.', autoAssign: true } });

  const stageDefs: [string, string, StageKind][] = [
    ['Жаңы кардар', '#5170FF', 'OPEN'],
    ['Иштелүүдө', '#14B8A6', 'OPEN'],
    ['Байланышылды', '#0EA5E9', 'OPEN'],
    ['Кызыгып жатат', '#8B5CF6', 'OPEN'],
    ['Дүкөнгө келет', '#F59E0B', 'OPEN'],
    ['Сатылды', '#1F7A4D', 'WON'],
    ['Баш тартты', '#8A2A2A', 'LOST'],
  ];
  const corpStageDefs: [string, string, StageKind][] = [
    ['Жаңы заявка', '#5170FF', 'OPEN'],
    ['Коммерциялык сунуш', '#0EA5E9', 'OPEN'],
    ['Келишим', '#F59E0B', 'OPEN'],
    ['Сатылды', '#1F7A4D', 'WON'],
    ['Баш тартты', '#8A2A2A', 'LOST'],
  ];
  /** Воронканы этаптары менен түзөт */
  async function makePipeline(name: string, color: string, sortOrder: number, defs: [string, string, StageKind][]) {
    const pipeline = await prisma.pipeline.create({ data: { name, color, sortOrder } });
    const list = [];
    for (const [i, [n, c, kind]] of defs.entries()) {
      const openState = kind !== 'OPEN' ? 'PROCESS' : i === 0 ? 'NEW' : i === 1 ? 'WORK' : 'PROCESS';
      list.push(await prisma.pipelineStage.create({ data: { pipelineId: pipeline.id, name: n, color: c, kind, openState, sortOrder: i } }));
    }
    return { pipeline, open: list.filter((x) => x.kind === 'OPEN'), won: list.find((x) => x.kind === 'WON')!, lost: list.find((x) => x.kind === 'LOST')! };
  }
  const mainPipe = await makePipeline('Ноутбук сатуу', '#5170FF', 0, stageDefs);
  const corpPipe = await makePipeline('Корпоративдик буйрутмалар', '#8B5CF6', 1, corpStageDefs);

  const sourceDefs: [string, string, number][] = [
    ['Instagram', '#E1306C', 35],
    ['WhatsApp', '#25D366', 25],
    ['TikTok', '#141A33', 12],
    ['Телефон чалуу', '#5170FF', 10],
    ['Дүкөнгө өзү келди', '#F59E0B', 10],
    ['Тааныштар аркылуу', '#8B5CF6', 8],
  ];
  const sources = [];
  for (const [i, [name, color]] of sourceDefs.entries()) sources.push(await prisma.leadSource.create({ data: { name, color, sortOrder: i } }));
  const sourceWeights = sources.map((s, i) => [s, sourceDefs[i][2]] as const);

  const typeDefs: [string, string][] = [
    ['Чалуу', 'phone'],
    ["WhatsApp'ка жазуу", 'message'],
    ['Жолугушуу', 'meeting'],
    ['Башка', 'other'],
  ];
  const taskTypes = [];
  for (const [i, [name, icon]] of typeDefs.entries()) taskTypes.push(await prisma.taskType.create({ data: { name, icon, sortOrder: i } }));

  const fBudget = await prisma.customField.create({ data: { label: 'Каражаты', type: 'MONEY', showInList: true, sortOrder: 0 } });
  const fModel = await prisma.customField.create({ data: { label: 'Кызыккан ноутбук', type: 'TEXT', showInList: true, sortOrder: 1 } });
  const fPurpose = await prisma.customField.create({ data: { label: 'Максаты', type: 'SELECT', options: PURPOSES, sortOrder: 2 } });
  const fCity = await prisma.customField.create({ data: { label: 'Шаары', type: 'SELECT', options: [...new Set(CITIES)], sortOrder: 3 } });
  const fCredit = await prisma.customField.create({ data: { label: 'Насыя керек', type: 'CHECKBOX', sortOrder: 4 } });

  // Үлгү отчет бети: Instagram'дан келген кардарлар гана
  await prisma.reportPage.create({
    data: {
      name: 'Instagram кардарлары',
      filters: { sourceId: sources[0].id },
      widgets: [
        { id: 'k1', type: 'kpi_newClients', size: 3 },
        { id: 'k2', type: 'kpi_sales', size: 3 },
        { id: 'k3', type: 'kpi_revenue', size: 3 },
        { id: 'k4', type: 'kpi_conversion', size: 3 },
        { id: 't1', type: 'trend_newClients', size: 8 },
        { id: 'f1', type: 'funnel', size: 4 },
        { id: 's1', type: 'sellers', size: 12 },
      ],
    },
  });

  console.log('Колдонуучулар...');
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const userDefs: [string, string, Role][] = [
    ['admin', 'Пайдалан Админ', 'ADMIN'],
    ['seller', 'Нурбек Сатуучу', 'SELLER'],
    ['seller2', 'Айзада Сатуучу', 'SELLER'],
    ['registrar', 'Эмил Каттоочу', 'REGISTRAR'],
  ];
  const users: Record<string, { id: string; name: string }> = {};
  for (const [i, [username, name, role]] of userDefs.entries()) {
    users[username] = await prisma.user.create({
      data: { username, name, role, passwordHash, isDemo: true, createdAt: new Date(NOW.getTime() - (200 - i) * DAY) },
    });
  }
  const sellers = [users.seller, users.seller2];

  console.log('Кардарлар...');
  const usedPhones = new Set<string>();
  const newPhone = () => {
    for (;;) {
      const p = `+996${pick(PREFIXES)}${String(randInt(0, 999999)).padStart(6, '0')}`;
      if (!usedPhones.has(p)) {
        usedPhones.add(p);
        return p;
      }
    }
  };

  const activities: Prisma.ActivityCreateManyInput[] = [];
  const tasks: Prisma.TaskCreateManyInput[] = [];
  const purchases: Prisma.PurchaseCreateManyInput[] = [];
  const act = (clientId: string, userId: string | null, type: ActivityType, at: Date, text?: string | null, data?: Prisma.InputJsonValue) =>
    activities.push({ clientId, userId, type, text: text ?? null, data, createdAt: at });

  const TOTAL = 190;
  let won = 0;
  for (let i = 0; i < TOTAL; i++) {
    // Акыркы күндөргө көбүрөөк кардар (жаңы кардарлар агымы өсүп жатат)
    const ageDays = Math.floor(Math.pow(rand(), 1.6) * 120);
    const createdAt = new Date(NOW.getTime() - ageDays * DAY - randInt(0, 10) * 3_600_000);
    const female = rand() < 0.42;
    const last = pick(LAST);
    const name = `${female ? pick(FIRST_F) : pick(FIRST_M)} ${female ? `${last}а` : last}`;
    const source = weighted(sourceWeights);
    const createdBy = rand() < 0.7 ? users.registrar : pick(sellers);
    const owner = ageDays <= 2 && rand() < 0.35 ? null : createdBy.id !== users.registrar.id ? createdBy : pick(sellers);
    // ~12% — компаниялардын (корпоративдик) заказдары
    const pipe = rand() < 0.12 ? corpPipe : mainPipe;
    const openStages = pipe.open;
    const wonStage = pipe.won;
    const lostStage = pipe.lost;
    const [modelName, modelPrice] = pick(LAPTOPS);
    const budget = Math.round((modelPrice * (0.85 + rand() * 0.35)) / 1000) * 1000;

    // Натыйжа: эски кардарлардын көбү жабылган
    let outcome: 'open' | 'won' | 'lost' = 'open';
    if (owner && ageDays > 5) outcome = weighted([['won', 38], ['lost', 27], ['open', ageDays > 45 ? 8 : 35]] as const);
    else if (owner && ageDays > 1) outcome = weighted([['won', 10], ['open', 90]] as const);

    const closeAt = new Date(Math.min(NOW.getTime() - 3_600_000, createdAt.getTime() + randInt(1, 14) * DAY));
    const openStage = owner ? openStages[Math.min(openStages.length - 1, randInt(ageDays > 3 ? 1 : 0, openStages.length - 1))] : openStages[0];
    const stage = outcome === 'won' ? wonStage : outcome === 'lost' ? lostStage : openStage;
    const stageChangedAt = outcome === 'open' ? new Date(Math.min(NOW.getTime(), createdAt.getTime() + randInt(0, 3) * DAY)) : closeAt;

    const fields: Record<string, string | number | boolean> = {};
    if (rand() < 0.85) fields[fBudget.id] = som(budget);
    if (rand() < 0.7) fields[fModel.id] = modelName.split(' (')[0];
    if (rand() < 0.8) fields[fPurpose.id] = pick(PURPOSES);
    fields[fCity.id] = pick(CITIES);
    if (rand() < 0.3) fields[fCredit.id] = true;

    const client = await prisma.client.create({
      data: {
        name,
        phone: newPhone(),
        phone2: rand() < 0.08 ? newPhone() : null,
        sourceId: source.id,
        stageId: stage.id,
        ownerId: owner?.id ?? null,
        createdById: createdBy.id,
        fields,
        note: rand() < 0.4 ? pick(NOTES) : null,
        lostReason: outcome === 'lost' ? pick(LOST_REASONS) : null,
        stageChangedAt,
        wonAt: outcome === 'won' ? closeAt : null,
        createdAt,
        updatedAt: stageChangedAt,
      },
    });

    act(client.id, createdBy.id, 'CREATED', createdAt, null, { source: source.name, stage: openStages[0].name });
    if (owner && owner.id !== createdBy.id) act(client.id, null, 'ASSIGNED', new Date(createdAt.getTime() + 60_000), null, { owner: owner.name });
    if (stage.id !== openStages[0].id) {
      act(client.id, owner?.id ?? null, 'STAGE_CHANGED', stageChangedAt, outcome === 'lost' ? client.lostReason : null, {
        from: openStages[0].name,
        to: stage.name,
        fromColor: openStages[0].color,
        toColor: stage.color,
      });
    }
    if (client.note && owner) act(client.id, owner.id, 'NOTE', new Date(createdAt.getTime() + 2 * 3_600_000), client.note);

    if (outcome === 'won' && owner) {
      won++;
      const [product, price] = rand() < 0.6 ? [modelName, modelPrice] : pick(LAPTOPS);
      const amount = som(Math.round((price * (0.95 + rand() * 0.08)) / 100) * 100);
      purchases.push({ clientId: client.id, sellerId: owner.id, product, amount, paymentMethod: pick(PAYMENTS), purchasedAt: closeAt, createdAt: closeAt });
      act(client.id, owner.id, 'PURCHASE', closeAt, product, { amount });
      // Кээ бир кардарлар кайра сатып алат (мисалы, балдарына)
      if (rand() < 0.07) {
        const later = new Date(Math.min(NOW.getTime() - 3_600_000, closeAt.getTime() + randInt(10, 40) * DAY));
        const [p2, pr2] = pick(LAPTOPS);
        purchases.push({ clientId: client.id, sellerId: owner.id, product: p2, amount: som(pr2), paymentMethod: pick(PAYMENTS), purchasedAt: later, createdAt: later });
        act(client.id, owner.id, 'PURCHASE', later, p2, { amount: som(pr2) });
      }
    }

    // Задачалар: аткарылгандар тарыхта, ачык кардарларга — кийинки кадам
    if (owner) {
      const doneCount = outcome === 'open' ? randInt(0, 2) : randInt(1, 3);
      for (let k = 0; k < doneCount; k++) {
        const type = pick(taskTypes);
        const dueAt = new Date(Math.min(NOW.getTime() - 3_600_000, createdAt.getTime() + (k + 1) * randInt(4, 30) * 3_600_000));
        tasks.push({ clientId: client.id, typeId: type.id, title: pick(TASK_TITLES[type.icon]), dueAt, assigneeId: owner.id, createdById: owner.id, doneAt: dueAt, result: rand() < 0.5 ? 'Сүйлөштүк, ойлонуп көрөт' : null, createdAt });
        act(client.id, owner.id, 'TASK_DONE', dueAt, tasks[tasks.length - 1].title);
      }
      if (outcome === 'open') {
        const type = pick(taskTypes);
        // -3 күндөн +5 күнгө чейин: айрымдарынын мөөнөтү өтүп кеткен
        const dueAt = new Date(startOfToday().getTime() + randInt(-3, 5) * DAY + randInt(9, 18) * 3_600_000);
        tasks.push({ clientId: client.id, typeId: type.id, title: pick(TASK_TITLES[type.icon]), dueAt, assigneeId: owner.id, createdById: owner.id, createdAt: stageChangedAt });
        act(client.id, owner.id, 'TASK_CREATED', stageChangedAt, tasks[tasks.length - 1].title, { dueAt: dueAt.toISOString() });
      }
    }
  }

  // База: ар бир кардар менен сүйлөшүүнүн жыйынтыгы
  console.log('Сүйлөшүүлөр...');
  const SAID: Record<string, string[]> = {
    NO_ANSWER: ['', 'Эки жолу чалдым, көтөрбөдү', 'Телефону өчүк'],
    THINKING: ['Аялы менен кеңешип көрөт', 'Башка дүкөндөр менен салыштырып жатат', 'Баасы бир аз кымбат экен деди'],
    CALL_LATER: ['Айлык алганда чал деди', 'Азыр жумушта, кечинде чалуу керек'],
    WILL_COME: ['Ишембиде келип көрөм деди', 'Эртең түштөн кийин келет'],
  };
  const open = await prisma.client.findMany({ where: { stage: { kind: 'OPEN' }, ownerId: { not: null } }, select: { id: true, ownerId: true, createdAt: true } });
  for (const c of open) {
    if (rand() < 0.2) continue;
    const outcome = weighted([['NO_ANSWER', 25], ['THINKING', 35], ['CALL_LATER', 20], ['WILL_COME', 20]] as const);
    const at = new Date(c.createdAt.getTime() + rand() * (NOW.getTime() - c.createdAt.getTime()));
    activities.push({ clientId: c.id, userId: c.ownerId, type: 'CONTACT', outcome, text: pick(SAID[outcome]) || null, createdAt: at });
    await prisma.client.update({ where: { id: c.id }, data: { lastOutcome: outcome, lastContactAt: at } });
  }

  await prisma.purchase.createMany({ data: purchases });
  await prisma.task.createMany({ data: tasks });
  await prisma.activity.createMany({ data: activities });

  console.log(`\nДаяр (${((Date.now() - t0) / 1000).toFixed(1)} сек):`);
  console.log(`  ${TOTAL} кардар, ${won} сатылды, ${purchases.length} сатып алуу, ${tasks.length} тапшырма, ${activities.length} тарых жазуусу`);
  console.log(`\nСыноо аккаунттары (сырсөз бардыгына: ${DEMO_PASSWORD}):`);
  for (const [username, , role] of userDefs) console.log(`  ${role.padEnd(10)} ${username}`);
}

function startOfToday() {
  // Бишкек убактысы (UTC+6) боюнча бүгүнкү күндүн башы
  const offset = 6 * 3_600_000;
  return new Date(Math.floor((NOW.getTime() + offset) / DAY) * DAY - offset);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
