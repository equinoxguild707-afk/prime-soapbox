"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Language,
  MessageRecord,
  ParticipantRecord,
  SessionEnvelope,
  TranslationRecord,
} from "@prime-soapbox/shared-types";
import { api, loadSession } from "../../../lib/client-session";

type ViewMode = "translation" | "original" | "both";

const STATUS_LABELS: Record<string, string> = {
  verified: "verified",
  unverified: "unverified",
  gloss: "word gloss",
  failed: "failed",
};

export default function RoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const router = useRouter();
  const [code, setCode] = useState<string | null>(null);
  const [session, setSession] = useState<SessionEnvelope | null>(null);
  const [messages, setMessages] = useState<MessageRecord[]>([]);
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [language, setLanguage] = useState<Language>("en");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [viewModes, setViewModes] = useState<Record<string, ViewMode>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const eventSourceRef = useRef<EventSource | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const clientIdRef = useRef<string>(crypto.randomUUID());

  useEffect(() => {
    params.then((p) => setCode(p.code)).catch(() => router.replace("/"));
  }, [params, router]);

  const roomCode = code ?? "";
  const token = session?.token ?? "";

  const refetchMessages = useCallback(async () => {
    if (!roomCode || !token) return;
    try {
      const data = await api<{ messages: MessageRecord[] }>(
        `/api/rooms/${roomCode}/messages?language=${language}`,
        token
      );
      setMessages(data.messages);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load messages.");
    }
  }, [roomCode, token, language]);

  const refetchParticipants = useCallback(async () => {
    if (!roomCode || !token) return;
    try {
      const data = await api<{ participants: ParticipantRecord[] }>(
        `/api/rooms/${roomCode}`,
        token
      );
      setParticipants(data.participants);
    } catch {
      /* surfaced by message fetch errors */
    }
  }, [roomCode, token]);

  // Bootstrap: load session from localStorage.
  useEffect(() => {
    if (!code) return;
    const stored = loadSession(code);
    if (!stored) {
      router.replace("/");
      return;
    }
    setSession(stored);
    setLanguage(stored.participant.preferredLanguage);
  }, [code, router]);

  // Initial fetch + SSE subscription.
  useEffect(() => {
    if (!session || !roomCode) return;
    void refetchMessages();
    void refetchParticipants();

    const source = new EventSource(
      `/api/rooms/${roomCode}/events?token=${encodeURIComponent(session.token)}`
    );
    source.addEventListener("message", () => void refetchMessages());
    source.addEventListener("translation", () => void refetchMessages());
    source.addEventListener("participant", () => void refetchParticipants());
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    eventSourceRef.current = source;
    return () => {
      source.close();
      eventSourceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, roomCode]);

  // Refetch when the reading language changes.
  useEffect(() => {
    if (session) void refetchMessages();
  }, [language, session, refetchMessages]);

  // Scroll to newest message.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || !session) return;
    const clientId = clientIdRef.current;
    clientIdRef.current = crypto.randomUUID(); // next message gets a fresh key
    setDraft("");
    try {
      await api(`/api/rooms/${roomCode}/messages`, session.token, {
        method: "POST",
        body: JSON.stringify({ content, clientId }),
      });
      await refetchMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed.");
      setDraft(content); // restore so nothing is lost
    }
  }

  async function changeLanguage(next: Language) {
    if (!session) return;
    setLanguage(next);
    try {
      await api(`/api/rooms/${roomCode}`, session.token, {
        method: "PATCH",
        body: JSON.stringify({ preferredLanguage: next }),
      });
      const updated: SessionEnvelope = {
        ...session,
        participant: { ...session.participant, preferredLanguage: next },
      };
      setSession(updated);
      localStorage.setItem(`soapbox:session:${roomCode}`, JSON.stringify(updated));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update language.");
    }
  }

  async function retryTranslation(messageId: string) {
    if (!session) return;
    try {
      await api(`/api/rooms/${roomCode}/messages/${messageId}/retry`, session.token, {
        method: "POST",
        body: JSON.stringify({}),
      });
      await refetchMessages();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Retry failed.");
    }
  }

  function toggleTheme() {
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("soapbox-theme", next);
  }

  useEffect(() => {
    const saved = localStorage.getItem("soapbox-theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.dataset.theme = saved;
    }
  }, []);

  if (!code || !session) {
    return <p className="hint" style={{ color: "var(--text-dim)" }}>Loading room…</p>;
  }

  const inviteLink = `${window.location.origin}${session.inviteUrl}`;

  return (
    <>
      <header className="room-header">
        <div>
          <span className="code" data-testid="room-code">{session.room.code}</span>{" "}
          <span style={{ color: "var(--text-dim)", fontSize: "0.8rem" }}>
            {connected ? "● live" : "○ reconnecting…"}
          </span>
        </div>
        <div className="header-controls">
          <button
            type="button"
            onClick={() => navigator.clipboard.writeText(inviteLink)}
            title={inviteLink}
          >
            Copy invite link
          </button>
          <label htmlFor="lang-select" style={{ margin: 0 }}>Reading</label>
          <select
            id="lang-select"
            value={language}
            onChange={(e) => void changeLanguage(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="it">Italiano</option>
          </select>
          <button type="button" onClick={toggleTheme}>
            Theme
          </button>
        </div>
      </header>

      <p className="participants" data-testid="participants">
        {participants.map((p) => `${p.displayName} (${p.preferredLanguage})`).join(" · ")}
      </p>

      <div className="notice">
        Demo mode: translations come from the deterministic offline provider and are
        labeled per message. Glosses are word-for-word renderings, not verified
        translations — always check the original.
      </div>

      <section className="messages" data-testid="messages">
        {messages.map((message) => (
          <MessageView
            key={message.id}
            message={message}
            viewerLanguage={language}
            viewMode={viewModes[message.id]}
            expanded={!!expanded[message.id]}
            onViewMode={(mode) =>
              setViewModes((prev) => ({ ...prev, [message.id]: mode }))
            }
            onToggleExpanded={() =>
              setExpanded((prev) => ({ ...prev, [message.id]: !prev[message.id] }))
            }
            onRetry={() => void retryTranslation(message.id)}
          />
        ))}
        <div ref={bottomRef} />
      </section>

      <form className="composer" onSubmit={(e) => void sendMessage(e)}>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void sendMessage(e);
            }
          }}
          placeholder="Write a message… (Enter to send, Shift+Enter for a new line)"
          aria-label="Message"
        />
        <button type="submit" disabled={!draft.trim()}>
          Send
        </button>
      </form>

      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}

function MessageView({
  message,
  viewerLanguage,
  viewMode,
  expanded,
  onViewMode,
  onToggleExpanded,
  onRetry,
}: {
  message: MessageRecord;
  viewerLanguage: Language;
  viewMode: ViewMode | undefined;
  expanded: boolean;
  onViewMode: (mode: ViewMode) => void;
  onToggleExpanded: () => void;
  onRetry: () => void;
}) {
  const translation: TranslationRecord | undefined = message.translations[0];
  const hasTranslation =
    !!translation && translation.targetLanguage === viewerLanguage;
  const showBoth = viewMode === "both";
  const effectiveMode: ViewMode =
    viewMode ?? (hasTranslation && message.originalLanguage !== viewerLanguage
      ? "translation"
      : "original");

  const showOriginal = effectiveMode !== "translation" || !hasTranslation;
  const showTranslation = hasTranslation && (effectiveMode !== "original" || showBoth);

  return (
    <article className="message" data-testid="message" data-message-id={message.id}>
      <div className="meta">
        <span className="sender">{message.senderName}</span>
        <span className="time">{new Date(message.createdAt).toLocaleString()}</span>
        <span className="lang-chip">{message.originalLanguage}</span>
        {hasTranslation && (
          <>
            <span
              className={`status-chip ${translation.status}${translation.isDemo ? " demo" : ""}`}
              data-testid="translation-status"
            >
              {translation.isDemo ? "demo · " : ""}
              {STATUS_LABELS[translation.status] ?? translation.status}
            </span>
            {translation.status !== "verified" && (
              <button type="button" className="retry-btn" onClick={onRetry}>
                Retry
              </button>
            )}
          </>
        )}
      </div>

      {hasTranslation && translation.status === "failed" && (
        <p className="translation-failed" data-testid="translation-failed">
          Translation failed — original shown. {translation.uncertaintyNote}
        </p>
      )}

      {showTranslation && translation?.text && (
        <div className="text translation" data-testid="translation-text">
          {translation.text}
        </div>
      )}

      {showOriginal && (
        <div
          className={showTranslation ? "text original" : "text"}
          data-testid="original-text"
        >
          {message.originalText}
        </div>
      )}

      {hasTranslation && translation.status !== "failed" && (
        <div className="view-toggle">
          {(["translation", "original", "both"] as ViewMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              className={effectiveMode === mode ? "primary" : ""}
              style={effectiveMode === mode ? { marginTop: 0, width: "auto" } : undefined}
              onClick={() => onViewMode(mode)}
            >
              {mode === "both" ? "Both" : mode === "original" ? "Original" : "Translation"}
            </button>
          ))}
        </div>
      )}

      {hasTranslation && translation.uncertaintyNote && expanded && (
        <div className="uncertainty" data-testid="uncertainty">
          <div>{translation.uncertaintyNote}</div>
          {translation.literalBackTranslation && (
            <details open>
              <summary>Literal back-translation</summary>
              {translation.literalBackTranslation}
            </details>
          )}
          {translation.status !== "verified" && (
            <div>Provider: {translation.provider}</div>
          )}
        </div>
      )}

      {hasTranslation && translation.uncertaintyNote && (
        <div className="view-toggle">
          <button type="button" onClick={onToggleExpanded}>
            {expanded ? "Hide linguistic details" : "Why this rendering?"}
          </button>
        </div>
      )}
    </article>
  );
}
