import { URL } from "node:url";
import process from "node:process";
import { existsSync } from "node:fs";
export default {
  env: {
    NEXT_PUBLIC_LOCAL_STORE:
      process.env.GRAZA_PREVIEW !== "0" &&
      [
        "logo.svg",
        "olives.svg",
        "headline.woff2",
        "light.woff2",
        "medium.woff2",
        "fresh.png",
        "happy.png",
        "nav3.png",
        ...[
          "nav0",
          "nav1",
          "nav2",
          "nav4",
          "chips",
          "cover",
          "drizzle",
          "frizzle",
          "glass",
          "sizzle",
          "trees",
          "trio",
        ].map((name) => name + ".jpg"),
        ...Array.from({ length: 4 }, (_, i) => "film" + i + ".mp4"),
        ...Array.from({ length: 7 }, (_, i) => "recipe" + i + ".jpg"),
        ...Array.from({ length: 22 }, (_, i) => "social" + i + ".jpg"),
      ].every((file) => existsSync(new URL("./public/graza-local/" + file, import.meta.url)))
        ? "1"
        : "0",
    NEXT_PUBLIC_EMBER: ["a105.webp", "b105.webp", "c82.webp", "plate.webp"].every((file) =>
      existsSync(new URL("./public/ember/" + file, import.meta.url)),
    )
      ? "1"
      : "0",
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/mcp",
        destination: (process.env.API_ORIGIN ?? "http://127.0.0.1:4000") + "/mcp",
      },
      {
        source: "/api/:path*",
        destination: (process.env.API_ORIGIN ?? "http://127.0.0.1:4000") + "/api/:path*",
      },
    ];
  },
  transpilePackages: ["@craveos/ui", "@craveos/contracts"],
  poweredByHeader: false,
  agentRules: false,
  experimental: { agentUpgrade: false },
};
