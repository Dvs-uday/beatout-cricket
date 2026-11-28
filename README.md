# 🏏 BeatOut - Casual Cricket Scorer (PWA)

**BeatOut** is a Progressive Web App (PWA) purpose-built for scoring casual "One-Miss-Out" / "Beat-Out" cricket matches played with 20+ friends on weekends.

In BeatOut, batsmen are ranked not by runs or balls, but by **CREASE SURVIVAL TIME** (how long they stay in). Bowlers rotate continuously against one batsman at a time. Batsmen can only be dismissed by **BOWLED** or **CAUGHT**, and the bowler gets full credit in both cases.

---

## 📁 Project Architecture & Folder Tree

```text
beatOut/
├── index.html                           # App shell, PWA metadata & iOS touch tags
├── package.json                         # Dependencies & scripts
├── postcss.config.js                    # PostCSS Tailwind processor
├── tailwind.config.js                   # High-contrast sports green & pitch dark theme
├── tsconfig.json                        # Strict TypeScript compiler options
├── tsconfig.node.json
├── vercel.json                          # Vercel deployment & PWA cache headers
├── vite.config.ts                       # Vite + VitePWA + Code splitting setup
├── .env.example                         # Example environment variables
├── public/
│   ├── icon.svg                         # Vector icon with cricket wickets & stopwatch
│   ├── favicon.svg / favicon.png        # Web favicons
│   ├── apple-touch-icon.png             # iOS home screen icon (180x180)
│   ├── pwa-192x192.png                  # Android icon (192x192)
│   └── pwa-512x512.png                  # Maskable splash icon (512x512)
├── scripts/
│   └── generate-icons.js                # Sharp script for generating PWA PNGs
├── supabase/
│   ├── schema.sql                       # Complete SQL schema, RLS, functions & views
│   ├── seed.sql                         # 22 sample players & 1 completed match test data
│   └── migrations/
│       └── 20261128000000_init.sql      # Supabase CLI migration copy
└── src/
    ├── main.tsx                         # React entrypoint & PWA service worker registration
    ├── App.tsx                          # App layout, screen router & state coordinator
    ├── index.css                        # Tailwind directives & safe-area insets
    ├── vite-env.d.ts                    # Vite client & PWA type declarations
    ├── types/
    │   └── index.ts                     # TypeScript interfaces for players, matches, innings
    ├── lib/
    │   ├── supabase.ts                  # Supabase client & RPC wrapper
    │   ├── formatters.ts                # Time formatting (mm:ss / h:mm:ss), CSV export, WhatsApp text
    │   └── offlineQueue.ts              # Optimistic offline action queue with auto-retry
    ├── hooks/
    │   ├── useTimer.ts                  # Server-synchronized drift-free running timer
    │   └── useWakeLock.ts               # Screen Wake Lock API to prevent phone sleep during scoring
    ├── store/
    │   ├── useAdminStore.ts             # Admin PIN authentication & session state (Zustand)
    │   └── useMatchStore.ts             # Live match, rounds, squad, and realtime state
    ├── components/
    │   ├── layout/
    │   │   ├── Navbar.tsx               # Header with live indicator, sync pill, lock/unlock
    │   │   ├── BottomNav.tsx            # Thumb-friendly bottom navigation (>= 48px touch targets)
    │   │   ├── PWAInstallPrompt.tsx     # 1-click install prompt for Android & iOS instructions
    │   │   └── ToastContainer.tsx       # Toast notifications
    │   ├── common/
    │   │   ├── AdminPinModal.tsx        # Large numeric keypad for outdoor PIN entry
    │   │   └── ConfirmDialog.tsx        # Action confirmations (undo, end round, finish match)
    │   ├── live/
    │   │   ├── LiveScorer.tsx           # Admin Scorer view: big timer, Pause, Out, Undo, Bowler queue
    │   │   ├── OutModal.tsx             # Bottom sheet to select bowler + Bowled / Caught
    │   │   └── PublicLiveScoreboard.tsx # Read-only real-time scoreboard with live ticker
    │   ├── summary/
    │   │   ├── RoundSummaryModal.tsx    # Best batsman & best bowler of the round
    │   │   ├── MatchSummaryView.tsx     # Best batsman, best bowler, per-round survival matrix
    │   │   └── ShareCard.tsx            # WhatsApp formatted text generator & summary card
    │   ├── leaderboard/
    │   │   ├── LeaderboardView.tsx      # Batting & Bowling rankings (All-Time, Year, Month, Match)
    │   │   └── PlayerProfileModal.tsx   # Career stats, Recharts trend line, dismissal split & nemesis
    │   ├── players/
    │   │   └── PlayersManager.tsx       # Add player, bulk paste names, soft-deactivate, rename
    │   ├── match-setup/
    │   │   ├── MatchSetupWizard.tsx     # Select squad from pool, drag/shuffle batting order
    │   │   └── MidMatchSquadManager.tsx # Add late arrival & mark absent mid-match
    │   ├── history/
    │   │   ├── MatchHistoryView.tsx     # Past match archives and full scorecards
    │   │   └── InningsEditModal.tsx     # Admin correction with audit log
    │   └── admin/
    │       └── AdminSettingsView.tsx    # Change PIN, CSV export, test data reset instructions
    └── tests/
        ├── formatters.test.ts           # Unit tests for time formatting & WhatsApp generator
        ├── ranking.test.ts              # Unit tests for batting and bowling tie-breaker rankings
        └── sql_queries.test.ts          # Unit tests verifying DB invariants
```

---

## 🚀 Beginner's Step-by-Step Setup Guide

You can set this up in about 5 minutes, even if you are not a professional developer!

### Step 1: Create a Free Supabase Database
1. Go to [https://supabase.com](https://supabase.com) and sign in (or sign up for free).
2. Click **New Project**.
3. Choose a name (e.g. `beatout-cricket`), set a database password, select your closest region, and click **Create new project**.
4. Once the project finishes creating:
   - Click the **Settings** gear icon in the left sidebar, then click **API**.
   - Copy the **Project URL** (e.g. `https://xyzcompany.supabase.co`).
   - Copy the `anon` / `public` **API Key** (a long string starting with `eyJ...`).

### Step 2: Run Database Schema & Set Your PIN
1. In the Supabase sidebar, click on **SQL Editor**.
2. Click **New query**.
3. Open the file `supabase/schema.sql` from this repository, copy its entire contents, and paste it into the Supabase SQL editor.
4. Click **Run** (or press `Cmd+Enter` / `Ctrl+Enter`).
   - You will see a success message: `Success. No rows returned`.
   - This creates all tables, Row Level Security (RLS) rules, views, and the default Admin PIN (`1234`).
5. *(Optional but Recommended)* Load the 22 sample players:
   - In SQL Editor, open `supabase/seed.sql`, paste it into a new query, and click **Run**.
   - This inserts 22 real player names and 1 sample completed match so you can test all screens immediately!

### Step 3: Run the App Locally
1. In your terminal, go to the project folder:
   ```bash
   cd beatOut
   ```
2. Create your `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
3. Open `.env` and fill in your Supabase credentials:
   ```env
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOi...your-anon-key-here
   ```
4. Start the local server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:5173` in your browser.

---

## 🔒 Access Model & How It Works

- **Public Viewers (Players & Friends):**
  - Anyone who opens the link gets a **read-only view**.
  - No login or password required.
  - They see the live batsman with the running timer, the live dismissals feed, round summaries, full leaderboards, and player profile charts.
  - Supabase Row Level Security (RLS) guarantees that public viewers cannot alter any scores.

- **Admin Scorer:**
  - Tap **Unlock** in the top navbar and enter your 4-6 digit PIN (default: `1234`).
  - Once unlocked, you get full control:
    - **START (IN)**: Starts the crease survival timer for the batsman.
    - **PAUSE / RESUME**: Pauses timer when the ball is lost in bushes/drain, or during a drink break. Paused seconds are automatically deducted.
    - **OUT**: Opens a bottom sheet. Pick the credited bowler from the rotating line, select **BOWLED** or **CAUGHT**, and confirm. The timer stops, duration is saved to the database, and the next batsman is automatically staged.
    - **UNDO**: Instantly reverts the last action if you made a mistake.
    - **SKIP**: Move a player to the end of the batting order if they are tying their shoes, or mark them absent.
  - Tap **Scorer** in the navbar anytime to **Lock** the session.

---

## 🌐 Deploying to Vercel (Free 1-Click Hosting)

1. Push this repository to GitHub or GitLab.
2. Go to [https://vercel.com](https://vercel.com) and click **Add New... -> Project**.
3. Import your `beatOut` repository.
4. In the **Environment Variables** section, add:
   - `VITE_SUPABASE_URL` = `https://your-project-ref.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `your-supabase-anon-key`
5. Click **Deploy**.
6. In ~45 seconds, your live PWA link (e.g. `https://beatout-cricket.vercel.app`) is online!

---

## 📱 Installing BeatOut on Home Screen (PWA)

### On Android (Chrome)
1. Open your deployed URL in Google Chrome.
2. Tap the **Install** button on the top banner (or tap Chrome's three dots menu `⋮` and select **Install app** or **Add to Home screen**).
3. The BeatOut app icon will appear on your phone's home screen and open full-screen like a native app.

### On iPhone & iPad (Safari)
1. Open your deployed URL in Safari.
2. Tap the **Share** button (box with an arrow pointing up `⎋`) in the bottom bar.
3. Scroll down and tap **Add to Home Screen** (`[+]`).
4. Tap **Add**. The app will now launch full-screen without Safari browser bars.

---

## 🛠️ Management, Backups & Resetting Data

### Changing the Admin PIN
1. Unlock Scorer mode with your current PIN.
2. Tap the **Admin / Setup** tab in the bottom bar.
3. In **Change Admin PIN**, enter your current PIN, then enter your new 4-8 digit PIN twice, and tap **Update Admin PIN**.
4. The PIN is hashed using `pgcrypto` `bcrypt` directly inside PostgreSQL.

### Exporting Data (CSV)
- **Match CSV**: Open any match summary and tap **Export CSV** to download a spreadsheet with every player's survival time per round.
- **Leaderboard CSV**: Go to the **Leaderboard** tab and tap **Export CSV** to download career batting or bowling tables.
- **Players CSV**: Go to **Admin** -> **Export All Players (CSV)**.

### Resetting or Deleting Test Data
To remove test matches and players, open the Supabase SQL Editor and run:
```sql
-- Remove test match data
DELETE FROM matches WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-000000000001';

-- Remove sample test players
DELETE FROM players WHERE id IN (
  '11111111-1111-1111-1111-000000000001', '11111111-1111-1111-1111-000000000002',
  '11111111-1111-1111-1111-000000000003', '11111111-1111-1111-1111-000000000004',
  '11111111-1111-1111-1111-000000000005', '11111111-1111-1111-1111-000000000006',
  '11111111-1111-1111-1111-000000000007', '11111111-1111-1111-1111-000000000008',
  '11111111-1111-1111-1111-000000000009', '11111111-1111-1111-1111-000000000010',
  '11111111-1111-1111-1111-000000000011', '11111111-1111-1111-1111-000000000012',
  '11111111-1111-1111-1111-000000000013', '11111111-1111-1111-1111-000000000014',
  '11111111-1111-1111-1111-000000000015', '11111111-1111-1111-1111-000000000016',
  '11111111-1111-1111-1111-000000000017', '11111111-1111-1111-1111-000000000018',
  '11111111-1111-1111-1111-000000000019', '11111111-1111-1111-1111-000000000020',
  '11111111-1111-1111-1111-000000000021', '11111111-1111-1111-1111-000000000022'
);
```

---

## 🔮 Future Ideas (Not in Current Scope)
1. **Catcher Tracking**: Optional toggle to record the fielder who took the catch.
2. **Season Trophies & Awards**: Digital MVP badges for "Longest Survival of the Month" and "Golden Arm".
3. **Player Avatars / Photos**: Upload player profile photos directly from mobile camera.
4. **Automated WhatsApp Bot**: Post automated match summaries directly into the WhatsApp group via Twilio/Meta webhook.
