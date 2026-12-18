import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Include small screens so phones do not default to a desktop-sized source.
    deviceSizes: [384, 480, 640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    formats: ["image/webp"],
    minimumCacheTTL: 300,
  },
  reactCompiler: true,
  async headers(){
    return [{source:"/sw.js",headers:[
      {key:"Content-Type",value:"application/javascript; charset=utf-8"},
      {key:"Cache-Control",value:"no-cache, no-store, must-revalidate"},
      {key:"Service-Worker-Allowed",value:"/"},
      {key:"Content-Security-Policy",value:"default-src 'self'; script-src 'self'"},
      {key:"X-Content-Type-Options",value:"nosniff"},
    ]}];
  },
};

export default nextConfig;
