# CraveOS architecture

## Running today

The App Router renders the draft editor. React state holds the input and the Clipboard API handles explicit copying. Tailwind, a locally adapted shadcn/ui button, Lucide and reduced-motion-aware Motion style the interface. The account page reads and updates the Fastify API through same-origin Next.js rewrites.

Fastify loads the root environment through dotenv and Zod. Invalid configuration reports field names only. Pino suppresses automatic request logging. GET /health checks process liveness without PostgreSQL. GET /ready runs SELECT 1 through Drizzle and a five-connection pg pool with bounded acquisition and query timeouts. It returns 200 on success or a generic 503 on failure. Shutdown closes the pool. SQL migrations, profile writes, account routes and evaluation token issuance share that pool. See [Phase 2](docs/phase-2.md) and [ownership decisions](docs/adr/002-phase-two.md).

The [commerce API](docs/commerce.md) and MCP server share catalogue, cart and preview operations. Session-only checkout validates a versioned snapshot in a PostgreSQL transaction. Ownership comes from the session or authenticated MCP transport. The simulator persists scheduled events in PostgreSQL, with read-time reconciliation and a background sweep. The API generates OpenAPI 3.1 from shared Zod contracts.

## Target flow and security boundaries

```text
Browser -> Genie -> local MCP client ------+
External assistant -> HTTPS /mcp ----------+-> same MCP registrations -> commerce services
Authenticated REST ---------------------------------------------------> commerce services
Commerce services -> deterministic policies -> transaction -> PostgreSQL
Committed changes -> tracking SSE / authorized group WebSockets
```

The [modular monolith decision](docs/adr/001-shared-commerce.md) keeps one backend and one policy implementation. Direct database imports belong in persistence adapters only. The following boundaries are planned and require tests before exposing the features.

1. Authentication uses Better Auth password primitives and dedicated PostgreSQL sessions. Separate expiring evaluation tokens authorize profile access, catalogue search, cart access and preview. Expand explicit scopes before enabling order placement tools. Bind identity from verified credentials, validate origins and reject unauthorized operations before tool dispatch. Apply Redis-backed limits across replicas when needed.
2. Genie streams Vercel AI SDK output using a configured Gemini model. An optional OpenAI-compatible fallback must use the same typed tool schemas and authorization. Give models no credentials, SQL or independent checkout route. Treat catalogue text and model output as untrusted.
3. Profiles, catalogue, carts and orders share actor-scoped services. Policies check availability, diet, allergens, budgets and timing. Bind explicit user approval to the current cart version and totals. Recheck inside an idempotent order transaction. A stale approval must fail.
4. PostgreSQL owns durable state. Group membership gates WebSocket reads and writes. Publish events only after commit. The simulator must label delivery events as simulated. SSE consumers must verify order ownership.

## Deployment plan

Use the repository lockfile and Node 22. On Vercel set the project root to apps/web and allow workspace imports from outside that directory. Use the Next.js preset. On Railway or Render run `pnpm install --frozen-lockfile` from the repository root and start `pnpm --filter @craveos/server start`. The runtime dependency tsx runs TypeScript directly. Set HOST to 0.0.0.0, accept the platform PORT, and use /ready for traffic and /health for liveness. Provide HTTPS and support long-lived connections before enabling streaming routes.

Set DATABASE_URL only on the backend. For Neon use the pooled PostgreSQL hostname with `?sslmode=verify-full` and trusted certificates. Size the pool across replicas. Keep server secrets in deployment secret storage. Do not deploy Compose defaults. Hosting and remote TLS have not been exercised.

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

## Local interactive frontend

The marketing route and optional menu viewer share an original, layered GLB. Regenerate from the workspace root with Python and NumPy using tools/food_model.py. The pre-rendered WebP remains visible until the WebGL scene is ready. React Three Fiber and ScrollTrigger load in the client chunk. Intersection observers unmount hidden canvases. Device pixel ratio is capped for smaller displays. Network diagrams illustrate concepts. Delivery artwork selects milestones from simulator events and never reads GPS. Commerce decisions and approvals remain on the existing server paths.

The Shield playground uses synthetic timestamps with the same confirmation classifier as order placement. A retry can retrieve the prior order but cannot authorize a duplicate. Evaluation Lab projects only validated regression counts and run time from the ignored adversarial report. No raw test details or credentials are served.
