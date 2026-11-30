import { createRoom } from "@prime-soapbox/database";
import type { CreateRoomRequest, SessionEnvelope } from "@prime-soapbox/shared-types";
import { z } from "zod";
import { jsonError, jsonOk } from "../../../lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createRoomSchema = z.object({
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
  const parsed = createRoomSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("BAD_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request.", 400);
  }
  const input = parsed.data as CreateRoomRequest;
  const envelope = createRoom(input);
  return jsonOk<SessionEnvelope>(envelope, 201);
}
