export const SITE = {
  title: 'Cocina',
  tagline: 'Recetario de Miguel Escalante',
  description:
    'Recetario personal de Miguel Escalante: referencia original, receta lista para cocinar y los ajustes que sí funcionaron.',
  url: 'https://cocina.skalas.me',
  domain: 'cocina.skalas.me',
  lang: 'es-MX',
  locale: 'es_MX',
  author: {
    name: 'Miguel Escalante',
    url: 'https://skalas.me',
    github: 'Skalas',
    twitter: 'Skalas',
  },
} as const;

export const NAV = [
  { href: '/', label: 'Recetario', external: false },
  { href: 'https://skalas.me', label: 'skalas.me ↗', external: true },
] as const;

export const FOOTER_LINKS = [
  { label: 'skalas.me', href: 'https://skalas.me', rel: 'noopener' },
  { label: 'GitHub', href: 'https://github.com/Skalas', rel: 'me noopener' },
] as const;

/** Index filters derived from recipe data rather than vault tags. */
export const DATA_FILTERS = {
  adjusted: { id: '__adjusted', label: 'Con ajustes' },
} as const;

/** Display filters on the index, each mapped to the vault tags it covers. Ids double as the primary tag. */
export const TAG_FILTERS = [
  { id: 'high-protein', label: 'Alta proteína', tags: ['high-protein'] },
  { id: 'dessert', label: 'Postre', tags: ['dessert', 'brownies', 'healthy-cookies'] },
  { id: 'easy', label: 'Fácil', tags: ['easy'] },
  { id: 'meal-prep', label: 'Meal prep', tags: ['meal-prep'] },
  { id: 'dinner', label: 'Comida/Cena', tags: ['dinner'] },
  { id: 'breakfast', label: 'Desayuno', tags: ['breakfast'] },
  { id: 'low-carb', label: 'Low carb', tags: ['low-carb', 'keto'] },
] as const;

export const TAG_LABELS: Record<string, string> = {
  ...Object.fromEntries(TAG_FILTERS.map(({ id, label }) => [id, label])),
  keto: 'Keto',
  'air-fryer': 'Air fryer',
  baking: 'Horneado',
  bread: 'Pan',
  brownies: 'Brownies',
  chocolate: 'Chocolate',
  fitness: 'Fitness',
  'healthy-cookies': 'Galletas',
  'smoothie-bowl': 'Smoothie bowl',
  snack: 'Snack',
};

/** Honest labels for illustrative photos until a real one replaces them in the vault. */
export const REFERENCE_PHOTO = {
  tag: 'Ref. visual',
  caption: 'Referencia visual · se reemplaza con foto real al cocinarla',
} as const;

export const PORTION_SCALES = [
  { factor: 0.5, label: '½×' },
  { factor: 1, label: '1×' },
  { factor: 2, label: '2×' },
] as const;
