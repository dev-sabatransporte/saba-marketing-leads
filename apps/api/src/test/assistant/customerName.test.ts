import { describe, expect, it } from 'vitest';
import {
  customerFirstName,
  firstNameFromProfile,
  firstNameFromSaba,
} from '../../modules/assistant/domain/customerName';

describe('firstNameFromProfile', () => {
  it.each([
    ['María José', 'María'],
    ['JUAN carlos', 'Juan'],
    ['andreína', 'Andreína'],
    ['  Pedro  Pérez ', 'Pedro'],
    ['✨ Carmen ✨', 'Carmen'],
    ['Luis!!', 'Luis'],
    ['Ana-María', 'Ana'],
    ['Ma.José', 'Ma'],
  ])('uses the first name of %o: %o', (profile, name) => {
    expect(firstNameFromProfile(profile)).toBe(name);
  });

  it.each([
    ['only emoji and signs', '💕✨'],
    ['empty', ''],
    ['only spaces', '   '],
    ['numbers', 'Juan 123'],
    ['numbers glued to the name', 'Juan2024'],
    ['a business word', 'Repuestos JJ'],
    ['a business word anywhere', 'Carlos Motos'],
    ['a company suffix', 'Inversiones Pérez C.A.'],
    ['"c.a." alone as suffix', 'Pérez c.a.'],
    ['a business word in English', 'Moto Store'],
    ['a nickname first', 'Mami 💕'],
    ['an accented nickname', 'Bebé lindo'],
    ['a treatment first', 'Sr. Gómez'],
    ['a treatment glued to the name', 'Sr.Juan'],
    ['an article first', 'La Negra'],
    ['a possessive first', 'Mi vida'],
    ['a title first', 'Ing. Rafael'],
    ['a generic word', 'Cliente'],
    ['a first word of one letter', 'J Pérez'],
    ['a first word longer than 15 letters', 'Supercalifragilistico'],
  ])('gives no name with %s (%o)', (_, profile) => {
    expect(firstNameFromProfile(profile)).toBeNull();
  });

  it('gives no name without a profile', () => {
    expect(firstNameFromProfile(null)).toBeNull();
  });
});

describe('firstNameFromSaba', () => {
  it.each([
    ['MARÍA JOSÉ PÉREZ', 'María'],
    ['pedro gómez', 'Pedro'],
    ['  Luis ', 'Luis'],
  ])('uses the first name of %o: %o', (fullName, name) => {
    expect(firstNameFromSaba(fullName)).toBe(name);
  });

  it.each([[null], [''], ['   '], ['123']])(
    'gives no name with %o',
    (fullName) => {
      expect(firstNameFromSaba(fullName)).toBeNull();
    }
  );
});

describe('customerFirstName', () => {
  it("prefers the Saba customer's name over the WhatsApp profile", () => {
    expect(
      customerFirstName({
        sabaFullName: 'MARÍA JOSÉ PÉREZ',
        profileName: 'Juan',
      })
    ).toBe('María');
  });

  it('falls back to the WhatsApp profile when the chat is not linked', () => {
    expect(
      customerFirstName({ sabaFullName: null, profileName: 'Juan Pérez' })
    ).toBe('Juan');
  });

  it('gives no name when neither works', () => {
    expect(
      customerFirstName({ sabaFullName: null, profileName: 'Mami 💕' })
    ).toBeNull();
  });
});
