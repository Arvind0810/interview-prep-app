// /robots.txt: this is a private prep app, so no crawler is invited to index any of it.
export default function robots() {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
