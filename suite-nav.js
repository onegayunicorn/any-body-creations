(() => {
  'use strict';
  const t = (key) => window.miniappI18n?.t?.(key) ?? key;
  const path = window.location.pathname;
  const nestedPage = /\/(AI|docs|member|deploy|huggingface)\/index\.html$/i.test(path);
  const prefix = nestedPage ? '../' : '';
  const isHubPage = /\/huggingface\/index\.html$/i.test(path);
  const suiteTarget = `${prefix}index.html#feature-suite`;
  const hubTarget = `${prefix}huggingface/index.html`;

  const makeLink = (href, key, mobile, symbol) => {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = t(key);
    link.setAttribute('aria-label', t(key));
    if (mobile) {
      link.textContent = '';
      link.className = 'flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-gray-400 hover:text-[#d2f823] focus:outline-none focus:text-[#d2f823]';
      link.style.flex = '1 1 0';
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.className = 'block h-4 w-4 border-2 border-current';
      if (symbol === 'hub') mark.classList.add('rounded-full');
      else mark.classList.add('rotate-45');
      link.append(mark);
      const label = document.createElement('span');
      label.className = 'text-[9px] font-mono uppercase tracking-wider';
      label.textContent = t(key);
      link.append(label);
    } else {
      link.className = 'text-xs uppercase tracking-widest text-gray-300 hover:text-[#d2f823] transition-colors focus:outline-none focus:text-[#d2f823]';
    }
    return link;
  };

  document.querySelectorAll('header nav').forEach((nav) => {
    if (!nav.querySelector('a[href*="#feature-suite"]')) nav.append(makeLink(suiteTarget, 'app.suite.nav', false, 'tools'));
    if (!isHubPage && !nav.querySelector('a[href*="huggingface/index.html"]')) nav.append(makeLink(hubTarget, 'app.huggingFace.nav', false, 'hub'));
  });
  document.querySelectorAll('nav.fixed.bottom-0 > div, nav.mobile-bar').forEach((bar) => {
    if (!bar.querySelector('a[href*="#feature-suite"]')) bar.append(makeLink(suiteTarget, 'app.suite.nav', true, 'tools'));
    if (!isHubPage && !bar.querySelector('a[href*="huggingface/index.html"]')) bar.append(makeLink(hubTarget, 'app.huggingFace.nav', true, 'hub'));
  });
})();