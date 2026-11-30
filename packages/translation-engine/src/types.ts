import type { Language, TranslationStatus } from "@prime-soapbox/shared-types";

/** Selectable translation modes (directive §4). Stage 0/1 defaults to strict fidelity. */
export type TranslationMode =
  | "strict-fidelity"
  | "natural-equivalent"
  | "literal"
  | "technical"
  | "comparative";

export interface TranslateRequest {
  text: string;
  sourceLanguage: Language;
  targetLanguage: Language;
  mode?: TranslationMode;
  /** Recent message originals for context resolution (unused by offline provider). */
  context?: string[];
}

export interface TranslateResult {
  text: string;
  literalBackTranslation: string;
  /** 'verified' only when the provider trusts its own output AND it passed integrity checks. */
  status: Exclude<TranslationStatus, "failed">;
  uncertaintyNote: string | null;
  /** Alternative renderings when genuine ambiguity exists. */
  alternatives?: string[];
}

export class TranslationProviderError extends Error {
  constructor(
    message: string,
    readonly providerId: string,
    readonly retryable = true
  ) {
    super(message);
    this.name = "TranslationProviderError";
  }
}

/**
 * Translation provider contract. Live providers (local models, model APIs,
 * dedicated services, browser-connected sessions) implement this interface.
 * The application never binds to a concrete provider outside the factory.
 */
export interface TranslationProvider {
  readonly id: string;
  /** True when output is demo-grade and must be labeled as such in the UI. */
  readonly isDemo: boolean;
  translate(request: TranslateRequest): Promise<TranslateResult>;
}

export interface TranslationEngineConfig {
  provider: string;
  /** Names that must survive translation verbatim. */
  preservedNames: string[];
}
