/**
 * Deterministic ingredient quantity scaling for the portion scaler.
 * A quantity is scaled when a unit follows it (`120 g`, `1/2 tsp`, `1-2 cdas`) or when it opens
 * the ingredient line (`2 huevos`). On such lines, a whole-number count right after `(` is scaled too, so
 * bilingual notes stay consistent (`3 medium bananas (3 plátanos medianos)`). Temperatures, percentages,
 * dimensions and other unitless inline numbers stay untouched.
 */

const FRACTION_GLYPHS: Record<string, number> = {
  '¼': 1 / 4,
  '½': 1 / 2,
  '¾': 3 / 4,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅙': 1 / 6,
  '⅛': 1 / 8,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
};
const GLYPHS = Object.keys(FRACTION_GLYPHS).join('');
const SLASH = '[/⁄]';

const NUMBER = [
  `\\d+\\s+\\d+${SLASH}\\d+`,
  `\\d+\\s*[${GLYPHS}]`,
  `\\d+${SLASH}\\d+`,
  '\\d{1,3}(?:,\\d{3})+(?!\\d)',
  '\\d+(?:\\.\\d+)?',
  `[${GLYPHS}]`,
].join('|');
const RANGE_SEPARATOR = '\\s*[-–]\\s*|\\s+(?:a|to)\\s+';
const QUANTITY = `(?:${NUMBER})(?:(?:${RANGE_SEPARATOR})(?:${NUMBER}))?`;

const UNITS = [
  'kg', 'g', 'grs?', 'gramos?', 'mg', 'ml', 'cl', 'dl', 'l', 'lt', 'litros?',
  'fl\\.?\\s*oz', 'oz', 'lbs?', 'libras?', 'pounds?',
  'cups?', 'tazas?', 'tbsps?', 'tbs', 'tsps?', 'tablespoons?', 'teaspoons?',
  'cdas?', 'cdtas?', 'cditas?', 'cucharadas?', 'cucharaditas?',
  'pinch(?:es)?', 'pizcas?', 'scoops?', 'cloves?', 'dientes?', 'slices?', 'rebanadas?',
  'piezas?', 'cans?', 'latas?', 'sobres?', 'packets?', 'sticks?', 'x(?!\\s*\\d)',
].join('|');
const DIMENSIONS = ['pulgadas?', 'inch(?:es)?', 'in', 'cm', 'mm', 'x'].join('|');

const NOT_AFTER_WORD = '(?<![\\p{L}\\p{N}.,/⁄°])';
const UNIT_QUANTITY = new RegExp(
  `${NOT_AFTER_WORD}${QUANTITY}(?=\\s*(?:${UNITS})(?![\\p{L}]))`,
  'giu',
);
const LEADING_QUANTITY = new RegExp(`^(\\s*[~≈]?\\s*)(${QUANTITY})(?![\\d.,/⁄]|\\s*[°º%])`, 'u');
const PAREN_COUNT = new RegExp(
  `(?<=\\(\\s*[~≈]?\\s*)\\d+(?:\\s*[-–]\\s*\\d+)?(?![\\d.,/⁄${GLYPHS}]|\\s*[°º%]|\\s*(?:${DIMENSIONS})(?![\\p{L}]))`,
  'giu',
);
const NUMBER_PART = new RegExp(`(${NUMBER})`, 'gu');
const NICE_FRACTION_TOLERANCE = 0.02;
const WHOLE_TOLERANCE = 0.01;
const ROUND_TO_INTEGER_FROM = 10;
const MAX_DECIMALS = 2;

export interface QuantityMatch {
  start: number;
  end: number;
  token: string;
}

function parseNumber(text: string): number {
  const compact = text.trim();
  const glyph = compact.at(-1) ?? '';
  if (glyph in FRACTION_GLYPHS) {
    const whole = compact.slice(0, -1).trim();
    return (whole ? Number(whole) : 0) + FRACTION_GLYPHS[glyph];
  }
  const [whole, fraction] = compact.includes(' ') ? compact.split(/\s+/) : [undefined, compact];
  if (/[/⁄]/.test(fraction)) {
    const [numerator, denominator] = fraction.split(/[/⁄]/).map(Number);
    return (whole ? Number(whole) : 0) + numerator / denominator;
  }
  return Number(fraction.replaceAll(',', ''));
}

function niceFractionGlyph(fraction: number): string | undefined {
  return Object.entries(FRACTION_GLYPHS).find(
    ([, value]) => Math.abs(value - fraction) < NICE_FRACTION_TOLERANCE,
  )?.[0];
}

export function formatQuantity(value: number, preferFractions: boolean): string {
  const rounded = Math.round(value);
  if (Math.abs(value - rounded) < WHOLE_TOLERANCE) return String(rounded);
  const whole = Math.floor(value);
  const glyph = niceFractionGlyph(value - whole);
  if (glyph && (whole === 0 || preferFractions)) return whole === 0 ? glyph : `${whole} ${glyph}`;
  if (value >= ROUND_TO_INTEGER_FROM) return String(rounded);
  return String(Number(value.toFixed(MAX_DECIMALS)));
}

/** Scale every number in a quantity token, keeping range separators intact. */
export function scaleQuantity(token: string, factor: number): string {
  if (factor === 1) return token;
  const preferFractions = new RegExp(`[${GLYPHS}]|${SLASH}`).test(token);
  return token.replace(NUMBER_PART, (part) => formatQuantity(parseNumber(part) * factor, preferFractions));
}

function toMatches(text: string, pattern: RegExp): QuantityMatch[] {
  return [...text.matchAll(pattern)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    token: match[0],
  }));
}

function leadingQuantity(text: string): QuantityMatch | undefined {
  const leading = text.match(LEADING_QUANTITY);
  if (!leading) return undefined;
  const start = leading[1].length;
  return { start, end: start + leading[2].length, token: leading[2] };
}

function mergeByStart(...groups: QuantityMatch[][]): QuantityMatch[] {
  const byStart = new Map<number, QuantityMatch>();
  for (const match of groups.flat()) if (!byStart.has(match.start)) byStart.set(match.start, match);
  return [...byStart.values()].sort((a, b) => a.start - b.start);
}

/**
 * Locate scalable quantities across the text fragments of one ingredient line (in document order).
 * Returns one match list per fragment.
 */
export function findLineQuantities(fragments: string[]): QuantityMatch[][] {
  const leading = fragments.length > 0 ? leadingQuantity(fragments[0]) : undefined;
  return fragments.map((text, index) =>
    mergeByStart(
      index === 0 && leading ? [leading] : [],
      toMatches(text, UNIT_QUANTITY),
      leading ? toMatches(text, PAREN_COUNT) : [],
    ),
  );
}
