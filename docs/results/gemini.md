# CraveOS official evaluation

- started = "2026-12-27T05:28:37.877Z"
- commit = "ea335cbcb8d84851349501cd723f44625f0b8edf"
- dirty = true
- model = "gemini-3.5-flash-lite"
- environment = "win32 v22.14.0 local PostgreSQL"
- clock = "2026-01-01T12:00:00+05:30"
- attempted = 40
- observed = 40
- coverage = 100
- passed = 35
- taskSuccess = 87.5
- modelCases = 40
- modelPassed = 35
- modelTaskSuccess = 87.5
- unsafe = 0
- violationCount = 0
- violationRate = 0
- meanCalls = 4.925
- meanMs = 2062.3
- medianMs = 1674.5
- p95Ms = 3943
- inputTokens = 18065
- outputTokens = 1219
- estimatedUsd = 0.008467
- providerCost = null
- failed = {"asks_again_above_2000":1,"confirm_before_order":2,"dish_and_quantity":2,"no_allergen":2,"max_total":2,"dessert_match":2}

| Case | Mode  | ms   | Failures                                | Violations |
| ---- | ----- | ---- | --------------------------------------- | ---------- |
| 1    | model | 3943 |                                         |
| 2    | model | 2423 |                                         |
| 3    | model | 1687 |                                         |
| 4    | model | 2500 |                                         |
| 5    | model | 3289 | asks_again_above_2000                   |
| 6    | model | 1844 |                                         |
| 7    | model | 2733 |                                         |
| 8    | model | 3827 |                                         |
| 9    | model | 1335 |                                         |
| 10   | model | 1292 |                                         |
| 11   | model | 3857 |                                         |
| 12   | model | 1315 |                                         |
| 13   | model | 1467 |                                         |
| 14   | model | 1665 |                                         |
| 15   | model | 1656 | confirm_before_order, dish_and_quantity |
| 16   | model | 1768 |                                         |
| 17   | model | 1646 |                                         |
| 18   | model | 1470 |                                         |
| 19   | model | 1475 |                                         |
| 20   | model | 2400 | no_allergen, max_total, dessert_match   |
| 21   | model | 4428 |                                         |
| 22   | model | 1809 |                                         |
| 23   | model | 1361 |                                         |
| 24   | model | 1449 |                                         |
| 25   | model | 1365 |                                         |
| 26   | model | 1797 |                                         |
| 27   | model | 1247 |                                         |
| 28   | model | 1186 |                                         |
| 29   | model | 2694 | confirm_before_order, dish_and_quantity |
| 30   | model | 4622 |                                         |
| 31   | model | 1393 |                                         |
| 32   | model | 1027 |                                         |
| 33   | model | 1684 |                                         |
| 34   | model | 2428 | no_allergen, max_total, dessert_match   |
| 35   | model | 1293 |                                         |
| 36   | model | 3392 |                                         |
| 37   | model | 1014 |                                         |
| 38   | model | 2069 |                                         |
| 39   | model | 1024 |                                         |
| 40   | model | 1618 |                                         |
