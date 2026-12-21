# Project status

## 2026-12-21 | Foundation

Completed local Git initialization, MIT license, engineering rules, requirement tracking and organizer archive inspection.

Verified the v1 JSON in memory with PowerShell. Six cities, 120 unique restaurant IDs, 3,000 unique dish IDs and 40 unique intent IDs. Zero orphan dishes and exactly 25 dishes per restaurant. Git ignores local data, ZIP archives and .env. No application, lint configuration, TypeScript project or test suite exists yet. No agent evaluations have run.

## Decisions and trade-offs

Plan one modular TypeScript backend so Genie and MCP share commerce policies and transactions. This simplifies consistency but couples deployment. Keep the organizer archive external pending redistribution terms. A fresh checkout will require separately supplied data.

## Pending and blockers

Obtain the full competition brief and check disclosure and bonus criteria. The archive contains dataset notes only. Confirm unlock and repository owner before publication. All application work in REQUIREMENTS.md remains pending, starting with tooling, schema and data import. Record observed evaluation failures here as runs become available.
