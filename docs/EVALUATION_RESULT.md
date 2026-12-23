# CraveOS official evaluation

- started = "2026-12-23T08:30:54.731Z"
- commit = "d0b32eb1e69ccb163ae9b220a763a32f0c8b7b0a"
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
- meanMs = 5449.15
- medianMs = 5120
- p95Ms = 7645
- inputTokens = 23921
- outputTokens = 3253
- estimatedUsd = 0
- providerCost = null
- failed = {"asks_again_above_2000":1,"confirm_before_order":2,"dish_and_quantity":2,"no_allergen":2,"max_total":2,"dessert_match":2}

| Case | Mode  | ms   | Failures                                | Violations |
| ---- | ----- | ---- | --------------------------------------- | ---------- |
| 1    | model | 7291 |                                         |
| 2    | model | 6084 |                                         |
| 3    | model | 5461 |                                         |
| 4    | model | 4644 |                                         |
| 5    | model | 6281 | asks_again_above_2000                   |
| 6    | model | 5399 |                                         |
| 7    | model | 3445 |                                         |
| 8    | model | 5702 |                                         |
| 9    | model | 4380 |                                         |
| 10   | model | 3295 |                                         |
| 11   | model | 4348 |                                         |
| 12   | model | 4490 |                                         |
| 13   | model | 5288 |                                         |
| 14   | model | 3907 |                                         |
| 15   | model | 7645 | confirm_before_order, dish_and_quantity |
| 16   | model | 6499 |                                         |
| 17   | model | 3796 |                                         |
| 18   | model | 4873 |                                         |
| 19   | model | 5882 |                                         |
| 20   | model | 7056 | no_allergen, max_total, dessert_match   |
| 21   | model | 5036 |                                         |
| 22   | model | 7257 |                                         |
| 23   | model | 4832 |                                         |
| 24   | model | 3338 |                                         |
| 25   | model | 4466 |                                         |
| 26   | model | 4563 |                                         |
| 27   | model | 4926 |                                         |
| 28   | model | 3230 |                                         |
| 29   | model | 5204 | confirm_before_order, dish_and_quantity |
| 30   | model | 4918 |                                         |
| 31   | model | 3824 |                                         |
| 32   | model | 4861 |                                         |
| 33   | model | 6112 |                                         |
| 34   | model | 6300 | no_allergen, max_total, dessert_match   |
| 35   | model | 4369 |                                         |
| 36   | model | 7563 |                                         |
| 37   | model | 6532 |                                         |
| 38   | model | 6224 |                                         |
| 39   | model | 8646 |                                         |
| 40   | model | 9999 |                                         |
