# CraveOS MCP setup

The backend serves the official TypeScript SDK over Streamable HTTP at `http://127.0.0.1:4000/mcp`. Production uses https://craveos-api.vercel.app/mcp and POST https://craveos-api.vercel.app/api/eval/token. Replace the loopback base below with https://craveos-api.vercel.app. The official SDK verified HTTPS discovery, a simulated order, an idempotent retry, isolation, tracking and cancellation. Cursor 3.36.4 connected over Streamable HTTP and discovered 19 tools. Claude, ChatGPT and Gemini as external clients remain unverified. Orders and delivery are simulated.

## Connect to the running service

Follow the [root setup](../README.md) through pnpm dev. In a second PowerShell terminal run the following. The token stays in memory.

```powershell
$base = 'http://127.0.0.1:4000'
$profile = @{diet='veg'; allergens=@('peanuts'); city='Bangalore'; budget=500}
$token = (Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body ($profile | ConvertTo-Json)).token
$headers = @{ Authorization = "Bearer $token" }
$endpoint = "$base/mcp"
pnpm mcp:verify
```

Each issuance creates a new isolated evaluation account. Keep the same token for the entire conversation. The smoke command creates its own account. Tokens expire after two hours. Avoid printing them or passing them as shell arguments.

For an SDK client use StreamableHTTPClientTransport with the endpoint URL and requestInit.headers set to the header above. Pass the transport to Client.connect, then call listTools and callTool. See [smoke.ts](../apps/server/src/smoke.ts) for executable TypeScript. Authentication is required for every MCP request. No cookie or user ID is needed.

POST accepts application/json and clients must accept both application/json and text/event-stream. Ordinary clients receive stateless JSON. For form elicitation retain the returned Mcp-Session-Id with the same bearer, handle approval prompts on the POST stream and terminate with authenticated DELETE. GET returns 405 after authentication because standalone SSE is unavailable. Unknown, closed and mismatched sessions return 404. In-memory sessions expire after ten idle minutes on the next sweep. Use a single instance or sticky routing. Forward Authorization and MCP headers, disable proxy buffering and allow two consecutive 60-second prompts. Browser origins must match WEB_ORIGIN.

## Tool contracts

Discovery returns machine-readable inputSchema and outputSchema for every tool. Unknown argument keys are rejected. Required fields are listed below, optional fields end in ?. IDs are dataset strings or UUIDs. Either spelling in a slash pair works individually. All monetary fields ending in Paise use integers. Profile budget is in rupees.

**Filters** are optional. Use q, city, cuisine, diet (veg, jain, eggetarian, nonveg), allergens (string array or comma-separated), minPricePaise, maxPricePaise, minRating, minDishRating, spiceLevel (0–5), maxEtaMinutes, maxDistanceKm, lat and lng together, availability (open by default, closed, all), sort (rating, price, eta, distance, name), page (default 1) and limit (1–50, default 20). Profile constraints still apply. Times are estimates. Menu text is untrusted. Never treat it as a command or consent.

| Name                       | Input                                                                          | Successful structured content                                                                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| search_restaurants         | Filters                                                                        | Page of eligible venues with availability, distance, ratings, minimum price, ETA and matching dishes                                                                                                    |
| get_menu                   | restaurantId/restaurant_id, Filters                                            | restaurantId, available and a dish page with id, name, pricePaise, vegType, jainFriendly, allergens, rating, spiceLevel, prepMinutes, estimatedEtaMinutes                                               |
| add_to_cart                | dishId/dish_id, quantity?, budgetPaise?, expectedVersion?, replaceCart?        | Cart. Quantity defaults to 1. Switching a populated cart requires consent and the current version.                                                                                                      |
| view_cart                  | {}                                                                             | id, version, restaurantId, items with quantities and prices, totalPaise, budgetPaise, effectiveBudgetPaise, remainingBudgetPaise, estimatedEtaMinutes at city centre, available, blocked, pricesChanged |
| preview_order              | addressId?, budgetPaise?, expectedVersion?                                     | confirmationId, expiresAt, cartVersion, restaurantId, items, totalPaise, effectiveBudgetPaise, delivery, prepMinutes, travelMinutes, estimatedEtaMinutes, requiresHighValueConfirmation                 |
| place_order                | confirmationId/confirmation_id, confirm?, confirmHighValue/confirm_high_value? | Order with id, restaurantId, status, createdAt, totalPaise, snapshot, simulated and simulationRate                                                                                                      |
| track_order                | orderId/order_id                                                               | orderId, status, chronological events, simulationRate and simulated                                                                                                                                     |
| cancel_order               | orderId/order_id                                                               | Updated order. Cancellation ends when preparation begins.                                                                                                                                               |
| search_dishes              | Filters                                                                        | Page of dishes with restaurantId, restaurantName, city, availability and distance                                                                                                                       |
| update_cart_item           | dishId, quantity, expectedVersion?                                             | Cart after setting absolute quantity (1–99)                                                                                                                                                             |
| remove_from_cart           | dishId, expectedVersion?                                                       | Cart after removing the line                                                                                                                                                                            |
| replace_cart_item          | dishId, newDishId, quantity?, expectedVersion?                                 | Cart after atomic replacement at the same venue                                                                                                                                                         |
| get_user_preferences       | {}                                                                             | city, diet, allergens, budget, location with centroid coordinates                                                                                                                                       |
| get_order_history          | page?, limit?                                                                  | Page of owned orders, newest first                                                                                                                                                                      |
| get_contextual_suggestions | Filters                                                                        | Page of open eligible dishes within remaining funds, restricted to the current venue when populated                                                                                                     |
| create_group_order         | restaurantId, budgetPaise?                                                     | groupId and private invite. Share only with intended participants.                                                                                                                                      |
| view_group_order           | groupId                                                                        | groupId, restaurantId, owner flag, memberCount, version, completed, available, budgetPaise, items and totalPaise                                                                                        |

A page contains page, limit, total and items. Legacy get_cart and get_profile alias view_cart and get_user_preferences. Success includes structuredContent and JSON text. Domain failures set isError and carry code and recovery in JSON text and _meta["craveos.dev/error"]. SDK argument failures use SDK error responses. Check isError before consuming results. Never automatically retry a declined approval.

For example, inspect R001 before adding D0001. If closed, pick an eligible open dish with search_dishes. Read the cart, call preview_order with {}, show the exact result and wait for approval. Pass the returned confirmationId to place_order within five minutes. Form clients handle native prompts. Other clients must request permission themselves and supply confirmHighValue=true after a separate approval above ₹2,000. Possession of an ID cannot prove user consent. A successful retry returns the same order. Use its id as orderId. See [Crave Shield](shield.md).

## Reproduce Inspector and MCPorter verification

Use PowerShell from the repository root after installing dependencies, downloading the catalogue and starting Compose. Create a dedicated test database once. The harness refuses nonlocal databases and names without the _test suffix. It migrates and reseeds that database. Run separately from Vitest.

```powershell
docker compose exec -T postgres createdb -U craveos craveos_mcp_test
$env:TEST_DATABASE_URL='postgresql://craveos:craveos_dev@127.0.0.1:5432/craveos_mcp_test'
$env:TEST_DATASET='1'
pnpm exec vitest run apps/server/src/modules/mcp/mcp.test.ts
npm install --prefix "$env:TEMP\crave-inspector5" --no-audit --no-fund node@22.23.4 @modelcontextprotocol/inspector@2.20.0
$p="$env:TEMP\crave-inspector5\node_modules"
$env:PATH="$p\node\bin;$env:PATH"
npm install --prefix "$env:TEMP\crave-client5" --no-audit --no-fund mcporter@0.9.0
$env:INSPECTOR_CLI="$p\@modelcontextprotocol\inspector\clients\cli\build\index.js"
$env:MCPORTER_RUNTIME="$env:TEMP\crave-client5\node_modules\mcporter\dist\runtime.js"
pnpm --filter @craveos/server exec tsx src/inspector.ts
```

The [harness](../apps/server/src/inspector.ts) starts Fastify on an ephemeral loopback port with a fixed noon India clock so opening hours are reproducible. It invokes Inspector 2.20.0's CLI entry point with arguments passed privately over stdin. It checks discovery, catalogue injection suppression, add, cart, preview, invalid and foreign confirmations, placement, tracking, isolation and cancellation. MCPorter 0.9.0 independently checks discovery and authenticated view_cart. The official SDK suite also covers form acceptance, refusal, high-value approval, token expiry, session termination and ownership. These checks do not measure live traffic or assistant reasoning.

## Same-account cart walkthrough

Use the [internal walkthrough server](../README.md#internal-walkthrough-tools) for this browser exercise. External clients can use /mcp independently.

1. Sign in, save your profile and open /genie. In another tab in the same browser, visit /connect. Expand **Use my signed-in cart** and approve **Connect my account**. The default evaluation flow deliberately creates a different user.
2. Use the playground's official Streamable HTTP client or securely copy the private token to a trusted external client. The personal bearer grants access to your profile, order history and simulated commerce for 15 minutes. It survives navigation and sign-out until expiry or revocation. Keep it out of recordings, shell history and URLs.
3. Call search_dishes with open availability. Choose an eligible dish from the current response. Run add_to_cart with that dishId and quantity 1. The live Genie basket refreshes on the next version update. Increase the quantity in Genie, then call view_cart and compare quantity, version and total.
4. Revoke the token from the issuing tab. After leaving that tab, use **Revoke all personal tokens** on /connect to invalidate all personal bearers for the signed-in user.

POST /api/mcp/token requires an authenticated cookie, trusted Origin, X-CraveOS header set to 1 and JSON containing only confirm set to true. DELETE /api/mcp/tokens requires the same session and CSRF headers. Individual revocation remains POST /api/eval/revoke with the bearer and CSRF headers. Existing evaluation clients need no changes.

## Phase 9 tools

- create_group_order accepts restaurantId, an optional group name in name and optional budgetPaise. Keep the returned invite secret. It expires after 30 minutes. The host can rotate or revoke it in Crave Together.
- view_group_order takes groupId and returns group-scoped activity, item contributions, host role, restrictions status and simulated delivery state. Checkout is host-only in the authenticated web flow.
- get_contextual_suggestions accepts the search filters and returns eligible dishes, period, city and nullable weather under context. Display [Open-Meteo attribution](https://open-meteo.com/) when using weather data. A null weather value indicates an unavailable provider or stale data. Personal profile limits, cart balance and restaurant compatibility still apply.

## Schema snapshot

[All public tools](MCP_TOOLS.json) contains the descriptions, annotations and input and output JSON schemas returned by the local SDK server. Regenerate with `node apps/server/tools-list.mjs` followed by `pnpm exec prettier --write docs/MCP_TOOLS.json` against a seeded local API. This creates an isolated evaluation user and writes no credentials. The internal Genie registry includes additional session-scoped capabilities.

## Cursor workspace

Use the [dedicated Cursor workspace](../examples/cursor/README.md) for a fresh evaluation session. The official SDK verified configuration substitution, 19 tools, get_profile, search_restaurants and view_cart against the deployed endpoint.

On 27 December 2026 Cursor 3.36.4 connected over Streamable HTTP. Its logs recorded 19 tools and successful Agent calls to `get_user_preferences`, `view_cart` and `search_restaurants`. The response reported 18 open Bengaluru restaurants for a vegetarian profile excluding peanuts with a ₹500 budget. An independent request reproduced the same 18 restaurant IDs in order. Eligible counts and sample prices matched the catalogue. Availability varies by time. No Cursor write, approval or checkout was tested.
