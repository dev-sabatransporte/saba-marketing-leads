import { compareRuns } from './changes';
import { describeOutcome } from './rules';
import { type BankCaseResult, failedChecks, loadRun } from './runs';
import { formatVerdict, summarize } from './summary';

function describeResult(result: BankCaseResult | null): string {
  if (!result) return '(no está)';
  const failed = failedChecks(result).map((check) => check.rule);
  return `${describeOutcome(result.outcome)}${failed.length ? `  ✗ ${failed.join(', ')}` : '  ✓'}`;
}

function main(): void {
  const [beforeName, afterName] = process.argv.slice(2);
  if (!beforeName || !afterName) {
    console.error('Uso: npm -C apps/api run bank:compare -- <antes> <después>');
    process.exitCode = 1;
    return;
  }
  const before = loadRun(beforeName);
  const after = loadRun(afterName);
  const changes = compareRuns(before, after);

  console.log(
    `Antes: ${beforeName} (${before.model}) · Después: ${afterName} (${after.model})\n`
  );
  if (before.model !== after.model) {
    console.log('Ojo: las corridas usaron modelos distintos.\n');
  }
  if (before.simpleReplies !== after.simpleReplies) {
    console.log(
      'Ojo: una corrida usó "Respuestas simples" y la otra no (--long).\n'
    );
  }
  if (!changes.length) console.log('Ningún caso cambió.');
  for (const change of changes) {
    console.log(change.id);
    console.log(`  antes:   ${describeResult(change.before)}`);
    console.log(`  después: ${describeResult(change.after)}`);
  }

  console.log(`\nAntes:   ${formatVerdict(summarize(before))}`);
  console.log(`Después: ${formatVerdict(summarize(after))}`);
}

main();
