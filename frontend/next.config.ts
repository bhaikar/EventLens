import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/^\/e\//] }, browserToTerminal: false },
  async headers() {
    return [{
      source: "/e/:path*",
      headers: [
        { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "Cache-Control", value: "private, no-store" },
      ],
    }];
  },
};

export default config;
