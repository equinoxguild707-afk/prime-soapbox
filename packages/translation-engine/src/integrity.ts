import type { Language } from "@prime-soapbox/shared-types";
import type { TranslateResult } from "./types";

/**
 * Translation integrity verification (directive §4 "Strict translation integrity").
 *
 * Independent checks that run AFTER a provider produces output. Discrepancies
 * downgrade the translation to "unverified" and are surfaced to the user —
 * translation output is data and is never silently trusted.
 */

export interface IntegrityIssue {
  rule: "names" | "numbers" | "negation" | "profanity";
  detail: string;
}

export interface IntegrityOptions {
  preservedNames: string[];
}

const PROFANITY_MAP: Record<string, string> = {
  // English → Italian
  bullshit: "stronzata",
  fuck: "cazzo",
  shit: "merda",
  damn: "dannazione",
  // Italian → English
  stronzata: "bullshit",
  cazzo: "fuck",
  merda: "shit",
};

function extractNumbers(text: string): string[] {
  return (text.match(/\d+(?:[.,:]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
}

function extractNames(text: string, preservedNames: string[]): string[] {
  const found: string[] = [];
  for (const name of preservedNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "u").test(text)) found.push(name);
  }
  return found;
}

function hasNegation(text: string, language: Language): boolean {
  if (language === "en") return /\bnot\b|n't\b/i.test(text);
  return /\bnon\b|\bno\b|\bmai\b|\bnessun/i.test(text);
}

function extractProfanity(text: string): string[] {
  const lowered = text.toLowerCase();
  const matched: string[] = [];
  for (const word of Object.keys(PROFANITY_MAP)) {
    // Word-boundary match; skip words already covered by a longer match
    // (e.g. "shit" inside "bullshit").
    if (!new RegExp(`\\b${word}\\b`, "i").test(lowered)) continue;
    if (matched.some((m) => m.includes(word))) continue;
    matched.push(word);
  }
  return matched;
}

/**
 * Verify a translation against its source. Returns the issues found; an
 * empty array means the output passed all checks.
 */
export function verifyIntegrity(
  source: string,
  sourceLanguage: Language,
  result: TranslateResult,
  options: IntegrityOptions
): IntegrityIssue[] {
  const issues: IntegrityIssue[] = [];
  const translation = result.text;

  // --- Names must survive verbatim ---
  const namesInSource = extractNames(source, options.preservedNames);
  const missingNames = namesInSource.filter(
    (n) => !new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "u").test(translation)
  );
  if (missingNames.length > 0) {
    issues.push({
      rule: "names",
      detail: `Name(s) missing from translation: ${missingNames.join(", ")}`,
    });
  }

  // --- Numbers must survive verbatim ---
  const sourceNumbers = extractNumbers(source);
  const translationNumbers = new Set(extractNumbers(translation));
  const missingNumbers = sourceNumbers.filter((n) => !translationNumbers.has(n));
  if (missingNumbers.length > 0) {
    issues.push({
      rule: "numbers",
      detail: `Number(s) missing or altered: ${missingNumbers.join(", ")}`,
    });
  }

  // --- Negation presence must be preserved (not softened, not invented) ---
  const sourceNegates = hasNegation(source, sourceLanguage);
  const targetLanguage = sourceLanguage === "en" ? "it" : "en";
  const translationNegates = hasNegation(translation, targetLanguage);
  if (sourceNegates && !translationNegates) {
    issues.push({
      rule: "negation",
      detail: "Source contains negation that is absent from the translation.",
    });
  }
  if (!sourceNegates && translationNegates) {
    issues.push({
      rule: "negation",
      detail: "Translation introduces negation absent from the source.",
    });
  }

  // --- Profanity must not be sanitized away ---
  const profanityInSource = extractProfanity(source);
  const loweredTranslation = translation.toLowerCase();
  for (const word of profanityInSource) {
    const expected = PROFANITY_MAP[word];
    if (expected && !loweredTranslation.includes(expected)) {
      issues.push({
        rule: "profanity",
        detail: `Profanity "${word}" appears sanitized (expected "${expected}" or equivalent).`,
      });
    }
  }

  return issues;
}

/** Downgrade a result to "unverified" when integrity checks fail. */
export function applyIntegrity(
  source: string,
  sourceLanguage: Language,
  result: TranslateResult,
  options: IntegrityOptions
): TranslateResult {
  const issues = verifyIntegrity(source, sourceLanguage, result, options);
  if (issues.length === 0) return result;
  const note = issues.map((i) => `[${i.rule}] ${i.detail}`).join(" ");
  return {
    ...result,
    status: "unverified",
    uncertaintyNote: result.uncertaintyNote
      ? `${result.uncertaintyNote} Integrity flags: ${note}`
      : `Integrity flags: ${note}`,
  };
}
