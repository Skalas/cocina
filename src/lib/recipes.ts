import type { CollectionEntry } from 'astro:content';
import { TAG_LABELS } from '../consts';

export type Recipe = CollectionEntry<'recipes'>;
type RecipeData = Recipe['data'];

export interface Macro {
  key: 'calories' | 'protein' | 'carbs' | 'fat';
  label: string;
  unit: string;
}

export const MACROS: readonly Macro[] = [
  { key: 'calories', label: 'Calorías', unit: 'kcal' },
  { key: 'protein', label: 'Proteína', unit: 'g' },
  { key: 'carbs', label: 'Carbohidratos', unit: 'g' },
  { key: 'fat', label: 'Grasa', unit: 'g' },
];

const dateFormatter = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function recipeSlug(id: string): string {
  return id.replace(/^recipe-/, '');
}

export function recipePath(id: string): string {
  return `/${recipeSlug(id)}/`;
}

export function tagLabel(tag: string): string {
  return TAG_LABELS[tag] ?? tag.replaceAll('-', ' ');
}

export function formatDate(date: Date): string {
  return dateFormatter.format(date);
}

export function hasValue(value: unknown): value is string | number {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function hasAnyMacro(data: RecipeData): boolean {
  return MACROS.some(({ key }) => hasValue(data[key]));
}

export function hasAdjustments(data: RecipeData): boolean {
  return data.adjustments.length > 0;
}

export function isApproximate(data: RecipeData): boolean {
  return data.nutritionBasis === 'source_provided_approximate';
}

/** Compact headline macro for cards: protein wins, calories as fallback. */
export function headlineMacro(data: RecipeData): string | undefined {
  if (hasValue(data.protein)) return `${data.protein} g proteína`;
  if (hasValue(data.calories)) return `${data.calories} kcal`;
  return undefined;
}

const SCOPE_UNITS: Record<string, string> = {
  portion: 'porción',
  serving: 'porción',
  serve: 'porción',
  cookie: 'galleta',
  brownie: 'brownie',
  bagel: 'bagel',
  burrito: 'burrito',
  taco: 'taco',
  gyro: 'gyro',
  'hot pocket': 'hot pocket',
};

export function nutritionScopeLabel(scope: string | undefined): string {
  const unit = scope?.trim().toLowerCase().replace(/^per\s+/, '');
  if (!unit) return 'por porción';
  return `por ${SCOPE_UNITS[unit] ?? unit}`;
}

export function sortByTitle(recipes: Recipe[]): Recipe[] {
  return [...recipes].sort((a, b) => a.data.title.localeCompare(b.data.title, 'es'));
}

export function foldForSearch(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
