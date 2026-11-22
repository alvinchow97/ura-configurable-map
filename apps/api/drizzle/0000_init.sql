CREATE TABLE "configurations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dataset_id" text NOT NULL,
	"owner_id" uuid,
	"name" text NOT NULL,
	"description" text,
	"visibility" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"schema_version" integer DEFAULT 1 NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone,
	CONSTRAINT "configurations_owner_dataset_name" UNIQUE NULLS NOT DISTINCT("owner_id","dataset_id","name"),
	CONSTRAINT "configurations_visibility_valid" CHECK ("configurations"."visibility" IN ('system', 'private', 'published')),
	CONSTRAINT "configurations_system_iff_no_owner" CHECK (("configurations"."visibility" = 'system') = ("configurations"."owner_id" IS NULL)),
	CONSTRAINT "configurations_default_is_system" CHECK (NOT "configurations"."is_default" OR "configurations"."visibility" = 'system'),
	CONSTRAINT "configurations_published_at_iff_published" CHECK (("configurations"."visibility" = 'published') = ("configurations"."published_at" IS NOT NULL)),
	CONSTRAINT "configurations_name_length" CHECK (char_length(btrim("configurations"."name")) BETWEEN 1 AND 100 AND "configurations"."name" = btrim("configurations"."name")),
	CONSTRAINT "configurations_description_length" CHECK ("configurations"."description" IS NULL OR char_length("configurations"."description") <= 500),
	CONSTRAINT "configurations_schema_version_positive" CHECK ("configurations"."schema_version" >= 1),
	CONSTRAINT "configurations_body_is_object" CHECK (jsonb_typeof("configurations"."body") = 'object')
);
--> statement-breakpoint
CREATE TABLE "datasets" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"layer_url" text NOT NULL,
	"fields" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "datasets_id_slug" CHECK ("datasets"."id" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "datasets_fields_is_array" CHECK (jsonb_typeof("datasets"."fields") = 'array')
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "configurations" ADD CONSTRAINT "configurations_dataset_id_datasets_id_fk" FOREIGN KEY ("dataset_id") REFERENCES "public"."datasets"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configurations" ADD CONSTRAINT "configurations_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "configurations_one_default_per_dataset" ON "configurations" USING btree ("dataset_id") WHERE "configurations"."is_default";--> statement-breakpoint
CREATE INDEX "configurations_dataset_visibility_idx" ON "configurations" USING btree ("dataset_id","visibility");--> statement-breakpoint
CREATE INDEX "configurations_owner_idx" ON "configurations" USING btree ("owner_id");