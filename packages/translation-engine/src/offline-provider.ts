import type { Language } from "@prime-soapbox/shared-types";
import { lookupFixture } from "./fixtures";
import type { TranslateRequest, TranslateResult, TranslationProvider } from "./types";

/**
 * Deterministic offline translation provider.
 *
 * Purpose: automated tests and the documented demo walkthrough, with zero
 * external calls and zero cost. Behavior:
 *
 *   1. Fixture match (exact, case-insensitive, whitespace-normalized)
 *      → curated demo translation, status "verified" within the demo
 *        provider's own terms.
 *   2. Otherwise → deterministic word-for-word GLOSS. Status is "gloss":
 *      meaning is NOT guaranteed, preserved names and numbers are kept,
 *      unknown words are bracketed, and the UI must label this clearly.
 *
 * Same input always produces the same output — safe for tests.
 */

const LEXICON: Record<string, { en: string; it: string }> = {
  hello: { en: "hello", it: "ciao" },
  hi: { en: "hi", it: "ciao" },
  morning: { en: "morning", it: "mattina" },
  good: { en: "good", it: "buono" },
  night: { en: "night", it: "notte" },
  the: { en: "the", it: "il/la" },
  a: { en: "a", it: "un/una" },
  i: { en: "I", it: "io" },
  you: { en: "you", it: "tu" },
  we: { en: "we", it: "noi" },
  and: { en: "and", it: "e" },
  or: { en: "or", it: "o" },
  is: { en: "is", it: "è" },
  are: { en: "are", it: "siete" },
  am: { en: "am", it: "sono" },
  not: { en: "not", it: "non" },
  "don't": { en: "don't", it: "non" },
  "do": { en: "do", it: "fare" },
  "did": { en: "did", it: "fare(past)" },
  sleep: { en: "sleep", it: "dormire" },
  slept: { en: "slept", it: "dormito" },
  come: { en: "come", it: "venire" },
  go: { en: "go", it: "andare" },
  tomorrow: { en: "tomorrow", it: "domani" },
  today: { en: "today", it: "oggi" },
  furnace: { en: "furnace", it: "fornace" },
  server: { en: "server", it: "server" },
  plate: { en: "plate", it: "piastra" },
  plates: { en: "plates", it: "piastre" },
  fire: { en: "fire", it: "fuoco" },
  call: { en: "call", it: "chiamare" },
  know: { en: "know", it: "sapere" },
  sent: { en: "sent", it: "mandato" },
  to: { en: "to", it: "a" },
  in: { en: "in", it: "in" },
  at: { en: "at", it: "alle" },
  on: { en: "on", it: "il giorno" },
  of: { en: "of", it: "di" },
  yes: { en: "yes", it: "sì" },
  no: { en: "no", it: "no" },
  // Italian → English
  ciao: { it: "ciao", en: "hello/bye" },
  buongiorno: { it: "buongiorno", en: "good morning" },
  buonanotte: { it: "buonanotte", en: "good night" },
  sono: { it: "sono", en: "am/are" },
  sei: { it: "sei", en: "are-you" },
  stasera: { it: "stasera", en: "tonight" },
  domain: { it: "domain", en: "domain" },
  domani: { it: "domani", en: "tomorrow" },
  oggi: { it: "oggi", en: "today" },
  non: { it: "non", en: "not" },
  e: { it: "e", en: "and" },
  o: { it: "o", en: "or" },
  io: { it: "io", en: "I" },
  tu: { it: "tu", en: "you" },
  noi: { it: "noi", en: "we" },
  il: { it: "il", en: "the" },
  la: { it: "la", en: "the" },
  le: { it: "le", en: "the(plural)" },
  un: { it: "un", en: "a" },
  una: { it: "una", en: "a" },
  per: { it: "per", en: "for" },
  con: { it: "con", en: "with" },
  che: { it: "che", en: "that/what" },
  bene: { it: "bene", en: "well" },
  fornace: { it: "fornace", en: "furnace" },
  fuoco: { it: "fuoco", en: "fire" },
  piastra: { it: "piastra", en: "plate" },
  chiamo: { it: "chiamo", en: "call" },
  capisco: { it: "capisco", en: "understand" },
  "sì": { it: "sì", en: "yes" },
  grazie: { it: "grazie", en: "thanks" },
  prego: { it: "prego", en: "you're welcome" },
};

const NUMBER_RE = /^\d+([.,:]\d+)*$/;
const PUNCT_TRAILING = /[.!?,;:]+$/;

export class OfflineTranslationProvider implements TranslationProvider {
  readonly id = "offline-demo";
  readonly isDemo = true;

  async translate(request: TranslateRequest): Promise<TranslateResult> {
    const { text, sourceLanguage, targetLanguage } = request;
    if (sourceLanguage === targetLanguage) {
      return {
        text,
        literalBackTranslation: text,
        status: "gloss",
        uncertaintyNote: null,
      };
    }

    const fixture = lookupFixture(sourceLanguage, text);
    if (fixture && fixture.target === targetLanguage) {
      return {
        text: fixture.text,
        literalBackTranslation: fixture.literalBackTranslation,
        status: "verified",
        uncertaintyNote: fixture.uncertaintyNote,
        alternatives: fixture.alternatives,
      };
    }

    return this.gloss(text, sourceLanguage, targetLanguage);
  }

  /** Deterministic word-for-word gloss. Unknown words stay visible in brackets. */
  private gloss(text: string, source: Language, target: Language): TranslateResult {
    const tokens = text.split(/\s+/).filter(Boolean);
    const rendered: string[] = tokens.map((raw) => {
      const punct = raw.match(PUNCT_TRAILING)?.[0] ?? "";
      const word = raw.slice(0, raw.length - punct.length).toLowerCase();
      if (NUMBER_RE.test(word)) return raw; // numbers preserved verbatim
      const entry = LEXICON[word];
      if (entry && entry[target]) return entry[target] + punct;
      return `[${word}]${punct}`; // unknown: kept visible, clearly bracketed
    });
    const glossText = rendered.join(" ");
    return {
      text: glossText,
      literalBackTranslation: glossText,
      status: "gloss",
      uncertaintyNote:
        "Demo provider: word-for-word gloss, not a verified translation. " +
        "Bracketed words are unknown to the demo lexicon. Check the original.",
    };
  }
}

/** Provider that always fails — used to verify failure handling and retry. */
export class FailingTranslationProvider implements TranslationProvider {
  readonly id = "failing-test";
  readonly isDemo = true;
  async translate(_request: TranslateRequest): Promise<TranslateResult> {
    throw new Error("FailingTranslationProvider: configured to fail (TRANSLATION_PROVIDER=failing)");
  }
}
