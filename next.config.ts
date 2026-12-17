import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages read live data on every request, so an admin edit shows up right away.
  cacheComponents: false,
  poweredByHeader: false,
  devIndicators: false, // its badge covers the admin Sign out link
  experimental: {
    serverActions: { bodySizeLimit: "6mb" }, // product photos, capped at 5 MB in code
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
