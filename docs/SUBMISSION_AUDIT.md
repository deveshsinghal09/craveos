# Submission audit

**Hold the release.** This is an engineering estimate against the supplied checklist, not a judge score. No working public endpoint has been established. A judge requiring remote access could award substantially less or reject the submission. No independent copy of the full rules or timestamped unlock record was available for comparison.

## Evidence and estimate

Paths prefixed M below resolve under `apps/server/src/modules/`. Use the disposable PostgreSQL and dataset variables in the [README](../README.md) before running commands. Local counts overlap. Do not add test counts from subsets.

| Requirement         | Evidence                                                                                 | Reproduce                                                   | Observed locally                                                                                             | Gap                                                          | Estimate |
| ------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | -------- |
| Auth and data model | M/authentication/session.ts, M/profiles/service.ts, packages/database                    | pnpm test                                                   | auth 2, isolation 2 and Supabase adapter 5 passed                                                            | real provider redirects and production DB untested           | 8/10     |
| Commerce API        | M/catalogue/search.ts, M/carts/service.ts, M/orders/service.ts, M/simulator/lifecycle.ts | pnpm test                                                   | search, cart, four order tests and live replay passed                                                        | no load test, ETA assumes parallel preparation               | 13/15    |
| MCP server          | M/mcp/routes.ts, M/mcp/server.ts, M/mcp/mcp.test.ts, docs/MCP_TOOLS.json                 | pnpm test:mcp and pnpm mcp:verify                           | 5 passed, local smoke and 19 typed tools                                                                     | public ingress and external assistant unverified             | 14/20    |
| Agent quality       | M/agent/intent.ts, engine.ts, connection.ts, chat.test.ts                                | pnpm run eval                                               | 35 of 40 model cases passed                                                                                  | five unmet expectations, Gemini quality not benchmarked      | 15/20    |
| Guardrails          | M/policies/shield.ts, M/orders/service.ts, tests/security                                | pnpm eval:adversarial                                       | 118 tests passed including positive controls                                                                 | no public replay test or assurance of external human consent | 13/15    |
| Evaluations         | apps/server/src/evaluation/run.ts, docs/results                                          | pnpm run eval                                               | all 40 measured with latency, tokens, tool counts and estimated spend                                        | development set, fixed time and dirty checkout               | 9/10     |
| Engineering         | .github/workflows/ci.yml, deploy/space, tests/e2e                                        | pnpm check, pnpm lint, pnpm typecheck, pnpm build, pnpm e2e | static checks and build passed, first corrected browser run 67 passed and 3 skipped, customer suite 8 passed | hosted CI failures at 4f7eca1, deployment outstanding        | 7/10     |
| Bonus               | M/agent/language.ts, dictation.ts, M/groups/service.ts, M/catalogue/context.ts           | pnpm test and pnpm e2e                                      | language 3, provider fallback and safety 2, group 2 passed, speech fixture exercised                         | no physical microphone or hosted multi-device test           | 18/30    |

Base 79/100 plus an estimated 18 bonus points gives 97 after the 100-point cap. The bonus allocation is discretionary. Walkthrough performance is separately judged and unscored here.

## Mandatory checks

- GitHub reports public, MIT and creation at 2026-12-21 16:14:54 UTC. Unlock was user-confirmed before creation. Timing has no independent verification.
- POST /api/eval/token issues a fresh isolated user for veg, jain, eggetarian and nonveg. Evaluation tokens are valid for two hours. No cookie or signup required. Negative tests cover expiry and supplied identity. The SDK smoke check used a fresh local token.
- Streamable HTTP /mcp exposes search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order and cancel_order. See [all schemas](MCP_TOOLS.json). The SDK suite covers ownership, form rejection, extra approval, checkout and injected catalogue data.
- [Shield](SECURITY.md) checks diets, aliases, missing evidence, complete budgets and opening hours. The order suite tests price and address changes, expiry, current availability, concurrency, replay, extra approval above ₹2,000 and restart recovery. Lifecycle is PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. CANCELLED is terminal.
- [Measured evaluation](results/latest.md) exceeds the 25-case minimum. Target 95% missed. [Failure analysis](FAILURE_ANALYSIS.md) separates synthetic controls from the official score.
- G1 uses streamed events and the private `/genie?activity=1` trace with CRAVEOS_INTERNAL_TOOLS=1. G2 uses M/profiles/memory.ts with editable preferences and revalidation. G3 uses M/simulator/live.ts to resynchronize owned timelines. tests/e2e/genie.spec.ts exercises same-account cart edits via Connect and Genie.
- Bonus checks cover reviewed voice drafts with browser fixtures, Hindi and Hinglish normalization, member-scoped group writes and host checkout, and weather-aware suggestions with failure handling. Real spoken accents, weather freshness and permissions need manual device checks.
- [README](../README.md), [architecture](../ARCHITECTURE.md), [walkthrough](WALKTHROUGH.md) and [deployment procedure](DEPLOYMENT.md) are present. No public signup, MCP, SSE, hosted database, alerting, or public adversarial verification. Do not tag before these pass.

## Highest priority next steps

1. Configure scoped Space write access and persistent Neon storage, verify proxy forwarding, secure login callbacks and SSE reconnects.
2. Demonstrate a full remote SDK order followed by an independent user's failed access. Run the actual target model under an approved spending cap.
3. Probe real speech, small mobile displays, keyboard operation and slow connections. Record failures. Keep official inventory immutable and raise the five conflicts with organizers.
