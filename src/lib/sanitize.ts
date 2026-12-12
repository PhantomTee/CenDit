/**
 * Centaur source preview text is stored HTML and untrusted.
 * We reduce it to plain text on the server: no tags, no attributes, no scripts.
 * The browser renders the result as a React text node, which escapes it again.
 */
import sanitizeHtml from "sanitize-html";

export function sanitizeMessageText(html: string | null | undefined, maxLength = 600): string | null {
  if (html === null || html === undefined) return null;
  const withBreaks = String(html).replace(/<br\s*\/?>(\s*)/gi, "\n").replace(/<\/p>\s*<p[^>]*>/gi, "\n\n");
  const text = sanitizeHtml(withBreaks, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: "discard",
    nonTextTags: ["script", "style", "textarea", "noscript", "iframe", "object", "embed", "template"],
  })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

/** Only http and https links reach the browser. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
