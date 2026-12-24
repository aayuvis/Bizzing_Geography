/* games-ui.mjs — the nine games' one look (games/stage.js, styles/stage.css) in the BUILT app: each is opened from its tile, played by
   key, answered, and left. Desktop by day in the five-tab layout, a phone at dusk in it, and a phone by day in the original layout.
   For every game, on its first page, mid-round and after an answer:
   · it has the window to itself (no bar, no tabs) and wears its own colour, no two alike; one way out, X, that goes round → first page → shelf;
   · a round never scrolls: every answer and the main button are on the screen, none smaller than 44px, none under another;
   · nothing sideways, no text under 13px, every word on a button reads (4.5:1) on its own ground;
   · an answer turns the stage, a medal waits for the round's end, reduced motion means none. */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync, symlinkSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { newHousehold, newKid } from '../src/model.js';
import { GAME_META } from '../src/games/meta.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');
const HERE = resolve(import.meta.dirname, '..'), SITE = resolve(HERE, '.site-games');
rmSync(SITE, { recursive: true, force: true }); mkdirSync(SITE, { recursive: true }); symlinkSync(resolve(HERE, 'build'), resolve(SITE, 'Bizzing_Geography'));
const port = +(process.env.PORT || 5341), BASE = `http://127.0.0.1:${port}/Bizzing_Geography/`;
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✗ ' + m); } else if (process.env.V) console.log('  ✓ ' + m); };
const exe = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch({ executablePath: existsSync(exe) ? exe : undefined });
const IDS = Object.keys(GAME_META);
const START = { geobee: 'start', geoguess: 'start', tradewinds: 'new' };
/* one answer, by the engine's own truth, and whether it should be right */
const ANSWER = {
  chain: `for(const c of U().list[0].path.slice(1))F('chain|step|'+c)`,
  compass: `const c=B.byCc[U().list[0]].capAt[0];F('compass|tap|'+JSON.stringify({lat:c[0],lng:c[1]}))`,
  bigger: `F('bigger|pick|'+U().pairs[0][0])`, shape: `F('shape|pick|'+U().list[0].cc)`,
  sunclock: `const q=U().list[0];q.B?F('sunclock|pick|'+q.ans):F('sunclock|tap|'+JSON.stringify({lat:0,lng:q.target}))`,
  flagsprint: `const P=U().run[U().i];F('flagsprint|pick|'+P.opts.find(o=>o!==P.cc))`,
  geobee: `const q=U().q;F('geobee|'+(q.kind==='mc'?'pick':'typed')+'|'+q.ans)`,
  geoguess: `F('geoguess|tap|{"lat":20,"lng":77}');F('geoguess|guess')`, tradewinds: `F('tradewinds|beatok')`,
};
/* what a child would complain about, measured from the page */
const look = (live) => {
  const W = innerWidth, H = innerHeight, bad = [], lum = (c) => { const f = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (s) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const gx = document.querySelector('.gx'); if (!gx) return { bad: ['no stage'] };
  if (document.documentElement.scrollWidth > W + 1) bad.push(`scrolls sideways (${document.documentElement.scrollWidth})`);
  if (document.querySelector('.gs-rail,.gs-bar,[data-bz=tabs],[data-bz=tabbar]')) bad.push('the app’s bars are still drawn');
  if (gx.querySelectorAll('.gx-x').length !== 1) bad.push('not one way out');
  const seen = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden'; };
  const w = document.createTreeWalker(gx, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const p = n.parentElement; if (!n.data.trim() || p.closest('svg,.sr,.vh,[aria-hidden=true]') || !seen(p)) continue; if (parseFloat(getComputedStyle(p).fontSize) < 13) { bad.push(`text under 13px: “${n.data.trim().slice(0, 24)}” (${getComputedStyle(p).fontSize}, ${p.className || p.tagName})`); break; } }
  const tw = gx.matches('.gx-tw'), fixed = live && !(tw && W < 760) && !(gx.matches('.gx-wo') && W < 760 && gx.querySelector('.res'));
  for (const b of gx.querySelectorAll('button')) { if (!seen(b)) continue; const r = b.getBoundingClientRect(), t = (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 22);
    if (!tw && (r.height < 43.5 || r.width < 43.5)) bad.push(`“${t}” is ${Math.round(r.width)}×${Math.round(r.height)}`);
    if (fixed && !b.closest('.gx-names,.tw-side') && (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1)) bad.push(`“${t}” is off the screen`);
    else if (fixed && !b.disabled && !b.closest('.gx-names,.tw')) { const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (at && !b.contains(at) && at !== b) bad.push(`“${t}” is under ${at.className || at.tagName}`); }
    if (!b.disabled && b.matches('.gx-btn,.gx-ans,.gx-lv,.gx-tool')) { const s = getComputedStyle(b), bg = rgba(s.backgroundColor), fg = rgba(s.color); if (bg[3] > 0.98) { const a = lum(bg), c = lum(fg), k = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05); if (k < 4.5) bad.push(`“${t}” reads at ${k.toFixed(1)}:1`); } } }
  if (live && !tw && !gx.matches('.gx-wo')) { const b = gx.querySelector('.gx-board').getBoundingClientRect(); if (b.height < H * 0.26) bad.push(`the board is only ${Math.round(b.height)}px of ${H}`); }
  return { bad, g: getComputedStyle(gx).getPropertyValue('--gc') || getComputedStyle(gx).backgroundColor };
};
async function run(vp, tag, { dark = false, original = false, still = false } = {}) {
  const errors = [], page = await browser.newPage({ viewport: vp, hasTouch: vp.width < 760, colorScheme: dark ? 'dark' : 'light', reducedMotion: still ? 'reduce' : 'no-preference' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:')) errors.push('third-party request: ' + u); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const h = newHousehold(), k = newKid('Ahana', '8-10', 'dolphin'); h.kids.push(k); h.active = k.id;
  await page.addInitScript(([h, o]) => { if (!localStorage.getItem('bzg_household')) localStorage.setItem('bzg_household', JSON.stringify(h)); if (o) localStorage.setItem('bzg_device', JSON.stringify({ layout: 'original' })); }, [h, original]);
  await page.goto(BASE + '#/home'); await page.waitForFunction(() => window.__bzg && document.querySelector('main'));
  const shelf = original ? 'play' : 'explore', colours = new Set();
  const js = (id, code) => page.evaluate(`(()=>{const B=window.__bzg,F=a=>B.fire('lib',a),U=()=>B.R.ui.lib['${id}'].g;${code}})()`);
  const check = async (id, when, live) => { await page.waitForTimeout(still ? 120 : 650); const r = await page.evaluate(look, live); ok(!r.bad.length, `${tag}: ${id}, ${when}: ${r.bad.slice(0, 4).join(' · ') || 'reads and fits'}`); return r; };
  for (const id of IDS) {
    await page.evaluate((s) => { window.__bzg.R.ui.medalPop = []; window.__bzg.go(s); }, shelf); await page.waitForSelector(`.gt[data-arg="${id}"]`);
    await page.locator(`.gt[data-arg="${id}"]`).click(); await page.waitForSelector(`.gx-title[data-g="${id}"]`);
    colours.add((await check(id, 'the first page', false)).g);
    await page.locator(`[data-arg^="${id}|${START[id] || 'start'}"]`).first().click(); await page.waitForSelector('.gx:not(.gx-title)');
    if (id !== 'tradewinds') await check(id, 'a round', true);
    /* a medal earned now waits (Trade Winds is one long voyage with no end to wait for) */
    if (id !== 'tradewinds') await page.evaluate(() => { window.__bzg.R.ui.medalPop = ['x-none']; });
    await js(id, ANSWER[id]); await check(id, 'after an answer', true);
    ok(await page.locator('.mp-veil').count() === 0, `${tag}: ${id}: no medal pops up over a round`);
    if (id === 'bigger') { await page.keyboard.press('Enter'); ok(await page.evaluate(() => window.__bzg.R.ui.lib.bigger.g.i === 1 && window.__bzg.R.ui.medalPop.length === 1), `${tag}: a waiting medal does not swallow Enter`); await js(id, `F('bigger|pick|'+U().pairs[1][0])`); await page.waitForTimeout(100); }
    await page.evaluate(() => { window.__bzg.R.ui.medalPop = []; });
    if (id !== 'tradewinds' && id !== 'geoguess' && id !== 'flagsprint') { ok(await page.locator('.gx-sheet').count() === 1, `${tag}: ${id}: the answer is explained on the sheet`); if (id !== 'bigger') ok(await page.locator('.gx.is-right').count() === 1, `${tag}: ${id}: a right answer turns the stage`); }
    if (still) ok(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.target && a.effect.target.closest('.gx')).length) === 0, `${tag}: ${id}: nothing moves with reduced motion`);
    await page.locator('.gx-x').click(); await page.waitForSelector('.gx-title'); await page.locator('.gx-x').click(); await page.waitForSelector(`.gt[data-arg="${id}"]`);
    ok(await page.evaluate(() => window.__bzg.R.ui.nav) === shelf, `${tag}: ${id}: X leaves the round, X again goes back to the games`);
  }
  ok(colours.size === IDS.length, `${tag}: nine games, nine colours (${colours.size})`);
  /* a whole game by the keyboard alone, from its first page to its last */
  if (!original) {
    await page.evaluate(() => window.__bzg.go('game', 'shape')); await page.waitForSelector('.gx-title'); await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Enter'); await page.waitForSelector('.gx-out');
    for (let i = 0; i < 20 && !(await page.locator('.gx-end').count()); i++) { const n = await page.evaluate(() => { const g = window.__bzg.R.ui.lib.shape.g, P = g.list[g.i]; return P.opts.indexOf(P.cc) + 1; }); await page.keyboard.press(String(n)); await page.waitForSelector('.gx-sheet'); await page.keyboard.press('Enter'); await page.waitForTimeout(80); }
    ok(await page.locator('.gx-end .gx-stars i.on').count() === 3, `${tag}: Shape Detective, played by keys alone, ends on three stars`);
    await check('shape', 'the last page', false);
    const d = await page.evaluate(() => { const d = window.__bzg.R.h.kids[0].lib.shape; return { s: d.stars, n: Object.keys(d.got).length, all: Object.keys(d.got).every((c) => window.__bzg.byCc[c]) }; });
    ok(d.s.some((x) => x === 3) && d.n >= 6 && d.all && await page.locator('.gx-end .ct.kn, .gx-end .ct.new').count() > 0, `${tag}: its stars and its ${d.n} countries are kept, and lit on the map`);
  }
  for (const e of new Set(errors)) ok(false, `${tag}: ${e}`);
  await page.close();
}
try {
  await Promise.all([run({ width: 1280, height: 720 }, 'desktop'), run({ width: 390, height: 844 }, 'phone at dusk', { dark: true, still: true }), run({ width: 375, height: 667 }, 'small phone, original layout', { original: true })]);
} catch (e) { fails++; console.error('  ✗ ' + e.message); }
finally { await browser.close(); srv.kill(); rmSync(SITE, { recursive: true, force: true }); }
console.log(`${fails ? '✗' : '✓'} games: nine games on one stage, three screens${fails ? `, ${fails} failures` : ''}`);
process.exit(fails ? 1 : 0);
