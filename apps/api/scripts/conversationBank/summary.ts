import { type BankRule, type BankRun, failedChecks } from './runs';

const NON_CRITICAL_THRESHOLD = 0.9;

export interface RuleStats {
  rule: BankRule;
  critical: boolean;
  passed: number;
  total: number;
}

export interface BankSummary {
  approved: boolean;
  criticalFailures: number;
  rules: RuleStats[];
  /** Non-critical rules under the threshold. */
  weakRules: BankRule[];
  /** Cases the model never finished: their critical rules went unchecked. */
  unfinishedCases: string[];
  failedCases: string[];
}

function ruleStats(run: BankRun): RuleStats[] {
  const byRule = new Map<BankRule, RuleStats>();
  for (const check of run.cases.flatMap((result) => result.checks)) {
    const stats = byRule.get(check.rule) ?? {
      rule: check.rule,
      critical: check.critical,
      passed: 0,
      total: 0,
    };
    stats.total += 1;
    if (check.passed) stats.passed += 1;
    byRule.set(check.rule, stats);
  }
  return [...byRule.values()];
}

// Per rule, not overall: a rule with few checks (courtesy) must not hide behind one in every case.
export function summarize(run: BankRun): BankSummary {
  const rules = ruleStats(run);
  const criticalFailures = rules
    .filter((stats) => stats.critical)
    .reduce((sum, stats) => sum + stats.total - stats.passed, 0);
  const weakRules = rules
    .filter(
      (stats) =>
        !stats.critical && stats.passed / stats.total < NON_CRITICAL_THRESHOLD
    )
    .map((stats) => stats.rule);
  const unfinishedCases = run.cases
    .filter((result) => result.outcome.kind === 'failed')
    .map((result) => result.id);
  return {
    approved:
      criticalFailures === 0 && !weakRules.length && !unfinishedCases.length,
    criticalFailures,
    rules,
    weakRules,
    unfinishedCases,
    failedCases: run.cases
      .filter((result) => failedChecks(result).length)
      .map((result) => result.id),
  };
}

export function formatRules(summary: BankSummary): string[] {
  return summary.rules.map(
    ({ rule, critical, passed, total }) =>
      `${critical ? '[crítica] ' : ''}${rule}: ${passed}/${total} (${((passed / total) * 100).toFixed(1)}%)`
  );
}

export function formatVerdict(summary: BankSummary): string {
  const weak = summary.weakRules.length
    ? summary.weakRules.join(', ')
    : 'ninguna';
  return [
    `críticas fallidas: ${summary.criticalFailures}`,
    `bajo 90%: ${weak}`,
    `sin terminar: ${summary.unfinishedCases.length}`,
    summary.approved ? 'APROBADO' : 'NO APROBADO',
  ].join(' · ');
}
