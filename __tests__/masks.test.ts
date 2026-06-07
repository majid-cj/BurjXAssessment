import { maskDate } from '~/utils/masks';

describe('maskDate', () => {
  it('inserts hyphens progressively as digits are typed', () => {
    expect(maskDate('1')).toBe('1');
    expect(maskDate('1996')).toBe('1996');
    expect(maskDate('19960')).toBe('1996-0');
    expect(maskDate('199606')).toBe('1996-06');
    expect(maskDate('1996063')).toBe('1996-06-3');
    expect(maskDate('19960630')).toBe('1996-06-30');
  });

  it('strips non-digits and is idempotent on already-masked input', () => {
    expect(maskDate('1996-06-30')).toBe('1996-06-30');
    expect(maskDate('1996/06/30')).toBe('1996-06-30');
    expect(maskDate('abc1996')).toBe('1996');
  });

  it('caps at 8 digits (ignores overflow)', () => {
    expect(maskDate('1996063099')).toBe('1996-06-30');
  });

  it('drops the trailing hyphen so backspace deletes naturally', () => {
    // Deleting the last digit of "1996-0" yields raw "1996-", which must mask back to "1996".
    expect(maskDate('1996-')).toBe('1996');
    expect(maskDate('1996-06-')).toBe('1996-06');
  });

  it('returns empty string for empty input', () => {
    expect(maskDate('')).toBe('');
  });
});
