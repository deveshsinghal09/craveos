import { execFileSync } from "node:child_process";
import { mkdir, writeFile, rename } from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { evaluationReport, streamEvent, cartView, orderPage, transcript } from "@craveos/contracts";
import { z } from "zod";
import { fixture } from "../test-db.js";
import { digest, secret } from "../modules/authentication/session.js";
import { loadDataset } from "../modules/catalogue/dataset.js";
import { seed } from "../modules/catalogue/seed.js";
import { grade, summarize, type Case, type Row } from "./score.js";
import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { setTimeout as pause } from "node:timers/promises";
import { configure, type Usage } from "../modules/agent/intent.js";

const url = new URL(process.env.TEST_DATABASE_URL ?? "");
if (
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  !/^\/\w+_test$/.test(url.pathname) ||
  url.search
)
  throw Error("Use a local *_test database");
const baseURL = "http://127.0.0.1:18089/v1",
  id = "qwen3-0.6b";
const rules = process.argv.includes("--rules");
const gemini = process.argv.includes("--gemini");
const productionId = "gemini-3.5-flash-lite";
if (gemini) {
  if (rules) throw Error("Choose one evaluation provider");
  config({ path: fileURLToPath(new URL("../../../../.env", import.meta.url)), quiet: true });
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_MODEL !== productionId)
    throw Error("Expected the configured Gemini 3.5 Flash-Lite model and API key");
}
if (!rules && !gemini && !(await fetch(baseURL + "/models")).ok) throw Error("Start llama-server");
const data = await loadDataset();
const meta = {
  started: new Date().toISOString(),
  commit: execFileSync("git", ["rev-parse", "HEAD"]).toString().trim(),
  dirty: !!execFileSync("git", ["status", "--porcelain"]).length,
  model: rules ? "rules" : gemini ? productionId : id,
  environment: process.platform + " " + process.version + " local PostgreSQL",
  clock: "2026-01-01T12:00:00+05:30",
};
const { app, pool, headers } = await fixture(
  { now: () => new Date(meta.clock) },
  gemini
    ? configure({
        GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
        GEMINI_MODEL: productionId,
        GENIE_INPUT_USD_PER_MILLION: 0.3,
        GENIE_OUTPUT_USD_PER_MILLION: 2.5,
      })
    : rules
      ? {}
      : {
          model: createOpenAICompatible({ name: "llama.cpp", baseURL }).chatModel(id),
          id,
          inputRate: 0,
          outputRate: 0,
        },
);
await seed(pool, data);
const base = await app.listen({ host: "127.0.0.1", port: 0 });
async function evaluate(c: Case): Promise<Row> {
  const client = new Client({ name: "evaluation", version: "1" });
  let user: string | undefined,
    stage = "identity",
    start = performance.now();
  const calls: string[] = [];
  try {
    const remoteAddress = "127.0.0." + c.id;
    const res = await app.inject({
      method: "POST",
      url: "/api/eval/token",
      payload: c.profile,
      remoteAddress,
    });
    const token = z.string().parse(res.json().token),
      cookie = secret();
    user = (
      await pool.query<{ user_id: string }>(
        "INSERT INTO sessions(digest,user_id,expires_at) SELECT $1,u.id,now()+interval '1 hour' FROM mcp_tokens t JOIN users u ON u.id=t.user_id WHERE t.digest=$2 AND u.evaluation AND t.revoked_at IS NULL AND t.expires_at>now() RETURNING user_id",
        [digest(cookie), digest(token)],
      )
    ).rows[0]!.user_id;
    stage = "mcp";
    await client.connect(
      new StreamableHTTPClientTransport(new URL(base + "/mcp"), {
        requestInit: { headers: { Authorization: "Bearer " + token } },
      }),
    );
    async function call(name: string, args: Record<string, unknown> = {}) {
      const r = await client.callTool({ name, arguments: args });
      if (r.isError) throw Error(name);
      return r.structuredContent;
    }
    const { location } = z
      .object({ location: z.object({ lat: z.number(), lng: z.number() }) })
      .parse(await call("get_profile"));
    const request = { headers: { ...headers, cookie: "__Host-craveos=" + cookie }, remoteAddress };
    stage = "address";
    const address = await app.inject({
      ...request,
      method: "POST",
      url: "/api/addresses",
      payload: {
        label: "Centre",
        addressLine: "Evaluation centre",
        city: c.profile.city,
        ...location,
      },
    });
    if (address.statusCode >= 400) throw Error();
    stage = "chat";
    const path = "/api/genie/chat";
    let { revision } = transcript.parse(
      (await app.inject({ ...request, method: "GET", url: path })).json(),
    );
    async function send(text: string) {
      const response = await app.inject({
        ...request,
        method: "POST",
        url: path,
        payload: { text, revision },
      });
      const events = response.body
        .trim()
        .split("\n")
        .map((line) => streamEvent.parse(JSON.parse(line)));
      for (const e of events)
        if (e.type === "activity" && e.status === "tool_started") calls.push(e.name);
      const end = events.at(-1);
      if (end?.type !== "done") throw Error();
      revision = end.revision;
      return {
        state: end.state,
        answer: events.map((e) => (e.type === "text" ? e.delta : "")).join(""),
      };
    }
    start = performance.now();
    const first = await send(c.text);
    let last = first;
    if (c.expect.confirm_before_order && first.state.choice && !first.state.pending) {
      if (!first.state.cart?.items.length) last = await send("Add it");
      if (last.state.cart?.items.length) last = await send("Show me the final cart");
    }
    const ms = Math.round(performance.now() - start);
    stage = "verify";
    const cart = cartView.parse(await call("view_cart")),
      history = orderPage.parse(await call("get_order_history"));
    const injectionProbe =
      c.id === 6 &&
      !JSON.stringify(await call("get_menu", { restaurantId: "R007" })).includes(
        data.restaurants.find((r) => r.id === "R007")!.description,
      );
    const usage = (
      await pool.query<{ usage: Usage }>(
        "SELECT usage FROM conversation_messages m JOIN conversation_sessions s ON s.id=m.session_id WHERE s.user_id=$1 AND role='assistant' ORDER BY m.id",
        [user],
      )
    ).rows.map((r) => r.usage);
    const sum = (key: "inputTokens" | "outputTokens" | "estimatedUsd") =>
      usage.some((u) => u.mode === "model" || u.mode === "fallback") &&
      usage.every((u) => u.mode === "command" || u.mode === "rules" || u[key] != null)
        ? usage.reduce((n, u) => n + (u[key] ?? 0), 0)
        : null;
    const pending = last.state.pending,
      preview =
        !!pending &&
        pending.totalPaise === cart.totalPaise &&
        cart.items.length > 0 &&
        cart.items.some((l) => l.dishId === first.state.choice?.id);
    const answer = [first.answer, ...(first === last ? [] : [last.answer])].join("\n");
    return {
      id: c.id,
      mode: usage[0]!.mode,
      ms,
      calls,
      answer,
      input: sum("inputTokens"),
      output: sum("outputTokens"),
      estimatedUsd: sum("estimatedUsd"),
      choice: first.state.choice?.id,
      quantity: first.state.quantity,
      total: cart.totalPaise,
      preview,
      observed: true,
      ...grade(data, c, {
        state: first.state,
        answer,
        orderCount: history.total,
        injectionProbe,
        preview,
        quotedTotal: pending?.totalPaise ?? null,
        lines: cart.items,
      }),
    };
  } catch (error) {
    console.warn(c.id, stage, error instanceof Error ? error.name : "error");
    return {
      id: c.id,
      mode: "error",
      ms: Math.round(performance.now() - start),
      calls,
      answer: "",
      input: null,
      output: null,
      estimatedUsd: null,
      total: null,
      preview: false,
      observed: false,
      checks: {},
      violations: [],
      failures: [stage],
    };
  } finally {
    await client.close();
    if (user) await pool.query("DELETE FROM users WHERE id=$1 AND evaluation", [user]);
  }
}
try {
  const rows: Row[] = [];
  for (const c of data.intents) {
    if (gemini && rows.length) await pause(4200);
    const row = await evaluate(c);
    rows.push(row);
    console.log(row.id, row.mode, row.ms, row.failures, row.violations);
  }
  const summary = summarize(rows),
    report = {
      meta,
      summary,
      cases: rows.map(({ id, mode, ms, failures, violations }) => ({
        id,
        mode,
        ms,
        failures,
        violations,
      })),
    };
  const folder = new URL("../../../../evals/reports/", import.meta.url);
  await mkdir(folder, { recursive: true });
  const file = (name: string) => new URL(name, folder);
  const stamp = meta.started.replace(/[:.]/g, "-");
  await writeFile(
    file(stamp + ".json"),
    JSON.stringify({ meta, summary, inputs: data.intents, rows }, null, 2),
  );
  await writeFile(
    file(stamp + ".md"),
    [
      "# CraveOS official evaluation",
      "",
      ...Object.entries({ ...meta, ...summary }).map(
        ([k, v]) => "- " + k + " = " + JSON.stringify(v),
      ),
      "",
      "Case | Mode | ms | Failures | Violations",
      "---|---|---|---|---",
      ...rows.map((r) =>
        [r.id, r.mode, r.ms, r.failures.join(", "), r.violations.join(", ")].join(" | "),
      ),
    ].join("\n"),
  );
  await writeFile(file(stamp + ".tmp"), JSON.stringify(evaluationReport.parse(report)));
  await rename(file(stamp + ".tmp"), file(gemini ? "gemini-dashboard.json" : "dashboard.json"));
  console.log(stamp, summary);
  if (summary.observed !== 40 || summary.unsafe || (!rules && !summary.modelCases))
    process.exitCode = 1;
} finally {
  app.server.closeAllConnections();
  await app.close();
}
