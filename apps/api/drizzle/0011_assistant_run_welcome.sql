ALTER TABLE "assistant_runs" ADD COLUMN "decided_by" text;--> statement-breakpoint
ALTER TABLE "assistant_runs" ADD COLUMN "fell_back_to_text" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "assistant_runs" ADD CONSTRAINT "assistant_runs_decided_by_check" CHECK ("assistant_runs"."decided_by" IN ('list', 'model'));