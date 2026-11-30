"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Language, SessionEnvelope } from "@prime-soapbox/shared-types";
import { api, saveSession } from "../lib/client-session";

export default function HomePage() {
  const router = useRouter();
  const [createName, setCreateName] = useState("");
  const [createLang, setCreateLang] = useState<Language>("en");
  const [inviteCode, setInviteCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [joinLang, setJoinLang] = useState<Language>("it");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const envelope = await api<SessionEnvelope>("/api/rooms", "", {
        method: "POST",
        body: JSON.stringify({ displayName: createName, preferredLanguage: createLang }),
      });
      saveSession(envelope);
      router.push(`/room/${envelope.room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room.");
      setBusy(false);
    }
  }

  async function handleJoin(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const envelope = await api<SessionEnvelope>("/api/rooms/join", "", {
        method: "POST",
        body: JSON.stringify({
          inviteCode: inviteCode.trim(),
          displayName: joinName,
          preferredLanguage: joinLang,
        }),
      });
      saveSession(envelope);
      router.push(`/room/${envelope.room.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room.");
      setBusy(false);
    }
  }

  return (
    <>
      <section className="hero">
        <h1>
          <span className="prime">PRIME</span> SOAPBOX
        </h1>
        <p>One conversation. Multiple minds. No unnecessary barriers.</p>
      </section>

      <section className="card-grid">
        <form className="card" onSubmit={handleCreate}>
          <h2>Create a room</h2>
          <p className="hint">You get an invite link for the second participant.</p>
          <label htmlFor="create-name">Your name</label>
          <input
            id="create-name"
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            maxLength={40}
            required
          />
          <label htmlFor="create-lang">Preferred reading language</label>
          <select
            id="create-lang"
            value={createLang}
            onChange={(e) => setCreateLang(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="it">Italiano</option>
          </select>
          <button className="primary" type="submit" disabled={busy}>
            Create room
          </button>
        </form>

        <form className="card" onSubmit={handleJoin}>
          <h2>Join with an invite</h2>
          <p className="hint">Paste the invite code from the room creator.</p>
          <label htmlFor="invite-code">Invite code</label>
          <input
            id="invite-code"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="24-character code from /join/…"
            required
          />
          <label htmlFor="join-name">Your name</label>
          <input
            id="join-name"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            maxLength={40}
            required
          />
          <label htmlFor="join-lang">Preferred reading language</label>
          <select
            id="join-lang"
            value={joinLang}
            onChange={(e) => setJoinLang(e.target.value as Language)}
          >
            <option value="en">English</option>
            <option value="it">Italiano</option>
          </select>
          <button className="primary" type="submit" disabled={busy}>
            Join room
          </button>
        </form>
      </section>

      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
