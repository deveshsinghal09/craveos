# Project status

## 2026-12-21 | Foundation

Completed local Git initialization, MIT license, engineering rules, requirement tracking, [project context](PROJECT_CONTEXT.md) and organizer archive inspection.

Verified the v1 JSON in memory with PowerShell. Six cities, 120 unique restaurant IDs, 3,000 unique dish IDs and 40 unique intent IDs. Zero orphan dishes and exactly 25 dishes per restaurant. Git ignores local data, ZIP archives and .env. No application, lint configuration, TypeScript project or test suite exists yet. No agent evaluations have run.

The owner confirmed the brief is unlocked. Published [deveshsinghal09/craveos](https://github.com/deveshsinghal09/craveos) publicly with initial commit d992411. Local main tracks origin/main. The organizer archive remains excluded.

## Phase 1 | Workspace and probes

Implemented the pnpm workspace, strict TypeScript, lint and formatting, validated configuration, Fastify, Drizzle pool, Compose, CI definition and responsive meal request editor. See ARCHITECTURE.md for decisions. The editor intentionally operates offline until commerce services exist.

Local checks passed on Node 22.14. ESLint, type checking and Next production build succeeded. Vitest passed 9 tests including Docker PostgreSQL, outage handling and offline SDK compatibility. Playwright passed two Chrome tests at desktop and mobile widths. The dev command served the page with HTTP 200, health ok and readiness ready. The initial error-redaction test caught an invalid URL exception. Guarding URL parsing and deduplicating field names fixed it. Strict checking also caught explicit undefined in MCP transport options. No model evaluations have run.

Pending work includes migrations, seeding, identity, commerce, policies, authenticated MCP, Genie, tracking, group ordering, evaluations and deployment. Domain README files reserve responsibilities. The full brief and organizer redistribution terms remain outstanding.

## Phase 2 | Identity and catalogue

Verified the official ZIP, both CSV/JSON pairs, and 40 sample intent structures. Added catalogue and domain migrations, transactional seed, account flows, profile and address editing, owner-scoped reads, expiring evaluation tokens and a real MCP get_profile tool. The 18-test suite passed twice. A further Render environment validation test brought the passing total to 19. Four desktop/mobile Playwright checks passed. A production-mode loopback smoke check acquired a token and called get_profile with the SDK.

The first concurrent revocation test incorrectly assumed completion order matched request order. Recording each token by input index fixed the test. No end-to-end intent evaluation has been run. See docs/adr/002-phase-two.md for trade-offs. Public deployment needs an active provider workspace. Railway and Render deployment definitions are included. Commerce writes, additional MCP tools, Genie, collaboration and tracking remain pending.
