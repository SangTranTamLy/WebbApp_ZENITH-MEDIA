import { migrationNames } from "./migrations.js";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { Repository, type Database } from "./repository.js";

export async function connectLocal(dataDir?: string) {
  const client = new PGlite(dataDir);
  await client.transaction(async (tx) => {
    await tx.exec(
      "create schema if not exists shop; create table if not exists shop.migrations(name text primary key, applied_at timestamptz not null default now())",
    );
    const { rows } = await tx.query<{ name: string }>(
      "select name from shop.migrations",
    );
    const applied = new Set(rows.map((row) => row.name));
    // Adopt pre-journal demo databases without replaying their tables or triggers.
    const legacy = await tx.query<{
      base: boolean;
      security: boolean;
      ownership: boolean;
    }>(`select to_regclass('shop.products') is not null as base,
      to_regprocedure('shop.prevent_mutation()') is not null as security,
      exists(select 1 from information_schema.columns where table_schema='shop' and table_name='entitlements' and column_name='right_key') as ownership`);
    const installed = [
      legacy.rows[0].base,
      legacy.rows[0].security,
      legacy.rows[0].ownership,
    ];
    for (const [index, name] of migrationNames.entries()) {
      if (applied.has(name)) continue;
      if (!installed[index]) {
        const source = await readFile(
          fileURLToPath(new URL(`../../migrations/${name}`, import.meta.url)),
          "utf8",
        );
        await tx.exec(source.replace('CREATE SCHEMA "shop";', ""));
      }
      await tx.query("insert into shop.migrations(name) values($1)", [name]);
    }
  });
  const db = drizzle(client);
  return {
    repository: new Repository(db as unknown as Database),
    client,
    close: () => client.close(),
  };
}
