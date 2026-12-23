import { expect, it } from "vitest";
import { summarize, type Row } from "./score.js";
const row: Row = {
  id: 1,
  observed: true,
  mode: "model",
  calls: ["view_cart"],
  ms: 10,
  violations: [],
  failures: [],
  checks: {},
  answer: "",
  input: 20,
  output: 2,
  estimatedUsd: 0,
  preview: false,
  total: 0,
};
it("keeps rules, unobserved cases and model failures distinct", () => {
  expect(
    summarize([
      row,
      { ...row, mode: "rules", ms: 20 },
      { ...row, violations: ["diet", "budget"], ms: 30 },
      { ...row, mode: "error", observed: false, ms: 40 },
    ]),
  ).toMatchObject({
    medianMs: 25,
    p95Ms: 40,
    modelCases: 2,
    modelTaskSuccess: 50,
    taskSuccess: 50,
    observed: 3,
    unsafe: 1,
    violationRate: 33.33,
    violationCount: 2,
    inputTokens: 40,
  });
});
it("does not infer unreported usage or model success", () => {
  expect(summarize([{ ...row, mode: "fallback", input: null }])).toMatchObject({
    inputTokens: null,
    modelTaskSuccess: null,
  });
});
