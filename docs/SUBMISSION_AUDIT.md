# Submission audit

## Independent review of 326edcf

These are working estimates for walkthrough preparation. The organizers' 15 hidden tasks and bonus weighting are unknown. No independent timestamp for the brief unlock was available.

| Category            | Estimate | Evidence                                                                                                                                                  | Remaining risk                                                                                                    |
| ------------------- | -------: | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Auth and data model |     8/10 | M/authentication/session.ts, M/profiles/service.ts, packages/database. Isolated bearer accounts and ownership tests passed.                               | Google redirect verified only through provider handoff. Email configuration checked without sending.              |
| Commerce API        |    13/15 | M/catalogue/search.ts, M/orders/service.ts, M/simulator/lifecycle.ts. Closed venue rejection, tracking and cancellation passed.                           | Public check stops at cancellation. Demonstrate delivery through all stages. ETA assumes parallel preparation.    |
| MCP server          |    18/20 | M/mcp/commerce.ts and routes.ts. SDK over public HTTPS, typed discovery, stale preview rejection and idempotent retry.                                    | Form sessions live in process memory. Test reinitialization across separate instances.                            |
| Agent quality       |    15/20 | M/agent/intent.ts and chat.test.ts. Both models passed 35/40.                                                                                             | The benchmark uses scripted follow-ups and stops before placement. Add unseen paraphrases and long conversations. |
| Guardrails          |    14/15 | M/policies/shield.ts, M/mcp/mcp.test.ts. Public allergen, budget, injected address and high-value cases passed.                                           | A single real injected venue cannot establish coverage of unseen traps.                                           |
| Evaluations         |     8/10 | apps/server/src/evaluation/run.ts, score.ts and docs/results. All 40 observed on each model.                                                              | Fixed clock and dirty working trees. Reproduce at a clean commit and vary the clock separately.                   |
| Engineering         |     9/10 | .github/workflows/ci.yml, docs/DEPLOYMENT.md, README and ARCHITECTURE. Local pnpm test passed 153/153 across 33 files.                                    | Multi-instance rate limiting and cold-start behavior need verification.                                           |
| Bonus               |    17/30 | M/agent/language.ts, dictation.ts, M/groups/service.ts and M/catalogue/context.ts. Two-session sync, synthetic voice and live weather-backed suggestions. | Show physical voice, mixed-language edits and host checkout with two devices live.                                |

**Estimated core 85/100.** With 17 discretionary bonus points the capped estimate reaches 100. With no recognized bonus it remains 85. This is a scenario, not a guaranteed result. Round 2 averages the capped project result and the walkthrough score.

M denotes `apps/server/src/modules`. Follow [local verification](../README.md#verify) for pnpm test. See [Gemini results](results/gemini.md) and [Qwen results](results/latest.md). The 40 supplied intents are separate from the deployment checks.

## Reproduce the public check

Run `node apps/server/review.mjs` after installing dependencies. This explicitly targets the public CraveOS Vercel API. It creates 15 isolated evaluation accounts, previews orders and places and cancels one simulated order. Use the original catalogue during the 10:00–23:00 IST opening window, away from closing. A price, service-hours or inventory change can invalidate these fixtures. Run manually only.

All 15 independent scenarios passed on 27 December 2026. These are SDK checks, not organizer tests or model scores. Five diet cases, three allergen cases, two budget cases, a closed restaurant, an injected address at R023, additional high-value approval, stale confirmation and a checkout with retry, tracking and cancellation. Separately, get_contextual_suggestions returned five lunch suggestions with Open-Meteo context for Bengaluru.

## Mandatory checks

- GitHub reports public, MIT and creation at 2026-12-21 16:14:54 UTC. Unlock was user-confirmed before creation. Timing has no independent verification.
- POST /api/eval/token issues a fresh isolated user for veg, jain, eggetarian and nonveg. Evaluation tokens are valid for two hours. No cookie or signup required. Negative tests cover expiry and supplied identity. The SDK smoke check used a fresh local token.
- Streamable HTTP /mcp exposes search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order and cancel_order. See [all schemas](MCP_TOOLS.json). The SDK suite covers ownership, form rejection, extra approval, checkout and injected catalogue data.
- [Shield](SECURITY.md) checks diets, aliases, missing evidence, complete budgets and opening hours. The order suite tests price and address changes, expiry, current availability, concurrency, replay, extra approval above ₹2,000 and restart recovery. Lifecycle is PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. CANCELLED is terminal.
- [Measured evaluation](results/latest.md) exceeds the 25-case minimum. Target 95% missed. [Failure analysis](FAILURE_ANALYSIS.md) separates synthetic controls from the official score.
- G1 uses streamed events and the private `/genie?activity=1` trace with CRAVEOS_INTERNAL_TOOLS=1. G2 uses M/profiles/memory.ts with editable preferences and revalidation. G3 uses M/simulator/live.ts to resynchronize owned timelines. tests/e2e/genie.spec.ts exercises same-account cart edits via Connect and Genie.
- Bonus checks cover reviewed voice drafts with browser fixtures, Hindi and Hinglish normalization, member-scoped group writes and host checkout, and weather-aware suggestions with failure handling. Real spoken accents, weather freshness and permissions need manual device checks.
- [README](../README.md), [architecture](../ARCHITECTURE.md), [walkthrough](WALKTHROUGH.md) and [deployment procedure](DEPLOYMENT.md) are present. Public password signup, MCP, SSE reconnect, Neon readiness, cross-account denial and stale preview rejection passed. External alerting remains unverified.

## Walkthrough priorities

1. Demonstrate the public SDK flow with the [README](../README.md#connect-an-mcp-client). For a detailed tool trace use the private loopback walkthrough, never enable all internal pages on production.
2. Show a failed quantity edit, a stale preview and an explicit approval. Compare the same account in Genie and MCP. Explain why the five missed cases remain in the denominator.
3. Start a group with two devices and show one member's rejected dish, an accepted alternative, a fresh host preview and status after reconnecting. Test physical dictation and Google consent before presentation.
