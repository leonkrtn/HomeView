import type { NextConfig } from "next";

const config: NextConfig = {
  // Die API liest objekt.json zur Laufzeit; diese Dateien müssen in die Serverfunktionen
  outputFileTracingIncludes: {
    "/api/**": ["./public/objekte/*/objekt.json", "./public/objekte/*/frames/frames.json"],
  },
  async redirects() {
    return [{ source: "/", destination: "/de", permanent: false }];
  },
  async headers() {
    return [
      {
        source: "/objekte/:objekt/frames/:pfad*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
      {
        source: "/objekte/:objekt/fotos/:pfad*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
      },
    ];
  },
};

export default config;
