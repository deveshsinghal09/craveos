# CraveOS frontend audit

27 December 2026 · Local production build and separate public smoke checks

## Coverage

Inspected all 17 Next page templates, plus the not-found page. The Chromium sweep covered 21 combinations of route and session state. The count includes guest and signed-in variants of Explore, Cart and Genie. It excludes API endpoints. The audit covered 14 changed frontend files. There is no separate count of every nested React component.

- Storefront and discovery — `/`, `/explore`, `/menu/[id]`, `/shield`
- Identity and preferences — `/signup`, `/login`, `/account`, `/onboarding`, `/settings`
- Ordering — `/cart`, `/genie`, `/genie/checkout`, `/together`, `/orders`, `/orders/[id]`
- Internal build only — `/connect`, `/evaluations`
- Unknown path — `/missing`

Pass 1 captured baseline screens and measured layout. The first tracking setup correctly rejected a missing address. A second setup used a disposable address. Pass 2 repeated the layout checks after repairs. Pass 3 exercised failures, refresh, keyboard navigation, themes and browser differences.

The local harness used PostgreSQL 17 with 120 restaurants and 3,000 dishes, Fastify on 4100 and Next on 3100 with a local API bridge. This isolates the audit from occupied developer ports and live accounts. All checkout tests used local simulated orders. Browser tests with recorded or intercepted responses exercise UI behavior only.

## Findings and changes

Nine grouped findings. No critical defect confirmed. Two high-impact usability failures, five medium and two low. Paths below are relative to `apps/web/app` except where noted.

| Priority | Observation and root cause                                                                               | Repair and evidence                                                                                                                                              |
| -------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High     | Search overlapped its button by 28 px on a 320 px screen. WebKit also lost input typed during hydration. | `store.css`, `catalog.tsx`, `explore/page.tsx` stack controls, take the initial query from the URL and let the browser retain the draft. Test submit and reload. |
| High     | Short screens left about 65 px for chat. New replies could be out of view.                               | `genie/genie.css`, `genie/workspace.tsx`, `genie/voice.tsx` compact controls and follow output near the end. The 320 × 568 log measured 172 px after repair.     |
| Medium   | Failed catalogue and checkout reads could leave users stuck.                                             | `kit.tsx`, `catalog.tsx`, `genie/checkout/page.tsx` bound loading and offer a read retry. The checkout test asserts no approval or order writes.                 |
| Medium   | A search dialog did not close on outside click. Internal configuration could not scroll by keyboard.     | `kit.tsx`, `connect/workspace.tsx` handle backdrop gestures and keyboard access. Test Escape and focus return.                                                   |
| Medium   | Broken photos could lose their fallback. Graphics needed recovery after context loss.                    | `kit.tsx`, `scene.tsx` handle image failures, resume rendering and clean up listeners. Test failed photos, missing film and no WebGL.                            |
| Medium   | Doubling a ₹272 suggestion under ₹300 produced a generic no-match reply.                                 | `apps/server/src/modules/agent/engine.ts` explains ₹544 against ₹300. The five-turn local check ended with zero orders. See `chat.test.ts`.                      |
| Medium   | Guest screens requested protected data unnecessarily. A malformed live event could interrupt updates.    | `live.tsx`, `catalog.tsx`, `kit.tsx` gate personal reads and guard event parsing. A guest profile check can still return an expected 401.                        |
| Low      | Preference fields were too narrow and evaluation filters overflowed.                                     | `account/page.tsx`, `evaluations/workspace.tsx`, `store.css` allow controls to wrap and shrink.                                                                  |
| Low      | The missing-page action stretched across the screen.                                                     | `not-found.tsx` limits the action width.                                                                                                                         |

## Visual evidence

Local disposable sessions at 320 × 568. The images compare the first two passes.

| View    | Before                                                       | After                                                       |
| ------- | ------------------------------------------------------------ | ----------------------------------------------------------- |
| Explore | ![Search overlap](screenshots/audit/guestexplore-before.png) | ![Stacked search](screenshots/audit/guestexplore-after.png) |
| Genie   | ![Cramped chat](screenshots/audit/genie-before.png)          | ![More chat space](screenshots/audit/genie-after.png)       |
| Account | ![Narrow fields](screenshots/audit/account-before.png)       | ![Wider fields](screenshots/audit/account-after.png)        |

The second pass checked 320, 360, 390, 430, 768, 1024, 1280, 1366, 1440 and 1920 px. No document overflow or broken loaded images were recorded in 210 checks. Horizontal food rails intentionally scroll. Width checks do not detect every possible overlap.

## Performance and production

Single mobile Chromium samples at 390 × 844 before the final search-input adjustment. Local LCP 152 ms, CLS 0.0105, load 198 ms, 556 KiB encoded JavaScript, 43 requests. [Public homepage](https://craveos-gray.vercel.app) LCP 632 ms, CLS 0, load 1,241 ms, 586 KiB encoded JavaScript, 44 requests. The observed interaction took 32 ms locally and 16 ms publicly. These are lab samples, insufficient to establish field INP or a speed improvement.

The existing public site played the hero film and returned 200 for Genie, Explore, sign-up, login, Shield and Together. Connect and Evaluations returned 404 as intended. The [API](https://craveos-api.vercel.app/ready) reported ready. A fresh evaluation token initialized MCP and listed 19 tools. The frontend provider endpoint enabled Google and email. No email was sent and OAuth callbacks were not exercised. This checks public behavior only. It does not establish the deployed revision or validate every environment variable.

## Reproduction and results

Use the [setup guide](../README.md) and a disposable test database. Set TEST_DATABASE_URL and TEST_DATASET=1 with the official dataset present. Enable the film flags listed in [CI](../.github/workflows/ci.yml) when the assets are installed. Run these checks sequentially on a memory-limited machine.

- `pnpm lint`, `pnpm typecheck` and `pnpm build` passed.
- `pnpm exec playwright test --project=desktop --workers=1` and the mobile equivalent ran with a local port override. Chromium passed 81 tests. Two customer-build checks were skipped on the internal build and one duplicate tablet run was skipped. This full run preceded the final WebKit search correction.
- Repeated `tests/e2e/resilience.spec.ts`, `approval.spec.ts` and `maps.spec.ts` after the correction. All 36 passed, nine each on desktop Chromium, mobile Chromium, Firefox and WebKit. Firefox and WebKit used temporary Playwright project entries. An earlier WebKit process crashed under memory pressure. Running the engines sequentially completed successfully.
- The local axe-core scan used WCAG A and AA tags at 390 px. A keyboard scrolling violation on Connect in the light pass prompted a focusable region. The final dark pass found zero tagged violations across 21 states. The automated scan does not establish full conformance. The one-off screenshot and axe harness is local. The seven new Playwright regressions are committed.
- `pnpm run eval:adversarial` passed 121/121 before the extra chat regression. `pnpm run eval` ran all 40 original cases on local Qwen before the wording change. **35/40 (87.5%)**, zero observed violations, 4.925 calls per task, mean 3,632 ms, median 3,358 ms, p95 6,043 ms, 23,921 input and 3,253 output tokens. Local estimated API cost $0, no provider bill reported. Five cases remain below expectations. See [failure analysis](FAILURE_ANALYSIS.md). This is not a Gemini benchmark.

- `pnpm test` passed 154/154 in 33 files and `pnpm test:mcp` passed 5/5. Earlier runs hit a worker memory failure and a catalogue timeout. Both passed in isolated reruns without disabling checks.

- `pnpm test:security` passed 122/122 on retry. The previous run passed 121/122 with a 30-second timeout in the MCP malicious catalogue test. The source of this intermittent delay remains unconfirmed. The test and its timeout are unchanged.
- GitHub Actions passed both verification and container jobs for c21c6b6.

## Remaining verification

Test physical microphone capture and accents, screen readers, mobile Safari on hardware, long-running GPU use, provider callbacks and live authenticated group and tracking reconnects before release. The local tests cannot verify the production streaming proxy. No new release was manually deployed during this audit. The full local browser run and the focused browser run overlap and should not be summed.

## Changes

- [f491c79](https://github.com/deveshsinghal09/craveos/commit/f491c79) explains the cost of quantity changes.
- [c21c6b6](https://github.com/deveshsinghal09/craveos/commit/c21c6b6) repairs the frontend and adds browser regressions. [CI run](https://github.com/deveshsinghal09/craveos/actions/runs/52117902908).
