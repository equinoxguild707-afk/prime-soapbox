import type { RoomEvent } from "@prime-soapbox/shared-types";

/**
 * In-process live-update hub (Stage 0/1 slice).
 *
 * Each dev server process keeps its own subscriber set; SQLite remains the
 * durable source of truth — clients treat events as "refetch" signals, so a
 * missed event costs at most one refresh of consistency, never a duplicate
 * message. Later milestones replace this hub with the durable communications
 * bus (Postgres LISTEN/NOTIFY or Supabase Realtime) without changing the
 * event contract.
 */

interface Client {
  roomId: string;
  enqueue: (event: RoomEvent) => void;
  close: () => void;
}

interface HubState {
  clients: Set<Client>;
}

// Survive Next.js dev-server HMR module reloads.
const globalStore = globalThis as unknown as { __soapboxHub?: HubState };
const state: HubState = (globalStore.__soapboxHub ??= { clients: new Set() });

export function subscribe(roomId: string, enqueue: Client["enqueue"], close: Client["close"]): () => void {
  const client: Client = { roomId, enqueue, close };
  state.clients.add(client);
  return () => {
    state.clients.delete(client);
  };
}

export function publish(roomId: string, event: RoomEvent): void {
  for (const client of state.clients) {
    if (client.roomId !== roomId) continue;
    try {
      client.enqueue(event);
    } catch {
      state.clients.delete(client);
    }
  }
}

export function subscriberCount(roomId: string): number {
  let count = 0;
  for (const client of state.clients) if (client.roomId === roomId) count++;
  return count;
}
