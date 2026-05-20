"use client";

import { useEffect, useState } from "react";
import {
  clearAll,
  loadProfile,
  loadProgress,
} from "@/lib/persistence/local-store";
import styles from "./ResumeModal.module.css";

/**
 * ResumeModal — shown once on app boot when saved progress indicates the
 * lesson is past the first step. Lets the student resume where they left
 * off or start over. Dismissed permanently for the session via either
 * choice. Per `architecture-optimization.md` § *Resume Mid-Lesson*.
 */
export function ResumeModal() {
  const [show, show_] = useState<{ name: string; step: string } | null>(null);

  useEffect(() => {
    const profile = loadProfile();
    const progress = loadProgress();
    // Only prompt when there's a profile + saved progress that has clearly
    // moved past the lesson's first step. "hook_story" is the default; any
    // other id means a previous session got past it.
    if (
      profile?.name &&
      progress?.currentStepId &&
      progress.currentStepId !== "hook_story"
    ) {
      show_({ name: profile.name, step: progress.currentStepId });
    }
  }, []);

  if (!show) return null;

  const resume = () => show_(null);
  const startOver = () => {
    clearAll();
    window.location.reload();
  };

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="resume-title"
      data-testid="resume-modal"
    >
      <div className={styles.card}>
        <h2 id="resume-title" className={styles.title}>
          Welcome back, {show.name}!
        </h2>
        <p className={styles.body}>
          Pick up where you left off, or start over from the beginning?
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.primary}
            data-testid="resume-button"
            onClick={resume}
          >
            Pick up where I left off
          </button>
          <button
            type="button"
            className={styles.secondary}
            data-testid="start-over-button"
            onClick={startOver}
          >
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}
