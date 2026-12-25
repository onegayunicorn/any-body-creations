/**
 * Customize.js — Any Body Creations user customization.
 * Persists Render Lab controls with the platform storage API.
 */
(function () {
  'use strict';

  var KEY = 'customization';
  var defaults = {
    palette: 'lime',
    anim: 'flow',
    mode: 'fluid',
    speed: 1,
    blend: 0.5,
    intensity: 1,
  };

  function copyDefaults() {
    return Object.assign({}, defaults);
  }

  async function getState() {
    try {
      if (!window.miniappsAI || !window.miniappsAI.storage) return copyDefaults();
      var raw = await window.miniappsAI.storage.getItem(KEY);
      if (!raw) return copyDefaults();
      var parsed = JSON.parse(raw);
      return Object.assign(copyDefaults(), parsed && typeof parsed === 'object' ? parsed : {});
    } catch (e) {
      return copyDefaults();
    }
  }

  async function saveState(patch) {
    var state = await getState();
    Object.assign(state, patch || {});
    try {
      if (window.miniappsAI && window.miniappsAI.storage) {
        await window.miniappsAI.storage.setItem(KEY, JSON.stringify(state));
      }
    } catch (e) {
      // The shader remains usable even when storage is unavailable.
    }
    applyToLab(state);
    return state;
  }

  function applyToLab(state) {
    var current = Object.assign(copyDefaults(), state || {});
    function set(id, value) {
      var el = document.getElementById(id);
      if (el && value !== undefined && value !== null) el.value = String(value);
    }
    set('paletteSelect', current.palette);
    set('animSelect', current.anim);
    set('modeSelect', current.mode);
    set('speedRange', current.speed);
    set('mixRange', current.blend);
    set('intensityRange', current.intensity);
    document.dispatchEvent(new CustomEvent('anybody:customize', { detail: current }));
  }

  function wireLab() {
    var map = {
      paletteSelect: 'palette',
      animSelect: 'anim',
      modeSelect: 'mode',
      speedRange: 'speed',
      mixRange: 'blend',
      intensityRange: 'intensity',
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || el.dataset.customizeBound === 'true') return;
      el.dataset.customizeBound = 'true';
      el.addEventListener('change', function () {
        var patch = {};
        patch[map[id]] = el.type === 'range' ? parseFloat(el.value) : el.value;
        saveState(patch);
      });
    });
  }

  function adjustColorPalette(palette) { return saveState({ palette: palette }); }
  function adjustAnimationSpeed(speed) { return saveState({ speed: speed }); }
  function customizeVisualAspects(patch) { return saveState(patch); }

  window.AnyBodyCustomize = {
    getState: getState,
    saveState: saveState,
    applyToLab: applyToLab,
    wireLab: wireLab,
    adjustColorPalette: adjustColorPalette,
    adjustAnimationSpeed: adjustAnimationSpeed,
    customizeVisualAspects: customizeVisualAspects,
    defaults: Object.assign({}, defaults),
  };

  document.addEventListener('DOMContentLoaded', async function () {
    var state = await getState();
    applyToLab(state);
    wireLab();
  });
})();
