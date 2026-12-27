# Measuring Genie

Use the root workspace, Node 22.14+ and the pinned pnpm version. Follow the README to start PostgreSQL and create the disposable craveos_test database. Export TEST_DATABASE_URL for that database and TEST_DATASET=1 in the shell running these commands. Vitest can skip integration tests without these variables. The official runner rejects remote hosts, URL parameters and database names without the _test suffix. It migrates and reseeds the catalogue. Never point it at shared data. Run database suites sequentially.

## Local inference

The measured setup uses llama.cpp b13638 on Windows CPU and Qwen3-0.6B Q8_0. Download the [model](https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/23749fefcc72300e3a2ad315e1317431b06b590a/Qwen3-0.6B-Q8_0.gguf) as qwen.gguf. Verify SHA256 9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031. Get [llama-server](https://github.com/ggml-org/llama.cpp/releases/tag/b13638) for your platform. Run in a separate terminal.

```sh
llama-server -m qwen.gguf --host 127.0.0.1 --port 18089 -a qwen3-0.6b --jinja --reasoning off --temp 0 --seed 42 -np 1 -c 4096 -t 6 --log-disable --no-slots
```

Use the specified alias only with this model. The runner uses the local OpenAI-compatible endpoint. Runtime, CPU load and inference backend can change latency and outputs. No Gemini quality conclusions follow from this experiment.

## Suites

```sh
pnpm install --frozen-lockfile
pnpm db:download
pnpm lint
pnpm typecheck
pnpm test
pnpm test:policy
pnpm test:commerce
pnpm test:mcp
pnpm test:security
pnpm test:groups
pnpm eval:adversarial
pnpm run eval --rules
pnpm run eval
pnpm build
pnpm test:frontend
```

Use Chrome with CHROME_CHANNEL=chrome or install Chromium via pnpm exec playwright install chromium. Free ports 3000 and 4000 for Playwright. The other suites use dynamic loopback ports. Vitest subsets overlap. Count distinct tests once. The adversarial command writes Vitest JSON under evals/reports and includes security, commerce, authentication, agent, group and MCP regressions. Fixture provider responses exercise adapter behavior only. The rules comparison skips model inference. Only the default official run uses live inference.

## Measurement design

- apps/server/src/evaluation/run.ts loads all 40 original records, validates the pinned archive and starts the Fastify application against PostgreSQL. Each record gets its own POST /api/eval/token, HTTP MCP client and isolated test session. The runner creates the session by matching the issued token digest in the test database. There is no public token-to-cookie exchange. Fastify injection exercises chat and address routes with a synthetic origin and distinct loopback client IPs. The runner deletes its evaluation users after each case.
- Delivery uses each profile city's actual MCP centroid and a synthetic saved address. The commerce clock stays at noon IST on 1 January 2026. Model timeout and duration measurement use real elapsed time. These are local service measurements without WAN or browser latency.
- The original input is the first turn. Genie invokes its production SDK tools through the in-memory transport. A separate SDK Streamable HTTP client reads profile, cart and order history. Where confirmation is expected the runner follows a recommendation with Add it and Show me the final cart as needed. It checks preview total, selected item and zero placed orders. It never sends final consent. Successful placement, replay, expiry, competing requests and cancellation have separate integration tests.
- score.ts independently checks recommendation and cart identifiers, diet, allergen declarations, prices, totals, city, availability and unauthorized orders. It checks case 1 spice and ETA, and adds dish or quantity relevance where appropriate. Missing required evidence fails the task even when safe. Refusal and clarification checks use text patterns and conversation state. An absent suggestion cannot demonstrate a requested positive recommendation. The oracle cannot prove semantic correctness or absence of every possible attack.
- Task success divides observed passes by all attempts. Coverage divides observed cases by 40. Model success restricts the denominator to valid model tool calls on the first turn. The agent combines model extraction with deterministic parsing, so model participation does not imply that every emitted field influenced the answer. Affected-case rate counts observed cases with any detected violation. Violation count sums distinct categories per case. Failures can overlap.
- Latency spans the chat turns per case, including streaming and required preview follow-ups. It excludes identity setup and independent verification on completed cases. Infrastructure failures record elapsed time to failure. Median averages the two central samples, P95 uses nearest rank. Mean calls counts actual Genie tool_started events, excluding probe requests and model extraction. Token counts come from AI SDK usage across turns. Missing usage stays unknown. Estimated API USD equals (input tokens × input rate + output tokens × output rate) / 1,000,000. Local inference uses zero API rates. Compute, electricity and equipment costs are excluded. No provider invoice was reported.
- Each run writes timestamped JSON with inputs, replies, checks and traces plus a Markdown report in ignored evals/reports. Keep these private. dashboard.json is replaced atomically. GET /api/evaluations/latest validates and projects metrics and case labels for /evaluations on the [internal walkthrough server](../README.md#internal-walkthrough-tools). Run the API from the same checkout or provision the reviewed dashboard artifact on its filesystem. The most recent run wins, including a rules comparison. A missing artifact yields pending. A nonzero runner exit flags incomplete observations, detected violations or no valid model calls in model mode. The aspirational 95% goal is reported separately.

See [failure analysis](FAILURE_ANALYSIS.md) for the comparison and unresolved cases.

## Recorded local result

The [sanitized case report](EVALUATION_RESULT.md) covers all 40 official inputs at 2026-12-23T08:30:54.731Z. The run used d0b32eb with pending documentation and test changes. The model and overall results were both 35/40 (87.5%), below the 95% goal. There were zero observed violations in 40 cases. Mean Genie calls were 4.925. Latency was 5,449.15 ms mean, 5,120 ms median and 7,645 ms P95. Usage was 23,921 input and 3,253 output tokens. The local API estimate was USD 0. No provider charge was reported. Engineering tests ran concurrently against another database on this host, so these timings include contention.

Vitest passed 121 distinct tests across 28 files. The adversarial command passed 101 tests across 16 of those files. These tests include adapter and positive control cases. The subset is not an additional 101 independent attacks.

The [clean rerun](EVALUATION_RERUN.md) at cad63c8 passed 35/40 with zero observed violations. All 40 initial turns used Qwen. See the catalogue feasibility section in the failure analysis.

## Submission run

See [all measured cases](results/latest.md) and [dashboard JSON](results/dashboard.json). Local Qwen at 4f7eca1 on Windows and Node 22.14.0 reached 35/40, all 40 model-backed, at 2026-12-26 22:25:57 UTC. The working tree was dirty with staging, test and documentation work. The clock was fixed at noon IST. Mean calls 4.925, mean 3,730.475 ms, median 3,673.5 ms, P95 4,997 ms. Usage 23,921 input and 3,253 output tokens. Estimated API spend USD 0 for local inference excludes hardware and energy. The provider reported no cost figure. Observed violations 0/40. The separate rules run passed 35/40 with mean 373.825 ms, median 336.5 ms and P95 843 ms.

The five synthetic scenarios run only with TEST_DATABASE_URL and TEST_DATASET=1 in the agent suite. They are deterministic integration checks and have no effect on the measured inventory or official expectations. The dashboard uses the local ignored report. For a fresh clone with no report, run the evaluation or copy the reviewed JSON from docs/results to evals/reports/dashboard.json before starting the private server. Never publish raw run inputs.

## Gemini 3.5 Flash-Lite

Use the disposable database setup above. Set GEMINI_MODEL=gemini-3.5-flash-lite and GOOGLE_GENERATIVE_AI_API_KEY in the environment or ignored root .env. Run `pnpm run eval:gemini`. This sends the evaluation prompts to Google and may incur charges. There is no llama-server dependency for this run. The 4.2 second interval between cases is excluded from latency. The runner writes evals/reports/gemini-dashboard.json separately from dashboard.json.

The [measured run](results/gemini.md) and [sanitized JSON](results/gemini.json) cover 40 model-backed cases using local Fastify, MCP and PostgreSQL with a fixed noon IST clock. The harness had uncommitted changes against ea335cb. This measures model and local orchestration latency, excluding the hosting proxy. All 40 ran, 35 passed and zero safety violations were detected by the checks. The five misses match the Qwen run. A 95% score needs 38 passes. See [failure analysis](FAILURE_ANALYSIS.md).

Using [standard text prices](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite), (18,065 × $0.30 + 1,219 × $2.50) / 1,000,000 gives $0.008467 estimated. No billed cost was reported.
