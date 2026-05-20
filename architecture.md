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

- **Framework:** Next.js
- **Language:** TypeScript
- **UI:** React
- **Styling:** CSS modules, plain CSS, or Tailwind
- **AI:** OpenAI Responses API through a server-side Next.js API route
- **Lesson content:** TypeScript or JSON script definitions
- **Manipulative rendering:** SVG or HTML/CSS fraction blocks
- **Animation:** CSS transitions first; Framer Motion optional for split/combine polish

Next.js is recommended because the app needs both a browser UI and a secure server-side place to call the OpenAI API without exposing the API key.

## High-Level Architecture

```mermaid
flowchart LR
  Rail["Tutor Rail"] --> Engine["Scripted Lesson Engine"]
  Navigator["Chapter Navigator"] --> Engine
  Engine --> Board["Fraction World"]
  Board --> Engine
  Engine --> Rail

  Rail --> Helper["AI Helper UI"]
  Helper --> APIRoute["Next.js API Route"]
  APIRoute --> OpenAI["OpenAI Responses API"]

  Engine --> Context["Lesson + Workspace Context"]
  Context --> Helper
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
AppShell
  TutorRail
    TopBar
      CloseButton
      StudentProfile
      PauseButton
    ChapterNavigator
    ScriptedTutor
      Prompt
      ChoiceButtons
      FeedbackMessage
    AIHelper
      PromptChips
      MessageList
      Input

  FractionWorld
    BoardBackground
    FractionStage
    WholeReference
    FractionBlocks
    InteractionControls
    FeedbackAnimation
```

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

The fraction world should represent blocks as structured data rather than hard-coded DOM state.

Example:

```ts
type FractionBlock = {
  id: string;
  numerator: number;
  denominator: number;
  label: string;
  selected: boolean;
  position: "tray" | "stage" | "comparison";
};

type WorkspaceState = {
  blocks: FractionBlock[];
  selectedBlockIds: string[];
  targetFraction?: string;
  locked: boolean;
};
```

For the first prototype, use guided tap/select/action interactions as the baseline. A student can tap a fraction block to select it, then use scripted action buttons such as Split, Combine, or Compare. This keeps the iPad interaction reliable while preserving the feeling of direct manipulation through animation and visual feedback.

Drag-and-drop can be added as a stretch interaction where it directly improves the fraction block experience, such as dragging selected blocks into a comparison zone. Free drawing is out of scope for v1.

Some lesson steps may require structured input beyond buttons. Once the full script is written, the tutor rail can support numeric or short text input for specific prompts.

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

Prompt chips:

- Tell me more
- Give me a hint
- Explain another way
- More practice

Each AI request should include compact lesson context:

```ts
type AIHelperContext = {
  currentLessonStep: string;
  recentTutorMessage: string;
  workspaceState: {
    targetFraction?: string;
    visibleBlocks: string[];
    selectedBlocks: string[];
  };
  studentQuestion: string;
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
   - Ask a small set of final questions.
   - Require correct responses before the lesson completes.

6. Completion
   - Celebrate progress and summarize the key idea.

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

- What should the student profile display beyond name, avatar, and current lesson?
- How much of the AI helper conversation should be preserved in local state during the lesson?
- How is workspace state persisted across reloads, and what is shown on resume?
- What is the canonical list of concept tags for this lesson? (Tentative: `whole_partitioning`, `fraction_naming`, `equivalence_concrete`, `equivalence_pattern`, `equivalence_numeric`, `equivalence_reasoning`, `equivalence_open` — see `src/lib/concepts.ts`.)
- What is the hint escalation policy when the AI helper is asked for help repeatedly? (Implemented: L1 open question → L2 tool pointer → L3 near-answer, resets per step.)
