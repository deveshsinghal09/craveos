# Ordering with Genie

After the [local setup](../README.md), sign in at [/account](http://localhost:3000/account), save an address in the profile city and open [Genie](http://localhost:3000/genie). Existing Phase 5 installations need `pnpm db:migrate` before restarting the server. Keep the official catalogue seeded. The delivery simulator never charges money or contacts a restaurant.

## Model configuration

Set GOOGLE_GENERATIVE_AI_API_KEY and GEMINI_MODEL together in the ignored root environment file or backend secret manager. Use a Gemini model supporting function calls that your account can access. Restart the API. Do not put credentials in the browser, the web environment or a chat. Without both values the interface uses guided mode, a limited English command parser. A provider failure switches to the same parser for the turn. The mode indicator distinguishes model, guided and fallback responses. Simple commands and consent bypass inference.

The SDK sends the current user message and a small set of context flags and counts to Google when enabled. Obvious email, long identifier and phone patterns are masked. Avoid typing private information. Prior messages, saved delivery details, tool output, approval IDs and cookies stay outside the prompt. Conversation text and state are retained in PostgreSQL and the latest 40 messages are loaded after refresh. Per-turn usage is stored on assistant messages. Optionally set GENIE_INPUT_USD_PER_MILLION and GENIE_OUTPUT_USD_PER_MILLION to your provider rates. Estimated USD is (input tokens × input rate + output tokens × output rate) / 1,000,000. Missing rates or usage mean cost is unknown. Cached pricing and provider discounts are not modeled.

## Try a conversation

1. Ask “Something spicy and vegetarian under ₹300.” Eligibility varies by city and opening hours. Spicy means levels 4–5, mild means 0–2. Budgets are inclusive total caps in rupees. Delivery minutes are estimates. Save or select an address for deadline checks.
2. Use “Add it” or “Make it two” for the current suggestion. A requested quantity must fit the whole budget. “Replace the paneer with something less spicy” requires one matching line and a strictly lower spice level at the same restaurant. “Remove the drink” matches common beverage names when unambiguous.
3. “Keep everything under ₹400” explicitly changes the request cap. The saved profile ceiling still applies. “Start over” clears taste and timing preferences while retaining cart, budget and safety constraints.
4. “Show me the final cart” creates a five-minute preview. Review the quantities, destination and total. Use the approval button or “Yes, confirm this order” while that preview is displayed. Over ₹2,000 requires a second distinct approval. “Actually, do not place the order” discards the pending review. It does not cancel an existing purchase.
5. “Where is my food?” tracks the latest simulated order. “Cancel my latest order” requests cancellation before preparation. “Order my usual” suggests the most recent non-cancelled purchase if it had one distinct line. Otherwise Genie asks for clarification.

## Execution and limits

The Vercel AI SDK requests one validated interpret_request function call. The model proposes intent, never executable commerce arguments or permission to place an order. Deterministic code resolves references and issues calls via the official MCP Client and InMemoryTransport connected to the shared SDK server. Session checks run before each tool invocation. The external Streamable HTTP endpoint remains separate. A private location tool reads owned address coordinates. Explicit budget changes can enable a narrowly scoped budget tool. Model output cannot enable approval or cancellation.

Search applies the stored profile and active constraints before ranking. Genie scores up to 50 rating-sorted eligible candidates using 10 × rating, minus 0.4 × estimated minutes, minus price in paise / 5,000, plus 7 for previous purchases and 15 for a taste match. Dish ID breaks ties. Cuisine and requested venue filter the candidates. A no-match response is scoped to this search. Menu data cannot establish cross-contact safety. Natural-language extraction can miss unusual phrasing. Save critical dietary and allergen settings in the profile for deterministic enforcement across every interface.

GET /api/genie/chat returns the current authenticated transcript, state and revision. POST to the same path with Origin, X-CraveOS set to 1, session cookie and JSON containing text and revision. Supply addressId when needed and previewId only for the currently displayed preview. Responses stream newline-delimited JSON events for phase, mode, tool, text, error and done. Text is assembled from validated results. Tool names are public activity indicators. Raw provider messages, arguments and reasoning are excluded. A competing or stale revision returns 409. Reload before resubmitting.

Each turn claims a 45-second PostgreSQL lease. The turn has a 25-second abort signal, one model step with a 9-second deadline and one safe provider retry. The MCP budget is 18 attempts with 4.5-second call timeouts and one retry for read transport failures. Mutations are never automatically replayed. Closing the stream requests cancellation. A committed cart mutation or order cannot be undone by disconnecting. Check the current cart and history after interruption. Conversation persistence and commerce commits are independent. If the response is lost, the same successful confirmation cannot create a second order.

## Verification

Use TEST_DATABASE_URL pointing at a dedicated migrated PostgreSQL test database, TEST_DATASET=1 and the downloaded archive. Run `pnpm exec vitest run apps/server/src/modules/agent`. For the browser run `pnpm build` followed by `pnpm exec playwright test tests/e2e/genie.spec.ts`. Browser tests use synthetic test rows to hold opening hours constant. Model tests use explicitly constructed provider responses to exercise SDK parsing, usage, errors and cancellation. These tests do not measure live Gemini accuracy.
