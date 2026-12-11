import { formatCopy, type CopyVars } from './copy';
import { markdownToText, renderMarkdown } from './markdown';

export type Child = Node | string | null | undefined | false;
type Attrs = Record<string, string | number | boolean | null | undefined>;

export interface ElementOptions {
  class?: string;
  text?: string;
  copy?: string;
  vars?: CopyVars;
  attrs?: Attrs;
  children?: Child[];
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: ElementOptions = {},
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.class) node.className = options.class;
  if (options.copy) {
    node.dataset.copyId = options.copy;
    if (options.vars) node.dataset.copyVars = JSON.stringify(options.vars);
    if (tag === 'a' || tag === 'button') {
      node.textContent = markdownToText(formatCopy(options.copy, options.vars));
    } else {
      node.append(renderMarkdown(formatCopy(options.copy, options.vars)));
    }
  } else if (options.text !== undefined) {
    node.textContent = options.text;
  }
  if (options.attrs) {
    for (const [key, value] of Object.entries(options.attrs)) {
      if (value === null || value === undefined || value === false) continue;
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }
  for (const child of options.children ?? []) {
    if (child) node.append(child);
  }
  return node;
}

export function setCopyContent(element: HTMLElement, key: string, vars?: CopyVars): void {
  element.dataset.copyId = key;
  if (vars) element.dataset.copyVars = JSON.stringify(vars);
  else delete element.dataset.copyVars;
  element.replaceChildren(renderMarkdown(formatCopy(key, vars)));
}

export function externalLink(label: string, url: string, className = 'source-link'): HTMLAnchorElement {
  return h('a', {
    class: className,
    text: label,
    attrs: {
      href: url,
      target: '_blank',
      rel: 'noopener noreferrer',
      'aria-label': `${label}（在新标签页打开）`,
    },
  });
}
