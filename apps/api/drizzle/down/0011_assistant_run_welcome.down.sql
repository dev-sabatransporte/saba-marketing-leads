ALTER TABLE "assistant_runs" DROP CONSTRAINT IF EXISTS "assistant_runs_decided_by_check";
ALTER TABLE "assistant_runs" DROP COLUMN IF EXISTS "fell_back_to_text";
ALTER TABLE "assistant_runs" DROP COLUMN IF EXISTS "decided_by";
