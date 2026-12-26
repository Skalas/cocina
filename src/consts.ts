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

export const ADJUSTED_FILTER = '__adjusted';

/** Display filters on the index, each mapped to the vault tags it covers. */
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
  'high-protein': 'Alta proteína',
  dessert: 'Postre',
  easy: 'Fácil',
  'meal-prep': 'Meal prep',
  dinner: 'Comida/Cena',
  breakfast: 'Desayuno',
  'low-carb': 'Low carb',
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
