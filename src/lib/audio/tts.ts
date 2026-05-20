/**
 * Spoken-text helpers for the tutor rail. The only export is a pure
 * fraction-aware formatter — `spokenPrompt(text)` rewrites `n/d` into
 * spoken English ("one half", "two thirds") so when the prompt is fed to
 * an audio synthesizer it doesn't read fractions as "one slash two."
 *
 * Used by `scripts/generate-tutor-audio.ts` to pre-process every lesson
 * step's prompt before calling the ElevenLabs API. Pure / side-effect
 * free; safe to import anywhere (SSR, Vitest jsdom, Node script).
 */

/**
 * Map of common fractions used in this lesson to their spoken forms.
 * Anything outside the map falls back to a denominator-name lookup
 * ("nth"), e.g. "5 / 12" → "five twelfths".
 */
const COMMON_FRACTIONS: Record<string, string> = {
  "1/2": "one half",
  "1/3": "one third",
  "2/3": "two thirds",
  "1/4": "one fourth",
  "2/4": "two fourths",
  "3/4": "three fourths",
  "1/6": "one sixth",
  "2/6": "two sixths",
  "3/6": "three sixths",
  "5/6": "five sixths",
  "1/8": "one eighth",
  "2/8": "two eighths",
  "3/8": "three eighths",
  "4/8": "four eighths",
  "1/10": "one tenth",
  "2/10": "two tenths",
  "5/10": "five tenths",
  "1/12": "one twelfth",
};

/** Number → word map for small integers we expect to see in the script. */
const SMALL_NUMBER_WORDS: Record<string, string> = {
  "0": "zero",
  "1": "one",
  "2": "two",
  "3": "three",
  "4": "four",
  "5": "five",
  "6": "six",
  "7": "seven",
  "8": "eight",
  "9": "nine",
  "10": "ten",
  "11": "eleven",
  "12": "twelve",
};

/** Denominator → ordinal-plural word for the fallback formatter. */
const DENOM_WORDS: Record<string, string> = {
  "2": "halves",
  "3": "thirds",
  "4": "fourths",
  "5": "fifths",
  "6": "sixths",
  "7": "sevenths",
  "8": "eighths",
  "9": "ninths",
  "10": "tenths",
  "12": "twelfths",
};

/** Convert a single n/d match to a spoken phrase. */
function spokenFraction(n: string, d: string): string {
  const key = `${n}/${d}`;
  if (COMMON_FRACTIONS[key]) return COMMON_FRACTIONS[key];
  const num = SMALL_NUMBER_WORDS[n] ?? n;
  const den = DENOM_WORDS[d] ?? `over ${d}`;
  return `${num} ${den}`;
}

/**
 * Convert a prompt string into something the speech engine will read
 * cleanly. Replaces `n/d` with the spoken fraction; collapses extra
 * whitespace; leaves the rest alone.
 */
export function spokenPrompt(text: string): string {
  // Replace bare digit-slash-digit sequences only. We do not touch URLs
  // (there are none in the script), and we do not over-match across word
  // boundaries — the regex requires non-digits on either side.
  const replaced = text.replace(/(\d+)\/(\d+)/g, (_m, n: string, d: string) =>
    spokenFraction(n, d),
  );
  return replaced.replace(/\s+/g, " ").trim();
}

