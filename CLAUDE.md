# CLAUDE.md

Astro static site for `cocina.skalas.me`. Visual sibling of `../Skalas.github.io` (same palette, fonts, nav rule).

## Rules
- **Vault is the SSOT.** Recipes come from `~/Documents/Obsidian Vault/library/recipes/` via `npm run recipes:sync`. Never hand-edit `src/content/recipes/*.md`; fix the vault note or `scripts/sync-recipes.mjs`, then re-sync.
- Every recipe page shows three pillars: Referencia original (`OriginCard`), La receta (body + cook-mode checkboxes + `MacroReadout`), Ajustes y notas de cocina (`AdjustmentsPanel`, rendered with `src/lib/safe-markdown.ts`, which escapes all HTML).
- Adjustment sections are moved out of the body by the sync script; never render them twice.
- UI invariants: no em-dash characters in `src/` templates/TS/CSS, no `transition-all`, no `border-l-4`, `min-h-11` hit targets, `font-mono tabular-nums` for numbers, no horizontal overflow at 375/768/1440.
- UI copy in es-MX (tuteo).
- Filter labels and tag mapping live in `src/consts.ts` (`TAG_FILTERS`, `TAG_LABELS`).

## Commands
`npm run recipes:sync` · `npm run dev` · `npm run build` · `npm audit --audit-level=low`
