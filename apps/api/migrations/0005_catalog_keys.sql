-- Filtering and ranking use compact fields without unpacking the product's complete draft.
CREATE FUNCTION shop.catalog_tag_array(value jsonb) RETURNS text[]
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT ARRAY(SELECT jsonb_array_elements_text(coalesce(value,'[]'::jsonb)))
$$;
ALTER TABLE shop.products
  ADD COLUMN catalog_status text GENERATED ALWAYS AS (payload->>'status') STORED,
  ADD COLUMN catalog_category text GENERATED ALWAYS AS (payload->'published'->>'categoryId') STORED,
  ADD COLUMN catalog_rank integer GENERATED ALWAYS AS ((payload->'published'->>'priority')::integer) STORED,
  ADD COLUMN catalog_tags text[] GENERATED ALWAYS AS (shop.catalog_tag_array(payload->'published'->'tags')) STORED;
CREATE INDEX catalog_browse ON shop.products (catalog_rank DESC,id) INCLUDE(catalog_category) WHERE catalog_status='active';
CREATE INDEX catalog_in_category ON shop.products (catalog_category,catalog_rank DESC,id) WHERE catalog_status='active';
CREATE INDEX catalog_public_tags ON shop.products USING gin (catalog_tags) WHERE catalog_status='active';
