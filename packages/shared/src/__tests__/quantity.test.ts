import { parseQuantity, formatQuantity, scaleQuantity } from '../quantity';

describe('parseQuantity', () => {
  it('parses plain integers', () => {
    expect(parseQuantity('2')).toBe(2);
    expect(parseQuantity('10')).toBe(10);
  });

  it('parses plain decimals', () => {
    expect(parseQuantity('2.5')).toBe(2.5);
    expect(parseQuantity('0.5')).toBe(0.5);
  });

  it('parses simple fractions', () => {
    expect(parseQuantity('1/3')).toBeCloseTo(1 / 3);
    expect(parseQuantity('1/2')).toBe(0.5);
    expect(parseQuantity('3/4')).toBe(0.75);
  });

  it('parses mixed numbers', () => {
    expect(parseQuantity('2 1/2')).toBe(2.5);
    expect(parseQuantity('1 1/4')).toBe(1.25);
  });

  it('returns null for fully non-numeric strings', () => {
    expect(parseQuantity('to taste')).toBeNull();
    expect(parseQuantity('a pinch')).toBeNull();
  });

  it('extracts leading number from strings like "1 bunch" via parseFloat fallback', () => {
    // parseFloat('1 bunch') returns 1 — this is current behavior
    expect(parseQuantity('1 bunch')).toBe(1);
  });

  it('returns null for division by zero', () => {
    expect(parseQuantity('1/0')).toBeNull();
    expect(parseQuantity('3 1/0')).toBeNull();
  });

  it('handles whitespace', () => {
    expect(parseQuantity('  2  ')).toBe(2);
    expect(parseQuantity(' 1/2 ')).toBe(0.5);
  });
});

describe('formatQuantity', () => {
  it('formats whole numbers', () => {
    expect(formatQuantity(2)).toBe('2');
    expect(formatQuantity(10)).toBe('10');
  });

  it('formats zero', () => {
    expect(formatQuantity(0)).toBe('0');
  });

  it('formats common fractions', () => {
    expect(formatQuantity(0.5)).toBe('1/2');
    expect(formatQuantity(0.25)).toBe('1/4');
    expect(formatQuantity(0.75)).toBe('3/4');
  });

  it('formats mixed numbers', () => {
    expect(formatQuantity(1.5)).toBe('1 1/2');
    expect(formatQuantity(2.25)).toBe('2 1/4');
  });

  it('formats 1/3 correctly', () => {
    expect(formatQuantity(1 / 3)).toBe('1/3');
    expect(formatQuantity(2 + 1 / 3)).toBe('2 1/3');
  });

  it('snaps to nearest fraction when within threshold', () => {
    // 0.15 is within 0.04 of 1/8 (0.125), so it snaps
    expect(formatQuantity(0.15)).toBe('1/8');
  });

  it('falls back to decimal for values far from any fraction', () => {
    // 0.05 is close to 0 but remainder > 0.01, closest fraction 1/8 has diff > 0.04
    expect(formatQuantity(0.05)).toBe('0.1');
  });
});

describe('scaleQuantity', () => {
  it('returns input unchanged when scale is 1', () => {
    expect(scaleQuantity('2 1/2', 1)).toBe('2 1/2');
    expect(scaleQuantity('to taste', 1)).toBe('to taste');
  });

  it('scales numeric quantities', () => {
    expect(scaleQuantity('2', 2)).toBe('4');
    expect(scaleQuantity('1/2', 2)).toBe('1');
    expect(scaleQuantity('2 1/2', 2)).toBe('5');
  });

  it('scales quantities that parseFloat can extract a number from', () => {
    // "1 bunch" parses as 1 via parseFloat fallback, so it scales numerically
    expect(scaleQuantity('1 bunch', 2)).toBe('2');
    expect(scaleQuantity('1 dash', 2)).toBe('2');
  });

  it('does not annotate non-scalable string quantities', () => {
    expect(scaleQuantity('to taste', 2)).toBe('to taste');
    expect(scaleQuantity('a pinch', 3)).toBe('a pinch');
  });

  it('annotates scalable non-numeric quantities', () => {
    // "some herbs" can't be parsed, so it gets the ×N annotation
    expect(scaleQuantity('some herbs', 2)).toBe('some herbs ×2');
  });
});
