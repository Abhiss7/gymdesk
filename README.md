# GymDesk

Gym management app for Indian gyms: members, fee reminders on WhatsApp, receipts, and a self check-in desk. It runs on the web, installs as a PWA, and builds as an Android app.

![GymDesk landing page with a sample dashboard showing members, fees due and monthly income](docs/landing.png)

Gym owner dashboard, shown with demo data:

![Owner dashboard with member counts, fees due, six months of income, expiring plans and recent check-ins](docs/dashboard.png)

## Features

**Gym owner**
- Members with photo, plan, fee and automatically calculated expiry date
- List of due and expired fees, with a pre-filled WhatsApp reminder for each member
- Payments by cash, UPI or card, with numbered receipts to print or share on WhatsApp
- Check-in screen for the reception desk that flags expired plans
- Trainers and weekly workout plans
- Income reports with CSV export (Pro plan)
- Demo data to try the app quickly

**Gym member**
- Logs in with the Gym Code and phone number
- Sees plan status, payments, attendance, trainer and workout plan

**Super admin**
- Manages all gyms, trials and subscriptions, and approves payment requests

New gyms get a 14-day trial. After that, Basic is ₹499/month (up to 100 members) and Pro is ₹999/month (unlimited members).

## Tech stack

| Part | Built with |
|---|---|
| Frontend | React 19, TypeScript, Vite, React Router |
| Backend | Supabase: Postgres, Auth, Storage, row level security |
| Android | Capacitor 8 |

There is no separate backend server. Tables, access rules and database functions are all in [`supabase-setup.sql`](supabase-setup.sql).

## Setup

You need [Node.js](https://nodejs.org) LTS and a [Supabase](https://supabase.com) project.

### 1. Supabase (once)

1. Create a project.
2. In **Authentication > Sign In / Providers > Email**, turn **Confirm email** off.
3. In **Authentication > Users**, add `admin@gymdesk.in` with a strong password and tick **Auto confirm**. This is the super admin.
4. Paste `supabase-setup.sql` into the **SQL Editor** and run it.
5. Copy the project URL and the **anon / publishable** key from **Project Settings > API Keys**.

### 2. Run the app

```bash
npm install
```

Copy `.env.example` to `.env.local` and fill it in:

```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

Set both values. Without them the app uses the default project in `src/config.ts`. Never put a `secret` or `service_role` key in the app.

```bash
npm run dev
```

Open http://localhost:5173.

On Windows you can double-click `EDIT-MODE.bat` instead of using the terminal. `START-GYMDESK.bat` serves the built app, so run `npm run build` first.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the build locally |
| `npm run test:db` | Test the database rules (needs Docker and `npx supabase start`) |

## Deploy

**Web:** run `npm run build` and deploy `dist/` to Vercel, Netlify or any static host. Set the same two environment variables there. Installing as an app needs HTTPS.

**Android:** run `npm run build && npx cap sync android`, open the `android` folder in Android Studio, then choose **Build > Build APK(s)**. Receipts cannot be printed from the Android app; share them on WhatsApp instead.

**Subscription payments:** create Razorpay Payment Links for ₹499 and ₹999 and paste them into the super admin panel. Payments are not verified automatically: the owner taps "I have paid", and the super admin checks Razorpay and approves.

## Project structure

```
src/pages/          Landing, login, member app and super admin
src/pages/owner/    Gym owner screens
src/lib/            Supabase client, shared UI and helpers
supabase-setup.sql  Database schema, access rules and functions
android/            Capacitor Android project
tests/              Database and browser tests
```

## Known limits

Fix these before using the app with real customers:

- Member login has no PIN or OTP. Anyone who knows a member's Gym Code and phone number can see that member's data.
- Photos are in a public storage bucket, so anyone with a photo's link can open it.
- The testimonials on the landing page are samples.
- There is no Privacy Policy or Terms page yet.
