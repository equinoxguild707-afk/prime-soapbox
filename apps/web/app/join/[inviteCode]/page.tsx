"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Language, SessionEnvelope } from "@prime-soapbox/shared-types";
import { api, saveSession } from "../../../lib/client-session";

export default function JoinPage({
  params,
}: {
  params: Promise<{ inviteCode: string }>;
}) {
  // Next 15: params is a Promise in client components too.
  return <JoinForm params={params} />;
}

function JoinForm({ params }: { params: Promise<{ inviteCode: string }> }) {
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState<Language>("it");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Resolve the invite code from the route.
  if (inviteCode === null) {
    params.then((p) => setInviteCode(p.inviteCode)).catch(() => setInviteCode(""));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!inviteCode) return;
    setBusy(true);
    setError(null);
    try {
      const envelope = await api<SessionEnvelope>("/api/rooms/join", "", {
        method: "POST",
        body: JSON.stringify({
          inviteCode,
          displayName,
          preferredLanguage: language,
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
    <section className="card" style={{ maxWidth: 420, margin: "3rem auto" }}>
      <h2>Join a Soapbox room</h2>
      <p className="hint">You were invited to a conversation.</p>
      <form onSubmit={handleSubmit}>
        <label htmlFor="join-name">Your name</label>
        <input
          id="join-name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={40}
          required
        />
        <label htmlFor="join-lang">Preferred reading language</label>
        <select
          id="join-lang"
          value={language}
          onChange={(e) => setLanguage(e.target.value as Language)}
        >
          <option value="en">English</option>
          <option value="it">Italiano</option>
        </select>
        <button className="primary" type="submit" disabled={busy || !inviteCode}>
          {inviteCode ? "Join room" : "Loading invite…"}
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
