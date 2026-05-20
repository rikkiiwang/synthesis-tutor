# Synthesis-Style Fraction Tutor

A one-week prototype of a Synthesis-style math tutor. Teaches **fraction
equivalence** (e.g. 1/2 = 2/4) through a **scripted tutor** in a left rail
and an **interactive fraction-bar manipulative** on the right. Designed for
**iPad in landscape orientation** in a standard web browser.

## What's actually built

| Feature | Status |
|---|---|
| Scripted lesson engine (hook → explore → patterns → break → check → celebrate) | **Working** |
| Tutor Rail: prompt, choice/numeric/fraction/multi-choice controls, feedback, chapter navigator with student/admin mode | **Working** |
| Fraction World manipulative: tray of six block types, stage zone, two comparison lanes, Split / Combine / Reset gated by per-step `enabledActions` | **Working** |
| Check stage: 4-of-5 pass bar with remediation routing and a terminal `checkFailed` state when the bar isn't met | **Working** |
| AI helper side-chat in the rail (four pre-prompt chips + free-text input → server-side `/api/ai-helper` proxy → Anthropic Messages API when `ANTHROPIC_API_KEY` is set, deterministic canned fallback otherwise) | **Wired** — chips and free-text input both return real replies via canned fallback always, and via Anthropic when a key is set. |
| Profile (name + avatar) and lesson progress | **Mock/local mode** — localStorage-backed via `src/lib/persistence/local-store.ts`. First visit shows an onboarding screen; subsequent visits resume the saved step + mode and show the chosen name + avatar in the rail. A "Start over" button (`×` in the rail top-bar) clears it. |
| Real Supabase auth / profile / progress (Postgres + RLS + auth flow) | **Not implemented** — the local-store module mirrors the shape of profile + progress so a future Supabase swap is mechanical; no `@supabase/*` package, no client, no schema in the repo. |

The PRD's core deliverable — a single self-contained lesson with a
conversational tutor and an interactive manipulative — is functional end to
end. The objective-level additions (AI helper, Supabase) remained as
unimplemented gaps when the autonomous build hit its time cap; see
*Implementation notes & known gaps* below.

## Tech stack

- **Next.js 15** (App Router) + **TypeScript** (target ES2020 for BigInt)
- **React 19**, plain CSS + CSS modules
- **Vitest** + **@testing-library/react** for unit / component tests
- **Playwright** for iPad-landscape end-to-end tests (1194×834 viewport)

## Install & run

```bash
# in /Users/rikki/Desktop/Week 4 (or wherever the project lives)
npm install            # installs deps; downloads Playwright Chromium too
npx playwright install chromium    # if the browser wasn't fetched yet

npm run dev            # http://localhost:3000
npm run build          # production build (next build)
npm run start          # serve the production build

npm test               # vitest run (unit + RTL component tests)
npm run test:watch     # vitest watch
npm run test:e2e       # playwright (auto-boots `npm run dev`)

# Tutor voice — generate per-step ElevenLabs mp3s from lesson-script.ts.
# Requires ELEVENLABS_API_KEY in .env.local. Idempotent (only changed
# prompts re-call the API); outputs to public/audio/prompts/.
npm run generate-audio
```

`npm test` and `npm run test:e2e` are both expected to pass green.

## Project structure

```
src/
  app/                  # Next.js App Router (layout, page, globals)
  components/
    AppShell.tsx        # iPad-landscape two-pane split, wraps LessonProvider
    TutorRail.tsx       # left pane, dark
    FractionWorld.tsx   # right pane, the manipulative
    lesson/
      LessonProvider.tsx     # context owning the engine + check machine
      ScriptedTutor.tsx      # prompt, controls, feedback (rail)
      ChapterNavigator.tsx   # chapter list + student/admin toggle (rail)
  lib/
    lesson-engine/      # pure logic: script-index, evaluators, engine,
                        # check-machine
    fraction-world/     # pure logic: fraction model, reducer, validator

lesson-script.ts        # authored content (steps, options, transitions)
e2e/                    # Playwright specs (iPad-landscape viewport)
```

### Three components and how they relate

1. **Tutor Rail** (`TutorRail` → `ChapterNavigator`, `ScriptedTutor`,
   AI-helper placeholder). The graded, visually-primary path.
2. **Scripted Lesson Engine** (`src/lib/lesson-engine/`). The source of
   truth for progression. Pure modules:
   - `script-index` — fast lookup over `lesson-script.ts` + classifies
     transition strings as step-id vs feedback text.
   - `evaluators` — per-interaction-kind answer scoring.
   - `engine` — the `LessonEngine` class: current-step state, history,
     workspace contract (`enabledActions`, `expectedWorkspaceState`,
     `setWorkspaceSatisfied`), chapter navigation, student/admin locking.
   - `check-machine` — the 4-of-5 check stage with remediation routing
     and a terminal `checkFailed` state below the bar.
   `LessonProvider` wraps an engine instance in React context; `useLesson()`
   exposes step / feedback / outcome / chapter state / action callbacks.
3. **Fraction World** (`FractionWorld.tsx` + `src/lib/fraction-world/`).
   Owns a local `useReducer` workspace state, renders the tray / stage /
   two comparison lanes, gates every interaction by the current step's
   `enabledActions`, and reports satisfaction back to the engine via the
   validator on every workspace change *and* every step change.

## Demo path (1–2 minute video)

The chapter navigator has a **student / admin** toggle. Admin mode unlocks
every chapter, which is how a short demo can hit the highlights without
playing the full ~45-minute lesson:

1. Open the app. The lesson starts at the **Hook** chapter
   (`hook_story` — Mia/Leo chocolate bars). Pick any answer; advances to
   `hook_setup`; pick "Let's go!".
2. Now in **Explore** at `explore_free_play` (workspace step). Place one
   **"1 whole"** block in the stage; the Continue button enables; tap it.
3. Continue into the **Patterns** chapter for a `workspace_then_confirm`
   step (`formal_q1`): arm 1/2, **Place here** in lane A; arm 1/4, place
   twice in lane B. The "Yes, they match!" confirm button enables; tap it.
4. Click the navigator's mode toggle to **Admin**, then click
   **Final Check**. Walk a numeric, multi-choice, true/false, then arrive
   at `check_q4` (the workspace check) — place 1/2 in lane A, four 1/8 in
   lane B, tap **Submit**.
5. `check_q5`: type `10 / 12` and Submit. The lesson reaches **Celebrate**
   (`celebration` step).

The Playwright e2e `e2e/check-q4.spec.ts` walks steps 4–5 of this exact
flow and screenshots the arranged proof at `test-results/`.

## Environment variables

There are no required env vars to run the lesson end to end — the AI
helper and Supabase are not yet wired. See `.env.local.example` for the
**planned** Supabase variables (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` — the Supabase **Publishable** key in
the new naming —, and the optional server-only `SUPABASE_SERVICE_ROLE_KEY`
— the **Secret** key). They are documented for future work and are not
consumed by the current code.

**Tutor voice** uses `ELEVENLABS_API_KEY` — set it in `.env.local` and
run `npm run generate-audio` to produce one mp3 per lesson step under
`public/audio/prompts/`. The Next.js runtime never reads this key — it
just plays the pre-generated files. Without the key (or without running
the script) the rail still works; the prompt just doesn't speak.

## Implementation notes & known gaps

This prototype was built in an autonomous "night-shift" run with iterative
Codex reviews. The non-obvious decisions made along the way:

- **TypeScript target raised to ES2020** so the fraction helpers can use
  `BigInt` literals — the rational arithmetic does its math in `BigInt` to
  stay exact even for split-derived denominators.
- **CheckMachine routing simplified.** The `lesson-script.ts`
  `remediationMap` points per-failed-question to specific formal steps;
  the engine's check coordinator collapses both `remediate-round` and
  `formal-loop` directives into a formal-chapter replay. Scoring and the
  one-loop cap stay faithful; the per-question routing is the
  simplification.
- **Below the 4/5 bar, the lesson does NOT celebrate.** It enters a
  terminal `checkFailed` engine state with `outcome === "needs-review"`,
  respecting the script's pass bar while not trapping the student.
- **`formal_q1` script-bug fix.** The step originally enabled only
  `select` + `place_in_comparison`, with no recovery action — a wrong
  placement would have trapped the student. `"reset"` was added to that
  step's `enabledActions`.
- **Comparison zone has two lanes** (A and B) so the workspace can
  represent a genuine equivalence proof (1/2 in one lane, the equivalent
  pieces in the other). The validator requires both lanes non-empty and
  exactly equal.
- **Workspace state resets on every lesson move** (`navCount`-keyed), so
  re-navigation back to the same step still starts from an empty workspace.
- **AI helper rail is wired.** The four pre-prompt chips (Tell me more,
  Give me a hint, Explain another way, More practice) **and a free-text
  question input** POST to a server-side `/api/ai-helper` route. With
  `ANTHROPIC_API_KEY` set, the route calls Anthropic Messages
  (`claude-haiku-4-5`); without a key (or on any error) it returns a
  deterministic canned reply so the demo always works. The helper never
  advances the lesson and check-stage canned replies deliberately
  contain no digits or `/` characters so a fallback cannot leak
  numeric/fraction answers.
- **Profile + progress run in mock/local mode** via
  `src/lib/persistence/local-store.ts` (the "mock fallback" the user
  asked for). First visit shows an onboarding screen that captures name
  + avatar; later visits resume the saved current step and mode. The
  module's `Profile` / `Progress` types mirror what a Supabase row would
  carry, so a future swap is mechanical.
- **Real Supabase auth / profile / progress is not implemented.** No
  `@supabase/*` packages, no client, no schema migration, no row-level
  security policies. The mock layer satisfies the demo; real Supabase is
  a documented follow-up.
- **`lesson-script.ts` lives at the repo root** (the user's authored
  content) and is imported via a `@lesson-script` tsconfig + Vitest path
  alias.

## Screenshots

Captured from the Playwright suite at iPad-landscape (1194×834). The PNGs
live in `docs/screenshots/` and are regenerated by `npm run test:e2e`.

| | |
|---|---|
| **Lesson at hook_story** — the rail with profile, chapter navigator, scripted tutor (prompt + answer choices + feedback), and the AI helper (four chips + free-text input). | ![Hook story](docs/screenshots/scripted-tutor-ipad-landscape.png) |
| **Fraction World** — tray of six block types, Split/Combine/Reset, Stage and two Compare lanes. | ![Fraction world](docs/screenshots/fraction-world-ipad-landscape.png) |
| **check_q4 arranged** — admin-mode navigation has walked the student to the final-check workspace step; 1/2 is in Lane A and four 1/8 blocks are in Lane B, ready to Submit. | ![check_q4 arranged](docs/screenshots/check-q4-arranged.png) |

## Tests at a glance

The full Vitest suite covers:

- the rational fraction helpers (BigInt arithmetic, no float drift),
- the workspace reducer (placement, split, combine, same-zone rule, reset),
- the workspace validator (multiset, mustEqualFraction, comparison lanes),
- the lesson engine (transitions, onIncorrect normalization, workspace
  gating, chapter completion, student/admin locking),
- the check machine (scoring, remediation, one-shot formal-loop,
  immutable terminal outcome),
- the React provider + components (ScriptedTutor flows for choice /
  numeric / fraction / workspace; ChapterNavigator gating; full Fraction
  World ↔ lesson-engine integration).

Playwright covers the iPad-landscape layout, the scripted-tutor smoke flow,
the Fraction World render, and the full `check_q4` workspace walk to the
celebration step.
