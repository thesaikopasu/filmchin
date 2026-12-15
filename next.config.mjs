/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Posters/backdrops are served through our own /api/image proxy at TMDB's
    // pre-sized variants (w185-w1280). Vercel Hobby image optimization has a
    // small quota that posters exhausted, so never route images through
    // _next/image again.
    unoptimized: true,
  },
};

export default nextConfig;
