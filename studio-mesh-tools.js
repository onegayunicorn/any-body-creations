(() => {
  'use strict';
  const t = (key, values) => window.miniappI18n?.t?.(key, values) ?? key;
  const root = document.getElementById('feature-suite');
  if (!root) return;
  const status = root.querySelector('#suite-status');
  const grid = root.querySelector('#suite-grid');
  const filter = root.querySelector('#suite-filter');
  const recipe = root.querySelector('#suite-recipe');
  const message = (key, values) => { status.textContent = t(key, values); };
  const featureList = [
    ['hdModel','capability','integration'],['smartMesh','capability','integration'],['agenticCanvas','capability','integration'],
    ['imageTo3d','capability','integration'],['textTo3d','capability','integration'],['aiTexturing','capability','integration'],
    ['segmentation','capability','integration'],['smartUv','capability','integration'],['autoRigging','capability','integration'],
    ['solutionPrint','solution','ready'],['gameDevelopment','solution','ready'],['aiGameMaker','solution','integration'],
    ['animation','solution','integration'],['interiorDesign','solution','guided'],['ecommerce','solution','guided'],['education','solution','guided'],
    ['fileConverter','tool','ready'],['onlineViewer','tool','ready'],['desktopViewer','tool','integration'],['stlRepair','tool','ready'],
    ['stlEditor','tool','ready'],['compressor','tool','ready'],['tripoCli','tool','integration'],['tripoMcp','tool','integration'],
    ['avatarMaker','tool','integration'],['sketchTo3d','tool','integration'],['textGenerator','tool','integration'],['fontGenerator','tool','integration'],
    ['logoGenerator','tool','integration'],['meshSimplifier','tool','integration'],['normalMap','tool','integration'],['modelSplitter','tool','ready'],
    ['prompts','tool','guided'],['games','solution','guided']
  ];
  const stateKey = (state) => state === 'ready' ? 'app.suite.statusReady' : state === 'guided' ? 'app.suite.statusGuided' : 'app.suite.statusIntegration';
  const readyAction = new Set(['solutionPrint','gameDevelopment','fileConverter','onlineViewer','stlRepair','stlEditor','compressor','modelSplitter']);
  const drawCatalog = () => {
    if (!grid) return;
    const selected = filter?.value || 'all';
    grid.replaceChildren();
    featureList.filter((item) => selected === 'all' || item[2] === selected || (selected === 'ready' && item[2] === 'guided')).forEach(([id, category, state]) => {
      const card = document.createElement('article');
      card.className = 'rounded-xl border border-[#283247] bg-[#0d0f14] p-4 flex flex-col gap-3';
      const top = document.createElement('div'); top.className = 'flex items-start justify-between gap-3';
      const title = document.createElement('h3'); title.className = 'text-sm font-semibold text-white'; title.textContent = t(`app.suite.features.${id}`);
      const badge = document.createElement('span'); badge.className = 'shrink-0 rounded-full border border-[#384252] px-2 py-1 text-[9px] uppercase tracking-wider text-[#d2f823]'; badge.textContent = t(stateKey(state));
      top.append(title, badge);
      const group = document.createElement('p'); group.className = 'text-[10px] uppercase tracking-[.18em] text-gray-500'; group.textContent = t(`app.suite.category.${category}`);
      const desc = document.createElement('p'); desc.className = 'text-xs leading-relaxed text-gray-400'; desc.textContent = t(state === 'ready' ? 'app.suite.localDescription' : state === 'guided' ? 'app.suite.guidedDescription' : 'app.suite.integrationDescription');
      const action = document.createElement('button'); action.type = 'button'; action.className = 'mt-auto min-h-11 rounded-lg border border-[#3a4658] px-3 py-2 text-xs font-semibold text-white hover:border-[#d2f823] focus:outline-none focus:ring-2 focus:ring-[#d2f823]';
      action.textContent = t(readyAction.has(id) ? 'app.suite.openWorkbench' : 'app.suite.viewStatus');
      action.addEventListener('click', () => {
        if (readyAction.has(id)) {
          document.getElementById('mesh-editor-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const actions = { solutionPrint: '#suite-audit', fileConverter: '#suite-obj', onlineViewer: '#studio-mesh-canvas', stlRepair: '#suite-repair', compressor: '#suite-compress', modelSplitter: '#suite-split' };
          if (!window.AnyBodyMeshEngine?.getSnapshot()) { message('app.suite.readyActionNotice', { feature: title.textContent }); document.getElementById('studio-mesh-file')?.click(); }
          else if (id === 'stlEditor') message('app.suite.meshEditorReady');
          else if (id === 'gameDevelopment') { recipe.value = 'game'; document.getElementById('suite-run-recipe')?.click(); }
          else document.querySelector(actions[id])?.click();
        } else if (state === 'guided') {
          if (id === 'prompts') { window.location.href = 'AI/index.html#generator'; return; }
          message('app.suite.guidedNotice', { feature: title.textContent });
          root.querySelector('[data-suite-tools]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else {
          message('app.suite.integrationNotice', { feature: title.textContent });
        }
      });
      card.append(top, group, desc, action); grid.append(card);
    });
  };
  filter?.addEventListener('change', drawCatalog);
  drawCatalog();

  const snapshot = () => {
    const engine = window.AnyBodyMeshEngine;
    const data = engine?.getSnapshot?.();
    if (!data) { message('app.suite.loadMeshFirst'); return null; }
    return { engine, data };
  };
  const pointKey = (p) => p.map((n) => (Math.round(n * 1e5) / 1e5).toFixed(5)).join(',');
  const getTriangles = (positions) => {
    const out = [];
    for (let i = 0; i + 8 < positions.length; i += 9) out.push([[positions[i],positions[i+1],positions[i+2]],[positions[i+3],positions[i+4],positions[i+5]],[positions[i+6],positions[i+7],positions[i+8]]]);
    return out;
  };
  const inspect = (triangles) => {
    const edges = new Map(), faces = new Set(); let degenerate = 0, duplicates = 0;
    const bounds = [[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
    triangles.forEach((tri) => {
      tri.forEach((p) => p.forEach((n, axis) => { bounds[axis][0] = Math.min(bounds[axis][0], n); bounds[axis][1] = Math.max(bounds[axis][1], n); }));
      const [a,b,c] = tri, ab = [b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac = [c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      const cross = [ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
      if (Math.hypot(...cross) < 1e-10) degenerate++;
      const keys = tri.map(pointKey), face = [...keys].sort().join('|'); if (faces.has(face)) duplicates++; else faces.add(face);
      [[0,1],[1,2],[2,0]].forEach(([i,j]) => { const key = [keys[i],keys[j]].sort().join('~'); edges.set(key,(edges.get(key)||0)+1); });
    });
    let boundary = 0, nonmanifold = 0;
    edges.forEach((uses) => { if (uses === 1) boundary++; else if (uses > 2) nonmanifold++; });
    return { degenerate, duplicates, boundary, nonmanifold, dimensions: bounds.map(([lo,hi]) => Number.isFinite(lo) ? hi-lo : 0) };
  };
  const audit = (isRecipe = false) => {
    const current = snapshot(); if (!current) return null;
    const report = inspect(getTriangles(current.data.positions));
    const dimensions = report.dimensions.map((v) => v.toFixed(3)).join(' × ');
    message(isRecipe ? 'app.suite.printReport' : 'app.suite.auditReport', { triangles: current.data.triangles.toLocaleString(), dimensions, degenerate: report.degenerate, duplicates: report.duplicates, boundary: report.boundary, nonmanifold: report.nonmanifold });
    return { ...current, report };
  };
  const cleanMesh = () => {
    const result = audit(); if (!result) return;
    const filtered = [], seen = new Set();
    getTriangles(result.data.positions).forEach((tri) => {
      const [a,b,c] = tri, ab = [b[0]-a[0],b[1]-a[1],b[2]-a[2]], ac = [c[0]-a[0],c[1]-a[1],c[2]-a[2]];
      const cross = [ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
      const keys = tri.map(pointKey), key = [...keys].sort().join('|');
      if (Math.hypot(...cross) < 1e-10 || seen.has(key)) return;
      seen.add(key); filtered.push(...tri.flat());
    });
    if (!filtered.length) { message('app.suite.repairEmpty'); return; }
    result.engine.replacePositions(new Float32Array(filtered), result.data.name);
    message('app.suite.repairDone', { removed: result.data.triangles - filtered.length / 9 });
  };
  const components = (triangles) => {
    const vertexFaces = new Map();
    triangles.forEach((tri, index) => tri.forEach((p) => { const key = pointKey(p); if (!vertexFaces.has(key)) vertexFaces.set(key, []); vertexFaces.get(key).push(index); }));
    const seen = new Uint8Array(triangles.length), groups = [];
    for (let start = 0; start < triangles.length; start++) {
      if (seen[start]) continue;
      const stack = [start], group = []; seen[start] = 1;
      while (stack.length) {
        const index = stack.pop(); group.push(triangles[index]);
        triangles[index].forEach((p) => (vertexFaces.get(pointKey(p)) || []).forEach((next) => { if (!seen[next]) { seen[next] = 1; stack.push(next); } }));
      }
      groups.push(group);
    }
    return groups;
  };
  const splitMesh = () => {
    const current = snapshot(); if (!current) return;
    const groups = components(getTriangles(current.data.positions));
    if (groups.length < 2) { message('app.suite.singleComponent'); return; }
    groups.forEach((group, index) => {
      const flat = new Float32Array(group.flat(2));
      current.engine.downloadOBJ(current.engine.transformPositions(flat), `${current.data.name.replace(/\.[^.]+$/, '')}-part-${index + 1}.obj`);
    });
    message('app.suite.splitDone', { count: groups.length });
  };
  const exportSTL = () => {
    const current = snapshot(); if (!current) return;
    current.engine.downloadSTL(current.engine.transformPositions(current.data.positions), `${current.data.name.replace(/\.[^.]+$/, '')}.stl`);
    message('app.suite.converted');
  };
  const exportOBJ = () => {
    const current = snapshot(); if (!current) return;
    current.engine.downloadOBJ(current.engine.transformPositions(current.data.positions), `${current.data.name.replace(/\.[^.]+$/, '')}.obj`);
    message('app.suite.objConverted');
  };
  const compactOBJ = () => {
    const current = snapshot(); if (!current) return;
    const positions = current.engine.transformPositions(current.data.positions), unique = new Set();
    for (let i = 0; i < positions.length; i += 3) unique.add(`${positions[i].toFixed(6)},${positions[i + 1].toFixed(6)},${positions[i + 2].toFixed(6)}`);
    current.engine.downloadOBJ(positions, `${current.data.name.replace(/\.[^.]+$/, '')}-compact.obj`);
    message('app.suite.compactDone', { faces: current.data.triangles.toLocaleString(), vertices: unique.size.toLocaleString() });
  };
  root.querySelector('#suite-audit')?.addEventListener('click', () => audit(false));
  root.querySelector('#suite-repair')?.addEventListener('click', cleanMesh);
  root.querySelector('#suite-stl')?.addEventListener('click', exportSTL);
  root.querySelector('#suite-obj')?.addEventListener('click', exportOBJ);
  root.querySelector('#suite-compress')?.addEventListener('click', compactOBJ);
  root.querySelector('#suite-split')?.addEventListener('click', splitMesh);
  root.querySelector('#suite-run-recipe')?.addEventListener('click', () => {
    const value = recipe?.value || 'print';
    if (value === 'print') { audit(true); return; }
    if (value === 'convert') { exportSTL(); return; }
    if (value === 'split') { splitMesh(); return; }
    if (value === 'prompt') { window.location.href = 'AI/index.html#generator'; return; }
    const current = snapshot(); if (!current) return;
    current.engine.downloadOBJ(current.engine.transformPositions(current.data.positions), `${current.data.name.replace(/\.[^.]+$/, '')}-game-geometry.obj`);
    message('app.suite.gameRecipeDone');
  });
  window.addEventListener('abc:mesh-ready', () => {
    root.querySelectorAll('[data-mesh-action]').forEach((button) => { button.disabled = false; });
    message('app.suite.meshLoaded');
  });
  root.querySelectorAll('[data-mesh-action]').forEach((button) => { button.disabled = true; });
})();