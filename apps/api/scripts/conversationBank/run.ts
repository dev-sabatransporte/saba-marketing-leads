import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config as loadEnv } from 'dotenv';
import type { ProductSearch } from '../../src/modules/assistant/application/ports/out/AssistantModelPort';
import { ModelUnavailableError } from '../../src/modules/assistant/domain/AssistantErrors';
import { buildInstructions } from '../../src/modules/assistant/domain/instructions';
import {
  MAX_PRODUCT_SEARCHES,
  tooManySearchesDetail,
} from '../../src/modules/assistant/domain/product';
import { loadAssistantConfig } from '../../src/modules/assistant/infrastructure/assistantConfig';
import { AnthropicAssistantModel } from '../../src/modules/assistant/infrastructure/external/AnthropicAssistantModel';
import { BANK_CASES } from './cases';
import { BANK_STORES, searchBankCatalog } from './fixtures';
import { type BankCase, describeOutcome, evaluateCase } from './rules';
import {
  type BankCaseResult,
  type BankOutcome,
  type BankRun,
  failedChecks,
  RUNS_DIR,
} from './runs';
import { formatRules, formatVerdict, summarize } from './summary';

interface Options {
  name: string;
  only: string[];
  simpleReplies: boolean;
}

function parseOptions(argv: string[]): Options {
  const value = (flag: string) => {
    const index = argv.indexOf(flag);
    return index === -1 ? undefined : argv[index + 1];
  };
  return {
    name: value('--name') ?? new Date().toISOString().replace(/[:.]/g, '-'),
    only: value('--only')?.split(',').filter(Boolean) ?? [],
    // The setting ships on; `--long` checks the instructions without it.
    simpleReplies: !argv.includes('--long'),
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// Mirrors a real turn, with searches answered from the fake catalog.
async function playCase(
  model: AnthropicAssistantModel,
  instructions: string,
  bankCase: BankCase,
  simpleReplies: boolean
): Promise<BankOutcome> {
  const searches: ProductSearch[] = [];
  const queries = () => searches.map((s) => s.query);
  for (;;) {
    let reply: Awaited<ReturnType<AnthropicAssistantModel['reply']>>;
    try {
      reply = await model.reply({
        instructions,
        turns: bankCase.turns,
        searches,
        simpleReplies,
      });
    } catch (error: unknown) {
      const detail =
        error instanceof ModelUnavailableError
          ? `${error.reason}: ${error.message}`
          : errorMessage(error);
      return { kind: 'failed', detail, searches: queries() };
    }
    switch (reply.kind) {
      case 'answer':
        return { kind: 'answer', text: reply.text, searches: queries() };
      case 'fixed':
        return {
          kind: 'fixed',
          reply: reply.reply,
          ...(reply.product ? { product: reply.product } : {}),
          searches: queries(),
        };
      case 'show_catalog':
        return { kind: 'show_catalog', searches: queries() };
      case 'show_brand':
        return { kind: 'show_brand', brand: reply.brand, searches: queries() };
      case 'not_a_motorcycle':
        return { kind: 'not_a_motorcycle', searches: queries() };
      case 'handoff':
        return {
          kind: 'handoff',
          reason: reply.reason,
          ...(reply.product ? { product: reply.product } : {}),
          searches: queries(),
        };
      case 'search_products':
        if (searches.length === MAX_PRODUCT_SEARCHES) {
          return {
            kind: 'failed',
            detail: tooManySearchesDetail(),
            searches: queries(),
          };
        }
        searches.push({
          callId: reply.callId,
          query: reply.query,
          products: searchBankCatalog(reply.query),
        });
    }
  }
}

function printCase(bankCase: BankCase, result: BankCaseResult): void {
  const failed = failedChecks(result);
  const mark = failed.some((check) => check.critical)
    ? '✗✗'
    : failed.length
      ? '✗ '
      : '✓ ';
  const { outcome } = result;
  const searched = outcome.searches.length
    ? ` [buscó: ${outcome.searches.join(' | ')}]`
    : '';
  console.log(`${mark} ${result.id} → ${describeOutcome(outcome)}${searched}`);
  if (failed.length) console.log(`     (${bankCase.description})`);
  for (const check of failed) {
    console.log(
      `     ${check.critical ? 'CRÍTICA ' : ''}${check.rule}: ${check.detail}`
    );
  }
}

async function main(): Promise<void> {
  loadEnv({ path: join(__dirname, '../../.env'), quiet: true });
  const options = parseOptions(process.argv.slice(2));
  const config = loadAssistantConfig();
  if (!config.anthropicApiKey) {
    throw new Error('falta ASSISTANT_ANTHROPIC_API_KEY en apps/api/.env');
  }
  const model = new AnthropicAssistantModel(config);
  const instructions = buildInstructions(BANK_STORES, {
    simpleReplies: options.simpleReplies,
  });
  const cases = options.only.length
    ? BANK_CASES.filter((bankCase) => options.only.includes(bankCase.id))
    : BANK_CASES;

  console.log(
    `Banco de conversaciones: ${cases.length} casos contra ${config.model}\n`
  );
  const run: BankRun = {
    startedAt: new Date().toISOString(),
    model: config.model,
    simpleReplies: options.simpleReplies,
    cases: [],
  };
  // One at a time: the bank is small, and parallel calls hit the rate limit.
  for (const bankCase of cases) {
    const outcome = await playCase(
      model,
      instructions,
      bankCase,
      options.simpleReplies
    );
    const result = {
      id: bankCase.id,
      outcome,
      checks: evaluateCase(bankCase, outcome),
    };
    run.cases.push(result);
    printCase(bankCase, result);
  }

  const summary = summarize(run);
  console.log('\nPor regla:');
  for (const line of formatRules(summary)) console.log(`  ${line}`);
  console.log(`\n${formatVerdict(summary)}`);

  mkdirSync(RUNS_DIR, { recursive: true });
  const file = join(RUNS_DIR, `${options.name}.json`);
  writeFileSync(file, `${JSON.stringify(run, null, 2)}\n`);
  console.log(`\nCorrida guardada en ${file}`);
  if (!summary.approved) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(errorMessage(error));
  process.exitCode = 1;
});
