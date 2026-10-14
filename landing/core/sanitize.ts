import sanitizeHtml from "sanitize-html";

// Backend sanityzuje body_html (kontrakt D); tu druga warstwa na serwerze Next.js,
// bo treść trafia do dangerouslySetInnerHTML na stronie z formularzem akceptacji.
export function sanitizeDocumentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "br", "hr", "blockquote",
      "strong", "b", "em", "i", "u", "s", "sub", "sup", "small", "span", "div",
      "ul", "ol", "li", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "a",
    ],
    allowedAttributes: {
      a: ["href", "title", "rel", "target"],
      th: ["colspan", "rowspan", "scope"],
      td: ["colspan", "rowspan"],
      ol: ["start", "type"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    disallowedTagsMode: "discard",
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer nofollow", target: "_blank" }),
    },
  });
}

// Ten sam parser i serializer bez filtrowania: niweluje różnice zapisu (<br> vs <br />, encje,
// białe znaki między tagami), ale zostawia wszystko, co sanityzacja mogłaby usunąć.
function canonicalHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: false,
    allowedAttributes: false,
    allowedSchemes: false,
    allowVulnerableTags: true,
  })
    .replace(/>\s+</g, "><")
    .trim();
}

/**
 * Czy sanityzacja zmieniła treść dokumentu? Hash backendu dotyczy surowego body_html,
 * a użytkownik widzi wersję po sanityzacji, więc akceptacja jest bezpieczna tylko wtedy,
 * gdy obie wersje są równoważne.
 */
export function sanitizationChangedContent(raw: string, sanitized: string): boolean {
  return canonicalHtml(raw) !== canonicalHtml(sanitized);
}
