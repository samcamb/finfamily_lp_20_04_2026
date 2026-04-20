/**
 * Currency utilities for BRL (Brazilian Real).
 * Universal source of truth for formatting and parsing currency values.
 */

/**
 * Format a number as BRL currency: 1234.56 → "R$ 1.234,56"
 * Always shows 2 decimal places.
 */
export function formatBRL(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) {
    return 'R$ 0,00';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * Format a number as BRL currency without decimals: 1234.56 → "R$ 1.235"
 * Useful for compact KPI displays.
 */
export function formatBRLCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) {
    return 'R$ 0';
  }
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Parse a Brazilian-formatted currency string into a number.
 * Accepts: "5000", "5.000", "5.000,00", "5000,5", "R$ 1.234,56", "1234.56"
 *
 * Rules:
 * - Comma is always the decimal separator (BR style)
 * - If only dots and no comma, dots could be thousands OR decimal:
 *   - "1.234" → 1234 (thousands separator)
 *   - "1234.56" → 1234.56 (decimal — only if there's a single dot followed by 1-2 digits at the end)
 * - Strips currency symbols, spaces, and any non-numeric chars except `,` `.` `-`
 */
export function parseBRL(input: string | number | null | undefined): number {
  if (input === null || input === undefined || input === '') return 0;
  if (typeof input === 'number') return isNaN(input) ? 0 : input;

  // Strip everything except digits, comma, dot, minus
  let cleaned = String(input).replace(/[^0-9,.-]/g, '').trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const dotCount = (cleaned.match(/\./g) || []).length;

  if (hasComma) {
    // Comma = decimal separator. Dots = thousands → strip them.
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (dotCount > 1) {
    // Multiple dots, no comma → all dots are thousands separators.
    cleaned = cleaned.replace(/\./g, '');
  } else if (dotCount === 1) {
    // Single dot, no comma → ambiguous. Heuristic:
    // If chars after the dot are exactly 1 or 2, treat as decimal (e.g., "1234.5", "1234.56").
    // Otherwise, treat as thousands separator (e.g., "1.234", "12.345").
    const afterDot = cleaned.split('.')[1] || '';
    if (afterDot.length === 1 || afterDot.length === 2) {
      // Already in JS format, leave as is
    } else {
      cleaned = cleaned.replace('.', '');
    }
  }

  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

/**
 * Format a number for display inside an input while user types.
 * Returns the value with thousands separators and comma decimal,
 * but WITHOUT the "R$ " prefix (the input shows R$ separately or as a prefix span).
 *
 * Example: 1234.56 → "1.234,56"
 */
export function formatBRLInput(value: number | null | undefined): string {
  if (value === null || value === undefined || isNaN(value)) return '';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
