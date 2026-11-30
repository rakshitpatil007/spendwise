# SpendWise – AI Expense & Budget Tracker

**SpendWise** is a modern, responsive dark-fintech web application for tracking personal income and expenses, managing monthly and category-wise budgets with proactive alerts, viewing analytics charts, generating statistical AI spending insights, and exporting CSV financial reports.

Built as a clean, beginner-friendly vanilla web application using **HTML5**, **CSS3**, **JavaScript**, **Chart.js**, **Lucide Icons**, and **Supabase** (with an automatic **Demo Mode** powered by `localStorage` when Supabase credentials are not configured).

---

## Features

1. **Dashboard Overview**
   - Total Income, Total Expenses, Current Balance (all-time net), and Monthly Budget progress card.
   - Automatic budget alert banners when spending reaches **80%+ (Warning)** or **100%+ (Exceeded)**.
   - 6-Month Income vs. Expenses bar chart (Chart.js).
   - Category-Wise Spending doughnut chart with percentage breakdown.
   - Recent transactions table with quick edit/delete actions.

2. **Transaction Management**
   - Add, edit, and delete income and expense transactions.
   - Dynamic category selection per transaction type, date picker, and description.
   - Search by description/category, filter by type/category/month scope, and sort by date or amount.
   - Full client-side form validation and delete confirmation modal.

3. **Budget Management**
   - Set an overall monthly spending limit and individual category-wise budgets.
   - Copy budgets from the previous month in one click.
   - Visual progress bars with **80% warning** and **100% exceeded** alerts.

4. **AI Smart Insights (Zero Fabricated Data)**
   - Computed strictly from your actual recorded transactions.
   - Identifies your highest spending category and largest single expense.
   - Predicts month-end spending using statistical daily burn-rate extrapolation ($\mu \times \text{total days}$) with a $\pm 1\text{ SE}$ confidence range ($\text{SE} = \sigma / \sqrt{n}$).
   - Analyzes weekday vs. weekend averages, month-over-month change, savings rate, and generates tailored money-saving recommendations.

5. **Reports & CSV Export**
   - Monthly expense summary history table and category-wise budget vs. actual breakdown.
   - One-click CSV downloads for the selected month, all transactions, or the monthly summary.

6. **Authentication & User Isolation**
   - Registration, Login, Logout, and per-user data isolation.
   - **Supabase Mode:** Uses Supabase Auth + PostgreSQL Row Level Security (RLS).
   - **Demo Mode (LocalStorage):** Automatically enabled when Supabase credentials are not set, supporting both local account registration/login and a one-click Demo Account.

---

## Project Structure

```text
spendwise/
├── index.html              # Application shell, views, and modals
├── css/
│   ├── styles.css          # Dark navy fintech theme, cards, tables, forms
│   └── responsive.css      # Tablet & mobile responsive breakpoints
├── js/
│   ├── config.js           # Supabase URL/Anon key & category constants
│   ├── storage.js          # Unified Supabase & LocalStorage Demo adapter
│   ├── auth.js             # Registration, login, logout & validation
│   ├── transactions.js     # Transaction CRUD, search, filter & sort
│   ├── budgets.js          # Monthly/category budgets & 80%/100% alerts
│   ├── insights.js         # Statistical AI insights & savings engine
│   ├── charts.js           # Chart.js bar & doughnut charts
│   ├── reports.js          # Reports tables & CSV export
│   └── app.js              # App bootstrap, navigation & event wiring
├── supabase/
│   └── schema.sql          # PostgreSQL tables, indexes, triggers & RLS
└── README.md               # Setup & usage guide
```

---

## Quick Start (Demo Mode – Zero Setup)

1. Open `index.html` using a local development server (recommended, e.g., VS Code **Live Server**, or `npx serve .`) or directly in your browser.
2. Since `js/config.js` starts with placeholder Supabase values, SpendWise displays **Demo Mode (LocalStorage)**.
3. Either:
   - Click **Continue in Demo Mode** to explore immediately with a sample dataset, or
   - Switch to **Create Account** to register a clean local account and add your own transactions.

---

## Connecting Supabase (Cloud Database & Auth)

1. Create a free project at [https://supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard, paste the contents of `supabase/schema.sql`, and click **Run**.
   - This creates `public.transactions` and `public.budgets` with **Row Level Security (RLS)** enabled so each user can only read and modify their own rows (`auth.uid() = user_id`).
3. Go to **Project Settings → API** and copy:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon / public** key
4. Open `js/config.js` and update:
   ```js
   SUPABASE_URL: 'https://your-project-id.supabase.co',
   SUPABASE_ANON_KEY: 'your-public-anon-key',
   ```
5. Reload the app. The auth badge will switch to **Supabase Cloud Connected**.

> **Security Reminder:** Never place your Supabase `service_role` secret key in frontend JavaScript or HTML files. Only the public `anon` key should be used in `js/config.js`.

---

## Running a Local Server

If you have Node.js installed:
```bash
npx serve .
```
Then open the printed `http://localhost:...` URL in your browser.
