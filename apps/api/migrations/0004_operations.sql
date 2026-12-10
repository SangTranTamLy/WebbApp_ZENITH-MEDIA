CREATE TABLE shop.store_activity (
  day date NOT NULL DEFAULT CURRENT_DATE,
  event text NOT NULL,
  device text NOT NULL,
  kind text NOT NULL,
  source text NOT NULL,
  visits integer NOT NULL DEFAULT 1,
  PRIMARY KEY (day, event, device, kind, source)
);
ALTER TABLE shop.store_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shop.store_activity FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON shop.store_activity FROM %I',r);
    END IF;
  END LOOP;
END $$;
CREATE INDEX order_created ON shop.orders ((payload->>'createdAt') DESC,id);
CREATE INDEX order_review ON shop.orders ((COALESCE(payload->>'reportedAt',payload->>'createdAt')),id) WHERE payload->>'status' IN ('reported','support');
CREATE INDEX delivery_due ON shop.outbox ((payload->>'nextAt'),id) WHERE payload->>'status' IN ('queued','failed','sending');
CREATE INDEX media_queue ON shop.jobs ((payload->>'createdAt'),id) WHERE payload->>'status' IN ('queued','processing');
CREATE INDEX download_entitlement ON shop.downloads (entitlement_id);
