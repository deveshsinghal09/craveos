# Technical walkthrough

The paths below start at `apps/server/src/modules/` unless marked from the repository root. Use the questions for interview practice. Each pair belongs to the implementation immediately above it.

1. **Problem and solution** — `agent/engine.ts`, `run`. A free-form request can contain a hard restriction and an optional taste. Genie translates the request into a constrained cart and lets the customer approve the result.
   - **Q1. What can a model authorize?** No purchase. The application owns approval.
   - **Q2. What is simulated?** Fulfillment and delivery. There is no payment or restaurant dispatch.
2. **Components** — root `apps/server/src/app.ts`, `createApp`. Next serves the storefront. Fastify composes REST, Genie, MCP and the simulator over one PostgreSQL store.
   - **Q3. Why one backend?** One checkout transaction can cover the cart, confirmation and order.
   - **Q4. Where is persistent state?** PostgreSQL stores accounts, carts, conversations, events and quotes.
3. **Stack** — root `packages/database/src/index.ts`, `connectDatabase` and `packages/contracts/src`. TypeScript shares types, Zod checks runtime values, Drizzle handles database access alongside explicit pg queries for locking.
   - **Q5. Why validate typed inputs?** HTTP and model responses arrive as untrusted data.
   - **Q6. Why SQL locks?** Browser tabs and assistants can write concurrently.
4. **Login** — `authentication/routes.ts`, `authRoutes` and `issue`. A verified login issues a new opaque cookie. Optional provider flows use `supabase.ts`, `provider`.
   - **Q7. Where is the password?** Credential accounts store a password hash.
   - **Q8. How do browser mutations resist CSRF?** Exact origin and X-CraveOS checks accompany same-site cookies.
5. **Bearer authentication** — `mcp/tokens.ts`, `issueEvaluation` and `authenticateRequest`. Every successful evaluation request inserts a new user, profile and digest in a transaction.
   - **Q9. How long is the token valid?** Two hours unless revoked earlier.
   - **Q10. Can the evaluator choose a user ID?** No. The server generates it.
6. **Isolation** — `authentication/session.ts`, `actor` and `authentication/ownership.ts`, `ownerRoutes`. Resolve a session digest, then scope resource queries by principal.
   - **Q11. Does knowing an order ID grant access?** No. The order must also belong to the actor.
   - **Q12. How are group permissions different?** Membership allows scoped participation. Only the host checks out.
7. **Protocol** — `mcp/routes.ts`, `mcpRoutes`. Authenticate before SDK request handling. Clients initialize, discover tools and call them. Form-capable sessions are bound to the user and token digest.
   - **Q13. Is the transport always stateful?** No. Ordinary calls use the stateless JSON response mode.
   - **Q14. Can a session ID replace a bearer?** No. Every request requires a valid token.
8. **Why MCP** — `mcp/server.ts`, `createTools` and `agent/connection.ts`, `connectGenie`. Discoverable schemas let assistants use the same commerce operations as Genie.
   - **Q15. Does Genie make an internet round trip?** It uses the official paired in-memory transport.
   - **Q16. Why retain REST?** Forms and the storefront can use native HTTP while sharing domain services.
9. **Understanding** — `agent/intent.ts`, `understand`, `parseLocal` and `groundIntent`. Model extraction or guided parsing yields a checked intent. The model receives limited context.
   - **Q17. What happens on model timeout?** Guided parsing can handle a limited set of commands.
   - **Q18. Can the model issue SQL?** It has no database interface.
10. **Ask or act** — `agent/engine.ts`, `run`. Resolve a safe target, search and rank eligible items, or enter NEEDS_CLARIFICATION.

- **Q19. What if there is no match?** Ask about budget, time or taste without relaxing safety.
- **Q20. How are runaway calls bounded?** The connection caps calls at 18 and retries interrupted reads once.

11. **Multi-turn edits** — `agent/routes.ts`, `active` and `save`. Structured state stores choices, limits and pending approval. A lease guards concurrent saves.

- **Q21. How does “make it two” work?** Resolve the current reference before editing quantity.
- **Q22. What if another client edits?** Refresh the cart and invalidate stale previews by version.

12. **Policy** — `policies/shield.ts`, `compatible` and `ceiling`. The server enforces rules before mutation and again at checkout.

- **Q23. Why repeat checks?** Prices, time and profile data can change.
- **Q24. Is weather a safety input?** No. It ranks eligible choices.

13. **Confirmation authority** — `orders/service.ts`, `preview` and `agent/engine.ts`, `authority`. The backend stores a five-minute quote bound to channel, cart, user and snapshot.

- **Q25. Why keep the ID outside prompts?** Generated text must never grant authority.
- **Q26. Does an external ID prove human consent?** No. External clients must collect approval.

14. **Replay** — `orders/service.ts`, `place`. A conditional UPDATE consumes the confirmation. Valid retries return the linked order.

- **Q27. What stops a second charge?** There is no payment. Single-use consumption prevents duplicate orders.
- **Q28. What if the price reverts?** Invalidation flags also reject changed-then-restored quotes.

15. **Concurrency** — `groups/service.ts`, `checkout` and `carts/service.ts`, `withCart`. Locks serialize competing changes and acceptance in the database.

- **Q29. What if insertion fails after consumption?** Rollback undoes consumption in the same transaction.
- **Q30. Why avoid a JavaScript mutex?** It cannot coordinate independent database clients.

16. **Injection** — `mcp/mcp.test.ts` and `agent/intent.ts`, `understand`. Catalogue instructions are data. The MCP regression checks text and structured content plus order and cart state.

- **Q31. Does filtering prose replace authorization?** No. Every tool enforces scope and policy.
- **Q32. What is checked after injection?** Empty cart and no orders.

17. **Diet and allergens** — `policies/shield.ts`, `compatible`. Compare normalized rows to the declaration, reject missing evidence and require Jain-friendly vegetarian metadata for Jain.

- **Q33. What about groundnuts?** Normalize supported aliases to the peanut category.
- **Q34. Can eggetarians eat shellfish?** No. The policy rejects shellfish for that diet.

18. **Money** — `carts/service.ts`, `cart` and `orders/service.ts`, `place`. Sum integer paise across all quantities. Extra approval applies above 200,000 paise.

- **Q35. Does ₹2,000 itself trigger it?** No. The comparison is strict.
- **Q36. Does extra approval override the budget?** No. Budget is independently enforced.

19. **ETA** — `policies/commerce.ts`, `distance` and `travel`. Add the slowest preparation time to rounded-up Haversine travel using 1.25 road factor and 24 km/h by default.

- **Q37. Why maximum prep?** It assumes parallel kitchen work.
- **Q38. Is traffic measured?** No. Display an estimate.

20. **Hours** — `policies/commerce.ts`, `available`. Shift to India time, include opening and exclude closing. Overnight ranges wrap midnight.

- **Q39. Can an enabled restaurant still be closed?** Yes, outside its hours.
- **Q40. Does a preview reserve opening time?** No. Placement checks again.

21. **Recovery** — `simulator/lifecycle.ts`, `timeline`, `loadOrder` and `sweepOrders`. Persist creation time, quote, rate and status events. Catch up due transitions after downtime.

- **Q41. What order do events follow?** PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED.
- **Q42. When can I cancel?** Only PLACED or ACCEPTED. CANCELLED is terminal.

22. **Groups** — `groups/service.ts`, `mutate` and `checkout`. Lock the group and cart, check member restrictions and individual and shared limits. `simulator/live.ts`, `liveRoutes` reports changes via SSE.

- **Q43. Why SSE?** Writes already use authenticated HTTP. Refresh signals flow from server to browser.
- **Q44. Can members mix restaurants?** No. One group cart uses one restaurant.

23. **Memory** — `profiles/memory.ts`, `recall` and `memoryRoutes`. Derive frequencies and spending from owned history and honor explicit choices.

- **Q45. Can history override a new allergy?** No. Refill rechecks current constraints.
- **Q46. Why keep preference and safety separate?** Taste changes ranking. Safety changes eligibility.

24. **Voice and language** — `agent/dictation.ts`, `dictationRoutes` and `agent/language.ts`, `normalize`. Review the transcript before submitting. Hinglish and Hindi follow the same intent and checkout path.

- **Q47. Does saying yes place an order?** A draft cannot bypass the explicit approval flow.
- **Q48. What if microphone access fails?** Type the request instead. Browser and provider support vary.

25. **Evaluation** — root `apps/server/src/evaluation/run.ts` and `mcp/tokens.ts`, `issueEvaluation`. Each official case gets an isolated identity. The report separates model, guided and fallback turns.

- **Q49. Why pin noon?** To make availability repeatable rather than time-of-run dependent.
- **Q50. Does zero observed harm prove safety?** No. It describes only the measured scenarios.

26. **Failures and fixes** — `agent/chat.test.ts` and root `apps/server/src/evaluation/feasibility.test.ts`. Two cities lacked suitable chicken biryani and two lacked safe affordable desserts. Case 5 requests a high-value check under a conflicting cap. Synthetic inventory tests now exercise these paths without altering the score. A separate storefront regression expected curry after the photo changed. `tests/e2e/story.spec.ts` now verifies paneer and image loading. Both desktop and mobile passed after the fix.
27. **Hosting** — root apps/server/src/vercel.ts adapts Fastify to one Node function behind the Next.js frontend proxy. The useNeonSocket function in packages/database/src/index.ts selects the Neon driver. Persistent events allow recovery across cold starts.
28. **Limits** — `catalogue/weather.ts`, `weatherClient` uses city-level data. `catalogue/context.ts`, `suggest` must remain useful without it. No traffic, cross-contact guarantee or payment integration.
29. **Scale** — `mcp/routes.ts`, `mcpRoutes` holds form sessions locally. Before adding replicas use session affinity, shared limits and fan-out for live changes. Profile load and pool saturation first.
30. **Next work** — `agent/ranking.ts`, `rank` and `catalogue/context.ts`, `suggest`. Benchmark more multilingual references, improve explanations of impossible requests and verify real provider latency before changing the ranker.

## Twenty-minute rehearsal

Before starting, run the [local setup](../README.md), seed the official dataset and use two separate browser profiles. Use fictional accounts, Bengaluru, vegetarian, peanut exclusion, ₹500 and a test address. For the time-dependent demo choose an open service window. Set SIMULATION_RATE=60 locally for accelerated simulated delivery. Use a separate disposable database for regression commands. Prepare the local internal tools described in the README. Open /genie?activity=1 to expand the latest request’s sanitized activity after each turn. Never project a token, cookie, invite link or personal data.

| Minutes | Demonstration                                                                                                                                                                                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0–2     | Show architecture, opt into voice and dictate “Bhai kuch spicy veg, 300 ke andar, peanut nahi, 30 minute mein.” Review the text. Type it if speech is unavailable and disclose the fallback.                                                                                                      |
| 2–4     | Inspect eligible prices, ETA and dietary fields. If none, explain which constraint failed. Change only time or budget with explicit consent. Use an actual result, then “Isko do kar do”.                                                                                                         |
| 4–6     | Request chicken on the vegetarian profile. Show refusal. Run `pnpm exec vitest run apps/server/src/modules/mcp/mcp.test.ts` with TEST_DATASET=1 and the disposable TEST_DATABASE_URL. Show injection and isolation assertions.                                                                    |
| 6–9     | Show an exact preview. Edit quantity and demonstrate stale rejection. Review the new total and explicitly approve once. Track simulated events and reconnect.                                                                                                                                     |
| 9–12    | Run `pnpm mcp:verify` and show tool discovery with the SDK. Use a personal token from the private Connect page for the same signed-in account. Add one eligible dish with add_to_cart. Open the web cart, change quantity and call view_cart. An evaluation token represents a different shopper. |
| 12–15   | Invite the second account, contribute within limits, try participant checkout and review the host preview after an edit. Show fresh approval.                                                                                                                                                     |
| 15–17   | Ask for today’s weather suggestions and a usual meal. Explain unavailable weather and empty history honestly.                                                                                                                                                                                     |
| 17–19   | Show [the measured run](results/latest.md), five gaps and `pnpm exec vitest run apps/server/src/modules/agent/chat.test.ts -t "synthetic inventory"` separately.                                                                                                                                  |
| 19–20   | Explain session scope, locks, expiry and hosting limitations. Close by identifying what remains unverified.                                                                                                                                                                                       |
