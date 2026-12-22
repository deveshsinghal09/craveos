import process from "node:process";
export default {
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
