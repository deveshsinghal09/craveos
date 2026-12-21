# CraveOS by Twiggy

**Your cravings. Your rules. Any assistant.**

Safety-first conversational food commerce platform with universal MCP connectivity, deterministic ordering guardrails and real-time collaboration.

Phase 1 provides a local meal-request editor and a Fastify service with PostgreSQL health checks. Edit a dish, diet, spice level and budget, then copy the resulting text into an assistant. Drafts stay in the browser until copied. No assistant receives them automatically. Authentication, Genie, ordering, remote MCP and collaboration are planned.

## Run locally

Use Node.js 22.14 or a later 22.x release, pnpm 11.16.0 and Docker with Compose v2. Install the pinned package manager with `npm install --global pnpm@11.16.0` if needed. From a fresh checkout, create the ignored root environment file once.

```sh
git clone https://github.com/deveshsinghal09/craveos.git
cd craveos
pnpm install --frozen-lockfile
node -e "require('node:fs').copyFileSync('.env.example','.env',1)"
docker compose up -d --wait
pnpm dev
```

Open [the editor](http://localhost:3000). Check [liveness](http://127.0.0.1:4000/health) and [database readiness](http://127.0.0.1:4000/ready). A 503 means the database probe failed. Check `docker compose ps`, port 5432 and DATABASE_URL. The Compose password is for loopback development only. No model key or organizer files are needed. Optional Redis starts with `docker compose --profile cache up -d`.

Stop the apps with Ctrl+C and run `docker compose --profile cache down` to stop containers while retaining PostgreSQL data.

## Verify

With PostgreSQL running, stop the development servers so Playwright can use port 3000. Copy the local DATABASE_URL value into TEST_DATABASE_URL for the database integration test. PowerShell users can run `$env:TEST_DATABASE_URL=(Get-Content .env | Select-String '^DATABASE_URL=').Line.Substring(13)`. On POSIX shells use `export TEST_DATABASE_URL="$(sed -n 's/^DATABASE_URL=//p' .env)"`. Without it, the live database test is skipped.

```sh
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
