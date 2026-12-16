import { decisionLabel } from './rules';
import { type BankCaseResult, type BankRun, failedChecks } from './runs';

export interface BankChange {
  id: string;
  before: BankCaseResult | null;
  after: BankCaseResult | null;
}

function fingerprint(result: BankCaseResult): string {
  const failed = failedChecks(result)
    .map((check) => check.rule)
    .sort();
  return `${decisionLabel(result.outcome)}|${result.outcome.product ?? ''}|${failed.join(',')}`;
}

/**
 * Cases whose decision or failed rules changed, and cases in only one run. A
 * reworded answer that passes the same rules is not a change.
 */
export function compareRuns(before: BankRun, after: BankRun): BankChange[] {
  const ids = [
    ...before.cases.map((result) => result.id),
    ...after.cases
      .map((result) => result.id)
      .filter((id) => !before.cases.some((result) => result.id === id)),
  ];
  return ids.flatMap((id) => {
    const was = before.cases.find((result) => result.id === id) ?? null;
    const is = after.cases.find((result) => result.id === id) ?? null;
    if (was && is && fingerprint(was) === fingerprint(is)) return [];
    return [{ id, before: was, after: is }];
  });
}
