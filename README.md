# Fraction: Different Names, Same Amount

A one-week prototype of a Synthesis-style math tutor. Teaches **fraction
equivalence** (e.g. 1/2 = 2/4) through a **scripted tutor** in a left rail
and an **interactive fraction-bar manipulative** on the right. Designed for
**iPad in landscape orientation** in a standard web browser.

### 🚀 Live demo

**https://synthesis-tutor-production.up.railway.app**

Deployed on Railway from this repo's `main` branch — every push redeploys.
Open it on an iPad in landscape (or set your browser to a 1194×834 viewport)
for the intended layout.

> See `architecture.md` for the original design intent and
> `implementation.md` for what was actually built (with an audit trail of
> the play-session optimizations that shaped the final UX).

## What's actually built

| Feature | Status |
|---|---|
| Scripted lesson engine: Hook → Explore → Patterns → Movement Break → Check → Celebrate, with student / admin chapter navigation | **Working** |
| Tutor Rail: prompt + answer controls (choice / multi-choice / numeric / fraction / workspace), feedback, idle nudge, on-rail NumberPad | **Working** |
| Fraction World manipulative: drag + tap-place; per-denominator tray rendered as a fraction wall (1 / 1-2 / 1-4 / 1-6 / 1-8 / 1-10 in true proportional widths); Stage with multi-row layout + collision resolution; two Compare lanes; Split / Combine / Reset / Undo gated by per-step `enabledActions` | **Working** |
| Check stage: 4-of-5 pass bar with **per-question ✓/✘ feedback** and **unlimited retakes** on fail (no terminal failure outcome, no formal-loop detour) | **Working** |
| Tutor voice (read-aloud): build-time ElevenLabs mp3s per step, auto-played on each step change; persisted mute toggle | **Working** |
| Workspace SFX: ElevenLabs Sound Generation for `block_place` (every drag / tap placement) and `lesson_complete` (first pass) | **Working** |
| AI helper side-chat: stage-aware pre-prompt chips, hint escalation (L1 → L2 → L3), free-text input, **chapter-summary memory** across the lesson. Anthropic Messages API (`claude-haiku-4-5`) when `ANTHROPIC_API_KEY` is set; canned fallback otherwise | **Working** |
| Onboarding + Resume modal + localStorage profile + lesson-progress persistence | **Mock / local mode** |
| Celebration free-play: "Show me harder fractions" unlocks the right panel as a sandbox | **Working** |
| Deployed to Railway (auto-build + auto-deploy from GitHub `main`) | **Live** at the URL above |
| Real Supabase auth / profile / progress + teacher dashboard | **Future work** — see [Future work](#future-work). The local-store module mirrors Supabase row shape so the swap is mechanical |

## Tech stack

- **Next.js 15** (App Router) + **TypeScript** (target ES2020 for `BigInt`)
- **React 19** + plain CSS modules
- **Vitest** + **@testing-library/react** for unit / component tests
- **Playwright** for iPad-landscape end-to-end tests (1194×834 viewport)
- **ElevenLabs** Text-to-Speech + Sound Generation (build-time, offline)
- **Anthropic Messages API** for the runtime AI helper

## Install & run

```bash
npm install                       # deps; downloads Playwright Chromium too
npx playwright install chromium   # if the browser wasn't fetched yet

npm run dev                       # http://localhost:3000
npm run build                     # next build
npm run start                     # serve the production build

npm test                          # vitest (unit + RTL component tests) — 164 tests
npm run test:watch
npm run test:e2e                  # playwright — 18 tests at iPad-landscape

# Tutor voice + SFX — generate ElevenLabs mp3s from lesson-script.ts.
# Requires ELEVENLABS_API_KEY in .env.local. Idempotent (manifest-checked).
# Writes to public/audio/prompts/ (one mp3 per step) and public/audio/sfx/.
npm run generate-audio
```

Without an ElevenLabs key, the app still runs — the voice and SFX are just
silent. Without an Anthropic key, the AI helper returns a deterministic
canned reply per chip + stage.

## Project structure

```
src/
  app/                       Next.js App Router (layout, page, globals,
                             /api/ai-helper proxy)
  components/
    AppShell.tsx             iPad-landscape two-pane split + Onboarding gate
    TutorRail.tsx            Left pane: nav + scripted tutor + AI helper +
                             overlays (StageCard, RetakeCheckCard,
                             CheckFeedbackCard)
    FractionWorld.tsx        Right pane: tray + Stage + Compare lanes
    Fraction.tsx             Stacked-notation renderer (n/d → über/under)
    lesson/
      LessonProvider.tsx     Context owning the engine + check machine +
                             transition / retake / feedback / free-play state
      ScriptedTutor.tsx      Prompt + counter pill + voice toggle + controls
      ChapterNavigator.tsx   Progress ribbon (dots) → tap to expand the
                             chapter menu; admin gear
      AIHelper.tsx           Side-chat with stage-aware chips + chapter memory
      NumberPad.tsx          On-rail 3×4 keypad (numeric + fraction modes)
      StageCard.tsx          Chapter-transition overlay ("A Story" → "Explore" → …)
      RetakeCheckCard.tsx    "Almost there!" overlay on a failing check
      CheckFeedbackCard.tsx  Brief ✓ / ✘ overlay between check questions
      ResumeModal.tsx        "Welcome back, NAME!" + resume / start-over
      labels.ts              Learner-facing chapter labels + subtitles
    onboarding/
      Onboarding.tsx         Name + avatar capture (localStorage)
  lib/
    lesson-engine/           Pure logic: script-index, evaluators, engine,
                             check-machine, mastery policy
    fraction-world/          Pure logic: fraction model, reducer, validator
    ai-helper/               Canned-reply pool + stage chip sets + hint ladder
    audio/                   Spoken-text formatter (BigInt-free), per-step
                             playback hook, SFX helper
    persistence/             localStorage profile + progress
    concepts.ts              Per-step concept-tag mapping
    mastery.ts               Demo (4/5) vs Production (≥90%) policy

lesson-script.ts             Authored lesson content
scripts/
  generate-tutor-audio.ts    Reads the script, calls ElevenLabs, writes mp3s
e2e/                         Playwright specs (iPad-landscape viewport)
public/audio/                Generated mp3s + manifests (mp3s gitignored)
```

## Demo path (1–2 minute video)

The Chapter Navigator has a hidden admin mode. Three ways to reach it:
the `?mode=admin` URL parameter, a triple-tap on the lesson title, or
the discreet gear button. Admin unlocks every chapter so a short demo can
sweep the highlights without playing the full ~45-minute lesson.

1. Land at **Hook** (`hook_story`). A StageCard reads "A Story — Tap to
   continue". Tap it; the tutor voice (Rachel) reads the prompt aloud.
2. Pick any answer; lands at `hook_setup`; pick **"Let's go!"**.
3. Now in **Explore** at `explore_free_play`. Drop a 1 whole onto the
   Stage; Continue lights up. Continue.
4. Open admin (gear in the rail) → tap a ribbon dot → **Patterns**. Walk
   `formal_q1`: drag 1/2 into Lane A, two 1/4 into Lane B, tap
   **"Yes, they match!"**.
5. Open admin → **Final Check**. Each question pops a ✓ / ✘ overlay
   briefly after you answer. The Step counter at the top reads
   "Step 1 of 5" through "Step 5 of 5".
6. At `check_q5`, type **`10`** for the numerator → `/` → **`12`** for
   the denominator → OK. Pass at 4/5 → the `lesson_complete` chime
   plays → Celebrate.
7. Tap **"Show me harder fractions"** on the celebration screen. The
   right panel unlocks for free play — full tray, all actions.

The Playwright e2e covers the workspace check (`check_q4`), the full
retake flow (`check-retake.spec.ts`), and the celebration free-play
unlock (`celebration-free-play.spec.ts`).

## Environment variables

`.env.local.example` is the template; copy to `.env.local` and fill in.
Nothing is required to run the lesson end to end — both keys gracefully
fall back.

- **`ANTHROPIC_API_KEY`** — read by `/api/ai-helper` for the side-chat.
  Without it, every chip returns a deterministic canned reply (check-
  stage replies contain no digits or `/`, so a fallback cannot leak
  numeric answers).
- **`ELEVENLABS_API_KEY`** — read **only** by `npm run generate-audio`.
  The Next.js runtime never sees this key; it just plays the
  pre-generated mp3s from `public/audio/`. Without it, the audio
  pipeline is silent.
- **`ELEVENLABS_VOICE_ID`** — optional override. Defaults to Rachel
  (`21m00Tcm4TlvDq8ikWAM`), a calm warm female voice.
- **Supabase variables** (`NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are in
  the example for documentation only — no code reads them today.

## Deployment

The app is deployed on **Railway** with GitHub auto-deploy on every push
to `main`. The build is Next.js's standard `npm run build` → `npm run
start` (Railway autodetects via Nixpacks; no `railway.json` or Dockerfile
needed).

**Runtime env vars on Railway:**

| Name | Required? | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | Optional but recommended | Lets `/api/ai-helper` call the real Anthropic API. Without it, the rail returns deterministic canned replies — the demo still works. |

`ELEVENLABS_API_KEY` is **not** needed at runtime — the tutor voice mp3s
and SFX are committed to the repo under `public/audio/` and served as
static assets. Regenerating audio is a local-only workflow:
`npm run generate-audio` (needs the key in `.env.local`), then commit
the new mp3s + manifest.

To redeploy: `git push` to GitHub. Railway picks it up automatically.

## Future work

What this prototype does NOT have yet, in priority order:

1. **Supabase auth + persistence.** Today the student's profile (name,
   avatar) and lesson progress (current step, XP, mastered concepts)
   live in browser `localStorage` only — they don't survive a browser
   wipe, a different device, or a different browser. Real production
   needs a database. The chosen path is Supabase:
   - A `profiles` table for name + avatar
   - A `progress` table for `currentStepId` / `mode` / `xp` /
     `conceptsMastered`
   - Both gated by Row-Level Security tied to `auth.uid()`
   - Supabase Auth for the login flow (email + magic link or social)

   The `src/lib/persistence/local-store.ts` module was deliberately
   shaped so the swap is mechanical — its `StoredProfile` and
   `StoredProgress` types match what a Supabase row would carry. The
   four env vars in `.env.local.example`
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`) are documented so they can drop in
   without a config rewrite.

2. **Teacher dashboard.** Once profiles and progress live in Supabase,
   a small `/teacher` route can show which students passed the check,
   where they got stuck, and how many tried each chapter. None of
   this is built today.

3. **Cohort analytics + answer history.** Storing every check answer
   would let an instructor see which questions are tripping students
   up. Schema would live alongside `progress`.

4. **Voice picker UI.** Today the tutor speaks in Rachel; swapping
   needs an `ELEVENLABS_VOICE_ID` change + a regenerate. A settings
   UI to pick from ElevenLabs's stock voices is straightforward.

5. **Additional lessons.** The architecture treats `lesson-script.ts`
   as a single authored script. Multi-lesson support would expand
   this into a directory of scripts plus a "pick a lesson" landing
   page.

## Architecture in one sentence

The scripted engine is the source of truth for progression; the AI
helper can explain and hint but never advances the lesson or marks a
check answer; the fraction world reports satisfaction back to the
engine via the validator on every workspace change.

See `architecture.md` for the full diagram + component contracts, and
`implementation.md` for the mapping to the running code + the
play-driven optimizations.

## Implementation notes

- **TypeScript target raised to ES2020** so the fraction helpers can use
  `BigInt` literals for exact rational arithmetic — split-derived
  denominators like 1/12 stay exact.
- **Drag + tap-place coexist.** Drag uses Pointer Events with
  `touch-action: none` (works on iPad Safari); the tap path is the one
  the unit tests exercise.
- **Workspace state resets on every lesson move** (`navCount`-keyed),
  so re-navigation back to the same step still starts empty.
- **Conditional zone rendering.** When a step uses only `place_in_comparison`,
  the Stage isn't rendered. When the Compare zone is the only active
  region, it takes the prominent space the Stage usually occupies.
- **CheckMachine is `pass → celebration` or `fail → retake`.** The
  original architecture's remediation / formal-loop / `checkFailed`
  cascade was simplified at the user's request — unlimited retries,
  no terminal failure.
- **Per-question ✓ / ✘ overlay** during the check chapter. Flashes for
  1.2s, auto-dismisses, then the next question (or the retake card,
  on q5) takes the rail.
- **`transitionTo` clears `state.feedback`.** Option feedback never
  bleeds across step boundaries.
- **Audio gated on the StageCard.** While a chapter-transition overlay
  is up, the next prompt's mp3 is paused. Dismissing the card
  immediately starts it.
- **First-tap autoplay primer.** Browsers block audio autoplay before
  any user gesture; we satisfy the gate invisibly on the first global
  pointer / key event.
- **`celebrationFreePlay` is a UI-only override.** Tapping "Show me
  harder fractions" flips the right panel into a sandbox; the engine
  stays parked at celebration.
- **`lesson-script.ts` lives at the repo root** (the user-authored
  content) and is imported via the `@lesson-script` tsconfig + Vitest
  path alias.

## Screenshots

Captured at iPad-landscape (1194×834) by the Playwright suite. PNGs live
in `docs/screenshots/` and are regenerated by `npm run test:e2e`.

| | |
|---|---|
| **Lesson at hook_story** — the rail with profile, chapter navigator, scripted tutor, and AI helper. | ![Hook story](docs/screenshots/scripted-tutor-ipad-landscape.png) |
| **Fraction World** — fraction-wall tray + Stage + two Compare lanes; Split / Combine / Undo / Reset. | ![Fraction world](docs/screenshots/fraction-world-ipad-landscape.png) |
| **check_q4 arranged** — 1/2 in Lane A and four 1/8 in Lane B, ready to Submit. | ![check_q4 arranged](docs/screenshots/check-q4-arranged.png) |

## Tests at a glance

**Vitest** — 164 tests across:
- Rational fraction helpers (BigInt arithmetic, no float drift)
- Workspace reducer (placement, split, combine, undo, reset, same-zone rule)
- Workspace validator (multiset, mustEqualFraction, comparison lanes, multi-row stage)
- Lesson engine (transitions, onIncorrect normalization, workspace gating, chapter completion, student/admin locking)
- CheckMachine (pass, retake, unlimited retries, settled celebration stability)
- LessonProvider (chapter transitions; fresh-start hook card; mid-lesson resume; retake flow; celebration free-play)
- React components (ScriptedTutor flows; ChapterNavigator menu; AIHelper chips + chapter memory; CelebrationChoice farewell)
- Spoken-text fraction formatter (`spokenPrompt`)

**Playwright** — 18 specs at 1194×834:
- App-shell layout proportions + no vertical scroll
- Drag placement (snap, collision, multi-row, reposition)
- Tap-place + split + the split-row regression
- Continue regression on `explore_notice_halves`
- Full `check_q4` workspace walk to celebration
- Check-chapter retake flow end-to-end
- Celebration free-play unlock
- Layout + look screenshots
