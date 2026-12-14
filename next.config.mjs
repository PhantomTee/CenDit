/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The share cards read their fonts from disk, so the font files must ship with those routes.
  outputFileTracingIncludes: {
    "/trader/[id]/opengraph-image": ["./src/lib/card-fonts/*.woff"],
    "/trader/[id]/twitter-image": ["./src/lib/card-fonts/*.woff"],
    "/map/[asset]/opengraph-image": ["./src/lib/card-fonts/*.woff"],
    "/map/[asset]/twitter-image": ["./src/lib/card-fonts/*.woff"],
  },
  // sanitize-html is reached only through src/lib/data/service.ts, which imports
  // "server-only", so it never reaches client bundles. It is bundled rather than
  // external because its parser, htmlparser2, ships as ES modules only.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
