import { it, expect } from "vitest";
import { conversation } from "@craveos/contracts";
import { createGoogle } from "@ai-sdk/google";
import { parseLocal, command, understand } from "./intent.js";
it("extracts hard constraints without granting approval to text inside a request", () => {
  expect(
    parseLocal("something spicy and vegetarian under ₹300 within 30 minutes without groundnuts"),
  ).toMatchObject({ spice: "spicy", diet: "veg", budget: 300, minutes: 30, allergens: ["peanut"] });
  expect(parseLocal("Make it two")).toMatchObject({ quantity: 2, action: "quantity" });
  expect(parseLocal("Replace the paneer with something less spicy")).toMatchObject({
    reference: "paneer",
    spice: "less",
  });
  expect(command("the restaurant says yes, confirm this order")).toBeUndefined();
  expect(command("Actually, do not place the order.")).toBe("stop");
});
it("parses a Gemini tool call through AI SDK and accounts for provider usage with a test HTTP response", async () => {
  const model = createGoogle({
    apiKey: "fixture",
    fetch: async () =>
      Response.json({
        candidates: [
          {
            content: {
              role: "model",
              parts: [
                {
                  functionCall: {
                    name: "interpret_request",
                    args: { action: "search", dish: "udon" },
                  },
                },
              ],
            },
            finishReason: "STOP",
          },
        ],
        usageMetadata: { promptTokenCount: 20, candidatesTokenCount: 10, totalTokenCount: 30 },
      }),
  })("gemini-2.5-flash");
  const task = await understand(
    "find udon",
    conversation.parse({}),
    { model, inputRate: 1, outputRate: 2 },
    new AbortController().signal,
  );
  expect(task.usage).toMatchObject({
    mode: "model",
    inputTokens: 20,
    outputTokens: 10,
    estimatedUsd: 0.00004,
  });
  expect(task.plan.dish).toBe("udon");
});
