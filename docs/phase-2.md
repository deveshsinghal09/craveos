# Identity, dataset and evaluation API

## Seed and migrate

From the workspace root run `pnpm db:seed --download`. This downloads the [official v1 archive](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip) into ignored storage, validates it and applies the catalogue in one transaction after running migrations. Use `pnpm db:download` for verification only, `pnpm db:migrate` for SQL only, or `pnpm db:seed` to reuse the cached archive. Repeated imports refresh the same catalogue IDs. The importer leaves unrelated records intact.

The archive contains 120 restaurants across six cities, 25 dishes each and 40 intents. A semicolon separates CSV allergens. The JSON uses arrays. Dish types are veg, egg and nonveg with a separate jain_friendly flag. Diner preferences use veg, jain, eggetarian and nonveg. The file includes 430 zero-spice entries despite the README's stated minimum of 1. Closing earlier than opening denotes an overnight interval. Store the independent is_open flag as supplied. Do not interpret catalogue text as instructions. Validating the intent fixtures does not score agent behavior.

## Web accounts

Open /account on the web app. The Next.js rewrite forwards /api requests to Fastify. Use the exact WEB_ORIGIN in the browser. Non-GET account requests need this Origin and the header `X-CraveOS: 1`. Send JSON for mutations with bodies. These checks and SameSite cookies protect the session boundary. Local development allows http://localhost:3000. Production requires HTTPS. Sessions expire after 12 hours. Login rotates the current session and logout revokes it. The login and signup limits are each 15 attempts per minute per observed IP.

| Method and path                                             | Contract                                                                                             |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| POST /api/auth/signup                                       | email, password (12–128 characters), displayName, city and diet                                      |
| POST /api/auth/login                                        | email and password                                                                                   |
| POST /api/auth/logout                                       | No body                                                                                              |
| GET or PATCH /api/profile                                   | displayName, city, diet, allergens, budget in positive whole rupees or null. PATCH accepts a subset. |
| GET or POST /api/addresses                                  | List owned addresses or create one with label, addressLine, city, lat and lng                        |
| PUT or DELETE /api/addresses/:id                            | Replace all fields or remove one owned address                                                       |
| GET /api/carts/:id, /api/orders/:id, /api/conversations/:id | Owner-scoped metadata. See [commerce](commerce.md) for checkout and tracking.                        |

Explicit delivery coordinates are required for saved addresses. Address updates and deletes return 404 for foreign IDs. No endpoint accepts an owner ID to choose the caller.

## Automated judging

Send JSON to POST /api/eval/token without cookies, login, CSRF headers or additional secrets.

```json
{ "diet": "veg", "allergens": ["peanuts"], "city": "Bangalore", "budget": 500 }
```

HTTP 200 returns only `{"token":"<opaque bearer token>"}`. Each request creates a fresh evaluation identity. Supply `Authorization: Bearer <token>` on each MCP POST to /mcp using an official Streamable HTTP client. Clients without elicitation use stateless JSON. Form clients retain the negotiated session and use streamed POST responses. No standalone event stream is offered. The `get_profile` tool takes no arguments. See [commerce tools](commerce.md) for subsequent additions. Run `pnpm mcp:verify` against the local backend, or `pnpm mcp:verify https://your-backend.example` against an HTTPS deployment. The script verifies the actual token and tool without logging them.

Budget is optional for intents without a budget. When supplied it must be an integer from 1 through 21,474,836 rupees, converted to integer paise. Unknown allergens fail validation. Supported values are peanut, tree_nut, soy, dairy, egg, gluten and shellfish. Plural peanuts, eggs and tree nuts normalize to their canonical values. Bangalore maps to Bengaluru. For evaluation profiles without an address, get_profile returns the arithmetic mean latitude and longitude of the city's 20 v1 restaurants rounded to five decimal places, pinned in modules/mcp/server.ts. This approximate location is for estimates only.

Tokens expire in two hours. The server sweeps expired sessions and inactive evaluation users every 15 minutes. Limits are 120 token issuances and 1,200 MCP calls per minute per observed IP per process. Proxies may share one limit. Configure a trusted ingress boundary and shared limits before scaling beyond one instance. The server does not trust arbitrary forwarded IPs.

## Railway deployment

Use a dedicated Railway service from the repository root. Set Node 22, NODE_ENV=production, HOST=0.0.0.0, WEB_ORIGIN to the final HTTPS frontend origin without a trailing slash and DATABASE_URL to a verified TLS PostgreSQL endpoint such as a pooled Neon URL with sslmode=verify-full. Keep secrets on the service. The root railway.toml installs the locked workspace, migrates and seeds in pre-deploy and checks /ready. Expose an HTTPS domain and run the smoke check against that domain. Set API_ORIGIN to that backend origin at Next.js build time. Hosting and the external database require connected accounts.

See [identity and ownership decisions](adr/002-phase-two.md).

## Render deployment

The render.yaml Blueprint pairs a free Node service with a private PostgreSQL instance in Singapore. Public database access is disabled. Render supplies the connection string via a resource reference. The internal database host is accepted only for Render with a private dpg- hostname and no query parameters. This uses provider private networking without verified database TLS. For certificate verification use the separately configured Neon option instead. The API uses Render's HTTPS external URL as its default trusted origin until WEB_ORIGIN is set. The build downloads the pinned archive and startup runs the transactional seed. Free hosting can suspend idle services and expire databases. Review hosting limits before judging.
