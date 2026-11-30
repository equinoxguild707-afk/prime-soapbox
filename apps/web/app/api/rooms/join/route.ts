import { joinRoom } from "@prime-soapbox/database";
import type { JoinRoomRequest, SessionEnvelope } from "@prime-soapbox/shared-types";
import { z } from "zod";
import { jsonError, jsonOk } from "../../../../lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const joinSchema = z.object({
  inviteCode: z.string().trim().min(1, "Invite code is required."),
  displayName: z.string().trim().min(1, "Name is required.").max(40),
  preferredLanguage: z.enum(["en", "it"]),
});

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("BAD_REQUEST", "Request body must be JSON.", 400);
  }
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("BAD_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  }
  const input = parsed.data as JoinRoomRequest;
  const envelope = joinRoom({
    inviteCode: input.inviteCode!,
    displayName: input.displayName,
    preferredLanguage: input.preferredLanguage,
  });
  if (!envelope) {
    return jsonError("NOT_FOUND", "Invalid invite code.", 404);
  }
  return jsonOk<SessionEnvelope>(envelope, 200);
}
