import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Bahasa Melayu is the default; English lives at /en.
    return [{ source: "/", destination: "/ms", permanent: false }];
  },
};

export default nextConfig;
