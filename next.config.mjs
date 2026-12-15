/** @type {import('next').NextConfig} */
const nextConfig = {
  // Deployment skew protection: tagging requests/assets with the Vercel
  // deployment ID lets Vercel route an old open tab's requests (Server
  // Actions, chunks) to the deployment it was loaded from, instead of
  // failing with "Server Action ... was not found on the server" after a
  // redeploy. VERCEL_DEPLOYMENT_ID is provided by Vercel at build time
  // (requires Skew Protection enabled in the Vercel project settings to
  // take effect); locally it is undefined and the option is omitted.
  // The Persian error boundary + one-time auto-reload in src/app/error.tsx
  // covers users either way.
  ...(process.env.VERCEL_DEPLOYMENT_ID
    ? { deploymentId: process.env.VERCEL_DEPLOYMENT_ID }
    : {}),
  images: {
    // Posters/backdrops are served through our own /api/image proxy at TMDB's
    // pre-sized variants (w185-w1280). Vercel Hobby image optimization has a
    // small quota that posters exhausted, so never route images through
    // _next/image again.
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            // Report-only first: browsers log violations in the console
            // without blocking anything, so we can verify the policy
            // against real usage before enforcing it.
            key: "Content-Security-Policy-Report-Only",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "object-src 'none'",
              "frame-ancestors 'none'",
              "form-action 'self'",
              "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "worker-src 'self' blob:",
              "media-src 'self' blob:",
              "frame-src https://www.youtube.com https://www.youtube-nocookie.com",
              "manifest-src 'self'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
