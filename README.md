# MyHisab — Personal Finance & Debt Manager

A fast, offline-first personal finance app built for iPhone (Safari → Add to Home Screen). It also works on desktop and tablets. All data stays on your device in IndexedDB. There is no server and no account.

## What's new in v1.2

- **Reminders** (Profile → Reminders): debts with a due date show up automatically, alongside your own reminders for bills and payments. These can repeat monthly or yearly.
- **Add to Calendar**: creates an iPhone Calendar event with alerts at 9:00 on the day and a set number of days before. Calendar delivers the notification even when MyHisab is closed.
- **Ask for money / message**: a ready-made message you can edit before sending, via SMS, WhatsApp, the share sheet or copy. You can change the default wording in Settings → Reminders & messages, using placeholders for the name, amount, due date and your name.
- **"Coming up" card** on Home, and a count of overdue and due-today items on the Home Screen app icon (iOS 16.4+ when installed).
- Reminders are included in backups. The database upgrades to v3 without changing any existing data.

## What's new in v1.1

- **New navigation**: Home · Transactions · Add · People · Profile.
- **People**: save contacts with a phone number, photo, description and notes. Each person has a page showing lent, borrowed, still to receive and still to pay, plus their debts, repayments and every transaction.
- **Searchable person picker** in the Add form. You can pick a saved person or add a new one without leaving the form.
- **Local profile** (name, optional photo and email). It is stored on this device only and is not an online account.
- **Profile hub** that links to Wallets, Debts, Income & expenses, Categories, Reports, Backup, Theme, Settings and About.
- **Reorganised Home**: greeting, balance with wallets, quick actions, this month's summary, debts, recent transactions and a 6-month chart.
- Deleting a person who has records **archives** them instead, so their history is never lost. Renaming a person updates the name on their past records.
- The database upgrades from v1 to v2 automatically and keeps all existing data. Older v1 backup files still restore.

## Features

- **Three wallets**: Cash, Bank and bKash. Each has an opening balance, a live balance and its own history. You can transfer between wallets, and transfers never count as income or expense.
- **Transactions**: Income, Expense, Transportation, Money Lent, Money Borrowed, Repayment Received, Repayment Made and Wallet Transfer. You can add, edit and delete them, and every delete asks for confirmation first.
- **Debt management**: Track money you lent and money you borrowed. A debt can be repaid in several parts or in full, and outstanding balances are worked out automatically. Each debt is shown as Active, Partially paid or Paid, with overdue due dates flagged. You can also see the full history with each person.
- **Categories**: Expense, Income and Debt/Loan sections come with defaults. You can add your own categories with an icon and colour, one level of subcategories, and deactivate, reactivate or delete them. A deleted category that is still in use gets deactivated instead. Past transactions keep the category name they were recorded with.
- **Dashboard**: Shows total balance, this month's income and expenses, receivable and payable, wallet cards, a monthly summary and recent transactions.
- **Reports** (Recharts): A spending donut by category, income vs expense bars, a 12-month trend line and a debt overview. Reports can be filtered by month.
- **Search and filters**: Search by description, notes, category or person. Filter by date range, type, category, wallet or person.
- **Themes**: Four fixed dark themes (Midnight Green, OLED Black, Deep Teal, Violet Dusk) and three light ones (Daylight, Mint, Paper). Each has a Standard or High contrast option.
- **Backup**: Export everything to JSON and transactions to CSV. The iOS share sheet lets you save to Files or iCloud. When you restore, the file is checked first for its format, duplicate IDs and broken links. You can choose **Replace** or **Merge**; merge updates records by ID and never creates duplicates. The app reminds you to back up.
- **PWA**: Has a manifest, service worker, offline caching, standalone mode, safe-area support and app icons.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build
npm test           # calculation, CRUD, debt, category and backup tests
```

You need Node 18 or newer (20 is recommended).

## Deploy

- **Netlify**: Push the repo and import it. `netlify.toml` already sets the build (`npm run build`, publish `dist`) and the SPA redirect.
- **Vercel**: Import the repo. The framework preset is Vite and the output folder is `dist`. `vercel.json` handles SPA rewrites and service-worker caching.

## Install on iPhone

1. Open the deployed URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open MyHisab from the Home Screen. After the first load it works fully offline.

> Your data lives only on that device (and in that browser). Export a JSON backup regularly from **Settings → Backup & restore**.

## Money rules

All amounts are stored as **integer paisa** (৳1 = 100 paisa), so there are no floating-point errors. Every calculation is in `src/lib/finance.ts`:

| Type | Wallet | Receivable | Payable | Counts as |
|---|---|---|---|---|
| Income | + | | | income |
| Expense / Transportation | − | | | expense |
| Money lent | − | + | | — |
| Money borrowed | + | | + | — |
| Repayment received | + | − | | — |
| Repayment made | − | | − | — |
| Wallet transfer | − source / + destination | | | — |

Wallet balances come only from transactions. Debt balances come only from debts and their repayment rows. This keeps repayments from being counted twice.

## Architecture

```
src/
  database/      Dexie schema (wallets, categories, transactions, contacts, debts, debtPayments, settings) + seed
  repositories/  Read/write access per table (wallets, categories, contacts, debts, transactions, settings)
  services/      Multi-record operations in single IndexedDB transactions (transactionService), backup, zod validation
  lib/           Pure business logic (finance.ts, txTypes.ts), themes, utils
  hooks/         Live queries (dexie-react-hooks) + theme colours
  components/    shadcn-style UI primitives (components/ui) and app components
  pages/         Route screens (secondary pages are lazy-loaded)
  charts/        Recharts components (lazy-loaded with Reports)
  layouts/       App shell + bottom navigation
  types/         Shared TypeScript types
  utils/         Money, dates, ids
  styles/        Tailwind entry + theme CSS variables
tests/           Vitest + fake-indexeddb
```

## Moving to Expo later

`lib/`, `types/`, `utils/`, `services/validation.ts` and the money rules do not depend on React DOM. To move to Expo, keep these and swap the storage layer: replace Dexie in `database/` and `repositories/` with `expo-sqlite`. JSON backups are versioned (`app: "MyHisab", version: 1`), so a native app can import them.

## Tech

Vite, React, TypeScript, Tailwind CSS, shadcn/ui-style components (Radix Dialog + CVA), Lucide React, Dexie.js / IndexedDB, Recharts, React Router, vite-plugin-pwa and Zod.
