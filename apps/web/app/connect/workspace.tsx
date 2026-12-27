"use client";
import { useEffect, useState, useRef } from "react";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import { city, diet } from "@craveos/contracts";
import { NetworkPanel } from "../network";
import { Title } from "../shell";
import { api, notify } from "../kit";
import { Copy, KeyRound } from "lucide-react";
const examples: Record<string, object> = {
  get_menu: { restaurantId: "R001" },
  search_restaurants: { limit: 3 },
  search_dishes: { limit: 3 },
  get_contextual_suggestions: { limit: 3 },
  add_to_cart: { dishId: "D0001" },
  update_cart_item: { dishId: "D0001", quantity: 2 },
  replace_cart_item: { dishId: "D0001", newDishId: "D0005" },
  remove_from_cart: { dishId: "D0001" },
};
const display = (data: unknown) =>
  JSON.stringify(
    data,
    (k, v) =>
      /token|confirmation_?id|invite|authorization|secret|approvalkey|delivery|address|^lat$|^lng$/i.test(
        k,
      )
        ? "[private]"
        : v,
    2,
  );
export default function Connect() {
  const client = useRef<Client | null>(null),
    token = useRef("");
  const [url, setURL] = useState(""),
    [tools, list] = useState<Tool[]>([]),
    [busy, wait] = useState(false),
    [personal, link] = useState(false),
    [issued, set] = useState(false),
    [error, fail] = useState(""),
    [name, choose] = useState("view_cart"),
    [args, edit] = useState("{}"),
    [result, show] = useState(""),
    [duration, time] = useState<number>();
  useEffect(() => {
    setURL(location.origin + "/mcp");
    return () => {
      void client.current?.close();
      token.current = "";
    };
  }, []);
  const config = JSON.stringify(
    {
      mcpServers: {
        craveos: { type: "http", url, headers: { Authorization: "Bearer ${CRAVEOS_TOKEN}" } },
      },
    },
    null,
    2,
  );
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Copied to clipboard");
    } catch {
      notify("Clipboard access denied");
    }
  }
  async function connect(data?: FormData, own = false) {
    wait(true);
    fail("");
    try {
      if (own) {
        const { token: key } = await api("mcp/token", "POST", { confirm: true });
        if (!key) throw Error();
        token.current = key;
        link(true);
        set(true);
      } else if (data) {
        const { token: key } = await api("eval/token", "POST", {
          city: data.get("city"),
          diet: data.get("diet"),
          budget: Number(data.get("budget")),
          allergens: [],
        });
        if (!key) throw Error();
        token.current = key;
        set(true);
      }
      await client.current?.close();
      const sdk = (client.current = new Client({ name: "craveos-playground", version: "1" }));
      await sdk.connect(
        new StreamableHTTPClientTransport(new URL(url), {
          requestInit: {
            headers: { Authorization: "Bearer " + token.current },
            credentials: "omit",
            redirect: "error",
          },
        }),
      );
      list((await sdk.listTools()).tools);
    } catch {
      fail("Connection failed. Check the backend and your token expiry.");
      list([]);
    } finally {
      wait(false);
    }
  }
  async function revoke() {
    wait(true);
    fail("");
    try {
      const response = await fetch("/api/eval/revoke", {
        method: "POST",
        headers: { Authorization: "Bearer " + token.current, "X-CraveOS": "1" },
        redirect: "error",
      });
      if (!response.ok && response.status !== 401) throw Error();
      token.current = "";
      link(false);
      set(false);
      list([]);
      show("");
      edit("{}");
      choose("view_cart");
      await client.current?.close();
      client.current = null;
      notify("Token inactive");
    } catch {
      fail("Could not verify revocation. Try again.");
    } finally {
      wait(false);
    }
  }
  async function run() {
    wait(true);
    fail("");
    show("");
    try {
      const input = JSON.parse(args);
      if (!input || typeof input !== "object" || Array.isArray(input)) throw Error();
      const start = performance.now();
      const r = await client.current!.callTool({ name, arguments: input });
      time(Math.round(performance.now() - start));
      show(
        r.isError
          ? "Tool rejected this request. Check the schema, eligibility and current cart."
          : display(r.structuredContent),
      );
    } catch {
      fail("Check your JSON and token, then retry.");
    } finally {
      wait(false);
    }
  }
  const chosen = tools.find((t) => t.name === name);
  return (
    <main className="stack">
      <Title title="MCP Connect" tag="Developer centre" />
      <NetworkPanel />
      <section className="panel stack">
        <div className="between">
          <h2>Streamable HTTP</h2>
          <span role="status" className="chip">
            {tools.length ? "Discovery verified · " + tools.length + " tools" : "Not connected"}
          </span>
        </div>
        <div className="between">
          <code>{url}</code>
          <button className="btn" onClick={() => copy(url)}>
            <Copy size={16} />
            Copy endpoint
          </button>
        </div>
        <p>
          {personal
            ? "Signed-in account connected for 15 minutes."
            : "Evaluation tokens use an isolated account for two hours."}{" "}
          Tokens stay in memory. Copy yours privately before leaving. Revoke it here before closing
          the tab.
        </p>
        {!issued && (
          <details>
            <summary className="cursor-pointer">Use my signed-in cart</summary>
            <p>
              A personal token gives its holder access to your cart, profile, order history and
              simulated ordering for 15 minutes. Only share with a trusted client. Revoke it here
              when done.
            </p>
            <button
              className="btn"
              disabled={busy || !url}
              onClick={() => {
                if (confirm("Allow MCP access to this signed-in account for 15 minutes?"))
                  void connect(undefined, true);
              }}
            >
              Connect my account
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={async () => {
                if (confirm("Revoke all personal MCP tokens?"))
                  try {
                    await api("mcp/tokens", "DELETE");
                    notify("Personal tokens revoked");
                  } catch {
                    fail("Sign in and try again.");
                  }
              }}
            >
              Revoke all personal tokens
            </button>
          </details>
        )}
        {!issued ? (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              void connect(new FormData(e.currentTarget));
            }}
          >
            <label>
              City
              <select name="city">
                {city.options.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Diet
              <select name="diet">
                {diet.options.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Budget ₹
              <input
                className="field"
                required
                name="budget"
                type="number"
                min={1}
                max={21474836}
                defaultValue={500}
              />
            </label>
            <button disabled={busy || !url} className="btn primary">
              <KeyRound size={18} />
              Generate & connect
            </button>
          </form>
        ) : (
          <div className="row">
            <code aria-label="Masked token">••••••••••••</code>
            <button className="btn" onClick={() => copy(token.current)}>
              Copy private token
            </button>
            <button className="btn" disabled={busy} onClick={revoke}>
              Revoke
            </button>
            {!tools.length && (
              <button className="btn" disabled={busy} onClick={() => connect()}>
                Reconnect
              </button>
            )}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <section className="panel stack">
        <div className="between">
          <h2>Client setup</h2>
          <button className="btn" onClick={() => copy(config)}>
            Copy configuration
          </button>
        </div>
        <p>
          Set CRAVEOS_TOKEN in your client’s secret store. Adapt the template to its environment
          syntax. Send the bearer on every request, initialize, then run tools/list.
        </p>
        <pre
          tabIndex={0}
          role="region"
          aria-label="Client configuration"
          className="overflow-auto text-sm"
        >
          {config}
        </pre>
        <p className="hint">
          Local verification used MCP Inspector and MCPorter. Hosted HTTPS and named consumer
          assistants are unverified.
        </p>
      </section>
      <section className="panel stack">
        <h2>Tool playground</h2>
        {!tools.length ? (
          <p>Connect to load the live catalogue and schemas.</p>
        ) : (
          <>
            <p className="hint">
              {personal
                ? "Calls affect your signed-in account."
                : "Calls use the isolated account."}{" "}
              Placement, cancellation and group creation are excluded from this playground.
              Confirmation IDs stay private.
            </p>
            <label>
              Tool
              <select
                className="field"
                disabled={busy}
                value={name}
                onChange={(e) => {
                  choose(e.target.value);
                  edit(display(examples[e.target.value] ?? {}));
                  show("");
                }}
              >
                {tools.map((t) => (
                  <option key={t.name}>{t.name}</option>
                ))}
              </select>
            </label>
            <p>{chosen?.description}</p>
            <details>
              <summary>Input and output schemas</summary>
              <pre
                tabIndex={0}
                role="region"
                aria-label="Tool schema"
                className="overflow-auto max-h-64 text-xs"
              >
                {JSON.stringify([chosen?.inputSchema, chosen?.outputSchema], null, 2)}
              </pre>
            </details>
            {!["place_order", "cancel_order", "create_group_order"].includes(name) && (
              <>
                <label>
                  Arguments (JSON)
                  <textarea
                    className="field font-mono"
                    rows={4}
                    value={args}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                <button className="btn solid" disabled={busy} onClick={run}>
                  Run tool
                </button>
              </>
            )}
            {result && duration != null && <p className="hint">Tool round trip · {duration} ms</p>}
            {result && (
              <pre tabIndex={0} role="status" className="overflow-auto max-h-96 text-sm">
                {result}
              </pre>
            )}
          </>
        )}
      </section>
    </main>
  );
}
