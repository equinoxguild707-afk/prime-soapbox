import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MessageRecord, SessionEnvelope } from "@prime-soapbox/shared-types";

/**
 * API integration tests — route handlers are exercised directly with Web
 * Request objects against a real (temporary) SQLite database. Covers:
 * room creation, invite join, access enforcement, message exchange with
 * translation fan-out, idempotent posting, persistence, failure handling
 * and in-place retry, and room isolation.
 */

process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), "soapbox-api-")), "test.db");
process.env.TRANSLATION_PROVIDER = "offline";

// Imported after env is set — the DB connection is lazy, but env must be
// present before the first data-access call.
const { POST: createRoom } = await import("../../apps/web/app/api/rooms/route");
const { POST: joinRoom } = await import("../../apps/web/app/api/rooms/join/route");
const { GET: getRoom } = await import("../../apps/web/app/api/rooms/[code]/route");
const { GET: getMessages, POST: postMessage } = await import(
  "../../apps/web/app/api/rooms/[code]/messages/route"
);
const { POST: retryTranslation } = await import(
  "../../apps/web/app/api/rooms/[code]/messages/[messageId]/retry/route"
);
const { closeDb } = await import("@prime-soapbox/database");

function jsonRequest(url: string, body: unknown, token?: string): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function authGet(url: string, token?: string): Request {
  return new Request(url, {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function body<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}

let kain: SessionEnvelope;
let alexien: SessionEnvelope;
let outsider: SessionEnvelope;

beforeAll(async () => {
  const created = await createRoom(
    jsonRequest("http://test/api/rooms", {
      displayName: "Kain",
      preferredLanguage: "en",
    })
  );
  expect(created.status).toBe(201);
  kain = await body<SessionEnvelope>(created);

  const inviteCode = kain.inviteUrl.split("/").pop()!;
  const joined = await joinRoom(
    jsonRequest("http://test/api/rooms/join", {
      inviteCode,
      displayName: "Alexièn",
      preferredLanguage: "it",
    })
  );
  expect(joined.status).toBe(200);
  alexien = await body<SessionEnvelope>(joined);
});

afterAll(() => closeDb());

describe("room creation and invites", () => {
  it("creates a room with a human code and invite link", () => {
    expect(kain.room.code).toMatch(/^[A-Z]+-[A-Z]+-\d{2}$/);
    expect(kain.inviteUrl).toMatch(/^\/join\/[0-9a-f]{24}$/);
    expect(kain.token.length).toBeGreaterThan(20);
    expect(kain.participant.isOwner).toBe(true);
  });

  it("rejects an invalid invite code", async () => {
    const response = await joinRoom(
      jsonRequest("http://test/api/rooms/join", {
        inviteCode: "0".repeat(24),
        displayName: "Nobody",
        preferredLanguage: "en",
      })
    );
    expect(response.status).toBe(404);
  });

  it("rejects malformed create payloads", async () => {
    const response = await createRoom(
      jsonRequest("http://test/api/rooms", { displayName: "", preferredLanguage: "it" })
    );
    expect(response.status).toBe(400);
  });
});

describe("room access enforcement", () => {
  it("requires a token to read", async () => {
    const response = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages`),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(response.status).toBe(401);
  });

  it("rejects a token from another room (isolation)", async () => {
    const other = await createRoom(
      jsonRequest("http://test/api/rooms", { displayName: "Outsider", preferredLanguage: "en" })
    );
    outsider = await body<SessionEnvelope>(other);

    const response = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages`, outsider.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(response.status).toBe(403);
  });

  it("rejects posting from another room's participant", async () => {
    const response = await postMessage(
      jsonRequest(
        `http://test/api/rooms/${kain.room.code}/messages`,
        { content: "intrusion", clientId: "intrusion-0001" },
        outsider.token
      ),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(response.status).toBe(403);
  });

  it("room info is only visible to members", async () => {
    const denied = await getRoom(
      authGet(`http://test/api/rooms/${kain.room.code}`, outsider.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(denied.status).toBe(403);
    const allowed = await getRoom(
      authGet(`http://test/api/rooms/${kain.room.code}`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(allowed.status).toBe(200);
    const data = await body<{ participants: { displayName: string }[] }>(allowed);
    expect(data.participants.map((p) => p.displayName)).toContain("Alexièn");
  });
});

describe("message exchange with translation", () => {
  it("Kain posts English; Alexièn receives verified Italian demo translation", async () => {
    const response = await postMessage(
      jsonRequest(
        `http://test/api/rooms/${kain.room.code}/messages`,
        { content: "Hello Alexièn, good morning!", clientId: "msg-kain-0001" },
        kain.token
      ),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(response.status).toBe(201);

    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=it`, alexien.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const message = messages.find((m) => m.originalText === "Hello Alexièn, good morning!")!;
    expect(message.originalLanguage).toBe("en");
    expect(message.translations[0].targetLanguage).toBe("it");
    expect(message.translations[0].text).toBe("Ciao Alexièn, buongiorno!");
    expect(message.translations[0].status).toBe("verified");
    expect(message.translations[0].isDemo).toBe(true);
  });

  it("sender reading in their own language gets no self-translation", async () => {
    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=en`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const message = messages.find((m) => m.originalText === "Hello Alexièn, good morning!")!;
    expect(message.translations).toEqual([]);
  });

  it("Alexièn posts Italian; Kain receives verified English demo translation", async () => {
    await postMessage(
      jsonRequest(
        `http://test/api/rooms/${kain.room.code}/messages`,
        { content: "Non capisco perché il server è spento.", clientId: "msg-alex-0001" },
        alexien.token
      ),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=en`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const message = messages.find(
      (m) => m.originalText === "Non capisco perché il server è spento."
    )!;
    expect(message.originalLanguage).toBe("it");
    expect(message.translations[0].text).toBe("I don't understand why the server is off.");
  });

  it("rep posting with the same clientId is idempotent", async () => {
    const again = await postMessage(
      jsonRequest(
        `http://test/api/rooms/${kain.room.code}/messages`,
        { content: "Hello Alexièn, good morning!", clientId: "msg-kain-0001" },
        kain.token
      ),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    expect(again.status).toBe(200);
    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=en`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const matches = messages.filter((m) => m.originalText === "Hello Alexièn, good morning!");
    expect(matches).toHaveLength(1);
  });

  it("messages persist across reconnect (refetch from clean state)", async () => {
    // A brand new request, simulating a refreshed browser, sees everything.
    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=it`, alexien.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    expect(messages.length).toBeGreaterThanOrEqual(2);
    // Originals persist verbatim for readers of the source language (no
    // self-translation is generated); Kain's verified English rendering of
    // this message was asserted in the previous test.
    const persisted = messages.find(
      (m) => m.originalText === "Non capisco perché il server è spento."
    )!;
    expect(persisted.originalLanguage).toBe("it");
    expect(persisted.translations).toEqual([]);
  });
});

describe("translation failure and retry", () => {
  it("keeps the original readable when the provider fails", async () => {
    process.env.TRANSLATION_PROVIDER = "failing";
    await postMessage(
      jsonRequest(
        `http://test/api/rooms/${kain.room.code}/messages`,
        { content: "This will fail to translate.", clientId: "msg-fail-0001" },
        kain.token
      ),
      { params: Promise.resolve({ code: kain.room.code }) }
    );

    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=it`, alexien.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const failed = messages.find((m) => m.originalText === "This will fail to translate.")!;
    expect(failed.translations[0].status).toBe("failed");
    expect(failed.translations[0].text).toBeNull();
    expect(failed.originalText).toBe("This will fail to translate."); // original intact
  });

  it("retry with the provider restored updates in place — no duplicate message", async () => {
    process.env.TRANSLATION_PROVIDER = "offline";
    const inboxBefore = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=en`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const before = (await body<{ messages: MessageRecord[] }>(inboxBefore)).messages;
    const target = before.find((m) => m.originalText === "This will fail to translate.")!;

    const retried = await retryTranslation(
      new Request(`http://test/api/rooms/${kain.room.code}/messages/${target.id}/retry`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${alexien.token}`,
        },
        body: "{}",
      }),
      { params: Promise.resolve({ code: kain.room.code, messageId: target.id }) }
    );
    expect(retried.status).toBe(200);

    const inboxAfter = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=it`, alexien.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const after = (await body<{ messages: MessageRecord[] }>(inboxAfter)).messages;
    expect(after.filter((m) => m.originalText === "This will fail to translate.")).toHaveLength(1);
    const recovered = after.find((m) => m.originalText === "This will fail to translate.")!;
    expect(recovered.translations[0].status).toBe("gloss"); // offline gloss, never faked as verified
    expect(recovered.translations[0].text).toBeTruthy();
  });

  it("retry on a message from another room is rejected", async () => {
    const inbox = await getMessages(
      authGet(`http://test/api/rooms/${kain.room.code}/messages?language=en`, kain.token),
      { params: Promise.resolve({ code: kain.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(inbox);
    const foreign = await retryTranslation(
      new Request(
        `http://test/api/rooms/${outsider.room.code}/messages/${messages[0].id}/retry`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${outsider.token}`,
          },
          body: "{}",
        }
      ),
      { params: Promise.resolve({ code: outsider.room.code, messageId: messages[0].id }) }
    );
    expect(foreign.status).toBe(404);
  });
});

describe("room isolation", () => {
  it("rooms do not leak messages to each other even for valid members", async () => {
    const ownInbox = await getMessages(
      authGet(`http://test/api/rooms/${outsider.room.code}/messages?language=en`, outsider.token),
      { params: Promise.resolve({ code: outsider.room.code }) }
    );
    const { messages } = await body<{ messages: MessageRecord[] }>(ownInbox);
    expect(messages).toEqual([]);
  });
});
