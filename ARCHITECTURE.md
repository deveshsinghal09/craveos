# CraveOS architecture

Start with [use cases](#use-cases) to see who can do what. Follow [Genie](#genie-conversation-boundary) or [an external assistant](#mcp-transport) to the [same checkout transaction](#checkout-transaction). For operations, see [deployment](#runtime) and [order tracking](#delivery-lifecycle).

## Use cases

A diner can host one meal and join another. The role applies to that group only. The assistant acts with the permissions of the account behind its token.

```mermaid
flowchart LR
  Guest[Visitor] --> Browse([Browse menus and maps])
  Guest --> Login([Sign in])
  D[Diner] --> Browse
  D --> Profile([Manage addresses and food restrictions])
  D --> Chat([Ask Genie by text or voice])
  D --> Cart([Build a personal cart])
  D --> Review([Review and approve an order])
  D --> Track([Track or cancel an eligible order])
  Client[Authorized MCP client] --> Cart
  Client --> Review
  Client --> Track
  Host[Group host] --> Invite([Create a meal and invite diners])
  Host --> Edit([Edit own contribution])
  Member[Invited diner] --> Edit
  Host --> Pay([Approve group checkout])
```

## System and trust boundaries

```mermaid
flowchart TB
  Web[Next.js browser UI] -->|Session cookie| HTTP
  External[External assistant] -->|Bearer token| Remote
  subgraph Server[Fastify modular monolith]
    HTTP[REST and chat routes] -->|Chat turn| Agent[Genie controller]
    Remote[Streamable HTTP MCP] --> Tools[Shared MCP tools]
    Agent -->|In-memory MCP client| Tools
    HTTP -->|Direct commerce routes| Services[Commerce services]
    Tools --> Services
    Services --> Shield[Crave Shield policy functions]
    Live[Authorized SSE snapshots] --> Sim[Order simulator]
  end
  Agent -->|Intent extraction| AI[Configured model]
  Web -->|Session cookie| Live
  Services --> PG[(PostgreSQL)]
  Agent -->|Conversation state| PG
  Sim --> PG
  Live --> PG
```

The App Router serves discovery, maps, accounts, chat, collaboration and checkout. Fastify loads validated settings, redacts logs and applies origin, size and rate controls. A login creates an opaque session. A credential digest resolves the principal before ownership checks. The evaluation route instead creates a fresh user and expiring token. The SDK binds that identity before registering tools. No model gets a database handle.

## Authentication and isolation

The server derives the acting user from the credential. A group membership grants access to a shared meal only. A fresh evaluation token has its own cart, separate from a browser account.

```mermaid
flowchart TD
  Browser[Browser sign-in] --> Method{Sign-in method}
  Method -->|Password| Check[Verify credentials]
  Method -->|Google or email code| Provider[Verify Supabase identity]
  Provider --> Session[Create CraveOS session]
  Check -->|Valid| Session
  Session --> Cookie[Browser sends session cookie]
  Eval[POST /api/eval/token] --> Validate[Validate profile and rate limit]
  Validate --> New[Create isolated user and issue expiring token]
  New --> Bearer[Client sends bearer token]
  Cookie --> Lookup[Resolve credential digest and check validity]
  Bearer --> Lookup
  Lookup -->|Valid| Scope{Owner or authorized member?}
  Lookup -->|Invalid or expired| Deny[Reject request]
  Scope -->|No| Deny
  Scope -->|Yes| Act[Run scoped operation]
```

## Persistence

Users own accounts, sessions, profiles, addresses, preferences, tokens, conversation sessions and orders. Messages belong to a conversation. Restaurants own dishes with normalized allergen rows and an independent declaration. Cart lines reference dishes. Group membership scopes contributions to a shared cart. A confirmation captures the cart version, user and quoted snapshot. Its unique order links immutable item snapshots to status events. Audit and evaluation records are separate from conversational state. See the [migrations](packages/database) and [ownership decisions](docs/adr/002-phase-two.md).

### Identity and conversation records

These two entity diagrams show selected relationships. A circle means zero is allowed, a bar means one and a fork means many. The [SQL migrations](packages/database/migrations) define the complete constraints.

```mermaid
erDiagram
  users ||--o{ accounts : links
  users ||--o{ sessions : opens
  users ||--o{ mcp_tokens : holds
  users ||--o| profiles : has
  users ||--o| preferences : sets
  users ||--o{ addresses : saves
  users ||--o{ user_allergens : excludes
  allergens ||--o{ user_allergens : identifies
  users ||--o{ conversation_sessions : starts
  conversation_sessions ||--o{ conversation_messages : contains
```

### Catalogue, carts and receipts

The unique confirmation reference allows a preview to produce at most one order. Receipt items retain their quoted prices even if the menu changes later.

```mermaid
erDiagram
  restaurants ||--o{ dishes : serves
  dishes ||--o{ dish_allergens : declares
  allergens ||--o{ dish_allergens : identifies
  users ||--o{ carts : owns
  carts ||--o{ cart_items : contains
  dishes ||--o{ cart_items : supplies
  carts ||--o{ order_confirmations : generates
  order_confirmations ||--o| orders : authorizes
  users ||--o{ orders : places
  orders ||--o{ order_items : records
  orders ||--o{ order_status_events : accumulates
```

## Runtime

```mermaid
flowchart LR
  B[Browser] -->|HTTPS| Web[Next.js on Vercel]
  Web -->|API and MCP rewrites| API[Fastify on Vercel]
  C[MCP client] -->|Direct HTTPS /mcp| API
  API -->|Pooled SQL| DB[(Neon PostgreSQL)]
  API --> Auth[Supabase Auth]
  API --> LLM[Configured AI provider]
  API -->|City centre only| Weather[Open-Meteo]
  B -->|Map tiles| Tiles[OpenStreetMap]
```

[Next rewrites](apps/web/next.config.mjs) keep browser requests on the frontend origin. A direct MCP client can use the [API endpoint](docs/MCP_SETUP.md) without visiting the storefront.

GET /health checks liveness. GET /ready probes PostgreSQL via Drizzle with a five-connection pool. A failed probe returns 503. Production uses separate Vercel projects with a same-origin Next.js proxy and Fastify in a Singapore function. The [Space decision](docs/adr/003-space.md) describes the alternative container build. The [runbook](docs/DEPLOYMENT.md) lists release gates. Redis is optional infrastructure. Limits currently live in the process.

Genie goes from understanding to clarification, search or editing. Preview enters AWAITING_CONFIRMATION. Large quotes require AWAITING_HIGH_VALUE_APPROVAL before PLACING_ORDER. Tracking reads persistent events. Failures require recovery or a fresh preview. A leased conversation revision protects state saves. The simulator derives due times from placement, snapshot and rate, advances on reads and background sweeps, and persists each reached transition. Cancellation is allowed only before PREPARING. Group checkout locks the group, member profiles in user order and the cart, then revalidates before committing. HTTP writes trigger changes visible through SSE.

## Crave Shield

Read [the approval protocol](docs/shield.md). Discovery, carts, group aggregation, reorders and placement share the policy functions under apps/server/src/modules/policies. The database transaction owns the decision to place an order. Browser-only approval keys never enter the model tool registry. The MCP transport keeps only negotiated form sessions in memory. Restarting it can interrupt a prompt while PostgreSQL retains confirmation and order state.

### Eligibility and budget decisions

This is the decision logic for an attempted cart edit. Discovery may show closed restaurants when requested. A listing alone never authorizes an order.

```mermaid
flowchart TD
  Start[Load current profile and proposed cart] --> Diet{Every dish fits the diet?}
  Diet -->|No| Block[Explain conflict and keep existing cart]
  Diet -->|Yes| Allergy{Declarations complete and no excluded allergens?}
  Allergy -->|No| Block
  Allergy -->|Yes| Venue{Compatible restaurant and availability?}
  Venue -->|No| Block
  Venue -->|Yes| Sum[Sum price in paise times quantity across all lines]
  Sum --> Cap{Within all active caps?}
  Cap -->|No| Block
  Cap -->|Yes| Write[Save edit and advance cart version]
```

## Checkout transaction

The diagram shows an approved personal checkout. The [approval protocol](docs/shield.md) describes each channel's consent checks. A confirmation ID binds a quote to server state. On its own it cannot prove that a person approved the order.

```mermaid
sequenceDiagram
  actor D as Diner
  participant C as Client
  participant S as Checkout service
  participant DB as PostgreSQL
  C->>S: Preview current cart and delivery address
  S->>DB: Validate and bind snapshot to user, channel and cart version
  S-->>C: Quote, confirmation ID and five-minute expiry
  C-->>D: Show exact items, address and total
  opt Total above INR 2000
    D->>C: Give separate high-value approval
  end
  D->>C: Approve displayed preview
  C->>S: Submit confirmation with required approval
  S->>DB: Begin transaction and lock relevant rows
  alt Authorized retry of an existing order
    S-->>C: Return existing receipt
  else Missing, expired, stale or unauthorized approval
    S-->>C: Reject without creating an order
  else Fresh approval
    S->>S: Recheck policies, opening hours, prices and snapshot
    alt Checks pass
      S->>DB: Consume confirmation, write order and PLACED event, clear cart and commit
      S-->>C: Return receipt
    else State changed
      S->>DB: Roll back
      S-->>C: Require review
    end
  end
```

## MCP transport

Fastify authenticates requests and passes them to the SDK WebStandardStreamableHTTPServerTransport. Stateless JSON clients receive per-request servers. Form-capable clients retain a bounded, expiring transport keyed by random session ID, actor and credential digest. Approval prompts travel on the initiating POST response. A disconnect or restart never grants consent. PostgreSQL retains cart, confirmation and order state. See [client setup](docs/MCP_SETUP.md).

```mermaid
sequenceDiagram
  participant C as External MCP client
  participant F as Fastify
  participant M as Official MCP SDK
  participant T as Shared tools
  C->>F: POST /mcp with bearer and initialize
  F->>M: Bind authenticated principal and negotiate capabilities
  M-->>C: Protocol version and capabilities
  C->>F: notifications/initialized
  C->>F: tools/list
  F->>M: Verify credentials and any negotiated session
  M-->>C: Tool names and schemas
  C->>F: tools/call with arguments
  F->>M: Reauthenticate and resolve transport
  M->>T: Validate input and invoke as bound user
  T-->>M: Scoped result or recoverable error
  M-->>C: Structured content and text
```

## Genie conversation boundary

The authenticated browser posts one turn with the last revision. Fastify claims a short per-owner lease. A single Vercel AI SDK tool call extracts an intent when configured. The controller applies validated constraints and routes operations through an official SDK Client and linked in-memory MCP server. Both transports share createTools. Session checks scope the internal bridge, whereas the HTTP endpoint authenticates bearer credentials. The model receives no commerce capabilities, menu text or confirmation proof.

Only a matching user command and displayed preview enable the placement tool for that turn. PostgreSQL still revalidates the cart, confirmation, address and policies. The conversation commits its own state and messages after the commerce operation. The lease prevents competing turns from racing and idempotent checkout protects against duplicate orders after disconnects. See [Genie](docs/genie.md) for recovery and streaming semantics.

### Conversation activity

This is a simplified path through the [controller](apps/server/src/modules/agent/engine.ts). A spoken draft can start a search. It cannot approve a purchase.

```mermaid
flowchart TD
  Input[Typed message or reviewed transcript] --> Lease[Claim conversation revision]
  Lease --> Intent[Normalize language and validate intent]
  Intent --> Choice{Next action}
  Choice -->|Ambiguous| Ask[Ask one question]
  Choice -->|Search or edit| Tool[Call shared MCP tools]
  Choice -->|Track| Track[Read owned order timeline]
  Choice -->|Review| Preview[Generate preview]
  Preview --> Wait[Await explicit approval]
  Wait -->|Changed cart| Preview
  Wait -->|Matching approval| High{Above INR 2000?}
  High -->|Yes| Extra[Require additional approval]
  Extra -->|Approved| Place[Submit to checkout service]
  High -->|No| Place
  Ask --> Save[Persist turn and release lease]
  Tool --> Save
  Track --> Save
  Place --> Save
```

## Live updates and account memory

Genie streams newline-delimited activity from the SDK client. Trace events contain a per-turn attempt number, elapsed milliseconds and allowlisted numeric arguments. They are transient UI state, separate from persistent conversation messages and the approval payload. Structured preferences are read by a private Genie tool and never inserted into model instructions. PostgreSQL stores explicit overrides and a placement-event cutoff for clearing inferred preferences. The aggregate uses up to 200 eligible receipts, without a second database or asynchronous learner.

GET /api/live optionally accepts orderId for an older tracked receipt. Fastify verifies the session and checks ownership before opening a server-sent event stream. Each subscriber revalidates the session and checks for due orders and changes every second. The existing transactional simulator is the only writer of lifecycle transitions. Each changed snapshot contains full ordered event histories for active orders, the ten latest orders and the requested order, plus an opaque personal cart ID and version. No address, token or dish data is sent through this channel.

EventSource reconnects and replaces the whole snapshot, including missed transitions in database event ID order. The cart component refetches the protected view when the version changes. The tracking page falls back to five-second reads when disconnected. Basket polling every ten seconds also catches availability changes without version changes. Notifications are in-app and only cover active subscriptions. The server bounds streams to six per user per instance, sends keepalives and closes streams before shutdown. Allow unbuffered long-lived responses in the reverse proxy. This design favors straightforward recovery over minimum database reads. A larger deployment should share one change feed across subscribers.

## Delivery lifecycle

The [simulator](apps/server/src/modules/simulator/lifecycle.ts) evaluates elapsed time against persisted order data. Both terminal states stop further transitions.

```mermaid
stateDiagram-v2
  [*] --> PLACED
  PLACED --> ACCEPTED
  ACCEPTED --> PREPARING
  PREPARING --> OUT_FOR_DELIVERY
  OUT_FOR_DELIVERY --> DELIVERED
  PLACED --> CANCELLED
  ACCEPTED --> CANCELLED
  CANCELLED --> [*]
  DELIVERED --> [*]
```

### Cross-client continuity

```mermaid
sequenceDiagram
  participant C as MCP client
  participant API as Fastify
  participant DB as PostgreSQL
  participant B as Same-account browser
  B->>API: Subscribe to GET /api/live
  C->>API: Add a dish with a personal bearer
  API->>DB: Commit cart and new version
  API-->>B: SSE snapshot with changed version
  B->>API: Fetch authorized cart
  B->>API: Change quantity
  API->>DB: Commit new quantity and version
  C->>API: view_cart
  API-->>C: Return current quantities and total
  opt Browser reconnects
    B->>API: Resubscribe with session
    API-->>B: Current snapshot and ordered status events
  end
```

## Speech, language and contextual ranking

Recognition runs only after a user starts dictation. A recognized transcript stays in the same editable input as typed messages. The client marks a voice draft, withholds the preview ID and uses the standard session-scoped chat stream. The server refuses approval, high-value approval and cancellation commands marked as voice before invoking commerce tools. A browser flag alone cannot authenticate human presence. Existing one-use approval checks still apply to typed or button approvals. Browser speech synthesis reads the selected reply without sending it to a separate CraveOS speech endpoint.

The conversation record retains the original submitted text. Normalization maps common Hindi words, Devanagari digits and Hinglish commands to the same planner and policy checks as English. Consent uses exact commands. Language recognition is bounded. Profiles are the durable safety boundary.

Contextual MCP search uses the profile city, with IST periods and city-centre Open-Meteo conditions. Delivery coordinates stay inside commerce. The cache coalesces same-city requests, times out after 2.2 seconds, and rejects observations over one hour away from current time. Weather, time, taste and ETA affect ordering of eligible results before pagination. Weather never determines eligibility.

### Contextual ranking

```mermaid
flowchart LR
  P[Profile and request] --> F[Filter eligible dishes]
  Menu[Structured menu fields] --> F
  F --> Rank[Rank eligible candidates]
  Clock[Local time in India] --> Rank
  City[Delivery city] --> Cache[City weather cache]
  Cache -->|Fresh observation if available| Rank
  Memory[Explicit preferences and prior orders] --> Rank
  ETA[Estimated delivery time] --> Rank
  Rank --> Result[Paginated suggestions]
```

## Shared meals

Each named group has one restaurant, a separate cart and a host. The user session determines membership. Invitation links place the random secret after the URL fragment marker. Only its digest and expiry are stored. Rotation replaces the digest. The joining user submits the secret in a protected POST. Prior unbounded invitations expire during migration 011.

For edits, lock the group, member profiles and shared cart in one transaction. Apply the actor's absolute dish quantity, rebuild the aggregate with the shared cap and validate each member's own subtotal against their profile budget. Because this is a shared meal, all dishes must meet every member's diet and allergen restrictions. Only the host supplies the delivery address and confirms. Another member cannot inspect an individual order. A changed version invalidates checkout even if the lines later return to their old quantities.

The existing SSE stream delivers membership-scoped group revision changes. Clients reload the authorized group view on updates and retain a polling fallback. Aliases identify contributors within the group. Delivery status comes from the shared order's persisted simulator events. The private Genie list_my_groups tool supplies IDs to view_group_order without exposing other participants' identifiers.

### Group membership and contributions

```mermaid
erDiagram
  users ||--o{ group_orders : hosts
  restaurants ||--o{ group_orders : supplies
  group_orders ||--o{ group_members : includes
  users ||--o{ group_members : joins
  group_members ||--o{ group_cart_items : contributes
  dishes ||--o{ group_cart_items : identifies
  group_members ||--o{ group_activity : initiates
```

### Concurrent edits and host approval

```mermaid
sequenceDiagram
  actor H as Host
  participant S as Group service
  participant DB as PostgreSQL
  actor M as Member
  H->>S: Create group and private invitation
  M->>S: Join with signed-in session and invitation
  S->>DB: Verify invitation digest and expiry, record membership
  M->>S: Set own dish quantity
  S->>DB: Lock group, profiles in stable order and cart
  S->>S: Check every diet, allergens and individual and group totals
  S->>DB: Commit accepted edit and advance revision
  S-->>H: Notify through scoped live update
  H->>S: Review group cart and address
  S-->>H: Return version-bound preview
  alt Another member edits before confirmation
    M->>S: Change quantity
    S-->>H: Previous preview invalid, review again
  else Host approves current preview
    H->>S: Confirm shared order
    S->>DB: Revalidate under lock and commit once
    S-->>M: Shared delivery status
  end
```
