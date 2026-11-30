import { authenticate, type AuthenticatedParticipant } from "@prime-soapbox/database";
import type { ApiError } from "@prime-soapbox/shared-types";

/**
 * Server-side room access verification. Every read, post, and live-update
 * request must present a room-scoped bearer token. No token → 401; token
 * not valid for this room → 403 (valid credential, wrong room).
 */

export function extractBearer(request: Request, queryToken?: string | null): string | null {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  // EventSource cannot set headers; the events endpoint passes ?token= instead.
  return queryToken?.trim() || null;
}

export type AuthResult =
  | { ok: true; participant: AuthenticatedParticipant }
  | { ok: false; response: Response };

export function requireParticipant(roomCode: string, request: Request, queryToken?: string | null): AuthResult {
  const token = extractBearer(request, queryToken);
  if (!token) {
    return {
      ok: false,
      response: jsonError("UNAUTHORIZED", "Missing bearer token.", 401),
    };
  }
  const participant = authenticate(roomCode, token);
  if (!participant) {
    return {
      ok: false,
      response: jsonError("FORBIDDEN", "Token is not valid for this room.", 403),
    };
  }
  return { ok: true, participant };
}

export function jsonError(code: ApiError["code"], error: string, status: number): Response {
  return Response.json({ error, code } satisfies ApiError, { status });
}

export function jsonOk<T>(body: T, status = 200): Response {
  return Response.json(body, { status });
}
