// Scratch probe for #110 — not committed.
import { join } from 'node:path';
import { config as loadEnv } from 'dotenv';
import type { ProductSearch } from '../../src/modules/assistant/application/ports/out/AssistantModelPort';
import { buildInstructions } from '../../src/modules/assistant/domain/instructions';
import { loadAssistantConfig } from '../../src/modules/assistant/infrastructure/assistantConfig';
import { AnthropicAssistantModel } from '../../src/modules/assistant/infrastructure/external/AnthropicAssistantModel';
import { BANK_CASES } from './cases';
import { BANK_STORES, searchBankCatalog } from './fixtures';

const mode = process.argv[2] ?? 'adaptive'; // adaptive | disabled
const runs = Number(process.argv[3] ?? '5');
const maxTokens = Number(process.argv[4] ?? '0'); // 0 = keep adapter's
const ids = ['welcome-not-with-a-brand', 'courtesy-name-brand'];

interface Probe {
  stop?: string;
  out?: number;
  blocks?: string;
}
let last: Probe = {};

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  let body = init?.body;
  if (typeof body === 'string') {
    const json = JSON.parse(body);
    if (mode === 'disabled') json.thinking = { type: 'disabled' };
    else json.thinking = { type: 'adaptive', display: 'summarized' };
    if (maxTokens) json.max_tokens = maxTokens;
    body = JSON.stringify(json);
  }
  const res = await realFetch(input, { ...init, body });
  const copy = await res.clone().json();
  last = {
    stop: copy.stop_reason,
    out: copy.usage?.output_tokens,
    blocks: (copy.content ?? [])
      .map(
        (b: {
          type: string;
          text?: string;
          thinking?: string;
          name?: string;
        }) =>
          b.type === 'text'
            ? `text(${b.text?.length}ch)`
            : b.type === 'thinking'
              ? `thinking(${b.thinking?.length}ch)`
              : b.type === 'tool_use'
                ? `tool:${b.name}`
                : b.type
      )
      .join(' + '),
  };
  return res;
};

async function main(): Promise<void> {
  loadEnv({ path: join(__dirname, '../../.env'), quiet: true });
  const config = loadAssistantConfig();
  const model = new AnthropicAssistantModel(config);
  const instructions = buildInstructions(BANK_STORES, { simpleReplies: true });
  console.log(
    `model=${config.model} mode=${mode} runs=${runs} max=${maxTokens || 'adapter'}`
  );
  for (const id of ids) {
    const bankCase = BANK_CASES.find((c) => c.id === id);
    if (!bankCase) throw new Error(id);
    for (let i = 0; i < runs; i++) {
      const searches: ProductSearch[] = [];
      const steps: string[] = [];
      for (let step = 0; step < 4; step++) {
        try {
          const reply = await model.reply({
            instructions,
            turns: bankCase.turns,
            searches,
            simpleReplies: true,
          });
          steps.push(`[${last.out} ${last.stop}: ${last.blocks}]`);
          if (reply.kind !== 'search_products') break;
          searches.push({
            callId: reply.callId,
            query: reply.query,
            products: searchBankCatalog(reply.query),
          });
        } catch (error: unknown) {
          steps.push(
            `[${last.out} ${last.stop}: ${last.blocks}] FAIL ${error instanceof Error ? error.message : String(error)}`
          );
          break;
        }
      }
      console.log(`${id} #${i + 1}: ${steps.join(' → ')}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
