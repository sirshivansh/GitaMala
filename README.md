# GitaMala

A quiet sanctuary for daily **japa** on sacred Tulsi beads, chapter-by-chapter *Bhagavad-gītā As It Is* study tracking, shareable daily progress cards, and optional Supabase-backed community **saṅgha** boards.

Built with Next.js (App Router), TypeScript (strict), Tailwind CSS v3, Framer Motion, and Supabase.

---

## How to Use GitaMala (New User Guide)

You can start using GitaMala immediately — no sign-up is required. Your progress saves automatically in your browser (`localStorage`), and syncs to the cloud when connected to Supabase.

### 1. Chant Your Daily Japa (`/studio`)
Click **Chant Now** (or **Begin Japa Now** on the home page) to open the **Sacred Tulsi Mala Studio**:
- **Count beads:** Tap the center medallion, or press **`Space` / `Enter`** on your keyboard. Press **`Backspace`** (or click **Undo**) to step back one bead.
- **Complete a round:** When you reach the carved **Sumeru** head bead, a gentle temple bell chimes and 1 round is automatically added to your Daily Saṅkalpa and today's summary card.
- **Auto-Pace mode:** Click **Start Auto-Pace** for a hands-free visual pacing ring (`2.5s–12.0s` per bead).
- **Bead counts:** Choose **108 (Full)**, **54 (Half)**, **27 (Quarter)**, or enter any custom number (`9–216`).
- **Mantra display:** Switch the 16-word Hare Kṛṣṇa Mahā-mantra banner between **Both**, **देवनागरी**, or **IAST**.
- **Guided audio (optional):** Pick a configured track, paste your own **Custom Stream URL** (HTTPS MP3/OGG/M4A), or choose **Silent / Own Voice**. Speed adjustments (`0.6×–1.5×`) preserve natural vocal pitch.
- **Preferences:** Expand **Bell, Haptics & Keyboard Controls** to toggle the Sumeru temple bell chime (with a **Test** button), mobile haptic vibration, soft wooden bead tap sound, keyboard shortcuts, and **Personal Devotional Mode** (hides your public rank on community boards while keeping your personal practice).

### 2. Practice Rooms (`/#chant-rooms`)
From the home page, pick a **Guided Pace Preset** to jump straight into `/studio?room=<slug>`:
- **Maṅgala Ārati Pace** (`1.0×`) — Steady traditional morning cadence.
- **16-Round Steady Saṅkalpa** (`1.05×`) — Focused cadence for daily 16-round vows.
- **Slow Beginner Pace** (`0.8×`) — Unrushed pace ideal for learning or meditative rounds.

When Supabase is connected and multiple devotees join the same room simultaneously, a live presence bar appears at the top showing how many devotees are chanting and letting you send a silent **Offer Praṇām** pulse.

### 3. Track *Bhagavad-gītā As It Is* (`/#gita-tracker`)
Browse all **18 chapters (700 verses)**:
- Click any chapter card to open its **verse drawer**.
- Update any verse through **`Not Started` → `Read` → `Studied Purport` → `Memorized`**.
- Use the **Bookmark** icon to save favorite verses and the **Pen** icon to write private reflection notes.
- Click **Vedabase** on any verse to read the official translation and purport on [vedabase.io](https://vedabase.io/en/library/bg/).
- Use **Mark chapter read** to update unread verses in one click, or **Add grouped verse** (for example `1.16-18`) for combined printed verses.
- Progress meters, status totals, and chapter percentage rings appear automatically as soon as you record your first verse.

### 4. Log Offline Rounds & Sangha Boards (`/#sangha-board`)
If you chant on physical Tulsi beads:
- Click **Log Offline Rounds**, enter how many rounds you completed (or use **`+1`**, **`+4`**, **`+8`**, **`+16`**), add an optional note, confirm the sincere sādhana checkbox, and click **Offer Rounds**.
- Logging more than 32 rounds at once saves privately for review before appearing on public boards.
- Once real rounds exist in Supabase, **Sangha Boards** automatically displays **Devotees** and **Temples / Sanghas** views with **Daily / Weekly / Monthly / All-Time** tabs, country filter, and search.

### 5. Share Your Daily Progress Card
Click the **Share icon** (`↗`) in the top navbar or next to your Daily Saṅkalpa pill in `/studio`:
- Builds a clean card strictly from **today's real activity** — your rounds chanted, chanting duration (from live rounds), Gītā texts read/studied/memorized, chapters touched, and sample verse IDs.
- Pick a format:
  - **Story (`9:16`)** — `1080 × 1920` (Instagram Story / WhatsApp Status)
  - **Portrait (`3:4`)** — `1080 × 1440` (Vertical Post)
  - **Feed (`4:5`)** — `1080 × 1350` (Instagram Feed)
  - **Square (`1:1`)** — `1080 × 1080` (Classic Square)
- Switch card theme between **Sandhya Dark** and **Parchment Light**.
- Optionally add your **name** and a short **today's reflection** (up to 120 characters).
- Click **Share to Story / Apps** (mobile share sheet), **Download PNG**, or **Copy Image** (desktop clipboard).

### 6. Themes & Home Screen App
- Click the **Sun / Moon** icon in the top bar to switch between **Vrindavan Sandhya** (default dark) and **Sacred Parchment** (warm daylight).
- On mobile, use your browser menu → **Add to Home Screen** to launch GitaMala in standalone full-screen mode.

---

## Features Summary

- **Sacred Tulsi Mala Studio (`/studio`)** — Interactive SVG Tulsi mala, Sumeru head bead, marigold tassel, Auto-Pace loop, synchronized Mahā-mantra banner, pitch-preserved audio deck, synthesized Web Audio temple bell, haptics, and keyboard shortcuts.
- **Practice Rooms (`/#chant-rooms`)** — Guided pace presets with optional real-time Supabase Presence and silent **Offer Praṇām** pulses when devotees are connected.
- **18-Chapter Gītā Study Tracker (`/#gita-tracker`)** — All 700 verses with status tracking, grouped verses, bookmarks, private notes, bulk chapter updates, and direct Vedabase links.
- **Sangha Boards (`/#sangha-board`)** — Honest empty state when no rounds exist; reveals full Devotee & Temple leaderboards once real sessions are recorded. Includes offline manual logging.
- **Shareable Daily Summary Cards** — Multi-format (`9:16`, `3:4`, `4:5`, `1:1`) HTML5 Canvas PNG generator matching both sacred themes, powered strictly by today's real progress.
- **Offline / Guest Mode** — Works with zero env keys via `localStorage` and syncs queued sessions automatically on Supabase sign-in.

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Scripts

- `npm run dev` — Start the Next.js development server
- `npm run typecheck` — Run strict TypeScript checking (`tsc --noEmit`)
- `npm run lint` — Run ESLint
- `npm run build` — Create a production build
- `npm run start` — Serve the production build

---

## Connecting Supabase (Optional, Free Tier)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run these two files **in order**:
   1. `supabase/01_schema.sql` (extensions, tables, indexes, RLS policies, triggers, leaderboard & stats RPCs)
   2. `supabase/02_seed.sql` (all 18 `gita_chapters_meta` rows totaling 700 verses + 3 starter `chant_rooms`)
3. Copy `.env.local.example` to `.env.local` and fill in your project keys:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted as a fallback)
4. Optional environment variables:
   - `NEXT_PUBLIC_GITAMALA_HERO_ARTWORK_URL` — Licensed Śrī Kṛṣṇa portrait URL framed inside the hero temple arch
   - `NEXT_PUBLIC_GITAMALA_AUDIO_PRABHUPADA` — Licensed HTTPS stream (CORS-enabled)
   - `NEXT_PUBLIC_GITAMALA_AUDIO_KIRTAN` — Licensed HTTPS kīrtana loop URL
   - `NEXT_PUBLIC_GITAMALA_AUDIO_TANPURA` — Licensed HTTPS tanpura/flute drone URL
   - `NEXT_PUBLIC_GITAMALA_AUDIO_BELL` — Licensed HTTPS bell sample URL (synthesized Web Audio bell is used if blank)
5. In **Authentication → Providers**, enable **Email** (and **Google OAuth** if desired). Under **Authentication → URL Configuration → Redirect URLs**, add `http://localhost:3000/**` and your production domain.
6. Check **Database → Security Advisor** to confirm RLS is enabled across all tables.

---

## Copyright & Devotional Design Notes

- No copyrighted BBT translations, purports, or audio binaries are bundled in this repository; all verse links point outward to [vedabase.io](https://vedabase.io/en/library/bg/).
- Audio tracks are pluggable via HTTPS URLs or environment variables, with a built-in Web Audio API brass temple bell chime fallback.
