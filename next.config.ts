import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page depends on the language cookie, so pages render per request.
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
