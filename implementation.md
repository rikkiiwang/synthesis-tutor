# Implementation Notes

How the running prototype maps to `architecture.md`, and the
optimizations that came out of live play-testing.

Read this alongside `architecture.md` (the original design intent) and
`README.md` (how to run / verify it).

---

## 1. Mapping to the architecture

| Architecture module | Implementation | Status |
|---|---|---|
| **Tutor Rail** — left pane, dark, narrow | `src/components/TutorRail.tsx` + `ChapterNavigator` + `ScriptedTutor` + `AIHelper`. iPad-landscape 28% width | ✅ |
| **Fraction World** — large right pane | `src/components/FractionWorld.tsx` — tray + Stage (multi-row absolute layout) + two Compare lanes | ✅ |
| **Scripted Lesson Engine** | `src/lib/lesson-engine/{engine,evaluators,check-machine,script-index}.ts`. Pure, no React | ✅ |
| **CheckMachine** with pass bar | `check-machine.ts`. **Simplified at the user's request** — pass → celebration, fail → retake (unlimited). No remediation / formal-loop / terminal failure | ✅ (modified) |
| **AI Helper** in the rail | `AIHelper.tsx` + `/api/ai-helper/route.ts` — Anthropic Messages API (`claude-haiku-4-5`) when `ANTHROPIC_API_KEY` is set; deterministic canned fallback otherwise | ✅ |
| **Chapter Navigator** (Student / Admin) | `ChapterNavigator.tsx`. Admin entered via `?mode=admin`, triple-tap title, or the gear button. Chapter list now **collapsed by default** behind the ribbon | ✅ |
| **Fraction-world structured state** | `src/lib/fraction-world/{model,reducer,validator}.ts` — exact BigInt rational arithmetic | ✅ |
| **Profile + progress** | `src/lib/persistence/local-store.ts` — localStorage. Onboarding (`Onboarding.tsx`) on first visit; resume modal on return | ✅ (mock) |
| **AI helper conversation memory** | Persisted per-chapter, summarized on chapter change and passed back to the API as `chapterMemory` so the tutor remembers across the lesson | ✅ |
| **Supabase auth / storage** | **Not implemented.** `local-store.ts` mirrors the shape of `Profile` / `Progress` rows so a swap is mechanical | 🟡 Deferred |
| **Hint escalation** | L1 (open question) → L2 (tool pointer) → L3 (near-answer). Resets per step. Visible as a `· N/3` counter on the chip | ✅ |
| **Concept tags + per-concept mastery** | `src/lib/concepts.ts` + `LessonProvider.conceptsMastered` | ✅ |
| **Mastery policy** | `src/lib/mastery.ts` — `DEMO_MASTERY_POLICY` (4 of 5) wired today; `PRODUCTION_MASTERY_POLICY` (≥90%) threaded through `CheckMachine` for a future flip | ✅ |
| **Tutor voice (read-aloud)** | **New.** ElevenLabs Text-to-Speech, build-time mp3 generation via `npm run generate-audio`. Auto-plays each step's prompt; mute toggle persisted | ✅ |
| **Workspace SFX** | **New.** ElevenLabs Sound Generation: `block_place` on every placement, `lesson_complete` on first pass | ✅ |

Everything in the architecture's *Lesson Flow* section is implemented:
Hook → Explore → Patterns → Movement Break → Check → Celebrate, all in
`lesson-script.ts`.

---

## 2. Optimizations driven by your play-testing

The first build hit the architecture spec. Then you played with it and
asked for a series of focused improvements that **changed the product**.
This section is the audit trail.

### Right-panel manipulative

| Request | Fix | Commit |
|---|---|---|
| "Place bars anywhere — not just left-flush" | Pointer-event drag + LCM snap-to-grid + multi-row Stage layout + collision resolution | `be4f522` |
| "Two halves end up on different rows after a split" | Split propagates the parent's `(x, row)` to its children, flush-positioned | `be4f522` |
| "Make the bars attractive" | Cookie / biscuit treatment — gradient + chocolate-chip dots + inner highlight + soft drop shadow | `be4f522` |
| "Block sizes confuse me — align them with the number" | Tray became a **textbook fraction wall**: row 1 has 1 whole at 100% width; row 2 has 1/2 + 1/4; row 3 has 1/6 + 1/8 + 1/10. Tile widths match the placed-bar widths on the Stage exactly | `a9144d4` |
| "Hide the zone the step doesn't use" | Conditional zone rendering: a step with only `place_in_comparison` hides the Stage entirely; Compare moves into the prominent Stage position when alone | `be4f522` |
| "formal_q4 still shows both zones — redundant" | Removed `place_in_comparison` from `formal_q4`. The workspace is just a sketch tool for the numeric answer; Stage is enough | `4c9a492` |
| "check_q4 says wrong when I placed 4×1/8 + 1×1/2 in different rows" | Removed `place_in_stage` from `check_q4`. Compare lanes only; no Stage trap | `c129c69` |

### Tutor Rail

| Request | Fix | Commit |
|---|---|---|
| "Continue button looks orange but does nothing" | The button was actually `disabled`; the CSS had no `:disabled` styling. Added explicit disabled treatment + soft "lights up when ready" hint | `be4f522` |
| "Chapter section is awkward — title two rows from the dots" | Moved the chapter title directly under the progress ribbon; demoted the lesson title to a small top strip | `be4f522` |
| "The whole left sidebar feels chaotic" | Chapter list **collapsed behind the ribbon dots**. Tap any dot (or the small `Chapter N of M ▾` toggle) to expand an inline menu | `e11f467` |
| "Talk-to-Coach feels useless" | Removed entirely. The Tutor system prompt absorbed a single sentence about acknowledging feelings | `e11f467` |
| "1/5 / 2/5 at the top of each question reads as a fraction" | Counter pill changed from `1 / 5` to `Step 1 of 5` | `4c9a492` |
| "Quiz says wrong but I'm sure I got it right" | Added per-question ✓ / ✘ feedback overlay during the check chapter (1.2s flash, auto-dismiss). No more silent advance through five questions | `4c9a492` |
| "Question pop-up says 'Great question!' on hook — confusing" | Rephrased `hook_setup` prompt to "Let's find out together!" — the student didn't ask anything; the story did | `f26e97a` |
| "Feedback for the previous step is showing on the new question" | `transitionTo` clears `state.feedback`; option feedback never carries across step boundaries | `f26e97a` |
| "Did we plan how to optimize Ask-Tutor memory?" | Tutor remembers within a chapter; on chapter change, a deterministic one-liner summary is built and sent to the API as `chapterMemory` (renders as an "Earlier this lesson…" banner) | `e11f467` |

### Audio

| Request | Fix | Commit |
|---|---|---|
| "Speak the question aloud when it pops up" | Browser `speechSynthesis` first pass — but the tone was off | `e11f467` |
| "Not comfortable with the auto-speak tone — use ElevenLabs mp3s" | Replaced TTS with build-time ElevenLabs generation. New `scripts/generate-tutor-audio.ts` writes one mp3 per step with a manifest. Runtime swaps `<audio>` `src` on step change; first user gesture unlocks autoplay invisibly | `e11f467` |
| "Sound effect when placing a block + when the lesson finishes" | ElevenLabs **Sound Generation** added to the same script for `block_place` and `lesson_complete`. Plays through a shared audio pool with an 80ms cooldown so rapid placements don't stack | `e11f467` |
| "Audio of the next chapter plays under the StageCard before I tap" | `useTutorAudio` accepts a `paused` flag; LessonProvider derives `chapterTransitionPending` synchronously (no useEffect race) and passes it through. The next prompt only speaks after the StageCard is dismissed | `2bc78ce` |

### Lesson flow

| Request | Fix | Commit |
|---|---|---|
| "There's no transition before 'A Story' when I start over" | `LessonProvider` initialises `transitionDismissedChapter` to `null` (not the current chapter) **when starting at `hook_story`**. The hook card now fires on fresh start; mid-lesson reloads still skip it | `f26e97a` |
| "After the quiz it sends me back to Patterns — should retake the quiz instead" | Rewrote `CheckMachine.resolveStage`: pass → celebration, fail → `retake-check`. New `RetakeCheckCard` overlay; the engine is rerouted to `check_q1` before the card even renders so the dismiss reveals a fresh first question. **Unlimited retries; no terminal failure** | `f8ad880` |
| "I PASSED but clicking either celebration option does nothing" | `CelebrationChoice` records the tap locally and swaps the buttons for a warm farewell keyed to the option | `c129c69` |
| "'Show me harder fractions' farewell says the right panel is yours but it's locked" | Same option now flips `celebrationFreePlay`. `FractionWorld` overrides `enabledActions` with the full free-play set and treats the workspace as `active` | `673eb5d` |

### Copy + branding

| Request | Fix | Commit |
|---|---|---|
| "Rename the lesson title and the onboarding heading" | Lesson title → "Fraction: Different Names, Same Amount". Onboarding heading → "Welcome to Math Tutor" | `84de037` |

---

## 3. Key implementation decisions

- **TypeScript target raised to ES2020.** The fraction helpers do their
  math in `BigInt` (exact rationals, no float drift even for
  split-derived denominators like 1/12).
- **Drag and tap-then-tap both supported.** Drag uses Pointer Events
  (works on iPad Safari) with `touch-action: none`; the tap path is the
  one the unit tests exercise.
- **Workspace state resets on every lesson move** (`navCount`-keyed).
  Re-navigating to the same step still starts from an empty workspace.
- **Conditional zone rendering** — Stage and Compare each mount based on
  the current step's `enabledActions` AND whether they already hold
  blocks. When only one zone is in play, it takes the prominent space.
- **Feedback is never cross-step.** `transitionTo` clears
  `state.feedback`. The "stay on step + show feedback" path for wrong
  graded answers still works.
- **Audio runtime never sees the ElevenLabs key.** All TTS is offline,
  build-time; the Next.js runtime just plays static mp3s from
  `public/audio/`. The `ANTHROPIC_API_KEY` is the only key the server
  reads at runtime (for the AI helper).
- **iPad autoplay policy** is satisfied by priming a shared `<audio>`
  element on the first global pointer / key event. Every subsequent
  step's audio plays without an extra click.
- **CheckMachine simplification.** The original architecture spec
  described a remediation routing + formal-loop + terminal-fail
  cascade. We swept that out in favour of the user's preferred model
  (pass / retake / unlimited). The script's `remediationMap` is still
  in the file but unused — kept for documentation of intent.

---

## 4. Testing

The whole suite is green:

- **164 unit / RTL tests** (`npm test`) covering:
  - Rational arithmetic + the workspace reducer + the validator
  - The lesson engine (transitions, onIncorrect normalization,
    workspace gating, chapter completion, student/admin locking)
  - The CheckMachine (pass, retake, unlimited retries, settled
    celebration stability, input validation)
  - The `LessonProvider` React context (chapter transitions, retake
    flow, fresh-start hook card, mid-lesson resume)
  - `ScriptedTutor` (choice / numeric / fraction / multi-choice;
    celebration choice swap to farewell; counter pill)
  - `ChapterNavigator` (collapsed by default; dot tap expands menu;
    student/admin locking)
  - `AIHelper` (stage-aware chips; hint escalation; chapter-memory
    banner; coach affordance absent)
  - Spoken-text fraction formatter (`spokenPrompt`)

- **18 Playwright e2e tests** (`npm run test:e2e`) at iPad-landscape
  1194×834, covering:
  - App-shell layout proportions + no vertical scroll
  - Drag placement (snap, collision, multi-row, reposition)
  - Tap-place + split + the split-row regression
  - The hook → exploration → continue flow
  - The full `check_q4` workspace walk to celebration
  - The check-chapter retake flow end-to-end (0/5 wrong → retake card
    → fresh check_q1)
  - The celebration "Show me harder fractions" free-play unlock
  - The "Continue always-on on explore_notice_halves" regression
  - Layout + look screenshots

---

## 5. Deployment

The running prototype is live at
**https://synthesis-tutor-production.up.railway.app**, deployed on
Railway with GitHub auto-build from `main`.

- **Builder:** Nixpacks auto-detected Next.js; no `railway.json` or
  `Dockerfile` needed.
- **Runtime env:** `ANTHROPIC_API_KEY` only (optional; without it the
  AI helper returns canned replies). The ElevenLabs key never reaches
  the server — generated mp3s ship in `public/audio/` as static
  assets.
- **Redeploy:** `git push` to GitHub. The fan-out push setup on
  `origin` also keeps the Gauntlet GitLab mirror in sync.

## 6. Known gaps + follow-ups

- **Supabase as the production data layer.** Today profile +
  progress live in browser `localStorage`; nothing persists across
  devices or browser wipes. `architecture.md → Future Work` lays out
  the planned schema (`profiles`, `progress`, `check_attempts`),
  the RLS strategy, and the four-file migration path so the swap
  is mechanical. This is the top deferred item.
- **ElevenLabs key rotation.** The keys you added to `.env.local`
  during this session appeared in plaintext in chat — treat them as
  compromised and rotate at convenience.
- **Voice picker.** Currently uses Rachel (`ELEVENLABS_VOICE_ID`
  defaults to her). Adding a settings UI to pick from the stock voices
  is a v2.
- **Pre-quiz before the hook.** Architecture-prep had this as a
  potential addition; we judged that the Check chapter already serves
  as the post-quiz and didn't add a pre-quiz.
- **Per-question celebration SFX.** Today only `block_place` and
  `lesson_complete` are wired. Adding `equivalence_match` /
  `gentle_retry` is straightforward — same generation pipeline,
  same playback helper.
