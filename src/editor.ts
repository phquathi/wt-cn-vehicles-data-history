import './editor.css';
import { applyCopyVars, copyKeys, copyRaw, type CopyVars } from './copy';
import { renderMarkdown } from './markdown';

type DialogView = 'list' | 'edit';

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function parseVars(raw?: string): CopyVars | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CopyVars) : undefined;
  } catch {
    return undefined;
  }
}

export function mountCopyEditor(): void {
  if (document.querySelector('.dev-badge')) return;

  let activeKey: string | null = null;
  let activeVars: CopyVars | undefined;
  let previousValue = '';
  let view: DialogView = 'list';

  const badge = element('button', 'dev-badge');
  badge.type = 'button';
  badge.title = '开发模式：双击页面文案即可编辑';
  badge.append(
    element('span', 'dev-badge__dot'),
    element('span', 'dev-badge__label', '文案审核'),
    element('span', 'dev-badge__dev', 'DEV'),
  );

  const dialog = element('dialog', 'copy-dialog');
  const panel = element('div', 'copy-dialog__panel');

  const head = element('header', 'copy-dialog__head');
  const titleBlock = element('div', 'copy-dialog__titleblock');
  titleBlock.append(
    element('p', 'copy-dialog__eyebrow', 'DEV · CONTENT REVIEW'),
    element('h2', 'copy-dialog__title', '文案审核'),
  );
  const closeButton = element('button', 'copy-dialog__close', '×');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', '关闭文案审核');
  head.append(titleBlock, closeButton);

  const listView = element('section', 'copy-list');
  const searchLabel = element('label', 'copy-list__search');
  const searchInput = element('input', 'copy-list__searchinput');
  searchInput.type = 'search';
  searchInput.placeholder = '按 key 或文案搜索';
  searchInput.autocomplete = 'off';
  searchLabel.append(element('span', 'copy-list__searchlabel', '搜索'), searchInput);
  const hint = element(
    'p',
    'copy-list__hint',
    '双击页面上的任意文案可直接编辑；下拉选项、链接等交互元素请从这里选择（下拉选项按纯文本显示）。载具事实数据与来源说明仍来自 data/ 源文件，不在此处改写。',
  );
  const list = element('ul', 'copy-list__items');
  listView.append(searchLabel, hint, list);

  const editView = element('section', 'copy-edit');
  const editMeta = element('div', 'copy-edit__meta');
  const backButton = element('button', 'copy-edit__back', '← 返回列表');
  backButton.type = 'button';
  const keyLabel = element('code', 'copy-edit__key');
  editMeta.append(backButton, keyLabel);

  const inputLabel = element('label', 'copy-edit__label', 'Markdown 文案');
  inputLabel.htmlFor = 'copy-editor-input';
  const grid = element('div', 'copy-edit__grid');
  const textarea = element('textarea', 'copy-edit__textarea');
  textarea.id = 'copy-editor-input';
  textarea.spellcheck = false;
  textarea.rows = 12;
  const previewBox = element('div', 'copy-edit__previewbox');
  previewBox.append(element('span', 'copy-edit__previewlabel', '预览'));
  const preview = element('div', 'md-preview');
  previewBox.append(preview);
  grid.append(textarea, previewBox);

  const editHint = element(
    'p',
    'copy-edit__hint',
    '支持 **粗体**、*斜体*、`行内代码`、[链接](https://example.com) 与换行。Ctrl+Enter 保存；保存会写入 content/site-copy.json 并刷新页面。',
  );
  const status = element('p', 'copy-edit__status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  editView.append(editMeta, inputLabel, grid, editHint, status);

  const actions = element('footer', 'copy-dialog__actions');
  const revertButton = element('button', 'btn', '撤销修改');
  revertButton.type = 'button';
  const saveButton = element('button', 'btn btn--primary', '保存到本地文件');
  saveButton.type = 'button';
  actions.append(revertButton, saveButton);

  panel.append(head, listView, editView, actions);
  dialog.append(panel);

  const body = document.body;
  body.append(badge, dialog);

  const setView = (next: DialogView): void => {
    view = next;
    listView.hidden = next !== 'list';
    editView.hidden = next !== 'edit';
    actions.hidden = next !== 'edit';
    dialog.classList.toggle('copy-dialog--editing', next === 'edit');
  };

  const renderList = (): void => {
    const query = searchInput.value.trim().toLowerCase();
    const keys = copyKeys()
      .slice()
      .sort((a, b) => a.localeCompare(b));
    const fragment = document.createDocumentFragment();
    for (const key of keys) {
      const value = copyRaw(key).replace(/\s+/g, ' ').trim();
      if (query && !`${key} ${value}`.toLowerCase().includes(query)) continue;
      const item = element('li', 'copy-list__item');
      const button = element('button', 'copy-list__button');
      button.type = 'button';
      button.append(
        element('code', 'copy-list__key', key),
        element('span', 'copy-list__value', value.length > 96 ? `${value.slice(0, 96)}…` : value),
      );
      button.addEventListener('click', () => openEditor(key));
      item.append(button);
      fragment.append(item);
    }
    list.replaceChildren(fragment);
  };

  const renderPreview = (): void => {
    const source = applyCopyVars(textarea.value, activeVars);
    preview.replaceChildren(renderMarkdown(source));
  };

  const openDialog = (): void => {
    if (!dialog.open) {
      dialog.showModal();
      body.classList.add('copy-editor-open');
    }
  };

  const openList = (): void => {
    activeKey = null;
    activeVars = undefined;
    setView('list');
    renderList();
    openDialog();
    searchInput.focus();
  };

  const openEditor = (key: string, vars?: CopyVars): void => {
    activeKey = key;
    activeVars = vars;
    previousValue = copyRaw(key);
    keyLabel.textContent = key;
    textarea.value = previousValue;
    status.textContent = '';
    saveButton.disabled = false;
    setView('edit');
    renderPreview();
    openDialog();
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  };

  const save = async (): Promise<void> => {
    if (!activeKey || saveButton.disabled) return;
    saveButton.disabled = true;
    status.textContent = '正在写入 content/site-copy.json…';
    try {
      const response = await fetch('/__copy/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: activeKey, value: textarea.value }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
      status.textContent = '已保存到本地文件，正在刷新页面…';
      window.setTimeout(() => window.location.reload(), 220);
    } catch (error) {
      saveButton.disabled = false;
      status.textContent = `保存失败：${error instanceof Error ? error.message : String(error)}`;
    }
  };

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => body.classList.remove('copy-editor-open'));
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  badge.addEventListener('click', openList);
  backButton.addEventListener('click', () => {
    setView('list');
    renderList();
    searchInput.focus();
  });
  searchInput.addEventListener('input', renderList);
  textarea.addEventListener('input', renderPreview);
  preview.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (target?.closest('a')) event.preventDefault();
  });
  textarea.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      void save();
    }
  });
  revertButton.addEventListener('click', () => {
    textarea.value = previousValue;
    renderPreview();
    status.textContent = '已撤销未保存的修改。';
  });
  saveButton.addEventListener('click', () => {
    void save();
  });

  document.addEventListener('dblclick', (event) => {
    const target = event.target as Element | null;
    if (!target || view === 'edit' && dialog.open) return;
    if (target.closest('a, button, select, input, textarea, option')) return;
    const host = target.closest<HTMLElement>('[data-copy-id]');
    if (!host?.dataset.copyId) return;
    event.preventDefault();
    openEditor(host.dataset.copyId, parseVars(host.dataset.copyVars));
  });

  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.close();
    }
  });
}
