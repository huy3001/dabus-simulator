ALTER TABLE "dabus_shipments" ADD COLUMN "items_json" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
UPDATE "dabus_shipments"
SET "items_json" = "payload" -> 'items'
WHERE jsonb_typeof("payload" -> 'items') = 'array';