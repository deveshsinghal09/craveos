import process from "node:process";
export default {
  async rewrites() {
    return [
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
