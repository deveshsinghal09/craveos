import type { FastifyInstance, FastifyRequest } from "fastify";
import { dictationRoutes } from "./dictation.js";
import { randomUUID } from "node:crypto";
import { PassThrough } from "node:stream";
import type { Pool } from "pg";
import { transaction } from "@craveos/database";
import {
  conversation,
  message,
  transcript,
  type StreamEvent,
  type Message,
  type Conversation,
} from "@craveos/contracts";
import { actor } from "../authentication/session.js";
import { reject, type Settings } from "../policies/commerce.js";
import { policyCode, connectGenie } from "./connection.js";
import { authority, run } from "./engine.js";
import { normalize, localReply } from "./language.js";
import { command, understand, type ModelConfig, type Usage, type Intent } from "./intent.js";

type RecordRow = { id: string; revision: number; state: unknown };
async function active(pool: Pool, user: string) {
  await pool.query(
    "INSERT INTO conversation_sessions(user_id,genie) VALUES($1,true) ON CONFLICT(user_id) WHERE genie DO NOTHING",
    [user],
  );
  return (
    await pool.query<RecordRow>(
      "SELECT id,state,revision FROM conversation_sessions WHERE user_id=$1 AND genie",
      [user],
    )
  ).rows[0]!;
}
async function save(
  pool: Pool,
  user: string,
  lease: string,
  input: Message,
  state: Conversation,
  reply: string,
  usage: Usage,
) {
  return transaction(pool, async (c) => {
    const updated =
      (
        await c.query<{ id: string; revision: number }>(
          "UPDATE conversation_sessions SET state=$1,revision=revision+1,lease=NULL,lease_until=NULL WHERE user_id=$2 AND lease=$3 AND genie RETURNING id,revision",
          [conversation.parse(state), user, lease],
        )
      ).rows[0] ?? reject("STALE_CONVERSATION");
    await c.query(
      "INSERT INTO conversation_messages(session_id,role,content,usage) VALUES($1,'user',$2,NULL),($1,'assistant',$3,$4)",
      [updated.id, input.text, reply, usage],
    );
    return updated.revision;
  });
}
const feedback: Record<string, string> = {
  BUDGET_EXCEEDED: "That would exceed your spending limit. Would you like a smaller quantity?",
  CONSTRAINT_CONFLICT:
    "A cart item no longer fits the active restrictions. Which item should we remove?",
  INTERRUPTED: "The request stopped. Check your cart and latest order before trying again.",
  DIET_OR_ALLERGEN_CONFLICT:
    "That item conflicts with your dietary or allergen settings. Which alternative should I look for?",
  PREVIEW_CHANGED: "Your preview changed. Please review the cart again.",
  PRICE_CHANGED: "A price changed. Update that item and review the new total.",
  STALE_CART: "Your cart changed. Review it again before approving.",
  CONFIRMATION_EXPIRED: "That preview expired. Review the cart for a fresh one.",
  RESTAURANT_CLOSED: "The restaurant is closed. Which other restaurant should I check?",
  CANCELLATION_CLOSED: "The cancellation window closed. You can still track delivery.",
};
type Turn = {
  pool: Pool;
  settings: Settings;
  secure: boolean;
  config: ModelConfig;
  req: FastifyRequest;
  user: string;
  lease: string;
  row: RecordRow;
  input: Message;
  signal: AbortSignal;
  send: (event: StreamEvent) => void;
};
async function respond({
  pool,
  settings,
  secure,
  config,
  req,
  user,
  lease,
  row,
  input,
  signal,
  send,
}: Turn) {
  const start = performance.now();
  let reported = false;
  const state = conversation.parse(row.state);
  let usage: Usage = { mode: "command" },
    answer: string;
  send({ type: "phase", phase: "UNDERSTANDING" });
  try {
    const turn = { ...input, text: normalize(input.text) };
    let plan: Intent = { action: "clarify" };
    if (!command(turn.text)) {
      const result = await understand(turn.text, state, config, signal);
      plan = result.plan;
      usage = result.usage;
    }
    send({ type: "mode", mode: usage.mode });
    const bridge = await connectGenie(
      pool,
      settings,
      req,
      secure,
      row.id,
      authority(state, turn, plan),
      signal,
      (name) => send({ type: "tool", name }),
      (e) => {
        if (e.status === "policy_rejected") reported = true;
        send(e);
      },
    );
    try {
      if (bridge.user !== user) reject("SESSION_CHANGED");
      answer = await run(state, turn, plan, bridge.call, (phase) => send({ type: "phase", phase }));
    } finally {
      await bridge.close();
    }
  } catch (err) {
    const code = signal.aborted
      ? "INTERRUPTED"
      : ((err as { publicCode?: string })?.publicCode ?? "TURN_FAILED");
    state.phase = "FAILED";
    delete state.choice;
    delete state.pending;
    if (!reported && policyCode(code))
      send({
        type: "activity",
        call: 0,
        name: "Crave Shield",
        status: "policy_rejected",
        summary: code,
        args: {},
        durationMs: Math.round(performance.now() - start),
      });
    send({ type: "error", code });
    answer =
      feedback[code] ??
      "I couldn’t finish that request. Check your cart or latest order before trying again.";
  }
  answer = localReply(input.text, answer);
  const revision = await save(pool, user, lease, input, state, answer, usage);
  for (const delta of answer.match(/.{1,18}(?:\s|$)|\S+\s*/gu) ?? [answer]) {
    if (signal.aborted) break;
    send({ type: "text", delta });
    await new Promise((resolve) => setTimeout(resolve, 22));
  }
  send({ type: "done", state, revision });
}
export function genieRoutes(
  app: FastifyInstance,
  pool: Pool,
  secure: boolean,
  settings: Settings,
  config: ModelConfig,
) {
  dictationRoutes(app, pool, secure, config);
  const path = "/api/genie/chat";
  app.get(path, async (req) => {
    const user = await actor(pool, req, secure);
    const row = await active(pool, user);
    const messages = (
      await pool.query(
        "SELECT role,content FROM conversation_messages WHERE session_id=$1 AND role IN ('user','assistant') ORDER BY id DESC LIMIT 40",
        [row.id],
      )
    ).rows.reverse();
    return transcript.parse({ ...row, messages });
  });
  app.post(
    path,
    { bodyLimit: 8192, config: { rateLimit: { max: 40, timeWindow: 60000 } } },
    async (req, reply) => {
      const user = await actor(pool, req, secure);
      const input = message.parse(req.body);
      const row = await active(pool, user);
      const lease = randomUUID();
      if (row.revision !== input.revision) reject("STALE_CONVERSATION");
      const claimed = await pool.query(
        "UPDATE conversation_sessions SET lease=$1,lease_until=now()+interval '45 seconds' WHERE id=$2 AND user_id=$3 AND revision=$4 AND (lease IS NULL OR lease_until<now())",
        [lease, row.id, user, input.revision],
      );
      if (!claimed.rowCount) reject("STALE_CONVERSATION");
      const stream = new PassThrough();
      const controller = new AbortController();
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]);
      reply.raw.once("close", () => {
        if (!reply.raw.writableFinished) controller.abort();
      });
      const send = (e: StreamEvent) => {
        if (!stream.destroyed) stream.write(JSON.stringify(e) + "\n");
      };
      reply.header("X-Accel-Buffering", "no").type("application/x-ndjson; charset=utf-8");
      void respond({ pool, user, secure, config, req, settings, lease, row, input, signal, send })
        .catch(async () => {
          send({ type: "error", code: "SAVE_FAILED" });
          await pool
            .query(
              "UPDATE conversation_sessions SET lease=NULL,lease_until=NULL WHERE user_id=$1 AND lease=$2",
              [user, lease],
            )
            .catch(() => req.log.error("Genie lease release failed"));
        })
        .finally(() => stream.end());
      return reply.send(stream);
    },
  );
}
