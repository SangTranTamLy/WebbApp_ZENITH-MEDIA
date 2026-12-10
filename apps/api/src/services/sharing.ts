import { sql } from "drizzle-orm";
import type { ProductContent } from "@zenith/shared";
import { escapeHtml, type ShareMeta } from "@zenith/shared/share";
import type { Repository } from "../db/repository.js";
import { categoryIsVisible } from "../domain/categories.js";
export async function shareMeta(
  repo: Repository,
  origin: string,
  path: string,
): Promise<ShareMeta> {
  const base = {
    title: "Khám phá tài nguyên | ZENITH MEDIA",
    description: "Video, overlay, After Effects và Bundle từ ZENITH MEDIA.",
    canonical: new URL(path, origin).href,
    image: "",
    index: true,
    status: 200,
  };
  if (path === "/shop" || path === "/") return base;
  const slug = path.slice("/products/".length);
  const [categories, rows] = await Promise.all([
    repo.list("categories"),
    repo.read<{ content: ProductContent; status: string }>(
      sql`select payload->'published' as content,payload->>'status' as status from shop.products where payload->'published'->>'slug'=${slug} and payload->>'status' in ('active','retired') limit 1`,
    ),
  ]);
  const row = rows[0];
  if (!row || !categoryIsVisible(row.content.categoryId, categories))
    return {
      ...base,
      title: "Không tìm thấy sản phẩm | ZENITH MEDIA",
      description: "",
      index: false,
      status: 404,
    };
  const p = row.content;
  return {
    ...base,
    title: p.title.vi + " | ZENITH MEDIA",
    description: p.description.vi.slice(0, 250),
    image: p.cover ? new URL(p.cover, origin).href : "",
    index: row.status === "active",
  };
}
export async function sitemap(repo: Repository, origin: string, page: number) {
  const categories = await repo.list("categories");
  const ids = categories
    .filter((c) => categoryIsVisible(c.id, categories))
    .map((c) => c.id);
  const filter = sql`payload->>'status'='active' and payload->'published'->>'categoryId'=any(ARRAY[${sql.join(
    ids.map((id) => sql`${id}`),
    sql`,`,
  )}]::text[])`;
  const [count] = await repo.read<{ n: number }>(
    sql`select count(*)::int n from shop.products where ${filter}`,
  );
  if (!page && count.n > 40000)
    return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: Math.ceil(count.n / 40000) }, (_, i) => `<sitemap><loc>${escapeHtml(origin)}/sitemap.xml?page=${i + 1}</loc></sitemap>`).join("")}</sitemapindex>`;
  const rows = await repo.read<{ slug: string }>(
    sql`select payload->'published'->>'slug' as slug from shop.products where ${filter} order by id limit 40000 offset ${Math.max(0, page - 1) * 40000}`,
  );
  const urls = [
    ...(page < 2 ? ["/", "/shop", "/faq", "/license", "/refund"] : []),
    ...rows.map((r) => "/products/" + r.slug),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${escapeHtml(new URL(path, origin).href)}</loc></url>`).join("")}</urlset>`;
}
