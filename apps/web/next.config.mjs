import { URL } from "node:url";
import process from "node:process";
import { existsSync } from "node:fs";
function hasFilm(name) {
  return [".mp4", "-poster.jpg"].every((ext) =>
    existsSync(new URL("./public/food/" + name + ext, import.meta.url)),
  )
    ? "1"
    : "0";
}
export default {
  env: {
    NEXT_PUBLIC_BIRYANI_FILM: hasFilm("biryani"),
    NEXT_PUBLIC_TIKKA_FILM: hasFilm("tikka"),
    NEXT_PUBLIC_TOGETHER_FILM: ["together.mp4", "together-poster.jpg"].every((file) =>
      existsSync(new URL("./public/food/" + file, import.meta.url)),
    )
      ? "1"
      : "0",
    NEXT_PUBLIC_DOSA_PLATE: ["dosa-plate.mp4", "dosa-plate-poster.jpg"].every((file) =>
      existsSync(new URL("./public/food/" + file, import.meta.url)),
    )
      ? "1"
      : "0",
    NEXT_PUBLIC_BURGER_FILM: ["burger.mp4", "burger-poster.jpg"].every((file) =>
      existsSync(new URL("./public/food/" + file, import.meta.url)),
    )
      ? "1"
      : "0",
    NEXT_PUBLIC_TIFFIN: ["tiffin.gif", "tiffin-open.jpg"].every((file) =>
      existsSync(new URL("./public/food/" + file, import.meta.url)),
    )
      ? "1"
      : "0",
    NEXT_PUBLIC_FOOD_POSTER: existsSync(
      new URL("./public/food/craveos-poster.jpg", import.meta.url),
    )
      ? "/food/craveos-poster.jpg"
      : "/food/dosa.jpg",
    NEXT_PUBLIC_FOOD_FILM: existsSync(new URL("./public/food/craveos.mp4", import.meta.url))
      ? "1"
      : "0",
    NEXT_PUBLIC_STORE_TYPE: ["light", "medium", "headline"].every((name) =>
      existsSync(new URL("./public/graza-local/" + name + ".woff2", import.meta.url)),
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
        source: "/:probe(health|ready)",
        destination: (process.env.API_ORIGIN ?? "http://127.0.0.1:4000") + "/:probe",
      },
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
