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
  async rewrites() {
    return {
      beforeFiles: [
        // WhatsApp and similar apps, reading a shared link to draw its preview.
        { source: "/:path((?!_next|api|share)[^.]*)", has: [{ type: "header" as const, key: "user-agent", value: "(WhatsApp|facebookexternalhit|Facebot|TelegramBot|Twitterbot|LinkedInBot|Slackbot).*" }], destination: "/share" },
        // Signed out: the sign-in page answers at the main address, without a redirect.
        { source: "/", missing: [{ type: "cookie" as const, key: "ccms_session" }], destination: "/login" },
      ],
      afterFiles: [],
      fallback: [],
    };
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
