import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A self-contained server for the production image (Dockerfile.prod).
  output: "standalone",
  // Agent instructions live in CLAUDE.md; don't let `next dev` create AGENTS.md.
  agentRules: false,
  // The dev badge sits over the sidebar's sign-out button. Error overlays
  // still show without it.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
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
