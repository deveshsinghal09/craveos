# Crave Shield

Run `pnpm db:seed` after upgrading a populated local database with the official archive present. Use `pnpm db:seed --download` on a clean installation. Migration 006 adds a declaration field. Until reseeded, old catalogue rows deliberately fail eligibility.

## Evidence and budgets

The v1 catalogue has 2,032 veg dishes (768 Jain-friendly), 193 egg dishes and 775 nonveg dishes. Use veg_type and jain_friendly together. Jain requires flagged veg. Vegetarian excludes egg, meat and seafood. Eggetarian permits veg and egg. Nonveg permits all categories subject to allergen exclusions. A dish needs a valid declaration consistent with its normalized allergen rows. Both come from the same source, so this detects missing data and storage inconsistencies but cannot independently verify ingredient accuracy. An empty array means no listed allergens. **Cross-contamination remains possible.**

Stored preferences and explicit filters intersect. Names are display data. Descriptions are omitted from commerce tools. Changed names fall back to stable IDs. Never interpolate tool output in privileged instructions, render HTML from it or interpret a catalogue string as a tool call. The browser uses React text nodes. Profile changes require an authenticated API action and trigger cart revalidation. Remove conflicting items before continuing.

The profile API accepts whole rupees. On add, reorder or preview, pass optional budgetPaise to establish a cart limit. The lower of the profile and cart limits applies to every line together. No fees apply. To change an existing cart limit, PATCH /api/cart/budget with expectedVersion, confirm set to true and budgetPaise (null removes the request cap). Checkout clears the request cap. A search price filter only narrows discovery.

## Approval boundaries

1. REST clients use [commerce checkout](commerce.md). A random UUID identifies a five-minute preview. PostgreSQL binds it to a principal, channel, cart, version, snapshot and total. Profile, address, price and cart updates invalidate pending previews. Some edits conservatively invalidate other pending previews for the same owner.
2. [Genie chat](genie.md) binds a displayed preview to the session, conversation, current revision and explicit user approval through the shared MCP server. The separate manual review page uses /genie/checkout. The browser receives an additional random key from POST /api/genie/preview. Only a digest bound to the current session is persisted. POST /api/genie/approve requires that key, confirmationId and explicit consent. The model tool registry excludes these actions. Above ₹2,000 the user also checks a separate box.
3. External MCP clients call preview_order then place_order with confirmationId or confirmation_id. Clients advertising form elicitation must accept a server prompt and a second prompt above ₹2,000. Clients without forms must obtain approval themselves and send confirmHighValue true for high totals. **Possession of the ID alone cannot cryptographically prove human approval.** A malicious client can misrepresent consent. The server still enforces ownership, pricing, eligibility and all limits.
4. Placement locks the cart and relevant profiles, recomputes the quote, conditionally consumes the confirmation and writes the order, items and audit record in one transaction. A retry returns the original order with current status. A stale preview cannot authorize a changed cart.

## Reordering and groups

POST /api/orders/:id/reorder with {} rebuilds the caller's cart at current prices. A populated cart requires replaceCart true and expectedVersion. Review again before ordering.

- POST /api/groups with restaurantId and optional budgetPaise. Privately share the returned invite and id. Only a digest of the invite is stored.
- POST /api/groups/:id/join with invite. POST /api/groups/:id/items with dishId and quantity to set your contribution. Zero removes the line. Each change rebuilds the aggregate under a group lock. All members' caps and restrictions apply to the full basket. If a profile change blocks the group, corrective edits must restore compliance or the owner must start a new group.
- Only the owner submits POST /api/groups/:id/preview with addressId. Use the normal REST placement endpoint. Any changed membership or basket requires a new review. Delivery and order history belong to the owner.

## Operating limits

Use one backend process or session affinity for negotiated MCP forms. The in-memory transport registry expires idle sessions after ten minutes. Ordinary clients can use stateless JSON. Rate limits are per process and observed IP. Deploy shared limits before horizontal scaling. Browser requests accept only the configured origin. Cookie mutations also require X-CraveOS. The default request cap is 64 KiB. Denials use route templates and reason codes without input values. Audit writes for denials are best effort. Keep the database and application logs access-controlled.
