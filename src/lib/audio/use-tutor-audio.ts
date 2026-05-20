"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MUTE_KEY = "fraction-world.tutor-voice-muted";
/** Where the generation script writes its mp3 output. */
const AUDIO_BASE = "/audio/prompts";

/** Read the persisted mute preference (defaults to off — voice is on). */
function loadMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

function saveMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    // best-effort persistence; ignore quota errors
  }
}

/**
 * Resolve a stepId to its mp3 URL. The generation script writes
 * `<stepId>.mp3` for every step in the lesson, so a 1:1 mapping is enough.
 */
function audioUrlFor(stepId: string): string {
  return `${AUDIO_BASE}/${stepId}.mp3`;
}

/**
 * One module-scoped audio element, shared across the lesson. Re-creating
 * an `Audio()` per step churns memory and re-triggers the autoplay gate;
 * a single element that we just re-`src` plays cleanly.
 */
let sharedAudio: HTMLAudioElement | null = null;
function getAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (sharedAudio) return sharedAudio;
  sharedAudio = new Audio();
  sharedAudio.preload = "auto";
  return sharedAudio;
}

/**
 * The first user gesture on the page unlocks audio playback for the rest
 * of the session. We satisfy the gate invisibly: on the first pointerdown
 * we issue a `play()` against the (still-empty) audio element so the
 * browser counts the gesture as audio permission. After that, swapping
 * `audio.src` and calling `play()` on step change Just Works.
 */
let audioUnlocked = false;
function primeAudioOnce(): void {
  if (typeof window === "undefined") return;
  if (audioUnlocked) return;
  const handler = () => {
    audioUnlocked = true;
    document.removeEventListener("pointerdown", handler, true);
    document.removeEventListener("keydown", handler, true);
    const a = getAudio();
    if (!a) return;
    // Try to satisfy the autoplay policy. A failed play() here is fine —
    // the gesture itself counts even if there's nothing to play yet.
    a.play().catch(() => {});
    a.pause();
  };
  document.addEventListener("pointerdown", handler, true);
  document.addEventListener("keydown", handler, true);
}

/**
 * useTutorAudio — auto-plays a per-step mp3 (generated offline via
 * ElevenLabs) when the step changes. Falls back to silence if the file
 * isn't on disk yet (404). Honors a persistent mute toggle so a learner
 * or presenter can silence the voice entirely.
 *
 * `paused` defers playback while a chapter-transition overlay is up —
 * we don't want the next chapter's first prompt to start speaking under
 * the StageCard. When `paused` flips back to false, the current step's
 * audio plays.
 */
export function useTutorAudio(
  stepId: string,
  options: { paused?: boolean } = {},
): {
  muted: boolean;
  toggleMuted: () => void;
} {
  const paused = options.paused ?? false;
  const [muted, setMuted] = useState<boolean>(() => loadMuted());
  const lastPlayedRef = useRef<string | null>(null);

  // Hook up the one-shot interaction primer the first time the hook
  // mounts. Safe to call repeatedly — primeAudioOnce is idempotent.
  useEffect(() => {
    primeAudioOnce();
  }, []);

  // Auto-play on step change. We compare against lastPlayedRef so a
  // re-render that doesn't change the step doesn't restart the audio.
  // While `paused` is true we don't update lastPlayedRef, so when it
  // flips false this effect re-runs and plays the now-current step.
  useEffect(() => {
    if (muted) return;
    if (paused) {
      // A new chapter just started but the StageCard is still up — stop
      // any audio that may already be playing from the previous step and
      // wait for the dismiss. The next pass (paused === false) will play.
      const audio = getAudio();
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      return;
    }
    if (lastPlayedRef.current === stepId) return;
    lastPlayedRef.current = stepId;
    const audio = getAudio();
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    audio.src = audioUrlFor(stepId);
    // Browser autoplay policy: this may reject on the very first call of
    // the session if the user hasn't interacted yet. That's fine — the
    // primer above grants the permission on the first tap, and from then
    // on play() succeeds without any extra clicks.
    audio.play().catch(() => {
      // file missing (404) or autoplay rejected — fail silent
    });
  }, [stepId, muted, paused]);

  const toggleMuted = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      saveMuted(next);
      if (next) {
        const a = getAudio();
        if (a) {
          a.pause();
          a.currentTime = 0;
        }
      }
      return next;
    });
  }, []);

  return { muted, toggleMuted };
}
