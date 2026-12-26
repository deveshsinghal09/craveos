import { it, expect, vi, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { provider } from "./supabase.js";
import { fixture } from "../../test-db.js";

function configure() {
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  for (const flag of ["EMAIL", "GOOGLE"]) vi.stubEnv("SUPABASE_" + flag, "true");
  return provider("https://app.example")!;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("requires a browser verifier and generates a fresh Google PKCE challenge", async () => {
  const auth = configure();
  const a = auth.google();
  expect(a.redirect).not.toContain(a.verifier);
  expect(new URL(a.redirect).searchParams.get("code_challenge")).not.toEqual(
    new URL(auth.google().redirect).searchParams.get("code_challenge"),
  );
  await expect(auth.verify({ code: "unbound" })).rejects.toMatchObject({ statusCode: 401 });
});
it("rejects phone requests and client-supplied identities", async () => {
  const auth = configure();
  const fetcher = vi.fn().mockResolvedValue(
    Response.json({
      access_token: "test",
      user: { id: randomUUID(), email_confirmed_at: "confirmed" },
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const attempt = { destination: { phone: "+919000000000" }, token: "123456" };
  await expect(
    auth.verify({
      destination: { email: "test@example.org" },
      token: "123456",
      userId: randomUUID(),
    }),
  ).rejects.toThrow();
  await expect(auth.send(attempt.destination)).rejects.toThrow();
  await expect(auth.verify(attempt)).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});
it.runIf(process.env.TEST_DATABASE_URL)(
  "exchanges a stubbed verified identity for a single-use onboarding ticket and a real session",
  async () => {
    configure();
    const { app, pool, headers } = await fixture();
    const id = randomUUID();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ access_token: "test", user: { id, email_confirmed_at: "confirmed" } }),
      ),
    );
    const post = (endpoint: string, payload: Record<string, unknown>, cookie = "") =>
      app.inject({
        method: "POST",
        url: "/api/auth/" + endpoint,
        headers: { ...headers, cookie },
        payload,
      });
    try {
      const proof = { destination: { email: "diner@example.org" }, token: "123456" };
      const result = await post("verify", proof);
      expect(result.json()).toEqual({ setup: true });
      const ticket = result.cookies.find((c) => c.name.endsWith("-setup") && c.value)!;
      const cookie = ticket.name + "=" + ticket.value;
      const profile = { displayName: "Test", city: "Pune", diet: "veg" };
      const finished = await post("finish", profile, cookie);
      expect(finished.statusCode).toBe(200);
      expect((await post("finish", profile, cookie)).statusCode).toBe(401);
      const login = await post("verify", proof);
      expect(login.json()).toEqual({ setup: false });
      const session = login.cookies.find((c) => c.name === "__Host-craveos")!;
      expect(
        (
          await app.inject({
            url: "/api/profile",
            headers: { cookie: session.name + "=" + session.value },
          })
        ).statusCode,
      ).toBe(200);
    } finally {
      await pool.query("DELETE FROM users WHERE supabase_identity=$1", [
        "https://example.supabase.co/" + id,
      ]);
      await app.close();
    }
  },
);

it("binds email links to the originating browser without enabling Google", async () => {
  configure();
  vi.stubEnv("SUPABASE_GOOGLE", "false");
  const auth = provider("https://app.example")!;
  const id = randomUUID();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(
      Response.json({ access_token: "test", user: { id, email_confirmed_at: "confirmed" } }),
    );
  vi.stubGlobal("fetch", fetcher);
  const verifier = await auth.send({ email: "diner@example.org" });
  expect(verifier).toBeTruthy();
  expect(fetcher.mock.calls[0]?.[1].body).not.toContain(verifier);
  expect(() => auth.google()).toThrow();
  await expect(auth.verify({ code: "test" }, verifier)).resolves.toBe(
    "https://example.supabase.co/" + id,
  );
});

it("detects enabled providers once per window and hides them if settings fail", async () => {
  configure();
  vi.stubEnv("SUPABASE_GOOGLE", "auto");

  const auth = provider("https://app.example")!;
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ external: { google: true, phone: false } }))
    .mockResolvedValueOnce(Response.json({ external: { google: true, phone: true } }))
    .mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  vi.useFakeTimers();
  try {
    await Promise.all([auth.refresh(), auth.refresh()]);
    await auth.refresh();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(auth.methods).toEqual({ google: true, email: true });
    vi.advanceTimersByTime(31000);
    await auth.refresh();
    expect(auth.methods).toEqual({ google: true, email: true });
    vi.advanceTimersByTime(31000);
    await auth.refresh();
    expect(auth.methods).toEqual({ google: false, email: true });
  } finally {
    vi.useRealTimers();
  }
});
