"use client";
import { latestEvaluation as latest } from "@craveos/contracts";

import { useState } from "react";
import { Title } from "../shell";
import { Wait, useData } from "../kit";
import { ChartNoAxesCombined } from "lucide-react";
type Run = { id: string; dataset_version: string; started_at: string; completed_at: string | null };

export default function Evaluations() {
  const [filter, set] = useState("all");
  const result = useData("evaluations/latest", (v) => latest.parse(v));
  const regression = result.value?.regression,
    run = result.value?.report,
    s = run?.summary;
  const fmt = (n: number | null, unit = "") =>
    n == null ? "Unavailable" : Number(n.toFixed(2)) + unit;
  const { value, error, reload } = useData("evaluations", (v) => v as Run[]);
  return (
    <main>
      <Title title="Evaluation Lab" tag="Measured agent runs">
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
      {regression && (
        <aside className="panel between mb-4">
          <strong>Adversarial regression suite</strong>
          <span>
            {regression.numPassedTests} of {regression.numTotalTests} passed ·{" "}
            {regression.numFailedTests} failed · {new Date(regression.startTime).toLocaleString()}
          </span>
        </aside>
      )}
      {result.error || !result.value ? (
        <Wait error={result.error} />
      ) : run && s ? (
        <section className="stack">
          <article className="panel stack">
            <h2>Official intents · {run.meta.model}</h2>
            <div className="labChart">
              {[
                ["Task success", s.taskSuccess],
                ["Coverage", s.coverage],
                ["Affected by violations", s.violationRate],
              ].map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{typeof value === "number" ? fmt(value, "%") : "Unavailable"}</strong>
                  {typeof value === "number" && (
                    <progress max={100} value={value} aria-label={String(label)} />
                  )}
                </div>
              ))}
            </div>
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
          <article className="panel stack min-w-0">
            <h2>Case details</h2>
            <div className="row">
              <label className="min-w-0 max-w-full">
                Filter cases
                <select
                  className="w-full min-w-0"
                  value={filter}
                  onChange={(e) => set(e.target.value)}
                >
                  <option value="all">All outcomes</option>
                  <option value="passed">Passed</option>
                  <option value="failed">Failed</option>
                  <option value="violations">Violations</option>
                  {Object.entries(s.failed).map(([k, n]) => (
                    <option value={k} key={k}>
                      {k.replaceAll("_", " ")} ({n})
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="caseChart" aria-label="Case latency distribution">
              {run.cases.map((c) => (
                <span
                  key={c.id}
                  title={"#" + c.id + " · " + c.ms + " ms"}
                  style={{
                    height:
                      ((c.ms ?? 0) / Math.max(1, ...run.cases.map((r) => r.ms ?? 0))) * 100 + "%",
                    background:
                      c.failures.length || c.violations.length
                        ? "var(--paprika)"
                        : "var(--emerald)",
                  }}
                />
              ))}
            </div>
            <p className="hint">
              Latency in case order · orange bars indicate failures. Expand a case for details.
            </p>
            {run.cases
              .filter(
                (c) =>
                  filter === "all" ||
                  (filter === "passed" && !c.failures.length && !c.violations.length) ||
                  (filter === "failed" && (c.failures.length || c.violations.length)) ||
                  (filter === "violations" && c.violations.length) ||
                  [...c.failures, ...c.violations].includes(filter),
              )
              .map((c) => (
                <details className="caseRow" key={c.id}>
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
