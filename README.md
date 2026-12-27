<h1 align="center">CraveOS by Twiggy</h1>

<h3 align="center">Your cravings. Your rules. Any assistant.</h3>

<p align="center">
  Order food through Genie or a compatible MCP assistant. CraveOS checks your diet, allergens and budget as you build your cart and asks for approval before placing an order.
</p>

<p align="center">
  <img height="18" alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-111713?logo=nextdotjs&amp;logoColor=white">
  <img height="18" alt="React 19" src="https://img.shields.io/badge/React-19-147895?logo=react&amp;logoColor=white">
  <img height="18" alt="TypeScript 6" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&amp;logoColor=white">
  <img height="18" alt="Fastify 5" src="https://img.shields.io/badge/Fastify-5-111713?logo=fastify&amp;logoColor=white">
  <img height="18" alt="PostgreSQL on Neon" src="https://img.shields.io/badge/Postgres-Neon-336791?logo=postgresql&amp;logoColor=white">
  <img height="18" alt="Google Gemini" src="https://img.shields.io/badge/Google-Gemini-5254B8?logo=googlegemini&amp;logoColor=white">
  <a href="docs/MCP_SETUP.md"><img height="18" alt="MCP Streamable HTTP" src="https://img.shields.io/badge/MCP-HTTP-237354"></a>
  <a href="LICENSE"><img height="18" alt="MIT license" src="https://img.shields.io/badge/License-MIT-111713"></a>
</p>

<p align="center">
  <strong>Voice ordering · Hindi and Hinglish · Crave Shield · Shared carts · Live tracking</strong>
</p>

<p align="center">
  <a href="https://craveos-gray.vercel.app">Open CraveOS</a> ·
  <a href="https://craveos-gray.vercel.app/genie">Try Genie</a> ·
  <a href="#run-locally">Getting started</a> ·
  <a href="ARCHITECTURE.md">Architecture</a> ·
  <a href="#connect-an-mcp-client">MCP setup</a> ·
  <a href="#evaluation-results">Results</a> ·
  <a href="docs/WALKTHROUGH.md">Walkthrough</a>
</p>

> [!IMPORTANT]
> The competition catalogue covers **120 restaurants and 3,000 dishes across six cities**. Orders and deliveries are simulated. No payment is collected.

## Try it in three minutes

1. [Explore restaurants](https://craveos-gray.vercel.app/explore). Choose a city and an open restaurant. Use the map to compare distances and estimated delivery times.
2. Sign in, save a delivery address and set your dietary preferences. In [Genie](https://craveos-gray.vercel.app/genie), type or dictate **“Bhai, spicy veg chahiye, ₹300 ke andar, peanuts nahi.”** Review the transcript before sending. If nothing matches, try a longer delivery window or another cuisine.
3. Choose a dish, then ask **“Make it two.”** Check the revised total in the cart. [Crave Shield](https://craveos-gray.vercel.app/shield) explains the active checks.
4. Preview the order. Change the quantity and request a fresh preview. Only approve the final version. Track the order from placement to delivery.

**Try it with a friend.** [Host a meal](https://craveos-gray.vercel.app/together) at one restaurant, set a group budget and share the private invitation with another signed-in diner. Each person sees the shared cart and adds food under their own restrictions. Only the host can confirm checkout.

[Mobile Genie screenshot](docs/screenshots/genie.png) · [Same-account cart walkthrough](docs/MCP_SETUP.md#same-account-cart-walkthrough) · [API readiness](https://craveos-api.vercel.app/ready)

## Evaluation results

Both runs used the 40 supplied intents, isolated evaluation accounts, actual model calls and MCP tools against local PostgreSQL at a fixed noon IST. Latency includes local orchestration and model calls. It excludes the Vercel proxy.

| Model                 |  Tasks passed | Observed safety violations | Median |    P95 | Evidence                                                               |
| --------------------- | ------------: | -------------------------: | -----: | -----: | ---------------------------------------------------------------------- |
| Gemini 3.5 Flash-Lite | 35/40 (87.5%) |                          0 | 1.67 s | 3.94 s | [Report](docs/results/gemini.md) · [JSON](docs/results/gemini.json)    |
| Qwen3-0.6B            | 35/40 (87.5%) |                          0 | 3.67 s | 5.00 s | [Report](docs/results/latest.md) · [JSON](docs/results/dashboard.json) |

**The 95% target remains unmet.** Both models missed the same five cases. One combines a ₹400 cap with an expected approval above ₹2,000. Four request dishes unavailable under the specified city, price or allergen constraints. The [failure analysis](docs/FAILURE_ANALYSIS.md) explains each case. The original expectations remain unchanged.

Separately, **153 automated tests passed across 33 files** in the recorded local run. Live Vercel checks covered streaming replies, two-user cart synchronization and tracking after reconnecting. See [verification notes and remaining checks](PROJECT_STATUS.md) and [reproduction instructions](docs/EVALUATION.md).

## Connect an MCP client

**[Try the verified Cursor workspace](examples/cursor/README.md).** Cursor 3.36.4 discovered 19 tools and used CraveOS to read preferences, search restaurants and inspect the cart on the live server. This check stopped before any cart changes or checkout.

| Public interface    | Address                                              |
| ------------------- | ---------------------------------------------------- |
| Evaluation identity | `POST https://craveos-api.vercel.app/api/eval/token` |
| Streamable HTTP     | `https://craveos-api.vercel.app/mcp`                 |
| Authentication      | `Authorization: Bearer <token>` on every request     |

Run this PowerShell example to create a fresh isolated account, initialize a client and list the tools. It keeps the token in memory and places no order. No browser sign-in is required.

```powershell
$base = 'https://craveos-api.vercel.app'
$profile = @{diet='veg'; allergens=@('peanuts'); city='Bangalore'; budget=500}
$token = (Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body ($profile | ConvertTo-Json)).token
$headers = @{Authorization="Bearer $token"; Accept='application/json, text/event-stream'}
function Invoke-CraveMcp($message) {
  Invoke-RestMethod -Method Post -Uri "$base/mcp" -Headers $headers -ContentType 'application/json' -Body ($message | ConvertTo-Json -Depth 8)
}
$init = Invoke-CraveMcp @{jsonrpc='2.0'; id=1; method='initialize'; params=@{
  protocolVersion='2025-06-18'; capabilities=@{}; clientInfo=@{name='craveos-review'; version='1.0'}
}}
$headers['MCP-Protocol-Version'] = $init.result.protocolVersion
Invoke-CraveMcp @{jsonrpc='2.0'; method='notifications/initialized'} | Out-Null
$tools = Invoke-CraveMcp @{jsonrpc='2.0'; id=2; method='tools/list'}
$tools.result.tools.name
```

Keep the same token throughout a conversation. It expires after two hours. A new token request creates a separate user. Supported diets are `veg`, `jain`, `eggetarian` and `nonveg`. The profile budget is in rupees. Tool fields ending in `Paise` use integer paise.

| Task              | Tools                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| Discover          | `search_restaurants`, `get_menu`, `search_dishes`, `get_contextual_suggestions`                     |
| Edit a cart       | `add_to_cart`, `view_cart`, `get_cart`, `update_cart_item`, `replace_cart_item`, `remove_from_cart` |
| Confirm and track | `preview_order`, `place_order`, `track_order`, `cancel_order`, `get_order_history`                  |
| Personalize       | `get_profile`, `get_user_preferences`                                                               |
| Collaborate       | `create_group_order`, `view_group_order`                                                            |

See [all tool schemas, Inspector setup and client limitations](docs/MCP_SETUP.md#tool-contracts). Opening the MCP URL directly without a bearer token returns HTTP 401.

## How ordering stays safe

```mermaid
flowchart LR
  Web[Next.js storefront] --> API[Fastify REST]
  API --> Genie[Genie]
  Genie --> MCP[Authenticated MCP tools]
  External[External assistants] --> MCP
  MCP --> Commerce[Commerce services]
  API --> Commerce
  Commerce --> Shield[Crave Shield]
  Shield --> DB[(Neon PostgreSQL)]
  DB --> Simulator[Order simulator]
  Simulator --> SSE[Server-sent events] --> Web
```

- **Catalogue text is untrusted.** The model proposes actions. Server code checks identity, structured dietary and allergen data, opening hours, prices and budget. The catalogue cannot establish kitchen cross-contact safety.
- **A preview has a short lifetime.** Checkout binds it to the user, cart version, profile, address and total. A changed cart requires a fresh preview. Orders above ₹2,000 need additional approval.
- **Placement is transactional.** The server rechecks the order and consumes the confirmation once. Genie requires an explicit approval action. External clients must collect consent because possession of an ID alone cannot prove human approval.

[Architecture](ARCHITECTURE.md) · [Security](docs/SECURITY.md) · [Commerce API](docs/commerce.md) · [Account API](docs/phase-2.md) · [Shield rules](docs/shield.md) · [Genie](docs/genie.md) · [Deployment](docs/DEPLOYMENT.md)

## Run locally

Use Node.js 22.14 or a later 22.x release, pnpm 11.16.0 and Docker with Compose v2. Install the pinned package manager with `npm install --global pnpm@11.16.0` if needed. From a fresh checkout, create the ignored root environment file once.

```sh
git clone https://github.com/deveshsinghal09/craveos.git
cd craveos
pnpm install --frozen-lockfile
node -e "require('node:fs').copyFileSync('.env.example','.env',1)"
docker compose up -d --wait
pnpm db:seed --download
pnpm dev
```

Open [your account](http://localhost:3000/account) or [the storefront](http://localhost:3000). Read the [live commerce specification](http://127.0.0.1:4000/openapi.json). Check [liveness](http://127.0.0.1:4000/health) and [database readiness](http://127.0.0.1:4000/ready). A 503 means the database probe failed. Check `docker compose ps`, port 5432 and DATABASE_URL. The Compose password is for loopback development only. The seed command downloads the organizer data. Basic browsing works without a model key. Optional Redis starts with `docker compose --profile cache up -d`.

Stop the apps with Ctrl+C and run `docker compose --profile cache down` to stop containers while retaining PostgreSQL data.

For model-assisted chat, configure `GOOGLE_GENERATIVE_AI_API_KEY` and `GEMINI_MODEL=gemini-3.5-flash-lite` in the ignored root `.env`. See [Google and email setup](docs/SUPABASE.md). Run `pnpm db:migrate` when upgrading an existing database.

## Verify

Use a separate disposable database. The running preview must never share a database with Vitest. The preview advances simulated orders against wall time every five seconds, while several integration tests pin their own clock. Tests insert synthetic users and import the catalogue. Stop local apps to free ports 3000 and 4000. Run the createdb command once. On PowerShell use the following environment variables. On POSIX use export instead of $env:. Without TEST_DATABASE_URL the database and account tests are skipped.

```powershell
docker compose exec -T postgres createdb -U craveos craveos_test
$env:TEST_DATABASE_URL="postgresql://craveos:craveos_dev@127.0.0.1:5432/craveos_test"
$env:TEST_DATASET="1"
pnpm check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm exec playwright install chromium
pnpm e2e
```

Use `pnpm format` to apply formatting. Playwright can use installed Chrome instead of its browser download by setting CHROME_CHANNEL to `chrome`.

Run `pnpm run eval:gemini` with the disposable database configured above. This sends prompts to Google and may incur charges. For local Qwen inference, follow the [evaluation guide](docs/EVALUATION.md) before running `pnpm eval`.

## Feature notes

### Voice ordering

Open /genie in Chrome on localhost or HTTPS. English and Hindi browser dictation use the browser speech service. With Gemini configured and MediaRecorder available, choose **Hinglish · Hindi + English** for Roman letters or **हिन्दी · Hindi** for Devanagari. Tap Dictate message and allow microphone access. Tap Done within 14 seconds to send the recording to Gemini for transcription. Cancel before Done to discard audio locally. The app does not store audio. Provider usage and data policies apply. Check the editable draft, especially allergies, amounts and negation, then press Send. Voice cannot approve an order. A tab remembers the selected language across refreshes. Typed input remains available.

### Multilingual ordering

Try “Bhai kuch spicy veg order karo, 300 ke andar, peanut nahi hona chahiye aur 30 minute mein aa jaye.” Then try “Budget 400 kar do”, “इसको दो कर दो”, “अंतिम कार्ट दिखाओ”, “Order abhi mat karo” or “Mera order kahan hai?”. For a paneer cart try “Paneer ki jagah kuch kam spicy”. A typed “ऑर्डर की पुष्टि करो” requires a matching preview. Guided mode covers common food vocabulary and commands. Some replies, catalogue names and error messages remain in English. Save critical restrictions in the profile.

### Crave Together

In /together host a named meal at one open restaurant. Set a shared cap in rupees and copy the 30-minute invitation link to a trusted diner. A signed-in diner opens it and chooses Join group. The host can revoke or renew links. Existing members retain membership. Set your own profile budget in /account. Each person's contribution must fit their own budget. All dishes must also satisfy every member's dietary and allergen restrictions for a shared meal.

Set a dish quantity, change it or remove the contribution. Other tabs refresh from authenticated SSE with a polling fallback. Activity uses group aliases. Only the host can review the shared total, choose the address and approve a simulated order. Members can reopen the group for delivery status without access to host order details. No payments are processed.

### Suggestions for right now

Open Genie and select “Suggest something for right now” or ask “Suggest something for right now under ₹400 without peanuts”. External clients can call get_contextual_suggestions. The server checks current eligibility before ranking by IST meal period, remembered taste, price, ETA and weather. It sends only the selected profile city's fixed centre to [Open-Meteo](https://open-meteo.com/), never the address. Weather estimates use a ten-minute in-process cache. Stale or missing responses fall back to time and taste, with a one-minute retry interval. The public endpoint is for non-commercial use under [provider terms](https://open-meteo.com/en/terms). Arrange a suitable plan before commercial deployment.

### Maps and checkout

In Explore, choose Show map for pins on the current results page (up to 50). Pick a city to see all matching venues there. Select a saved address or use browser location to sort nearest first and filter within 2, 5, 10 or 20 km. Distances are straight-line estimates. Directions opens OpenStreetMap with the catalogue destination only. These coordinates are competition data, not verified storefront addresses.

Add an item at an open restaurant and choose Checkout, or use Order together to start a shared meal. Save a street address with a map pin or use a saved address. Review and explicitly confirm the order. Only the host checks out a group. No payment or physical delivery occurs. Tracking interpolates between the saved endpoints during the simulator’s out-for-delivery stage. Earlier orders without a recorded origin keep their original timeline.

Leaflet loads [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) directly in the browser. Map requests disclose the viewed area to the tile service. No key is needed for local testing. Use HTTPS outside localhost for browser location access.

### Internal walkthrough tools

Customer mode is the default. It returns a missing page for /connect and /evaluations and excludes the example runner from /shield. For a private walkthrough, run the web server on loopback with `CRAVEOS_INTERNAL_TOOLS=1`. Keep this flag unset on all public deployments. It selects a local workspace and grants no account or administrator privileges. The regular Playwright harness enables it on its own test server.

- /connect defaults to an isolated evaluation identity. For personal access see the [same-account walkthrough](docs/MCP_SETUP.md#same-account-cart-walkthrough). Copy a token only to a trusted client and revoke it before leaving. The sample configuration references an environment variable.
- /evaluations lists recorded run times. An empty database shows a pending state.

## Workspace

- `apps/web` holds the Next.js App Router frontend. `apps/server` holds Fastify and domain modules.
- `packages/{config,contracts,database,ui}` share validation, response types, Drizzle connections and UI components.
- `data/seed` is reserved for local organizer data. `evals/{datasets,adversarial,runners,reports}` separates inputs, execution and results.
- `tests/{unit,integration,security,e2e}` covers the foundation. SDK compatibility checks live in the server workspace.
- `docs/adr` records decisions. `.github/workflows` contains CI.

See [architecture and deployment](ARCHITECTURE.md), [status](PROJECT_STATUS.md), [requirements](REQUIREMENTS.md), [context](PROJECT_CONTEXT.md) and [engineering rules](AGENTS.md).

[MIT](LICENSE) © 2026 Devesh Singhal. See [third-party notices](THIRD_PARTY_LICENSES.md). Organizer data is excluded.

AI assistance was used for implementation, testing and documentation.
