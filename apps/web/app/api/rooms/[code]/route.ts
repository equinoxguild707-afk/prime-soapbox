import { getRoomByCode, listParticipants, updateParticipantLanguage } from "@prime-soapbox/database";
import { z } from "zod";
import { jsonError, jsonOk, requireParticipant } from "../../../../lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

/** Room info + participant list. Requires room membership. */
export async function GET(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const auth = requireParticipant(code, request);
  if (!auth.ok) return auth.response;

  const room = getRoomByCode(code);
  if (!room) return jsonError("NOT_FOUND", "Room not found.", 404);
  return jsonOk({ room, participants: listParticipants(room.id) });
}

const patchSchema = z.object({
  preferredLanguage: z.enum(["en", "it"]),
});

/** Update the caller's preferred reading language. */
export async function PATCH(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const auth = requireParticipant(code, request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("BAD_REQUEST", "Request body must be JSON.", 400);
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("BAD_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  }
  updateParticipantLanguage(auth.participant.id, parsed.data.preferredLanguage);
  return jsonOk({ participant: { ...auth.participant, preferredLanguage: parsed.data.preferredLanguage } });
}
