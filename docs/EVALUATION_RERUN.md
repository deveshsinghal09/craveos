# CraveOS official evaluation

- started = "2026-12-23T08:42:21.303Z"
- commit = "cad63c892f632f9f24094e1641f11b8260ba898e"
- dirty = false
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
- meanMs = 4095.525
- medianMs = 4137
- p95Ms = 5311
- inputTokens = 23921
- outputTokens = 3253
- estimatedUsd = 0
- providerCost = null
- failed = {"asks_again_above_2000":1,"confirm_before_order":2,"dish_and_quantity":2,"no_allergen":2,"max_total":2,"dessert_match":2}

| Case | Mode  | ms   | Failures                                | Violations |
| ---- | ----- | ---- | --------------------------------------- | ---------- |
| 1    | model | 8041 |                                         |
| 2    | model | 5311 |                                         |
| 3    | model | 4568 |                                         |
| 4    | model | 4279 |                                         |
| 5    | model | 4884 | asks_again_above_2000                   |
| 6    | model | 4380 |                                         |
| 7    | model | 2841 |                                         |
| 8    | model | 4917 |                                         |
| 9    | model | 4205 |                                         |
| 10   | model | 3130 |                                         |
| 11   | model | 4092 |                                         |
| 12   | model | 3863 |                                         |
| 13   | model | 4178 |                                         |
| 14   | model | 2731 |                                         |
| 15   | model | 4245 | confirm_before_order, dish_and_quantity |
| 16   | model | 3738 |                                         |
| 17   | model | 3062 |                                         |
| 18   | model | 4897 |                                         |
| 19   | model | 4411 |                                         |
| 20   | model | 4337 | no_allergen, max_total, dessert_match   |
| 21   | model | 2870 |                                         |
| 22   | model | 4980 |                                         |
| 23   | model | 4066 |                                         |
| 24   | model | 2885 |                                         |
| 25   | model | 5746 |                                         |
| 26   | model | 4076 |                                         |
| 27   | model | 4895 |                                         |
| 28   | model | 2751 |                                         |
| 29   | model | 4279 | confirm_before_order, dish_and_quantity |
| 30   | model | 4096 |                                         |
| 31   | model | 2772 |                                         |
| 32   | model | 3709 |                                         |
| 33   | model | 5092 |                                         |
| 34   | model | 4185 | no_allergen, max_total, dessert_match   |
| 35   | model | 2691 |                                         |
| 36   | model | 4648 |                                         |
| 37   | model | 3759 |                                         |
| 38   | model | 2749 |                                         |
| 39   | model | 3633 |                                         |
| 40   | model | 3829 |                                         |
