/**
 * Minimal markdown renderer for vault adjustment notes.
 * Everything is HTML-escaped first, so raw HTML in the vault can never be injected.
 * Supports paragraphs, ### headings, nested bullet and numbered lists, bold, italic, inline code and links.
 */

const LIST_ITEM = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const HEADING = /^#{3,6}\s+(.*)$/;
const INDENT_PER_LEVEL = 2;

interface ListNode {
  text: string;
  ordered: boolean;
  children: ListNode[];
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function safeHref(url: string): string | undefined {
  return /^https?:\/\//i.test(url) ? url : undefined;
}

function renderInline(text: string): string {
  return escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|\s)_([^_]+)_(?=\s|[.,;:]|$)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)]\(([^)\s]+)\)/g, (match, label: string, url: string) => {
      const href = safeHref(url.replaceAll('&amp;', '&'));
      return href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer" target="_blank">${label}</a>` : label;
    });
}

function indentLevel(whitespace: string): number {
  return Math.floor(whitespace.replace(/\t/g, '  ').length / INDENT_PER_LEVEL);
}

function parseList(lines: string[]): ListNode[] {
  const root: ListNode[] = [];
  const stack: { level: number; nodes: ListNode[] }[] = [{ level: -1, nodes: root }];
  for (const line of lines) {
    const match = line.match(LIST_ITEM);
    if (!match) {
      const last = stack.at(-1)!.nodes.at(-1);
      if (last) last.text += ` ${line.trim()}`;
      continue;
    }
    const level = indentLevel(match[1]);
    while (stack.length > 1 && stack.at(-1)!.level >= level) stack.pop();
    const parent = stack.at(-1)!;
    const node: ListNode = { text: match[2], ordered: /\d/.test(line.trim()[0]), children: [] };
    const container = parent.level === -1 ? root : parent.nodes.at(-1)?.children ?? root;
    container.push(node);
    stack.push({ level, nodes: container });
  }
  return root;
}

function renderList(nodes: ListNode[]): string {
  const tag = nodes[0]?.ordered ? 'ol' : 'ul';
  const items = nodes
    .map((node) => `<li>${renderInline(node.text)}${node.children.length ? renderList(node.children) : ''}</li>`)
    .join('');
  return `<${tag}>${items}</${tag}>`;
}

function renderBlock(block: string[]): string {
  const first = block[0];
  const heading = first.match(HEADING);
  if (heading) return `<h4>${renderInline(heading[1])}</h4>${block.length > 1 ? renderBlock(block.slice(1)) : ''}`;
  if (LIST_ITEM.test(first)) return renderList(parseList(block));
  return `<p>${renderInline(block.map((line) => line.trim()).join(' '))}</p>`;
}

function splitBlocks(markdown: string): string[][] {
  const blocks: string[][] = [];
  let current: string[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const startsNewBlock = HEADING.test(line) || (LIST_ITEM.test(line) && current.length > 0 && !LIST_ITEM.test(current[0]));
    if (line.trim() === '' || startsNewBlock) {
      if (current.length) blocks.push(current);
      current = line.trim() === '' ? [] : [line];
      continue;
    }
    current.push(line);
  }
  if (current.length) blocks.push(current);
  return blocks;
}

export function renderSafeMarkdown(markdown: string): string {
  return splitBlocks(markdown).map(renderBlock).join('');
}
