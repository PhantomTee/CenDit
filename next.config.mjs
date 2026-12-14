/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The share cards read their fonts from disk, so the font files must ship with those routes.
  outputFileTracingIncludes: {
    "/api/card/[kind]": ["./src/lib/card-fonts/*.woff"],
  },
  // The audit screens from the first version of this project now point at the Pegasus tool that replaced them.
  async redirects() {
    return [
      { source: "/trader/:id", destination: "/wrapped/:id", permanent: false },
      { source: "/map/:path*", destination: "/portfolio", permanent: false },
      { source: "/simulator", destination: "/backtest", permanent: false },
      { source: "/search", destination: "/wrapped", permanent: false },
      { source: "/:old(compare|watchlist|methodology|signals|theses)/:path*", destination: "/", permanent: false },
    ];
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
