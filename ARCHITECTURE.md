# CraveOS architecture

## System and trust boundaries

```mermaid
flowchart LR
 Browser --> Next
 Next -->|session REST| API[Fastify]
 Assistant -->|bearer /mcp through Next| SDK[MCP SDK]
 API --> Genie
 Genie -->|structured intent only| Model
 Genie -->|in-memory client| SDK
 API --> Services
 SDK --> Services
 Services --> Shield
 Shield --> PG[(PostgreSQL)]
 Simulator --> PG
 PG -->|authorized snapshots| SSE
 SSE --> Browser
```

The App Router serves discovery, maps, accounts, chat, collaboration and checkout. Fastify loads validated settings, redacts logs and applies origin, size and rate controls. A login creates an opaque session. A credential digest resolves the principal before ownership checks. The evaluation route instead creates a fresh user and expiring token. The SDK binds that identity before registering tools. No model gets a database handle.

## Persistence

Users own accounts, sessions, profiles, addresses, preferences, tokens, conversation sessions and orders. Messages belong to a conversation. Restaurants own dishes with normalized allergen rows and an independent declaration. Cart lines reference dishes. Group membership scopes contributions to a shared cart. A confirmation captures the cart version, user and quoted snapshot. Its unique order links immutable item snapshots to status events. Audit and evaluation records are separate from conversational state. See the [migrations](packages/database) and [ownership decisions](docs/adr/002-phase-two.md).

## Runtime

GET /health checks liveness. GET /ready probes PostgreSQL via Drizzle with a five-connection pool. A failed probe returns 503. Production uses separate Vercel projects with a same-origin Next.js proxy and Fastify in a Singapore function. The [Space decision](docs/adr/003-space.md) describes the alternative container build. The [runbook](docs/DEPLOYMENT.md) lists release gates. Redis is optional infrastructure. Limits currently live in the process.

Genie goes from understanding to clarification, search or editing. Preview enters AWAITING_CONFIRMATION. Large quotes require AWAITING_HIGH_VALUE_APPROVAL before PLACING_ORDER. Tracking reads persistent events. Failures require recovery or a fresh preview. A leased conversation revision protects state saves. The simulator derives due times from placement, snapshot and rate, advances on reads and background sweeps, and persists each reached transition. Cancellation is allowed only before PREPARING. Group checkout locks the group, member profiles in user order and the cart, then revalidates before committing. HTTP writes trigger changes visible through SSE.

## Crave Shield

Read [the approval protocol](docs/shield.md). Discovery, carts, group aggregation, reorders and placement share the policy functions under apps/server/src/modules/policies. The database transaction owns the decision to place an order. Browser-only approval keys never enter the model tool registry. The MCP transport keeps only negotiated form sessions in memory. Restarting it can interrupt a prompt while PostgreSQL retains confirmation and order state.

## MCP transport

Fastify authenticates requests and passes them to the SDK WebStandardStreamableHTTPServerTransport. Stateless JSON clients receive per-request servers. Form-capable clients retain a bounded, expiring transport keyed by random session ID, actor and credential digest. Approval prompts travel on the initiating POST response. A disconnect or restart never grants consent. PostgreSQL retains cart, confirmation and order state. See [client setup](docs/MCP_SETUP.md).

## Genie conversation boundary

The authenticated browser posts one turn with the last revision. Fastify claims a short per-owner lease. A single Vercel AI SDK tool call extracts an intent when configured. The controller applies validated constraints and routes operations through an official SDK Client and linked in-memory MCP server. Both transports share createTools. Session checks scope the internal bridge, whereas the HTTP endpoint authenticates bearer credentials. The model receives no commerce capabilities, menu text or confirmation proof.

Only a matching user command and displayed preview enable the placement tool for that turn. PostgreSQL still revalidates the cart, confirmation, address and policies. The conversation commits its own state and messages after the commerce operation. The lease prevents competing turns from racing and idempotent checkout protects against duplicate orders after disconnects. See [Genie](docs/genie.md) for recovery and streaming semantics.

## Phase 8 event delivery and account memory

Genie streams newline-delimited activity from the SDK client. Trace events contain a per-turn attempt number, elapsed milliseconds and allowlisted numeric arguments. They are transient UI state, separate from persistent conversation messages and the approval payload. Structured preferences are read by a private Genie tool and never inserted into model instructions. PostgreSQL stores explicit overrides and a placement-event cutoff for clearing inferred preferences. The aggregate uses up to 200 eligible receipts, without a second database or asynchronous learner.

GET /api/live optionally accepts orderId for an older tracked receipt. Fastify verifies the session and checks ownership before opening a server-sent event stream. Each subscriber revalidates the session and checks for due orders and changes every second. The existing transactional simulator is the only writer of lifecycle transitions. Each changed snapshot contains full ordered event histories for active orders, the ten latest orders and the requested order, plus an opaque personal cart ID and version. No address, token or dish data is sent through this channel.

EventSource reconnects and replaces the whole snapshot, including missed transitions in database event ID order. The cart component refetches the protected view when the version changes. The tracking page falls back to five-second reads when disconnected. Basket polling every ten seconds also catches availability changes without version changes. Notifications are in-app and only cover active subscriptions. The server bounds streams to six per user per instance, sends keepalives and closes streams before shutdown. Allow unbuffered long-lived responses in the reverse proxy. This design favors straightforward recovery over minimum database reads. A larger deployment should share one change feed across subscribers.

## Speech, language and contextual ranking

Recognition runs only after a user starts dictation. A recognized transcript stays in the same editable input as typed messages. The client marks a voice draft, withholds the preview ID and uses the standard session-scoped chat stream. The server refuses approval, high-value approval and cancellation commands marked as voice before invoking commerce tools. A browser flag alone cannot authenticate human presence. Existing one-use approval checks still apply to typed or button approvals. Browser speech synthesis reads the selected reply without sending it to a separate CraveOS speech endpoint.

The conversation record retains the original submitted text. Normalization maps common Hindi words, Devanagari digits and Hinglish commands to the same planner and policy checks as English. Consent uses exact commands. Language recognition is bounded. Profiles are the durable safety boundary.

Contextual MCP search uses the profile city, with IST periods and city-centre Open-Meteo conditions. Delivery coordinates stay inside commerce. The cache coalesces same-city requests, times out after 2.2 seconds, and rejects observations over one hour away from current time. Weather, time, taste and ETA affect ordering of eligible results before pagination. Weather never determines eligibility.

## Shared meals

Each named group has one restaurant, a separate cart and a host. The user session determines membership. Invitation links place the random secret after the URL fragment marker. Only its digest and expiry are stored. Rotation replaces the digest. The joining user submits the secret in a protected POST. Prior unbounded invitations expire during migration 011.

For edits, lock the group, member profiles and shared cart in one transaction. Apply the actor's absolute dish quantity, rebuild the aggregate with the shared cap and validate each member's own subtotal against their profile budget. Because this is a shared meal, all dishes must meet every member's diet and allergen restrictions. Only the host supplies the delivery address and confirms. Another member cannot inspect an individual order. A changed version invalidates checkout even if the lines later return to their old quantities.

The existing SSE stream delivers membership-scoped group revision changes. Clients reload the authorized group view on updates and retain a polling fallback. Aliases identify contributors within the group. Delivery status comes from the shared order's persisted simulator events. The private Genie list_my_groups tool supplies IDs to view_group_order without exposing other participants' identifiers.
