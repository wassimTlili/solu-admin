import type { NextConfig } from "next";

/**
 * Admin console: every page is per-admin and per-request (behind sign-in), so Cache Components
 * and partial prefetching (built for public static shells) are left off. Pages render
 * dynamically and stream with loading.tsx.
 */
const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Content spreadsheets and cover images go through Server Actions (the API takes images up
    // to 8 MB).
    serverActions: { bodySizeLimit: "9mb" },
  },
  // Hangouts and Groups moved from Community to Manage (12 Dec 2026); old bookmarks still work.
  async redirects() {
    return [
      { source: "/community/hangouts", destination: "/manage/hangouts", permanent: false },
      { source: "/community/groups", destination: "/manage/communities", permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.public.blob.vercel-storage.com" },
      { protocol: "https", hostname: "img.clerk.com" },
    ],
  },
};

export default nextConfig;
