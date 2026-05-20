/**
 * Tutor audio generation — reads every prompt from `lesson-script.ts`,
 * runs it through the fraction formatter so notation reads naturally,
 * calls the ElevenLabs Text-to-Speech API, and writes one mp3 per step
 * into `public/audio/prompts/`.
 *
 * Run with:
 *   npm run generate-audio
 *
 * Requires `ELEVENLABS_API_KEY` in `.env.local` (or the environment).
 *
 * Idempotent: a `manifest.json` records the prompt text + voice id used
 * for each step. Reruns only call the API for steps whose prompt text
 * (or voice id) changed. Delete `public/audio/prompts/` to force a full
 * regeneration.
 */
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { spokenPrompt } from "@/lib/audio/tts";
import { LESSON_STEPS } from "@lesson-script";

// Rachel — calm, warm female. ElevenLabs stock voice.
const DEFAULT_VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const MODEL_ID = "eleven_turbo_v2_5"; // fast + good quality, low cost
const OUTPUT_DIR = path.resolve(process.cwd(), "public/audio/prompts");
const MANIFEST_PATH = path.join(OUTPUT_DIR, "manifest.json");
const SFX_DIR = path.resolve(process.cwd(), "public/audio/sfx");
const SFX_MANIFEST_PATH = path.join(SFX_DIR, "manifest.json");

/**
 * Sound effects generated via ElevenLabs Sound Generation API. Two of
 * them today: a soft cookie-on-table tap when a block lands, and a warm
 * chime when the lesson finishes. Prompts are short, descriptive; the
 * `duration_seconds` is small so playback feels punctual.
 */
const SFX_PROMPTS: ReadonlyArray<{ id: string; text: string; durationSec: number }> = [
  {
    id: "block_place",
    text: "Soft wooden block placed on a table. Warm muted thud. Very short, no reverb, kid-friendly tactile feedback.",
    durationSec: 0.5,
  },
  {
    id: "lesson_complete",
    text: "Warm celebratory ta-da chime, bright and brief, child-friendly. Twinkling completion sound.",
    durationSec: 1.5,
  },
];

interface ManifestEntry {
  /** Hash of the spoken text + voice id — used to skip unchanged prompts. */
  hash: string;
  text: string;
  voiceId: string;
  bytes: number;
  generatedAt: string;
}

type Manifest = Record<string, ManifestEntry>;

/**
 * Tiny .env.local loader. We don't depend on dotenv to keep the script
 * dependency-free; we only need to read `KEY=value` lines from one file.
 */
async function loadEnvLocal(): Promise<void> {
  const file = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(file)) return;
  const text = await readFile(file, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m) continue;
    const [, key, rawValue] = m;
    if (process.env[key] !== undefined) continue; // shell wins
    const value = rawValue.replace(/^['"]|['"]$/g, "");
    process.env[key] = value;
  }
}

async function loadManifest(): Promise<Manifest> {
  if (!existsSync(MANIFEST_PATH)) return {};
  try {
    return JSON.parse(await readFile(MANIFEST_PATH, "utf8")) as Manifest;
  } catch {
    return {};
  }
}

function hashFor(text: string, voiceId: string): string {
  return createHash("sha1").update(`${voiceId}::${text}`).digest("hex");
}

/** Call ElevenLabs TTS, return the mp3 bytes. Throws on non-2xx response. */
async function synthesize(
  apiKey: string,
  voiceId: string,
  text: string,
): Promise<Uint8Array> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "content-type": "application/json",
      accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      model_id: MODEL_ID,
      voice_settings: {
        stability: 0.55,
        similarity_boost: 0.75,
        style: 0.25,
        use_speaker_boost: true,
      },
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "<unreadable>");
    throw new Error(
      `ElevenLabs ${res.status} ${res.statusText} — ${body.slice(0, 240)}`,
    );
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Call ElevenLabs Sound Generation, return the mp3 bytes. Different
 * endpoint from TTS — produces non-speech effects from a text prompt.
 */
async function synthesizeSfx(
  apiKey: string,
  text: string,
  durationSec: number,
): Promise<Uint8Array> {
  const url = "https://api.elevenlabs.io/v1/sound-generation";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "content-type": "application/json",
      accept: "audio/mpeg",
    },
    body: JSON.stringify({
      text,
      duration_seconds: durationSec,
      prompt_influence: 0.5,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "<unreadable>");
    throw new Error(
      `ElevenLabs SFX ${res.status} ${res.statusText} — ${body.slice(0, 240)}`,
    );
  }
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Generate the sound-effects manifest in parallel with the TTS phase.
 * Pulled into its own function to keep `main()` readable.
 */
async function generateSfx(apiKey: string): Promise<{
  generated: number;
  skipped: number;
  failed: number;
}> {
  await mkdir(SFX_DIR, { recursive: true });
  let manifest: Manifest = {};
  if (existsSync(SFX_MANIFEST_PATH)) {
    try {
      manifest = JSON.parse(await readFile(SFX_MANIFEST_PATH, "utf8")) as Manifest;
    } catch {
      manifest = {};
    }
  }

  let generated = 0;
  let skipped = 0;
  let failed = 0;

  for (const sfx of SFX_PROMPTS) {
    const hash = hashFor(sfx.text, `sfx::${sfx.durationSec}`);
    const file = path.join(SFX_DIR, `${sfx.id}.mp3`);
    const cached = manifest[sfx.id];
    if (cached && cached.hash === hash && existsSync(file)) {
      skipped++;
      continue;
    }
    try {
      process.stdout.write(`→ SFX ${sfx.id}: synthesizing… `);
      const bytes = await synthesizeSfx(apiKey, sfx.text, sfx.durationSec);
      await writeFile(file, bytes);
      manifest[sfx.id] = {
        hash,
        text: sfx.text,
        voiceId: `sfx::${sfx.durationSec}s`,
        bytes: bytes.byteLength,
        generatedAt: new Date().toISOString(),
      };
      generated++;
      console.log(`ok (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
    } catch (err) {
      failed++;
      console.log(`FAILED`);
      console.error(`  ${(err as Error).message}`);
    }
  }

  await writeFile(SFX_MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
  return { generated, skipped, failed };
}

async function main(): Promise<void> {
  await loadEnvLocal();
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    console.error(
      "Missing ELEVENLABS_API_KEY. Add it to .env.local — see README.",
    );
    process.exit(1);
  }
  const voiceId = process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID;

  await mkdir(OUTPUT_DIR, { recursive: true });
  const manifest = await loadManifest();

  let generated = 0;
  let skipped = 0;
  let failed = 0;
  const expectedFiles = new Set<string>();

  for (const step of LESSON_STEPS) {
    const stepId = step.id;
    const text = spokenPrompt(step.prompt);
    if (!text) {
      console.log(`· ${stepId}: empty prompt, skipped`);
      continue;
    }
    const hash = hashFor(text, voiceId);
    const file = path.join(OUTPUT_DIR, `${stepId}.mp3`);
    expectedFiles.add(`${stepId}.mp3`);

    const cached = manifest[stepId];
    if (cached && cached.hash === hash && existsSync(file)) {
      skipped++;
      continue;
    }

    try {
      process.stdout.write(`→ ${stepId}: synthesizing… `);
      const bytes = await synthesize(apiKey, voiceId, text);
      await writeFile(file, bytes);
      manifest[stepId] = {
        hash,
        text,
        voiceId,
        bytes: bytes.byteLength,
        generatedAt: new Date().toISOString(),
      };
      generated++;
      console.log(`ok (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
    } catch (err) {
      failed++;
      console.log(`FAILED`);
      console.error(`  ${(err as Error).message}`);
    }
  }

  // Persist the manifest after every batch (even on partial failure) so a
  // rerun resumes where this one left off.
  await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");

  // Surface orphan mp3 files (steps that no longer exist in the script).
  const onDisk = (await readdir(OUTPUT_DIR)).filter((f) => f.endsWith(".mp3"));
  const orphans = onDisk.filter((f) => !expectedFiles.has(f));
  if (orphans.length > 0) {
    console.log(`\nOrphan mp3 files (no matching step): ${orphans.join(", ")}`);
  }

  console.log(
    `\nTTS — generated ${generated}, cached ${skipped}, failed ${failed}.`,
  );

  // SFX phase. Uses the same API key but a different endpoint and its
  // own manifest, so reruns don't re-call the API for unchanged effects.
  console.log("");
  const sfx = await generateSfx(apiKey);
  console.log(
    `SFX — generated ${sfx.generated}, cached ${sfx.skipped}, failed ${sfx.failed}.`,
  );

  if (failed > 0 || sfx.failed > 0) process.exit(2);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
