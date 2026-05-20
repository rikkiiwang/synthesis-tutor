import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { LessonProvider, useLesson } from "@/components/lesson/LessonProvider";

/** A probe component that surfaces lesson context for assertions. */
function Probe() {
  const { currentStep, currentChapter, submitAnswer } = useLesson();
  return (
    <div>
      <span data-testid="step">{currentStep.id}</span>
      <span data-testid="chapter">{currentChapter}</span>
      <button
        data-testid="answer"
        onClick={() => submitAnswer({ kind: "choice", optionId: "mia" })}
      >
        answer
      </button>
    </div>
  );
}

describe("LessonProvider / useLesson", () => {
  it("exposes the initial lesson step", () => {
    render(
      <LessonProvider>
        <Probe />
      </LessonProvider>,
    );
    expect(screen.getByTestId("step").textContent).toBe("hook_story");
    expect(screen.getByTestId("chapter").textContent).toBe("hook");
  });

  it("advances the step when an action callback runs", () => {
    render(
      <LessonProvider>
        <Probe />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("answer"));
    expect(screen.getByTestId("step").textContent).toBe("hook_setup");
  });

  it("records a check-stage answer into the check machine", () => {
    function CheckProbe() {
      const { setMode, goToChapter, submitAnswer, checkMachine, currentStep } =
        useLesson();
      return (
        <div>
          <span data-testid="score">{checkMachine.score}</span>
          <span data-testid="cstep">{currentStep.id}</span>
          <button data-testid="admin" onClick={() => setMode("admin")}>
            admin
          </button>
          <button data-testid="goto" onClick={() => goToChapter("check")}>
            goto
          </button>
          <button
            data-testid="answer"
            onClick={() => submitAnswer({ kind: "numeric", value: 3 })}
          >
            answer
          </button>
        </div>
      );
    }
    render(
      <LessonProvider>
        <CheckProbe />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("goto"));
    expect(screen.getByTestId("cstep").textContent).toBe("check_q1");
    // check_q1 is numeric_input expecting 3 — a correct answer tallies.
    fireEvent.click(screen.getByTestId("answer"));
    expect(screen.getByTestId("score").textContent).toBe("1");
  });

  it("marks the lesson passed when the check stage clears the 4/5 bar", async () => {
    function FlowProbe() {
      const l = useLesson();
      return (
        <div>
          <span data-testid="step">{l.currentStep.id}</span>
          <span data-testid="outcome">{l.outcome}</span>
          <button data-testid="admin" onClick={() => l.setMode("admin")}>
            m
          </button>
          <button data-testid="goto" onClick={() => l.goToChapter("check")}>
            g
          </button>
          <button
            data-testid="num"
            onClick={() => l.submitAnswer({ kind: "numeric", value: 3 })}
          >
            n
          </button>
          <button
            data-testid="multi"
            onClick={() =>
              l.submitAnswer({
                kind: "multi_choice",
                optionIds: ["4_6", "6_9", "8_12"],
              })
            }
          >
            x
          </button>
          <button
            data-testid="true"
            onClick={() => l.submitAnswer({ kind: "choice", optionId: "true" })}
          >
            t
          </button>
          <button data-testid="wsok" onClick={() => l.setWorkspaceSatisfied(true)}>
            w
          </button>
          <button data-testid="wssubmit" onClick={() => l.submitCheckWorkspace()}>
            s
          </button>
          <button
            data-testid="frac"
            onClick={() =>
              l.submitAnswer({ kind: "fraction", numerator: 10, denominator: 12 })
            }
          >
            f
          </button>
        </div>
      );
    }
    render(
      <LessonProvider>
        <FlowProbe />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("goto"));
    expect(screen.getByTestId("step").textContent).toBe("check_q1");
    fireEvent.click(screen.getByTestId("num")); // check_q1 -> q2
    fireEvent.click(screen.getByTestId("multi")); // q2 -> q3
    fireEvent.click(screen.getByTestId("true")); // q3 -> q4
    fireEvent.click(screen.getByTestId("wsok"));
    fireEvent.click(screen.getByTestId("wssubmit")); // q4 -> q5
    fireEvent.click(screen.getByTestId("frac")); // q5 -> resolve
    // Engine reaches celebration synchronously, but `outcome` is gated
    // on the per-question feedback overlay clearing (~1.2s).
    expect(screen.getByTestId("step").textContent).toBe("celebration");
    await waitFor(
      () => {
        expect(screen.getByTestId("outcome").textContent).toBe("passed");
      },
      { timeout: 2000 },
    );
  });

  it("routes back to check_q1 with the RetakeCheckCard pending when the check stage finishes below the 4/5 bar", async () => {
    function FailFlowProbe() {
      const l = useLesson();
      return (
        <div>
          <span data-testid="step">{l.currentStep.id}</span>
          <span data-testid="outcome">{l.outcome}</span>
          <span data-testid="retake">
            {l.checkRetakePending ? "yes" : "no"}
          </span>
          <button data-testid="admin" onClick={() => l.setMode("admin")}>
            m
          </button>
          <button data-testid="goto" onClick={() => l.goToChapter("check")}>
            g
          </button>
          <button
            data-testid="wrong-num"
            onClick={() => l.submitAnswer({ kind: "numeric", value: 0 })}
          >
            n
          </button>
          <button
            data-testid="wrong-multi"
            onClick={() =>
              l.submitAnswer({ kind: "multi_choice", optionIds: [] })
            }
          >
            x
          </button>
          <button
            data-testid="wrong-choice"
            onClick={() =>
              l.submitAnswer({ kind: "choice", optionId: "false" })
            }
          >
            t
          </button>
          <button data-testid="wssubmit" onClick={() => l.submitCheckWorkspace()}>
            s
          </button>
          <button
            data-testid="wrong-frac"
            onClick={() =>
              l.submitAnswer({ kind: "fraction", numerator: 1, denominator: 7 })
            }
          >
            f
          </button>
          <button data-testid="dismiss" onClick={l.dismissCheckRetake}>
            d
          </button>
        </div>
      );
    }
    render(
      <LessonProvider>
        <FailFlowProbe />
      </LessonProvider>,
    );
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("goto"));
    fireEvent.click(screen.getByTestId("wrong-num")); // q1 -> q2 (wrong)
    fireEvent.click(screen.getByTestId("wrong-multi")); // q2 -> q3 (wrong)
    fireEvent.click(screen.getByTestId("wrong-choice")); // q3 -> q4 (wrong)
    fireEvent.click(screen.getByTestId("wssubmit")); // q4 -> q5 (no workspace satisfaction → wrong)
    fireEvent.click(screen.getByTestId("wrong-frac")); // q5 -> resolve (wrong)
    // 0/5 — but the retake routing is deferred until the per-question
    // feedback overlay finishes (~1.2s). Immediately after the click
    // the engine is at celebration; we wait for the timer to fire.
    await waitFor(
      () => {
        expect(screen.getByTestId("step").textContent).toBe("check_q1");
        expect(screen.getByTestId("retake").textContent).toBe("yes");
      },
      { timeout: 2000 },
    );
    // Outcome is still in-progress until the student passes a future run.
    expect(screen.getByTestId("outcome").textContent).toBe("in-progress");
    // Dismissing the card clears the pending flag.
    fireEvent.click(screen.getByTestId("dismiss"));
    expect(screen.getByTestId("retake").textContent).toBe("no");
  });

  it("marks chapterTransitionPending whenever the engine crosses a chapter boundary", () => {
    function TransitionProbe() {
      const {
        chapterTransitionPending,
        dismissChapterTransition,
        setMode,
        goToChapter,
      } = useLesson();
      return (
        <div>
          <span data-testid="pending">{chapterTransitionPending ?? "none"}</span>
          <button data-testid="admin" onClick={() => setMode("admin")}>
            m
          </button>
          <button data-testid="go" onClick={() => goToChapter("exploration")}>
            go
          </button>
          <button data-testid="dismiss" onClick={dismissChapterTransition}>
            d
          </button>
        </div>
      );
    }
    render(
      <LessonProvider>
        <TransitionProbe />
      </LessonProvider>,
    );
    // Initial mount at `hook_story` (the very first step). The hook
    // chapter's StageCard should fire so the student sees "A Story —
    // Tap to continue" on a real start (after onboarding or start over).
    expect(screen.getByTestId("pending").textContent).toBe("hook");
    fireEvent.click(screen.getByTestId("dismiss"));
    expect(screen.getByTestId("pending").textContent).toBe("none");
    // Crossing into a new chapter pops the next card.
    fireEvent.click(screen.getByTestId("admin"));
    fireEvent.click(screen.getByTestId("go"));
    expect(screen.getByTestId("pending").textContent).toBe("exploration");
    fireEvent.click(screen.getByTestId("dismiss"));
    expect(screen.getByTestId("pending").textContent).toBe("none");
  });

  it("does NOT pop a StageCard on mid-lesson resume", () => {
    // Pre-seed localStorage so LessonProvider hydrates mid-lesson.
    window.localStorage.setItem(
      "synthesis-tutor:progress:v1",
      JSON.stringify({ currentStepId: "explore_free_play", mode: "student", xp: 0 }),
    );
    function ResumeProbe() {
      const { chapterTransitionPending } = useLesson();
      return (
        <span data-testid="pending">{chapterTransitionPending ?? "none"}</span>
      );
    }
    render(
      <LessonProvider>
        <ResumeProbe />
      </LessonProvider>,
    );
    // Engine resumed in `exploration`; the user wasn't asking for a
    // chapter card, so pending stays clear.
    expect(screen.getByTestId("pending").textContent).toBe("none");
  });

  it("throws when useLesson is used outside a provider", () => {
    // Silence the expected React error boundary console noise.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/LessonProvider/);
    spy.mockRestore();
  });
});
