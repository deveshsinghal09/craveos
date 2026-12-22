# Phase 3 commerce API

Start with the root README. If the development database already contains the official catalogue, run `pnpm db:seed` before `pnpm dev`. Otherwise run `pnpm db:seed --download`. View the generated [OpenAPI 3.1 document](http://127.0.0.1:4000/openapi.json). Zod schemas in packages/contracts drive input validation, result validation and the specification.

## Discovery

Use GET /api/restaurants for restaurant pages, GET /api/dishes for all matching dishes, and GET /api/restaurants/R001/menu for one menu. Anonymous requests use explicit filters. Session and MCP requests also respect saved diet and allergens. Additional filters can narrow those restrictions. A saved city is the default. The catalogue response excludes restaurant descriptions. Treat all names as untrusted display text.

```sh
curl 'http://127.0.0.1:4000/api/restaurants?city=Bangalore&diet=veg&allergens=peanuts&maxPricePaise=35000&sort=eta'
curl 'http://127.0.0.1:4000/api/dishes?q=dosa&availability=all&limit=5'
```

| Parameter                     | Behavior                                                                                                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| q, cuisine                    | Case-insensitive name substring on restaurant or dish, exact cuisine                                                                                                                      |
| city, lat, lng, maxDistanceKm | Bangalore maps to Bengaluru. Supply both coordinates together. Without them each restaurant uses its own city's fixed v1 centroid as the destination.                                     |
| diet, allergens               | veg, jain, eggetarian or nonveg. Comma-separated exclusions, including the aliases in the [profile API](phase-2.md). Jain requires veg and jain_friendly. Eggetarian permits veg and egg. |
| minPricePaise, maxPricePaise  | Inclusive per-dish integer paise                                                                                                                                                          |
| minRating, minDishRating      | Minimum restaurant and dish ratings respectively, 0–5                                                                                                                                     |
| spiceLevel, maxEtaMinutes     | Exact spice level 0–5 and inclusive estimated time cap                                                                                                                                    |
| availability                  | open by default, closed or all. Browsing closed venues never enables ordering.                                                                                                            |
| sort                          | rating descending by default. price, eta, distance and name ascending. Ties use ID.                                                                                                       |
| page, limit                   | One-based, default 20 per page, maximum 50. Responses include total before pagination.                                                                                                    |

Each restaurant has at least one dish satisfying all constraints simultaneously. The restaurant page includes up to three matching dishes, the eligible count, minimum eligible price and fastest eligible ETA. The cheapest and fastest dishes may differ. Use the menu for all matches. Eligibility uses organizer metadata and cannot establish kitchen cross-contact safety.

**Delivery is estimated and simulated.** Haversine distance uses a 6,371 km Earth radius. Travel minutes are rounded up after multiplying straight-line km by ROAD_FACTOR (1.25) and dividing by DELIVERY_SPEED_KMH (24), then multiplying by 60. No live traffic is used. Simultaneous preparation means the longest prep_minutes in the order determines kitchen time regardless of quantity. Add travel once.

The India clock is UTC+05:30. The enabled flag must be true and the clock must fall in the half-open interval from opening through the minute before closing. An 18:00–02:00 restaurant accepts orders at midnight and stops at 02:00.

## Session checkout

[Sign up and save an address](phase-2.md) first. Use the session cookie on every private request. Send the exact WEB_ORIGIN in Origin and `X-CraveOS: 1` on writes. Send JSON with Content-Type application/json when a body is shown. The following are illustrative payloads. Read current versions and IDs from actual responses.

| Operation                    | Example or behavior                                                                                                                                                                             |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET /api/cart                | Empty carts start at version 0. Prices are integer paise. No fees.                                                                                                                              |
| POST /api/cart/items         | `{"dishId":"D0001","quantity":1,"expectedVersion":0}` increments quantity, up to 99 per line.                                                                                                   |
| PATCH /api/cart/items/D0001  | `{"dishId":"D0005","quantity":2,"expectedVersion":1}` replaces a line atomically. Omit dishId to change quantity only. Omit quantity to retain it. Replacing into an existing line is rejected. |
| DELETE /api/cart/items/D0005 | Optional expectedVersion query parameter. Removal is allowed after closing.                                                                                                                     |
| POST /api/orders/preview     | `{"addressId":"<saved address UUID>","expectedVersion":2}` returns an estimate, snapshots and a five-minute confirmationId. Only evaluation profiles can use the city fallback.                 |
| POST /api/orders             | After explicit approval send `{"confirmationId":"<UUID>","confirm":true}`. Totals over ₹2,000 require a separate high-value acknowledgement via confirmHighValue set to true.                   |
| GET /api/orders              | Newest first with page, limit and ID tie-breaker.                                                                                                                                               |
| GET /api/orders/{id}         | Read immutable checkout details and current simulated status.                                                                                                                                   |
| POST /api/orders/{id}/cancel | No body. Allowed only during PLACED and ACCEPTED.                                                                                                                                               |
| GET /api/orders/{id}/events  | Chronological JSON event history with UTC timestamps and simulation rate.                                                                                                                       |

A restaurant switch fails with CONFIRM_CART_REPLACEMENT. Show the user the existing contents and proposed switch. Only after consent retry the add with replaceCart true and the exact expectedVersion. A stale version requires a fresh review. Item prices are snapshotted on add or edit. On PRICE_CHANGED, show current menu prices and explicitly update affected lines before requesting another preview. Checkout revalidates venue, diet, allergens, budget, address and prices while holding PostgreSQL locks. Replaying a successful confirmation returns the same order. No payment or external delivery is initiated.

Errors use `{"error":{"code":"STALE_CART","status":409}}`. Invalid inputs return 400, missing sessions 401, rejected origins 403, missing or foreign resources 404, conflicts 409 and throttled requests 429.

## Simulated delivery

PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. CANCELLED and DELIVERED are terminal. Acceptance occurs after the lesser of one minute and one quarter of preparation time. Preparation starts after the lesser of two minutes and half of preparation time. Dispatch occurs at the end of kitchen time and delivery at the estimated arrival time.

Set SIMULATION_RATE=60 before startup to represent one simulated minute per second. The default is 1. Each order retains its original rate and timestamps across restarts. A five-second sweep processes up to 50 due orders. Reads and cancellation also reconcile due events under an order lock, so an overdue preparation transition cannot be bypassed by cancelling between sweeps. PostgreSQL rejects invalid transitions. The simulator is timestamp-driven and does not contact a courier.

## MCP scope

The authenticated Streamable HTTP endpoint shares services with REST for search_restaurants, search_dishes, get_menu, get_cart, add_to_cart and preview_order. Use restaurantId for get_menu. get_profile remains available. External clients can call place_order. Read [Crave Shield](shield.md) for confirmation, cart budgets, group checkout and reorders. Cancellation is available over REST and MCP. See [all tool contracts](MCP_SETUP.md).
