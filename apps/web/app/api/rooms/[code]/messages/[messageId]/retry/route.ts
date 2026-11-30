import { getMessageById, getRoomByCode, getTranslationsForMessage } from "@prime-soapbox/database";
import { retryMessageTranslations } from "@prime-soapbox/translation-engine";
import type { TranslationRecord } from "@prime-soapbox/shared-types";
import { jsonError, jsonOk, requireParticipant } from "../../../../../../../lib/auth";
import { publish } from "../../../../../../../lib/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string; messageId: string }> };

/**
 * Retry translation for one message. Updates translation rows in place —
 * the message and its original text are never duplicated or altered.
 */
export async function POST(request: Request, ctx: Ctx): Promise<Response> {
  const { code, messageId } = await ctx.params;
  const auth = requireParticipant(code, request);
  if (!auth.ok) return auth.response;

  const room = getRoomByCode(code)!;
  const message = getMessageById(messageId);
  if (!message || message.roomId !== room.id) {
    return jsonError("NOT_FOUND", "Message not found in this room.", 404);
  }

  const outcome = await retryMessageTranslations({
    messageId: message.id,
    originalText: message.originalText,
    sourceLanguage: message.originalLanguage,
  });
  publish(room.id, { type: "translation", roomId: room.id, messageId: message.id });

  // Return the message's translations for the caller's language when present.
  const all = getTranslationsForMessage(message.id);
  const viewer = all.filter((t) => t.targetLanguage === auth.participant.preferredLanguage);
  const relevant: TranslationRecord[] = viewer.length > 0 ? viewer : outcome.translations;
  return jsonOk<{ translations: TranslationRecord[] }>({ translations: relevant });
}
