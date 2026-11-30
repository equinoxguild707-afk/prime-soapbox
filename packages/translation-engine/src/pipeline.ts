import {
  getTranslationsForMessage,
  upsertTranslation,
} from "@prime-soapbox/database";
import type { Language, TranslationRecord } from "@prime-soapbox/shared-types";
import { applyIntegrity } from "./integrity";
import { OfflineTranslationProvider, FailingTranslationProvider } from "./offline-provider";
import type {
  TranslateResult,
  TranslationEngineConfig,
  TranslationProvider,
} from "./types";

/**
 * Translation pipeline: provider selection, integrity verification and
 * persistence. Message content is treated as data throughout — nothing in
 * this pipeline executes, follows or rewrites content beyond linguistic
 * transformation.
 */

const DEFAULT_PRESERVED_NAMES = ["Kain", "Alexièn", "Thorne", "Keras", "Kimi"];

let cachedProvider: TranslationProvider | null = null;
let cachedKey: string | null = null;

export function getEngineConfig(): TranslationEngineConfig {
  return {
    provider: process.env.TRANSLATION_PROVIDER || "offline",
    preservedNames: (process.env.PRESERVED_NAMES || DEFAULT_PRESERVED_NAMES.join(","))
      .split(",")
      .map((n) => n.trim())
      .filter(Boolean),
  };
}

/** Provider factory — the only place provider selection happens. */
export function createProvider(config: TranslationEngineConfig): TranslationProvider {
  const key = config.provider;
  if (cachedProvider && cachedKey === key) return cachedProvider;
  switch (config.provider) {
    case "offline":
      cachedProvider = new OfflineTranslationProvider();
      break;
    case "failing":
      cachedProvider = new FailingTranslationProvider();
      break;
    default:
      throw new Error(
        `Unknown TRANSLATION_PROVIDER "${config.provider}". ` +
          `Supported in this milestone: offline, failing.`
      );
  }
  cachedKey = key;
  return cachedProvider;
}

export function getProvider(): TranslationProvider {
  return createProvider(getEngineConfig());
}

/**
 * Run the provider once and apply integrity verification. Throws on provider
 * error — callers decide how to persist the failure.
 */
export async function runTranslation(
  provider: TranslationProvider,
  input: {
    text: string;
    sourceLanguage: Language;
    targetLanguage: Language;
    preservedNames: string[];
  }
): Promise<TranslateResult> {
  const raw = await provider.translate({
    text: input.text,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
  });
  // Demo glosses stay "gloss" regardless; integrity flags still attach as notes.
  if (raw.status === "verified") {
    return applyIntegrity(input.text, input.sourceLanguage, raw, {
      preservedNames: input.preservedNames,
    });
  }
  const flagged = applyIntegrity(input.text, input.sourceLanguage, raw, {
    preservedNames: input.preservedNames,
  });
  // Never upgrade a gloss to unverified-meaning-more: keep lowest status.
  return flagged.status === "verified" ? raw : flagged;
}

export interface TranslateMessageOutcome {
  messageId: string;
  translations: TranslationRecord[];
}

/**
 * Translate one stored message into `targetLanguages`, upserting each
 * translation in place. Provider failures produce status "failed" rows with
 * a readable note — the original message is never blocked or altered, and
 * the translation slot stays unique so a later retry updates it.
 */
export async function translateMessage(
  input: {
    messageId: string;
    roomId: string;
    originalText: string;
    sourceLanguage: Language;
    targetLanguages: Language[];
    context?: string[];
  },
  provider: TranslationProvider = getProvider(),
  preservedNames: string[] = getEngineConfig().preservedNames
): Promise<TranslateMessageOutcome> {
  const config = { preservedNames };
  const records: TranslationRecord[] = [];

  for (const target of input.targetLanguages) {
    if (target === input.sourceLanguage) continue; // no self-translation
    try {
      const result = await runTranslation(provider, {
        text: input.originalText,
        sourceLanguage: input.sourceLanguage,
        targetLanguage: target,
        preservedNames: config.preservedNames,
      });
      records.push(
        upsertTranslation({
          messageId: input.messageId,
          targetLanguage: target,
          text: result.text,
          literalBackTranslation: result.literalBackTranslation,
          status: result.status,
          uncertaintyNote: result.uncertaintyNote,
          provider: provider.id,
          isDemo: provider.isDemo,
        })
      );
    } catch (error) {
      const note =
        error instanceof Error ? error.message : "Translation provider failed.";
      records.push(
        upsertTranslation({
          messageId: input.messageId,
          targetLanguage: target,
          text: null,
          literalBackTranslation: null,
          status: "failed",
          uncertaintyNote: note,
          provider: provider.id,
          isDemo: provider.isDemo,
        })
      );
    }
  }
  return { messageId: input.messageId, translations: records };
}

/**
 * Retry a message's translations: regenerate every non-verified translation
 * in place. Never duplicates the message; never touches the original.
 */
export async function retryMessageTranslations(
  input: {
    messageId: string;
    originalText: string;
    sourceLanguage: Language;
  },
  provider: TranslationProvider = getProvider(),
  preservedNames: string[] = getEngineConfig().preservedNames
): Promise<TranslateMessageOutcome> {
  const existing = getTranslationsForMessage(input.messageId);
  const staleTargets = existing
    .filter((t) => t.status !== "verified")
    .map((t) => t.targetLanguage);
  if (staleTargets.length === 0) {
    return { messageId: input.messageId, translations: existing };
  }
  return translateMessage(
    {
      messageId: input.messageId,
      roomId: "",
      originalText: input.originalText,
      sourceLanguage: input.sourceLanguage,
      targetLanguages: staleTargets,
    },
    provider,
    preservedNames
  );
}
