ALTER TABLE "assistant_runs" DROP CONSTRAINT IF EXISTS "assistant_runs_fixed_text_check";
ALTER TABLE "assistant_runs" DROP COLUMN IF EXISTS "fixed_text_variant";
ALTER TABLE "assistant_runs" DROP COLUMN IF EXISTS "fixed_text";
