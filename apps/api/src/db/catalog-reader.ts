import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Category, ProductContent } from "@zenith/shared";
import { categoryIsVisible } from "../domain/categories.js";
import type { Repository } from "./repository.js";

export const catalogFilters = z.object({
  q: z.string().max(240).default(""),
  category: z.string().max(100).default(""),
  quality: z.string().max(60).default(""),
  ae: z.string().max(100).default(""),
  min: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  max: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  sort: z.string().max(40).default("featured"),
  limit: z.coerce.number().int().min(1).max(48).default(12),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});
export type Filters = z.infer<typeof catalogFilters>;
const array = (values: string[]) =>
  sql`ARRAY[${sql.join(
    values.map((v) => sql`${v}`),
    sql`,`,
  )}]::text[]`;
const body = sql`p.payload->'published'`;
const priority = sql`p.catalog_rank`;
const active = sql`p.catalog_status='active'`;
function visible(categories: Category[], category = "") {
  return categories
    .filter(
      (c) =>
        categoryIsVisible(c.id, categories) &&
        (!category || c.id === category || c.parentId === category),
    )
    .map((c) => c.id);
}
const categoryIn = (ids: string[]) =>
  sql`p.catalog_category = any(${array(ids)})`;

export async function catalogPage(
  repo: Repository,
  categories: Category[],
  filters: Filters,
  kind?: string,
  countOnly = false,
) {
  const { q, category, quality, min, max, ae, sort, limit, offset } = filters;
  const checks: SQL[] = [active, categoryIn(visible(categories, category))];
  if (kind) checks.push(sql`${body}->>'kind'=${kind}`);
  const words = q
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .split(/\s+/)
    .filter(Boolean);
  let joins = sql``;
  if (words.length) {
    joins = sql`join shop.categories c on c.id=p.payload->'published'->>'categoryId'`;
    const normalized = sql`shop.fold_text(concat_ws(' ',${body}->'title'->>'vi',${body}->'title'->>'en',${body}->>'kind',${body}->>'tags',c.payload->'name'->>'vi',c.payload->'name'->>'en'))`;
    for (const word of words) checks.push(sql`strpos(${normalized},${word})>0`);
  }
  if (ae)
    checks.push(
      sql`exists(select 1 from jsonb_array_elements(${body}->'dependencies') dep where dep->>'kind'='software' and dep->>'version'=${ae})`,
    );
  const price = sql`(o.payload->>'priceVnd')::bigint`;
  const priceSort = sort === "price-asc" || sort === "price-desc";
  if (quality || min !== undefined || max !== undefined || priceSort) {
    const offers = [
      sql`o.id in (select jsonb_array_elements_text(${body}->'offerIds'))`,
    ];
    if (quality) offers.push(sql`o.payload->>'quality'=${quality}`);
    if (min !== undefined) offers.push(sql`${price}>=${min}`);
    if (max !== undefined) offers.push(sql`${price}<=${max}`);
    joins = sql`${joins} join lateral (select min(${price}) as price from shop.offers o where o.product_id=p.id and ${sql.join(offers, sql` and `)}) matched on matched.price is not null`;
  }
  const order =
    sort === "price-asc"
      ? sql`matched.price asc`
      : sort === "price-desc"
        ? sql`matched.price desc`
        : sort === "newest"
          ? sql`p.payload->>'publishedAt' desc`
          : sql`${priority} desc`;
  const from = sql`from shop.products p ${joins} where ${sql.join(checks, sql` and `)}`;
  const [page, count] = await Promise.all([
    countOnly
      ? []
      : repo.read<{ id: string }>(
          sql`select p.id ${from} order by ${order},p.id limit ${limit} offset ${offset}`,
        ),
    repo.read<{ total: number }>(sql`select count(*)::int as total ${from}`),
  ]);
  return { ids: page.map((p) => p.id), total: count[0].total };
}

export async function relatedIds(
  repo: Repository,
  categories: Category[],
  id: string,
  product: ProductContent,
) {
  const tags = [...new Set(product.tags)];
  const relevance = tags.length
    ? sql.join(
        tags.map(
          (tag) =>
            sql`cardinality(array_positions(p.catalog_tags,${tag}::text))`,
        ),
        sql` + `,
      )
    : sql`0::int`;
  const selected = array(product.relatedIds);
  const eligible = sql`${active} and ${categoryIn(visible(categories))} and p.id<>${id}`;
  // Rank only the category needed to fill the remaining slots. A zero LIMIT
  // prevents PostgreSQL from scanning lower-priority groups.
  const rows = await repo.read<{ id: string }>(sql`with picked as materialized (
      select p.id,array_position(${selected},p.id) as position from shop.products p
      where ${eligible} and p.id=any(${selected}) order by position limit 4
    ), siblings as materialized (
      select p.id,${relevance} as score,p.catalog_rank from shop.products p
      where ${eligible} and p.catalog_category=${product.categoryId} and not exists(select 1 from picked where picked.id=p.id)
      order by score desc,p.catalog_rank desc,p.id limit (select 4-count(*) from picked)
    ), others as (
      select p.id,${relevance} as score,p.catalog_rank from shop.products p
      where ${eligible} and p.catalog_category<>${product.categoryId} and not exists(select 1 from picked where picked.id=p.id)
      order by score desc,p.catalog_rank desc,p.id limit (select 4-(select count(*) from picked)-(select count(*) from siblings))
    ) select id from (
      select id,0 as tier,position,0 as score,0 as catalog_rank from picked union all
      select id,1,0,score,catalog_rank from siblings union all
      select id,2,0,score,catalog_rank from others
    ) ranked order by tier,position,score desc,catalog_rank desc,id`);
  return rows.map((row) => row.id);
}
export async function catalogFacets(repo: Repository, categories: Category[]) {
  const from = sql`from shop.products p where ${active} and ${categoryIn(visible(categories))}`;
  const [qualities, versions] = await Promise.all([
    repo.read<{ value: string }>(
      sql`select distinct o.payload->>'quality' as value from shop.offers o join (select p.id,jsonb_array_elements_text(${body}->'offerIds') as oid ${from}) x on o.id=x.oid where o.payload->>'quality'<>'' order by value`,
    ),
    repo.read<{ value: string }>(
      sql`select distinct d->>'version' as value from (select jsonb_array_elements(${body}->'dependencies') as d ${from}) x where d->>'kind'='software' and d->>'version'<>'' order by value`,
    ),
  ]);
  return {
    qualities: qualities.map((r) => r.value),
    versions: versions.map((r) => r.value),
  };
}
