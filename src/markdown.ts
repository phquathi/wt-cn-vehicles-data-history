const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

function isSafeUrl(url: string): boolean {
  if (url.startsWith('#') || url.startsWith('/')) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return SAFE_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

type Container = DocumentFragment | HTMLElement;

function appendInline(parent: Container, text: string, allowLinks: boolean): void {
  let cursor = 0;
  while (cursor < text.length) {
    const rest = text.slice(cursor);

    if (rest.startsWith('`')) {
      const end = rest.indexOf('`', 1);
      if (end > 0) {
        const code = document.createElement('code');
        code.textContent = rest.slice(1, end);
        parent.append(code);
        cursor += end + 1;
        continue;
      }
    }

    if (rest.startsWith('**')) {
      const end = rest.indexOf('**', 2);
      if (end > 2) {
        const strong = document.createElement('strong');
        appendInline(strong, rest.slice(2, end), allowLinks);
        parent.append(strong);
        cursor += end + 2;
        continue;
      }
    }

    if (rest.startsWith('*') && !rest.startsWith('**')) {
      const end = rest.indexOf('*', 1);
      if (end > 1) {
        const em = document.createElement('em');
        appendInline(em, rest.slice(1, end), allowLinks);
        parent.append(em);
        cursor += end + 1;
        continue;
      }
    }

    if (allowLinks && rest.startsWith('[')) {
      const match = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
      if (match) {
        if (!isSafeUrl(match[2])) {
          parent.append(document.createTextNode(match[0]));
        } else {
          const anchor = document.createElement('a');
          anchor.setAttribute('href', match[2]);
          if (/^https?:/i.test(match[2])) {
            anchor.setAttribute('target', '_blank');
            anchor.setAttribute('rel', 'noopener noreferrer');
          }
          appendInline(anchor, match[1], false);
          parent.append(anchor);
        }
        cursor += match[0].length;
        continue;
      }
    }

    const nextSpecial = rest.slice(1).search(/[\u0060*\[]/);
    const end = nextSpecial === -1 ? text.length : cursor + 1 + nextSpecial;
    parent.append(document.createTextNode(text.slice(cursor, end)));
    cursor = end;
  }
}

/** Render a safe subset of Markdown (bold, italic, code, links, line breaks) into DOM nodes. */
export function renderMarkdown(source: string): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const lines = (source ?? '').split('\n');
  lines.forEach((line, index) => {
    if (index > 0) fragment.append(document.createElement('br'));
    appendInline(fragment, line, true);
  });
  return fragment;
}

/** Plain-text projection used for option labels, placeholders and aria attributes. */
export function markdownToText(source: string): string {
  return (source ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}
