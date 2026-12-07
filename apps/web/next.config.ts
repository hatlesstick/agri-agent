import type { NextConfig } from "next";

const apiOrigin = (process.env.API_ORIGIN ?? "http://localhost:4000").replace(/\/+$/, "");

export const MCP_OAUTH_PATHS = ["/mcp", "/mcp/:path*", "/authorize", "/token", "/register", "/revoke", "/.well-known/:path*"];

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${apiOrigin}/:path*` },
        ...MCP_OAUTH_PATHS.map((path) => ({ source: path, destination: `${apiOrigin}${path}` })),
      ],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
