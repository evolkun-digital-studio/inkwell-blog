import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const production = process.env.NODE_ENV === "production";
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https:",
  "media-src 'self' blob: https:",
  "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
  "worker-src 'self' blob:",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ...(production ? [
    ...(process.env.ENABLE_HSTS === "true" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    // Enforce only after staging proves that Next.js, TipTap and supported media produce no violations.
    { key: "Content-Security-Policy-Report-Only", value: csp },
  ] : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  // NEXT_DIST_DIR lets a production build run next to a dev server without sharing .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Keep Turbopack inside this repository when an unrelated lockfile exists in a parent directory.
  turbopack: { root: process.cwd() },
  serverExternalPackages: ["mongodb"],
  // Runtime upload paths are external to the release. Never trace source or local secrets into it.
  outputFileTracingExcludes: {
    "/**": ["./.env*", "./src/**/*", "./scripts/**/*", "./docs/**/*", "./.git/**/*", "./.impeccable/**/*"],
    "next-server": ["./.env*", "./src/**/*", "./scripts/**/*", "./docs/**/*", "./.git/**/*", "./.impeccable/**/*"],
  },
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin", headers: noindex },
      { source: "/admin/:path*", headers: noindex },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "pixabay.com" },
      { protocol: "https", hostname: "cdn.pixabay.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      { protocol: "https", hostname: "**.r2.dev" },
    ],
  },
};

export default withNextIntl(nextConfig);
