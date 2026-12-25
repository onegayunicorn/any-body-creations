(() => {
  'use strict';
  const t = (key, values) => window.miniappI18n?.t?.(key, values) ?? key;
  const endpointInput = document.getElementById('meshy-endpoint');
  const saveButton = document.getElementById('meshy-save');
  const testButton = document.getElementById('meshy-test');
  const generateButton = document.getElementById('meshy-generate');
  const modeSelect = document.getElementById('meshy-mode');
  const styleSelect = document.getElementById('meshy-style');
  const pbrToggle = document.getElementById('meshy-pbr');
  const cancelButton = document.getElementById('meshy-cancel');
  const status = document.getElementById('meshy-status');
  const progress = document.getElementById('meshy-progress');
  const resultLink = document.getElementById('meshy-result');
  const promptInput = document.getElementById('prompt');
  const referenceImage = document.getElementById('refPreview');
  const referenceWrap = document.getElementById('refPreviewWrap');
  if (!endpointInput || !saveButton || !testButton || !generateButton || !modeSelect || !styleSelect || !pbrToggle || !cancelButton || !status || !progress || !resultLink || !promptInput) return;

  const STORAGE_KEY = 'meshyProxyEndpoint';
  let activeController = null;
  let busy = false;
  const setStatus = (key, values) => { status.textContent = t(key, values); };
  setStatus('app.ai.meshyReady');
  const setBusy = (value) => {
    busy = value;
    generateButton.disabled = value;
    testButton.disabled = value;
    saveButton.disabled = value;
    cancelButton.hidden = !value;
  };
  const delay = (signal, milliseconds) => new Promise((resolve, reject) => {
    const timer = setTimeout(done, milliseconds);
    function done() { signal.removeEventListener('abort', aborted); resolve(); }
    function aborted() { clearTimeout(timer); signal.removeEventListener('abort', aborted); reject(new DOMException('Aborted', 'AbortError')); }
    if (signal.aborted) aborted();
    else signal.addEventListener('abort', aborted, { once: true });
  });
  const normalizeEndpoint = () => {
    const raw = endpointInput.value.trim();
    if (!raw) throw new Error(t('app.ai.meshyEndpointMissing'));
    let url;
    try { url = new URL(raw); } catch (_) { throw new Error(t('app.ai.meshyEndpointInvalid')); }
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') throw new Error(t('app.ai.meshyHttpsRequired'));
    return url.toString().replace(/\/$/, '');
  };
  const readSavedEndpoint = async () => {
    try {
      const saved = await window.miniappsAI?.storage?.getItem(STORAGE_KEY);
      if (saved && !endpointInput.value) endpointInput.value = saved;
    } catch (_) {
      setStatus('app.ai.meshyStorageUnavailable');
    }
  };
  const parseResponse = async (response) => {
    let data;
    try { data = await response.json(); } catch (_) { data = {}; }
    if (!response.ok) throw new Error(data.error || data.message || `Request failed (${response.status})`);
    return data;
  };
  const safeModelUrl = (value) => {
    if (typeof value !== 'string' || !value) return '';
    try {
      const url = new URL(value);
      return url.protocol === 'https:' ? url.href : '';
    } catch (_) { return ''; }
  };
  const getModelUrl = (data) => safeModelUrl(data.modelUrl || data.downloadUrl || data.modelUrls?.glb || data.model_urls?.glb || data.model_urls?.obj || '');

  saveButton.addEventListener('click', async () => {
    try {
      const endpoint = normalizeEndpoint();
      endpointInput.value = endpoint;
      await window.miniappsAI?.storage?.setItem(STORAGE_KEY, endpoint);
      setStatus(window.miniappsAI?.storage ? 'app.ai.meshyEndpointSaved' : 'app.ai.meshyEndpointSavedSession');
    } catch (error) {
      setStatus(error.message === t('app.ai.meshyEndpointMissing') || error.message === t('app.ai.meshyEndpointInvalid') || error.message === t('app.ai.meshyHttpsRequired') ? 'app.ai.meshyEndpointInvalid' : 'app.ai.meshyStorageUnavailable');
    }
  });

  testButton.addEventListener('click', async () => {
    try {
      const endpoint = normalizeEndpoint();
      setStatus('app.ai.meshyTesting');
      const response = await fetch(`${endpoint}?health=1`, { method: 'GET', headers: { Accept: 'application/json' } });
      await parseResponse(response);
      setStatus('app.ai.meshyConnected');
    } catch (error) {
      setStatus(error instanceof TypeError ? 'app.ai.meshyNetworkFailed' : (error.message === t('app.ai.meshyEndpointMissing') ? 'app.ai.meshyEndpointMissing' : 'app.ai.meshyConnectionFailed'));
    }
  });

  cancelButton.addEventListener('click', () => activeController?.abort());

  generateButton.addEventListener('click', async () => {
    if (busy) return;
    let endpoint;
    try { endpoint = normalizeEndpoint(); }
    catch (error) { setStatus(error.message === t('app.ai.meshyEndpointMissing') ? 'app.ai.meshyEndpointMissing' : 'app.ai.meshyEndpointInvalid'); endpointInput.focus(); return; }
    const prompt = promptInput.value.trim();
    if (!prompt) { setStatus('app.ai.meshyPromptRequired'); promptInput.focus(); return; }
    if (prompt.length > 1000) { setStatus('app.ai.meshyPromptTooLong'); promptInput.focus(); return; }
    const mode = modeSelect.value === 'image' ? 'image' : 'text';
    const imageUrl = referenceWrap?.classList.contains('hidden') ? '' : safeModelUrl(referenceImage?.src || '');
    if (mode === 'image' && !imageUrl) { setStatus('app.ai.meshyImageRequired'); document.getElementById('refInput')?.focus(); return; }

    activeController = new AbortController();
    setBusy(true);
    resultLink.hidden = true;
    progress.hidden = false;
    progress.value = 0;
    setStatus('app.ai.meshySubmitting');
    try {
      const createResponse = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ action: 'create', mode, prompt, imageUrl: mode === 'image' ? imageUrl : undefined, artStyle: styleSelect.value, enablePbr: pbrToggle.checked }),
        signal: activeController.signal,
      });
      let task = await parseResponse(createResponse);
      let modelUrl = getModelUrl(task);
      const taskId = task.taskId || task.result;
      if (!modelUrl && !taskId) throw new Error('Task response was missing a task ID or model URL.');
      if (!modelUrl) {
        const taskMode = task.mode || mode;
        for (let attempt = 0; attempt < 180; attempt += 1) {
          await delay(activeController.signal, 4000);
          const query = new URLSearchParams({ taskId: String(taskId), mode: taskMode });
          const response = await fetch(`${endpoint}?${query.toString()}`, { headers: { Accept: 'application/json' }, signal: activeController.signal });
          task = await parseResponse(response);
          const taskStatus = String(task.status || '').toUpperCase();
          progress.value = Math.max(0, Math.min(100, Number(task.progress) || (taskStatus === 'SUCCEEDED' ? 100 : 0)));
          setStatus('app.ai.meshyProgress', { percent: Math.round(progress.value) });
          if (taskStatus === 'FAILED' || taskStatus === 'CANCELED' || taskStatus === 'CANCELLED') throw new Error(task.error || task.task_error?.message || 'Generation did not complete.');
          modelUrl = getModelUrl(task);
          if (taskStatus === 'SUCCEEDED' && !modelUrl) throw new Error('The task completed without a downloadable GLB URL.');
          if (modelUrl) break;
        }
      }
      if (!modelUrl) throw new Error('Timed out waiting for the model. Check the task in your Meshy account.');
      resultLink.href = modelUrl;
      resultLink.download = 'meshy-generated-model.glb';
      resultLink.hidden = false;
      progress.value = 100;
      setStatus('app.ai.meshyComplete');
    } catch (error) {
      if (error.name === 'AbortError') setStatus('app.ai.meshyStopped');
      else {
        console.error('[Meshy pipeline]', error);
        setStatus(error instanceof TypeError ? 'app.ai.meshyNetworkFailed' : 'app.ai.meshyFailed');
      }
    } finally {
      activeController = null;
      setBusy(false);
    }
  });

  readSavedEndpoint();
})();