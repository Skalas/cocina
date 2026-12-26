const ELLIPSIS = '…';

/** Clamp text to `max` chars (ellipsis included) without cutting a word in half. */
export function clampOnWord(text: string, max: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  const window = normalized.slice(0, max - ELLIPSIS.length + 1);
  const lastSpace = window.lastIndexOf(' ');
  const cut = lastSpace > 0 ? window.slice(0, lastSpace) : window.slice(0, max - ELLIPSIS.length);
  return `${cut.replace(/[\s,;:.]+$/, '')}${ELLIPSIS}`;
}
