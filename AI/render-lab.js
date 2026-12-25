// Render Lab: live WebGL shader engine, asset upload (file/folder/zip), graphic & animation modules.
(function initRenderLab() {
  const t = (key, values) => window.miniappI18n?.t?.(key, values) ?? key;
  const canvas = document.getElementById('shaderCanvas');
  const labMsg = document.getElementById('labMsg');
  const paletteSelect = document.getElementById('paletteSelect');
  const animSelect = document.getElementById('animSelect');
  const modeSelect = document.getElementById('modeSelect');
  const speedRange = document.getElementById('speedRange');
  const mixRange = document.getElementById('mixRange');
  const intensityRange = document.getElementById('intensityRange');
  const liveTexToggle = document.getElementById('liveTexToggle');
  const dropZone = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const folderInput = document.getElementById('folderInput');
  const zipInput = document.getElementById('zipInput');
  const assetList = document.getElementById('assetList');

  if (!canvas || !labMsg || !paletteSelect || !animSelect || !modeSelect || !speedRange || !mixRange || !intensityRange || !liveTexToggle || !dropZone || !fileInput || !folderInput || !zipInput || !assetList) return;

  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  if (!gl) {
    labMsg.textContent = t('app.shaderUnavailable');
    return;
  }

  const palettes = {
    lime: { a: [0.82, 0.97, 0.14, 1.0], b: [0.03, 0.04, 0.06, 1.0] },
    sunset: { a: [1.0, 0.42, 0.24, 1.0], b: [0.28, 0.05, 0.45, 1.0] },
    ocean: { a: [0.12, 0.82, 0.95, 1.0], b: [0.02, 0.12, 0.35, 1.0] },
    ember: { a: [1.0, 0.62, 0.12, 1.0], b: [0.35, 0.04, 0.02, 1.0] },
    mono: { a: [1.0, 1.0, 1.0, 1.0], b: [0.08, 0.09, 0.12, 1.0] },
    ultraviolet: { a: [0.72, 0.15, 1.0, 1.0], b: [0.03, 0.01, 0.12, 1.0] },
    glacier: { a: [0.55, 0.9, 1.0, 1.0], b: [0.02, 0.08, 0.22, 1.0] },
    forest: { a: [0.25, 0.95, 0.45, 1.0], b: [0.01, 0.12, 0.05, 1.0] },
    candy: { a: [1.0, 0.55, 0.85, 1.0], b: [0.18, 0.05, 0.3, 1.0] },
    gold: { a: [1.0, 0.82, 0.25, 1.0], b: [0.16, 0.1, 0.02, 1.0] },
    teal: { a: [0.1, 0.95, 0.8, 1.0], b: [0.0, 0.1, 0.14, 1.0] },
    crimson: { a: [1.0, 0.18, 0.3, 1.0], b: [0.14, 0.01, 0.06, 1.0] },
  };
  Object.keys(palettes).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = k.charAt(0).toUpperCase() + k.slice(1);
    paletteSelect.appendChild(opt);
  });

  const anims = {
    flow: 'Flowing liquid',
    ripple: 'Rippling rings',
    pulse: 'Pulsing waves',
    sparkle: 'Sparkling drift',
    aurora: 'Aurora sweep',
    grid: 'Energy grid',
    vortex: 'Vortex swirl',
    kaleido: 'Kaleidoscope',
    tide: 'Ocean tide',
    neon: 'Neon scanlines',
  };
  Object.keys(anims).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = anims[k];
    animSelect.appendChild(opt);
  });

  const modes = {
    fluid: 'Fluid / liquid',
    plasma: 'Plasma / nebula',
    waves: 'Waves / terrain',
    crystal: 'Crystal facets',
    smoke: 'Smoke / fog',
  };
  Object.keys(modes).forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = modes[k];
    modeSelect.appendChild(opt);
  });

  const FRAG = `
    precision mediump float;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uMix;
    uniform float uIntensity;
    uniform vec4 uColorA;
    uniform vec4 uColorB;
    uniform int uMode;
    uniform int uAnim;
    uniform sampler2D uTexture;
    uniform int uHasTexture;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
    float noise(vec2 p){
      vec2 i = floor(p); vec2 f = fract(p);
      f = f*f*(3.0-2.0*f);
      float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
      return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0.0; float amp = 0.5;
      for(int i=0;i<5;i++){ v += amp*noise(p); p *= 2.0; amp *= 0.5; }
      return v;
    }
    void main(){
      float t = uTime * uSpeed;
      vec2 uv = vUv;
      vec3 col;
      if(uMode == 0){
        vec2 q = vec2(fbm(uv*3.0 + t*0.2), fbm(uv*3.0 - t*0.15));
        col = mix(uColorA.rgb, uColorB.rgb, fbm(uv*3.0 + q + t*0.1));
        if(uAnim == 1){ float d = length(uv - 0.5) + t*0.3; col += 0.2 * sin(d*40.0); }
        else if(uAnim == 2){ col *= 0.7 + 0.3*sin(t*4.0 + uv.x*8.0); }
        else if(uAnim == 6){ vec2 c = uv - 0.5; float r = length(c); float a = atan(c.y, c.x) + t*0.4; col = mix(col, uColorA.rgb, 0.35 * (0.5 + 0.5*sin(a*3.0 - r*10.0 + t))); }
        else if(uAnim == 7){ vec2 p = abs(fract(uv*3.0 + t*0.05) - 0.5); col = mix(col, uColorA.rgb, 0.4 * smoothstep(0.45, 0.5, max(p.x, p.y))); }
      } else if(uMode == 1){
        vec2 p = uv*4.0;
        p.x += t*0.3; p.y += t*0.12;
        float v = sin(p.x + t) + sin(p.y + t) + sin((p.x+p.y)*0.6 + t*1.3) + sin(length(p)*2.0 - t);
        col = mix(uColorA.rgb, uColorB.rgb, v*0.25 + 0.5);
        if(uAnim == 3){ col += 0.15 * vec3(1.0,0.9,0.7) * (0.5+0.5*sin(t*6.0 + uv.x*20.0)); }
        if(uAnim == 4){ float band = sin(uv.y*6.0 + t*1.5) * 0.5 + 0.5; col = mix(col, uColorA.rgb, band*0.5); }
        if(uAnim == 8){ col *= 0.75 + 0.25*sin(uv.y*30.0 + t*3.0); }
        if(uAnim == 9){ col += 0.12 * uColorA.rgb * (0.5 + 0.5*sin(uv.y*60.0 + t*8.0)); }
      } else {
        float h = fbm(uv*3.0 + vec2(t*0.2, 0.0));
        col = mix(uColorA.rgb, uColorB.rgb, h);
        if(uAnim == 5){
          vec2 g = abs(fract(uv*12.0 + t*0.1) - 0.5);
          float line = smoothstep(0.48, 0.5, max(g.x, g.y));
          col += line * 0.35;
        }
        if(uMode == 3){ float f = abs(fract(h*4.0 + t*0.1) - 0.5); col += f * 0.5 * uColorA.rgb; }
        if(uMode == 4){ col = mix(col, vec3(0.6,0.62,0.66), 0.45 * fbm(uv*2.0 + t*0.08)); }
      }
      if(uHasTexture == 1){
        vec4 tex = texture2D(uTexture, uv);
        col = mix(col, tex.rgb, uMix);
      }
      col *= uIntensity;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  const VERT = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main(){ vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  const prog = gl.createProgram();
  const vertexShader = compile(gl.VERTEX_SHADER, VERT);
  const fragmentShader = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vertexShader || !fragmentShader) {
    labMsg.textContent = t('app.shaderCompileFailed');
    return;
  }
  gl.attachShader(prog, vertexShader);
  gl.attachShader(prog, fragmentShader);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.error('Shader link error:', gl.getProgramInfoLog(prog));
    labMsg.textContent = t('app.shaderStartFailed');
    return;
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  window.addEventListener('resize', resize);
  resize();

  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uSpeed = gl.getUniformLocation(prog, 'uSpeed');
  const uMix = gl.getUniformLocation(prog, 'uMix');
  const uIntensity = gl.getUniformLocation(prog, 'uIntensity');
  const uColorA = gl.getUniformLocation(prog, 'uColorA');
  const uColorB = gl.getUniformLocation(prog, 'uColorB');
  const uMode = gl.getUniformLocation(prog, 'uMode');
  const uAnim = gl.getUniformLocation(prog, 'uAnim');
  const uTexture = gl.getUniformLocation(prog, 'uTexture');
  const uHasTexture = gl.getUniformLocation(prog, 'uHasTexture');

  let texLoaded = false;
  let start = performance.now();
  function render(now) {
    const t = (now - start) / 1000;
    gl.uniform1f(uTime, t);
    gl.uniform1f(uSpeed, parseFloat(speedRange.value) || 1);
    gl.uniform1f(uMix, parseFloat(mixRange.value) || 0);
    gl.uniform1f(uIntensity, parseFloat(intensityRange.value) || 1);
    const pa = palettes[paletteSelect.value] || palettes.lime;
    gl.uniform4fv(uColorA, pa.a);
    gl.uniform4fv(uColorB, pa.b);
    gl.uniform1i(uMode, Object.keys(modes).indexOf(modeSelect.value));
    gl.uniform1i(uAnim, Object.keys(anims).indexOf(animSelect.value));
    gl.uniform1i(uHasTexture, texLoaded && liveTexToggle.checked ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  let textures = [];
  let activeTextureUrl = '';
  let activeGlTexture = null;
  let textureLoadSequence = 0;
  function renderAssetList() {
    assetList.innerHTML = '';
    if (textures.length === 0) {
      const p = document.createElement('p');
      p.className = 'text-xs text-gray-600';
      p.textContent = t('app.noAssets');
      assetList.appendChild(p);
      return;
    }
    textures.forEach((tex) => {
      const row = document.createElement('div');
      row.className = 'flex items-center gap-3 bg-[#0a0b0e] border border-[#1f2430] rounded-lg px-3 py-2';
      const preview = document.createElement(tex.type === 'image' ? 'img' : 'div');
      preview.className = 'w-10 h-10 object-cover rounded-md flex items-center justify-center bg-[#1f2430] text-[9px] text-gray-400';
      if (tex.type === 'image') {
        preview.src = tex.url;
        preview.alt = tex.name;
      } else {
        preview.textContent = tex.type === 'zip' ? t('app.zipShort') : t('app.fileShort');
        preview.setAttribute('aria-hidden', 'true');
      }
      const label = document.createElement('div');
      label.className = 'flex-1 min-w-0';
      const name = document.createElement('p');
      name.className = 'text-xs text-gray-200 truncate';
      name.textContent = tex.name;
      const meta = document.createElement('p');
      meta.className = 'text-[10px] text-gray-500';
      meta.textContent = tex.type === 'zip' ? t('app.zipArchive') : tex.type === 'image' ? `${tex.width}×${tex.height}` : t('app.uploadedAsset');
      label.appendChild(name);
      label.appendChild(meta);
      row.appendChild(preview);
      row.appendChild(label);
      if (tex.type === 'image') {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.textContent = t('app.useTexture');
        useBtn.className = 'text-[10px] font-medium text-[#d2f823] hover:underline';
        useBtn.addEventListener('click', () => {
          activeTextureUrl = tex.url;
          loadTexture(tex.url);
          liveTexToggle.checked = true;
          labMsg.textContent = t('app.liveTexture', { name: tex.name });
        });
        row.appendChild(useBtn);
      }
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.textContent = t('app.removeAsset');
      removeBtn.className = 'min-h-9 px-2 text-[10px] text-gray-400 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-[#d2f823] rounded';
      removeBtn.setAttribute('aria-label', t('app.removeAssetNamed', { name: tex.name }));
      removeBtn.addEventListener('click', () => {
        textures = textures.filter((item) => item !== tex);
        if (activeTextureUrl === tex.url) {
          textureLoadSequence += 1;
          activeTextureUrl = '';
          texLoaded = false;
          liveTexToggle.checked = false;
          if (activeGlTexture) { gl.deleteTexture(activeGlTexture); activeGlTexture = null; }
          gl.uniform1i(uHasTexture, 0);
        }
        renderAssetList();
        labMsg.textContent = t('app.assetRemoved', { name: tex.name });
      });
      row.appendChild(removeBtn);
      assetList.appendChild(row);
    });
  }

  function loadTexture(url) {
    const sequence = ++textureLoadSequence;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (sequence !== textureLoadSequence) return;
      if (activeGlTexture) gl.deleteTexture(activeGlTexture);
      if (!texLoaded) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        texLoaded = true;
      }
      gl.activeTexture(gl.TEXTURE0);
      activeGlTexture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, activeGlTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.uniform1i(uTexture, 0);
    };
    img.onerror = () => { labMsg.textContent = t('app.textureLoadFailed'); };
    img.src = url;
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (files.some((file) => file.size > 50 * 1024 * 1024)) {
      labMsg.textContent = t('app.fileTooLarge');
      return;
    }
    labMsg.textContent = t('app.uploadingFiles', { count: files.length });
    const images = files.filter((f) => f.type.startsWith('image/'));
    const others = files.filter((f) => !f.type.startsWith('image/'));
    try {
      const results = [];
      if (images.length) {
        const uploaded = await window.miniappsAI.uploadFiles(images, { persistence: 'temporary' });
        uploaded.forEach((u, i) => {
          results.push({ url: u.publicUrl, name: images[i].name, width: 0, height: 0, type: 'image' });
        });
      }
      if (others.length) {
        const uploaded = await window.miniappsAI.uploadFiles(others, { persistence: 'temporary' });
        uploaded.forEach((u, i) => {
          results.push({ url: u.publicUrl, name: others[i].name, width: 0, height: 0, type: 'asset' });
        });
      }
      await Promise.all(results.filter((r) => r.type === 'image').map((r) => new Promise((resolve) => {
        const im = new Image();
        im.onload = () => { r.width = im.naturalWidth; r.height = im.naturalHeight; resolve(); };
        im.onerror = () => resolve();
        im.src = r.url;
      })));
      textures = textures.concat(results);
      renderAssetList();
      labMsg.textContent = t('app.assetsReady', { count: textures.length });
    } catch (err) {
      console.error('[asset upload]', err);
      labMsg.textContent = t('app.uploadFailed');
    }
  }

  ['dragover', 'dragenter'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.add('border-[#d2f823]');
  }));
  ['dragleave', 'drop'].forEach((ev) => dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.remove('border-[#d2f823]');
  }));
  dropZone.addEventListener('drop', (e) => handleFiles(e.dataTransfer.files));
  dropZone.addEventListener('click', () => fileInput.click());
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });
  fileInput.addEventListener('change', () => { handleFiles(fileInput.files); fileInput.value = ''; });
  folderInput.addEventListener('change', () => { handleFiles(folderInput.files); folderInput.value = ''; });

  zipInput.addEventListener('change', async () => {
    const file = zipInput.files && zipInput.files[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      labMsg.textContent = t('app.fileTooLarge');
      zipInput.value = '';
      return;
    }
    labMsg.textContent = t('app.uploadingZip');
    try {
      const uploaded = await window.miniappsAI.uploadFile(file, { persistence: 'temporary' });
      textures.push({ url: uploaded.publicUrl, name: file.name, width: 0, height: 0, type: 'zip' });
      renderAssetList();
      labMsg.textContent = t('app.zipStored');
    } catch (err) {
      console.error('[zip upload]', err);
      labMsg.textContent = t('app.zipFailed');
    }
    zipInput.value = '';
  });

  renderAssetList();
})();
