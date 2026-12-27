import { z } from "zod";
import { digest, failure, secret } from "./session.js";
import { city, diet } from "@craveos/contracts";

const destination = z.strictObject({ email: z.email().max(254) });
export const finishProfile = z.strictObject({
  city,
  diet,
  displayName: z.string().trim().min(1).max(80),
});
const proof = z.union([
  z.strictObject({ code: z.string().min(1).max(512) }),
  z.strictObject({ destination, token: z.string().regex(/^\d{6,10}$/) }),
]);
export function provider(origin: string) {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const apikey = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
  if (!url && !apikey) return null;
  if (
    !url ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
    !apikey?.startsWith("sb_publishable_")
  )
    throw Error("Check Supabase URL and publishable key");
  const base = url + "/auth/v1";
  const methods = {
    google: process.env.SUPABASE_GOOGLE === "true",
    email: process.env.SUPABASE_EMAIL === "true",
  };
  const autoGoogle = process.env.SUPABASE_GOOGLE === "auto";
  let nextCheck = 0;
  let checking: Promise<void> | undefined;
  async function refresh() {
    if (!autoGoogle) return;
    if (checking) return checking;
    if (Date.now() < nextCheck) return;
    checking = (async () => {
      try {
        const response = await fetch(base + "/settings", {
          headers: { apikey },
          redirect: "error",
          signal: AbortSignal.timeout(3000),
        });
        const settings = z
          .object({
            external: z.object({ google: z.boolean().optional() }),
          })
          .parse(response.ok ? await response.json() : null);
        methods.google = settings.external.google === true;
      } catch {
        methods.google = false;
      } finally {
        nextCheck = Date.now() + 30000;
      }
    })();
    try {
      await checking;
    } finally {
      checking = undefined;
    }
  }
  async function post(path: string, body: object) {
    const response = await fetch(base + path, {
      method: "POST",
      redirect: "error",
      headers: { apikey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    }).catch(() => {
      throw failure(503);
    });
    if (!response.ok)
      throw failure(response.status === 429 ? 429 : response.status >= 500 ? 503 : 401);
    return response;
  }
  return {
    methods,
    refresh,
    google() {
      if (!methods.google) throw failure(503);
      const verifier = secret();
      const params = new URLSearchParams({
        provider: "google",
        redirect_to: origin + "/login",
        code_challenge: digest(verifier).toString("base64url"),
        code_challenge_method: "s256",
      });
      return { verifier, redirect: base + "/authorize?" + params };
    },
    async send(input: unknown) {
      const target = destination.parse(input);
      if (!methods.email) throw failure(503);
      const verifier = secret();
      await post("/otp?redirect_to=" + encodeURIComponent(origin + "/login"), {
        ...target,
        create_user: true,
        code_challenge: digest(verifier).toString("base64url"),
        code_challenge_method: "s256",
      });
      return verifier;
    },
    async verify(input: unknown, verifier?: string, purpose: "login" | "email" = "login") {
      const data = proof.parse(input);
      let response: Response;
      if ("code" in data) {
        if ((!methods.google && !methods.email) || !verifier) throw failure(401);
        response = await post("/token?grant_type=pkce", {
          auth_code: data.code,
          code_verifier: verifier,
        });
      } else {
        if (!methods.email) throw failure(503);
        response = await post("/verify", {
          ...data.destination,
          token: data.token,
          type: "email",
        });
      }
      const result = z
        .object({
          access_token: z.string().min(1),
          user: z.object({
            id: z.uuid(),
            is_anonymous: z.literal(false).optional(),
            email: z.string().nullish(),
            email_confirmed_at: z.string().nullish(),
          }),
        })
        .safeParse(await response.json());
      if (!result.success) throw failure(401);
      const u = result.data.user;
      if (!u.email_confirmed_at) throw failure(401);
      if (purpose === "email") {
        const email = z.email().max(254).toLowerCase().safeParse(u.email);
        if (
          !methods.email ||
          !email.success ||
          ("destination" in data && data.destination.email.toLowerCase() !== email.data)
        )
          throw failure(401);
        return email.data;
      }
      return url + "/" + u.id;
    },
  };
}
