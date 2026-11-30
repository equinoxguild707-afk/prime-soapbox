import type { Language } from "@prime-soapbox/shared-types";

/**
 * Deterministic offline translation fixtures (English ↔ Italian).
 *
 * These are the "known fixture messages" for the documented demo walkthrough.
 * Every fixture exercises a translation-integrity rule from the directive:
 * names preserved, numbers preserved, negation preserved, profanity NOT
 * sanitized, possibility-vs-intention kept distinct, meaningfully ambiguous
 * statements annotated instead of resolved.
 */

export interface FixtureEntry {
  source: string;
  target: Language;
  text: string;
  literalBackTranslation: string;
  uncertaintyNote: string | null;
  alternatives?: string[];
}

function key(sourceLanguage: Language, source: string): string {
  return `${sourceLanguage}:${source.trim().replace(/\s+/g, " ").toLowerCase()}`;
}

export const OFFLINE_FIXTURES: FixtureEntry[] = [
  /* ------------------------- English → Italian ------------------------- */
  {
    source: "Hello Alexièn, good morning!",
    target: "it",
    text: "Ciao Alexièn, buongiorno!",
    literalBackTranslation: "Hello Alexièn, good morning!",
    uncertaintyNote: null,
  },
  {
    source: "Did you sleep well?",
    target: "it",
    text: "Hai dormito bene?",
    literalBackTranslation: "Have-you slept well?",
    uncertaintyNote: null,
  },
  {
    // Negation must survive exactly; "did not sleep at all" ≠ "slept little".
    source: "I did not sleep at all.",
    target: "it",
    text: "Non ho dormito affatto.",
    literalBackTranslation: "Not have-I slept at-all.",
    uncertaintyNote: null,
  },
  {
    // Numbers and times preserved verbatim.
    source: "We start the furnace at 18:00 on Friday.",
    target: "it",
    text: "Avviamo la fornace alle 18:00 venerdì.",
    literalBackTranslation: "We-start the furnace at-the 18:00 Friday.",
    uncertaintyNote: null,
  },
  {
    // Profanity is preserved, not sanitized (directive §4).
    source: "This is bullshit and you know it.",
    target: "it",
    text: "Questa è una stronzata e lo sai.",
    literalBackTranslation: "This is a bullshit and it you-know.",
    uncertaintyNote: null,
  },
  {
    // Names and counts preserved; no accidental relationship framing added.
    source: "Kain sent 3 plates to Thorne.",
    target: "it",
    text: "Kain ha mandato 3 piastre a Thorne.",
    literalBackTranslation: "Kain has sent 3 plates to Thorne.",
    uncertaintyNote: null,
  },
  {
    // Possibility vs intention: "might" stays a possibility.
    source: "I might come to Rome next month.",
    target: "it",
    text: "Potrei venire a Roma il mese prossimo.",
    literalBackTranslation: "Might-I to-come to Rome the month next.",
    uncertaintyNote:
      "'Might' marks possibility, not a plan. The Italian keeps it ambiguous between possibility and intention.",
    alternatives: ["Potrei venire a Roma il mese prossimo. (possibility)", "Potrei venire a Roma il mese prossimo. (intention)"],
  },
  {
    // Observation, not accusation: "it looks like" stays an observation.
    source: "It looks like the server is offline.",
    target: "it",
    text: "Sembra che il server sia offline.",
    literalBackTranslation: "It-seems that the server be-subjunctive offline.",
    uncertaintyNote:
      "The Italian subjunctive preserves that this is an observation/hypothesis, not a verified fact.",
  },

  /* ------------------------- Italian → English ------------------------- */
  {
    source: "Ciao Kain, sto bene, e tu?",
    target: "en",
    text: "Hi Kain, I'm well, and you?",
    literalBackTranslation: "Hi Kain, (I) am well, and you?",
    uncertaintyNote: null,
  },
  {
    source: "Non capisco perché il server è spento.",
    target: "en",
    text: "I don't understand why the server is off.",
    literalBackTranslation: "Not understand-I why the server is turned-off.",
    uncertaintyNote: null,
  },
  {
    // "Magari" carries wish/possibility ambiguity — kept, not resolved.
    source: "Magari veniamo domani, non lo so ancora.",
    target: "en",
    text: "Maybe we'll come tomorrow, I don't know yet.",
    literalBackTranslation: "Maybe come-we tomorrow, not it know-I yet.",
    uncertaintyNote:
      "'Magari' mixes wish and possibility. The English 'maybe' keeps it undecided; a firmer reading would be wrong here.",
    alternatives: ["Maybe we'll come tomorrow (possibility)", "If only we came tomorrow (wish)"],
  },
  {
    // Negation preserved: "non è vero" → "is not true", not softened.
    source: "Non è vero quello che hai sentito.",
    target: "en",
    text: "What you heard is not true.",
    literalBackTranslation: "Not is true that-which you-have heard.",
    uncertaintyNote: null,
  },
  {
    // Profanity preserved Italian → English.
    source: "Che cazzo stai facendo con il forno?",
    target: "en",
    text: "What the fuck are you doing with the furnace?",
    literalBackTranslation: "What fuck are-you doing with the furnace?",
    uncertaintyNote: null,
  },
  {
    // Time preserved; "fra due ore" = "in two hours".
    source: "Ti chiamo fra due ore.",
    target: "en",
    text: "I'll call you in two hours.",
    literalBackTranslation: "To-you call-I in two hours.",
    uncertaintyNote: null,
  },
];

const FIXTURE_MAP = new Map<string, FixtureEntry>(
  OFFLINE_FIXTURES.map((f) => {
    const sourceLanguage: Language = f.target === "it" ? "en" : "it";
    return [key(sourceLanguage, f.source), f];
  })
);

export function lookupFixture(sourceLanguage: Language, source: string): FixtureEntry | null {
  return FIXTURE_MAP.get(key(sourceLanguage, source)) ?? null;
}

/** Fixture originals per source language, for the README walkthrough. */
export function fixtureWalkthrough(sourceLanguage: Language): string[] {
  return OFFLINE_FIXTURES.filter(
    (f) => (f.target === "it" ? "en" : "it") === sourceLanguage
  ).map((f) => f.source);
}
