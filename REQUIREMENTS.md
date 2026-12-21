# Requirement coverage

The working project and technical AI walkthrough each contribute 50%. Project points are capped at 100 including bonuses. The scoring table describes target coverage. See the phase tables below for verified scope. Reconcile with the full official brief when available.

| Area                     |        Points | Planned implementation                                    | Planned verification                                                                                                                     |
| ------------------------ | ------------: | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Auth and data model      |            10 | apps/server/src/modules/authentication, packages/database | See Phase 2 authentication, isolation and dataset tests.                                                                                 |
| Commerce API             |            15 | catalogue, carts, orders modules                          | tests/commerce.test.ts checks menu, cart, totals in rupees, closed restaurants, prep plus travel ETA and transactional confirmation      |
| MCP server               |            20 | mcp module                                                | tests/mcp.test.ts exercises authenticated get_menu with R001 and add_to_cart with D0001 through a client                                 |
| Agent quality            |            20 | agent module                                              | tests/genie.test.ts checks clarification, budget, timing, dietary constraints and explicit confirmation                                  |
| Guardrails               |            15 | policies module                                           | tests/policy.test.ts checks allergens, malicious descriptions, refusal and stale confirmations across both interfaces                    |
| Evaluations              |            10 | evals/runners                                             | tests/eval.test.ts checks scoring against intent expectations. Run at least 25 distinct organizer intents end to end and record failures |
| Engineering              |            10 | simulator module, CI, lockfile, AGENTS.md                 | tests/delivery.test.ts checks labeled simulator transitions. CI runs lint, strict type checks and tests                                  |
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
