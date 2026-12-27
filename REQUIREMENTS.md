# Requirement coverage

The working project and technical AI walkthrough each contribute 50%. Project points are capped at 100 including bonuses. The scoring table describes target coverage. See the phase tables below for verified scope. Reconcile with the full official brief when available.

| Area                     |        Points | Planned implementation                                    | Planned verification                                                                                                                     |
| ------------------------ | ------------: | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Auth and data model      |            10 | apps/server/src/modules/authentication, packages/database | See Phase 2 authentication, isolation and dataset tests.                                                                                 |
| Commerce API             |            15 | catalogue, carts, orders modules                          | Phase 3 tests cover filtering, integer paise, delivery estimates, cart edits, checkout and cancellation.                                 |
| MCP server               |            20 | mcp module                                                | modules/mcp/mcp.test.ts exercises authenticated get_menu with R001 and add_to_cart with D0001 through a client                           |
| Agent quality            |            20 | agent module                                              | tests/genie.test.ts checks clarification, budget, timing, dietary constraints and explicit confirmation                                  |
| Guardrails               |            15 | policies module                                           | tests/policy.test.ts checks allergens, malicious descriptions, refusal and stale confirmations across both interfaces                    |
| Evaluations              |            10 | evals/runners                                             | tests/eval.test.ts checks scoring against intent expectations. Run at least 25 distinct organizer intents end to end and record failures |
| Engineering              |            10 | simulator module, CI, lockfile, AGENTS.md                 | modules/orders/orders.test.ts checks simulated transitions. CI runs lint, strict type checks and tests                                   |
| Bonus                    |      up to 30 | Pending official criteria                                 | Define checks after criteria are available                                                                                               |
| Technical AI walkthrough | separate half | PROJECT_STATUS.md and future walkthrough notes            | Reproduce a real order, a blocked order and evaluation results. Explain decisions and failures                                           |

Dataset-specific expectations come from the Twiggy Genie v1 README. They remain subject to the official brief.

## Phase 1 verification

| Capability                        | Files                                                                                                                          | Checks                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- |
| Workspace and CI                  | package.json, tsconfig.json, eslint.config.mjs, pnpm-lock.yaml, .github/workflows/ci.yml                                       | frozen install, pnpm check, lint, typecheck, test, build, e2e |
| Configuration and redaction       | packages/config/src/index.ts, .env.example                                                                                     | tests/unit/config.test.ts, tests/security/redaction.test.ts   |
| PostgreSQL readiness and liveness | compose.yaml, packages/database/src/index.ts, packages/contracts/src/index.ts, apps/server/src/modules/observability/routes.ts | tests/integration/probes.test.ts, live HTTP checks            |
| SDK compatibility only            | apps/server/package.json                                                                                                       | apps/server/src/sdk.test.ts                                   |
| Local request editor              | apps/web/app/page.tsx, packages/ui/src/button.tsx                                                                              | tests/e2e/request.spec.ts on desktop and mobile               |
| Deployment and boundaries         | ARCHITECTURE.md, docs/adr/001-shared-commerce.md                                                                               | Local startup verified. Hosted deployment pending.            |

## Phase 2 verification

Paths under modules are relative to apps/server/src.

| Requirement                                                                                     | Implementation                                                                                                 | Verification                                                                  |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ZIP integrity, dual formats, metadata, all intents, idempotent seed                             | cli.ts, modules/catalogue/{dataset,seed}.ts                                                                    | modules/catalogue/dataset.test.ts and CI db:download                          |
| All domain tables, ownership constraints, paise and timestamps                                  | packages/database/migrations/001_catalogue.sql and 002_identity_commerce.sql, packages/database/src/migrate.ts | tests/integration/schema.test.ts and modules/authentication/isolation.test.ts |
| Signup, login, logout, rotation, origin checks and rate limits                                  | api.ts, modules/authentication/{session,routes}.ts                                                             | modules/authentication/auth.test.ts                                           |
| Preferences, addresses and web accounts                                                         | modules/profiles, packages/contracts, apps/web/app/account                                                     | modules/profiles/profile.test.ts, tests/e2e/account.spec.ts                   |
| Anonymous evaluation issuance, four diets, expiry, city fallback, authenticated Streamable HTTP | modules/mcp/{routes,tokens,server}.ts                                                                          | modules/mcp/mcp.test.ts, smoke.ts. Local HTTP verified, hosted HTTPS pending  |
| Evaluation separation and foreign resource denial                                               | modules/authentication/ownership.ts and modules/profiles/routes.ts                                             | modules/authentication/isolation.test.ts                                      |

## Phase 3 verification

All HTTP operations and their schemas are listed in [commerce contracts](docs/commerce.md) and GET /openapi.json. Module paths below are relative to apps/server/src/modules.

| Requirement                                                                         | Implementation                                                                          | Verification                                                                                             |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Restaurant, dish and menu filters, location, eligibility and stable pagination      | catalogue/search.ts, catalogue/locations.ts                                             | catalogue/search.test.ts, carts/cart.test.ts                                                             |
| IST hours, closure, Haversine ETA, dietary and allergy rules                        | policies/commerce.ts, packages/config, orders/service.ts                                | policies/commerce.test.ts, orders/orders.test.ts                                                         |
| Single-restaurant cart, optimistic version, totals, replace and remove              | carts/service.ts, carts/routes.ts, migration 003                                        | carts/cart.test.ts                                                                                       |
| Preview, address and item snapshots, idempotent checkout and history                | orders/service.ts, orders/routes.ts, migration 004                                      | orders/orders.test.ts                                                                                    |
| Persistent simulated events, cancellation limits, owner checks and restart recovery | simulator/lifecycle.ts, apps/server/src/app.ts, migrations 004–005                      | orders/orders.test.ts, authentication/isolation.test.ts                                                  |
| Authenticated shared MCP operations                                                 | mcp/commerce.ts, mcp/server.ts                                                          | mcp/mcp.test.ts with official SDK client                                                                 |
| OpenAPI, ownership, structured errors, typed payloads                               | apps/server/src/commerce.ts, apps/server/src/api.ts, packages/contracts/src/commerce.ts | catalogue/search.test.ts, carts/cart.test.ts, orders/orders.test.ts and production-mode HTTP smoke check |

## Phase 4 verification

Paths below use apps/server/src/modules unless otherwise stated.

| Requirement                                                                             | Implementation                                                                             | Tests                                                                     |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| Diet, aliases, uncertain evidence and safe search                                       | policies/shield.ts, catalogue/search.ts, catalogue/seed.ts, packages/contracts/src/base.ts | policies/shield.test.ts, policies/rest.test.ts                            |
| Persistent budgets, quantity, replacement and profile revalidation                      | carts/service.ts, profiles/routes.ts, packages/database/migrations/006_shield.sql          | policies/rest.test.ts, carts/cart.test.ts                                 |
| Expiry, changed prices, closure, replay, concurrency, ownership and additional approval | orders/service.ts, agent/approval.ts, migrations 006–007                                   | orders/orders.test.ts, agent/approval.test.ts, tests/e2e/approval.spec.ts |
| External approval forms, stateless placement and tool isolation                         | mcp/commerce.ts, mcp/routes.ts, mcp/server.ts                                              | mcp/mcp.test.ts                                                           |
| Reorders and group mutation, membership and checkout                                    | groups/service.ts, groups/routes.ts, carts/service.ts, migration 008                       | groups/groups.test.ts                                                     |
| Unsafe catalogue text, origin, body limits, SQL parameters and audits                   | catalogue/search.ts, apps/server/src/api.ts, apps/server/src/app.ts                        | policies/rest.test.ts, tests/e2e/approval.spec.ts                         |

## Phase 5 verification

| Requirement                                                                              | Implementation under apps/server/src                                                  | Verification                                                                                                     |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Bearer authentication, SDK initialization, Streamable HTTP and credential-bound sessions | modules/mcp/{routes,server,tokens}.ts                                                 | modules/mcp/mcp.test.ts checks expiry, cross-principal sessions, same-principal alternate tokens and termination |
| Eight mandatory tools, schemas, structured errors and policy reuse                       | modules/mcp/commerce.ts, modules/carts/service.ts, packages/contracts/src/commerce.ts | modules/mcp/mcp.test.ts, inspector.ts                                                                            |
| Additional discovery, cart edits, profile, history, suggestions and groups               | modules/mcp/{commerce,server,extras}.ts, modules/groups/service.ts                    | modules/mcp/mcp.test.ts                                                                                          |
| Real client setup, injection and unauthorized confirmation checks                        | inspector.ts, smoke.ts, docs/MCP_SETUP.md                                             | Official TypeScript client, Inspector CLI and MCPorter via local HTTP. Public HTTPS unverified.                  |

## Phase 6 verification

Paths under agent and mcp are relative to apps/server/src/modules.

| Requirement                                                                                                    | Implementation                                                    | Verification                                                                           |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Configurable AI SDK tool intent, hard constraints, references and usage                                        | agent/intent.ts, packages/config, packages/contracts/src/genie.ts | agent/planner.test.ts and agent/chat.test.ts with Gemini provider fixtures             |
| Per-session shared SDK tools, bounded retries, cancellation and timeout                                        | agent/connection.ts, mcp/server.ts, mcp/commerce.ts               | agent/connection.test.ts and HTTP interruption test in agent/chat.test.ts              |
| Ranking, clarification, cart edits, usual, final consent, high value, stale preview, tracking and cancellation | agent/engine.ts, agent/ranking.ts, catalogue/search.ts            | agent/chat.test.ts, agent/approval.test.ts                                             |
| Durable state, messages, usage and tool activity stream                                                        | agent/routes.ts, packages/database/migrations/009_genie.sql       | agent/chat.test.ts covers concurrent and stale revisions, isolation and model recovery |
| Responsive chat, explicit review and persisted edits                                                           | apps/web/app/genie/page.tsx and genie.css                         | tests/e2e/genie.spec.ts and tests/e2e/approval.spec.ts                                 |
| Setup, model limitations and verification                                                                      | docs/genie.md                                                     | Live provider and hosted verification pending                                          |

## Phase 7 storefront

| Surface                                                                   | Implementation                                                                                              | Verification                                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Brand, responsive navigation, themes, landing and draft                   | apps/web/app/{layout,shell,page,kit,draft}.tsx and adjacent CSS, docs/imagery.md                            | tests/e2e/{product,request}.spec.ts                                                                                               |
| Signup, login, onboarding, settings                                       | apps/web/app/{account,signup,login,onboarding,settings}                                                     | tests/e2e/{account,product}.spec.ts                                                                                               |
| Streaming Genie, voice drafts, recommendations and live basket            | apps/web/app/genie, catalog.tsx, basket.tsx                                                                 | tests/e2e/genie.spec.ts, manual microphone check pending                                                                          |
| Discovery, menu, checkout, tracking and history                           | apps/web/app/{explore,menu,cart,genie/checkout,orders}                                                      | tests/e2e/{product,approval}.spec.ts                                                                                              |
| Shield sandbox, private group orders, MCP playground, evaluation metadata | apps/server/src/product.ts, modules/policies/sandbox.ts, apps/web/app/{shield,together,connect,evaluations} | product.test.ts and tests/e2e/product.spec.ts, two isolated browser sessions through group checkout in tests/e2e/approval.spec.ts |

## Phase 8 bonus features

| Requirement                                                    | Implementation                                                                                                                                                                                               | Verification                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| G1 progressive replies, lifecycle events, sanitized tool trace | packages/contracts/src/genie.ts, apps/server/src/modules/agent/{connection,routes}.ts, apps/web/app/genie/{page,timeline}.tsx                                                                                | agent/{connection,chat}.test.ts, tests/e2e/genie.spec.ts        |
| G2 order-derived and explicit preferences, review and reset    | packages/database/migrations/010_memory.sql, packages/contracts/src/memory.ts, modules/profiles/memory.ts, modules/mcp/server.ts, modules/agent/{intent,engine,ranking}.ts, apps/web/app/settings/memory.tsx | agent/chat.test.ts, groups/groups.test.ts for repriced reorders |
| G3 private streaming, reconnect and simulator updates          | packages/contracts/src/live.ts, apps/server/src/modules/simulator/live.ts, apps/web/app/live.tsx, genie and orders/[id] pages                                                                                | simulator/live.test.ts, tests/e2e/{approval,genie}.spec.ts      |
| Shared cart across web and MCP                                 | apps/server/src/product.ts, apps/web/app/connect/page.tsx, basket.tsx, docs/MCP_SETUP.md                                                                                                                     | product.test.ts, tests/e2e/genie.spec.ts                        |

## Phase 9 bonuses

| Capability                                                                                            | Implementation                                                                                                                     | Verification                                                                  |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Voice input, review, permission handling, speech playback and approval boundary                       | apps/web/app/genie/{voice,page}.tsx, packages/contracts/src/genie.ts, modules/agent/engine.ts                                      | tests/e2e/genie.spec.ts with browser API fixtures, modules/agent/chat.test.ts |
| Hindi and Hinglish constraints and consent                                                            | modules/agent/{language,routes,intent}.ts                                                                                          | modules/agent/{language,chat}.test.ts                                         |
| Named group meals, limited invitations, participant quantities, personal and shared caps, live status | migration 011_together.sql, modules/groups, product.ts, modules/simulator/live.ts, modules/mcp/extras.ts, apps/web/app/together    | modules/groups/groups.test.ts, tests/e2e/approval.spec.ts                     |
| City weather and IST suggestions                                                                      | modules/catalogue/{weather,context,search}.ts, modules/agent/{ranking,engine,intent}.ts, modules/mcp/extras.ts, apps/web/app/genie | catalogue/weather.test.ts, agent/chat.test.ts, mcp/mcp.test.ts                |

## Phase 10 verification map

| Requirement                                       | Implementation                                                                                              | Verification                                                  |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Official 40 inputs, fresh identity and live agent | apps/server/src/evaluation/run.ts, modules/catalogue/dataset.ts, modules/mcp/tokens.ts                      | pnpm run eval, timestamped JSON and Markdown in evals/reports |
| Metrics, costs, coverage, failures                | apps/server/src/evaluation/score.ts, docs/EVALUATION.md, docs/FAILURE_ANALYSIS.md                           | evaluation/score.test.ts, compare rules and model reports     |
| Policy and adversarial coverage                   | tests/security/matrix.test.ts, modules/policies/shield.test.ts, rest.test.ts, modules/orders/orders.test.ts | pnpm test:policy, pnpm eval:adversarial                       |
| Commerce isolation, confirmation and transport    | modules/orders, modules/mcp, modules/authentication                                                         | pnpm test:commerce, pnpm test:mcp, pnpm test:security         |
| Concurrent group editing and authorization        | modules/groups/groups.test.ts                                                                               | pnpm test:groups                                              |
| Agent grounding, substitutions and language       | modules/agent/ground.test.ts, chat.test.ts, language.test.ts                                                | pnpm test, model report for official inputs                   |
| Projected dashboard and browser paths             | packages/contracts/src/evaluation.ts, apps/server/src/product.ts, apps/web/app/evaluations/page.tsx         | tests/e2e/evaluations.spec.ts, pnpm test:frontend             |

Module paths above are relative to apps/server/src. Subset commands overlap and are excluded from the measured model success denominator.

Catalogue feasibility and plural quantities are verified in apps/server/src/evaluation/feasibility.test.ts and modules/agent/ground.test.ts plus chat.test.ts. See docs/EVALUATION_RERUN.md.

Hugging Face demo packaging lives in deploy/space. Verify the isolated staging directory, Docker startup, the direct HTTPS app, evaluation token and MCP discovery. Remote verification remains pending.

## Immersive frontend verification

| Area                                       | Files                                                                                  | Verification                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Food GLB, scrolling and WebGL fallbacks    | tools/food_model.py, apps/web/app/{scene,visual,page}.tsx, home.css                    | Local Chrome renders, tests/e2e/story.spec.ts  |
| Explore, menu and cart                     | catalog.tsx, basket.tsx, kit.tsx                                                       | story.spec.ts, genie.spec.ts                   |
| Genie and responsive navigation            | genie/page.tsx, shell.tsx                                                              | genie.spec.ts, approval.spec.ts                |
| Shield, tool latency and schema inspection | shield/page.tsx, connect/page.tsx, apps/server/src/modules/policies/sandbox.ts         | product.test.ts, product.spec.ts               |
| Shared meal and city milestones            | together/page.tsx, orders/[id]/page.tsx                                                | approval.spec.ts, simulator tests              |
| Real reports and case filters              | evaluations/page.tsx, apps/server/src/product.ts, packages/contracts/src/evaluation.ts | evaluations.spec.ts, needs final browser rerun |

Frontend paths are under apps/web/app. Browser test paths are under tests/e2e.

### Visual review

- Hero, lighting, motion boundaries and idle carousel rendering — apps/web/app/page.tsx, home.css, scene.tsx, visual.tsx and icon.svg. Verify with tests/e2e/story.spec.ts and product.spec.ts plus a WebGL scroll review.
- Menu hierarchy, touch controls and loading stability — apps/web/app/catalog.tsx, globals.css, basket.tsx, basket.css, account/page.tsx and settings/page.tsx. Verify with tests/e2e/account.spec.ts, approval.spec.ts and genie.spec.ts plus browser quantity edits and layout shift observations.

### Optional MotionSites story

- Intro, reversible scroll, layer callouts, cheese hold and six-burger landing — apps/web/app/ember.tsx, ember.css and film.ts. Verify the clip boundaries with tests/unit/film.test.ts and navigation with tests/e2e/story.spec.ts.
- Asset preparation and original hero fallback — tools/ember.mjs, apps/web/next.config.mjs, apps/web/app/page.tsx and shell.tsx. Run the optional preparation step in README before the browser suite.

- Homepage sign-in on desktop and mobile, session status, wrong-password handling, Genie redirect and logout — apps/web/app/shell.tsx, home.css and account/page.tsx. Browser coverage in tests/e2e/account.spec.ts checks the real profile endpoint before login, after reload and after sign-out.

## Food storefront and interactive dish selection

- Shared navigation, account, cart count, typography and light/dark styling across routes — apps/web/app/layout.tsx, globals.css, pantry.css, shell.tsx, home.css, tests/e2e/account.spec.ts and product.spec.ts.
- Reframed landing film, draggable 3D selector, reduced-motion photos and illustrations — apps/web/app/ember.tsx, ember.css, film.ts, original-home.tsx, story/page.tsx, discovery.tsx, scene.tsx, courses.ts, visual.tsx and illustrations.tsx. Covered by tests/e2e/story.spec.ts and tests/unit/film.test.ts.
- Discovery, Genie, cart, orders, shared meals and settings — apps/web/app/catalog.tsx, genie/page.tsx, basket.tsx, orders/page.tsx, together/page.tsx and settings/page.tsx. Verify checkout, group approvals, discovery and MCP through tests/e2e/approval.spec.ts, genie.spec.ts and product.spec.ts.

## CraveOS storefront and ordering workspace

- Full-screen hero, automatic or manual meal carousel, sticky illustrated story, open restaurants, cuisine selector and draft — apps/web/app/store.tsx, page.tsx, discovery.tsx, store.css, apps/web/next.config.mjs and docs/FLOW_PROMPTS.md. Verify with tests/e2e/store.spec.ts, story.spec.ts and request.spec.ts.
- Shared masthead, responsive search, account, cart drawer, theme and signed-out pages — apps/web/app/shell.tsx, live.tsx, layout.tsx, kit.tsx, basket.tsx and store.css. Verify with tests/e2e/product.spec.ts, account.spec.ts, store.spec.ts and approval.spec.ts.
- Signed-in cart from the homepage through explicit high-value review, tracking, Genie and group flows — tests/e2e/approval.spec.ts and genie.spec.ts. Keep the commerce services, shared MCP tools and backend policy checks authoritative.
- Hero poster under disabled animations — apps/web/app/store.css and the desktop and mobile no-animation regression in tests/e2e/store.spec.ts. Set TEST_FOOD_FILM=1 when verifying a build with the local MP4 to require playback, pause, resume and reduced-motion coverage.
- Crave Together tiffin, signed-out entry, form selection, motion controls and invitation handling — apps/web/app/together/page.tsx, tiffin.tsx, together.css and apps/web/next.config.mjs. Set TEST_TIFFIN=1 with both local assets installed for tests/e2e/together.spec.ts. Host and guest checkout coverage lives in tests/e2e/approval.spec.ts.
- Featured paneer film, visibility-aware playback, reduced motion, pause and menu navigation - apps/web/app/store.tsx, apps/web/app/store.css, apps/web/next.config.mjs and tests/e2e/store.spec.ts. Set TEST_BURGER_FILM=1 to require local assets during browser tests.
- Rotating plate on The dosa spread, poster, pause and resume, automatic advance and South Indian search - apps/web/app/store.tsx, apps/web/app/store.css, apps/web/next.config.mjs and tests/e2e/store.spec.ts. Set TEST_DOSA_PLATE=1 to require the local clip in browser tests.

- Optional Supabase provider detection, Google and email link PKCE, email codes, profile setup, session isolation and password fallback - apps/server/src/modules/authentication/{routes,supabase}.ts, packages/database/migrations/012_supabase.sql, apps/web/app/account and docs/SUPABASE.md. Verify with supabase.test.ts, auth.test.ts, tests/e2e/account.spec.ts and live provider checks.

- Customer storefront, account, menu links, safe errors and order activity - apps/web/app/{shell,store,kit,catalog}.tsx, account, genie, shield, orders, together, settings, connect and evaluations. See tests/e2e/customer.spec.ts, product.spec.ts, story.spec.ts, account.spec.ts, genie.spec.ts and approval.spec.ts. The customer-only route test runs with TEST_CUSTOMER_BUILD=1 against a server without CRAVEOS_INTERNAL_TOOLS.

- Customer copy, first-use preferences and navigation cleanup — apps/web/app/{shell,kit,catalog,basket,store}.tsx, account, settings, orders, genie, together and apps/server/src/modules/agent/engine.ts. Verify with chat.test.ts and the account, approval, story and customer Playwright suites. Removed legacy CSS and unused dependencies are covered by lint, type checking, production build and desktop/mobile browser checks.

Homepage motion and labels — apps/web/app/store.tsx and store.css, verified by tests/e2e/store.spec.ts.

Retired food story — apps/web/app/shell.tsx and tests/e2e/{story,customer}.spec.ts verify route removal, navigation and homepage discovery.

Featured media looping and caption removal — apps/web/app/store.tsx, store.css and tests/e2e/store.spec.ts.

Group panel playback — apps/web/app/store.tsx, store.css and next.config.mjs. Test with TEST_TOGETHER_FILM=1 in tests/e2e/store.spec.ts.

Balanced food discovery — apps/web/app/{store,live,shell,discovery,catalog,draft}.tsx and genie/page.tsx. tests/e2e/store.spec.ts checks guest searches and switching diet. tests/e2e/account.spec.ts covers vegetarian and nonveg accounts with shellfish exclusions.

Voice input and draft handling — apps/web/app/genie/{voice,page}.tsx, tests/e2e/genie.spec.ts tests permission errors, silence, cancel, Done, final result, playback and unsupported browsers.

Hindi and Hinglish voice input — apps/web/app/genie/{voice.tsx,record.ts}, apps/server/src/modules/agent/{dictation,routes,language}.ts. Verify via chat.test.ts, language.test.ts, tests/e2e/genie.spec.ts and README voice walkthrough.

Chicken video features — apps/web/app/store.tsx, store.css and apps/web/next.config.mjs. Run tests/e2e/store.spec.ts with TEST_CHICKEN_FILMS=1 and both local clips and posters available at build time.

Automatic hero rotation — apps/web/app/store.tsx and store.css, tests/e2e/store.spec.ts checks both hero and featured sequences.

Dosa opening, chicken discovery and enlarged group film — apps/web/app/{store.tsx,store.css,courses.ts,discovery.tsx,visual.tsx,scene.tsx}. See tests/e2e/store.spec.ts and story.spec.ts.

Non-veg menu shortcuts — apps/web/app/shell.tsx and store.css. tests/e2e/store.spec.ts and account.spec.ts cover navigation and preferences.

Profile hero, meal artwork and consistent carousel sizing — apps/web/app/store.tsx and store.css, covered by tests/e2e/account.spec.ts and store.spec.ts.

Cuisine artwork — apps/web/app/kit.tsx, courses.ts and store.tsx. tests/e2e/account.spec.ts checks selected images load for both diets.

Browse cuisines paneer photo — apps/web/app/store.tsx and tests/e2e/account.spec.ts.

Restaurant imagery — kit.tsx, catalog.tsx, store.tsx, globals.css and pantry.css. tests/e2e/store.spec.ts checks all eight cuisine routes and menu continuity.

Dish-specific Explore images — apps/web/app/menu-photos.ts and JSON, catalog.tsx, kit.tsx, store.tsx and menu/[id]/page.tsx. tests/e2e/store.spec.ts checks menu membership and variety across eight cuisines.

Contextual picks — server commerce.ts and catalogue/context.ts, weather.ts, web weather-picks.tsx, catalog.tsx and genie/page.tsx. Covered by weather.test.ts, account.spec.ts and store.spec.ts.

Weather after hours — contracts/commerce.ts, catalogue/context.ts, agent/engine.ts and weather-picks.tsx. Verified in agent/chat.test.ts and e2e/account.spec.ts.

G1 customer presentation update — genie/page.tsx, timeline.tsx and genie.css remove the expandable trace by request. weather-picks.tsx links the timestamp. tests/e2e/account.spec.ts and genie.spec.ts check chat copy.

Customer delivery copy in basket, Genie, checkout, orders, Together and live notifications. See tests/e2e/approval.spec.ts and genie.spec.ts.

Restaurant map and nearby discovery in apps/web/app/catalog.tsx, map.tsx, locate.tsx and map.css. Coordinate snapshots in packages/contracts/src/commerce.ts and server orders/service.ts. Order progress in orders/[id]/page.tsx. Shared delivery-address.tsx supports genie/checkout and together. Verified in tests/e2e/maps.spec.ts, approval.spec.ts and orders.test.ts.

## Submission evidence

- See [score and contract audit](docs/SUBMISSION_AUDIT.md) for category evidence and verification.
- Five inventory gaps map to apps/server/src/modules/agent/chat.test.ts and the separate [measured report](docs/results/latest.md).
- Deployment maps to deploy/space, packages/database/src/index.ts, tests/unit/neon.test.ts and [release gates](docs/DEPLOYMENT.md).
- Interview and timed demo map to [walkthrough](docs/WALKTHROUGH.md). MCP discovery is captured in docs/MCP_TOOLS.json by apps/server/tools-list.mjs.

Vercel and Railway deployment status and verification steps are recorded in docs/DEPLOYMENT.md. Neon database and local MCP checks passed. The hosted API remains outstanding.

The public deployment supersedes the Railway attempt. See apps/server/src/vercel.ts, deploy/vercel, docs/DEPLOYMENT.md and docs/MCP_SETUP.md. Verified public readiness, all dietary profiles, real Gemini activity, order retry and cross-user rejection.

Deployment media maps to apps/web/public/food, deploy/space/stage.py, tests/unit/media.test.ts, tests/e2e/store.spec.ts and tests/e2e/together.spec.ts.

## Production checks

- Production model benchmark — apps/server/src/evaluation/run.ts, packages/contracts/src/evaluation.ts, `pnpm run eval:gemini`, docs/results/gemini.md.
- Spoken budgets — apps/server/src/modules/agent/language.ts and language.test.ts. Hosted voice, authentication redirects, group sync, chat and tracking observations are recorded in PROJECT_STATUS.md.
- Submission entry point — README.md links the deployed storefront, measured reports and walkthrough. Run its PowerShell example to verify authenticated discovery without placing an order.
- Public MCP scoring rehearsal — apps/server/review.mjs and docs/SUBMISSION_AUDIT.md. Run manually during fixture opening hours.
- External MCP client rehearsal — examples/cursor/start.ps1 and examples/cursor/README.md describe the read-only Cursor Agent check. See docs/MCP_SETUP.md for verified results.

## Customer interface reliability

See [audit](docs/FINAL_UI_AUDIT.md). Search and reload, focus, failure recovery, short screens and media fallbacks map to apps/web/app/catalog.tsx, kit.tsx, genie/, scene.tsx and tests/e2e/resilience.spec.ts. Quantity clarification maps to apps/server/src/modules/agent/engine.ts and chat.test.ts. Explicit approval remains covered by tests/e2e/approval.spec.ts.

Delivery address pin selection and persistence on create and edit — apps/web/app/account/page.tsx, apps/web/app/map.tsx and tests/e2e/account.spec.ts.

Architecture walkthrough diagrams — ARCHITECTURE.md maps use cases, trust boundaries, data relationships, deployment, policy decisions, MCP, Genie, checkout, tracking and group concurrency. Validate by rendering each Mermaid block and comparing with packages/database/migrations and apps/server/src/modules.

Verified password registration and recovery — packages/database/migrations/013_password_reset.sql, apps/server/src/modules/authentication/{routes,supabase}.ts, apps/web/app/account/page.tsx. Regression coverage in supabase.test.ts and tests/e2e/account.spec.ts.
