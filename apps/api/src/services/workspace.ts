import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { PreviewJob, Tables, TableName } from "@zenith/shared";
import type { Repository } from "../db/repository.js";
import { visibleOrder } from "./commerce.js";

export const activityInput = z
  .object({
    event: z.enum(["view", "option", "checkout"]),
    kind: z.enum(["video", "ae", "bundle", "mixed"]),
    device: z.enum(["mobile", "desktop"]),
    source: z.enum(["direct", "internal", "external"]),
  })
  .strict();
export const activityFilters = activityInput
  .pick({ device: true, kind: true, source: true })
  .partial();
export async function recordActivity(
  repo: Repository,
  input: z.infer<typeof activityInput>,
) {
  const { event, device, kind, source } = input;
  await repo.read(sql`insert into shop.store_activity(event,device,kind,source)
    values(${event},${device},${kind},${source}) on conflict(day,event,device,kind,source)
    do update set visits=shop.store_activity.visits+1`);
}
const sections = [
  "overview",
  "products",
  "categories",
  "uploads",
  "orders",
  "coupons",
  "customers",
  "support",
  "notifications",
  "settings",
  "audit",
] as const;
export const workspaceInput = activityFilters.extend({
  section: z.enum(sections).default("overview"),
  id: z.string().max(160).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
  item: z.string().max(160).optional(),
});
const pageSize = 30;
async function pageOf<K extends TableName>(
  repo: Repository,
  table: K,
  page: number,
  order: SQL,
) {
  const name = sql.identifier(table);
  const [count, rows] = await Promise.all([
    repo.read<{ n: number }>(sql`select count(*)::int as n from shop.${name}`),
    repo.read<{ payload: Tables[K] }>(
      sql`select payload from shop.${name} order by ${order},id limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
  ]);
  return {
    rows: rows.map((r) => r.payload),
    pagination: { page, total: count[0].n, pageSize },
  };
}
async function overview(
  repo: Repository,
  filters: z.infer<typeof activityFilters>,
) {
  const since = sql`to_char(current_date-29,'YYYY-MM-DD')`;
  const [counts, activity, orders, tickets, jobs, outbox] = await Promise.all([
    repo.read<Record<string, number>>(sql`select
      (select coalesce(percentile_cont(.5) within group(order by extract(epoch from ((payload->>'paidAt')::timestamptz-(payload->>'reportedAt')::timestamptz))/60),0)::float8 from shop.orders where payload->>'createdAt'>=${since} and payload->>'status'='paid' and payload->>'reportedAt' is not null and (payload->>'totalVnd')::bigint>0) as "reviewMinutes",
      (select coalesce(sum((payload->>'totalVnd')::bigint),0)::float8 from shop.orders where payload->>'status'='paid') as revenue,
      (select count(*)::int from shop.orders where payload->>'status'='reported') as reported,
      (select count(*)::int from shop.products where payload->>'status'='active') as active,
      (select count(*)::int from shop.tickets where payload->>'status'='open') as open,
      (select count(*)::int from shop.jobs where payload->>'status'='queued') as queued,
      (select count(*)::int from shop.files where payload->>'status'='missing') as missing,
      (select count(*)::int from shop.outbox where payload->>'status'='failed') as failed,
      (select count(*)::int from shop.orders where payload->>'createdAt'>=${since} and (payload->>'totalVnd')::bigint>0) as created,
      (select count(*)::int from shop.orders where payload->>'createdAt'>=${since} and (payload->>'totalVnd')::bigint>0 and payload->>'status'='paid') as paid,
      (select count(*)::int from shop.orders where payload->>'createdAt'>=${since} and (payload->>'totalVnd')::bigint=0 and payload->>'status'='paid') as free,
      (select count(distinct o.id)::int from shop.downloads d join shop.entitlements e on e.id=d.entitlement_id join shop.orders o on o.id=e.order_id where o.payload->>'createdAt'>=${since} and o.payload->>'status'='paid' and (o.payload->>'totalVnd')::bigint>0) as downloaded`),
    repo.read<{
      event: string;
      visits: number;
    }>(sql`select event,sum(visits)::int visits from shop.store_activity where day>=current_date-29
      ${filters.device ? sql`and device=${filters.device}` : sql``} ${filters.kind ? sql`and kind=${filters.kind}` : sql``} ${filters.source ? sql`and source=${filters.source}` : sql``} group by event`),
    repo.read<{ payload: Tables["orders"] }>(
      sql`select payload from shop.orders where payload->>'status' in ('reported','support') order by coalesce(payload->>'reportedAt',payload->>'createdAt'),id limit 8`,
    ),
    repo.read<{ payload: Tables["tickets"] }>(
      sql`select payload from shop.tickets where payload->>'status'='open' order by payload->>'createdAt',id limit 5`,
    ),
    repo.read<{ payload: PreviewJob }>(
      sql`select payload from shop.jobs where payload->>'status'='failed' or (payload->>'status'='processing' and (payload->>'leaseUntil')::timestamptz < now()) or payload->>'status'='queued' order by payload->>'createdAt',id limit 5`,
    ),
    repo.read<{ payload: Tables["outbox"] }>(
      sql`select payload from shop.outbox where payload->>'status'='failed' order by payload->>'nextAt',id limit 5`,
    ),
  ]);
  return {
    metrics: {
      ...counts[0],
      activity: Object.fromEntries(activity.map((a) => [a.event, a.visits])),
    },
    orders: orders.map((r) => visibleOrder(r.payload)),
    tickets: tickets.map((r) => r.payload),
    jobs: jobs.map((r) => r.payload),
    outbox: outbox.map((r) => r.payload),
  };
}
export async function workspace(
  repo: Repository,
  query: z.infer<typeof workspaceInput>,
) {
  const { section, id, page } = query;
  const base = {
    products: [],
    categories: [],
    offers: [],
    orders: [],
    coupons: [],
    jobs: [],
    files: [],
    audit: [],
    outbox: [],
    accounts: [],
    tickets: [],
  };
  const newest = sql`payload->>'createdAt' desc`;
  if (section === "overview")
    return { ...base, ...(await overview(repo, query)) };
  if (section === "orders" && id) {
    const order = await repo.get("orders", id);
    return { ...base, orders: order ? [visibleOrder(order)] : [] };
  }
  if (section === "products" && id) {
    const [products, categories, offers, files, jobs] = await Promise.all([
      repo.list("products"),
      repo.list("categories"),
      repo.list("offers"),
      repo.list("files"),
      repo.list("jobs"),
    ]);
    return { ...base, products, categories, offers, files, jobs };
  }
  if (section === "notifications" && query.item) {
    const item = await repo.get("outbox", query.item);
    return { ...base, outbox: item ? [item] : [] };
  }
  if (section === "settings")
    return {
      ...base,
      products: await repo.list("products"),
      settings: await repo.get("settings", "store"),
    };
  if (section === "uploads") {
    const [files, jobs] = await Promise.all([
      repo.list("files"),
      repo.list("jobs"),
    ]);
    return { ...base, files, jobs };
  }
  if (section === "coupons") {
    const [products, coupons] = await Promise.all([
      repo.list("products"),
      repo.list("coupons"),
    ]);
    return { ...base, products, coupons };
  }
  if (section === "categories")
    return { ...base, categories: await repo.list("categories") };
  if (section === "orders") {
    const { rows, pagination } = await pageOf(repo, "orders", page, newest);
    return { ...base, orders: rows.map(visibleOrder), pagination };
  }
  const lists = {
    products: ["products", sql`id`],
    customers: ["accounts", newest],
    support: ["tickets", sql`payload->>'createdAt'`],
    notifications: ["outbox", sql`payload->>'nextAt' desc`],
    audit: ["audit", newest],
  } as const;
  const [table, order] = lists[section];
  const { rows, pagination } = await pageOf(repo, table, page, order);
  return { ...base, [table]: rows, pagination };
}
