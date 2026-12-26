# CLAUDE.md

Astro static site for `cocina.skalas.me`. Visual sibling of `../Skalas.github.io` (same palette, fonts, nav rule).

## Rules
- **Vault is the SSOT.** Recipes come from `~/Documents/Obsidian Vault/library/recipes/` via `npm run recipes:sync`. Never hand-edit `src/content/recipes/*.md`; fix the vault note or `scripts/sync-recipes.mjs`, then re-sync.
- Dish photos live in two vault folders: `library/recipes/images/<slug>.{webp,jpg,jpeg,png}` for real photos of the dish as cooked (`imageKind: real`), and `library/recipes/images/reference/<slug>.*` for illustrative reference photos (`imageKind: reference`, shown with a "Referencia visual" caption / "Ref. visual" tag). A real photo always overrides the reference one automatically. The sync re-encodes both with `sharp().rotate()` (strips EXIF/GPS) into `public/images/recipes/<slug>.<ext>`, prunes stale files, and writes `image` + `imageKind` into frontmatter. Never hand-edit `public/images/recipes/`.
- Every recipe page shows three pillars: Referencia original (`OriginCard`), La receta (sticky `IngredientsPanel` with portion scaler + cook-mode checkboxes, method body, `MacroReadout`), Ajustes y notas de cocina (`AdjustmentsPanel`). Frontmatter sections render with `src/lib/safe-markdown.ts`, which escapes all HTML.
- Ingredient and adjustment sections are moved out of the body into frontmatter (`ingredients`, `adjustments`) by the sync script; never render them twice.
- Portion scaling logic lives in `src/lib/quantity.ts` (pure functions); only numbers followed by a unit, or a leading count, are scaled.
- UI invariants: no em-dash characters in `src/` templates/TS/CSS, no `transition-all`, no `border-l-4`, `min-h-11` hit targets, `font-mono tabular-nums` for numbers, no horizontal overflow at 375/768/1440.
- UI copy in es-MX (tuteo).
- Filter labels and tag mapping live in `src/consts.ts` (`DATA_FILTERS`, `TAG_FILTERS`, `TAG_LABELS` derived from `TAG_FILTERS`).

## Commands
`npm run recipes:sync` · `npm run dev` · `npm run build` · `npm audit --audit-level=low`
