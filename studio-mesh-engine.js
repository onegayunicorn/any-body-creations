(() => {
  const t = (key, values) => window.miniappI18n?.t(key, values) ?? key;
  const studio = document.getElementById('studio');
  if (!studio) return;
  const canvas = document.getElementById('studio-mesh-canvas');
  const image = studio.querySelector('img[alt="3D Studio Athletic Model"]');
  const input = studio.querySelector('#studio-mesh-file');
  const panel = document.getElementById('mesh-editor-panel');
  const status = document.getElementById('mesh-status');
  const count = document.getElementById('mesh-count');
  const importButton = document.getElementById('mesh-import');
  if (!canvas || !input || !panel || !status || !count || !importButton) return;

  const controlIds = ['mesh-scale', 'mesh-x', 'mesh-y', 'mesh-z', 'mesh-move-x', 'mesh-move-y', 'mesh-move-z'];
  const controls = Object.fromEntries(controlIds.map((id) => [id, document.getElementById(id)]));
  let gl, program, positionBuffer, normalBuffer, edgeBuffer;
  let mesh = null;
  let currentName = 'mesh';
  let orbitX = -0.35, orbitY = 0.55, cameraZoom = 3.2, wireframe = false;
  let dragging = false, lastX = 0, lastY = 0, frame = 0;

  const say = (key, values) => { status.textContent = t(key, values); };
  status.textContent = t('app.workbench.meshEmpty');
  const wireButton = document.getElementById('mesh-wire');
  if (wireButton) wireButton.textContent = t('app.workbench.meshWireframe');
  const fail = (key, values) => { say(key, values); status.dataset.state = 'error'; };
  const succeed = (key, values) => { say(key, values); status.dataset.state = 'ok'; };
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader) || 'Shader compilation failed';
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  };
  const initGL = () => {
    if (gl) return;
    gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL is unavailable');
    const vertex = compile(gl.VERTEX_SHADER, 'attribute vec3 aPosition; attribute vec3 aNormal; uniform mat4 uMvp; uniform mat4 uModel; varying float vLight; void main(){ vec3 n=normalize((uModel*vec4(aNormal,0.0)).xyz); vLight=0.28+0.72*max(dot(n,normalize(vec3(-0.4,0.8,0.6))),0.0); gl_Position=uMvp*vec4(aPosition,1.0); }');
    const fragment = compile(gl.FRAGMENT_SHADER, 'precision mediump float; uniform vec3 uColor; varying float vLight; void main(){ gl_FragColor=vec4(uColor*vLight,1.0); }');
    program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'Shader link failed');
    gl.deleteShader(vertex); gl.deleteShader(fragment);
    positionBuffer = gl.createBuffer(); normalBuffer = gl.createBuffer(); edgeBuffer = gl.createBuffer();
  };

  const parseOBJ = (text) => {
    const vertices = [], triangles = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line[0] === '#') continue;
      const parts = line.split(/\s+/);
      if (parts[0] === 'v' && parts.length >= 4) {
        const p = parts.slice(1, 4).map(Number);
        if (p.every(Number.isFinite)) vertices.push(p);
      } else if (parts[0] === 'f' && parts.length >= 4) {
        const face = parts.slice(1).map((token) => {
          const rawIndex = Number(token.split('/')[0]);
          return rawIndex < 0 ? vertices.length + rawIndex : rawIndex - 1;
        });
        if (face.some((i) => !Number.isInteger(i) || i < 0 || i >= vertices.length)) continue;
        for (let i = 1; i < face.length - 1; i++) triangles.push([vertices[face[0]], vertices[face[i]], vertices[face[i + 1]]]);
      }
      if (triangles.length > 500000) throw new Error('Mesh is too dense to edit in this browser.');
    }
    return triangles;
  };
  const parseSTL = (buffer) => {
    const view = new DataView(buffer);
    if (buffer.byteLength < 15) throw new Error('STL file is incomplete.');
    const faceCount = buffer.byteLength >= 84 ? view.getUint32(80, true) : 0;
    if (faceCount && 84 + faceCount * 50 === buffer.byteLength) {
      if (faceCount > 500000) throw new Error('Mesh is too dense to edit in this browser.');
      const triangles = [];
      let offset = 84;
      for (let i = 0; i < faceCount; i++, offset += 50) {
        triangles.push([
          [view.getFloat32(offset + 12, true), view.getFloat32(offset + 16, true), view.getFloat32(offset + 20, true)],
          [view.getFloat32(offset + 24, true), view.getFloat32(offset + 28, true), view.getFloat32(offset + 32, true)],
          [view.getFloat32(offset + 36, true), view.getFloat32(offset + 40, true), view.getFloat32(offset + 44, true)],
        ]);
      }
      return triangles;
    }
    const text = new TextDecoder().decode(buffer);
    const values = [...text.matchAll(/vertex\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)/gi)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])]);
    if (!values.length || values.length % 3) throw new Error('Could not read this STL mesh.');
    const triangles = [];
    for (let i = 0; i < values.length; i += 3) triangles.push(values.slice(i, i + 3));
    if (triangles.length > 500000) throw new Error('Mesh is too dense to edit in this browser.');
    return triangles;
  };
  const prepare = (triangles) => {
    if (!triangles?.length) throw new Error('No triangle faces were found. Check that the OBJ contains faces.');
    const positions = [], normals = [], edges = [], bounds = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
    for (const tri of triangles) {
      if (!tri || tri.length !== 3 || tri.some((point) => !point || point.length < 3 || point.slice(0, 3).some((value) => !Number.isFinite(value)))) throw new Error('Mesh contains invalid coordinates.');
      const [a, b, c] = tri;
      for (const p of tri) for (let axis = 0; axis < 3; axis++) { bounds[axis][0] = Math.min(bounds[axis][0], p[axis]); bounds[axis][1] = Math.max(bounds[axis][1], p[axis]); }
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const length = Math.hypot(nx, ny, nz) || 1; nx /= length; ny /= length; nz /= length;
      for (const p of tri) { positions.push(...p); normals.push(nx, ny, nz); }
      edges.push(...a, ...b, ...b, ...c, ...c, ...a);
    }
    const center = bounds.map(([lo, hi]) => (lo + hi) / 2);
    const span = Math.max(...bounds.map(([lo, hi]) => hi - lo), 0.0001);
    return { positions: new Float32Array(positions), normals: new Float32Array(normals), edges: new Float32Array(edges), center, fit: 1.8 / span, triangles: triangles.length, vertices: positions.length / 3 };
  };

  const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const multiply = (a, b) => {
    const out = new Array(16).fill(0);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
    return out;
  };
  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  };
  const lookAt = (eye) => {
    const z = normalize(eye), x = normalize(cross([0, 1, 0], z)), y = cross(z, x);
    return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const normalize = (v) => { const n = Math.hypot(...v) || 1; return v.map((x) => x / n); };
  const modelMatrix = () => {
    const sx = Number(controls['mesh-scale'].value), rx = Number(controls['mesh-x'].value) * Math.PI / 180, ry = Number(controls['mesh-y'].value) * Math.PI / 180, rz = Number(controls['mesh-z'].value) * Math.PI / 180;
    const tx = Number(controls['mesh-move-x'].value) / 100, ty = Number(controls['mesh-move-y'].value) / 100, tz = Number(controls['mesh-move-z'].value) / 100;
    const cx = Math.cos(rx), sxn = Math.sin(rx), cy = Math.cos(ry), syn = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    const rxm = [1, 0, 0, 0, 0, cx, sxn, 0, 0, -sxn, cx, 0, 0, 0, 0, 1];
    const rym = [cy, 0, -syn, 0, 0, 1, 0, 0, syn, 0, cy, 0, 0, 0, 0, 1];
    const rzm = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const m = multiply(multiply(rzm, rym), rxm);
    for (let i = 0; i < 12; i++) m[i] *= sx;
    m[12] = tx; m[13] = ty; m[14] = tz;
    return m;
  };
  const draw = () => {
    if (!gl || !mesh || !canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(rect.width * dpr)), height = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    gl.viewport(0, 0, width, height); gl.clearColor(0.035, 0.045, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const model = modelMatrix();
    const center = mesh.center, fit = mesh.fit;
    const centerX = model[0] * center[0] + model[4] * center[1] + model[8] * center[2];
    const centerY = model[1] * center[0] + model[5] * center[1] + model[9] * center[2];
    const centerZ = model[2] * center[0] + model[6] * center[1] + model[10] * center[2];
    for (let i = 0; i < 12; i++) model[i] *= fit;
    model[12] -= centerX * fit; model[13] -= centerY * fit; model[14] -= centerZ * fit;
    const radius = cameraZoom;
    const eye = [radius * Math.sin(orbitY) * Math.cos(orbitX), radius * Math.sin(orbitX), radius * Math.cos(orbitY) * Math.cos(orbitX)];
    const view = lookAt(eye);
    const projection = perspective(Math.PI / 4, width / height, 0.01, 100);
    const mvp = multiply(projection, multiply(view, model));
    gl.useProgram(program);
    const bind = (buffer, data, attribute) => { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); const loc = gl.getAttribLocation(program, attribute); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); };
    bind(positionBuffer, mesh.positions, 'aPosition'); bind(normalBuffer, mesh.normals, 'aNormal');
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uMvp'), false, new Float32Array(mvp));
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, new Float32Array(model));
    gl.uniform3f(gl.getUniformLocation(program, 'uColor'), 0.72, 0.88, 0.22);
    if (wireframe) {
      gl.bindBuffer(gl.ARRAY_BUFFER, edgeBuffer); gl.bufferData(gl.ARRAY_BUFFER, mesh.edges, gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(program, 'aPosition'); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
      const normalLoc = gl.getAttribLocation(program, 'aNormal'); gl.disableVertexAttribArray(normalLoc); gl.vertexAttrib3f(normalLoc, 0, 1, 0);
      gl.uniform3f(gl.getUniformLocation(program, 'uColor'), 0.82, 0.95, 0.18); gl.drawArrays(gl.LINES, 0, mesh.edges.length / 3); gl.enableVertexAttribArray(normalLoc);
    } else gl.drawArrays(gl.TRIANGLES, 0, mesh.vertices);
    frame = requestAnimationFrame(draw);
  };

  const activateMesh = (next, name) => {
    initGL(); mesh = next; currentName = name || 'mesh'; panel.hidden = false; canvas.hidden = false; image.hidden = true;
    const wrapper = image.parentElement;
    wrapper.style.width = '100%'; wrapper.style.height = 'min(64vh, 620px)'; wrapper.style.maxWidth = '760px'; wrapper.style.position = 'relative';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:10px;touch-action:none;outline:none';
    canvas.tabIndex = 0; canvas.setAttribute('aria-label', t('app.workbench.meshCanvasLabel', { name }));
    count.textContent = t('app.workbench.meshStats', { vertices: mesh.vertices.toLocaleString(), triangles: mesh.triangles.toLocaleString() });
    succeed('app.workbench.meshLoaded', { name: currentName });
    window.dispatchEvent(new CustomEvent('abc:mesh-ready', { detail: { name: currentName, vertices: mesh.vertices, triangles: mesh.triangles } }));
    if (frame) cancelAnimationFrame(frame); draw();
  };
  const loadFile = async () => {
    const file = input.files?.[0];
    if (!file) { fail('app.workbench.meshChooseFile'); return; }
    if (file.size > 100 * 1024 * 1024) { fail('app.workbench.meshTooLarge'); return; }
    const ext = file.name.split('.').pop().toLowerCase();
    if (!['obj', 'stl'].includes(ext)) { fail('app.workbench.meshFormat'); return; }
    say('app.workbench.meshLoading', { name: file.name }); status.dataset.state = 'busy';
    try {
      const buffer = await file.arrayBuffer();
      const triangles = ext === 'obj' ? parseOBJ(new TextDecoder().decode(buffer)) : parseSTL(buffer);
      activateMesh(prepare(triangles), file.name);
      window.abcStudioQueue = Array.isArray(window.abcStudioQueue) ? window.abcStudioQueue : [];
      window.abcStudioQueue.push(file);
    } catch (error) { fail('app.workbench.meshParseFailed', { error: error.message || '' }); }
  };
  importButton.addEventListener('click', (event) => { event.preventDefault(); event.stopImmediatePropagation(); loadFile(); }, true);
  document.getElementById('mesh-demo')?.addEventListener('click', () => {
    const v = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
    const faces = [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
    activateMesh(prepare(faces.map((f) => f.map((i) => v[i]))), 'Demo cube');
  });
  controls['mesh-scale']?.addEventListener('input', draw);
  ['mesh-x','mesh-y','mesh-z','mesh-move-x','mesh-move-y','mesh-move-z'].forEach((id) => controls[id]?.addEventListener('input', draw));
  wireButton?.addEventListener('click', () => { wireframe = !wireframe; wireButton.setAttribute('aria-pressed', String(wireframe)); wireButton.textContent = t(wireframe ? 'app.workbench.meshSolid' : 'app.workbench.meshWireframe'); draw(); });
  document.getElementById('mesh-reset')?.addEventListener('click', () => { Object.values(controls).forEach((control) => { if (control) { control.value = control.defaultValue; control.dispatchEvent(new Event('input')); } }); orbitX = -0.35; orbitY = 0.55; cameraZoom = 3.2; wireframe = false; if (wireButton) { wireButton.setAttribute('aria-pressed', 'false'); wireButton.textContent = t('app.workbench.meshWireframe'); } draw(); });
  document.getElementById('mesh-export')?.addEventListener('click', () => {
    if (!mesh) return;
    const m = modelMatrix(), out = ['# Any Body Creations OBJ export'];
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const x = mesh.positions[i] - mesh.center[0], y = mesh.positions[i + 1] - mesh.center[1], z = mesh.positions[i + 2] - mesh.center[2];
      const px = (m[0]*x + m[4]*y + m[8]*z) * mesh.fit + m[12];
      const py = (m[1]*x + m[5]*y + m[9]*z) * mesh.fit + m[13];
      const pz = (m[2]*x + m[6]*y + m[10]*z) * mesh.fit + m[14];
      out.push(`v ${px.toFixed(6)} ${py.toFixed(6)} ${pz.toFixed(6)}`);
    }
    for (let i = 1; i <= mesh.vertices; i += 3) out.push(`f ${i} ${i+1} ${i+2}`);
    const blob = new Blob([out.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = 'edited-mesh.obj'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    succeed('app.workbench.meshExported');
  });
  const transformPositions = (positions) => {
    const m = modelMatrix(), out = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i] - mesh.center[0], y = positions[i + 1] - mesh.center[1], z = positions[i + 2] - mesh.center[2];
      out[i] = (m[0] * x + m[4] * y + m[8] * z) * mesh.fit + m[12];
      out[i + 1] = (m[1] * x + m[5] * y + m[9] * z) * mesh.fit + m[13];
      out[i + 2] = (m[2] * x + m[6] * y + m[10] * z) * mesh.fit + m[14];
    }
    return out;
  };
  const saveBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1200);
  };
  const downloadOBJ = (positions, filename) => {
    const lines = ['# Any Body Creations mesh export'], map = new Map(), faces = [];
    for (let i = 0; i + 8 < positions.length; i += 9) {
      const ids = [];
      for (let j = 0; j < 9; j += 3) {
        const p = [positions[i + j], positions[i + j + 1], positions[i + j + 2]];
        const key = p.map((n) => Number(n).toFixed(6)).join(',');
        let index = map.get(key);
        if (!index) { index = map.size + 1; map.set(key, index); lines.push(`v ${p[0].toFixed(6)} ${p[1].toFixed(6)} ${p[2].toFixed(6)}`); }
        ids.push(index);
      }
      faces.push(`f ${ids.join(' ')}`);
    }
    lines.push(...faces); saveBlob(new Blob([lines.join('\n')], { type: 'text/plain' }), filename || 'mesh.obj');
  };
  const downloadSTL = (positions, filename) => {
    const faces = Math.floor(positions.length / 9), buffer = new ArrayBuffer(84 + faces * 50), view = new DataView(buffer);
    new TextEncoder().encodeInto('Any Body Creations binary STL', new Uint8Array(buffer, 0, 80));
    view.setUint32(80, faces, true);
    let offset = 84;
    for (let i = 0; i + 8 < positions.length; i += 9) {
      const a = [positions[i], positions[i + 1], positions[i + 2]], b = [positions[i + 3], positions[i + 4], positions[i + 5]], c = [positions[i + 6], positions[i + 7], positions[i + 8]];
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const len = Math.hypot(...n) || 1; n = n.map((value) => value / len);
      [...n, ...a, ...b, ...c].forEach((value) => { view.setFloat32(offset, value, true); offset += 4; });
      view.setUint16(offset, 0, true); offset += 2;
    }
    saveBlob(new Blob([buffer], { type: 'model/stl' }), filename || 'mesh.stl');
  };
  window.AnyBodyMeshEngine = {
    getSnapshot: () => mesh ? { name: currentName, positions: new Float32Array(mesh.positions), triangles: mesh.triangles, vertices: mesh.vertices } : null,
    transformPositions,
    replacePositions: (positions, name) => {
      if (!positions?.length || positions.length % 9) throw new Error('Expected triangle vertex data.');
      const triangles = [];
      for (let i = 0; i < positions.length; i += 9) triangles.push([[positions[i], positions[i + 1], positions[i + 2]], [positions[i + 3], positions[i + 4], positions[i + 5]], [positions[i + 6], positions[i + 7], positions[i + 8]]]);
      activateMesh(prepare(triangles), name || currentName);
    },
    downloadOBJ,
    downloadSTL,
  };
  canvas.addEventListener('pointerdown', (event) => { dragging = true; lastX = event.clientX; lastY = event.clientY; canvas.setPointerCapture(event.pointerId); });
  canvas.addEventListener('pointermove', (event) => { if (!dragging) return; orbitY += (event.clientX - lastX) * 0.008; orbitX = Math.max(-1.45, Math.min(1.45, orbitX + (event.clientY - lastY) * 0.008)); lastX = event.clientX; lastY = event.clientY; draw(); });
  canvas.addEventListener('pointerup', () => { dragging = false; });
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('wheel', (event) => { event.preventDefault(); cameraZoom = Math.max(1.4, Math.min(8, cameraZoom + event.deltaY * 0.003)); draw(); }, { passive: false });
  window.addEventListener('resize', draw);
})();