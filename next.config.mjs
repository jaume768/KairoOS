export default {
  output: "standalone",
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 2 },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Robots-Tag": "noindex, nofollow",
          "Content-Security-Policy":
            "default-src 'self';img-src 'self' https://cdn.shopify.com data:;style-src 'self' 'unsafe-inline';script-src 'self' 'unsafe-inline';frame-ancestors 'none';base-uri 'none';form-action 'self'",
        }).map(([key, value]) => ({ key, value })),
      },
    ];
  },
};
