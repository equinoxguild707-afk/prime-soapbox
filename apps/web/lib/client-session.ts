"use client";

import type { SessionEnvelope } from "@prime-soapbox/shared-types";

/**
 * Browser-side session persistence. The room-scoped bearer token lives in
 * localStorage so a refresh or reconnect restores the conversation without
 * re-joining. One session slot per room code.
 */

const PREFIX = "soapbox:session:";

export function saveSession(envelope: SessionEnvelope): void {
  localStorage.setItem(`${PREFIX}${envelope.room.code}`, JSON.stringify(envelope));
}

export function loadSession(roomCode: string): SessionEnvelope | null {
  const raw = localStorage.getItem(`${PREFIX}${roomCode}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionEnvelope;
  } catch {
    return null;
  }
}

export function clearSession(roomCode: string): void {
  localStorage.removeItem(`${PREFIX}${roomCode}`);
}

export async function api<T>(
  path: string,
  token: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && "error" in body
        ? String((body as { error: unknown }).error)
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return body as T;
}
