/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    // Iran-friendly: modern formats + long cache so posters load light on weak networks.
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "image.tmdb.org",
      },
    ],
  },
};

export default nextConfig;
