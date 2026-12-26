import type { CollectionEntry } from 'astro:content';
import { DATA_FILTERS, TAG_FILTERS, TAG_LABELS } from '../consts';

export type Recipe = CollectionEntry<'recipes'>;
export type PhotoRecipe = Recipe & { data: { image: string } };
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

export function hasPhoto(recipe: Recipe): recipe is PhotoRecipe {
  return Boolean(recipe.data.image);
}

/** Subtle footer facts for index entries: macros when known, otherwise total time. */
export function compactFacts(data: RecipeData): string[] {
  const macros = [
    hasValue(data.protein) ? `${data.protein} g prot` : undefined,
    hasValue(data.calories) ? `${data.calories} kcal` : undefined,
  ].filter((fact): fact is string => Boolean(fact));
  if (macros.length > 0) return macros;
  return hasValue(data.totalTime) ? [String(data.totalTime)] : [];
}

export function attribution(data: RecipeData): string {
  return [data.creator, data.source].filter(Boolean).join(' · ') || 'Receta personal';
}

export function hasDirectOrigin(data: RecipeData): boolean {
  return data.originType === 'recipe' && Boolean(data.originUrl);
}

export function recipeFilterIds(data: RecipeData): string[] {
  return [
    ...TAG_FILTERS.filter(({ tags }) => tags.some((tag) => data.tags.includes(tag))).map(({ id }) => id),
    ...(hasAdjustments(data) ? [DATA_FILTERS.adjusted.id] : []),
  ];
}

export function recipeSearchText(recipe: Recipe): string {
  const { data } = recipe;
  return foldForSearch(
    [
      data.title,
      data.description,
      data.creator,
      data.originalCreator,
      data.source,
      ...data.tags,
      ...data.ingredients.map(({ body }) => body),
      recipe.body,
    ]
      .filter(Boolean)
      .join(' '),
  );
}

const PLAIN_INGREDIENTS_HEADING = /^(?:ingredientes|ingredients)$/i;

/** Ingredient sections titled just "Ingredientes" need no subheading under the column title. */
export function ingredientSubheading(heading: string): string | undefined {
  return PLAIN_INGREDIENTS_HEADING.test(heading.trim()) ? undefined : heading;
}

const INGREDIENT_LINE = /^\s*(?:[-*+]|\d+[.)])\s+(.+)$/;

/** Plain ingredient lines for schema.org `recipeIngredient`. */
export function ingredientLines(data: RecipeData): string[] {
  return data.ingredients
    .flatMap(({ body }) => body.split(/\r?\n/))
    .map((line) => line.match(INGREDIENT_LINE)?.[1])
    .filter((line): line is string => Boolean(line))
    .map((line) => line.replace(/\[([^\]]+)]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').trim())
    .filter(Boolean);
}

/** Leading whole number of servings ("4", "4 porciones"), if the vault gives one. */
export function baseServings(data: RecipeData): number | undefined {
  const match = String(data.servings ?? '').trim().match(/^(\d+)(?!\d)(?!\s*[-–/.])/);
  const servings = match ? Number(match[1]) : NaN;
  return servings > 0 ? servings : undefined;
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
