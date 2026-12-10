CREATE OR REPLACE FUNCTION shop.fold_text(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
 SELECT replace(regexp_replace(normalize(lower(coalesce(value,'')), NFD), '[̀-ͯ]', '', 'g'), 'đ','d')
$$;
CREATE INDEX IF NOT EXISTS catalog_priority ON shop.products (((payload->'published'->>'priority')::int) DESC, id) WHERE payload->>'status'='active';
CREATE INDEX IF NOT EXISTS catalog_category ON shop.products ((payload->'published'->>'categoryId')) WHERE payload->>'status'='active';
CREATE INDEX IF NOT EXISTS catalog_recent ON shop.products ((payload->>'publishedAt') DESC,id) WHERE payload->>'status'='active';
CREATE INDEX IF NOT EXISTS offer_product_lookup ON shop.offers (product_id);
CREATE INDEX IF NOT EXISTS order_coupon_lookup ON shop.orders ((payload->>'couponId'));
