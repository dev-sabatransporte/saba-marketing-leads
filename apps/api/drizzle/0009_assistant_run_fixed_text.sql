ALTER TABLE "assistant_runs" ADD COLUMN "fixed_text" text;--> statement-breakpoint
ALTER TABLE "assistant_runs" ADD COLUMN "fixed_text_variant" integer;--> statement-breakpoint
ALTER TABLE "assistant_runs" ADD CONSTRAINT "assistant_runs_fixed_text_check" CHECK (("assistant_runs"."fixed_text" IS NULL) = ("assistant_runs"."fixed_text_variant" IS NULL));