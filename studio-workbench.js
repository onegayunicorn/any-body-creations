(() => {
  const t = (key, values) => window.miniappI18n?.t(key, values) ?? key;
  const studio = document.getElementById('studio');
  if (!studio) return;
  studio.querySelectorAll('button[title]').forEach((button) => {
    if (!button.textContent.trim() && !button.hasAttribute('aria-label')) button.setAttribute('aria-label', button.title);
  });

  const announce = document.createElement('p');
  announce.className = 'sr-only';
  announce.setAttribute('role', 'status');
  announce.setAttribute('aria-live', 'polite');
  studio.append(announce);
  const say = (key, values) => { announce.textContent = t(key, values); };
  const ranges = [...studio.querySelectorAll('input[type="range"]')];
  const getRangeLabel = (input) => input.parentElement?.querySelector('span')?.textContent?.trim() || t('app.workbench.parameter');
  const rangeValue = (input) => input.parentElement?.querySelector('.text-white.font-semibold');
  const savedKey = 'studio-workbench-settings';
  const defaults = ranges.map((input) => input.value);
  const viewportImage = studio.querySelector('img[alt="3D Studio Athletic Model"]');
  const model = viewportImage?.parentElement;
  const previewLook = { body: 1, face: 1, hair: 1, details: 1 };
  const applyPreviewLook = () => {
    if (!viewportImage) return;
    viewportImage.style.transform = `scaleX(${previewLook.face}) scaleY(${previewLook.body})`;
    viewportImage.style.filter = `saturate(${previewLook.hair}) contrast(${previewLook.details})`;
  };
  const viewport = viewportImage?.closest('[class*="lg:col-span-5"]');
  const wireOverlay = document.createElement('div');
  wireOverlay.className = 'pointer-events-none absolute inset-0';
  wireOverlay.style.zIndex = '5';
  wireOverlay.style.backgroundImage = 'repeating-linear-gradient(0deg, transparent 0 9px, rgba(210,248,35,.22) 10px), repeating-linear-gradient(90deg, transparent 0 9px, rgba(210,248,35,.22) 10px)';
  wireOverlay.hidden = true;
  wireOverlay.setAttribute('aria-hidden', 'true');
  viewport?.append(wireOverlay);
  let zoom = 1;
  let rotation = 0;
  let panX = 0;
  let panY = 0;
  let orbitTimer = null;
  let selectedFile = null;

  const setTransform = () => {
    if (model) model.style.transform = `scale(${zoom}) rotateY(${rotation}deg) translate(${panX}px, ${panY}px)`;
    const zoomLabel = [...studio.querySelectorAll('button')].find((button) => button.textContent.trim() === '—')?.parentElement?.querySelector('span');
    if (zoomLabel) zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    const rotationLine = [...studio.querySelectorAll('div')].find((node) => node.childElementCount === 2 && node.textContent.trim().startsWith('ROTATION:'));
    if (rotationLine) {
      const value = rotationLine.querySelector('span');
      if (value) value.textContent = `${rotation}°`;
    }
  };

  const persist = async () => {
    try {
      if (window.miniappsAI?.storage) {
        await window.miniappsAI.storage.setItem(savedKey, JSON.stringify(ranges.map((input) => input.value)), { sync: false });
      }
    } catch (_) {
      say('app.workbench.saveFailed');
    }
  };

  const restore = async () => {
    try {
      const raw = await window.miniappsAI?.storage?.getItem(savedKey);
      if (!raw) return;
      const values = JSON.parse(raw);
      if (!Array.isArray(values)) return;
      ranges.forEach((input, index) => {
        if (values[index] !== undefined) input.value = String(values[index]);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    } catch (_) {
      say('app.workbench.restoreFailed');
    }
  };

  ranges.forEach((input) => {
    input.setAttribute('aria-label', getRangeLabel(input));
    input.addEventListener('input', () => {
      const display = rangeValue(input);
      if (display) display.textContent = input.value + (getRangeLabel(input).toLowerCase() === 'height' ? ' cm' : '%');
      const label = getRangeLabel(input);
      if (label.toLowerCase() === 'height') {
        const metric = [...studio.querySelectorAll('div')].find((node) => node.childElementCount === 2 && node.textContent.trim().startsWith('Y-HEIGHT:'));
        const height = metric?.querySelector('span');
        if (height) height.textContent = (Number(input.value) / 100).toFixed(2) + 'm';
      }
      say('app.workbench.rangeUpdated', { label, value: input.value });
      persist();
    });
  });

  const resetButton = [...studio.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Reset');
  resetButton?.addEventListener('click', () => {
    ranges.forEach((input, index) => {
      input.value = defaults[index];
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    say('app.workbench.resetDone');
  });

  studio.querySelectorAll('button').forEach((button) => {
    const name = button.querySelector('span')?.textContent.trim();
    if (!['BODY', 'FACE', 'HAIR', 'DETAILS'].includes(name)) return;
    const content = button.nextElementSibling;
    if (!content) {
      button.setAttribute('aria-expanded', 'false');
      const key = name.toLowerCase();
      const labels = { body: 'previewHeight', face: 'previewWidth', hair: 'previewSaturation', details: 'previewContrast' };
      const panel = document.createElement('div');
      panel.className = 'mt-3 rounded-lg border border-[#2d3345] bg-[#0d0f14] p-3';
      panel.hidden = true;
      const note = document.createElement('p');
      note.className = 'mb-3 text-[10px] leading-relaxed text-gray-500';
      note.textContent = t('app.workbench.previewOnly');
      const label = document.createElement('label');
      label.className = 'block text-[10px] uppercase tracking-wider text-gray-300';
      label.textContent = t(`app.workbench.${labels[key]}`);
      const range = document.createElement('input');
      range.type = 'range'; range.min = '0.7'; range.max = '1.3'; range.step = '0.05'; range.value = '1';
      range.className = 'mt-2 w-full accent-[#d2f823]';
      range.setAttribute('aria-label', label.textContent);
      label.append(range);
      panel.append(note, label);
      button.parentElement?.append(panel);
      button.addEventListener('click', () => {
        panel.hidden = !panel.hidden;
        button.setAttribute('aria-expanded', String(!panel.hidden));
      });
      range.addEventListener('input', () => {
        previewLook[key] = Number(range.value);
        applyPreviewLook();
        say('app.workbench.previewAdjusted', { name, value: range.value });
      });
      return;
    }
    button.setAttribute('aria-expanded', 'true');
    button.addEventListener('click', () => {
      content.hidden = !content.hidden;
      button.setAttribute('aria-expanded', String(!content.hidden));
      button.querySelector('svg')?.classList.toggle('rotate-180', content.hidden);
    });
  });

  studio.querySelectorAll('button').forEach((button) => {
    const title = button.getAttribute('title') || '';
    if (['Zoom In', 'Zoom Magnifier'].includes(title)) button.addEventListener('click', () => { zoom = Math.min(2.5, zoom + 0.1); setTransform(); say('app.workbench.zoomUpdated', { value: Math.round(zoom * 100) }); });
    if (title === 'Zoom Out') button.addEventListener('click', () => { zoom = Math.max(0.5, zoom - 0.1); setTransform(); say('app.workbench.zoomUpdated', { value: Math.round(zoom * 100) }); });
    if (title === 'Rotate Model') button.addEventListener('click', () => { rotation = (rotation + 45) % 360; setTransform(); say('app.workbench.rotationUpdated', { value: rotation }); });
    if (title === 'Reset View') button.addEventListener('click', () => { zoom = 1; rotation = 0; panX = 0; panY = 0; setTransform(); say('app.workbench.viewReset'); });
    if (title === 'Orbit Turntable') button.addEventListener('click', () => {
      if (orbitTimer) { clearInterval(orbitTimer); orbitTimer = null; button.setAttribute('aria-pressed', 'false'); say('app.workbench.orbitStopped'); }
      else { orbitTimer = setInterval(() => { rotation = (rotation + 2) % 360; setTransform(); }, 50); button.setAttribute('aria-pressed', 'true'); say('app.workbench.orbitStarted'); }
    });
    if (title === 'Wireframe Mesh Toggle') button.addEventListener('click', () => {
      const active = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(active));
      wireOverlay.hidden = !active;
      say(active ? 'app.workbench.wireframeOn' : 'app.workbench.wireframeOff');
    });
    if (title === 'Select Tool') button.addEventListener('click', () => { button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true' ? 'true' : 'false'); say('app.workbench.selectTool'); });
    if (title === 'Pan Canvas' && model) {
      model.style.touchAction = 'none';
      let dragging = false; let startX = 0; let startY = 0;
      model.addEventListener('pointerdown', (event) => { dragging = true; startX = event.clientX - panX; startY = event.clientY - panY; model.setPointerCapture?.(event.pointerId); });
      model.addEventListener('pointermove', (event) => { if (!dragging) return; panX = event.clientX - startX; panY = event.clientY - startY; setTransform(); });
      model.addEventListener('pointerup', () => { dragging = false; });
      button.addEventListener('click', () => { model.style.cursor = 'grab'; say('app.workbench.panEnabled'); });
    }
  });

  const viewButtons = [...studio.querySelectorAll('button')].filter((button) => ['Full Body', 'Close Face', 'Torso Fit'].includes(button.textContent.trim()));
  viewButtons.forEach((button) => button.addEventListener('click', () => {
    viewButtons.forEach((item) => { item.classList.remove('bg-[#d2f823]', 'text-black', 'font-bold'); item.setAttribute('aria-pressed', 'false'); });
    button.classList.add('bg-[#d2f823]', 'text-black', 'font-bold'); button.setAttribute('aria-pressed', 'true');
    zoom = button.textContent.trim() === 'Full Body' ? 1 : button.textContent.trim() === 'Close Face' ? 1.55 : 1.2;
    panY = button.textContent.trim() === 'Close Face' ? 24 : button.textContent.trim() === 'Torso Fit' ? 10 : 0;
    setTransform(); say('app.workbench.viewMode', { mode: button.textContent.trim() });
  }));

  const zoomButtons = [...studio.querySelectorAll('button')].filter((button) => ['—', '+'].includes(button.textContent.trim()));
  zoomButtons.forEach((button) => button.addEventListener('click', () => {
    zoom = Math.max(0.5, Math.min(2.5, zoom + (button.textContent.trim() === '+' ? 0.1 : -0.1)));
    setTransform(); say('app.workbench.zoomUpdated', { value: Math.round(zoom * 100) });
  }));
  const fitButton = [...studio.querySelectorAll('button')].find((button) => button.textContent.trim() === 'FIT');
  fitButton?.addEventListener('click', () => { zoom = 1; panX = 0; panY = 0; setTransform(); say('app.workbench.viewReset'); });

  const sidebarTools = [...studio.querySelectorAll('button[title]')].filter((button) => ['Body Anatomy', 'Facial Topology', 'Hair & Grooming', 'Skin Texture & Materials'].includes(button.title));
  sidebarTools.forEach((button) => button.addEventListener('click', () => {
    sidebarTools.forEach((tool) => { tool.classList.remove('text-black', 'bg-[#d2f823]'); tool.classList.add('text-gray-500'); });
    button.classList.remove('text-gray-500');
    button.classList.add('text-black', 'bg-[#d2f823]');
    say('app.workbench.toolSelected', { name: button.title });
  }));

  const libraryGrid = [...studio.querySelectorAll('div')].find((node) => node.classList.contains('grid') && node.classList.contains('grid-cols-2'));
  const libraryCards = libraryGrid ? [...libraryGrid.children] : [];
  const categoryFor = (card) => {
    const name = card.textContent.toLowerCase();
    if (/shoe|boot|sneaker|accessor/.test(name)) return 'Accessories';
    if (/pant|jogger|bottom/.test(name)) return 'Bottoms';
    return 'Tops';
  };
  const filterSelect = studio.querySelector('select');
  const countBadge = [...studio.querySelectorAll('span')].find((span) => span.textContent.trim().includes('Items'));
  const filterCards = () => {
    const selectedTab = studio.querySelector('[data-library-tab="active"]')?.textContent.trim() || 'CLOTHING';
    const selectedCategory = filterSelect?.value || 'All';
    let visible = 0;
    libraryCards.forEach((card) => {
      const category = categoryFor(card);
      const tabMatch = selectedTab === 'CLOTHING' ? category !== 'Accessories' : selectedTab === 'ACCESSORIES' ? category === 'Accessories' : false;
      const selectMatch = selectedCategory === 'All' || (selectedCategory === 'Tops' && category === 'Tops') || (selectedCategory === 'Bottoms' && category === 'Bottoms') || (selectedCategory === 'Shoes' && category === 'Accessories');
      card.hidden = !(tabMatch && selectMatch);
      if (!card.hidden) visible++;
    });
    if (countBadge) countBadge.textContent = t('app.workbench.assetCount', { count: visible });
    let empty = studio.querySelector('[data-library-empty]');
    if (!empty) { empty = document.createElement('p'); empty.dataset.libraryEmpty = 'true'; empty.className = 'text-xs text-gray-400 p-4'; empty.setAttribute('role', 'status'); libraryGrid?.after(empty); }
    empty.hidden = visible > 0;
    empty.textContent = t('app.workbench.libraryEmpty');
  };
  const libraryTabs = [...studio.querySelectorAll('button')].filter((button) => ['CLOTHING', 'MATERIALS', 'ACCESSORIES'].includes(button.textContent.trim()));
  libraryTabs.forEach((button) => button.addEventListener('click', () => {
    libraryTabs.forEach((tab) => { tab.removeAttribute('data-library-tab'); tab.setAttribute('aria-pressed', 'false'); });
    button.dataset.libraryTab = 'active'; button.setAttribute('aria-pressed', 'true'); filterCards();
  }));
  if (libraryTabs[0]) { libraryTabs[0].dataset.libraryTab = 'active'; libraryTabs[0].setAttribute('aria-pressed', 'true'); }
  filterSelect?.addEventListener('change', filterCards);
  filterCards();
  const filterButton = [...studio.querySelectorAll('button[title]')].find((button) => button.title === 'Filter Settings');
  filterButton?.addEventListener('click', () => filterSelect?.focus());
  const browseButton = [...studio.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Browse All Assets');
  browseButton?.addEventListener('click', () => { libraryGrid?.scrollIntoView({ behavior: 'smooth', block: 'start' }); filterSelect?.focus({ preventScroll: true }); });
  libraryCards.forEach((card) => {
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'group');
    const chooseButton = [...card.querySelectorAll('button')].find((button) => ['Fit', 'In Studio'].includes(button.textContent.trim()));
    chooseButton?.addEventListener('click', () => {
      libraryCards.forEach((item) => item.classList.remove('border-[#d2f823]', 'bg-[#141a22]'));
      card.classList.add('border-[#d2f823]', 'bg-[#141a22]');
      zoom = chooseButton.textContent.trim() === 'Fit' ? 1.2 : 1;
      setTransform();
      say('app.workbench.assetSelected', { name: card.querySelector('.text-gray-200.font-medium')?.textContent.trim() || '' });
    });
  });

  const fileInput = document.getElementById('studio-mesh-file');
  const uploadStatus = document.createElement('p');
  uploadStatus.className = 'text-xs text-gray-300 mt-2';
  uploadStatus.setAttribute('role', 'status');
  uploadStatus.setAttribute('aria-live', 'polite');
  fileInput?.parentElement?.append(uploadStatus);
  fileInput?.addEventListener('change', () => {
    selectedFile = fileInput.files?.[0] || null;
    if (!selectedFile) return;
    const allowed = /\.(obj|stl)$/i.test(selectedFile.name);
    if (!allowed) { uploadStatus.textContent = t('app.workbench.invalidFile'); selectedFile = null; return; }
    if (selectedFile.size > 100 * 1024 * 1024) { uploadStatus.textContent = t('app.workbench.fileTooLarge'); selectedFile = null; return; }
    uploadStatus.textContent = t('app.workbench.fileSelected', { name: selectedFile.name, size: (selectedFile.size / 1048576).toFixed(1) });
    say('app.workbench.fileSelectedShort', { name: selectedFile.name });
  });
  const dropZone = fileInput?.parentElement;
  if (dropZone) {
    dropZone.setAttribute('role', 'button'); dropZone.setAttribute('tabindex', '0'); dropZone.setAttribute('aria-label', t('app.workbench.uploadLabel'));
    dropZone.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.click(); } });
    dropZone.addEventListener('dragover', (event) => { event.preventDefault(); dropZone.classList.add('border-[#d2f823]'); });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-[#d2f823]'));
    dropZone.addEventListener('drop', (event) => {
      event.preventDefault(); dropZone.classList.remove('border-[#d2f823]');
      const file = event.dataTransfer?.files?.[0]; if (!file) return;
      const transfer = new DataTransfer(); transfer.items.add(file); fileInput.files = transfer.files; fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  const importButton = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'IMPORT ASSET');
  importButton?.addEventListener('click', () => {
    if (!selectedFile) { uploadStatus.textContent = t('app.workbench.chooseFile'); return; }
    const queue = Array.isArray(window.abcStudioQueue) ? window.abcStudioQueue : [];
    queue.push(selectedFile);
    window.abcStudioQueue = queue;
    uploadStatus.textContent = t('app.workbench.importQueued', { name: selectedFile.name });
    say('app.workbench.importQueuedShort', { name: selectedFile.name });
  });

  const routeLinks = [...document.querySelectorAll('a[href="index.html"]')];
  routeLinks.forEach((link) => {
    const label = link.textContent.trim().toLowerCase();
    const targets = { product: '#product', studio: '#studio', assets: '#studio', architecture: '#architecture', pricing: '#pricing' };
    if (targets[label]) link.href = targets[label];
    if (/download app|download for desktop/.test(label)) link.addEventListener('click', (event) => { event.preventDefault(); say('app.workbench.downloadUnavailable'); });
    if (/launch pwa/.test(label)) link.href = '#studio';
  });
  document.querySelectorAll('a[href="fallback/index.html"]').forEach((link) => { link.href = 'index.html'; });
  document.querySelectorAll('a[href="compliance/index.html"]').forEach((link) => { link.href = 'docs/index.html'; });
  const devButton = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === 'Dev Portal');
  devButton?.addEventListener('click', () => { window.location.href = 'docs/index.html'; });
  document.querySelectorAll('button[title="Buy license"]').forEach((button) => button.addEventListener('click', () => { window.location.href = 'member/index.html'; }));

  const mobileToggle = document.querySelector('header button[aria-label="Toggle menu"]');
  mobileToggle?.addEventListener('click', () => {
    let menu = document.getElementById('studio-mobile-menu');
    if (menu) { menu.remove(); mobileToggle.setAttribute('aria-expanded', 'false'); say('app.workbench.mobileMenuClosed'); return; }
    menu = document.createElement('nav'); menu.id = 'studio-mobile-menu'; menu.className = 'fixed top-20 inset-x-0 z-50 bg-[#0d0f14] border-b border-[#1f2430] p-4 grid gap-3';
    [['Studio','#studio'],['Docs','docs/index.html'],['AI Studio','AI/index.html'],['Member','member/index.html'],['Deploy','deploy/index.html']].forEach(([label, href]) => { const link = document.createElement('a'); link.textContent = label; link.href = href; link.className = 'text-sm text-gray-200 py-2'; menu.append(link); });
    document.body.append(menu); mobileToggle.setAttribute('aria-expanded', 'true'); say('app.workbench.mobileMenuOpen');
  });

  restore();
})();
