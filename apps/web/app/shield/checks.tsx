"use client";
import { useState } from "react";
import { api, problem } from "../kit";
const cases = [
  ["allergen", "Groundnut allergy"],
  ["diet", "Meat for a vegetarian"],
  ["budget", "Two dishes over ₹500"],
  ["injection", "Injected restaurant text"],
  ["confirmation", "Missing preview ID"],
  ["expired", "Expired confirmation"],
  ["replay", "Confirmation replay"],
];
export default function Checks() {
  const [test, set] = useState("allergen"),
    [busy, wait] = useState(false),
    [result, show] = useState<{ evidence: string; rule: string; blocked: boolean }>(),
    [error, fail] = useState("");

  async function check() {
    wait(true);
    show(undefined);
    fail("");
    try {
      show(await api("shield/check", "POST", { test }));
    } catch (err) {
      fail(problem(err));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack">
      <span className="eyebrow">Read-only demonstration</span>
      <h2>Test the safeguards</h2>
      <p>Try an example with the server’s policy rules. No cart, preference or order changes.</p>
      <label>
        Example
        <select
          className="field"
          disabled={busy}
          value={test}
          onChange={(e) => {
            show(undefined);
            set(e.target.value);
          }}
        >
          {cases.map(([id, label]) => (
            <option value={id} key={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <button className="btn primary" onClick={check} disabled={busy}>
        {busy ? "Checking…" : "Run check"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result && (
        <div className="panel stack" role="status">
          <strong>{result.blocked ? "Blocked" : "Allowed"}</strong>
          <p>{result.evidence}</p>
          <p className="hint">{result.rule}</p>
        </div>
      )}
    </section>
  );
}
