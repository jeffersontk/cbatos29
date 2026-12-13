import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Include small screens so phones do not default to a desktop-sized source.
    deviceSizes: [384, 480, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    formats: ["image/webp"],
    minimumCacheTTL: 300,
  },
  reactCompiler: true,
};

export default nextConfig;
