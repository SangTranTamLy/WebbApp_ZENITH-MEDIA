export interface ShareMeta {
  title: string;
  description: string;
  canonical: string;
  image: string;
  index: boolean;
  status: number;
}
export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function injectShareMeta(html: string, meta: ShareMeta) {
  const esc = escapeHtml;
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    `<meta name="robots" content="${meta.index ? "index,follow" : "noindex,follow"}">`,
    `<link rel="canonical" href="${esc(meta.canonical)}">`,
    ...Object.entries({
      "og:type": meta.canonical.includes("/products/") ? "product" : "website",
      "og:title": meta.title,
      "og:description": meta.description,
      "og:url": meta.canonical,
      ...(meta.image ? { "og:image": meta.image } : {}),
    }).map(
      ([key, value]) => `<meta property="${key}" content="${esc(value)}">`,
    ),
  ];
  return html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name=["']description["'][^>]*>/i, "")
    .replace("</head>", () => tags.join("\n") + "\n</head>");
}
