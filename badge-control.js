var WegicBadgeControl=(()=>{var T="__WEGIC_CLEANUP_REGISTRY__";function d(t){try{t()}catch(n){console.error("[CleanupRegistry] cleanup failed:",n)}}function A(){let t=new Map;return{register(e,r){let i=t.get(e);i&&d(i),t.set(e,r)},unregister(e){t.delete(e)},runKey:e=>{let r=t.get(e);r&&(t.delete(e),d(r))},runAll(){let e=Array.from(t.values());t.clear(),e.forEach(d)}}}function g(t=window){let n=t[T];if(n)return n;let e=A();return t[T]=e,e}var s="wegic-branding-badge",_="wegic-badge",E="wegic-badge-styles",u="https://cdn.wegic.ai/static/logo.svg",R="Made in Wegic",p="https://wegic.ai",m=[".e2b.app","sandbox.ucloudai.com","pre.wegic."],S=`
.wegic-badge {
  position: fixed;
  bottom: 20px;
  right: 20px;
  border-radius: 12px;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 1);
  box-shadow:
    0px 0px 0px 1px rgba(0, 0, 0, 0.05),
    0px 4px 6px rgba(0, 0, 0, 0.06);
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0px;
  color: rgba(36, 36, 36, 1);
  transition: all 0.3s;
  font-family:
    ui-sans-serif,
    system-ui,
    -apple-system,
    blinkmacsystemfont,
    'Segoe UI',
    roboto,
    'Helvetica Neue',
    arial,
    'Noto Sans',
    sans-serif,
    'Apple Color Emoji',
    'Segoe UI Emoji',
    'Segoe UI Symbol',
    'Noto Color Emoji';
  z-index: 9999;
  cursor: pointer;
}

.wegic-badge:hover {
  background: rgba(245, 245, 245, 1);
}

.wegic-badge:active {
  background: rgba(242, 242, 242, 1);
  box-shadow: 0px 0px 0px 1px rgba(0, 0, 0, 0.05);
}

.wegic-badge:focus {
  outline: 2px solid rgba(59, 130, 246, 0.5);
  outline-offset: 2px;
}

.wegic-badge:focus:not(:focus-visible) {
  outline: none;
}

.wegic-badge img {
  min-width: 20px;
  min-height: 20px;
  width: 20px;
  height: 20px;
  pointer-events: none;
}

.wegic-badge span {
  user-select: none;
}
`;function w(t){var e;if(t.getElementById(E))return;let n=t.createElement("style");n.id=E,n.textContent=S,(e=t.head)==null||e.appendChild(n)}function B(t,n){w(t);let e=t.createElement("div");e.id=s,e.className=_,e.setAttribute("role","link"),e.setAttribute("tabindex","0"),e.setAttribute("aria-label","Visit Wegic website");let r=n.badgeUrl||u,i=n.text||R,C=n.linkUrl||p,l=()=>window.open(C,"_blank","noopener,noreferrer");e.addEventListener("click",l),e.addEventListener("keydown",a=>{(a.key==="Enter"||a.key===" ")&&(a.preventDefault(),l())});let o=t.createElement("img");o.src=r,o.alt="Wegic",o.loading="lazy";let c=t.createElement("span");return c.textContent=i,e.appendChild(o),e.appendChild(c),e}function N(t,n){let e=t.getElementById(s);return!e&&t.body&&(e=B(t,n),t.body.appendChild(e)),e&&(e.style.display=n.visible?"flex":"none"),e}function h(t){var n,e;(n=t.getElementById(s))==null||n.remove(),(e=t.getElementById(E))==null||e.remove()}var f="badge-control";function L(t=document){if(typeof window=="undefined"||!t)return;g(window).runKey(f);let n=window.location.hostname,e=m.some(i=>n.includes(i));N(t,{visible:!e});let r=()=>{h(t)};return g(window).register(f,r),r}(async()=>(document.readyState==="loading"&&await new Promise(t=>{document.addEventListener("DOMContentLoaded",()=>t(),{once:!0})}),L()))();})();
//# sourceMappingURL=badge-control.js.map