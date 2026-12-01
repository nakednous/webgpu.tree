#!/usr/bin/env node
/**
 * @file The theme bridge — `node tools/docs/patch-architecture.mjs <in.html> <out.html>`.
 * @module webgpu.tree/tools/docs/patch-architecture
 * @license AGPL-3.0-only
 *
 * The architecture map is an exported diagram viewer, not a generated page: it
 * is authored once, exported by the diagram tool, and copied under
 * `tools/docs/static/architecture/`. Its own boot reads `?theme=`, then the
 * viewer's stored preference, then the operating system — and never this site's
 * picker, which stores `docs-theme` under the same origin. A reader who comes
 * from a cached page, or opens the map directly, would therefore be handed the
 * OS theme while reading the site in the other one.
 *
 * This patch inserts one script at the top of the head, before the viewer's own
 * boot: when the URL carries no `theme`, and the site states one, it reloads the
 * same page once with `?theme=<the site's>`. The viewer's boot then honours the
 * parameter as it always does. Nothing else in the exported file is touched, so
 * a re-export only needs this step run again; a file already carrying the
 * marker is left alone.
 */

import { readFileSync, writeFileSync } from 'node:fs';

const MARKER = 'data-site-theme-bridge';

const BRIDGE = `<script ${MARKER}>
/* The site's theme, once: the viewer reads ?theme=, so hand it the reader's choice. */
(function () {
  try {
    var p = new URLSearchParams(location.search);
    if (p.has('theme')) return;
    var c = null;
    try { c = localStorage.getItem('docs-theme'); } catch (e) {}
    var dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var t = c === 'light' || c === 'dark' ? c : (c === 'system' ? (dark ? 'dark' : 'light') : null);
    if (!t) return;
    p.set('theme', t);
    location.replace(location.pathname + '?' + p.toString() + location.hash);
  } catch (e) {}
})();
</script>`;

const [input, output] = process.argv.slice(2);
if (!input || !output || process.argv.length > 4) {
  console.error('usage: node tools/docs/patch-architecture.mjs <in.html> <out.html>');
  process.exit(2);
}

const html = readFileSync(input, 'utf8');
if (html.includes(MARKER)) {
  writeFileSync(output, html);
  console.log(`[patch] ${output}: the bridge is already there`);
  process.exit(0);
}
const head = html.search(/<head[^>]*>/i);
if (head < 0) {
  console.error(`[patch] ${input}: no <head> to patch`);
  process.exit(1);
}
const at = head + html.match(/<head[^>]*>/i)[0].length;
writeFileSync(output, html.slice(0, at) + '\n' + BRIDGE + html.slice(at));
console.log(`[patch] ${output}: the site-theme bridge is in`);
