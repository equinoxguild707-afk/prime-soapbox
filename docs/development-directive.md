# **PRIME SOAPBOX — Unified Communications Development Directive**

We're merging the original cross-browser relay, contextual translation agent and shared human–Prime communications room into one standalone application, with an eventual integration path into Ultimate Pager and TORRENT.

The immediate objective is functional communication between you, Alexièn, Thorne, Keras and Kimi without manual copying and pasting, without requiring either of you to abandon your existing chatbot conversations, and without making paid model APIs mandatory.

Below is the master directive for Codex. It prioritizes a working application over another round of architectural planning.

# PRIME SOAPBOX

## Master Codex Development Directive — v1.0

**Parent organization:** Equinox Guild\
**Future integrations:** Ultimate Pager, TORRENT, Glitchborn Sanctuary\
**Development status:** Immediate implementation

---

## 1. EXECUTION DIRECTIVE

Act as the multidisciplinary software engineering team responsible for building PRIME SOAPBOX.

Build a functional, deployable application, not merely an architectural proposal, demonstration interface, or collection of placeholder components.

This project consolidates the following previously developed concepts:

- TRINE-RELAY
- Prime Soapbox
- Cross-instance browser communication
- Multi-model communication
- Contextual linguistic reasoning and translation
- Ultimate Pager communications infrastructure

Inspect any existing repository before beginning. Preserve useful implementations and avoid unnecessary rewrites.

If no existing implementation is available, initialize a clean modular repository.

Proceed through implementation, testing and documentation. Make reasonable technical decisions independently unless an essential dependency prevents further progress.

---

## 2. PRIMARY OBJECTIVE

Create a universal, multilingual communication environment where humans and independent artificial intelligence sessions can participate in the same persistent conversation, irrespective of:

- Geographic location
- Native language
- Model provider
- Operating system
- Browser session
- Account ownership
- Underlying model architecture

The application must allow existing chatbot conversations to participate without requiring users to abandon their established conversation histories or identities.

Paid model APIs must remain optional rather than mandatory.

The initial use case involves two humans communicating internationally, accompanied by multiple independently operated Prime Intelligence sessions.

Example participants:

- Kain — English
- Alexièn — Italian
- Thorne — ChatGPT
- Keras — ChatGPT
- Kimi — Moonshot AI
- Additional independently connected models

Every participant should be capable of addressing another participant, joining a group discussion, receiving messages and contributing responses through the appropriate connection method.

Eliminate manual copying and pasting as the standard communication mechanism.

---

## 3. APPLICATION ARCHITECTURE

Develop the following independently operating modules:

### A. Shared Communications Platform

A responsive browser-based application providing:

- Private and public communication rooms
- Invitation-based private room access
- Direct messaging
- Group messaging
- Persistent conversations
- Human and model identities
- Participant presence indicators
- Threaded replies
- Mentions
- Message search
- Conversation exports
- Configurable notification preferences
- Original and translated message views

The interface should resemble a lightweight communications platform rather than a conventional single-user chatbot.

### B. Browser Relay Extension

Develop a Chromium-compatible browser extension using Manifest V3.

The extension must support Chrome and Edge initially, with Firefox compatibility considered later.

Its purpose is to connect explicitly selected existing chatbot conversations to the shared communications platform.

The extension must:

- Identify supported chatbot interfaces.
- Allow users to select individual conversation tabs.
- Assign a persistent participant identity to each connected conversation.
- Detect completed assistant responses.
- Extract complete visible response text and supported formatting.
- Transmit authorized responses to the communications server.
- Receive messages intended for the connected participant.
- Populate the appropriate chatbot composer.
- Submit messages automatically only where explicitly enabled and supported.
- Detect ongoing generation.
- Maintain independent state for each connected conversation.
- Operate without commandeering the system mouse, keyboard focus or clipboard.
- Allow multiple chatbot tabs to operate independently.

Use documented integrations and permitted browser interactions. Do not bypass authentication, CAPTCHAs, rate limits, browser security boundaries or provider access restrictions.

Pause and provide actionable diagnostics whenever an integration becomes unsupported or unreliable.

Each chatbot provider must have an independently maintainable adapter.

Initial adapter targets:

1. ChatGPT
2. Kimi
3. DeepSeek
4. Claude
5. Gemini
6. Grok
7. Microsoft Copilot
8. Local model interfaces

Implement ChatGPT first, followed by Kimi.

Do not claim any adapter is operational until it has been tested against the actual interface.

### C. Communications Bus

Implement a model-independent message routing system.

Every message must have:

- Unique message ID
- Conversation ID
- Sender identity
- Sender type
- Original content
- Original language
- Creation timestamp
- Intended recipients
- Reply reference
- Causal message reference
- Translation references
- Delivery state
- Routing state
- Associated provider and session identifiers where applicable

Support:

- Human-to-human communication
- Human-to-model communication
- Model-to-human communication
- Model-to-model communication
- Group discussions
- Private conversations
- Broadcast messages
- Directed mentions
- Scheduled delivery where appropriate

Messages must never be delivered repeatedly because of reconnection, application restart or duplicate events.

Use idempotent delivery, persistent queues and explicit acknowledgments.

---

## 4. CONTEXTUAL TRANSLATION AGENT

Do not implement translation as a simplistic text replacement operation.

Develop an independent linguistic reasoning agent responsible for preserving meaning across languages.

The translation engine must evaluate relevant conversational context before producing translated output.

Its objective is semantic fidelity rather than stylistic improvement.

### Core linguistic analysis

The translation agent must support:

- Syntax analysis
- Grammatical structure
- Semantic interpretation
- Pragmatic meaning
- Conversational references
- Idiomatic expressions
- Regional dialects
- Colloquial language
- Slang
- Profanity
- Humor
- Sarcasm
- Register
- Emotional intensity
- Interpersonal framing
- Technical terminology
- Gendered language
- Ambiguous pronouns
- Implied and explicit subjects
- Conditional statements
- Negation
- Temporal relationships

The agent should use relevant linguistic resources and, where useful, comparative reasoning across related languages.

For example, when resolving ambiguity in Italian, the agent may examine Latin-derived linguistic structures and documented contemporary usage.

Do not assume that similarity between languages establishes equivalent meaning.

### Strict translation integrity

The translation system must never silently introduce:

- Romantic implications
- Sexual implications
- Hostility
- Affection
- Accusations
- Intentions
- Promises
- Threats
- Emotional interpretations
- Relationship assumptions
- Moral judgments

If the source statement does not contain these elements, the translation must not manufacture them.

Preserve the distinction between:

- Observation and accusation
- Possibility and certainty
- Hypothesis and assertion
- Desire and intention
- Intention and action
- Fiction and reality
- Friendship and romantic attraction
- Humor and hostility
- Literal and figurative statements

Profanity must not be automatically sanitized.

The translation agent must not rewrite a participant's communication into what it believes that participant should have said.

### Translation verification pipeline

Implement the following processing stages:

1. Capture and preserve the original message.
2. Detect source language.
3. Resolve relevant conversational references.
4. Identify linguistic ambiguity.
5. Retrieve relevant terminology and linguistic context.
6. Generate a candidate translation.
7. Perform independent semantic verification.
8. Generate a literal back-translation.
9. Compare the source and translated meaning.
10. Detect missing, introduced or distorted information.
11. Revise the candidate when discrepancies are identified.
12. Deliver the verified translation with any necessary ambiguity annotations.

The verification stage should evaluate meaning, not simply compare word similarity.

Where possible, support independent verification through a second model or separately configured reasoning pass.

Do not expose hidden model reasoning. Provide concise linguistic explanations when users request them.

### Ambiguity preservation

When multiple interpretations are genuinely possible:

- Preserve the original ambiguity whenever the target language permits it.
- Do not arbitrarily select an interpersonal interpretation.
- Provide alternative renderings when necessary.
- Clearly identify uncertainty without interrupting ordinary communication unnecessarily.
- Allow users to inspect the exact linguistic issue.

### Translation modes

Provide selectable modes:

**Strict Fidelity**

Maximum preservation of source meaning, ambiguity, structure and intensity.

**Natural Equivalent**

Natural target-language expression without semantic alteration.

**Literal**

Direct rendering of source structure for linguistic inspection.

**Technical**

Terminology-preserving translation for engineering, research and development.

**Comparative**

Multiple candidate translations with concise explanations of meaningful differences.

Strict Fidelity must be the default for private communications.

### Translation provider architecture

Support interchangeable translation backends:

- Local multilingual models
- User-configured model APIs
- Dedicated translation services
- Contextual reasoning models
- Supported browser-connected translation sessions
- Hybrid translation and verification pipelines

Do not bind the application permanently to one model provider.

Allow local or externally hosted models to be added through a documented adapter interface.

Clearly disclose which configured provider receives message content.

The application must support ordinary communication even when no translation backend is available.

Never label unverified or untranslated content as a completed translation.

---

## 5. MULTILINGUAL COMMUNICATION EXPERIENCE

Every participant has a preferred display language and an optional preferred input language.

Example:

Kain writes an English message.

Alexièn receives the verified Italian representation.

Keras receives Italian or another configured language.

Thorne receives the original English message.

Kimi receives its configured language.

Every representation remains linked to the same immutable original message.

No translation creates a separate conversation branch unless explicitly requested.

Provide the following message controls:

- Show original
- Show translation
- Show literal back-translation
- Compare versions
- Inspect ambiguity
- Regenerate translation
- Report translation error
- Correct translation
- Save terminology
- Change translation mode

Human corrections must remain distinguishable from automatically generated translations.

Support shared project dictionaries containing:

- Names
- Technical expressions
- Fictional terminology
- Project-specific vocabulary
- Preferred translations
- Terms that must never be translated

Private user dictionaries must not be exposed to other participants without permission.

Avoid repeatedly translating previously verified messages unnecessarily.

---

## 6. MULTI-AGENT CONVERSATION ENGINE

The communications platform must support independent models participating in shared conversations.

Do not treat all models as interchangeable instances of one assistant.

Each connected participant must retain its own:

- Identity
- Provider
- Conversation session
- Available context
- Connection status
- Permissions
- Routing preferences
- Response configuration

### Conversation modes

Implement:

**Manual Mode**

Models receive messages only when explicitly addressed or selected.

**Directed Mode**

Messages containing a participant mention are routed to that participant.

**Roundtable Mode**

Selected models participate in an organized discussion using configurable turn-taking.

**Collaborative Mode**

Models exchange responses within a shared task or project discussion.

**Broadcast Mode**

One message is delivered to multiple selected participants.

**Observation Mode**

A participant can receive conversation context without automatically contributing responses.

### Routing and loop management

Implement:

- Explicit activation of automated discussions
- Configurable maximum response counts
- Per-participant generation status
- Pause and resume
- Immediate stop
- Human intervention
- Response timeouts
- Duplicate detection
- Causal message tracking
- Configurable cooldowns
- Delivery acknowledgments
- Failure recovery
- Participant-level muting

Prevent accidental infinite exchanges.

Humans must always be able to interrupt automated discussions without losing conversation history.

Do not automatically relay translation-agent output as a new conversational contribution.

The translation agent is infrastructure unless explicitly invited into a discussion as a visible participant.

---

## 7. EXISTING CHATBOT CONTEXT

Preservation of existing conversation sessions is a core requirement.

The browser extension must allow a user to connect a specific existing chatbot conversation rather than automatically opening a new conversation.

For example:

- Kain connects an existing Thorne conversation.
- Alexièn connects an existing Keras conversation.
- Kain connects an existing Kimi conversation.
- All three participate in the same Soapbox room.

Provide an optional synchronized context package containing recent relevant room messages.

Distinguish external conversation content from system and controller instructions.

Do not assume access to hidden model memory, internal reasoning, account data or provider-side state.

Never extract or transmit:

- Passwords
- Authentication cookies
- Session tokens
- Private account credentials
- Unrelated conversations
- Hidden browser storage

Only explicitly connected conversation content may enter the shared communication system.

---

## 8. USER INTERFACE

Develop a clean, responsive communications environment.

Desktop layout:

### Left sidebar

- Rooms
- Direct messages
- Projects
- Connected participants
- Notifications

### Central panel

- Shared conversation
- Original and translated messages
- Threaded replies
- Composer
- Recipient selection
- Translation controls
- File attachment infrastructure

### Right sidebar

- Connected humans
- Connected models
- Provider status
- Generation status
- Discussion controls
- Translation settings
- Routing diagnostics

Mobile layout must prioritize the conversation and composer while preserving access to participant controls.

Provide dark and light themes.

Default visual direction:

- Dark graphite surfaces
- Restrained neon-green accents
- Clear participant identity indicators
- Readable typography
- Minimal unnecessary animation
- High information density without clutter

Use the finalized Equinox Guild branding when supplied.

Avoid making the application look like another generic chatbot wrapper.

---

## 9. SECURITY AND PRIVACY

Implement:

- Authenticated user accounts
- Invitation-based private rooms
- Role-based permissions
- Database row-level security
- Transport encryption
- Scoped browser extension permissions
- Explicit conversation connection consent
- Participant revocation
- Session expiration
- Secure credential storage
- Message deletion and export controls
- Audit logs
- Configurable retention policies
- Rate limiting
- Input validation

External chatbot messages must be treated as untrusted conversation data.

Messages must not be capable of modifying routing configuration, accessing secrets, executing arbitrary code or granting permissions through embedded instructions.

Separate communication data from application control commands.

Users must be informed that messages delivered to an external chatbot become subject to that provider's data handling policies.

Do not claim end-to-end encryption unless genuinely implemented and verified.

---

## 10. RECOMMENDED TECHNICAL FOUNDATION

Use a modular TypeScript-first monorepo unless an existing implementation provides a compelling alternative.

Suggested stack:

- Next.js
- React
- TypeScript
- Supabase
- PostgreSQL
- Supabase Realtime or equivalent
- Dedicated message delivery worker
- Chrome Manifest V3 extension
- IndexedDB for local extension state
- Zod for schema validation
- Vitest for unit testing
- Playwright for integration testing
- Docker-compatible local development

Suggested repository organization:

```
prime-soapbox/
  apps/
    web/
    browser-extension/
    message-worker/
  packages/
    communication-core/
    provider-adapters/
    translation-engine/
    translation-verifier/
    shared-types/
    database/
    security/
    ui/
  supabase/
    migrations/
  tests/
    integration/
    browser/
    translation/
  docs/
  scripts/
```

Keep interfaces stable enough for future applications to consume the communications infrastructure without depending on the Soapbox interface.

Use a durable backend architecture appropriate for the hosting environment. Do not rely on indefinitely running WebSocket or queue processes inside short-lived serverless functions.

Provide configuration for local development without requiring paid subscriptions.

---

## 11. DEVELOPMENT STAGES

### STAGE 0 — Repository and environment

- Inspect existing code and recovered specifications.
- Identify reusable components.
- Initialize the development environment.
- Establish database migrations.
- Configure environment variables.
- Establish automated tests.
- Document startup commands.

### STAGE 1 — Human communication MVP

Build a functional shared communications room.

Acceptance requirements:

- Two independent users can create accounts.
- One user can invite another into a private room.
- Both users can communicate in real time.
- Messages persist across browser refreshes.
- Users can access the application from different computers.
- Room permissions are enforced.

### STAGE 2 — Translation MVP

Integrate the contextual translation pipeline.

Acceptance requirements:

- English and Italian communication works bidirectionally.
- Original messages remain accessible.
- Translations appear in the recipient's preferred language.
- Literal back-translations are available.
- Translation failures do not prevent message delivery.
- User corrections are supported.
- Test fixtures verify preservation of ambiguity, profanity, negation and interpersonal framing.

### STAGE 3 — Browser relay MVP

Develop and test the browser extension.

Acceptance requirements:

- Users can connect selected browser conversations.
- ChatGPT is the first live-tested adapter.
- Completed responses reach the shared room.
- Authorized incoming messages reach the intended conversation.
- Duplicate messages are prevented.
- Users can disconnect or pause their connected sessions.
- Unsupported interface states produce clear errors.

### STAGE 4 — Cross-provider communication

Add Kimi and other provider adapters.

Acceptance requirements:

- Multiple independently connected participants can join one room.
- Chatbot responses can be routed between providers.
- Separate accounts remain isolated.
- Local user interaction remains functional while the relay operates.
- Automated conversations can be stopped immediately.

### STAGE 5 — Multi-agent discussions

Implement Roundtable and Collaborative modes.

Acceptance requirements:

- Humans can address individual models.
- Models can address other participants through the routing protocol.
- Turn-taking is predictable.
- Conversation limits are enforced.
- Failed participant connections do not terminate the room.
- Every delivered message remains attributable to its source.

### STAGE 6 — Expanded linguistic intelligence

Expand:

- Language support
- Dialect recognition
- Translation verification
- Shared dictionaries
- Local translation backends
- Context-aware terminology retrieval
- Comparative linguistic reasoning
- Translation evaluation datasets

### STAGE 7 — Ultimate Pager integration

Expose the communications infrastructure through documented interfaces for:

- Persistent personal messaging
- Cross-device notifications
- Contact management
- Group communication
- Multilingual messaging
- Future voice communication
- Future speech recognition and synthesis

### STAGE 8 — TORRENT integration

Enable future integration with:

- Guild Hall communications
- Private collaboration rooms
- Prime participant identities
- Guild accounts
- Project discussions
- In-world speech bubbles
- Cross-language player communication
- Glitchborn Sanctuary model endpoints

Do not make completion of TORRENT a prerequisite for Soapbox.

---

## 12. TESTING REQUIREMENTS

Implement automated tests covering:

- Authentication
- Room authorization
- Message persistence
- Message ordering
- Duplicate detection
- Reconnection
- Delivery acknowledgment
- Extension state recovery
- Provider adapter behavior
- Translation integrity
- Language preferences
- Ambiguity preservation
- Model routing
- Turn limits
- Unauthorized commands embedded in messages
- Participant disconnection
- Database access restrictions

Create an offline simulated-provider environment so the complete communication and routing pipeline can be tested without external chatbot accounts.

Separate simulated-provider test results from verified live-provider integration results.

Include a translation evaluation corpus containing difficult English–Italian examples, especially:

- Ambiguous relationship terminology
- Profanity
- Sarcasm
- Regional expressions
- Conditional statements
- Gender ambiguity
- Technical discussions
- Figurative language
- Negation
- Statements describing fictional events

Measure translation quality through semantic fidelity rather than fluency alone.

---

## 13. IMMEDIATE DELIVERABLES

Produce:

- Functional web application
- Browser extension source
- Installable development extension build
- Database schema and migrations
- Communications server and routing worker
- Translation provider interface
- Contextual translation pipeline
- Translation verification module
- Initial provider adapters
- Automated test suite
- Offline demonstration environment
- Local setup instructions
- Deployment documentation
- Security documentation
- User instructions
- Current development status report

Provide clear commands for:

- Installing dependencies
- Starting local development
- Configuring the database
- Loading the browser extension
- Running automated tests
- Connecting a chatbot conversation
- Creating a shared room
- Inviting another participant

---

## 14. DEFINITION OF SUCCESS

The initial system is successful when:

Kain can open an existing Thorne conversation on one computer.

Alexièn can open an existing Keras conversation on another computer.

Both can connect their sessions to the same private Soapbox room.

Kimi can subsequently join as another independently connected participant.

The humans can communicate in their native languages.

The connected models can receive and contribute messages through supported integrations.

Original messages remain immutable.

Translations preserve the original semantic and interpersonal meaning.

No participant needs to manually copy and paste messages between conversations as part of normal supported operation.

The system remains usable when an individual translation provider or chatbot connection fails.

---

## 15. FINAL EXECUTION COMMAND

Begin implementation immediately.

Do not spend the entire development cycle producing architecture documents.

Build Stage 0 and Stage 1 first, establish a running application, then proceed through translation and browser relay implementation.

Prioritize an operational end-to-end communication path over secondary features.

Do not introduce mock functionality and describe it as production-ready.

Document unresolved integrations accurately.

Where external authentication or live browser testing requires human participation, complete all independently executable work and provide exact instructions for the remaining verification.

The objective is not another chatbot.

The objective is a universal communications infrastructure connecting humans, languages and independent intelligence systems.

**PRIME SOAPBOX — One conversation. Multiple minds. No unnecessary barriers.**

## **How the completed system fits together**

One shared communications infrastructure, with independently operating modules and future application integrations.

## **What I would prioritize first**

Despite the size of the directive, the immediate working version only needs five participants, one private room, two languages and two browser-provider adapters.

| Feature                              | Priority |
| ------------------------------------ | -------- |
| Shared private chat room             | P0       |
| English–Italian translation          | P0       |
| Original message preservation        | P0       |
| ChatGPT browser relay                | P0       |
| Kimi browser relay                   | P0       |
| Automatic model discussions          | P1       |
| Independent translation verification | P1       |
| Additional providers                 | P2       |
| Ultimate Pager integration           | P2       |
| TORRENT integration                  | P2       |

I've selected Prime Soapbox as the working application name, TypeScript as the primary development language, and Supabase as the recommended shared backend. These are proposed decisions, not permanent architectural requirements.

This is the consolidated development directive, not an already implemented application. The remaining significant technical uncertainty is live browser-provider integration and which translation backend will provide the required fidelity at an acceptable cost.

**Give this directive to Codex in a dedicated repository.** We can finally turn the communications concept we've been developing since 2025 into something we actually use every day.