/**
 * @file Site chrome — the theme picker, the collapsible navigation, and the
 * WebGPU availability notice.
 * @license AGPL-3.0-only
 *
 * ES module on every page. Both preferences are per site and both are applied
 * before the first paint by the inline script in the page head: `docs-theme`
 * (light, dark or system) and `docs-rail` (expanded or collapsed). This file
 * owns the controls only.
 *
 * `<html data-theme>` is the resolved theme, and `light-dark()` reads it
 * through `color-scheme`; `<html data-theme-choice>` is the stored choice,
 * which paints the button's icon. `<html data-rail>` is one state read two
 * ways: the whole rail on a wide screen, the navigation alone on a narrow one.
 *
 * The picker appears twice in the markup — the rail's foot and, on a narrow
 * screen, the header — so both copies are driven from the same state.
 *
 * The availability notice is this site's own markup: the package's shell writes
 * no site-specific element, so the notice is inserted at the top of `main` and
 * shown when the browser has no `navigator.gpu` or offers no adapter. The
 * reference reads without it; only the figures need WebGPU.
 */

const NOTICE = `
    <aside class="gpu-warning" role="status" hidden>
      <strong>WebGPU is not available in this browser.</strong> The figures on this site will not
      run here; the reference still reads. <a href="https://caniuse.com/webgpu">Browser support</a>.
    </aside>`;

function start() {
  const root = document.documentElement;
  const THEME_KEY = 'docs-theme';
  const dark = window.matchMedia('(prefers-color-scheme: dark)');
  const narrow = window.matchMedia('(max-width: 900px)');

  /** The rail's state is per layout: a folded navigation is not a folded rail. */
  const railKey = () => (narrow.matches ? 'docs-nav' : 'docs-rail');

  function read(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }

  function store(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* storage may be closed */ }
  }

  // ── Theme ────────────────────────────────────────────────────────────────

  const switches = Array.prototype.slice.call(document.querySelectorAll('.theme-switch'));
  let choice = read(THEME_KEY);
  if (choice !== 'light' && choice !== 'dark') choice = 'system';

  function closeMenus() {
    switches.forEach((sw) => {
      const toggle = sw.querySelector('.theme-toggle');
      const menu = sw.querySelector('.theme-menu');
      if (menu) menu.hidden = true;
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    });
  }


  /**
   * The standalone pages this site links to read the theme from their URL, not
   * from this page: `?theme=` is the one seam the viewer in `architecture/`
   * states. A reader crossing to the map therefore lands on the map in the
   * theme they were reading in.
   */
  function syncThemeLinks() {
    var theme = root.dataset.theme === 'light' ? 'light' : 'dark';
    var links = document.querySelectorAll('a[data-theme-link]');
    for (var i = 0; i < links.length; i += 1) {
      var href = (links[i].getAttribute('href') || '').split('?')[0];
      if (href) links[i].setAttribute('href', href + '?theme=' + theme);
    }
  }

  /**
   * The README's figures are `<picture>` elements: a browser picks their source
   * from the system preference, which is not this site's theme. Here the theme is
   * on the root, so the figure is resolved from it instead — the source elements
   * go and the image takes the variant the page is in. On GitHub the `<picture>`
   * stays as it is, and the system preference decides there.
   */
  function syncFigureThemes() {
    var theme = root.dataset.theme === 'light' ? 'light' : 'dark';
    var images = document.querySelectorAll('img[data-theme-light][data-theme-dark]');
    for (var i = 0; i < images.length; i += 1) {
      var img = images[i];
      var picture = img.parentElement;
      if (picture && picture.tagName === 'PICTURE') {
        var sources = picture.querySelectorAll('source');
        for (var j = 0; j < sources.length; j += 1) picture.removeChild(sources[j]);
      }
      img.setAttribute('src', theme === 'dark' ? img.dataset.themeDark : img.dataset.themeLight);
    }
  }

  function paintTheme() {
    root.dataset.themeChoice = choice;
    root.dataset.theme = choice === 'system' ? (dark.matches ? 'dark' : 'light') : choice;
    syncThemeLinks();
    syncFigureThemes();
    switches.forEach((sw) => {
      const label = sw.querySelector('.theme-label');
      const menu = sw.querySelector('.theme-menu');
      if (label) label.textContent = choice.charAt(0).toUpperCase() + choice.slice(1);
      if (!menu) return;
      const items = menu.querySelectorAll('[data-theme-choice]');
      for (const item of items) {
        item.setAttribute('aria-checked', String(item.dataset.themeChoice === choice));
      }
    });
  }

  function setTheme(value) {
    choice = value === 'light' || value === 'dark' ? value : 'system';
    store(THEME_KEY, choice);
    paintTheme();
  }

  switches.forEach((sw) => {
    const toggle = sw.querySelector('.theme-toggle');
    const menu = sw.querySelector('.theme-menu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', (event) => {
      event.stopPropagation();
      const open = menu.hidden;
      closeMenus();
      if (!open) return;
      menu.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      const first = menu.querySelector('[data-theme-choice]');
      if (first) first.focus();
    });

    menu.addEventListener('click', (event) => {
      const item = event.target.closest('[data-theme-choice]');
      if (!item) return;
      setTheme(item.dataset.themeChoice);
      closeMenus();
      toggle.focus();
    });

    menu.addEventListener('keydown', (event) => {
      const items = Array.prototype.slice.call(menu.querySelectorAll('[data-theme-choice]'));
      const at = items.indexOf(document.activeElement);
      let next = null;
      if (event.key === 'ArrowDown') next = items[(at + 1) % items.length];
      else if (event.key === 'ArrowUp') next = items[(at - 1 + items.length) % items.length];
      else if (event.key === 'Home') next = items[0];
      else if (event.key === 'End') next = items[items.length - 1];
      if (next) { event.preventDefault(); next.focus(); }
    });
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.theme-switch')) closeMenus();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const open = switches.find((sw) => !sw.querySelector('.theme-menu').hidden);
    if (!open) return;
    closeMenus();
    open.querySelector('.theme-toggle').focus();
  });

  paintTheme();
  dark.addEventListener('change', () => { if (choice === 'system') paintTheme(); });

  // ── Rail ─────────────────────────────────────────────────────────────────

  const railButtons = document.querySelectorAll('[data-rail-toggle]');

  /** Wide: the whole rail shows unless collapsed. Narrow: only when asked. */
  function railOpen() {
    return narrow.matches ? root.dataset.rail === 'expanded' : root.dataset.rail !== 'collapsed';
  }

  function syncRail() {
    const open = railOpen();
    for (const button of railButtons) {
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-controls', narrow.matches ? 'site-nav' : 'site-sidebar');
      if (button.classList.contains('rail-toggle')) {
        button.setAttribute('aria-label', open ? 'Hide the navigation' : 'Show the navigation');
      }
    }
  }

  function setRail(open, remember) {
    root.dataset.rail = open ? 'expanded' : 'collapsed';
    if (remember) store(railKey(), root.dataset.rail);
    syncRail();
  }

  function onRail() {
    const open = railOpen();
    setRail(!open, true);
    // The toggle itself can disappear with the rail; focus the one that remains.
    if (!narrow.matches) {
      const next = document.querySelector(open ? '.rail-reopen' : '.rail-toggle');
      if (next) next.focus();
    }
  }

  for (const button of railButtons) button.addEventListener('click', onRail);
  syncRail();
  // Crossing the breakpoint applies the state stored for the layout entered.
  narrow.addEventListener('change', () => {
    const saved = read(railKey());
    if (saved === 'collapsed' || saved === 'expanded') root.dataset.rail = saved;
    else delete root.dataset.rail;
    syncRail();
  });

  // ── WebGPU availability ──────────────────────────────────────────────────

  // The figures need it; the reference does not. A browser with no API, or one
  // that offers no adapter, is told once above the page.
  const main = document.querySelector('main');
  if (main && !main.querySelector('.gpu-warning')) main.insertAdjacentHTML('afterbegin', NOTICE);
  const warning = document.querySelector('.gpu-warning');
  if (warning) {
    if (!('gpu' in navigator)) {
      warning.hidden = false;
    } else {
      navigator.gpu.requestAdapter().then((adapter) => {
        if (!adapter) warning.hidden = false;
      }).catch(() => { warning.hidden = false; });
    }
  }
}

start();
