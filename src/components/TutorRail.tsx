"use client";

import { useEffect, useState } from "react";
import styles from "./TutorRail.module.css";
import { ChapterNavigator } from "./lesson/ChapterNavigator";
import { ScriptedTutor } from "./lesson/ScriptedTutor";
import { AIHelper } from "./lesson/AIHelper";
import { StageCard } from "./lesson/StageCard";
import { RetakeCheckCard } from "./lesson/RetakeCheckCard";
import { CheckFeedbackCard } from "./lesson/CheckFeedbackCard";
import { useLesson } from "./lesson/LessonProvider";
import { clearAll, loadProfile } from "@/lib/persistence/local-store";

/**
 * TutorRail — the left pane. Holds the scripted tutor (the graded core) and
 * the AI helper (secondary). The scripted-tutor and chapter-navigator regions
 * are their own components; later key results wire them to the lesson engine.
 */
export function TutorRail() {
  const [profile, setProfile] = useState<{ name: string; avatar: string } | null>(
    null,
  );
  useEffect(() => {
    setProfile(loadProfile());
  }, []);
  const { xp } = useLesson();

  const startOver = () => {
    clearAll();
    if (typeof window !== "undefined") window.location.reload();
  };

  return (
    <aside
      className={styles.rail}
      data-testid="tutor-rail"
      aria-label="Tutor rail"
    >
      <header
        className={styles.topBar}
        data-testid="rail-top-bar"
        aria-label="Lesson controls"
      >
        <button
          type="button"
          className={styles.iconButton}
          aria-label="Start the lesson over"
          data-testid="start-over"
          title="Start over"
          onClick={startOver}
        >
          ×
        </button>
        <div className={styles.profile} data-testid="student-profile">
          <span className={styles.avatar} aria-hidden="true">
            {profile?.avatar ?? "·"}
          </span>
          <span className={styles.profileName}>
            {profile?.name ?? "Friend"}
          </span>
        </div>
        <div
          className={styles.xp}
          data-testid="xp-counter"
          aria-label={`${xp} stars earned`}
          title="Stars earned"
        >
          <span aria-hidden="true">★</span>
          <span className={styles.xpValue}>{xp}</span>
        </div>
        <button type="button" className={styles.iconButton} aria-label="Pause lesson">
          ‖
        </button>
      </header>

      <ChapterNavigator />

      <ScriptedTutor />

      <AIHelper />

      <StageCard />
      <RetakeCheckCard />
      <CheckFeedbackCard />
    </aside>
  );
}
