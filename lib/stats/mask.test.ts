import { describe, expect, it } from 'vitest';
import { maskContact } from './mask';

describe('maskContact', () => {
  it('hides email addresses', () => {
    expect(maskContact('Schreiben Sie an max.mueller@holzbau-beispiel.de bitte')).toBe('Schreiben Sie an [email] bitte');
  });

  it('hides phone numbers in the usual German and international shapes', () => {
    expect(maskContact('Tel. 0241 80-12345')).toBe('Tel. [phone]');
    expect(maskContact('call +49 241 8012345 today')).toBe('call [phone] today');
    expect(maskContact('Handy: 0151/12345678')).toBe('Handy: [phone]');
    expect(maskContact('(+49) 241 801234')).toBe('[phone]');
  });

  it('leaves dates, prices, weights and short numbers alone', () => {
    const text = 'Start am 06.01.2027, Pilot 01.01.2027 - 31.03.2027, 45.000 EUR, 0,5 m, 20 kg, Wege unter 50 m, Budget 25000, 0 bis 200 kg';
    expect(maskContact(text)).toBe(text);
  });
});
