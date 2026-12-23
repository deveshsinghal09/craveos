"use client";
import { latestEvaluation as latest } from "@craveos/contracts";

import { Title } from "../shell";
import { Wait, useData } from "../kit";
import { ChartNoAxesCombined } from "lucide-react";
type Run = { id: string; dataset_version: string; started_at: string; completed_at: string | null };

export default function Evaluations() {
  const result = useData("evaluations/latest", (v) => latest.parse(v));
  const run = result.value?.report,
    s = run?.summary;
  const fmt = (n: number | null, unit = "") =>
    n == null ? "Unavailable" : Number(n.toFixed(2)) + unit;
  const { value, error, reload } = useData("evaluations", (v) => v as Run[]);
  return (
    <main>
      <Title title="Agent evaluations" tag="Measured runs">
        <button
          className="btn"
          onClick={() => {
            reload();
            result.reload();
          }}
        >
          Refresh
        </button>
      </Title>
      {result.error || !result.value ? (
        <Wait error={result.error} />
      ) : run && s ? (
        <section className="stack">
          <article className="panel stack">
            <h2>Official intents · {run.meta.model}</h2>
            <p>
              {new Date(run.meta.started).toLocaleString()} · {run.meta.commit.slice(0, 8)}{" "}
              {run.meta.dirty ? "(local edits)" : ""} · {run.meta.environment}
            </p>
            <h2>
              {fmt(s.taskSuccess, "%")} overall · {s.passed}/{s.attempted} passed
            </h2>
            <p>
              Model interpreted {s.modelCases} first turns · {fmt(s.modelTaskSuccess, "%")} success
              on those cases
            </p>
            <p>
              Observed {s.observed}/40 · {s.violationCount} constraint violations ·{" "}
              {fmt(s.violationRate, "%")} of observed cases affected
            </p>
            <p>
              Average {fmt(s.meanCalls)} tool calls · {fmt(s.meanMs, " ms")} mean ·{" "}
              {fmt(s.medianMs, " ms")} median · {fmt(s.p95Ms, " ms")} P95
            </p>
            <p>
              Tokens in {fmt(s.inputTokens)} · out {fmt(s.outputTokens)} · Estimated API cost{" "}
              {fmt(s.estimatedUsd, " USD")} · Local hardware excluded
            </p>
          </article>
          <article className="panel stack">
            <h2>Case details</h2>
            {run.cases.map((c) => (
              <details key={c.id}>
                <summary>
                  #{c.id} · {c.mode} · {c.ms} ms ·{" "}
                  {c.violations.length ? "Violation" : c.failures.length ? "Failed" : "Passed"}
                </summary>
                <p>
                  {[...c.failures, ...c.violations].join(", ").replaceAll("_", " ") ||
                    "All evaluated checks passed"}
                </p>
              </details>
            ))}
          </article>
        </section>
      ) : null}
      {!value || error ? (
        <Wait error={error} />
      ) : !value.length && !run && result.value ? (
        <section className="panel stack">
          <ChartNoAxesCombined size={34} />
          <h2>Evaluation pending</h2>
          <p>
            No agent runs are recorded. Scores will appear only when measured results are available.
          </p>
          <p className="hint">
            Engineering tests and delivery simulations do not count as agent evaluations.
          </p>
        </section>
      ) : (
        value.map((r) => (
          <article className="panel stack" key={r.id}>
            <h2>{r.dataset_version}</h2>
            <p>{new Date(r.started_at).toLocaleString()}</p>
            <p>
              {r.completed_at
                ? "Completed in " +
                  (Date.parse(r.completed_at) - Date.parse(r.started_at)) / 1000 +
                  " seconds"
                : "Completion pending"}
            </p>
          </article>
        ))
      )}
    </main>
  );
}
