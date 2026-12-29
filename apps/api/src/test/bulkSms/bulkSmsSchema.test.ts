import {
  countSmsSegments,
  sanitizeSms,
  startBulkSmsSchema,
} from '@repo/schemas';
import { describe, expect, it } from 'vitest';

describe('bulk SMS text', () => {
  it.each([
    ['¡Feliz año, José! 🎉', 'Feliz ano, Jose!'],
    ['  dos   espacios\ny línea ', 'dos espacios y linea'],
    ['Ve a saba.com/x?a=1&b=2 (50%)', 'Ve a saba.com/x?a=1&b=2 (50%)'],
    ['🎉', ''],
  ])('goes out without accents or symbols: %j', (text, sent) => {
    expect(sanitizeSms(text)).toBe(sent);
  });

  it.each([
    [0, 0],
    [1, 1],
    [160, 1],
    [161, 2],
    [306, 2],
    [307, 3],
  ])('%i characters are %i segments', (length, segments) => {
    expect(countSmsSegments('x'.repeat(length))).toBe(segments);
  });

  it('is measured once sanitized', () => {
    const text = `${'x'.repeat(160)}🎉`;
    expect(startBulkSmsSchema.parse({ message: text }).message).toHaveLength(
      160
    );
    expect(
      startBulkSmsSchema.safeParse({ message: 'x'.repeat(161) }).success
    ).toBe(false);
    expect(startBulkSmsSchema.safeParse({ message: '🎉' }).success).toBe(false);
  });
});
