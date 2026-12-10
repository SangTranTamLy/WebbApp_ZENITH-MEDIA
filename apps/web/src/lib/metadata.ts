export function setMetadata(
  title: string,
  description: string,
  path: string,
  index: boolean,
  image?: string,
) {
  document.title = title;
  function meta(attribute: "name" | "property", key: string, value: string) {
    const found = document.head.querySelector<HTMLMetaElement>(
      `meta[${attribute}="${key}"]`,
    );
    if (!value) {
      found?.remove();
      return;
    }
    const tag = found ?? document.createElement("meta");
    tag.setAttribute(attribute, key);
    tag.content = value;
    if (!found) document.head.append(tag);
  }
  const url = new URL(path, location.origin).href;
  const link =
    document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') ??
    document.createElement("link");
  link.rel = "canonical";
  link.href = url;
  if (!link.isConnected) document.head.append(link);
  meta("name", "robots", index ? "index,follow" : "noindex,follow");
  meta("name", "description", description);
  meta(
    "property",
    "og:type",
    path.startsWith("/products/") ? "product" : "website",
  );
  meta("property", "og:title", title);
  meta("property", "og:description", description);
  meta("property", "og:url", url);
  meta(
    "property",
    "og:image",
    image ? new URL(image, location.origin).href : "",
  );
}
