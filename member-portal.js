(() => {
  'use strict';
  const t = (key, values) => window.miniappI18n?.t?.(key, values) ?? key;
  const root = document.querySelector('#root main');
  if (!root) return;
  const key = 'member-workspace-profile';
  let profile = { displayName: '', meshFormat: 'obj', notes: '' };
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const card = el('section', 'bg-[#0e1118] border border-[#1f2636] rounded-2xl p-8 w-full shadow-2xl');
  const badge = el('p', 'text-[10px] uppercase tracking-[.25em] text-[#d2f823] mb-3', t('app.memberPortal.eyebrow'));
  const title = el('h1', 'text-2xl font-bold text-white tracking-tight', t('app.memberPortal.title'));
  const intro = el('p', 'text-sm text-gray-400 mt-2 leading-relaxed', t('app.memberPortal.intro'));
  const form = el('form', 'mt-6 space-y-4');
  const status = el('p', 'min-h-6 text-xs text-gray-400');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  function field(labelText, id, control) {
    const wrap = el('div');
    const label = el('label', 'text-xs font-mono uppercase tracking-wider text-gray-300 block mb-2', labelText);
    label.htmlFor = id;
    control.id = id;
    control.className = 'w-full bg-[#080a0f] border border-[#232938] rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#d2f823]';
    wrap.append(label, control);
    return wrap;
  }
  const nameInput = el('input');
  nameInput.type = 'text';
  nameInput.maxLength = 60;
  nameInput.autocomplete = 'nickname';
  nameInput.placeholder = t('app.memberPortal.namePlaceholder');
  const formatSelect = el('select');
  [['obj', 'OBJ'], ['stl', 'STL']].forEach(([value, label]) => {
    const option = el('option', '', label);
    option.value = value;
    formatSelect.append(option);
  });
  const notesInput = el('textarea');
  notesInput.rows = 4;
  notesInput.maxLength = 1200;
  notesInput.placeholder = t('app.memberPortal.notesPlaceholder');
  notesInput.className = 'w-full bg-[#080a0f] border border-[#232938] rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-[#d2f823] resize-y';
  const notesWrap = field(t('app.memberPortal.notes'), 'member-notes', notesInput);
  form.append(
    field(t('app.memberPortal.displayName'), 'member-name', nameInput),
    field(t('app.memberPortal.meshFormat'), 'member-format', formatSelect),
    notesWrap,
  );
  const actions = el('div', 'grid sm:grid-cols-2 gap-3 pt-2');
  const saveButton = el('button', 'bg-[#d2f823] text-black font-bold text-xs uppercase tracking-widest py-3.5 rounded-lg hover:brightness-110 disabled:opacity-60', t('app.memberPortal.save'));
  saveButton.type = 'submit';
  const resetButton = el('button', 'bg-[#1f2430] text-white font-bold text-xs uppercase tracking-widest py-3.5 rounded-lg hover:bg-[#2a3040]', t('app.memberPortal.reset'));
  resetButton.type = 'button';
  actions.append(saveButton, resetButton);
  form.append(actions);

  const tools = el('div', 'grid sm:grid-cols-2 gap-3 mt-3');
  const exportButton = el('button', 'border border-[#2d3345] text-gray-200 text-xs font-semibold py-3 rounded-lg hover:border-[#d2f823]', t('app.memberPortal.export'));
  exportButton.type = 'button';
  const importButton = el('button', 'border border-[#2d3345] text-gray-200 text-xs font-semibold py-3 rounded-lg hover:border-[#d2f823]', t('app.memberPortal.import'));
  importButton.type = 'button';
  const fileInput = el('input');
  fileInput.type = 'file';
  fileInput.accept = 'application/json,.json';
  fileInput.hidden = true;
  tools.append(exportButton, importButton);
  card.append(badge, title, intro, form, tools, fileInput, status);
  const privacy = el('p', 'mt-6 pt-5 border-t border-[#1a1f2c] text-[11px] leading-relaxed text-gray-500', t('app.memberPortal.disclaimer'));
  card.append(privacy);
  root.replaceChildren(card);

  function applyProfile(next) {
    const safe = next && typeof next === 'object' ? next : {};
    profile = {
      displayName: typeof safe.displayName === 'string' ? safe.displayName.slice(0, 60) : '',
      meshFormat: safe.meshFormat === 'stl' ? 'stl' : 'obj',
      notes: typeof safe.notes === 'string' ? safe.notes.slice(0, 1200) : '',
    };
    nameInput.value = profile.displayName;
    formatSelect.value = profile.meshFormat;
    notesInput.value = profile.notes;
  }
  async function loadProfile() {
    try {
      const raw = await window.miniappsAI?.storage?.getItem(key);
      if (raw) applyProfile(JSON.parse(raw));
      status.textContent = t(raw ? 'app.memberPortal.loaded' : 'app.memberPortal.ready');
    } catch (_) {
      status.textContent = t('app.memberPortal.loadFailed');
    }
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    const next = { displayName: nameInput.value.trim(), meshFormat: formatSelect.value, notes: notesInput.value.trim() };
    try {
      if (!window.miniappsAI?.storage) throw new Error('storage unavailable');
      await window.miniappsAI.storage.setItem(key, JSON.stringify(next));
      applyProfile(next);
      status.textContent = t('app.memberPortal.saved');
    } catch (_) {
      status.textContent = t('app.memberPortal.saveFailed');
    } finally {
      saveButton.disabled = false;
    }
  });
  resetButton.addEventListener('click', async () => {
    applyProfile({ displayName: '', meshFormat: 'obj', notes: '' });
    try {
      await window.miniappsAI?.storage?.removeItem(key);
      status.textContent = t('app.memberPortal.resetDone');
    } catch (_) {
      status.textContent = t('app.memberPortal.saveFailed');
    }
  });
  exportButton.addEventListener('click', () => {
    const payload = JSON.stringify({ version: 1, profile: { displayName: nameInput.value.trim(), meshFormat: formatSelect.value, notes: notesInput.value.trim() } }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
    const anchor = el('a');
    anchor.href = url;
    anchor.download = 'any-body-workspace.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status.textContent = t('app.memberPortal.exported');
  });
  importButton.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    if (file.size > 64 * 1024) { status.textContent = t('app.memberPortal.fileTooLarge'); return; }
    try {
      const data = JSON.parse(await file.text());
      if (!data || typeof data !== 'object' || !data.profile || typeof data.profile !== 'object') throw new Error('invalid profile');
      applyProfile(data.profile);
      status.textContent = t('app.memberPortal.importedUnsaved');
    } catch (_) {
      status.textContent = t('app.memberPortal.importFailed');
    }
  });
  loadProfile();
})();
