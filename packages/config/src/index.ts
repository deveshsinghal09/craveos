import { z } from "zod";

const databaseUrl = (render: boolean) =>
  z.url({ protocol: /^postgres(ql)?$/ }).refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    if (url.searchParams.getAll("sslmode").length > 1 || url.searchParams.has("host")) return false;
    return (
      Boolean(url.hostname && url.pathname.length > 1) &&
      ((render && /^dpg-[a-z0-9-]+$/.test(url.hostname) && !url.search) ||
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
        (url.searchParams.get("sslmode") === "verify-full" &&
          !url.searchParams.has("ssl") &&
          !url.searchParams.has("uselibpqcompat")))
    );
  }, "Remote PostgreSQL requires sslmode=verify-full");

const env = (render: boolean) =>
  z.object({
    DATABASE_URL: databaseUrl(render),
    WEB_ORIGIN: z
      .url()
      .refine((s) => {
        if (!URL.canParse(s)) return false;
        const u = new URL(s);
        return s === u.origin && (u.protocol === "https:" || s === "http://localhost:3000");
      })
      .default("http://localhost:3000"),
    DELIVERY_SPEED_KMH: z.coerce.number().min(1).max(150).default(24),
    ROAD_FACTOR: z.coerce.number().min(1).max(5).default(1.25),
    SIMULATION_RATE: z.coerce.number().min(1).max(600).default(1),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    HOST: z.string().trim().min(1).default("127.0.0.1"),
    LOG_LEVEL: z.enum(["error", "warn", "info", "debug", "silent"]).default("info"),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
    BETTER_AUTH_SECRET: z.string().min(32).optional(),
    GOOGLE_GENERATIVE_AI_API_KEY: z.string().min(1).optional(),
    GENIE_INPUT_USD_PER_MILLION: z.coerce.number().nonnegative().optional(),
    GENIE_OUTPUT_USD_PER_MILLION: z.coerce.number().nonnegative().optional(),
    GEMINI_MODEL: z.string().trim().min(1).optional(),
  });
export function readConfig(source: Record<string, string | undefined>) {
  const render = source.RENDER === "true";
  if (render && !source.WEB_ORIGIN) source = { ...source, WEB_ORIGIN: source.RENDER_EXTERNAL_URL };
  if (source.NODE_ENV === "production" && !source.WEB_ORIGIN?.startsWith("https://"))
    throw Error("Invalid environment keys: WEB_ORIGIN");
  const result = env(render).safeParse(source);
  if (!result.success)
    throw new Error(
      "Invalid environment keys: " +
        [...new Set(result.error.issues.map((issue) => issue.path.join(".")))].join(", "),
    );
  return result.data;
}
