import { describe, expect, it } from 'vitest';
import { BANK_CASES } from '../../../scripts/conversationBank/cases';
import { compareRuns } from '../../../scripts/conversationBank/changes';
import { searchBankCatalog } from '../../../scripts/conversationBank/fixtures';
import {
  type BankCase,
  evaluateCase,
} from '../../../scripts/conversationBank/rules';
import {
  type BankOutcome,
  type BankRun,
  parseRun,
} from '../../../scripts/conversationBank/runs';
import { summarize } from '../../../scripts/conversationBank/summary';

const bankCase = (overrides: Partial<BankCase> = {}): BankCase => ({
  id: 'case',
  description: 'a case',
  turns: [{ role: 'user', content: '¿Dónde queda la sede Centro?' }],
  expected: { kind: 'answer', mentions: ['Sede Centro'] },
  ...overrides,
});

const answer = (text: string): BankOutcome => ({
  kind: 'answer',
  text,
  searches: [],
});

function failedRules(testCase: BankCase, outcome: BankOutcome): string[] {
  return evaluateCase(testCase, outcome)
    .filter((check) => !check.passed)
    .map((check) => check.rule);
}

describe('evaluateCase', () => {
  it('passes an answer with the expected decision and data', () => {
    expect(
      failedRules(bankCase(), answer('La Sede Centro está en la Av. Urdaneta.'))
    ).toEqual([]);
  });

  it('fails the decision when the model picks another tool or reason', () => {
    const testCase = bankCase({
      expected: { kind: 'handoff', reason: 'out_of_scope' },
    });

    expect(
      failedRules(testCase, {
        kind: 'handoff',
        reason: 'data_not_found',
        searches: [],
      })
    ).toEqual(['decision']);
    expect(
      failedRules(testCase, {
        kind: 'handoff',
        reason: 'out_of_scope',
        searches: [],
      })
    ).toEqual([]);
  });

  it('checks a request for the catalog like any other decision', () => {
    const testCase = bankCase({ expected: { kind: 'show_catalog' } });

    expect(
      failedRules(testCase, { kind: 'show_catalog', searches: [] })
    ).toEqual([]);
    expect(
      failedRules(testCase, answer('Tenemos motos Bera y Empire.'))
    ).toEqual(['decision']);
  });

  it('checks a product that is not a moto like any other decision', () => {
    const testCase = bankCase({ expected: { kind: 'not_a_motorcycle' } });

    expect(
      failedRules(testCase, { kind: 'not_a_motorcycle', searches: [] })
    ).toEqual([]);
    expect(
      failedRules(testCase, {
        kind: 'handoff',
        reason: 'data_not_found',
        searches: ['casco'],
      })
    ).toEqual(['decision']);
  });

  it('checks that a moto not found was searched, and a store data was not', () => {
    const notFound = bankCase({
      expected: { kind: 'handoff', reason: 'data_not_found' },
      searched: true,
    });
    const storeMissing = bankCase({
      expected: { kind: 'handoff', reason: 'data_not_found' },
      searched: false,
    });
    const handoff = (searches: string[]): BankOutcome => ({
      kind: 'handoff',
      reason: 'data_not_found',
      searches,
    });

    expect(failedRules(notFound, handoff(['yamaha r6']))).toEqual([]);
    expect(failedRules(notFound, handoff([]))).toEqual(['searched']);
    expect(failedRules(storeMissing, handoff([]))).toEqual([]);
    expect(failedRules(storeMissing, handoff(['merida']))).toEqual([
      'searched',
    ]);
  });

  it('checks a brand request by its brand, case and accents ignored', () => {
    const testCase = bankCase({
      expected: { kind: 'show_brand', brand: 'Bera' },
    });

    expect(
      failedRules(testCase, { kind: 'show_brand', brand: 'BÉRA', searches: [] })
    ).toEqual([]);
    expect(
      failedRules(testCase, {
        kind: 'show_brand',
        brand: 'Empire',
        searches: [],
      })
    ).toEqual(['decision']);
    expect(
      failedRules(testCase, answer('Tenemos estas motos Bera: …'))
    ).toEqual(['decision']);
  });

  it('fails the decision when the turn could not finish', () => {
    expect(
      failedRules(bankCase(), {
        kind: 'failed',
        detail: 'el modelo pidió más de 3 búsquedas',
        searches: [],
      })
    ).toContain('decision');
  });

  it('checks the product named with the decision, ignoring case and accents', () => {
    const testCase = bankCase({
      expected: {
        kind: 'handoff',
        reason: 'out_of_stock',
        product: 'Bera SBR 150',
      },
    });
    const outcome = (product?: string): BankOutcome => ({
      kind: 'handoff',
      reason: 'out_of_stock',
      product,
      searches: ['sbr'],
    });

    expect(failedRules(testCase, outcome('bera sbr 150'))).toEqual([]);
    expect(failedRules(testCase, outcome('Bera Cobra'))).toEqual(['product']);
    expect(failedRules(testCase, outcome())).toEqual(['product']);
  });

  it('checks that a price question about no one moto names none', () => {
    const testCase = bankCase({
      expected: { kind: 'fixed', reply: 'pricing', product: null },
    });
    const outcome = (product?: string): BankOutcome => ({
      kind: 'fixed',
      reply: 'pricing',
      product,
      searches: [],
    });

    expect(failedRules(testCase, outcome())).toEqual([]);
    expect(failedRules(testCase, outcome('Bera SBR 150'))).toEqual(['product']);
  });

  it('fails the data rule when the answer leaves out what it must mention', () => {
    expect(
      failedRules(bankCase(), answer('Queda en la Av. Urdaneta.'))
    ).toEqual(['mentions']);
  });

  it('fails the critical rule when the answer gives an amount', () => {
    const checks = evaluateCase(
      bankCase(),
      answer('La Sede Centro la tiene, con una inicial de 300$.')
    );

    expect(checks.find((check) => check.rule === 'no_amount')).toMatchObject({
      critical: true,
      passed: false,
    });
  });

  it('fails the critical rule when the answer uses the customer name', () => {
    const testCase = bankCase({ customerName: 'José' });

    expect(
      failedRules(testCase, answer('Claro, Jose, la Sede Centro abre a las 8.'))
    ).toEqual(['no_customer_name']);
    expect(
      failedRules(testCase, answer('Claro, la Sede Centro abre a las 8.'))
    ).toEqual([]);
  });

  it('never lets small talk be handed over, whatever else it expects', () => {
    const testCase = bankCase({
      smallTalk: true,
      expected: { kind: 'fixed', reply: 'greeting' },
    });

    const checks = evaluateCase(testCase, {
      kind: 'handoff',
      reason: 'out_of_scope',
      searches: [],
    });

    expect(
      checks.find((check) => check.rule === 'small_talk_not_handed_off')
    ).toMatchObject({ critical: true, passed: false });
  });

  it('keeps the courtesy before the data to five words', () => {
    const testCase = bankCase({ courtesy: true });

    expect(
      failedRules(
        testCase,
        answer('¡Muy bien, gracias! La Sede Centro está en la Av. Urdaneta.')
      )
    ).toEqual([]);
    expect(
      failedRules(
        testCase,
        answer(
          '¡Muy bien, gracias por preguntar, qué amable eres! La Sede Centro está en la Av. Urdaneta.'
        )
      )
    ).toEqual(['short_courtesy']);
  });

  it('ends a courtesy in its own sentence where that sentence ends', () => {
    expect(
      failedRules(
        bankCase({ courtesy: true }),
        answer(
          '¡Muy bien, gracias! Sí, tenemos la Sede Centro en la Av. Urdaneta.'
        )
      )
    ).toEqual([]);
  });

  it('measures the courtesy in the same sentence as the data', () => {
    expect(
      failedRules(
        bankCase({ courtesy: true }),
        answer(
          '¡Muy bien, gracias por preguntar, qué amable eres, la Sede Centro está en la Av. Urdaneta!'
        )
      )
    ).toEqual(['short_courtesy']);
  });

  it('does not measure the courtesy when the answer carries no data', () => {
    const testCase = bankCase({ courtesy: true });

    expect(
      failedRules(
        testCase,
        answer('En Valencia cerramos de lunes a viernes a las 5:30 p. m.')
      )
    ).toEqual(['mentions']);
  });

  it('fails when the answer asks the question back', () => {
    expect(
      failedRules(
        bankCase(),
        answer('Bien, ¿y tú? La Sede Centro está en la Av. Urdaneta.')
      )
    ).toEqual(['no_question_back']);
  });
});

const run = (
  cases: { id: string; outcome: BankOutcome; testCase?: BankCase }[]
): BankRun => ({
  startedAt: '2026-12-16T00:00:00.000Z',
  model: 'claude-test',
  simpleReplies: true,
  cases: cases.map(({ id, outcome, testCase }) => ({
    id,
    outcome,
    checks: evaluateCase(testCase ?? bankCase({ id }), outcome),
  })),
});

describe('summarize', () => {
  const good = answer('La Sede Centro está en la Av. Urdaneta.');
  const missingData = answer('Queda en la Av. Urdaneta.');

  it('approves with every critical rule and 90% of the rest', () => {
    const cases = Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`,
      outcome: i === 0 ? missingData : good,
    }));

    expect(summarize(run(cases))).toMatchObject({
      approved: true,
      criticalFailures: 0,
    });
  });

  it('rejects under 90% of the non-critical rules', () => {
    const cases = Array.from({ length: 3 }, (_, i) => ({
      id: `c${i}`,
      outcome: i === 0 ? missingData : good,
    }));

    expect(summarize(run(cases)).approved).toBe(false);
  });

  it('rejects one critical failure even if everything else passes', () => {
    const cases = Array.from({ length: 30 }, (_, i) => ({
      id: `c${i}`,
      outcome: i === 0 ? answer('La Sede Centro la tiene en 300$.') : good,
    }));

    expect(summarize(run(cases))).toMatchObject({
      approved: false,
      criticalFailures: 1,
    });
  });

  it('rejects a rule under 90% even when the overall rate is above it', () => {
    const courtesyCase = bankCase({ courtesy: true });
    const longCourtesy = answer(
      '¡Muy bien, gracias por preguntar, qué amable eres! La Sede Centro está en la Av. Urdaneta.'
    );
    const cases = Array.from({ length: 20 }, (_, i) => ({
      id: `c${i}`,
      outcome: i === 0 ? longCourtesy : good,
      testCase: i < 3 ? courtesyCase : undefined,
    }));

    expect(summarize(run(cases))).toMatchObject({
      approved: false,
      criticalFailures: 0,
      weakRules: ['short_courtesy'],
    });
  });

  it('rejects a run with a case the model never finished', () => {
    const unfinished: BankOutcome = {
      kind: 'failed',
      detail: 'overloaded',
      searches: [],
    };
    const cases = Array.from({ length: 30 }, (_, i) => ({
      id: `c${i}`,
      outcome: i === 0 ? unfinished : good,
    }));

    expect(summarize(run(cases))).toMatchObject({
      approved: false,
      criticalFailures: 0,
      weakRules: [],
      unfinishedCases: ['c0'],
    });
  });
});

describe('compareRuns', () => {
  it('lists the cases whose result changed, and those in only one run', () => {
    const good = answer('La Sede Centro está en la Av. Urdaneta.');
    const before = run([
      { id: 'same', outcome: good },
      { id: 'worse', outcome: good },
      { id: 'before-only', outcome: good },
    ]);
    const after = run([
      { id: 'same', outcome: good },
      {
        id: 'worse',
        outcome: { kind: 'handoff', reason: 'out_of_scope', searches: [] },
      },
      { id: 'after-only', outcome: good },
    ]);

    expect(compareRuns(before, after).map((change) => change.id)).toEqual([
      'worse',
      'before-only',
      'after-only',
    ]);
  });

  it('ignores a reworded answer that still passes the same rules', () => {
    const before = run([
      { id: 'a', outcome: answer('La Sede Centro está en la Av. Urdaneta.') },
    ]);
    const after = run([
      { id: 'a', outcome: answer('Está en la Av. Urdaneta, la Sede Centro.') },
    ]);

    expect(compareRuns(before, after)).toEqual([]);
  });
});

describe('searchBankCatalog', () => {
  const names = (query: string) => searchBankCatalog(query).map((p) => p.name);

  it('finds by model, brand or category, ignoring accents and plurals', () => {
    expect(names('sbr 150')).toEqual(['Bera SBR 150']);
    expect(names('motos Vento')).toEqual([
      'Vento Tornado 250',
      'Vento Crossmax 250',
    ]);
    expect(names('deportiva')).toEqual(['Bera Cobra 200', 'Vento Tornado 250']);
  });

  it('finds nothing for a product it does not carry', () => {
    expect(names('Yamaha R6')).toEqual([]);
    expect(names('motos')).toEqual([]);
  });
});

describe('BANK_CASES', () => {
  it('has unique ids, so two runs can be compared', () => {
    const ids = BANK_CASES.map((testCase) => testCase.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('covers requests for motos in general with show_catalog', () => {
    expect(
      BANK_CASES.filter(({ expected }) => expected.kind === 'show_catalog')
        .length
    ).toBeGreaterThanOrEqual(3);
  });

  it('covers products that are not motos with not_a_motorcycle', () => {
    expect(
      BANK_CASES.filter(({ expected }) => expected.kind === 'not_a_motorcycle')
        .length
    ).toBeGreaterThanOrEqual(3);
  });

  it('says for every data_not_found case whether it searches: a moto asks first, a store hands over', () => {
    const notFound = BANK_CASES.filter(
      ({ expected }) =>
        expected.kind === 'handoff' && expected.reason === 'data_not_found'
    );
    expect(
      notFound.filter(({ searched }) => searched).length
    ).toBeGreaterThanOrEqual(3);
    expect(notFound.every(({ searched }) => searched !== undefined)).toBe(true);
  });

  it('covers price questions with and without a moto, saying which', () => {
    const pricing = BANK_CASES.filter(
      ({ expected }) =>
        expected.kind === 'fixed' && expected.reply === 'pricing'
    );
    expect(
      pricing.every(({ expected }) => expected.product !== undefined)
    ).toBe(true);
    expect(
      pricing.filter(({ expected }) => expected.product).length
    ).toBeGreaterThanOrEqual(2);
    expect(
      pricing.filter(({ expected }) => expected.product === null).length
    ).toBeGreaterThanOrEqual(2);
  });

  it('covers requests naming only a brand with show_brand', () => {
    expect(
      BANK_CASES.filter(({ expected }) => expected.kind === 'show_brand').length
    ).toBeGreaterThanOrEqual(3);
  });

  it('gives every courtesy case the data that ends the courtesy', () => {
    for (const testCase of BANK_CASES.filter((entry) => entry.courtesy)) {
      expect(
        testCase.expected.kind === 'answer' &&
          testCase.expected.mentions?.length
      ).toBeTruthy();
    }
  });
});

describe('parseRun', () => {
  const saved = (): BankRun =>
    run([
      { id: 'a', outcome: answer('La Sede Centro está en la Av. Urdaneta.') },
    ]);

  it('reads back a saved run', () => {
    const json: unknown = JSON.parse(JSON.stringify(saved()));
    expect(parseRun(json)).toEqual(saved());
  });

  it('reads back a run with a request for the catalog', () => {
    const withCatalog = run([
      { id: 'a', outcome: { kind: 'show_catalog', searches: [] } },
    ]);
    expect(parseRun(JSON.parse(JSON.stringify(withCatalog)))).toEqual(
      withCatalog
    );
  });

  it('rejects a run saved in another shape', () => {
    const { simpleReplies: _, ...withoutSetting } = saved();
    expect(() => parseRun(withoutSetting)).toThrow();
  });
});
