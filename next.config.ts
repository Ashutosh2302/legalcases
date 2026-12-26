import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per-user and reads live case data, so nothing is prerendered.
  serverExternalPackages: ["@libsql/client", "exceljs"],
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  poweredByHeader: false,
  devIndicators: false,
  turbopack: {
    root: __dirname,
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
