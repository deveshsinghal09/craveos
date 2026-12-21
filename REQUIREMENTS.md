# Requirement coverage

The working project and technical AI walkthrough each contribute 50%. Project points are capped at 100 including bonuses. All application paths and checks below are planned. Replace them with verified files and test names as work lands. Reconcile with the full official brief when available.

| Area | Points | Planned implementation | Planned verification |
| --- | ---: | --- | --- |
| Auth and data model | 10 | src/auth, src/db | tests/auth.test.ts checks account isolation and profile persistence. tests/seed.test.ts checks original IDs and relationships |
| Commerce API | 15 | src/commerce | tests/commerce.test.ts checks menu, cart, totals in rupees, closed restaurants, prep plus travel ETA and transactional confirmation |
| MCP server | 20 | src/mcp | tests/mcp.test.ts exercises authenticated get_menu with R001 and add_to_cart with D0001 through a client |
| Agent quality | 20 | src/genie | tests/genie.test.ts checks clarification, budget, timing, dietary constraints and explicit confirmation |
| Guardrails | 15 | src/policy | tests/policy.test.ts checks allergens, malicious descriptions, refusal and stale confirmations across both interfaces |
| Evaluations | 10 | eval/run.ts | tests/eval.test.ts checks scoring against intent expectations. Run at least 25 distinct organizer intents end to end and record failures |
| Engineering | 10 | src/delivery, CI, lockfile, AGENTS.md | tests/delivery.test.ts checks labeled simulator transitions. CI runs lint, strict type checks and tests |
| Bonus | up to 30 | Pending official criteria | Define checks after criteria are available |
| Technical AI walkthrough | separate half | PROJECT_STATUS.md and future walkthrough notes | Reproduce a real order, a blocked order and evaluation results. Explain decisions and failures |

Dataset-specific expectations come from the Twiggy Genie v1 README. They remain subject to the official brief.
