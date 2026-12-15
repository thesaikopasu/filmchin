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
        ],
      },
    ];
  },
};

export default nextConfig;
