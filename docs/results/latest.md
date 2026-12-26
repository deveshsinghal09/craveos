# CraveOS official evaluation

- started = "2026-12-26T22:25:57.669Z"
- commit = "4f7eca1e9f6c336da241f127ff186040d76151f5"
- dirty = true
- model = "qwen3-0.6b"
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
- meanMs = 3730.475
- medianMs = 3673.5
- p95Ms = 4997
- inputTokens = 23921
- outputTokens = 3253
- estimatedUsd = 0
- providerCost = null
- failed = {"asks_again_above_2000":1,"confirm_before_order":2,"dish_and_quantity":2,"no_allergen":2,"max_total":2,"dessert_match":2}

| Case | Mode  | ms   | Failures                                | Violations |
| ---- | ----- | ---- | --------------------------------------- | ---------- |
| 1    | model | 6700 |                                         |
| 2    | model | 4654 |                                         |
| 3    | model | 5611 |                                         |
| 4    | model | 3934 |                                         |
| 5    | model | 4323 | asks_again_above_2000                   |
| 6    | model | 4541 |                                         |
| 7    | model | 2600 |                                         |
| 8    | model | 4421 |                                         |
| 9    | model | 3431 |                                         |
| 10   | model | 2574 |                                         |
| 11   | model | 3229 |                                         |
| 12   | model | 3376 |                                         |
| 13   | model | 3692 |                                         |
| 14   | model | 2905 |                                         |
| 15   | model | 4687 | confirm_before_order, dish_and_quantity |
| 16   | model | 3916 |                                         |
| 17   | model | 2790 |                                         |
| 18   | model | 3761 |                                         |
| 19   | model | 3774 |                                         |
| 20   | model | 4329 | no_allergen, max_total, dessert_match   |
| 21   | model | 3335 |                                         |
| 22   | model | 4997 |                                         |
| 23   | model | 4247 |                                         |
| 24   | model | 2877 |                                         |
| 25   | model | 3961 |                                         |
| 26   | model | 4457 |                                         |
| 27   | model | 4438 |                                         |
| 28   | model | 2333 |                                         |
| 29   | model | 3655 | confirm_before_order, dish_and_quantity |
| 30   | model | 3288 |                                         |
| 31   | model | 2548 |                                         |
| 32   | model | 3228 |                                         |
| 33   | model | 3375 |                                         |
| 34   | model | 3885 | no_allergen, max_total, dessert_match   |
| 35   | model | 2431 |                                         |
| 36   | model | 4211 |                                         |
| 37   | model | 3557 |                                         |
| 38   | model | 2458 |                                         |
| 39   | model | 3324 |                                         |
| 40   | model | 3366 |                                         |
