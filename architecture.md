# Fraction Equivalence Tutor Architecture

## Project Summary

This project is a one-week prototype of a Synthesis-style math tutor lesson for elementary fraction equivalence. The lesson teaches that fractions like `1/2` and `2/4` can represent the same amount by combining a scripted tutor flow with an interactive digital fraction manipulative.

The prototype should feel like a guided mathematical playground: the tutor narrates and asks questions, while the student manipulates fraction blocks in a large visual workspace.

## Product Goals

- Build one complete browser-based lesson on fraction equivalence.
- Run well on an iPad in a standard browser, optimized for landscape orientation.
- Keep the main lesson deterministic and demo-safe through a scripted lesson engine.
- Add an always-available AI helper for open questions, hints, explanations, and extra practice.
- Match the broad Synthesis Tutor interaction pattern: a tutor rail beside a large interactive mathematical representation.

## Recommended Tech Stack

- **Framework:** Next.js 15 (App Router)
- **Language:** TypeScript (ES2020 target so `BigInt` literals work in the rational helpers)
- **UI:** React 19
- **Styling:** CSS modules + plain CSS
- **AI (runtime):** Anthropic Messages API (`claude-haiku-4-5`) through a server-side Next.js API route (`/api/ai-helper`)
- **Audio (build-time):** ElevenLabs Text-to-Speech for tutor read-aloud + ElevenLabs Sound Generation for workspace SFX; produced offline by `npm run generate-audio` and shipped as static mp3s in `public/audio/`. The runtime never sees the ElevenLabs key.
- **Lesson content:** A single TypeScript module (`lesson-script.ts`) at the repo root
- **Manipulative rendering:** HTML / CSS bars (no SVG) — Stage uses absolute positioning for x/row, lanes use flex layout
- **Animation:** CSS transitions only (no Framer Motion)

Next.js is the chosen framework because the app needs both a browser UI and a server-side place to proxy the Anthropic API without exposing the key. ElevenLabs is kept entirely offline — running `npm run generate-audio` produces mp3s that ship statically, so no second secret needs to live on the server.

## High-Level Architecture

```mermaid
flowchart LR
  Rail["Tutor Rail"] --> Engine["Scripted Lesson Engine"]
  Navigator["Chapter Navigator"] --> Engine
  Engine --> Board["Fraction World"]
  Board --> Engine
  Engine --> Rail

  Rail --> Helper["AI Helper UI"]
  Helper --> APIRoute["/api/ai-helper"]
  APIRoute --> Anthropic["Anthropic Messages API"]

  Rail --> Audio["Tutor Audio (mp3)"]
  Audio --> StaticMp3["public/audio/*.mp3"]
  GenScript["npm run generate-audio"] -.->|build time| StaticMp3
  GenScript -.-> ElevenLabs["ElevenLabs TTS + SFX"]

  Engine --> Context["Lesson + Workspace Context"]
  Context --> Helper
  Context --> Audio
```

The scripted lesson engine is the source of truth for lesson progression. The AI helper can explain, hint, and generate practice, but it does not decide whether the student passes a lesson step.

## Interface Structure

The interface should be full-screen and Synthesis-inspired.

```text
+-------------------------------------------------------------------+
| Tutor Rail                         Fraction World                  |
| narrow, dark                       large chalkboard workspace      |
|                                                                   |
| [x]  J  Janine v        [pause]    chalkboard / notebook texture   |
|                                                                   |
| Tutor Prompt                                                      |
| Do you think 1/2 and 2/4                                          |
| can be the same amount?                                           |
|                                                                   |
| [Yes, I think so]                                                 |
| [No, not sure yet]                                                |
|                                                                   |
| AI Helper                                                         |
| Ask Tutor                                                         |
| [Tell me more]                                                    |
| [Give me a hint]                                                  |
| [More practice]                                                   |
| [input...]                                                        |
|                                                                   |
|                                   centered fraction blocks         |
|                                   1 whole                         |
|                                   [----------------------]        |
|                                                                   |
|                                   1/2                             |
|                                   [----------]                    |
|                                                                   |
|                                   1/4 + 1/4                       |
|                                   [----][----]                    |
+-------------------------------------------------------------------+
```

### Tutor Rail

The tutor rail sits on the left side of the screen and occupies roughly 25-30% of the width on iPad landscape.

It contains:

- Top controls:
  - close button
  - user profile with avatar, name, and dropdown
  - pause button
- Scripted tutor prompt
- Scripted answer/action buttons
- Optional numeric or short text input when required by the lesson script
- AI helper under the main tutor prompt

The scripted tutor should remain visually primary. The AI helper is always available, but secondary.

### Fraction World

The fraction world occupies the larger right side of the screen.

It contains:

- Chalkboard or notebook-style background
- Large centered fraction model
- Whole reference bar
- Fraction blocks for halves, fourths, and any later extensions
- Split/combine/compare interactions
- Subtle visual feedback when the student reaches the expected state
- Optional playful doodles or ambient marks, kept light enough that the math remains clear

## Component Model

```text
AppShell                            iPad-landscape split; Onboarding gates the lesson
  Onboarding                        First-visit name + avatar capture (localStorage)
  ResumeModal                       "Welcome back, NAME!" on return visits
  TutorRail                         Left pane, narrow, dark
    TopBar
      StartOverButton (×)           clearAll() + reload
      StudentProfile                avatar + name + XP counter
      PauseButton
    ChapterNavigator
      LessonTitle                   triple-tap → admin
      ProgressRibbon                tappable dots; expands the chapter menu
      ChapterTitle + Counter        "Chapter N of 6 ▾" toggle
      ChapterMenu                   collapsed by default
      PresenterToggle               discreet gear; admin in / out
    ScriptedTutor
      PromptHeader                  counter pill "Step N of 5" + voice 🔊 / 🔇
      Prompt
      InteractionControls           choice / multi-choice / numeric / fraction /
                                    workspace / celebration-choice
      FeedbackMessage
      IdleNudge                     fires after ~1.5× maxDurationSec
    AIHelper
      ChapterMemoryBanner           "Earlier this lesson…" carry-over
      StageChipSet                  stage-aware chips (incl. hint escalation)
      FreeTextInput
      MessageList
    StageCard                       chapter-transition overlay (tap-to-continue)
    RetakeCheckCard                 "Almost there!" on a failing check stage
    CheckFeedbackCard               brief ✓ / ✘ between check questions

  FractionWorld                     Right pane, large
    BoardBackground                 chalkboard with ruled lines + chalk-dust
    LockBadge                       "Answer in the panel on the left" (when locked)
    Tray                            fraction-wall layout, three rows
    ActionsRow                      Split / Combine / Undo / Reset (per-step gated)
    Stage                           multi-row absolute layout, collision-aware
    ComparisonZone
      LaneA + LaneB                 flex layout, equivalence-proof semantics
```

`NumberPad` is the on-rail 3×4 keypad used for `numeric_input` and
`fraction_input` steps — it replaces the iOS soft keyboard so the
workspace isn't covered on iPad.

## Lesson Engine

The lesson engine controls the scripted learning path.

Responsibilities:

- Track the current lesson step.
- Track lesson mode: student mode or admin mode.
- Show the correct tutor prompt and options.
- Show chapter progress in the tutor rail.
- Route to a chapter's first step when chapter navigation is allowed.
- Enable or disable fraction world actions based on the current step.
- Validate student choices and workspace states.
- Branch to correct/incorrect feedback.
- Advance through exploration, guided practice, and check-for-understanding.

Example lesson step shape:

```ts
type LessonStep = {
  id: string;
  prompt: string;
  options?: LessonOption[];
  enabledActions: FractionAction[];
  expectedWorkspaceState?: WorkspaceExpectation;
  onCorrect: string;
  onIncorrect?: string;
};
```

## Workflow Navigator

The app should include a compact lesson workflow navigator in the left tutor rail near the student profile. This makes the lesson structure visible and supports short demos without cutting down the full 45-minute script.

Suggested display:

```text
Lesson
Different Names, Same Amount
[ Explore v ]
```

Expanded chapter list:

```text
Hook
Explore
Patterns
Movement Break
Final Check
Celebrate
```

The navigator should support two modes:

- **Student mode:** the student can revisit completed chapters and the current chapter. Future chapters are locked.
- **Admin mode:** any chapter can be selected. This lets an instructor, developer, or demo presenter jump from the hook to a formal question, final check, or celebration within a 1-2 minute video.

Example chapter metadata:

```ts
type LessonMode = "student" | "admin";

type LessonChapter = {
  id: LessonStage;
  title: string;
  description: string;
  firstStepId: string;
  adminVisible: boolean;
};
```

## Fraction World State

Blocks are structured data; rendering reads from the reducer's state. The
shipped shape:

```ts
type FractionBlock = {
  id: string;
  numerator: number;
  denominator: number;
  label: string;
  selected: boolean;
  zone: "tray" | "stage" | "comparison";
  lane?: "a" | "b";   // when zone === "comparison"
  x?: number;          // 0..1, fraction of the Stage width — when on Stage
  row?: number;        // integer row index — when on Stage
};

type WorkspaceState = {
  blocks: FractionBlock[];
  selectedBlockIds: string[];
};
```

The validator is in `src/lib/fraction-world/validator.ts` — it gates on
`expectedWorkspaceState` which carries a `requiredBlocks` multiset, an
optional `mustEqualFraction` target, and a `zone` ("stage" or
"comparison"). For the comparison zone the validator additionally
requires both lanes to be non-empty and exactly equal (a genuine
equivalence proof). For the stage zone the validator accepts any single
row summing to the target — that's what lets the
"build 1 whole 3 different ways" exploration step actually be
satisfiable.

Interaction model:
- **Drag** (Pointer Events with `touch-action: none` so it works on iPad
  Safari). Drag from the tray to a zone. Dropping in the Stage records
  the x offset and a row index (snap to LCM grid, collision-resolved
  against existing bars). Lanes ignore x — equivalence proofs are
  flush-left.
- **Tap-then-tap.** Tap a tray block to "arm" it, tap a zone (or the
  accessible "Place here" button) to drop it. Kept for keyboard
  / reduced-motion users and as the path the unit tests exercise.
- **Selection.** Placed bars are tap-to-select; Split / Combine / Reset
  act on the selection.

Free drawing is out of scope.

Some lesson steps need structured numeric input. The on-rail `NumberPad`
component provides a 3×4 keypad in numeric or fraction mode (two
adjacent stacked input fields with a `/` between).

## AI Helper

The AI helper lives under the scripted tutor in the left rail.

It supports:

- Open-ended student questions
- Hints
- Alternate explanations
- "Tell me more about fractions"
- "Expand on this lesson"
- Additional practice problems

It should not:

- Advance the official lesson
- Mark check-for-understanding answers as passed
- Override scripted tutor feedback
- Give away direct answers during active checks unless framed as a hint

Prompt chips (stage-aware — Check stage restricts to hints only so the
helper can't be coaxed into revealing a graded answer):

- Tell me more
- Give me a hint   (escalates L1 open question → L2 tool pointer → L3
                    near-answer; resets per step)
- Explain another way
- More practice

A free-text input sits below the chips. Each request POSTs to
`/api/ai-helper`, which proxies the Anthropic Messages API
(`claude-haiku-4-5`) when `ANTHROPIC_API_KEY` is set and returns a
deterministic canned reply otherwise. Check-stage canned replies
contain no digits or `/` so a fallback cannot leak numeric answers.

**Chapter memory.** The helper keeps the exchange log within one chapter.
On chapter change it builds a deterministic one-line summary (chips
tapped, hint count, last free-text questions) and:

1. Renders it as an amber "Earlier this lesson…" banner above the new
   chapter's log.
2. Sends it to `/api/ai-helper` as a `chapterMemory` field, which the
   server appends to the system prompt so the LLM remembers across
   chapters without a growing message history.

Each AI request includes compact lesson context:

```ts
type AIHelperContext = {
  currentLessonStep: string;
  currentStage: LessonStage;
  recentTutorMessage: string;
  workspaceState: {
    targetFraction?: string;
    visibleBlocks: string[];
    selectedBlocks: string[];
  };
  studentQuestion?: string;
  hintLevel?: 1 | 2 | 3;     // when chipId === "give-hint"
  chapterMemory?: string;    // one line per past chapter that had activity
};
```

Suggested AI instruction:

```text
You are a warm elementary math tutor helping a child understand fraction equivalence.
Use short explanations, concrete examples, and encouraging language.
Do not control or advance the official lesson.
Do not reveal direct answers to active check-for-understanding questions.
If the student asks for practice, give one small problem at a time.
```

## Lesson Flow

The one-week prototype should include a short complete lesson:

1. Welcome and concept setup
   - Introduce the idea that different fraction names can describe the same amount.

2. Exploration
   - Show a whole bar and a half block.
   - Ask the student to split the half into two equal pieces.

3. Equivalence discovery
   - Show that two fourths align with one half.
   - Ask the student to compare `1/2` and `2/4`.

4. Guided practice
   - Ask the student to build or identify equivalent fractions using the blocks.

5. Check for understanding
   - Ask five final questions.
   - Each answer flashes a brief ✓ / ✘ overlay (`CheckFeedbackCard`) for
     ~1.2 s so the student knows where they stand at the end.
   - **At or above 4/5 → Celebrate.** Below the bar → a
     `RetakeCheckCard` overlay reads "Almost there!"; tapping it routes
     the engine back to `check_q1` with a fresh score. Retakes are
     unlimited; there is no terminal failure outcome.

6. Completion
   - Celebrate progress and summarize the key idea.
   - "Show me harder fractions" on the celebration screen flips a
     `celebrationFreePlay` flag that unlocks the right-panel
     workspace as a sandbox — full tray, all actions, no satisfaction
     check.

## Tutor Audio

Two channels, both produced by **`npm run generate-audio`**
(`scripts/generate-tutor-audio.ts`) and served as static mp3s from
`public/audio/`:

- **Tutor voice (read-aloud).** ElevenLabs Text-to-Speech. One mp3 per
  step. A fraction formatter (`spokenPrompt`) rewrites notation like
  `1/2` to "one half" before the API call so the voice reads
  naturally. The runtime hook (`useTutorAudio`) auto-plays the current
  step's mp3 whenever `stepId` changes; a persistent mute toggle
  (🔊 / 🔇) sits next to the counter pill on the prompt header.
- **Workspace SFX.** ElevenLabs Sound Generation. Today:
  - `block_place` — every drag / tap placement (80 ms cooldown so
    rapid placements feel rhythmic, not machine-gun).
  - `lesson_complete` — fires once when the lesson outcome first
    flips to "passed".

Generation is **idempotent**: each entry in `manifest.json` carries a
hash of `(spoken text + voice id)`, so reruns only call the API for
prompts that changed. The manifest is tracked in git; the mp3s are not.

**Autoplay policy.** The browser blocks audio playback until the user
has interacted with the page at least once. We satisfy that
invisibly: the first global pointer / keydown event triggers a
silent `play()/pause()` on a shared audio element, after which every
step's voice can auto-play on transition.

**Coordinating with chapter transitions.** While the StageCard overlay
is up, `useTutorAudio` is paused (the LessonProvider derives
`chapterTransitionPending` synchronously from a dismissed-chapter
ref). The next chapter's prompt only starts speaking after the card
is tapped.

## Persistence

Profile and lesson progress live in localStorage today, via
`src/lib/persistence/local-store.ts`. The shape of `Profile` /
`Progress` mirrors what a Supabase row would carry so the swap is
mechanical — no `@supabase/*` package, no client, no schema is in the
repo. First visit shows the `Onboarding` screen; later visits resume
the saved step + mode and show a `ResumeModal` ("Welcome back, NAME!")
that offers "Pick up where I left off" or "Start over".

The production data layer is **Supabase** — see `Future Work` below.

## Deployment

The running prototype is deployed on **Railway** with GitHub auto-deploy
from the `main` branch:

- **Live:** https://synthesis-tutor-production.up.railway.app
- **Builder:** Nixpacks (auto-detected Next.js). No `railway.json` or
  `Dockerfile` needed.
- **Runtime env:** `ANTHROPIC_API_KEY` only (optional — the AI helper
  falls back to canned replies without it). The ElevenLabs key is
  build-time only and lives in local `.env.local`; the generated mp3s
  are committed to the repo under `public/audio/`.

Railway runs the compute; the data layer is intentionally absent — see
the next section for the Supabase plan.

## Future Work

### Supabase as the production data layer

The architecture explicitly leaves the data layer for v2 so the
prototype could ship without an auth dependency. Supabase is the
chosen target because it matches the shape of what we already store:

**What it would store**

- `profiles` — one row per student. Mirrors today's `StoredProfile`
  (name + avatar), plus `auth_user_id` for the RLS tie-in.
- `progress` — one row per (student, lesson). Mirrors today's
  `StoredProgress` (`currentStepId`, `mode`, `xp`,
  `conceptsMastered`). Updated on every lesson move.
- `check_attempts` (new) — one row per check question answered.
  Carries `(student_id, step_id, correct, attempted_at)` so a
  teacher dashboard can see where students struggle.
- `tutor_sessions` (optional) — one row per AI-helper exchange if we
  ever want to audit conversations.

**What it would enable**

- **Cross-device resume.** A student who started on an iPad in class
  can finish at home — the same `profile_id` + `progress` row loads.
- **Real accounts.** Supabase Auth (email + magic link, or social)
  replaces the localStorage `Onboarding` capture with a real login.
- **Teacher dashboard.** A `/teacher` route reads from `profiles` +
  `progress` + `check_attempts` (cross-row, RLS-gated to the
  teacher's classroom) and shows who passed, who's stuck, and where.
- **Cohort analytics.** Aggregate `check_attempts` to find the
  question every class fails first.

**Why it's not in today**

The demo runs as a single-presenter walkthrough on one device. The
mock layer (`src/lib/persistence/local-store.ts`) satisfies all the
read/write calls in the existing code; replacing it with Supabase is
a four-file change (load / save / clear + a thin auth wrapper), not
a refactor.

**Migration path (mechanical)**

1. `npm i @supabase/supabase-js` + create the Supabase project.
2. Run SQL migrations for the four tables above with RLS policies
   tying every row to `auth.uid()`.
3. Replace the bodies of `loadProfile` / `saveProfile` /
   `loadProgress` / `saveProgress` with Supabase reads + writes.
   The `Profile` / `Progress` types stay the same.
4. Add a real login screen in front of `LessonProvider` — Supabase
   Auth's drop-in UI handles the form.
5. Set the four env vars (`NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, plus the existing
   `ANTHROPIC_API_KEY`) on Railway.

None of `LessonProvider`, the engine, the UI, or the tests need to
change — they all already talk through `local-store.ts`'s interface.

### Other deferred items

- **Voice picker UI.** Today the tutor speaks in Rachel (ElevenLabs
  stock voice). A settings UI to pick from the stock library is
  straightforward; the existing `ELEVENLABS_VOICE_ID` env var
  already lets you swap with a regenerate.
- **Multi-lesson support.** `lesson-script.ts` is one authored
  module. Multi-lesson would expand to a directory of scripts plus
  a landing page.
- **Pre-quiz.** The architecture-prep doc considered a pre-quiz
  before the hook; we judged the Check chapter as the post-quiz to
  be sufficient and skipped it. Still on the table.

## Interaction Design Rules

- The tutor rail should guide, not dominate.
- The fraction world should be the largest and most visually important part of the app.
- The student should manipulate visible math objects, not just answer chat questions.
- The system should pause when waiting for a workspace action.
- The workspace may be locked during longer tutor explanations.
- Mistakes should trigger warm, useful feedback.
- The AI helper should feel available but not competing with the scripted lesson.

## Initial Implementation Milestones

1. Set up Next.js, TypeScript, and app shell layout.
2. Build the tutor rail with profile, scripted prompt, options, and initial AI helper shell.
3. Build the fraction world background and static fraction blocks.
4. Implement lesson state and scripted step progression.
5. Add block selection and split/combine/compare actions.
6. Connect workspace validation to lesson progression.
7. Add OpenAI-backed AI helper API route.
8. Polish iPad landscape layout and interaction feedback.
9. Write README and record demo video.

## Decisions

- Fraction blocks will use HTML/CSS div-based rendering for v1, backed by structured fraction state.
- V1 will use guided tap/select/action interactions. Drag-and-drop is a stretch interaction, and free drawing is out of scope.
- The tutor rail may support numeric or short text input if the final lesson script requires it.

## Open Questions

- ✅ **Concept tags.** Canonical list locked in `src/lib/concepts.ts`:
  `whole_partitioning`, `fraction_naming`, `equivalence_concrete`,
  `equivalence_pattern`, `equivalence_numeric`,
  `equivalence_reasoning`, `equivalence_open`.
- ✅ **Hint escalation.** L1 open question → L2 tool pointer → L3
  near-answer; counter shown as `· N/3` on the chip; resets per step.
- ✅ **AI helper memory.** Per-chapter exchanges persist; on chapter
  change a deterministic one-line summary is built and pushed to the
  API as `chapterMemory`. Visible to the student as an
  "Earlier this lesson…" banner.
- ✅ **Workspace state on resume.** Workspace resets on every lesson
  move (including the move triggered by resuming saved progress).
  Saved progress restores `currentStepId` + `mode` + `xp`.
- ✅ **Check-stage routing on fail.** Simplified at the user's request
  to `pass → celebration` or `fail → retake` (unlimited). No terminal
  failure outcome.
- 🟡 **Real Supabase wiring.** The local-store mirrors row shape; the
  swap is mechanical but unbuilt.
- 🟡 **Voice picker.** Defaults to Rachel; no settings UI to swap.
- 🟡 **Student profile beyond name + avatar.** Only XP, mastered
  concepts, and resume-step are tracked; no streaks, badges, or
  per-lesson history.
