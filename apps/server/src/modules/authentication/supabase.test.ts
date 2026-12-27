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

it.runIf(process.env.TEST_DATABASE_URL)(
  "requires verified email before password registration and consumes recovery proof only once",
  async () => {
    configure();
    const { app, pool, headers } = await fixture();
    const email = randomUUID() + "@example.org",
      password = randomUUID(),
      replacement = randomUUID();
    const signup = { email, password, city: "Pune", diet: "veg", displayName: "Diner" };
    const post = (path: string, payload: object, cookie = "") =>
      app.inject({
        method: "POST",
        url: "/api/auth/" + path,
        headers: { ...headers, cookie },
        payload,
      });
    const cookieOf = (result: Awaited<ReturnType<typeof post>>, suffix: string) => {
      const c = result.cookies.find((c) => c.name.endsWith(suffix) && c.value)!;
      expect(c.httpOnly).toBe(true);
      return c.name + "=" + c.value;
    };
    const api = vi.fn(async (url: string, init: RequestInit) => {
      if (url.includes("/otp?")) return Response.json({});
      const data = JSON.parse(String(init.body));
      if (data.token === "000000") return Response.json({}, { status: 400 });
      return Response.json({
        access_token: "fixture",
        user: { id: randomUUID(), email, email_confirmed_at: "verified" },
      });
    });
    vi.stubGlobal("fetch", api);
    try {
      const started = await post("signup", signup);
      expect(started.statusCode).toBe(202);
      expect(started.json()).toEqual({ verificationRequired: true });
      expect((await pool.query("SELECT id FROM users WHERE email=$1", [email])).rowCount).toBe(0);
      expect((await post("login", { email, password })).statusCode).toBe(401);
      const challenge = cookieOf(started, "-pkce");
      const attempt = { destination: { email }, token: "123456" };
      expect((await post("verify", { ...attempt, token: "000000" }, challenge)).statusCode).toBe(
        401,
      );
      const proof = await post("verify", attempt, challenge);
      expect(proof.json()).toEqual({ verifiedEmail: email });
      const grant = cookieOf(proof, "-registration");
      expect(
        (await post("signup", { ...signup, email: "unrelated@example.org" }, grant)).statusCode,
      ).toBe(202);
      const created = await post("signup", signup, grant);
      expect(created.statusCode).toBe(201);
      const session = cookieOf(created, "-craveos");
      expect((await post("signup", signup, grant)).statusCode).toBe(202);
      const recovery = await post("forgot-password", { email });
      const verified = await post("verify", { code: "fixture-link" }, cookieOf(recovery, "-pkce"));
      expect(verified.json()).toEqual({ reset: true });
      const reset = cookieOf(verified, "-reset");
      expect((await post("reset-password", { password: replacement })).statusCode).toBe(401);
      expect((await post("reset-password", { password: replacement }, reset)).statusCode).toBe(204);
      expect((await post("reset-password", { password }, reset)).statusCode).toBe(401);
      expect(
        (await app.inject({ url: "/api/profile", headers: { cookie: session } })).statusCode,
      ).toBe(401);
      expect((await post("login", { email, password })).statusCode).toBe(401);
      expect((await post("login", { email, password: replacement })).statusCode).toBe(200);
    } finally {
      await pool.query("DELETE FROM users WHERE email=$1", [email]);
      await app.close();
    }
  },
);
