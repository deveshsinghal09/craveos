import { z } from "zod";

const databaseUrl = z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  if (url.searchParams.getAll("sslmode").length > 1 || url.searchParams.has("host")) return false;
  return (
    Boolean(url.hostname && url.pathname.length > 1) &&
    (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      (url.searchParams.get("sslmode") === "verify-full" &&
        !url.searchParams.has("ssl") &&
        !url.searchParams.has("uselibpqcompat")))
  );
}, "Remote PostgreSQL requires sslmode=verify-full");

const env = z.object({
  DATABASE_URL: databaseUrl,
  WEB_ORIGIN: z
    .url()
    .refine((s) => {
      if (!URL.canParse(s)) return false;
      const u = new URL(s);
      return s === u.origin && (u.protocol === "https:" || s === "http://localhost:3000");
    })
    .default("http://localhost:3000"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  LOG_LEVEL: z.enum(["error", "warn", "info", "debug", "silent"]).default("info"),
  REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).optional(),
});
export function readConfig(source: Record<string, string | undefined>) {
  if (source.NODE_ENV === "production" && !source.WEB_ORIGIN?.startsWith("https://"))
    throw Error("Invalid environment keys: WEB_ORIGIN");
  const result = env.safeParse(source);
  if (!result.success)
    throw new Error(
      "Invalid environment keys: " +
        [...new Set(result.error.issues.map((issue) => issue.path.join(".")))].join(", "),
    );
  return result.data;
}
