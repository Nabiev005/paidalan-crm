# Деплой: Vercel + Neon (же Supabase)

Бул колдонмо Paidalan Techno CRM'ди (ноутбук дүкөнүнүн кардарлар базасы) интернетке чыгаруу кадамдарын көрсөтөт. Vercel'де бир долбоор жайгашат: `/api/*` суроолору Express backend'ке (serverless функция), калганы React frontend'ке кетет.

## 1. Маалымат базасын түзүү

### Neon (сунушталат)
1. https://neon.tech сайтында катталып, жаңы долбоор түзүңүз. Регион катары Европаны (Frankfurt) тандаңыз.
2. **Connection string** бөлүмүнөн эки URL алыңыз:
   - **Pooled** (`-pooler` деген сөз бар) → `DATABASE_URL`. Аягына `?sslmode=require&pgbouncer=true&connection_limit=1` кошуңуз.
   - **Direct** (pooler'сиз) → `DIRECT_URL`. Аягына `?sslmode=require` кошуңуз.

### Supabase
1. Жаңы долбоор түзүңүз: Project Settings → Database → Connection string.
2. **Transaction pooler** (6543-порт) → `DATABASE_URL`, аягына `?pgbouncer=true&connection_limit=1` кошуңуз.
3. **Session / Direct** (5432-порт) → `DIRECT_URL`.

> Prisma миграциялары `DIRECT_URL` аркылуу, ал эми колдонмонун суроолору pooled `DATABASE_URL` аркылуу жүрөт.

## 2. Кодду GitHub'га жүктөө

```bash
git init
git add .
git commit -m "Paidalan Techno CRM"
git remote add origin https://github.com/<аккаунт>/paidalan-crm.git
git push -u origin main
```

`.env` файлдары `.gitignore` аркылуу жабылган, алар GitHub'га түшпөйт. Муну `git status` менен текшериңиз.

## 3. Vercel'де долбоор түзүү

1. https://vercel.com → **Add New → Project** → GitHub репозиторийин тандаңыз.
2. **Root Directory**: репозиторийдин түбү (`./`) бойдон калсын. Framework Preset: **Other**.
3. Settings → General → **Node.js Version**: **22.x** тандаңыз (Vercel'де Node 18 жок, Node 20 эскирген).
4. Build буйруктарын өзгөртпөңүз, алар `vercel.json` ичинде жазылган:
   - install: backend жана frontend пакеттери орнотулат;
   - build: `prisma generate` → `prisma migrate deploy` (миграциялар автоматтык түрдө колдонулат) → frontend build;
   - output: `frontend/dist`.

## 4. Environment Variables

Vercel → Project → Settings → **Environment Variables** бөлүмүнө (Production жана Preview үчүн) кошуңуз:

| Өзгөрмө | Мааниси |
|---|---|
| `DATABASE_URL` | Pooled URL (1-кадам) |
| `DIRECT_URL` | Direct URL (1-кадам) |
| `JWT_ACCESS_SECRET` | `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | `openssl rand -hex 32` (башка маани) |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL` | `1d` |
| `JWT_REFRESH_TTL_REMEMBER` | `30d` |
| `CORS_ORIGIN` | `https://paidalan-crm.vercel.app` (өз доменди(лерди) үтүр менен) |
| `NODE_ENV` | `production` |
| `GOOGLE_CLIENT_ID` | Google менен кирүү үчүн (милдеттүү эмес, 5а-кадамды караңыз) |
| `ADMIN_EMAILS` | Google менен биринчи киргенде админ боло турган Gmail'дер, үтүр менен |
| `TELEGRAM_BOT_TOKEN` | @BotFather берген токен (күнүмдүк эсеп үчүн). Бош болсо, бот өчүк |

Андан кийин **Deploy** баскычын басыңыз. Өзгөрмө туура эмес болсо, `env.ts` катаны функциянын логуна жазат жана сервер башталбайт. Логду Vercel → Deployments → Functions бөлүмүнөн караңыз.

## 5. Биринчи администраторду түзүү

Продакшн базасына демо маалымат **киргизбеңиз**. Seed продакшнда атайын бөгөттөлгөн. Анын ордуна өзүңүздүн компьютериңизден админдин (ADMIN) аккаунтун түзүңүз:

```bash
cd backend
DATABASE_URL="<DIRECT_URL>" \
ADMIN_USERNAME="admin" \
ADMIN_NAME="Аты Жөнү" \
ADMIN_PASSWORD="<күчтүү сырсөз>" \
npm run create-admin
```

`ADMIN_PASSWORD` берилбесе, скрипт кокус сырсөз түзүп, аны экранга бир жолу гана чыгарат.

Андан кийин сайтка кирип, **Жөндөөлөр** бөлүмүндө:

1. **Компания**: дүкөндүн аты, телефону, дареги.
2. **Кадамдар**, **Булактар**, **Тапшырма түрлөрү**: база бош болсо, `create-admin` баштапкы маанилерди өзү кошот (Жаңы кардар → … → Сатылды / Баш тартты; Instagram, WhatsApp, TikTok…). Аларды өз иш тартибиңизге ылайыктаңыз.
3. **Кошумча талаалар** (керек болсо): «Каражаты», «Кызыккан ноутбук» ж.б.
4. Менюдагы **Колдонуучулар** бетинен сатуучуларды жана каттоочуларды кошуңуз.

## 5а. Google менен кирүү (милдеттүү эмес)

Кызматкерлер сырсөзсүз эле Gmail аккаунту менен кире алышат. Админ колдонуучуну кошкондо анын Gmail дарегин жазат. Тизмеде жок email менен эч ким кире албайт.

1. https://console.cloud.google.com → жаңы долбоор түзүңүз (мисалы, `paidalan-crm`).
2. **APIs & Services → OAuth consent screen** (же **Google Auth Platform → Branding**):
   - User type: **External**;
   - App name: `Paidalan Techno CRM`, support email жана developer email: өз Gmail'иңиз;
   - **Audience** бөлүмүндө **Publish app** басыңыз (In production). Болбосо Test users тизмесиндегилер гана кире алат.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**;
   - **Authorized JavaScript origins**: `https://paidalan-crm.vercel.app` жана `http://localhost:5173` (өз домен болсо, аны да);
   - Redirect URI'лер керек эмес.
4. Чыккан **Client ID**'ни (`...apps.googleusercontent.com`) Vercel'ге `GOOGLE_CLIENT_ID` катары коюңуз. Client secret керек эмес.
5. `ADMIN_EMAILS` өзгөрмөсүнө админ боло турган Gmail'ди жазыңыз. Ал адам биринчи жолу Google менен киргенде ADMIN болуп түзүлөт (AuditLog'ко жазылат). Мындан ары колдонуучуларды ал **Колдонуучулар** бетинен кошот.
6. Redeploy кылыңыз. Login барагында «Google менен кирүү» баскычы чыгат.

## 6. Демо аккаунттарды өчүрүү

Эгер базага демо маалымат киргизилген болсо (мисалы, сыноо үчүн `SEED_FORCE=1` менен), продакшнга чыгаардан мурун:

```bash
cd backend
DATABASE_URL="<DIRECT_URL>" npm run disable-demo
```

Скрипт иштеши үчүн базада жок дегенде бир активдүү, демо эмес ADMIN болушу керек. Болбосо, скрипт эч нерсе өзгөртпөйт, анткени ансыз системага эч ким кире албай калат. Скрипт демо колдонуучуларды өчүрөт, сырсөздөрүн кокус маанилерге алмаштырат жана ачык сессияларын жараксыз кылат.

## 7. Түнкү бэкап (GitHub Actions)

`.github/workflows/db-backup.yml` күн сайын Бишкек убактысы менен 03:00дө иштейт.

1. GitHub → репозиторий → Settings → Secrets and variables → **Actions** бөлүмүнө эки сыр кошуңуз:
   - `BACKUP_DATABASE_URL`: базанын **direct** URL'и;
   - `BACKUP_PASSPHRASE`: бэкапты шифрлөөчү узун сырсөз. Аны коопсуз жерде сактаңыз, ансыз бэкапты ачууга болбойт.
2. Actions → **Түнкү бэкап (шифрленген)** → **Run workflow** менен кол менен бир жолу иштетип, текшериңиз.
3. Бэкап `*.sql.gz.gpg` файлы болуп, 30 күн artifact катары сакталат. Репозиторий ачык (public) болгондуктан, файлды башкалар да жүктөп алышы мүмкүн. Бирок ал AES-256 менен шифрленген, ошондуктан сырсөзсүз ачылбайт: `BACKUP_PASSPHRASE` узун болсун (кеминде 20 белги).

**Түбөлүк сактоо.** GitHub artifact'ты эң көп дегенде 90 күн сактайт. Ошондуктан ар бир бэкап өзүнчө **жабык** репозиторийге да коммит болуп, `ЖЫЛ/АЙ/` папкаларына түшөт. Ал жерден эч качан өчпөйт. Бул үчүн:
   - GitHub'да жабык (Private) репозиторий түзүңүз, мисалы `paidalan-backups`;
   - ушул репозиторийге гана **Contents: Read and write** уруксаты бар fine-grained token түзүңүз;
   - негизги репозиторийдин Actions сырларына кошуңуз:
     - `BACKUP_REPO` = `Nabiev005/paidalan-backups`;
     - `BACKUP_REPO_TOKEN` = токен.

   Репозиторий ачык болуп калса, иш эч нерсе жазбай, ката менен токтойт. Токендин мөөнөтү бүткөндө жаңысын түзүп, сырды алмаштырыңыз.

Сырлар коюлбаса, иш ар түнү ката менен бүтөт. Actions бөлүмүндө кызыл ❌ көрүнсө, ушул сырларды текшериңиз.

Бэкаптан калыбына келтирүү:

Иштеп жаткан базанын үстүнө түз жазбаңыз. Адегенде Neon'до жаңы бош branch түзүп, бэкапты ошого жүктөңүз. Баары туура экенин текшергенден кийин, Vercel'деги `DATABASE_URL`/`DIRECT_URL`'ди ошол branch'ка алмаштырыңыз.

```bash
gpg --decrypt paidalan-YYYYMMDD-HHMMSS.sql.gz.gpg | gunzip | psql "<ЖАҢЫ_BRANCH_DIRECT_URL>"
```

Жергиликтүү бэкап: `BACKUP_PASSPHRASE=... DATABASE_URL=... backend/scripts/backup-db.sh`.

### Маалыматты коргоо

- **Башкы админ.** Базадагы эң биринчи админ «Башкы админ» (`User.isOwner`) болот. Аны өзүнөн башка эч ким (башка админ да) бөгөттөй, ролун түшүрө же сырсөзүн алмаштыра албайт.
- **Кирүүнү калыбына келтирүү.** Башкы админ сырсөзүн унутса, `create-admin` скрипти аны кайра коюп берет.
- **Кардарлар.** Өчүрүлгөн кардарлар базадан биротоло жоголбойт (soft delete). Ар бир өзгөртүү «Өзгөртүүлөр тарыхына» жазылат.
- **`db:seed`.** Ал базадагынын баарын өчүрөт, ошондуктан жергиликтүү базада гана иштейт. Neon сыяктуу сырткы базада иштебейт.

## 8. Өз домен

Vercel → Project → Settings → **Domains** → доменди кошуп, DNS жазууларын (A же CNAME) коюңуз. Андан кийин `CORS_ORIGIN` өзгөрмөсүнө жана Google Cloud'догу **Authorized JavaScript origins** тизмесине жаңы доменди кошуп, долбоорду кайра деплой кылыңыз.

## 9. Жаңыртуу

`main` бутагына `git push` кылганда Vercel автоматтык түрдө кайра курат. Схема өзгөргөндө:

```bash
cd backend
npx prisma migrate dev --name <өзгөртүүнүн_аты>   # жергиликтүү миграция түзүү
git add prisma/migrations && git commit && git push
```

Vercel build учурунда `prisma migrate deploy` жаңы миграцияны продакшн базасына өзү колдонот.

`20261213103713_pipelines_menu_reports` миграциясы бир нече сатуу жолун, менюну, башкы беттин бөлүктөрун жана эсеп беттерин кошот. Бар маалымат сакталат: мурунку кадамдардын баары «Ноутбук сатуу» деген биринчи сатуу жолуна өтөт, кардарлар ордунда калат.

## Белгилүү чектөөлөр

- **Rate limit** серверлин функциянын эсинде сакталат. Vercel бир нече инстанс иштеткенде, чек ар бир инстанска өзүнчө эсептелет. Катуураак коргоо керек болсо, Vercel Firewall'дун rate limit эрежесин кошуңуз.
- Жергиликтүү Node.js 18 менен шайкеш болуш үчүн Prisma 5.22 колдонулат. Ал Vercel'деги Node 22де да иштейт. Prisma'ны жаңыртуу милдеттүү эмес.
- **bcrypt** ордуна `bcryptjs` колдонулат. Алгоритм бирдей, бирок пакет таза JS'те жазылган, ошондуктан serverless'те компиляция көйгөйү жок.
- Функциянын максималдуу убактысы 60 секунд (`vercel.json`). Excel экспорту чоң көлөмдө ушул чектен ашпашы керек.
