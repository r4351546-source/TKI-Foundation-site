# Розгортання на Vercel Hobby

Цей сайт використовує Next.js App Router та Prisma. Vercel автоматично визначає Next.js, збирає сайт через `npm run build` і запускає API-маршрути як Node.js Functions. Зберігайте записи новин та облікові дані адміністратора в зовнішній PostgreSQL, бо локальна файлова система функцій тимчасова.

## Перед початком

Hobby призначений для особистих некомерційних проєктів. Якщо сайт використовується комерційно, перевірте вимоги тарифу Vercel перед розгортанням. Ліміт виконання функції Hobby достатній для коротких API-запитів; проєкт не потребує фонових функцій чи планувальника.

## Налаштування

1. Створіть проєкт Vercel з Git-репозиторію. Framework preset: **Next.js**, build command: `npm run build`, install command: `npm ci`.
2. Створіть сумісну із Prisma зовнішню PostgreSQL-базу. Якщо провайдер пропонує pooled connection для runtime, використайте її для `DATABASE_URL`; тримайте окремий direct connection URL лише для міграцій за потреби провайдера.
3. Додайте змінні середовища у Vercel для Production (і Preview, якщо потрібно):
   - `DATABASE_URL` — PostgreSQL connection string з TLS та параметрами pooling від провайдера.
   - `SITE_URL` — канонічний HTTPS URL сайту, наприклад `https://your-project.vercel.app`.
   - `TKI_ADMIN_USERNAME` та `TKI_ADMIN_PASSWORD` — лише якщо створюєте адміністратора через CLI.
   - `GITHUB_TOKEN` — необов'язково; токен із read-доступом до публічних репозиторіїв збільшує API-ліміт GitHub.
4. Після першого успішного build застосуйте Prisma migrations до production database локально з production `DATABASE_URL`:

   ```sh
   npm run db:migrate
   ```

5. Створіть адміністратора один раз із захищеного локального термінала, використовуючи ті самі production credentials/database. Майстер вимагає пароль щонайменше з 14 символів; використовуйте довгу унікальну фразу, а не пароль із чату:

   ```sh
   npm run admin:create
   ```

6. Перезапустіть Production deployment, відкрийте сайт і перевірте сторінки проєктів та вхід до `/admin/login`.

## Нотатки

- Не додавайте `.env` чи production credentials до Git. Задайте їх у Project Settings → Environment Variables.
- Не запускайте міграції паралельно з кожним serverless cold start; застосовуйте їх окремим кроком перед релізом.
- Спроба входу зберігається в PostgreSQL: після двох хибних паролів IP блокується на 10 хвилин; успішний вхід скидає лічильник. Нова міграція створює потрібну таблицю.
- GitHub metadata кешується через `fetch` із 15-хвилинною revalidation; секретний `GITHUB_TOKEN` використовується лише на сервері.
- Перегляньте поточні [обмеження Hobby](https://vercel.com/docs/plans/hobby) і [налаштування середовища](https://vercel.com/docs/environment-variables): квоти та умови тарифу можуть змінюватися.
