import type { Language } from "@prime-soapbox/shared-types";

/**
 * Deterministic source-language detection for the Stage 0/1 slice.
 *
 * Counts Italian markers (diacritics + function words) against English
 * markers. No randomness, no network. Later milestones replace this with
 * the translation agent's own detection pass.
 */

const ITALIAN_WORDS = new Set([
  "il", "la", "lo", "le", "i", "gli", "che", "non", "sono", "una", "uno", "un",
  "per", "con", "delle", "della", "degli", "ciao", "bene", "sto", "sei", "magari",
  "questo", "questa", "come", "dove", "quando", "perché", "anche", "ancora",
  "molto", "tutto", "così", "sia", "hai", "chiama", "chiamo", "veniamo", "capisco",
]);

const ENGLISH_WORDS = new Set([
  "the", "a", "an", "and", "or", "not", "is", "are", "am", "you", "i", "we", "they",
  "hello", "good", "morning", "night", "sleep", "well", "this", "that", "with", "from",
  "to", "of", "in", "on", "at", "it", "what", "why", "how", "when", "did", "do",
]);

export function detectLanguage(text: string): Language {
  const lowered = text.toLowerCase();
  const words = lowered.match(/[a-zàèéìòùç]+/gu) ?? [];

  let italianScore = 0;
  let englishScore = 0;
  for (const word of words) {
    if (/[àèéìòù]/i.test(word)) {
      italianScore += 2; // diacritics are decisive
      continue;
    }
    if (ITALIAN_WORDS.has(word)) italianScore += 1;
    if (ENGLISH_WORDS.has(word)) englishScore += 1;
  }

  return italianScore > englishScore ? "it" : "en";
}
