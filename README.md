# cocina.skalas.me

Recetario personal de Miguel Escalante. Sitio estático en Astro, hermano visual de [skalas.me](https://skalas.me).

Cada receta tiene tres pilares: **Referencia original** (creador, receta base, fuente, enlace), **La receta** (ingredientes con modo cocina, método, macros) y **Ajustes y notas de cocina** (modificaciones, correcciones y tips del vault).

## Fuente única de verdad: el vault de Obsidian

Las recetas viven en `~/Documents/Obsidian Vault/library/recipes/`. `src/content/recipes/*.md` es **generado**: nunca lo edites a mano.

```sh
npm install
npm run recipes:sync   # vault -> src/content/recipes (borra las que ya no existen)
npm run dev            # http://localhost:4321
npm run build          # dist/
```

Usa `VAULT_PATH=/otra/ruta npm run recipes:sync` si tu vault vive en otro lugar.

El sync (`scripts/sync-recipes.mjs`):
- extrae creador, receta base (`Original Recipe by:`), fuente y enlace (o el perfil de Instagram del creador como respaldo);
- mueve las secciones H2 de notas/ajustes/modificaciones/tips a `adjustments` en el frontmatter y las quita del cuerpo;
- limpia el título, líneas de metadatos, emojis decorativos, `Tags:` y wikilinks.

El esquema Zod está en `src/content.config.ts`; si el build falla, la receta del vault tiene un campo inválido.

## Deploy

Push a `main` publica en GitHub Pages (`.github/workflows/deploy.yml`) con dominio `cocina.skalas.me` (`public/CNAME`). Corre `npm run recipes:sync` y commitea el contenido generado antes de hacer push: CI no tiene acceso al vault.
