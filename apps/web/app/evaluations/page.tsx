"use client";
import { Title } from "../shell";
import { Wait, useData } from "../kit";
import { ChartNoAxesCombined } from "lucide-react";
type Run = { id: string; dataset_version: string; started_at: string; completed_at: string | null };
export default function Evaluations() {
  const { value, error, reload } = useData("evaluations", (v) => v as Run[]);
  return (
    <main>
      <Title title="Agent evaluations" tag="Measured runs">
        <button className="btn" onClick={reload}>
          Refresh
        </button>
      </Title>
      {!value || error ? (
        <Wait error={error} />
      ) : !value.length ? (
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
