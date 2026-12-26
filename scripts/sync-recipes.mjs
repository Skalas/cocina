// Vault SSOT -> src/content/recipes. Never hand-edit the generated files.
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dump, load } from 'js-yaml';
import sharp from 'sharp';

const vaultRoot = process.env.VAULT_PATH ?? join(homedir(), 'Documents', 'Obsidian Vault');
const sourceDirectory = join(vaultRoot, 'library', 'recipes');
const sourceImageDirectory = join(sourceDirectory, 'images');
/** Ordered by precedence: a real dish photo always overrides an illustrative reference photo. */
const IMAGE_TIERS = [
  { kind: 'real', directory: sourceImageDirectory },
  { kind: 'reference', directory: join(sourceImageDirectory, 'reference') },
];
const targetDirectory = new URL('../src/content/recipes/', import.meta.url);
const targetImageDirectory = new URL('../public/images/recipes/', import.meta.url);
const PUBLIC_IMAGE_PATH = '/images/recipes';
const IMAGE_EXTENSIONS = ['.webp', '.jpg', '.jpeg', '.png'];
const IMAGE_QUALITY = 86;

const DESCRIPTION_MAX_LENGTH = 400;
const DESCRIPTION_MIN_PARAGRAPH = 35;
const FALLBACK_DESCRIPTION = 'Receta de mi cuaderno de cocina personal.';
const EXCLUDED_TAGS = new Set(['recipe', 'recipes']);

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const METADATA_LINE =
  /^[ \t]*(?:Original Recipe by|Original Creator|Shared by|Creator|Source|Fuente|Link|Enlace):.*$\n?/gim;
const DECORATIVE_EMOJI = /(?:✅|➡|👑|💪|🔄|➕)️?[ \t]?/gu;
const ANY_EMOJI = /[\p{Extended_Pictographic}‍️]/gu;
const TAGS_LINE = /^[ \t]*(?:[-*][ \t]+)?\**Tags:.*$\n?/gim;
const BARE_WIKILINKS_LINE = /^[ \t]*(?:[-*][ \t]+)?(?:\[\[[^\]]+]][ \t,]*)+$\n?/gm;
const WIKILINK = /\[\[([^\]|]+)(?:\|([^\]]+))?]]/g;
const MARKDOWN_LINK = /\[([^\]]+)]\(([^)]+)\)/g;
const DESCRIPTION_HEADING = /^(?:description|descripci[oó]n)$/i;
const TAGS_HEADING = /^tags$/i;
const INGREDIENTS_HEADING = /^(?:ingredientes|ingredients)\b/i;
const ADJUSTMENT_HEADING =
  /^(?:ajustes|modificaci[oó]n(?:es)?|notas(?:\s+importantes|\s+y\s+tips)?|variaciones(?:\s+posibles)?|tips(?:\s+del\s+creator)?|notes|adaptaciones|creator.?s\s+swaps|consejos|optimizaciones)/i;
const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:']);

function toStringArray(value) {
  const values = Array.isArray(value) ? value : value != null ? [value] : [];
  return values.map((item) => String(item).trim()).filter(Boolean);
}

function safeHttpUrl(value) {
  if (!value) return undefined;
  try {
    const url = new URL(String(value).trim());
    return ALLOWED_URL_PROTOCOLS.has(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function recipeSlug(fileName) {
  return fileName.replace(/\.md$/, '').replace(/^recipe-/, '');
}

function assertUniqueSlugs(files) {
  const seen = new Map();
  for (const fileName of files) {
    const slug = recipeSlug(fileName);
    if (seen.has(slug)) {
      throw new Error(`Duplicate recipe slug "${slug}": ${seen.get(slug)} and ${fileName}`);
    }
    seen.set(slug, fileName);
  }
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match?.[1]) return match[1].trim();
  }
  return undefined;
}

function unwikilink(text) {
  return text.replace(WIKILINK, (_, target, alias) => (alias ?? target).trim());
}

function plainText(value) {
  return unwikilink(String(value))
    .replace(MARKDOWN_LINK, '$1')
    .replace(/[*`>#]/g, '')
    .replace(/(^|\s)_([^_\n]+)_(?=[\s.,;:]|$)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanHeading(heading) {
  return heading.replace(ANY_EMOJI, '').replace(/\s*:\s*$/, '').replace(/\s+/g, ' ').trim();
}

function truncateOnSentence(text, max) {
  if (text.length <= max) return text;
  const window = text.slice(0, max);
  const sentenceEnd = Math.max(...['. ', '! ', '? '].map((mark) => window.lastIndexOf(mark)));
  if (sentenceEnd > max / 2) return window.slice(0, sentenceEnd + 1);
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.]+$/, '')}…`;
}

function stripVaultNoise(markdown) {
  return unwikilink(
    markdown.replace(TAGS_LINE, '').replace(BARE_WIKILINKS_LINE, '').replace(DECORATIVE_EMOJI, ''),
  )
    .replace(/<quote>([\s\S]*?)<\/quote>/gi, '> $1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitSections(body) {
  const [preamble, ...chunks] = body.split(/^##[ \t]+/m);
  const sections = chunks.map((chunk) => {
    const newline = chunk.indexOf('\n');
    const rawHeading = newline === -1 ? chunk : chunk.slice(0, newline);
    return {
      heading: cleanHeading(rawHeading),
      content: newline === -1 ? '' : chunk.slice(newline + 1).trim(),
    };
  });
  return { preamble: preamble.trim(), sections };
}

function promoteHeadingsIfFlat(body) {
  if (/^##[ \t]/m.test(body) || !/^###[ \t]/m.test(body)) return body;
  return body.replace(/^###[ \t]/gm, '## ');
}

function removeLeadingTitle(body, title) {
  const firstHeading = body.match(/^\s*#{1,3}[ \t]+(.+)\r?\n+/);
  if (!firstHeading) return body;
  const isH1 = /^\s*#[ \t]/.test(firstHeading[0]);
  const matchesTitle = plainText(firstHeading[1]).toLowerCase() === plainText(title).toLowerCase();
  return isH1 || matchesTitle ? body.slice(firstHeading[0].length) : body;
}

function paragraphsOf(text) {
  return text.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
}

function isProse(paragraph) {
  return !/^(?:[-*+]|\d+\.|#|>|\|)/.test(paragraph) && plainText(paragraph).length > DESCRIPTION_MIN_PARAGRAPH;
}

function extractSourceLink(sourceValue) {
  const url = sourceValue?.match(/\((https?:\/\/[^)\s]+)\)/)?.[1];
  const name = sourceValue
    ?.replace(/\(?\[[^\]]*]\([^)]*\)\)?/g, '')
    .split(/\s+by\s+@/i)[0]
    .replace(/\s+[·|-]\s*$/, '');
  return { url, name: name ? plainText(name) : undefined };
}

function creatorProfileUrl(creator, source) {
  if (!creator || !/instagram/i.test(source ?? '')) return undefined;
  const handle = creator.match(/@([\w.]+)/)?.[1];
  return handle ? `https://www.instagram.com/${handle.replace(/\.$/, '')}/` : undefined;
}

function extractOrigin(frontmatter, rawBody) {
  const sourceLine = firstMatch(rawBody, [/^[ \t]*(?:Source|Fuente):[ \t]*(.+)$/im]);
  const sourceLink = extractSourceLink(frontmatter.source ?? sourceLine);
  const creator =
    frontmatter.creator ??
    firstMatch(rawBody, [/^[ \t]*(?:Original Creator|Creator|Shared by):[ \t]*(.+)$/im, /\bby\s+(@[\w.]+)/i]);
  const originalCreator = firstMatch(rawBody, [
    /^[ \t]*Original Recipe by:[ \t]*(.+)$/im,
    /\b(?:OG|original)\s+recipe\s+by:?\s*(@[\w.]+)/i,
  ]);
  const directUrl =
    safeHttpUrl(frontmatter.link) ??
    safeHttpUrl(firstMatch(rawBody, [/^[ \t]*(?:Link|Enlace):[ \t]*(https?:\/\/\S+)/im])) ??
    safeHttpUrl(sourceLink.url);
  const originUrl = directUrl || creatorProfileUrl(creator, sourceLink.name);
  return {
    creator: creator ? plainText(creator) : undefined,
    originalCreator: originalCreator ? plainText(originalCreator) : undefined,
    source: sourceLink.name || undefined,
    originUrl,
    originType: directUrl ? 'recipe' : originUrl ? 'creator' : undefined,
  };
}

function extractAdjustments(sections) {
  return sections
    .filter(({ heading }) => ADJUSTMENT_HEADING.test(heading))
    .map(({ heading, content }) => ({ heading, body: stripVaultNoise(content) }))
    .filter(({ body }) => body.length > 0);
}

function extractIngredients(sections) {
  return sections
    .filter(({ heading }) => INGREDIENTS_HEADING.test(heading))
    .map(({ heading, content }) => ({ heading, body: stripVaultNoise(content) }))
    .filter(({ body }) => body.length > 0);
}

function buildDescription(descriptionSection, preambleParagraphs) {
  const candidate =
    paragraphsOf(descriptionSection ?? '').find(isProse) ?? preambleParagraphs.find(isProse);
  return candidate
    ? truncateOnSentence(plainText(candidate), DESCRIPTION_MAX_LENGTH)
    : FALLBACK_DESCRIPTION;
}

function normalizeTags(frontmatter) {
  const raw = [...toStringArray(frontmatter.tags), ...toStringArray(frontmatter.links)];
  const tags = raw.map((tag) => tag.toLowerCase());
  return [...new Set(tags)].filter((tag) => !EXCLUDED_TAGS.has(tag));
}

function composeBody(preambleParagraphs, recipeSections) {
  const preamble = preambleParagraphs.join('\n\n');
  const sections = recipeSections.map(({ heading, content }) => `## ${heading}\n\n${content}`);
  return stripVaultNoise([preamble, ...sections].filter(Boolean).join('\n\n'));
}

function parseNote(fileName, source) {
  const frontmatterMatch = source.match(FRONTMATTER);
  if (!frontmatterMatch) throw new Error(`${fileName}: missing YAML frontmatter`);
  return { frontmatter: load(frontmatterMatch[1]) ?? {}, rawBody: source.slice(frontmatterMatch[0].length) };
}

function normalizeRecipe(fileName, { frontmatter, rawBody }, image) {
  const title =
    frontmatter.title ?? toStringArray(frontmatter.aliases)[0] ?? firstMatch(rawBody, [/^#\s+(.+)$/m]);
  if (!title) throw new Error(`${fileName}: could not determine a title`);

  const body = promoteHeadingsIfFlat(
    removeLeadingTitle(rawBody.trimStart(), String(title)).replace(METADATA_LINE, ''),
  );
  const { preamble, sections } = splitSections(body);
  const descriptionSection = sections.find(({ heading }) => DESCRIPTION_HEADING.test(heading));
  const adjustments = extractAdjustments(sections);
  const ingredients = extractIngredients(sections);
  const recipeSections = sections.filter(
    ({ heading }) =>
      !DESCRIPTION_HEADING.test(heading) &&
      !TAGS_HEADING.test(heading) &&
      !ADJUSTMENT_HEADING.test(heading) &&
      !INGREDIENTS_HEADING.test(heading),
  );

  let preambleParagraphs = paragraphsOf(preamble);
  const description = buildDescription(descriptionSection?.content, preambleParagraphs);
  if (!descriptionSection) {
    const used = preambleParagraphs.find(isProse);
    preambleParagraphs = preambleParagraphs.filter((paragraph) => paragraph !== used);
  }
  const recipeBody = composeBody(preambleParagraphs, recipeSections);

  const data = {
    title: plainText(title),
    description,
    created: frontmatter.created ?? frontmatter.date,
    updated: frontmatter.updated ?? frontmatter.created ?? frontmatter.date,
    tags: normalizeTags(frontmatter),
    ...extractOrigin(frontmatter, rawBody),
    image: image?.path,
    imageKind: image?.kind,
    ingredients,
    adjustments,
    servings: frontmatter.servings,
    totalTime: frontmatter.total_time,
    calories: frontmatter.calories,
    protein: frontmatter.protein,
    carbs: frontmatter.carbs,
    fat: frontmatter.fat,
    nutritionBasis: frontmatter.nutrition_basis,
    nutritionScope: frontmatter.nutrition_scope,
    nutritionNote: frontmatter.nutrition_note,
  };
  const defined = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
  const yaml = dump(defined, { noRefs: true, lineWidth: 100, sortKeys: false }).trim();
  return `---\n${yaml}\n---\n\n${recipeBody}\n`;
}

async function listFiles(directory) {
  try {
    return new Set(await readdir(directory));
  } catch (error) {
    if (error.code === 'ENOENT') return new Set();
    throw error;
  }
}

async function listSourceImages() {
  return Promise.all(IMAGE_TIERS.map(async (tier) => ({ ...tier, files: await listFiles(tier.directory) })));
}

function findImage(slug, imageTiers) {
  for (const { kind, directory, files } of imageTiers) {
    const name = IMAGE_EXTENSIONS.map((extension) => `${slug}${extension}`).find((file) => files.has(file));
    if (name) return { kind, path: join(directory, name) };
  }
  return undefined;
}

const ENCODERS = {
  '.jpg': (image) => image.jpeg({ quality: IMAGE_QUALITY, mozjpeg: true }),
  '.jpeg': (image) => image.jpeg({ quality: IMAGE_QUALITY, mozjpeg: true }),
  '.webp': (image) => image.webp({ quality: IMAGE_QUALITY }),
  '.png': (image) => image.png(),
};

/** Re-encode instead of copying: auto-orients and drops all EXIF/GPS/camera metadata. */
async function syncImage(slug, sourcePath) {
  const extension = extname(sourcePath).toLowerCase();
  const targetName = `${slug}${extension}`;
  const encode = ENCODERS[extension];
  const image = sharp(sourcePath).rotate();
  await encode(image).toFile(fileURLToPath(new URL(targetName, targetImageDirectory)));
  return targetName;
}

async function removeStaleImages(keep) {
  const existing = await readdir(targetImageDirectory);
  const stale = existing.filter((file) => !keep.has(file));
  await Promise.all(stale.map((file) => unlink(new URL(file, targetImageDirectory))));
  return stale.length;
}

async function removeStaleRecipes(keep) {
  const existing = (await readdir(targetDirectory)).filter((file) => file.endsWith('.md'));
  const stale = existing.filter((file) => !keep.has(file));
  await Promise.all(stale.map((file) => unlink(new URL(file, targetDirectory))));
  return stale.length;
}

await mkdir(targetDirectory, { recursive: true });
await mkdir(targetImageDirectory, { recursive: true });
const files = (await readdir(sourceDirectory)).filter((file) => file.endsWith('.md')).sort();
assertUniqueSlugs(files);
const imageTiers = await listSourceImages();
const syncedImages = new Set();
const imageKindCounts = Object.fromEntries(IMAGE_TIERS.map(({ kind }) => [kind, 0]));

for (const fileName of files) {
  const source = await readFile(join(sourceDirectory, fileName), 'utf8');
  const slug = recipeSlug(fileName);
  const note = parseNote(fileName, source);
  const sourceImage = findImage(slug, imageTiers);
  let image;
  if (sourceImage) {
    const imageName = await syncImage(slug, sourceImage.path);
    syncedImages.add(imageName);
    imageKindCounts[sourceImage.kind] += 1;
    image = { path: `${PUBLIC_IMAGE_PATH}/${imageName}`, kind: sourceImage.kind };
  }
  await writeFile(new URL(fileName, targetDirectory), normalizeRecipe(fileName, note, image), 'utf8');
}
const removed = await removeStaleRecipes(new Set(files));
const removedImages = await removeStaleImages(syncedImages);

console.log(
  `Synced ${files.length} recipes (${imageKindCounts.real} real photos, ${imageKindCounts.reference} reference) ` +
    `from ${sourceDirectory} ` +
    `(removed ${removed} stale recipes, ${removedImages} stale images)`,
);
