# Project status

## 2026-12-21 | Foundation

Completed local Git initialization, MIT license, engineering rules, requirement tracking, [project context](PROJECT_CONTEXT.md) and organizer archive inspection.

Verified the v1 JSON in memory with PowerShell. Six cities, 120 unique restaurant IDs, 3,000 unique dish IDs and 40 unique intent IDs. Zero orphan dishes and exactly 25 dishes per restaurant. Git ignores local data, ZIP archives and .env. No application, lint configuration, TypeScript project or test suite exists yet. No agent evaluations have run.

The owner confirmed the brief is unlocked. Published [deveshsinghal09/craveos](https://github.com/deveshsinghal09/craveos) publicly with initial commit d992411. Local main tracks origin/main. The organizer archive remains excluded.

## Phase 1 | Workspace and probes

Implemented the pnpm workspace, strict TypeScript, lint and formatting, validated configuration, Fastify, Drizzle pool, Compose, CI definition and responsive meal request editor. See ARCHITECTURE.md for decisions. The editor intentionally operates offline until commerce services exist.

Local checks passed on Node 22.14. ESLint, type checking and Next production build succeeded. Vitest passed 9 tests including Docker PostgreSQL, outage handling and offline SDK compatibility. Playwright passed two Chrome tests at desktop and mobile widths. The dev command served the page with HTTP 200, health ok and readiness ready. The initial error-redaction test caught an invalid URL exception. Guarding URL parsing and deduplicating field names fixed it. Strict checking also caught explicit undefined in MCP transport options. No model evaluations have run.

Pending work includes migrations, seeding, identity, commerce, policies, authenticated MCP, Genie, tracking, group ordering, evaluations and deployment. Domain README files reserve responsibilities. The full brief and organizer redistribution terms remain outstanding.

## Phase 2 | Identity and catalogue

Verified the official ZIP, both CSV/JSON pairs, and 40 sample intent structures. Added catalogue and domain migrations, transactional seed, account flows, profile and address editing, owner-scoped reads, expiring evaluation tokens and a real MCP get_profile tool. The 18-test suite passed twice. A further Render environment validation test brought the passing total to 19. Four desktop/mobile Playwright checks passed. A production-mode loopback smoke check acquired a token and called get_profile with the SDK.

The first concurrent revocation test incorrectly assumed completion order matched request order. Recording each token by input index fixed the test. No end-to-end intent evaluation has been run. See docs/adr/002-phase-two.md for trade-offs. Public deployment needs an active provider workspace. Railway and Render deployment definitions are included. Commerce writes, additional MCP tools, Genie, collaboration and tracking remain pending.

## Phase 3 | Commerce and simulated delivery

Implemented 12 requested commerce operations and a separate paginated dish search. Added OpenAPI 3.1, shared Zod contracts, saved-profile filtering, versioned carts, timestamp-driven order events and transactional confirmation. Read [commerce](docs/commerce.md) for behavior and settings. The API has no live payment, traffic or courier integration. Placement and cancellation remain session-only. MCP supports discovery, cart read/add and preview.

Local verification passed 28 Vitest tests across 14 files and four Playwright browser checks. Migrations 001–005 applied to local development PostgreSQL. Production-mode smoke checks confirmed 13 OpenAPI operations, 20 Bengaluru restaurants, 500 Bengaluru dishes and a successful MCP profile call. The smoke client intentionally accepts HTTP only on 127.0.0.1:4000.

Failures addressed during implementation included database contention between parallel seed tests, missing initial events for non-API inserts, a search test assuming one result for three real variants, and shared module imports that failed in the Next.js build. Serial test files preserve concurrent transaction checks within each scenario. The database now creates the initial event. Shared contracts use bundler-compatible imports.

The fixed v1 catalogue is filtered in memory after bounded city or menu reads. Move ranking and pagination into indexed SQL before significantly expanding the catalogue. Remaining work includes assistant checkout authorization, Genie, group orders, streaming tracking, intent evaluations and public deployment.

## Phase 4 | Crave Shield

Implemented shared restrictions, persistent cart limits, reordering, group checkout, session-bound Genie review, MCP placement, request hardening and security audits. See [decisions and limits](docs/shield.md).

Verified local lint, strict TypeScript, formatting, production build, 42 Vitest tests across 18 files with PostgreSQL and the official dataset, plus six desktop/mobile Playwright cases. Development reseed validated 120 restaurants, 3,000 dishes and 40 intents. These are engineering checks. Agent evaluation scores remain unmeasured.

Walkthrough failure: the SDK form integration timed out because the elicitation lacked the initiating request ID. Passing extra.requestId as relatedRequestId routed the form to the right response stream. The real client now exercises refusal and both high-value approvals. Unresolved work includes hosted HTTPS, streaming conversation, live group events and distributed rate limits.

## Phase 5 | Streamable HTTP MCP

Implemented authenticated discovery and execution, cart ETA and remaining budget, private group summaries, tracking, cancellation, suggestions, schema validation and explicit session termination. Verification used local PostgreSQL and the official catalogue. 43 Vitest cases passed in 18 files. Formatting, lint, type checking, the production build and six desktop/mobile Playwright tests passed locally. Inspector 2.20.0 discovered 19 tools and passed the simulated order, invalid confirmation, isolation and adversarial description checks. MCPorter 0.9.0 listed tools and read a cart. See [setup](docs/MCP_SETUP.md) for the fixed-clock harness. Public HTTPS and named consumer assistant integrations remain unverified.

Walkthrough failure: SDK 1.32.3 validated a rejected add_to_cart structuredContent payload against the successful cart schema and raised -32602. Moving recoverable errors into isError, namespaced metadata and JSON text preserved typed successes and made the actual client return the expected denial. The regression check asserts the policy code. Inspector required a newer Node patch than the project runtime, so its test tooling is isolated.

## Phase 6 | Genie

Implemented conversational ordering at /genie, structured intent, constrained recommendations, edits, approvals, tracking, cancellation, persistent conversation revisions, streamed tool activity and usage accounting. Applied migration 009 to local development. Verified 53 Vitest tests across 21 files using PostgreSQL and the organizer data. Eight desktop/mobile Playwright tests passed with synthetic fixtures. Strict TypeScript, ESLint, formatting and production build passed.

Walkthrough failure and fix: the HTTP disconnect test initially timed out after 20 seconds. Instrumentation confirmed provider abort and persisted interrupted state. Explicitly closing the test server's remaining HTTP connections during teardown resolved it. A provider fixture proposed a higher budget and nonveg for a vegetarian request. The real MCP search retained the tighter user constraints. Provider test counts and prices are synthetic fixtures. No Gemini credentials were configured, so no live model quality, latency or cost claims are made. See [Genie](docs/genie.md) for the first-page ranking trade-off, limited guided vocabulary and independent commerce and conversation commits.

## Phase 7 | Storefront

Delivered the responsive light and dark storefront, three-column Genie with mobile cart dialog, account and catalogue screens, checkout, simulated tracking, history, shared orders, policy sandbox, MCP Connect and evaluation run history. The hero uses perspective layers and pointer motion. Photography is illustrative. Tracking and group updates poll every five seconds.

Verified ESLint, TypeScript, formatting, Next production build and 54 Vitest tests across 22 files with PostgreSQL and the official dataset. Chrome passed 13 Playwright cases, including separate host and guest sessions, explicit high-value approval, history, token revocation and the live MCP cart. The duplicate tablet case was intentionally skipped in the mobile project. Checked 1280, 820 and 375 pixel layouts. The first run exposed horizontal overflow of 7, 4 and 23 pixels respectively. Containing decorative overflow within the landing page fixed all three. The local development API returned 120 restaurants.

Pending verification includes microphone transcription on supported hardware, live Gemini, screen-reader testing and public HTTPS. The evaluation page shows recorded run timing or a pending state. No model quality scores are inferred from engineering tests.

## Phase 8 | Trace, memory and live order status

G1 adds grouped activity for real SDK calls, failure and policy outcomes, sanitized arguments and progressive validated replies. G2 adds editable order-derived preferences, usual and restaurant-specific suggestions and similar-order ranking. Migration 010 applied to local development. G3 streams session-scoped snapshots of persistent simulated timelines and cart versions, with in-app notifications, reconnect recovery and a polling fallback. Personal MCP access requires separate opt-in. The isolated evaluation path is unchanged.

Verified 55 Vitest tests in 23 files with seeded PostgreSQL and 13 Chrome Playwright cases with one intentional duplicate tablet skip. The desktop test connected the official browser MCP client in a second tab, added an item, observed it in Genie, incremented it and verified the new quantity via view_cart. After the final activity grouping change, all 11 agent tests and both desktop and mobile Genie flows passed again, including expanding trace details. ESLint, strict TypeScript and production build passed.

Walkthrough failure and fix — the SSE test reached the correct final state but timed out during server teardown. Moving fixture setup and access-denial checks before binding the HTTP listener, reserving real sockets for stream subscriptions and closing subscribers during shutdown fixed the test. A simulated time jump across a disconnection recovered all five events. Public HTTPS, live provider quality, long-running production load and OS-level notifications remain unverified. The implemented notifications run inside the app.

## Phase 9 | Voice, Hindi, shared meals and contextual ranking

Implemented browser dictation, editable transcripts, speech playback and a server-side voice consent guard. Hindi and Hinglish command normalization preserves active profile and conversation restrictions. Shared meals use expiring and revocable invitation links, one restaurant, authenticated membership, contribution-level spending limits, a shared budget, SSE synchronization and host-only approval. Genie can read the latest group via scoped MCP tools. Context ranking uses local time, weather, taste, price and delivery estimates on eligible open dishes.

Final local checks passed for ESLint, strict TypeScript, Next production build, 62 Vitest tests across 25 files, and 13 Chrome cases with a duplicate tablet case skipped. The group browser test used two isolated sessions. Voice tests supplied controlled browser API fixtures and real session, agent and commerce calls. A direct run of the server weather adapter validated an Open-Meteo response at the Bengaluru centre. Separate tests exercised unavailable and stale weather. Migration 011 ran on the local development database. Pre-migration invite links require renewal.

Walkthrough finding — the first mixed-language test assumed two recommended items would fit a ₹400 cap. The quantity update did not succeed. The successful path now explicitly sets ₹1,000 using Hindi digits before the quantity request. Separate assertions retain the original ₹300 and ₹400 caps and cover rejection on overflow. No safety rule was relaxed.

Physical microphone capture, audible output, unrestricted translation, live Gemini and public deployment remain unverified. Guided vocabulary and installed voices vary. Commerce uses the simulator. The first push, before the owner's stop instruction, published voice and the preceding local history. The subsequent work is local.

## Phase 10 · local evaluation

Completed a live local Qwen3-0.6B run through the Genie and MCP stack. All 40 official records were observed with valid model calls on the first turn. Task success rose from 18/40 to 35/40 after grounding filters and correcting dessert intent handling. No violations were observed by the implemented checks. The 95% goal remains unmet. Five cases have unresolved budget or catalogue conflicts. See docs/EVALUATION.md, docs/EVALUATION_RESULT.md and docs/FAILURE_ANALYSIS.md. Results apply only to the documented local model and fixed commerce clock. The test-only cookie bootstrap stays outside HTTP routes.

ESLint, strict types and the production build passed. Vitest passed 121 tests. The overlapping adversarial subset passed 101. Two new browser checks initially exposed a dashboard schema error. After the schema fix, eight focused unit checks passed and Chrome passed 15 tests with one duplicate tablet check skipped. The dashboard requires the filesystem artifact. No public deployment, hosted inference or GitHub push in this phase.

Follow-up at cad63c8 corrected plural biryani extraction and clarified unsuccessful searches. Lint, types and 27 targeted tests passed. All 40 Qwen cases ran again, with 35 passes and zero detected violations. Cases 5, 15, 20, 29 and 34 remain infeasible under the current catalogue and scorer.

Hugging Face staging passed Python and Bash syntax checks and produced a 138-file upload folder. Publishing is blocked by read-only Hub access (403). Local Docker verification stopped when the Windows system drive filled. No Space was created.

## Immersive frontend · local verification

Implemented a stylized original GLB, sticky ingredient sequence, category wheel, marketplace filters, menu viewer, conversation controls, mobile dock, shared totals, simulator artwork, policy examples and artifact charts. No push or deployment. Local Chrome screenshots under D:/CraveReview include five before widths and intermediate pass1, pass2, layers, mobile, market and menu captures. First review adjusted the typography and accent. Second review changed lights and camera distance. Third review addressed menu filtering, mobile navigation and reduced motion. Final five-width visual checks and post-change Lighthouse, LCP, CLS and INP measurements are outstanding.

Six targeted desktop and mobile Playwright checks passed against the development server before the final supporting page edits. ESLint and TypeScript passed. The first production build passed. Of 125 Vitest tests, 124 passed. The MCP malicious catalogue isolation case timed out at 30 seconds twice. Its assertions were preserved. The diagnostic rerun was blocked by automatic approval review. Subsequent sandbox builds compiled under Webpack but failed writing prerender output, while Turbopack was blocked on loopback. The final production browser run and live preview restart remain pending. No claims of full acceptance.

## Local browser design review

Compared 41 paired Chrome screenshots of the production build, including signed-in pages, simulated delivery, mobile checkout and reduced-motion screens. The sticky burger previously crossed into the carousel. The story now clips at the section boundary. The carousel stops rendering when settled. A lower camera tilt, real-time shadows and quieter typography replace the oversized orange disc and text entrance animation. The mesh remains illustrative. Restaurant photos remain illustrative too. Menu rows now prioritize names and prices instead of repeating a single photo. Mobile cart edits were checked against the API at quantities 2, 1 and empty.

Single local PerformanceObserver samples, no network throttling, Chrome software WebGL, 1440 by 900. Hero LCP measured 1300 ms initially, 4436 ms on the first shadow pass and 328 ms after removing delayed text animation, serving the WebP directly and reducing shadow resolution. These timings include cache and machine variance. They do not measure time to interactive 3D. Layout shift sums excluding recent input dropped from 0.160 to zero for account and 0.079 to zero for settings. The final phone menu still measured 0.086. No field INP, physical GPU profiling or Lighthouse score. API and policy code unchanged. Prior Vitest timeout remains separate.

The first scroll regression test left part of the preceding section visible on mobile. Aligning via scrollIntoView also respected the sticky header scroll margin. The revised test scrolls to the actual section boundary and checks both category visibility and illustration exclusion.

Production build, ESLint and TypeScript passed. Chrome had 17 passing checks and one duplicate tablet skip in the second full run, plus the two scroll assertions corrected above. All four story checks passed on the focused rerun, covering both previously failing assertions. Local preview restarted. No deployment or push.

## Local Ember & Bun story

The supplied MotionSites design is integrated into the Next.js homepage. Instead of loading third-party scripts in the browser, a local FFmpeg preparation step creates 295 frames for a bounded canvas cache with native scrolling. The film is pre-rendered. The original clips and derived media remain untracked pending redistribution permission. Menu links run real searches. Genie and authorization rules are unchanged.

Reviewed Chrome captures at 1440 × 810, 768 × 1024 and 390 × 844. Moved the portrait title clear of the layers and separated the chicken label from the menu. Two Chrome assertions caught the middle dash stopping at 42 percent before the final label opacity settled. Changed its target to 47 percent. The rerun passed 21 checks with one duplicate tablet case skipped. Three timeline unit tests, lint, type checking and the production build passed. No physical phone or non-Chromium verification.

## Homepage authentication

Restored sign-in access on small screens and switched the homepage link to Account for validated sessions. Returning users signing in through /login enter Genie. Signup still opens preferences. Local production build, lint and TypeScript passed. All four Chrome account tests passed across desktop and mobile, including invalid credentials, session persistence and logout. No shared demo password or bypass was added.

## Food storefront review

Adapted the Graza reference into a CraveOS masthead, dark food film, peach surfaces, bright green sections, dotted rules and bold editorial type. Reused local font packages and CraveOS media. Added original SVG illustrations and a raised ceramic plate selector with drag controls and reduced-motion photos. All mock orders used the local simulator. No changes to commerce APIs, authentication, MCP or approval logic.

The first pass updated the category label but left a stale WebGL plate after the renderer went idle. Explicit frame invalidation fixed this. Desktop and mobile tests now compare the actual canvas before and after a category change. Final Chrome run passed 27 checks with the duplicate mobile tablet test skipped. Three film timing tests, lint, type checking and the production build passed. Inspected desktop, tablet, phone, dark theme, cart and simulated delivery screenshots. Hardware phones, Safari and Firefox were not tested. No new video was generated. Optional production prompts are in docs/FLOW_PROMPTS.md. Keep the existing film local pending rights review.

## Graza homepage preview

Replaced the local root with a separate Next storefront using the owner-supplied homepage as reference. Rebuilt the hero, responsive Shop menu, product search, feature, facts and recipe selectors, product hover films, olive story and footer. Third-party media stays outside Git. Local search covers only the included links. Product detail, account and checkout flows use external Graza links. The preview has no shared Shopify session, live inventory, tracking scripts or newsletter form. Some scroll animation and illustrations differ from the source.

In Chrome, converting transparent illustrations to JPEG produced black boxes. Using the original transparent PNGs fixed the rendering. Native search intercepted Escape and left the modal blocking the Cart button in both browser sizes. Closing the dialog explicitly on Escape fixed both failing checks. All four preview tests passed on rerun. Lint, TypeScript and the production build passed. Desktop and mobile screenshots were compared with the reference. Additional checks at 768, 375 and 320 CSS pixels showed no horizontal overflow. Verified actual hover video playback. Other browser engines and the full CraveOS regression suite were not run in this pass. No deployment or push.

## CraveOS food storefront

Replaced the reference store with CraveOS navigation, a custom wordmark, illustrative food photography, animated features, open restaurants from the local API and the original interactive food story at /story. Unified the masthead, controls, typography, mobile drawers, session and cart feedback across routes. Checkout still requires a server preview, explicit approval and a separate high-value check. Added the optional Flow clip integration and prompt. No video generation, external publication, backend contract changes or real payments.

Chrome screenshots covered desktop and mobile pages. An initial overlapping screenshot sweep and browser suite hit HTTP 429 and four mobile checks failed. Consolidated the profile fetch, kept the backend limits unchanged and ran screenshots separately. The next run passed 30 checks but a previously interrupted synthetic D9996 fixture collided with the Genie test. Cleared only that verified synthetic dish and test restaurant in the isolated local database. Both browser fixture suites now select unused four-digit IDs in independent ranges. The rerun passed 31 tests in 57.3 seconds with the duplicate mobile tablet test skipped. Verified account persistence, sign-in, catalogue, quantity edits through the new cart drawer, MCP calls and revocation, Genie edits, explicit approval, group order and simulated tracking. Lint, type checks, Next production build and all nine tests under tests/unit passed. The browser voice tests use browser API fixtures. No new live LLM benchmark was run. The reference fonts remain local. No public rights assumed.

### Motion fallback and final verification

Chrome captures with CSS animation disabled revealed that the first food photograph had zero base opacity. It now stays visible when CSS animations are unavailable. Added a regression for that mode. The final production build, lint and type checks passed. Chrome passed 33 tests in 57 seconds, skipping the duplicate tablet run. Reviewed the latest desktop, tablet and mobile hero screenshots, navigation, drawer, theme and signed-out flows.

The first full Vitest run passed 127 of 128. The Genie cancellation test received a closed cancellation window after placing an order on a fixed test clock. The running preview shared that test database and sweeps all due orders using wall time. Moved Vitest to a separate local database and reran the same suite. All 128 tests across 30 files passed in 71.32 seconds with a 30 second test timeout. No lifecycle rule or assertion changed. Keep the database separation documented in README.md.

## Local dosa film

Integrated the supplied eight-second 1920 x 1080, 24 fps MP4 into the homepage. The local web copy uses a feathered patch of adjacent wood grain over the visible lower-right mark, preserves all 192 frames, omits audio and has a matching first-frame poster. Source download untouched. Both edited assets are local and ignored by Git. Desktop uses centre framing and smaller screens favour the sambar and steam. Interrupted playback no longer switches to the photo fallback on a quick pause.

Production build, formatting, lint and type checks passed. All eight storefront tests passed in Chrome across desktop and mobile, including reduced motion, muted looping playback, pausing on scroll and resuming on return. Inspected rendered 1440 x 900 and 390 x 844 views and sampled the edited region once per second. No backend changes, push or deployment.

## Crave Together tiffin

The signed-out and signed-in group page now uses the supplied cleaned four-second GIF with a stop/play control, a still for reduced motion and a hamper fallback. The original local GIF matches the served asset byte for byte. Both the GIF and poster are excluded from Git. The responsive split layout and host/join switch use the storefront typography and colours. Host form values survive switching. Opening a private invitation selects Join friends. The existing group service and confirmation checks remain unchanged.

The first motion test compared a relative attribute with a browser-resolved absolute URL. Adjusted the test to compare the resolved image URL and verified that the rendered frames change. The targeted Chrome rerun passed 11 tests in 33.8 seconds, skipping the duplicate mobile tablet case. Coverage includes a host and guest sharing a cart, explicit host approval, simulated tracking, responsive layouts, reduced motion and MCP discovery. Reviewed 1440, 820, 390 and 320 pixel captures and dark mode. Lint, strict TypeScript and production build passed. Local only.

## Featured burger

Removed the visible lower-right mark from the supplied film in a separate full-resolution edit. The homepage uses a muted 1080-square copy with a finished-burger still. Featured meals waits for visible playback to finish, holds the assembled burger for one second and then advances. It honours pause and reduced motion. The illustration links to live paneer discovery. Media stays local and the previous slides remain available.

Lint, strict type checking and production build passed. All 10 desktop and mobile Chrome storefront tests passed in 15.3 seconds with both local films required. Checked 1440 and 390 pixel screenshots with no horizontal overflow, automatic advance to the dosa spread and navigation to /explore?q=Paneer. No deployment or push.

## Rotating dosa plate

The dosa spread now plays the supplied six-second clip after the burger in Featured meals. Verified that the silent web copy has the identical encoded video stream to the original, with 180 frames at 1280 by 720. Local assets are excluded from Git. The original photo remains the build fallback. The slide links to South Indian discovery.

Verified automatic advance from the burger through the full turn to the group slide. A 320px screenshot showed the motion control clipping the caption, so the caption moved to the right. Rechecked 320, 390 and 1440px screenshots with no overlap or horizontal overflow. Lint, strict TypeScript and production build passed. The final desktop and mobile Chrome run passed all 12 storefront tests in 21.4 seconds.

## Optional Supabase Auth

Added Google PKCE, SMS and email code flows, a single-use profile setup step, provider-specific identities and the responsive account forms. Local migration 012 applied. Existing password login remains available. The first four Chrome checks failed because the password visibility control also matched the input locator. Switched to visible button text and reran successfully.

Lint, types and production build passed. Five backend tests passed with isolated PostgreSQL, including stubbed provider checks. Four Chrome password tests passed on desktop and mobile in 13 seconds. Inspected provider controls using a configuration fixture at 1440 and 390px. No project was configured. Live OAuth, email and SMS remain unverified and disabled. See docs/SUPABASE.md.

## Connected Supabase email

The hosted Auth settings endpoint returned HTTP 200 with email and signup enabled and Google and phone disabled. The local API matches these settings. Added same-browser PKCE links alongside email codes. No email was sent. External SMTP, actual inbox delivery and completed provider sign-in remain unverified. The connector lacks provider configuration and the dashboard browser failed to start.

Lint, types, production build, six isolated backend checks including stubbed provider responses and four desktop/mobile password checks passed. Chrome displayed the email form and rejected a callback missing its browser verifier. Project settings remain in the ignored local environment.

## Automatic provider discovery

Enabled automatic Google and SMS provider discovery locally. Lint, strict types and seven authentication tests passed, including cached settings, changes and outage handling. The restarted API reported ready and the frontend proxy returned email enabled, Google and phone disabled. Live consent and SMS delivery remain blocked on upstream credentials. No SMS sent.

## Email and Google only

Removed phone codes, SMS settings and phone controls from both account screens and API. The running provider endpoint returned Google and email enabled. No live consent or inbox test was performed. Seven authentication tests and six desktop/mobile Chrome tests passed, including rejection of phone requests and hiding stale phone settings. Lint, types and production build passed.

## Customer storefront audit

Customer mode returns 404 for /connect and /evaluations and keeps the Shield example runner private to the walkthrough server. Removed developer navigation, raw Genie payloads and customer-facing resource identifiers. Replaced unsupported category shortcuts with catalogue-backed choices, mapped errors to customer actions and added optional device location entry. Existing commerce APIs, migrations, authentication methods, approval checks and simulator labels remain intact.

Initial Chrome run had six ambiguous selector failures across desktop and mobile. The expanded activity also contained Cart updated, and Explore Paneer matched the film link as well as the plate selector. Scoped checks to the intended controls and verified the customer summary without raw tool arguments. Rerun with local diagnostic pages enabled passed 49 tests and skipped two customer-only checks plus the duplicate tablet case. All six customer-mode checks passed separately, including the two 404 routes and malformed responses. Vitest passed 133 tests in 31 files. Lint, strict type checking and production build passed.

Reviewed all 16 customer routes via 24 screenshots and a seeded simulated checkout through delivery tracking. Fixed the narrow Shield layout and reduced Genie welcome clutter. Rebuilt and reran both Genie tests and six customer checks. Rechecked eight views at 1440, 820, 390 and 320 pixels. At 320 by 680, Genie suggestions require scrolling within the conversation. No horizontal document overflow or uncaught page errors in the sweeps. Geolocation tested with a browser fixture. Live Google consent, inbox delivery, hardware dictation and browsers other than Chrome remain unverified. Mobile OTP was previously removed. No public release.

## Customer copy and dead-code review

Shortened customer and Genie messages, kept order approval separate from review, hid empty preference controls and removed unused navigation, group form and decorative styles. Removed unused Inter, Plus Jakarta Sans and React Query packages from the web manifest and lockfile. No routes or food assets were deleted. Sign-in, signup and onboarding share a component. Customer mode excluded diagnostics, with 404 checks for /connect and /evaluations.

First Vitest run had a stale clarification assertion and one MCP timeout. Updated the expected question, kept the same timeout and reran successfully with 133 passing. Lint, type checking and production build passed. Chrome passed 49 with three skips in walkthrough mode, plus six customer checks. After the last typography and empty-state edits, rebuilt and passed 24 focused customer tests including new-account preferences. Final Chrome sweeps captured 18 views on each of 1440×900 and 390×844, including signup, adding an address, simulated checkout, tracking and history. No document overflow, uncaught browser exceptions or flagged technical copy in these views. External Google consent, inbox delivery, real mobile hardware and other browsers remain unverified.

Removed homepage motion button, announcement strip and footer photo label. Two initial carousel tests held focus after switching slides. Moving focus and pointer away before testing auto-advance restored the expected behaviour. All 12 desktop/mobile storefront checks, lint, types and production build passed.

Removed Our food story from navigation, the footer and route tree. Deleted its dedicated components, playback controller and CSS. Route type generation, lint, type checking, production build, 3 unit tests and 26 desktop/mobile Chrome tests passed.

Removed burger and dosa captions and enabled native looping. Lint, type checks, production build and 12 desktop/mobile storefront tests passed, including playback across loop boundaries.

Crave Together homepage panel uses the supplied silent looping thali clip on desktop and mobile. Media remains local. Verified lint, types, production build, 14 storefront browser tests and screenshots at 1440 and 390 px.

Balanced homepage and discovery options using the official dish names. Added chicken, mutton biryani and seafood searches and a non-vegetarian request option. No backend policy or order changes. Lint, types and build passed. Desktop and mobile Chrome checks initially passed 33 with one desktop Genie timeout opening the disabled /connect interface. Reran the account and Genie suites in walkthrough mode (8 passed), restored customer mode (6 passed) and checked carousel screenshots at 390 and 1440 px.

Replaced the blocking dictation popup, added interim feedback, Done and microphone error guidance. Lint, types, production build, two Genie and six customer Chrome tests passed. Verified Chrome permission denial without capture. Transcript events were fixtures. Real microphone and browser transcription remain unverified.

Added Gemini Hindi and Hinglish draft transcription. Lint, types, build, 14 agent/language checks, 2 Genie and 6 customer browser tests passed. Chrome using synthetic Hindi and Hinglish WAV microphone inputs returned HTTP 200 with both budgets and peanut exclusions intact. Cancellation added no upload. All 3 language tests passed after adding regression examples. Physical device and accent variability remain unverified.

Added supplied chicken films in widescreen with silent inline looping and no captions or playback controls. Local media excluded from Git. Lint, type checks, production build and 20 storefront Chrome tests passed. Both slides fit 390 and 1440 px viewports.

Verified natural homepage cycle in Chrome and 24 passing desktop/mobile tests, build, lint and types. Additional desktop burger framing CSS awaits a rebuild and visual check because the approval review quota was reached.

Restored the steaming dosa opener and added an independent chicken specials section, cuisine options and profile-aware wheel. Enlarged the thali animation. Lint, type checking and production build passed. Initial browser run passed 36 of 38. Two border checks detected an inherited solid style. Set border to none and corrected 3D spacing. All 14 affected desktop/mobile checks passed on rerun. No horizontal overflow at 390 or 1440 px.

Added a Non-veg row under Browse the menu and search shortcuts. Lint, types, build and 8 desktop/mobile tests passed.

Updated meal artwork and profile hero. Local lint, types, build and 14 desktop/mobile Chrome checks passed with films enabled.

Separated paneer, curry and biryani artwork. Local build, lint, type checks and 14 Chrome tests passed.

Paneer photo verified for both diets. Build, lint, types and four Chrome checks passed.

Explore and menus label cuisine photos while preserving official venue names. Lint, types, build and six desktop/mobile browser checks passed.

Verified the unfiltered local matches against original records for 120 restaurants. All had photo coverage. Verified 45 images and credits. Lint, types, build and 6 desktop/mobile tests passed. Paneer Tikka Salad alone falls back to text.

Weather is visible on Explore. Local database readiness initially failed on default port, then passed after restoring the local connection. Verified Open-Meteo response, 120 venues, lint, typecheck, build, two weather tests and eight desktop/mobile tests.

After-hours weather responses now explain closures with an informational idea when feasible. Four targeted backend and eight desktop/mobile tests passed, plus lint, types and production build.

Removed the customer steps panel and standalone weather credit. Lint, types, production build and six desktop/mobile tests passed.

Removed repetitive simulated delivery labels. Eight desktop and mobile checks passed alongside lint, types and build.

Checked 120 live location pairs across six cities against the official CSV. Map tiles loaded at widths 1440 and 390. Lint, typecheck, web build and ten browser tests passed. Checkout tests used an isolated open fixture for desktop and mobile, including the desktop host and participant flow. The original MCP isolation test exceeded 30 seconds once. All 12 catalogue, orders, groups and MCP tests passed on the dedicated test database with unchanged timeouts. Directions URLs verified, external routing untested.

## Phase 11

The local full suite passed 143 tests including five temporary inventory controls. The security subset passed 118. Customer-only browser checks passed 8. Qwen passed 35/40 with no observed safety violations. Production build passed. Deployment staging succeeded locally. The Space, Neon connection and public journey remain unverified. CI at 4f7eca1 reported four browser failures. See docs/FAILURE_ANALYSIS.md and the current GitHub Actions run before releasing.

The replacement workflow at 4e57ff9 passed both isolated browser projects (23 desktop and 22 mobile, 25 conditional skips). Local Chrome passed 67 with three skips plus 8 customer checks. All four fresh dietary tokens reached 19 tools through Next and failed missing-confirmation placement. Docker repeatedly lost its connection and the original image could not resolve its named user. Space packaging now uses slim Node, an explicit non-root UID and lower concurrency. Public deployment remains blocked.

Vercel frontend verified over HTTPS on desktop and mobile for home, login, Explore, Genie and Together. Neon migrated and seeded. Railway trial expired. Public API, readiness and MCP return 404. No paid plan activated.

Both Vercel projects deployed with Neon in Singapore. Public SDK order, isolation, cancellation, four diets, 19 tools, group permissions, SSE reconnect, Gemini Hinglish and Chrome checkout refusal, explicit approval and live PLACED to ACCEPTED transition verified. Local suite 143 passed. External identity consent and real voice input remain manual checks.

All seven food animations and seven stills are now tracked. Live Vercel responses matched their local SHA-256 hashes. CI requires the media browser cases.

## Production checks on 27 December 2026

- Gemini 3.5 Flash-Lite ran locally against all official cases with 35 passes, no observed violations and five unresolved expectations. See docs/results/gemini.md.
- Through the live Vercel frontend, two authenticated Chrome sessions saw group edits in both directions. The host saw an addition in 1.34 s and caught up after an offline removal in 1.34 s in one trial. Genie returned six chunks including two text events and completion. Tracking recovered from PLACED to ACCEPTED after an offline interval. The test order was cancelled and temporary accounts removed.
- Email and Google were enabled. Google reached the provider redirect with the Supabase callback and the frontend login return URL. Consent, final session and email delivery remain unverified. No email sent.
- Two synthetic Indian English voices reached live dictation through Chrome at desktop and mobile widths. Both produced editable drafts. Hindi output mixed scripts. No physical microphone or accent coverage. The spoken-budget fix is local.
- Local verification passed all 153 tests across 33 files with disposable PostgreSQL, including six language tests. ESLint, TypeScript and Prettier passed.
- GitHub About website verified. The README PowerShell example issued an isolated identity and listed 19 tools on the public server. The homepage, Genie, Explore, Together, Shield and API readiness returned HTTP 200.
- Independent review on 326edcf passed 153 local tests and 15 public SDK scenarios. Live suggestions returned five options with weather data. See docs/SUBMISSION_AUDIT.md.
- Cursor 3.36.4 connected and registered 19 tools on 27 December 2026. SDK discovery returned 19 tools and three read-only calls passed. Cursor Agent successfully called get_user_preferences, view_cart and search_restaurants. No write operations tested in Cursor.

## Frontend verification, 27 December 2026

[Audit evidence](docs/FINAL_UI_AUDIT.md) covers 17 page templates plus the missing page. Local tests passed 154/154, MCP 5/5, Chromium 81 with three skips and focused browser regressions 36/36. Local Qwen remains at 35/40. Live provider callbacks, device voice and authenticated streaming still need verification.

Account map picker added. Build, lint, typecheck and six desktop/mobile account checks passed after restarting the isolated test database on port 55671. Production rollout pending.

Architecture walkthrough expanded to 15 Mermaid diagrams. Local Chromium rendered all 15 to SVG using Mermaid 11. GitHub rendering was not independently checked.

Local authentication update — verified signup and Forgot password implemented. Ten authentication tests and 26 focused desktop/mobile browser checks passed with test email responses. Live inbox delivery, provider callbacks and production migration remain unverified.
