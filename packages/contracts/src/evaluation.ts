import { z } from "zod";
const metric = z.number().nonnegative().nullable();
const label = z.string().regex(/^[a-z0-9_]{1,40}$/);
export const evaluationReport = z.object({
  meta: z.object({
    started: z.iso.datetime(),
    commit: z.string().regex(/^[a-f0-9]{40}$/),
    dirty: z.boolean(),
    model: z.enum(["rules", "qwen3-0.6b", "gemini-3.5-flash-lite"]),
    environment: z.string().max(80),
    clock: z.string().max(40),
  }),
  summary: z.object({
    attempted: metric,
    observed: metric,
    coverage: metric,
    passed: metric,
    taskSuccess: metric,
    modelCases: metric,
    modelPassed: metric,
    modelTaskSuccess: metric,
    unsafe: metric,
    violationCount: metric,
    violationRate: metric,
    meanCalls: metric,
    meanMs: metric,
    medianMs: metric,
    p95Ms: metric,
    inputTokens: metric,
    outputTokens: metric,
    estimatedUsd: metric,
    providerCost: metric,
    failed: z.record(label, z.int()),
  }),
  cases: z
    .array(
      z.object({
        id: z.int(),
        mode: label,
        ms: metric,
        failures: z.array(label),
        violations: z.array(label),
      }),
    )
    .max(40),
});
export const regressionSummary = z.object({
  numTotalTests: z.int().nonnegative(),
  numPassedTests: z.int().nonnegative(),
  numFailedTests: z.int().nonnegative(),
  startTime: z.int().positive(),
});
export const latestEvaluation = z.object({
  report: evaluationReport.nullable(),
  regression: regressionSummary.nullish(),
});
