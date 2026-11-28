import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        // openBD 書影
        protocol: "https",
        hostname: "cover.openbd.jp",
      },
      {
        // 国立国会図書館デジタルコレクション
        protocol: "https",
        hostname: "ndlsearch.ndl.go.jp",
      },
    ],
  },
};

export default nextConfig;
