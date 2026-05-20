"use client";

/**
 * Sound-effect playback. Short one-shot sounds that fire on workspace
 * actions and milestones (a block landing, the lesson finishing).
 *
 * Files are produced by `npm run generate-audio` (ElevenLabs Sound
 * Generation) and live under `public/audio/sfx/<id>.mp3`. Missing files
 * fail silent — the helper never throws.
 *
 * Mute follows the same persistent toggle as the tutor voice so the
 * student / presenter can silence everything with one button.
 */

export type SfxId = "block_place" | "lesson_complete";

const SFX_BASE = "/audio/sfx";
const MUTE_KEY = "fraction-world.tutor-voice-muted";
/**
 * Don't fire the same SFX more than once every COOLDOWN_MS — placing
 * a stack of blocks rapidly should still feel rhythmic, not machine-gun.
 */
const COOLDOWN_MS = 80;

/** One reusable `HTMLAudioElement` per effect id, so rapid-fire SFX
 *  don't churn the GC and short tap sounds don't trip over each other. */
const pool: Partial<Record<SfxId, HTMLAudioElement>> = {};
const lastPlayedAt: Partial<Record<SfxId, number>> = {};

function audioFor(id: SfxId): HTMLAudioElement | null {
  if (typeof window === "undefined") return null;
  if (!pool[id]) {
    const a = new Audio(`${SFX_BASE}/${id}.mp3`);
    a.preload = "auto";
    // SFX should be a touch under voice volume — voice is the lesson, SFX
    // is condiment.
    a.volume = 0.75;
    pool[id] = a;
  }
  return pool[id]!;
}

function isMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Play a sound effect. Safe to call before the file exists (silent
 * failure), safe to call from SSR (no-op), and rate-limited so a rapid
 * sequence of placements doesn't stack the same sound on itself.
 */
export function playSfx(id: SfxId): void {
  if (typeof window === "undefined") return;
  if (isMuted()) return;
  const now = Date.now();
  const last = lastPlayedAt[id] ?? 0;
  if (now - last < COOLDOWN_MS) return;
  lastPlayedAt[id] = now;
  const a = audioFor(id);
  if (!a) return;
  try {
    a.currentTime = 0;
    void a.play().catch(() => {
      // file missing or autoplay denied — silent
    });
  } catch {
    // Some browsers throw on setting currentTime before metadata loads;
    // ignore.
  }
}
