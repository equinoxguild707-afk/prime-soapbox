import { createHash, randomBytes, randomUUID } from "node:crypto";
import type {
  Language,
  MessageRecord,
  ParticipantRecord,
  RoomRecord,
  SessionEnvelope,
  TranslationRecord,
  TranslationStatus,
} from "@prime-soapbox/shared-types";
import { getDb, type Db } from "./connection";

/* ------------------------------------------------------------------ *
 * Prime Soapbox data access layer.
 *
 * Every function is parameterized SQL against SQLite. Room membership is
 * enforced here: reads, posts and live updates all resolve a participant
 * from a bearer token and verify room scoping before touching data.
 * ------------------------------------------------------------------ */

const ADJECTIVES = ["BLUE", "EMBER", "QUIET", "BRAVE", "IRON", "WILD", "CALM", "NEON", "PRIME", "RAPID"];
const NOUNS = ["FOX", "OWL", "ANVIL", "RIVER", "COMET", "FORGE", "SPARROW", "TOWER", "LANTERN", "HARBOR"];

function now(): string {
  return new Date().toISOString();
}

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function generateRoomCode(db: Db): string {
  const stmt = db.prepare("SELECT 1 FROM rooms WHERE code = ?");
  for (let i = 0; i < 50; i++) {
    const code = `${ADJECTIVES[randomBytes(1)[0] % ADJECTIVES.length]}-${NOUNS[randomBytes(1)[0] % NOUNS.length]}-${10 + (randomBytes(1)[0] % 90)}`;
    if (!stmt.get(code)) return code;
  }
  throw new Error("Could not generate a unique room code");
}

function generateInviteCode(db: Db): string {
  const stmt = db.prepare("SELECT 1 FROM rooms WHERE invite_code = ?");
  for (let i = 0; i < 50; i++) {
    const code = randomBytes(12).toString("hex"); // 24 hex chars, capability
    if (!stmt.get(code)) return code;
  }
  throw new Error("Could not generate a unique invite code");
}

function issueToken(db: Db): { token: string; tokenHash: string } {
  for (let i = 0; i < 50; i++) {
    const token = randomBytes(24).toString("base64url"); // 32 chars
    const tokenHash = sha256(token);
    if (!db.prepare("SELECT 1 FROM participants WHERE token_hash = ?").get(tokenHash)) {
      return { token, tokenHash };
    }
  }
  throw new Error("Could not issue a unique participant token");
}

export function buildInviteUrl(inviteCode: string): string {
  // Relative path keeps the envelope host-agnostic for tests and proxies.
  return `/join/${inviteCode}`;
}

/* ------------------------------- rooms ------------------------------- */

export function createRoom(input: {
  displayName: string;
  preferredLanguage: Language;
}): SessionEnvelope {
  const db = getDb();
  const id = randomUUID();
  const code = generateRoomCode(db);
  const inviteCode = generateInviteCode(db);
  const createdAt = now();
  const participantId = randomUUID();
  const { token, tokenHash } = issueToken(db);

  db.transaction(() => {
    db.prepare(
      "INSERT INTO rooms (id, code, invite_code, created_at) VALUES (?, ?, ?, ?)"
    ).run(id, code, inviteCode, createdAt);
    db.prepare(
      `INSERT INTO participants
         (id, room_id, display_name, preferred_language, token_hash, is_owner, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`
    ).run(participantId, id, input.displayName, input.preferredLanguage, tokenHash, createdAt);
  })();

  return {
    room: { id, code, createdAt },
    participant: {
      id: participantId,
      roomId: id,
      displayName: input.displayName,
      preferredLanguage: input.preferredLanguage,
      isOwner: true,
      createdAt,
    },
    token,
    inviteUrl: buildInviteUrl(inviteCode),
  };
}

export function joinRoom(input: {
  inviteCode: string;
  displayName: string;
  preferredLanguage: Language;
}): SessionEnvelope | null {
  const db = getDb();
  const room = db
    .prepare("SELECT id, code, invite_code, created_at FROM rooms WHERE invite_code = ?")
    .get(input.inviteCode) as
    | { id: string; code: string; invite_code: string; created_at: string }
    | undefined;
  if (!room) return null;

  const participantId = randomUUID();
  const createdAt = now();
  const { token, tokenHash } = issueToken(db);
  db.prepare(
    `INSERT INTO participants
       (id, room_id, display_name, preferred_language, token_hash, is_owner, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?)`
  ).run(participantId, room.id, input.displayName, input.preferredLanguage, tokenHash, createdAt);

  return {
    room: { id: room.id, code: room.code, createdAt: room.created_at },
    participant: {
      id: participantId,
      roomId: room.id,
      displayName: input.displayName,
      preferredLanguage: input.preferredLanguage,
      isOwner: false,
      createdAt,
    },
    token,
    inviteUrl: buildInviteUrl(room.invite_code),
  };
}

export function getRoomByCode(code: string): RoomRecord | null {
  const row = getDb()
    .prepare("SELECT id, code, created_at FROM rooms WHERE code = ?")
    .get(code) as RoomRecord | undefined;
  return row ?? null;
}

/* ---------------------------- participants ---------------------------- */

export interface AuthenticatedParticipant extends ParticipantRecord {
  roomCode: string;
}

/** Resolve a bearer token to a participant, scoped to the given room code. */
export function authenticate(roomCode: string, token: string): AuthenticatedParticipant | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.id, p.room_id, p.display_name, p.preferred_language, p.is_owner, p.created_at,
              r.code AS room_code
       FROM participants p JOIN rooms r ON r.id = p.room_id
       WHERE r.code = ? AND p.token_hash = ?`
    )
    .get(roomCode, sha256(token)) as
    | {
        id: string;
        room_id: string;
        display_name: string;
        preferred_language: Language;
        is_owner: number;
        created_at: string;
        room_code: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    displayName: row.display_name,
    preferredLanguage: row.preferred_language,
    isOwner: row.is_owner === 1,
    createdAt: row.created_at,
    roomCode: row.room_code,
  };
}

export function listParticipants(roomId: string): ParticipantRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT id, room_id, display_name, preferred_language, is_owner, created_at
       FROM participants WHERE room_id = ? ORDER BY created_at`
    )
    .all(roomId) as {
    id: string;
    room_id: string;
    display_name: string;
    preferred_language: Language;
    is_owner: number;
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    roomId: r.room_id,
    displayName: r.display_name,
    preferredLanguage: r.preferred_language,
    isOwner: r.is_owner === 1,
    createdAt: r.created_at,
  }));
}

export function updateParticipantLanguage(participantId: string, language: Language): void {
  getDb()
    .prepare("UPDATE participants SET preferred_language = ? WHERE id = ?")
    .run(language, participantId);
}

export function getParticipantLanguages(roomId: string): { participantId: string; language: Language }[] {
  const rows = getDb()
    .prepare("SELECT id, preferred_language FROM participants WHERE room_id = ?")
    .all(roomId) as { id: string; preferred_language: Language }[];
  return rows.map((r) => ({ participantId: r.id, language: r.preferred_language }));
}

/* ------------------------------- messages ----------------------------- */

export type InsertMessageResult =
  | { kind: "created"; messageId: string }
  | { kind: "duplicate"; messageId: string };

/**
 * Insert a message. Idempotent on (room, sender, clientId): a retried post
 * returns the original message instead of duplicating it.
 */
export function insertMessage(input: {
  roomId: string;
  senderId: string;
  originalText: string;
  originalLanguage: Language;
  clientId: string;
}): InsertMessageResult {
  const db = getDb();
  const existing = db
    .prepare(
      "SELECT id FROM messages WHERE room_id = ? AND sender_id = ? AND client_id = ?"
    )
    .get(input.roomId, input.senderId, input.clientId) as { id: string } | undefined;
  if (existing) return { kind: "duplicate", messageId: existing.id };

  const id = randomUUID();
  db.prepare(
    `INSERT INTO messages (id, room_id, sender_id, original_text, original_language, client_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.roomId, input.senderId, input.originalText, input.originalLanguage, input.clientId, now());
  return { kind: "created", messageId: id };
}

function rowToTranslation(r: {
  id: string;
  message_id: string;
  target_language: Language;
  text: string | null;
  literal_back_translation: string | null;
  status: TranslationStatus;
  uncertainty_note: string | null;
  provider: string;
  is_demo: number;
  updated_at: string;
}): TranslationRecord {
  return {
    id: r.id,
    messageId: r.message_id,
    targetLanguage: r.target_language,
    text: r.text,
    literalBackTranslation: r.literal_back_translation,
    status: r.status,
    uncertaintyNote: r.uncertainty_note,
    provider: r.provider,
    isDemo: r.is_demo === 1,
    updatedAt: r.updated_at,
  };
}

/**
 * Fetch a room's messages with translations for one target language.
 * The original text always travels with the message; translations for the
 * requested language ride along when present.
 */
export function getMessagesForRoom(roomId: string, targetLanguage: Language): MessageRecord[] {
  const db = getDb();
  const messages = db
    .prepare(
      `SELECT m.id, m.room_id, m.sender_id, m.original_text, m.original_language, m.client_id, m.created_at,
              p.display_name AS sender_name
       FROM messages m JOIN participants p ON p.id = m.sender_id
       WHERE m.room_id = ?
       ORDER BY m.created_at, m.id`
    )
    .all(roomId) as {
    id: string;
    room_id: string;
    sender_id: string;
    original_text: string;
    original_language: Language;
    client_id: string | null;
    created_at: string;
    sender_name: string;
  }[];

  const translationStmt = db.prepare(
    `SELECT id, message_id, target_language, text, literal_back_translation, status,
            uncertainty_note, provider, is_demo, updated_at
     FROM translations WHERE message_id = ? AND target_language = ?`
  );

  return messages.map((m) => {
    const t = translationStmt.get(m.id, targetLanguage) as
      | Parameters<typeof rowToTranslation>[0]
      | undefined;
    return {
      id: m.id,
      roomId: m.room_id,
      senderId: m.sender_id,
      senderName: m.sender_name,
      originalText: m.original_text,
      originalLanguage: m.original_language,
      createdAt: m.created_at,
      clientId: m.client_id,
      translations: t ? [rowToTranslation(t)] : [],
    };
  });
}

export function getMessageById(messageId: string): { id: string; roomId: string; originalText: string; originalLanguage: Language } | null {
  const row = getDb()
    .prepare("SELECT id, room_id, original_text, original_language FROM messages WHERE id = ?")
    .get(messageId) as
    | { id: string; room_id: string; original_text: string; original_language: Language }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    originalText: row.original_text,
    originalLanguage: row.original_language,
  };
}

/** Insert or update the translation for (message, target language). */
export function upsertTranslation(input: {
  messageId: string;
  targetLanguage: Language;
  text: string | null;
  literalBackTranslation: string | null;
  status: TranslationStatus;
  uncertaintyNote: string | null;
  provider: string;
  isDemo: boolean;
}): TranslationRecord {
  const db = getDb();
  const existing = db
    .prepare("SELECT id FROM translations WHERE message_id = ? AND target_language = ?")
    .get(input.messageId, input.targetLanguage) as { id: string } | undefined;
  const timestamp = now();
  if (existing) {
    db.prepare(
      `UPDATE translations
       SET text = ?, literal_back_translation = ?, status = ?, uncertainty_note = ?,
           provider = ?, is_demo = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      input.text,
      input.literalBackTranslation,
      input.status,
      input.uncertaintyNote,
      input.provider,
      input.isDemo ? 1 : 0,
      timestamp,
      existing.id
    );
    return {
      id: existing.id,
      messageId: input.messageId,
      targetLanguage: input.targetLanguage,
      text: input.text,
      literalBackTranslation: input.literalBackTranslation,
      status: input.status,
      uncertaintyNote: input.uncertaintyNote,
      provider: input.provider,
      isDemo: input.isDemo,
      updatedAt: timestamp,
    };
  }
  const id = randomUUID();
  db.prepare(
    `INSERT INTO translations
       (id, message_id, target_language, text, literal_back_translation, status,
        uncertainty_note, provider, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.messageId,
    input.targetLanguage,
    input.text,
    input.literalBackTranslation,
    input.status,
    input.uncertaintyNote,
    input.provider,
    input.isDemo ? 1 : 0,
    timestamp,
    timestamp
  );
  return {
    id,
    messageId: input.messageId,
    targetLanguage: input.targetLanguage,
    text: input.text,
    literalBackTranslation: input.literalBackTranslation,
    status: input.status,
    uncertaintyNote: input.uncertaintyNote,
    provider: input.provider,
    isDemo: input.isDemo,
    updatedAt: timestamp,
  };
}

/** All translation rows for a message (used by the retry pipeline). */
export function getTranslationsForMessage(messageId: string): TranslationRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT id, message_id, target_language, text, literal_back_translation, status,
              uncertainty_note, provider, is_demo, updated_at
       FROM translations WHERE message_id = ?`
    )
    .all(messageId) as Parameters<typeof rowToTranslation>[0][];
  return rows.map(rowToTranslation);
}
