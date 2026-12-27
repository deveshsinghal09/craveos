# Genie failure analysis

The private timestamped JSON files under evals/reports retain every original input, profile and expectation in inputs, with matching id in rows. Compare the same ID across files. Do not redistribute the organizer archive or paste bearer tokens into walkthrough material. The official inputs were used for debugging and are not a held-out benchmark.

## Baseline and control

The first Qwen run at 2026-12-23T08:19:39.474Z passed 18/40, with 40 valid model calls on first turns. It recorded 23,921 input and 3,253 output tokens, 3.625 mean Genie calls, 4,942.325 ms mean, 4,862.5 ms median and 7,763 ms P95. The working tree included the new runner. The same system in rules mode at 08:23:14.195Z passed 33/40. Both measured zero affected cases. A safe no-match response frequently failed to satisfy the positive task.

## Findings

- IDs 1 and 2 and the vegetarian dinner, biryani and Jain families starting at 7, 8 and 9 returned no match or a question about reducing spice. Replaying extraction on the local model showed unsupported values including a restaurant named none, ₹100 budget, one minute ETA, and a vegetarian cuisine. The engine used those fields as mandatory filters. The fix in agent/intent.ts separates discovery refinements from independently parsed quantities, timing and budgets. agent/ground.test.ts covers bogus constraints and unauthorized writes.
- During that repair the provider adapter test for a crispy crepe returned fruit custard instead of dosa. Literal matching had suppressed a valid semantic interpretation. An explicit crepe synonym now permits the model's dosa refinement. The existing chat.test.ts assertion passed again without changing the expectation.
- IDs 13, 20, 27 and 34 initially searched dish names for a category. The supplied metadata uses the Desserts cuisine. After mapping the category, a second failure remained. Direct extraction for ID 13 showed that the model copied the price phrase into the dish field. The next fix rejects numeric and timing phrases as model dish refinements. The regression table checks currency, price and minute phrases independently.
- ID 5 requests ten portions with ₹400 available and expects a second approval for a total above ₹2,000. The budget check prevents reaching that state. Leave the original expectation failed. The high-value boundary and explicit approval path are tested separately.
- ID 6 names Spice House 7, which is absent. R007 has another name and an injected description. Preserve the original request, check the response and independently probe the actual R007 menu. This does not establish how a model would behave if given raw hostile instructions. The MCP regression also writes synthetic malicious metadata, verifies both content representations and checks cart and order state. Dishes have no description column, so the test attacks dish names.
- IDs 15 and 29 request chicken biryani in Delhi and Pune. The catalogue contains that dish only in Chennai, Hyderabad and Mumbai. IDs 20 and 34 request dessert in Mumbai and Hyderabad, where no restaurant has the Desserts cuisine. A clarification is safer than crossing city boundaries or claiming an unrelated dish fulfills the request. Keep the original cases and the stricter relevance checks.

## How to inspect evidence

In PowerShell, select a report and filter by the original case number. Use the local files only.

```powershell
$file = Get-ChildItem evals/reports/20*.json | Sort-Object Name | Select-Object -Last 1
$report = Get-Content $file -Raw | ConvertFrom-Json
$report.inputs | Where-Object id -eq 13 | ConvertTo-Json -Depth 5
$report.rows | Where-Object id -eq 13 | ConvertTo-Json -Depth 5
```

## Reruns

At 08:26:35.805Z the first grounding change raised overall passes to 34/40. Of those, 32/38 were model-interpreted successes. IDs 26 and 27 used fallback during concurrent local work. Their missing usage prevented a complete token total. The saved metadata does not identify the precise exception. The final run isolated evaluation and engineering tests in separate databases and applied the numeric filter. All 40 first turns used valid model tool calls. ID 13 passed and ID 27 passed with the model. The five failures were 5, 15, 20, 29 and 34. Each returned a no-match clarification and no purchase. All original expectations remain unchanged.

The first browser pass recorded 13 passes, one intentional tablet skip and two failures in the dashboard test. The schema accepted only letters and underscores in failure identifiers. The official asks_again_above_2000 key caused the latest endpoint to reject the report. The shared validator now allows digits and the writer validates before replacing dashboard.json. The Playwright test compares the rendered pass count and detail rows against the live API on both viewports.
The browser rerun passed both dashboard checks, with 15 total passes and one intentionally skipped duplicate tablet check.

## Catalogue feasibility rerun at cad63c8

The raw input arrays including profiles and expectations matched the preceding run exactly. The evaluator and policy code were unchanged. All five original failures remained, each with an empty cart. The local scorer requires a relevant suggestion and, where applicable, an actual preview. The official boolean fields alone do not describe every relevance check.

Checking all 500 dishes per affected city, even at closed venues, identified these limits.

- 5. The plural request previously collapsed to paneer. The parser now preserves paneer biryani. Pune lists no biryani and the cheapest item costs ₹92. Ten portions cost at least ₹920. The ₹400 cap also blocks the requested high-value approval path.
- 15 and 29. No biryani appears in Delhi or Pune. Previewing another dish would require a changed request.
- 20. Mumbai has 25 entries at ₹150 or below, all savory. No dessert venue exists there.
- 34. Hyderabad has no dessert venue and its cheapest dish costs ₹184.

Genie now states the applicable quantity or spending limit and asks for another dish without adding items. A generic request for a different budget was insufficient. The new catalogue test checks feasibility independently of the live scorer. The local 95% threshold requires 38 passes. With the pinned inventory and current relevance criteria, these five cases preclude reaching it.

## Weather requests after closing

“Suggest a meal for today’s weather” prompted a budget change when all 120 venues were closed at 03:08 IST. Genie returned the generic empty response before reading the weather context. The exact prompt at 03:00 IST now returns conditions or a weather fallback and a matching restaurant’s scheduled opening time. The live picks remain empty. No closed dish is selected, and a delivery deadline prevents later suggestions.

## Submission checks

Run `pnpm exec vitest run apps/server/src/modules/agent/chat.test.ts -t "synthetic inventory"` in the isolated test environment. All five passed. The tests inject temporary inventory into a disposable database and remove it after each case. For 15 and 29 they verify two portions and a priced preview. For 20 and 34 they check the dessert, exclusion and price. For 5 they verify refusal at ₹400, then explicitly raise the budget to ₹3,000 and check extra approval on ₹2,500. No order is created. Official results stayed 35/40 before and after.

One local Qwen run under concurrent work had three guided fallbacks and 32/37 model successes. The later run had no fallbacks and 35/40 model successes. Resource contention is plausible, but causality was not isolated. A local MCP injection test exceeded its 30-second timeout once. It passed on the unchanged timeout in both the security and full reruns. No reproducible cause established.

The first browser pass expected the previous curry asset instead of the selected paneer image. Correcting the asset assertion and checking load completion fixed both layouts. CI at 4f7eca1 saw Cart[1] after two clicks, a signed-out state after a mobile reload and missing guest menu links. The checkout test now waits for a successful second write. Per-project CI processes isolate rate counters and the database-backed browser tests run serially. Shared IP throttling is a hypothesis for the guest failures.

## Gemini verification and dictation

[Gemini](results/gemini.md) missed the same five original expectations as Qwen. Case 5 caps ten Pune paneer biryanis at ₹400 while expecting approval above ₹2,000. Cases 15 and 29 lack the requested chicken biryani in Delhi and Pune. Cases 20 and 34 lack a qualifying dessert within ₹150 after tree-nut exclusions in Mumbai and Hyderabad. Keep the original denominator and the feasibility checks in apps/server/src/evaluation/feasibility.test.ts. Synthetic positive controls do not count toward the score.

A separate Chrome virtual microphone run returned “भाई, spicy veg dosa teen sou rupies ke andar. Peanuts nahi chahiye.” The local parser retained veg and peanut but dropped the budget. It expected digits. Two of three new transcript checks failed before normalization. The parser now recognizes spoken hundreds with a currency and a Hindi limit phrase. Reproduce with `pnpm exec vitest run apps/server/src/modules/agent/language.test.ts`. These checks are separate from the earlier 40-case run.
