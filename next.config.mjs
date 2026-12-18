/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Private prep app: ask every crawler not to index or follow anything (robots.txt says the same, see app/robots.js).
  // Crawlers that ignore this are handled by the Vercel Firewall's Bot Protection and AI Bots rules.
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
};

export default nextConfig;
