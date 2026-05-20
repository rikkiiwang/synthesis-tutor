"use client";

import { useEffect, useState } from "react";
import styles from "./AppShell.module.css";
import { TutorRail } from "./TutorRail";
import { FractionWorld } from "./FractionWorld";
import { LessonProvider } from "./lesson/LessonProvider";
import { Onboarding } from "./onboarding/Onboarding";
import { ResumeModal } from "./lesson/ResumeModal";
import { loadProfile, type StoredProfile } from "@/lib/persistence/local-store";

/**
 * AppShell — the full-screen, iPad-landscape two-pane layout, gated by
 * a localStorage-backed profile. On first visit it shows the onboarding
 * screen; once a profile is stored the rail + manipulative render.
 */
export function AppShell() {
  const [profile, setProfile] = useState<StoredProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setProfile(loadProfile());
    setHydrated(true);
  }, []);

  // Avoid an SSR/client mismatch — render nothing until we've checked
  // localStorage.
  if (!hydrated) return null;

  if (!profile) {
    return <Onboarding onComplete={() => setProfile(loadProfile())} />;
  }

  return (
    <LessonProvider>
      <div className={styles.shell} data-testid="app-shell">
        <TutorRail />
        <FractionWorld />
      </div>
      <ResumeModal />
    </LessonProvider>
  );
}
