import { describe, expect, it } from 'vitest';
import { datesAreValid, fixShortYear, formatDate } from '@/lib/dates';

const TODAY = '2026-12-30';

describe('dates', () => {
  it('reads a two-digit year typed into a date field as 20xx', () => {
    expect(fixShortYear('0027-12-30')).toBe('2027-12-30');
    expect(fixShortYear('2026-12-30')).toBe('2026-12-30');
    expect(fixShortYear('')).toBe('');
  });

  it('shows dates as day.month.year', () => {
    expect(formatDate('2027-01-01')).toBe('01.01.2027');
  });

  it.each([
    ['2026-12-30', '2027-01-01', true],
    ['2026-12-30', '', true],
    ['0027-12-30', '', false],
    ['2026-12-29', '', false],
    ['2027-12-31', '', false],
    ['2027-01-02', '2027-01-02', false],
    ['2027-01-02', '2027-01-01', false],
    ['2027-01-02', '2027-02-02', false],
    ['2027-02-30', '2027-03-02', false],
  ])('check-in %s, check-out %s is valid: %s', (checkIn, checkOut, valid) => {
    expect(datesAreValid(checkIn, checkOut, TODAY)).toBe(valid);
  });
});
