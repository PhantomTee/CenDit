import "server-only";

/**
 * Absolute origin used for share links and preview-image URLs in page metadata.
 * SITE_URL wins when set. On Vercel the production domain is used, so a shared card always
 * points at the stable address rather than a per-deployment URL.
 */
export function siteUrl(): string {
  const explicit = process.env.SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, "");
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (prod) return `https://${prod}`;
  const preview = process.env.VERCEL_URL?.trim();
  if (preview) return `https://${preview}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}
