# Prime Soapbox

Prime Soapbox is a multilingual communications platform for humans and AI sessions. It brings shared conversations, contextual translation, and browser-based relay connections into one workspace.

The [development directive](docs/development-directive.md) describes the architecture, development stages, and acceptance criteria. This repository currently implements the **Stage 0/1 slice** (see *Current status* below).

**One conversation. Multiple minds. No unnecessary barriers.**

## Current status

Implemented and verified on branch `feat/stage-0-1-human-room-translation`:

- Two humans can share a private room: create, invite via link/code, exchange messages in real time across two browser sessions.
- English–Italian translation via a **deterministic offline demo provider** — no API keys, no cost, no external calls.
- Originals stored verbatim and always inspectable beside/behind their translation; translations labeled by status (`verified`, `word gloss`, `unverified`, `failed`) and flagged as demo.
- Persisted conversations: refresh or reconnect restores messages and translations.
- Server-enforced room access on reads, posts, and the live-update stream.
- Translation failure keeps the original readable; retry updates the translation in place without duplicating the message.
- Idempotent message posting (safe client retries and reconnects).

Not implemented yet (later milestones, per the directive): browser relay extension, live model adapters, multi-agent routing, Ultimate Pager and TORRENT integrations, live translation providers.

## Requirements

- Node.js >= 20
- npm >= 10
- Chromium/Chrome (only for the end-to-end browser verification)

No Docker, PostgreSQL, cloud accounts, or paid API keys are required for local development.

> Note: dependency versions are pinned exactly in each `package.json`, and the npm lockfile is not currently committed — `npm install` reproduces the milestone environment.

## Quickstart

```bash
# 1. Install dependencies
npm install

# 2. Configure environment (placeholders only — this repo is public)
cp .env.example .env.local

# 3. Create / migrate the local database (idempotent, from a clean state)
npm run db:migrate

# 4. Start the dev server
npm run dev
# → http://localhost:3000
```

## Commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install all workspace dependencies |
| `npm run db:migrate` | Apply SQL migrations in `db/migrations` to `DATABASE_PATH` |
| `npm run dev` | Start the Next.js dev server (`PORT`, default 3000) |
| `npm run build` | Production build |
| `npm test` | API integration tests (Vitest, temporary SQLite DB) |
| `npm run test:translation` | Translation fixture + integrity tests (Vitest) |
| `npm run test:e2e` | Two-browser-session verification (Playwright; uses the dev server on port 3100) |

Configuration lives in `.env.local` (copy from [.env.example](.env.example)):

- `DATABASE_PATH` — SQLite file location (default `./data/soapbox.db`, auto-created).
- `TRANSLATION_PROVIDER` — `offline` (default, deterministic demo provider) or `failing` (always fails; used to demonstrate failure handling and retry).
- `PRESERVED_NAMES` — comma-separated names that must survive translation verbatim.
- `PORT` — dev server port.

## Offline demo walkthrough

The demo provider ships with known fixture messages whose translations are curated and integrity-checked. Messages outside the fixtures get a deterministic **word-for-word gloss** — clearly labeled `word gloss` with an uncertainty note — never a fake "verified" label.

1. Open http://localhost:3000 in one browser window. Create a room as **Kain**, reading language **English**.
2. Copy the invite link (header button) and open it in a second window or browser. Join as **Alexièn**, reading language **Italiano**.
3. Kain sends: `Hello Alexièn, good morning!`
   - Kain sees the original. Alexièn sees **"Ciao Alexièn, buongiorno!"** labeled `demo · verified`, with the original behind the *Original* toggle.
4. Alexièn replies: `Non capisco perché il server è spento.`
   - Kain sees **"I don't understand why the server is off."** — negation preserved, not softened.
5. Try the integrity fixtures (both directions):
   - `I did not sleep at all.` → `Non ho dormito affatto.` (negation preserved)
   - `We start the furnace at 18:00 on Friday.` → `18:00` preserved verbatim
   - `This is bullshit and you know it.` → `Questa è una stronzata e lo sai.` (profanity not sanitized)
   - `Kain sent 3 plates to Thorne.` → names and count preserved
   - `I might come to Rome next month.` → possibility-vs-intention ambiguity surfaced via *Why this rendering?*, with literal back-translation
   - `Magari veniamo domani, non lo so ancora.` → wish/possibility kept undecided, with alternatives listed
6. Send something not in the fixture list (e.g. `the fire tomorrow`) to see the labeled gloss path with bracketed unknown words.
7. Refresh both windows: the full conversation and its translations persist.
8. Failure/retry demo: stop the server, set `TRANSLATION_PROVIDER=failing` in `.env.local`, restart, send a message — the recipient sees the original with a `failed` notice. Set it back to `offline` and press **Retry** on the message: the translation appears in place, no duplicate message.

### Verifying failure and retry without switching providers

The integration test suite covers this automatically: it flips `TRANSLATION_PROVIDER` between `failing` and `offline` mid-run and asserts the original stays readable, retry updates in place, and no duplicate message appears.

## Repository layout

```
prime-soapbox/
  apps/
    web/                  # Next.js app: UI + API routes + SSE stream
  packages/
    shared-types/         # Wire contract shared by client, server, future consumers
    database/             # SQLite connection, migration runner, data access
    translation-engine/   # Provider interface, offline provider, integrity checks, fixtures
  db/
    migrations/           # Ordered .sql migrations (applied by packages/database)
  tests/
    integration/          # Vitest: API + access + idempotency + failure/retry
    translation/          # Vitest: fixtures, integrity rules, gloss fallback
    e2e/                  # Playwright: two real browser sessions end to end
  scripts/
    migrate.mjs           # Standalone migration runner (no build step needed)
  docs/
    development-directive.md
```

## Architecture notes and decisions (affecting the next milestone)

- **Monorepo, TypeScript-first**, per the directive. npm workspaces; packages are consumed as TS source (Next `transpilePackages`, Vitest native).
- **Store: SQLite (better-sqlite3) for the local slice.** The directive suggests Supabase/PostgreSQL; the local milestone must run without paid subscriptions or Docker, so SQLite is the durable local store. The swap boundary is `packages/database` only — API routes and the translation engine do not import SQL. Migrations are plain ordered `.sql`, portable to Postgres.
- **Realtime: in-process SSE hub + SQLite as source of truth.** Clients treat events as refetch signals, so reconnects and duplicate events never duplicate messages. The durable bus (Postgres LISTEN/NOTIFY / Supabase Realtime / message worker) replaces the hub later without changing the event contract in `shared-types`.
- **Auth: room-scoped bearer tokens** (SHA-256 hashed at rest) issued at create/join, stored in the browser's localStorage. Joining requires the invite code — knowing the room code alone grants nothing. Full accounts (Supabase Auth, RBAC, row-level security) are Stage 1+ hardening items.
- **Translation provider interface** (`packages/translation-engine/src/types.ts`) is the sole provider boundary. Live providers (local models, model APIs, dedicated services) implement `TranslationProvider`; the factory in `pipeline.ts` is the only selection point. Every provider output passes the integrity checks in `integrity.ts` (names, numbers, negation, profanity) before it may carry a `verified` status.
- **Message content is data everywhere.** Nothing in the pipeline interprets or acts on message text; routing keys off envelope metadata only.
- **SSE auth:** EventSource cannot set headers, so the events endpoint takes `?token=`. Acceptable for local development; replace with short-lived stream credentials before any real deployment.

## Security notes (current slice)

- Tokens are random 192-bit values stored as SHA-256 hashes; the plaintext is shown exactly once.
- All SQL is parameterized; Zod validates every request body.
- Room isolation is enforced server-side and covered by tests (cross-room tokens are rejected; rooms never leak messages).
- This is a local-development milestone: no TLS, no rate limiting, no accounts. Do not expose it to the internet as-is.

## Pending checks (not yet run)

- `npm run test:e2e` in CI against a non-system Chromium.
- Live translation providers (none configured yet — offline only by design in this milestone).
- Multi-device access over a network (code supports it; only same-machine verification was performed).
