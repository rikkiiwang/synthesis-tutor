/**
 * localStorage-backed persistence — the "mock/local fallback" the user
 * asked for. Real Supabase remains a follow-up; this layer mirrors the
 * shape of profile + progress so a future Supabase swap is mechanical.
 *
 * All accessors guard against SSR / private-mode / quota exceptions so a
 * missing or unwritable localStorage degrades to in-memory only.
 */

const PROFILE_KEY = "synthesis-tutor:profile:v1";
const PROGRESS_KEY = "synthesis-tutor:progress:v1";

export interface StoredProfile {
  name: string;
  avatar: string;
}

export interface StoredProgress {
  currentStepId: string;
  mode: "student" | "admin";
  /**
   * Lifetime XP. Increments per correct answer + per workspace satisfaction.
   * Optional for backward compatibility with older saved progress.
   */
  xp?: number;
}

function safeStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(key: string): T | null {
  const store = safeStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (raw == null) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    /* quota or private mode — no-op */
  }
}

function remove(key: string): void {
  const store = safeStorage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    /* no-op */
  }
}

export function loadProfile(): StoredProfile | null {
  const p = readJson<StoredProfile>(PROFILE_KEY);
  if (!p || typeof p.name !== "string" || typeof p.avatar !== "string") return null;
  return p;
}
export function saveProfile(profile: StoredProfile): void {
  writeJson(PROFILE_KEY, profile);
}
export function clearProfile(): void {
  remove(PROFILE_KEY);
}

export function loadProgress(): StoredProgress | null {
  const p = readJson<StoredProgress>(PROGRESS_KEY);
  if (!p || typeof p.currentStepId !== "string") return null;
  if (p.mode !== "student" && p.mode !== "admin") return null;
  return p;
}
export function saveProgress(progress: StoredProgress): void {
  writeJson(PROGRESS_KEY, progress);
}
export function clearProgress(): void {
  remove(PROGRESS_KEY);
}

export function clearAll(): void {
  clearProfile();
  clearProgress();
}
