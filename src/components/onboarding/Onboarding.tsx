"use client";

import { useState } from "react";
import { saveProfile } from "@/lib/persistence/local-store";
import styles from "./Onboarding.module.css";

const AVATARS = ["🦊", "🐼", "🐙", "🐝", "🦉", "🐧"];

/**
 * First-visit onboarding — collects the student's name and an avatar,
 * stores them in localStorage, and signals the parent to swap in the
 * lesson. This is the mock/local profile layer; real Supabase would
 * write to a `profiles` table instead.
 */
export function Onboarding({ onComplete }: { onComplete: () => void }) {
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(AVATARS[0]);

  const canSubmit = name.trim().length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    saveProfile({ name: name.trim(), avatar });
    onComplete();
  };

  return (
    <main
      className={styles.shell}
      data-testid="onboarding"
      aria-label="Set up your learner profile"
    >
      <form className={styles.card} onSubmit={submit}>
        <h1 className={styles.title}>Welcome to the Fraction Tutor!</h1>
        <p className={styles.subtitle}>
          Pick an avatar and tell us what to call you.
        </p>

        <label className={styles.label} htmlFor="onb-name">
          Your name
        </label>
        <input
          id="onb-name"
          data-testid="onboarding-name"
          className={styles.input}
          autoFocus
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
          placeholder="What should we call you?"
        />

        <span className={styles.label}>Avatar</span>
        <div className={styles.avatars} data-testid="onboarding-avatars">
          {AVATARS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              data-testid={`avatar-${emoji}`}
              className={
                emoji === avatar
                  ? `${styles.avatar} ${styles.avatarSelected}`
                  : styles.avatar
              }
              aria-pressed={emoji === avatar}
              onClick={() => setAvatar(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>

        <button
          type="submit"
          data-testid="onboarding-submit"
          className={styles.submit}
          disabled={!canSubmit}
        >
          Start the lesson
        </button>
      </form>
    </main>
  );
}
