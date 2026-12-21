CREATE TABLE "dabus_attributes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dabus_attributes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"label" text NOT NULL,
	"type" text NOT NULL,
	"options_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dabus_attributes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "dabus_inventory_sources" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dabus_inventory_sources_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"code" text NOT NULL,
	"name" text,
	"description" text,
	"email" text,
	"contact_name" text,
	"country_id" text,
	"region_code" text,
	"city" text,
	"street" text,
	"postcode" text,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "dabus_inventory_sources_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE INDEX "dabus_attributes_updated_at_idx" ON "dabus_attributes" USING btree ("updated_at");--> statement-breakpoint
CREATE INDEX "dabus_inventory_sources_updated_at_idx" ON "dabus_inventory_sources" USING btree ("updated_at");