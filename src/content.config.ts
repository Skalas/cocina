import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const quantity = z.union([z.string(), z.number()]).optional();
const markdownSections = z
  .array(z.object({ heading: z.string().min(1), body: z.string().min(1) }))
  .default([]);

const recipes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/recipes' }),
  schema: z.object({
    title: z.string().min(1),
    description: z.string().min(1).max(400),
    created: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    creator: z.string().optional(),
    originalCreator: z.string().optional(),
    source: z.string().optional(),
    originUrl: z.url({ protocol: /^https?$/ }).optional(),
    originType: z.enum(['recipe', 'creator']).optional(),
    image: z.string().regex(/^\/images\/recipes\/[\w-]+\.(?:webp|jpe?g|png)$/).optional(),
    imageKind: z.enum(['real', 'reference']).optional(),
    ingredients: markdownSections,
    adjustments: markdownSections,
    servings: quantity,
    totalTime: quantity,
    calories: quantity,
    protein: quantity,
    carbs: quantity,
    fat: quantity,
    nutritionBasis: z.enum(['source_provided', 'source_provided_approximate']).optional(),
    nutritionScope: z.string().optional(),
    nutritionNote: z.string().optional(),
  }),
});

export const collections = { recipes };
