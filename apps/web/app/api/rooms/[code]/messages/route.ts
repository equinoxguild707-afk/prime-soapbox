import {
  getMessagesForRoom,
  getParticipantLanguages,
  getRoomByCode,
  insertMessage,
} from "@prime-soapbox/database";
import { detectLanguage, translateMessage } from "@prime-soapbox/translation-engine";
import type { Language, MessageRecord, PostMessageRequest } from "@prime-soapbox/shared-types";
import { z } from "zod";
import { jsonError, jsonOk, requireParticipant } from "../../../../../lib/auth";
import { publish } from "../../../../../lib/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

/** Persisted conversation for this room, translations in the viewer's language. */
export async function GET(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const auth = requireParticipant(code, request);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const languageParam = url.searchParams.get("language");
  const language: Language =
    languageParam === "en" || languageParam === "it"
      ? languageParam
      : auth.participant.preferredLanguage;

  const room = getRoomByCode(code)!;
  const messages = getMessagesForRoom(room.id, language);
  return jsonOk<{ messages: MessageRecord[] }>({ messages });
}

const postSchema = z.object({
  content: z.string().min(1, "Message is empty.").max(4000),
  clientId: z.string().min(8).max(64),
});

/**
 * Post a message. The original is stored verbatim and immutable; the
 * translation pipeline fans out to every other participant language.
 * Retries with the same clientId return the existing message (idempotent).
 */
export async function POST(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const auth = requireParticipant(code, request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("BAD_REQUEST", "Request body must be JSON.", 400);
  }
  const parsed = postSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("BAD_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  }
  const input = parsed.data as PostMessageRequest;

  const room = getRoomByCode(code)!;
  const sourceLanguage = detectLanguage(input.content);
  const insert = insertMessage({
    roomId: room.id,
    senderId: auth.participant.id,
    originalText: input.content,
    originalLanguage: sourceLanguage,
    clientId: input.clientId,
  });

  if (insert.kind === "created") {
    const targetLanguages = [
      ...new Set(
        getParticipantLanguages(room.id)
          .map((p) => p.language)
          .filter((lang) => lang !== sourceLanguage)
      ),
    ];
    await translateMessage({
      messageId: insert.messageId,
      roomId: room.id,
      originalText: input.content,
      sourceLanguage,
      targetLanguages,
    });
  }

  // Clients refetch on this event; the refetch is authoritative, so a
  // reconnected or duplicated event never duplicates messages.
  publish(room.id, { type: "message", roomId: room.id, messageId: insert.messageId });

  const messages = getMessagesForRoom(room.id, auth.participant.preferredLanguage);
  const message = messages.find((m) => m.id === insert.messageId) ?? null;
  return jsonOk<{ message: MessageRecord | null }>(
    { message },
    insert.kind === "created" ? 201 : 200
  );
}
