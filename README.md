<div align="center">

<img src="./app/icon.svg" alt="GitaMala Peacock Crest" width="76" height="76" />

# GitaMala

**A quiet sanctuary for daily _japa_, _Bhagavad-gītā As It Is_ study, and shareable daily _sādhana_ cards.**

<sub>हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे ॥</sub>

<br />

![Next.js](https://img.shields.io/badge/Next.js-15-120E0B?style=flat-square&logo=nextdotjs&logoColor=E6B84D)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-120E0B?style=flat-square&logo=typescript&logoColor=E6B84D)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-v3.4-120E0B?style=flat-square&logo=tailwindcss&logoColor=E6B84D)
![Supabase](https://img.shields.io/badge/Supabase-Optional-120E0B?style=flat-square&logo=supabase&logoColor=2F7D57)

<br />

**[How to Use](#-how-to-use-gitamala)** &nbsp;·&nbsp;
**[Features](#-what-you-can-do)** &nbsp;·&nbsp;
**[Run Locally](#-run-locally)** &nbsp;·&nbsp;
**[Connect Supabase](#-connect-supabase-optional--free)**

</div>

---

> [!TIP]
> **New here? No account needed.** GitaMala works straight away in your browser and saves your progress automatically on your device.

---

## 🪷 How to Use GitaMala

```mermaid
flowchart LR
    A["1. Chant Japa"] --> C["Daily Progress"]
    B["2. Study Gita"] --> C
    D["3. Log Offline Beads"] --> C
    C --> E["4. Share Today's Card"]
```

### 1. Chant Your Daily Japa
Click **Chant Now** (top right) or **Begin Japa Now** to open the **Sacred Tulsi Mala Studio**.

| What you want to do | How to do it |
| :--- | :--- |
| **Count a bead** | Tap the center medallion, or press **`Space`** / **`Enter`** |
| **Go back one bead** | Click **Undo**, or press **`Backspace`** |
| **Finish a round** | Reach the carved **Sumeru** bead — a temple bell chimes and `1` round is saved |
| **Go hands-free** | Click **Start Auto-Pace** and slide between `2.5s–12.0s` per bead |
| **Change bead count** | Pick **108 (Full)**, **54 (Half)**, **27 (Quarter)**, or custom (`9–216`) |
| **Switch mantra script** | Toggle **Both**, **देवनागरी**, or **IAST** above the mala |
| **Listen while chanting** | Choose a track, paste a **Custom Stream URL** (HTTPS), or stay in **Silent** mode. Speed (`0.6×–1.5×`) keeps natural voice pitch |
| **Adjust bells & privacy** | Open **Bell, Haptics & Keyboard Controls** for temple bell test, phone vibration, wooden bead click sound, and **Personal Devotional Mode** |

> **What is Personal Devotional Mode?** Turning it on hides your public rank on community boards while keeping your own practice completely intact.

---

### 2. Pick a Practice Room Pace
Scroll to **Practice Rooms** on the home page to jump straight into the studio at a comfortable rhythm:

| Room Preset | Speed | Best For |
| :--- | :---: | :--- |
| **Maṅgala Ārati Pace** | `1.0×` | Steady traditional morning chanting |
| **16-Round Steady Saṅkalpa** | `1.05×` | Focused rhythm for daily 16-round vows |
| **Slow Beginner Pace** | `0.8×` | Unrushed pronunciation & meditative rounds |

When connected to Supabase and other devotees join the same room, a live strip appears at the top showing real participants and letting you send a silent **Offer Praṇām** pulse.

---

### 3. Track *Bhagavad-gītā As It Is*
Scroll to the **18-Chapter Study Tracker** (all **700 verses**):

1. **Tap any chapter** to open its verse drawer.
2. **Mark your progress** on any verse:
   - `Not Started` → `Read` → `Studied Purport` → `Memorized`
3. **Save what speaks to you** using the **Bookmark** icon or write a private reflection with the **Pen** icon.
4. **Read on Vedabase** by clicking **Vedabase** on any verse (opens the official page directly).
5. **Shortcuts inside a chapter:**
   - Click **Mark chapter read** to mark all pending verses in one click.
   - Use **Add grouped verse** (e.g., `1.16-18`) for combined printed verses.

<sub>Progress rings and summary meters stay hidden until you record your first verse — keeping the screen calm and uncluttered.</sub>

---

### 4. Log Rounds Chanted on Physical Beads
Scroll to **Sangha Boards** and click **Log Offline Rounds**:

1. Enter your completed rounds (or tap **`+1`**, **`+4`**, **`+8`**, **`+16`**).
2. Add an optional note (e.g., *Morning walk*, *Ekādaśī vow*).
3. Tick the sincere *sādhana* confirmation box and click **Offer Rounds**.

- Logging **more than 32 rounds** at once still saves to your count and is held quietly for review before appearing on public boards.
- **Sangha Boards** stay calm until real rounds exist; once recorded in Supabase, **Devotees** and **Temples / Sanghas** rankings appear with **Daily / Weekly / Monthly / All-Time** tabs, country filter, and search.

---

### 5. Share Your Daily Progress Card
Click the **Share icon (`↗`)** in the top bar (or beside your Daily Saṅkalpa pill inside the Mala Studio) to turn **today's real activity** into a high-resolution image card.

**What appears on the card** *(only non-zero items are shown)*:
- Today's date & optional devotee name
- Rounds chanted today (+ chanting duration for live rounds)
- Gītā texts read / studied / memorized, chapters touched, & sample verse numbers (e.g., `BG 2.13 · 2.47`)
- Optional short reflection quote *(up to 120 characters)*

**Choose a format:**

| Format | Ratio | Size (px) | Best For |
| :--- | :---: | :---: | :--- |
| **Story** | `9:16` | `1080 × 1920` | Instagram Story, WhatsApp Status |
| **Portrait** | `3:4` | `1080 × 1440` | Vertical posts |
| **Feed** | `4:5` | `1080 × 1350` | Instagram Feed |
| **Square** | `1:1` | `1080 × 1080` | Classic square posts |

- Switch between **Sandhya Dark** and **Parchment Light** card themes.
- Export with **Share to Story / Apps** (mobile), **Download PNG**, or **Copy Image** (desktop clipboard).

---

### 6. Switch Themes & Use Like a Mobile App
- **Dark / Light Theme:** Click the **Sun / Moon** icon in the top navbar to switch between **Vrindavan Sandhya** (deep temple walnut & brass) and **Sacred Parchment** (warm sandstone daylight).
- **Add to Home Screen:** Open GitaMala in your phone browser → menu → **Add to Home Screen** for full-screen daily *japa*.

---

## ✨ What You Can Do

- **Zero clutter, zero fake numbers** — Global stats, progress rings, and leaderboards only display real data.
- **Tactile Tulsi Mala Studio** — Natural matte Tulsi beads, cylindrical Sumeru bead, saffron tassel, gentle lamp bloom, synthesized Web Audio temple bell, haptics, and keyboard shortcuts.
- **Complete 18-Chapter Gītā Tracker** — All 700 verses with grouped verse IDs, bookmarks, private notes, bulk marking, and direct [vedabase.io](https://vedabase.io/en/library/bg/) links.
- **Shareable Daily Summary Cards** — Multi-format (`9:16`, `3:4`, `4:5`, `1:1`) Canvas PNG export matching both sacred themes.
- **Works Offline First** — Saves in `localStorage` automatically and syncs queued sessions once connected to Supabase.

---

## 💻 Run Locally

```bash
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

| Script | Purpose |
| :--- | :--- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Run strict TypeScript checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |

---

<details>
<summary><strong>☁️ Connect Supabase (Optional & Free)</strong></summary>

<br />

Only needed if you want **cloud sync across devices**, **user accounts**, **live room presence**, and **shared Sangha boards**.

1. Create a free project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run these two files **in order**:
   1. `supabase/01_schema.sql` — Tables, indexes, RLS policies, triggers, and RPCs
   2. `supabase/02_seed.sql` — All 18 `gita_chapters_meta` rows (700 verses) + 3 starter `chant_rooms`
3. Copy `.env.local.example` to `.env.local` and fill in your keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
   ```
   <sub>Legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also supported as a fallback.</sub>
4. *(Optional)* Add licensed URLs for custom artwork or audio streams:
   - `NEXT_PUBLIC_GITAMALA_HERO_ARTWORK_URL` — Custom Śrī Kṛṣṇa portrait for the hero arch
   - `NEXT_PUBLIC_GITAMALA_AUDIO_PRABHUPADA` / `_KIRTAN` / `_TANPURA` / `_BELL` — CORS-enabled HTTPS audio streams
5. In **Authentication → Providers**, enable **Email** (and **Google OAuth** if desired). Under **Authentication → URL Configuration → Redirect URLs**, add `http://localhost:3000/**` and your live domain.
6. Check **Database → Security Advisor** to verify RLS is active across all tables.

</details>

<details>
<summary><strong>📜 Copyright & Design Notes</strong></summary>

<br />

- No copyrighted BBT translations, purports, or audio files are bundled in this repository. All verse links open directly on [vedabase.io](https://vedabase.io/en/library/bg/).
- Audio tracks are strictly pluggable via HTTPS URLs or environment variables, with a built-in Web Audio API temple bell chime fallback.

</details>
