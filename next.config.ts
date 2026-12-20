import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Frames ändern sich nur, wenn tools/frames.sh neu läuft: einen Tag cachen
        source: "/wohnungen/:wohnung/frames/:pfad*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
};

export default nextConfig;
