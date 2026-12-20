# Paidalan Techno CRM

Бишкектеги (Кыргызстан) ноутбук дүкөнү үчүн кардарлар базасы.  **Бишкек**. Колдонуучу кыргызча жазат: жоопторду, отчетторду жана коммит билдирүүлөрүн кыргызча жазыңыз.

## Стек
- **backend/**: Node + Express + TypeScript (tsx), Prisma 5.22, PostgreSQL, Zod.
- **frontend/**: React 18 + Vite, Recharts, lucide-react, i18next.
- **api/index.ts**: Vercel функциясы, `backend/src/app` Express тиркемесин экспорттойт.
- Түпкү `tsconfig.json` Vercel'дин `api/` функциясын `strict` режимде текшерүү үчүн гана керек.

## Буйруктар
```
# Жергиликтүү база (embedded-postgres, порт 54329, логин/сырсөз postgres/postgres)
cd .localdb && node start.mjs

cd backend && npm run dev        # API, порт 4000 (tsx watch)
cd frontend && npm run dev       # Vite, порт 5173
cd backend && npx tsc --noEmit && npx vitest run
cd frontend && npx tsc --noEmit && npx vitest run && npm run build
cd backend && npm run db:seed    # демо маалымат (базадагынын баарын жаңыдан түзөт!)
cd backend && npm run create-admin   # ADMIN_USERNAME=... (сырсөз берилбесе, кокус сырсөз чыгат)
cd backend && npm run disable-demo
```
- Колдонуучу өз dev серверлерин (4000, 5173) иштетип отурат: аларды өчүрбөңүз.
- Демо аккаунттар (`admin`, `seller1`, `seller2`, `registrar`) жергиликтүү базада гана бар. Баарынын сырсөзү бирдей: `Demo2026!`.
- Google менен кирүү: `POST /api/auth/google` (`credential` = Google ID-токени, сервер `google-auth-library` менен текшерет). Колдонуучу `User.email` боюнча табылат; тизмеде жок email кире албайт. `ADMIN_EMAILS`'теги email биринчи киргенде ADMIN болуп түзүлөт. `GET /api/auth/config` login барагына `googleClientId` берет (бош болсо, баскыч жашырылат). Админ колдонуучуну email менен кошсо, сырсөз милдеттүү эмес.
- Кирүү `POST /api/auth/login` аркылуу `{username, password}` менен болот. Жооп `accessToken` берет, аны `Authorization: Bearer ...` башында жөнөтөсүз. Cookie колдонулбайт.

## Ролдор жана беттер
- Ролдор: ADMIN, SELLER (сатуучу), REGISTRAR (каттоочу). Уруксаттар `backend/src/config/permissions.ts` жана frontend'деги `usePermissions` аркылуу текшерилет.
- Беттер: башкы бет, сатуу жолдору (канбан), кардарлар, база (`/base`), смена (`/cash`), тапшырмалар, эсеп (`/summary`), талдоо, колдонуучулар, жөндөөлөр, эсеп беттери (`/r/:id`), лендинг/колдонмо.
- Админ өзү жөндөйт:
  - **сатуу жолдору** (`Pipeline`), ар биринин өз кадамдары (`PipelineStage.pipelineId`);
  - **менюну** (`Setting.menu`): аты, ирети, жашыруу, ролдор. Менюдан жашырылган бетти шилтеме аркылуу да ачууга болбойт;
  - **башкы беттин бөлүктөрүн** (`Setting.dashboard`, `backend/src/config/layout.ts`, `frontend/src/components/widgets/`);
  - **эсеп беттерин** (`ReportPage`): өз чыпкалары (`pipelineId`, `sourceId`, `ownerId`) жана өз бөлүктөрү.

- **База**: сүйлөшүүнүн жыйынтыгы `Activity` (`type = CONTACT`, `outcome`, `text` = кардар эмне деди) катары сакталат, акыркысы `Client.lastOutcome`'до. Көрсөтүлгөн абал (`baseStatus`) адегенде кадамдан чыгат (WON = сатылды, LOST = албай койду), андан кийин `lastOutcome`'дон.
- **Кардардын абалы** («Кардарлар» бети): «карала элек» (биринчи ачык кадамда, сүйлөшүү жазылган эмес), «процессте» (калган ачыктар), «сатылды», «баш тартты». Эреже бир жерде: `untouchedWhere` (`client.service.ts`), эсеп да ошону колдонот.
- **Смена** (код жана дарек боюнча `cash`): ар бир кызматкерде өзүнчө, бир адамда бир гана ачык `CashShift` болот (базадагы `CashShift_one_open_per_user` индекси).
  - Сатуучу сменасын ачмайынча эч нерсе өзгөртө албайт: `middleware/requireShift.ts`, ката `shift.required`. Кардарды же тапшырманы өзгөрткөн жаңы маршрут кошсоңуз, ага да `requireShift` коюңуз. Админге жана каттоочуга тийбейт. Frontend'де `useShift().ensure(...)` адегенде сменаны ачтырып, анан аракетти улантат.
  - Бүгүнкү сатуу аны жазган кызматкердин сменасына `Purchase.shiftId` аркылуу байланат; админ өз сменасыз жазса, сатуучунукуна. Кассага накталай гана кошулат (`utils/payment.ts`: `payment.cash` текстин өзгөртсөңүз, `CASH_LABELS`'ти да өзгөртүңүз). Жабылган сменанын эсеби (`totals`) өзгөрбөйт.
  - Админ ким канча иштегенин көрөт (`/cash/active`, `/cash/hours`) жана башканын сменасын жаба алат.
- **Эсеп** (`/summary`) кадамдар боюнча гана (клиенттин талабы): ага графиктерди кайра кошпоңуз.
- Менюга жаңы бет кошкондо `layout.ts` менен `useMenu.ts`'ти бирге өзгөртүңүз (`LOCKED_PAGES` / `LOCKED`: ошол ролдордон жашырылбаган беттер).

## Спецификациянын эрежелери (бузбаңыз)
- Акча базада тыйын менен, `Int` түрүндө сакталат. Ал эми UI'да сом менен көрсөтүлөт (`utils/format.ts`).
- Ар бир өзгөртүү `AuditLog`'ко жазылат (`utils/audit.ts`). Бири-бирине байланышкан өзгөртүүлөр `prisma.$transaction` ичинде аткарылат. Өчүрүү soft delete аркылуу болот.
- Бардык маршруттар Zod менен текшерилет. Каталар колдонуучунун тилинде кайтарылат (`backend/src/i18n/index.ts`, тил `Accept-Language` башынан алынат).
- `env.ts` бардык өзгөрмөлөрдү Zod менен текшерет. `.env` git'ке кирбейт.
- Helmet жана CORS колдонулат: CORS үчүн `CORS_ORIGIN`'де үтүр менен бөлүнгөн тизме гана уруксат. Rate limit бар, `/api/auth` үчүн катуураак.
- Түстөр `frontend/src/styles/tokens.css`'теги токендер аркылуу гана берилет (`#fff` сыяктуу түстөрдү түз жазбаңыз). Караңгы режим `:root[data-theme='dark']` блогунда жазылган. Тема `hooks/useTheme.ts` менен башкарылат: колдонуучу тандабаса, системанын режими колдонулат. Бет ак болуп "жаркылдабашы" үчүн `index.html` теманы React'ке чейин коёт. Бренд түсү текст катары колдонулса, `--color-brand-text` жазылат. Админ тандаган өтө караңгы түстөр `onDark()` аркылуу берилет. "Айнек" стили (жарым тунук карталар, фондогу көк жарык, бренд градиенти) өзүнчө `styles/glass.css` файлында турат.
- UI'дагы бардык тексттер `frontend/src/i18n/locales/ky.json` жана `ru.json` файлдарында турат. Эки файлдын ачкычтары бирдей болушу керек. Көптүк формалары (`_one/_few/_many/_other`) орусча гана болот.

## Кыргызча терминдер (орусча кирме сөз колдонбоңуз)
| Орусча | Кыргызча |
|---|---|
| Воронка | Сатуу жолу / сатуу жолдору |
| Этап | Кадам («баскыч» эмес: ал «кнопка» дегенди билдирет) |
| Задача | Тапшырма |
| Конверсия | Сатып алуу үлүшү |
| Отчет | Эсеп (эсеп бети) |
| Анализ | Талдоо |
| Регистратор | Каттоочу |
| Сумма | Баасы / акча |
| Дата | Күнү |
| Журнал (audit) | Өзгөртүүлөр тарыхы |
| Орточо чек | Орточо сатуу |
| Блок/виджет | Бөлүк |
| Карточка | Карта |
| Демо | Сыноо |
| Заказ | Буйрутма |
| Смена | Смена («нөөмөт» эмес: клиент ушул сөздү колдонот) |
| Приход / расход | Кирим / чыгым |

Ушул сөздөр атайын калтырылды: система, логин, меню, админ, смена, процесс, аккаунт, телефон, модель, браузер, сервер, айлардын кыскача аттары («Янв», «Фев»…).

## Деплой (продакшн)
- GitHub: https://github.com/Nabiev005/paidalan-crm, `main` бутагы. Vercel ар бир пушта өзү деплой кылат.
- Vercel: долбоордун аты `paidalan-crm`, дареги https://paidalan-crm.vercel.app.
  - `vercel-build` буйругу `prisma generate`, андан кийин `prisma migrate deploy`, анан frontend'дин build'ин иштетет.
- База: Neon PostgreSQL, `eu-central-1` (Франкфурт). Ушул себептен Vercel'деги Function Region'ду Франкфурт (fra1) кылуу сунушталат.
- Vercel'деги өзгөрмөлөр:
  - `DATABASE_URL`: pooled дарек (`-pooler`), аягында `&pgbouncer=true&connection_limit=1`;
  - `DIRECT_URL`: түз дарек;
  - `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`;
  - `CORS_ORIGIN`;
  - `NODE_ENV=production`;
  - `GOOGLE_CLIENT_ID` (Google Cloud → OAuth client ID, Web application; origins: `https://paidalan-crm.vercel.app`, `http://localhost:5173`);
  - `ADMIN_EMAILS=kgtube004@gmail.com`.

  Даректерде `channel_binding=require` болбошу керек. Сырсөздөр Vercel'де гана сакталат: аларды бул файлга, коддун ичине же коммиттерге жазбаңыз.
- Башкы админ (`User.isOwner`, эң биринчи админ): аны өзүнөн башка эч ким өзгөртө албайт (`user.ownerProtected`). `db:seed` жергиликтүү базада гана иштейт (`SEED_FORCE=1` болбосо). Түнкү шифрленген бэкап `.github/workflows/db-backup.yml` аркылуу алынат, ал үчүн GitHub'да `BACKUP_DATABASE_URL` жана `BACKUP_PASSPHRASE` сырлары коюлушу керек. `BACKUP_REPO` жана `BACKUP_REPO_TOKEN` сырлары коюлса, ар бир бэкап жабык репозиторийге коммит болуп, түбөлүк сакталат.
- Продакшн базада демо маалымат жок. Биринчи админ (`admin`) 2026-12-13'тө `create-admin` скрипти менен түзүлгөн.
- Бул компьютерде GitHub'га кирүү жөндөлгөн эмес: HTTPS кирүү маалыматы жок, SSH ачкыч жок, `gh` жок. Ошондуктан `git push` буйругун колдонуучу өзү иштетет.
- Домен: https://paidalan.com (Vercel аркылуу). Google Search Console үчүн `index.html`'де `google-site-verification` мета-теги, `public/robots.txt` жана `public/sitemap.xml` бар.
- Толук нускама: `DEPLOYMENT.md`.
