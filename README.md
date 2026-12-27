# CraveOS by Twiggy

**Your cravings. Your rules. Any assistant.**

Safety-first conversational food commerce platform with universal MCP connectivity, deterministic ordering guardrails and real-time collaboration.

Use the [commerce API](docs/commerce.md) to find eligible dishes, manage a cart, confirm simulated orders and track delivery. The [account and evaluation API](docs/phase-2.md) handles sign-in, preferences, addresses and MCP credentials. Use [Crave Shield](docs/shield.md) for approval rules, group carts and reorders. [Genie checkout](http://localhost:3000/genie/checkout) reviews an existing cart. Open [Genie chat](http://localhost:3000/genie) for conversational ordering. See [configuration, consent and verification](docs/genie.md). Crave Together supports shared carts.

See [MCP setup and client verification](docs/MCP_SETUP.md) for the authenticated Streamable HTTP endpoint, tool schemas and reproducible Inspector checks.

## Submission status

[Vercel frontend](https://craveos-gray.vercel.app) is live. [Fastify API](https://craveos-api.vercel.app/ready) and [MCP](https://craveos-api.vercel.app/mcp) run on Vercel with Neon PostgreSQL. MCP requires an Authorization header and a Streamable HTTP client. Use https://craveos-api.vercel.app as the public base for the token example below. Local web runs at http://localhost:3000 and Streamable HTTP at http://127.0.0.1:4000/mcp. See [hosting](docs/DEPLOYMENT.md), [security](docs/SECURITY.md), [architecture](ARCHITECTURE.md), [score audit](docs/SUBMISSION_AUDIT.md), [walkthrough and interview](docs/WALKTHROUGH.md) and [MIT license](LICENSE). AI assistance was used for implementation, testing and documentation.

```mermaid
flowchart LR
 Web[Next.js storefront] --> API[Fastify REST]
 API --> Genie
 Genie --> MCP
 Assistants --> MCP
 MCP --> Commerce
 API --> Commerce
 Commerce --> Shield --> DB[(PostgreSQL)]
 DB --> Simulator --> SSE --> Web
```

[Explore on desktop](docs/screenshots/explore.png) · [Genie on mobile](docs/screenshots/genie.png). These local screenshots show the guest experience.

### Evaluation access

With the seeded API running, issue a fresh evaluation token in PowerShell. Keep the result in memory. Supply Authorization with the Bearer scheme on every MCP request. See [client setup](docs/MCP_SETUP.md) and the [19 tools and schemas](docs/MCP_TOOLS.json).

```powershell
$base = 'http://127.0.0.1:4000'
$token = (Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body '{"diet":"veg","allergens":["peanuts"],"city":"Bangalore","budget":500}').token
```

[Latest local Qwen report](docs/results/latest.md) and [JSON](docs/results/dashboard.json) recorded 35/40 successful tasks, zero observed violations, 4.925 mean calls and 4,997 ms P95. The five [synthetic checks](docs/FAILURE_ANALYSIS.md) are separate. See [reproduction](docs/EVALUATION.md). No live Gemini benchmark, microphone hardware or external provider login is certified by these results.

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

Open [your account](http://localhost:3000/account) or [the storefront](http://localhost:3000). Read the [live commerce specification](http://127.0.0.1:4000/openapi.json). Check [liveness](http://127.0.0.1:4000/health) and [database readiness](http://127.0.0.1:4000/ready). A 503 means the database probe failed. Check `docker compose ps`, port 5432 and DATABASE_URL. The Compose password is for loopback development only. No model key or organizer files are needed. Optional Redis starts with `docker compose --profile cache up -d`.

Stop the apps with Ctrl+C and run `docker compose --profile cache down` to stop containers while retaining PostgreSQL data.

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

## Workspace

- `apps/web` holds the Next.js App Router frontend. `apps/server` holds Fastify and domain modules.
- `packages/{config,contracts,database,ui}` share validation, response types, Drizzle connections and UI components.
- `data/seed` is reserved for local organizer data. `evals/{datasets,adversarial,runners,reports}` separates inputs, execution and results.
- `tests/{unit,integration,security,e2e}` covers the foundation. SDK compatibility checks live in the server workspace.
- `docs/adr` records decisions. `.github/workflows` contains CI.

See [architecture and deployment](ARCHITECTURE.md), [status](PROJECT_STATUS.md), [requirements](REQUIREMENTS.md), [context](PROJECT_CONTEXT.md) and [engineering rules](AGENTS.md).

[MIT](LICENSE) © 2026 Devesh Singhal. See [third-party notices](THIRD_PARTY_LICENSES.md). Organizer data is excluded.

## Using the storefront

Open [CraveOS](http://localhost:3000) after local setup. Try the live catalogue at /explore. The hero opens Genie. Create an account, choose a city, save an address and open /genie to order. On phones, use the bag icon for the cart. Review prices and delivery details before approving a simulated order. Delivery tracking and personal cart changes use authenticated server-sent events. Shared group carts refresh every five seconds.

- /shield shows current cart checks and explains order safeguards.
- /together lets a host copy a private invite for a second signed-in diner. Keep the invite private.

### Internal walkthrough tools

Customer mode is the default. It returns a missing page for /connect and /evaluations and excludes the example runner from /shield. For a private walkthrough, run the web server on loopback with `CRAVEOS_INTERNAL_TOOLS=1`. Keep this flag unset on all public deployments. It selects a local workspace and grants no account or administrator privileges. The regular Playwright harness enables it on its own test server.

- /connect defaults to an isolated evaluation identity. For personal access see the [same-account walkthrough](docs/MCP_SETUP.md#same-account-cart-walkthrough). Copy a token only to a trusted client and revoke it before leaving. The sample configuration references an environment variable.
- /evaluations lists recorded run times. An empty database shows a pending state.

Browser speech recognition depends on device support and permission. Your browser may send audio to its recognition provider. Dictation fills a draft. Review it before sending. See [image credits](docs/imagery.md) for illustrative food photos. The hero supports a still image for reduced motion.

### Voice ordering

Open /genie in Chrome on localhost or HTTPS. English and Hindi browser dictation use the browser speech service. With Gemini configured and MediaRecorder available, choose **Hinglish · Hindi + English** for Roman letters or **हिन्दी · Hindi** for Devanagari. Tap Dictate message and allow microphone access. Tap Done within 14 seconds to send the recording to Gemini for transcription. Cancel before Done to discard audio locally. The app does not store audio. Provider usage and data policies apply. Check the editable draft, especially allergies, amounts and negation, then press Send. Voice cannot approve an order. A tab remembers the selected language across refreshes. Typed input remains available.

### Multilingual ordering

Try “Bhai kuch spicy veg order karo, 300 ke andar, peanut nahi hona chahiye aur 30 minute mein aa jaye.” Then try “Budget 400 kar do”, “इसको दो कर दो”, “अंतिम कार्ट दिखाओ”, “Order abhi mat karo” or “Mera order kahan hai?”. For a paneer cart try “Paneer ki jagah kuch kam spicy”. A typed “ऑर्डर की पुष्टि करो” requires a matching preview. Guided mode covers common food vocabulary and commands. Some replies, catalogue names and error messages remain in English. Save critical restrictions in the profile.

### Crave Together

In /together host a named meal at one open restaurant. Set a shared cap in rupees and copy the 30-minute invitation link to a trusted diner. A signed-in diner opens it and chooses Join group. The host can revoke or renew links. Existing members retain membership. Set your own profile budget in /account. Each person's contribution must fit their own budget. All dishes must also satisfy every member's dietary and allergen restrictions for a shared meal.

Set a dish quantity, change it or remove the contribution. Other tabs refresh from authenticated SSE with a polling fallback. Activity uses group aliases. Only the host can review the shared total, choose the address and approve a simulated order. Members can reopen the group for delivery status without access to host order details. No payments are processed.

### Suggestions for right now

Open Genie and select “Suggest something for right now” or ask “Suggest something for right now under ₹400 without peanuts”. External clients can call get_contextual_suggestions. The server checks current eligibility before ranking by IST meal period, remembered taste, price, ETA and weather. It sends only the selected profile city's fixed centre to [Open-Meteo](https://open-meteo.com/), never the address. Weather estimates use a ten-minute in-process cache. Stale or missing responses fall back to time and taste, with a one-minute retry interval. The public endpoint is for non-commercial use under [provider terms](https://open-meteo.com/en/terms). Arrange a suitable plan before commercial deployment.

### Upgrading an existing local installation

Run `pnpm db:migrate` before restarting the API. Migration 011 expires older invitation links. Hosts can select Renew invite and send a new link. Ask Genie “Show my group order” for a summary of the most recently created meal you belong to. Use Crave Together for changes and checkout.

## Evaluating Genie

See [the evaluation guide](docs/EVALUATION.md) for the disposable database, local CPU inference server, official sample conversations and seven verification layers. Use pnpm run eval for the live model and pnpm run eval --rules for the deterministic comparison. Run pnpm eval:adversarial for an overlapping security subset. Open [/evaluations](http://localhost:3000/evaluations) after a run. Only the sanitized summary is served. Keep original inputs and raw results local. [Failure analysis](docs/FAILURE_ANALYSIS.md) explains the local measurements and unresolved expectations.

### Food storefront

Open [CraveOS](http://localhost:3000) and choose Explore to search the restaurant catalogue or Genie for guided ordering. The header cart opens the signed-in basket. Review checkout shows the current total and asks for explicit approval before a simulated order. Group orders have their own host review. Use the menu for order history, Crave Shield, MCP setup, evaluations and settings.

The homepage opens with a looping steaming dosa. The Featured meals carousel below advances when each clip ends. Guests and non-vegetarian profiles see burger, chicken biryani, dosa and chicken tikka on repeat when all four local clips are installed. Other diets skip chicken. Reduced motion keeps the poster visible. The hero falls back to photographs when the local dosa clip is unavailable. For media paths and framing see [the Google Flow brief](docs/FLOW_PROMPTS.md). The typography defaults to the bundled Fraunces family and a system monospace face if the local reference fonts are absent. The supplied reference fonts are excluded from version control. Do not redistribute them without rights.

### Featured paneer animation

Open [Featured meals](http://localhost:3000/#featured) to see the burger assemble. The illustration links to a live search for paneer dishes. Reduced motion starts with the finished burger.

The local build picks up a silent square clip and matching still in `apps/web/public/food/burger.mp4` and `apps/web/public/food/burger-poster.jpg`. These assets stay outside Git. If either is missing at build time, the carousel skips that clip.

### Rotating dosa plate

In [Featured meals](http://localhost:3000/#featured), use the arrows to reach **The dosa spread**. Select Explore South Indian to browse the catalogue.

The optional local files are `apps/web/public/food/dosa-plate.mp4` and `apps/web/public/food/dosa-plate-poster.jpg`. Add both before building. Without the pair, the original dosa photograph appears.

### Crave Together animation

Visit [Crave Together](http://localhost:3000/together). Choose Host a meal or Join friends. A private invitation opens the join form for a signed-in guest. The tiffin is illustrative. Use the stop control to show a still or play to restore animation. Reduced motion starts with the still.

For the local animation, place the cleaned GIF and open-frame still at `apps/web/public/food/tiffin.gif` and `apps/web/public/food/tiffin-open.jpg` before building. Both stay out of version control. Without them, the group page uses the illustrated hamper and retains the same ordering controls.

### Google and email sign-in

The password form remains available for existing accounts. [Configure Supabase Auth](docs/SUPABASE.md) to enable Google sign-in and passwordless email for Gmail or other addresses. Use the same method on return visits. Local password profiles are separate.

## Maps and checkout

In Explore, choose Show map for pins on the current results page (up to 50). Pick a city to see all matching venues there. Select a saved address or use browser location to sort nearest first and filter within 2, 5, 10 or 20 km. Distances are straight-line estimates. Directions opens OpenStreetMap with the catalogue destination only. These coordinates are competition data, not verified storefront addresses.

Add an item at an open restaurant and choose Checkout, or use Order together to start a shared meal. Save a street address with a map pin or use a saved address. Review and explicitly confirm the order. Only the host checks out a group. No payment or physical delivery occurs. Tracking interpolates between the saved endpoints during the simulator’s out-for-delivery stage. Earlier orders without a recorded origin keep their original timeline.

Leaflet loads [OpenStreetMap tiles](https://operations.osmfoundation.org/policies/tiles/) directly in the browser. Map requests disclose the viewed area to the tile service. No key is needed for local testing. Use HTTPS outside localhost for browser location access.
