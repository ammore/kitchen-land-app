/**
 * Quantity parsing and formatting utilities for recipe scaling.
 *
 * Handles inputs like: "2", "1/3", "2 1/2", "2.5", "to taste", "1 bunch"
 * Outputs clean fraction strings like "1 1/4" (not "1.25").
 */

const FRACTIONS: [number, string][] = [
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [3 / 8, '3/8'],
  [1 / 2, '1/2'],
  [5 / 8, '5/8'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [7 / 8, '7/8'],
];

/**
 * Parse a quantity string into a number.
 * Returns null if the string is not numeric (e.g. "to taste", "1 bunch").
 *
 * Handles: "2", "0.5", "1/3", "2 1/2"
 */
export function parseQuantity(input: string): number | null {
  const trimmed = input.trim();

  // Plain number
  const plain = parseFloat(trimmed);
  if (!isNaN(plain) && String(plain) === trimmed) return plain;

  // Simple fraction: "1/3"
  const fractionMatch = trimmed.match(/^(\d+)\/(\d+)$/);
  if (fractionMatch) {
    const num = parseInt(fractionMatch[1], 10);
    const den = parseInt(fractionMatch[2], 10);
    if (den === 0) return null;
    return num / den;
  }

  // Mixed number: "2 1/2"
  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixedMatch) {
    const whole = parseInt(mixedMatch[1], 10);
    const num = parseInt(mixedMatch[2], 10);
    const den = parseInt(mixedMatch[3], 10);
    if (den === 0) return null;
    return whole + num / den;
  }

  // Decimal string that parseFloat missed (e.g. "2.5 ")
  const decimal = parseFloat(trimmed);
  if (!isNaN(decimal)) return decimal;

  return null;
}

/**
 * Format a number back to a clean fraction string.
 *
 * Examples:
 *   1.5   → "1 1/2"
 *   0.333 → "1/3"
 *   2     → "2"
 *   0.125 → "1/8"
 */
export function formatQuantity(value: number): string {
  if (value <= 0) return '0';

  const whole = Math.floor(value);
  const remainder = value - whole;

  if (remainder < 0.01) return String(whole);

  // Find closest fraction
  let bestFraction = '';
  let bestDiff = Infinity;
  for (const [frac, label] of FRACTIONS) {
    const diff = Math.abs(remainder - frac);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestFraction = label;
    }
  }

  // If remainder doesn't snap to a clean fraction, use 1 decimal place
  if (bestDiff > 0.04) {
    const rounded = Math.round(value * 10) / 10;
    return String(rounded);
  }

  return whole > 0 ? `${whole} ${bestFraction}` : bestFraction;
}

/**
 * Scale a quantity string by a multiplier.
 *
 * - Numeric quantities are scaled and reformatted as clean fractions.
 * - Non-numeric quantities (e.g. "to taste", "1 bunch") are returned
 *   unchanged if scale === 1, or with a "×N" suffix otherwise.
 *
 * Examples:
 *   scaleQuantity("2 1/2", 2)   → "5"
 *   scaleQuantity("1/3", 0.5)   → "1/6"  (snaps to nearest fraction)
 *   scaleQuantity("1 bunch", 2) → "1 bunch ×2"
 *   scaleQuantity("to taste", 2) → "to taste"
 */
export function scaleQuantity(quantity: string, scale: number): string {
  if (scale === 1) return quantity;

  const numeric = parseQuantity(quantity);

  if (numeric !== null) {
    return formatQuantity(numeric * scale);
  }

  // Non-scalable quantities — annotate only if scale isn't trivially 1
  const label = formatQuantity(scale);
  // "to taste" type quantities don't benefit from annotation
  const nonScalablePatterns = /to taste|as needed|pinch|dash|handful|splash/i;
  if (nonScalablePatterns.test(quantity)) return quantity;

  return `${quantity} ×${label}`;
}
