import type { RoomEvent } from "@prime-soapbox/shared-types";
import { requireParticipant } from "../../../../../lib/auth";
import { subscribe } from "../../../../../lib/sse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

/**
 * Server-sent events stream for a room. Membership is verified before the
 * stream opens — unauthenticated clients get 401/403, never a silent stream.
 *
 * EventSource cannot set headers, so the bearer token travels as ?token=.
 * This is a local-milestone trade-off; the durable bus (later milestone)
 * will use short-lived stream credentials.
 */
export async function GET(request: Request, ctx: Ctx): Promise<Response> {
  const { code } = await ctx.params;
  const url = new URL(request.url);
  const auth = requireParticipant(code, request, url.searchParams.get("token"));
  if (!auth.ok) return auth.response;

  const roomId = auth.participant.roomId;
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (event: RoomEvent) => {
        controller.enqueue(
          encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`)
        );
      };
      send({ type: "message", roomId, messageId: "__ready__" } as RoomEvent);

      const unsubscribe = subscribe(roomId, send, () => {
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping ${Date.now()}\n\n`));
        } catch {
          clearInterval(heartbeat);
          unsubscribe();
        }
      }, 25_000);

      // Clean up when the client disconnects.
      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
