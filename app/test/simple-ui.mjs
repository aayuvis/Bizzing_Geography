/* simple-ui.mjs — the five-tab layout (simple.js) in the BUILT app, in Chromium, desktop and phone.
   · five tabs (Today · Learn · Review · Explore · Me): a rail from 900px, a bar below; each tab draws its own page;
   · at most ONE filled (accent) button on a tab's page — the one next step;
   · a screen below a tab (a stop, a tool, the Coach) has no tabs and ONE close button, which goes back to the tab it left;
   · Continue does what Home's Continue does; a tile opens the app's own screen;
   · nothing scrolls sideways, no text under 13px, no third-party request, light and dusk;
   · the grown-ups' "Original layout" switch brings the family's bar back, on this device; ?demo writes nothing. */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, existsSync, symlinkSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { newHousehold, newKid } from '../src/model.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');

const HERE = resolve(import.meta.dirname, '..'), SITE = resolve(HERE, '.site-simple');
rmSync(SITE, { recursive: true, force: true }); mkdirSync(SITE, { recursive: true });
symlinkSync(resolve(HERE, 'build'), resolve(SITE, 'Bizzing_Geography'));
const port = +(process.env.PORT || 5331), BASE = `http://127.0.0.1:${port}/Bizzing_Geography/`;
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✗ ' + m); } else if (process.env.V) console.log('  ✓ ' + m); };
const exe = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch({ executablePath: existsSync(exe) ? exe : undefined });
const TABS = ['home', 'learn', 'review', 'explore', 'me'];
const household = () => { const h = newHousehold(), k = newKid('Ahana', '8-10', 'dolphin'); h.kids.push(k); h.active = k.id; return h; };

/* the opening screens and a full-window screen stand in the middle: as much room on the left as on the right, and some of it
   (the rail's room was once kept on screens that have no rail, and every opening screen leaned right) */
async function centred(w, h) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: true });
  const mid = async (sel, what) => { await page.waitForSelector(sel); await page.waitForTimeout(200); const [l, r] = await page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, document.documentElement.clientWidth - b.right]; }, sel); ok(Math.abs(l - r) <= 2 && l >= 12, `${w}×${h}: ${what} is centred (${Math.round(l)} left, ${Math.round(r)} right)`); };
  await page.goto(BASE); await mid('#main > *', 'the landing');
  await page.click('[data-act=obStart]'); await mid('#main > *', 'the name'); await page.fill('#kname', 'Ahana'); await page.click('[data-act=obNext]'); await mid('#main > *', 'the age');
  await page.click('[data-act=draftBand][data-arg="8-10"]'); await page.click('[data-act=obReady]'); await mid('#main > *', 'the ready card');
  await page.click('[data-act=createKid]'); await page.waitForTimeout(400); await page.evaluate(() => { window.__bzg.R.ui.medalPop = []; window.__bzg.go('coach'); }); await mid('.gs-focus #main > *', 'a full-window screen');
  await page.close();
}

async function run(vp, tag, mode) {
  const phone = vp.width < 900, errors = [];
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1, hasTouch: vp.width < 760, colorScheme: mode === 'dark' ? 'dark' : 'light' });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:')) errors.push('third-party request: ' + u); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript((h) => { if (!localStorage.getItem('bzg_household')) localStorage.setItem('bzg_household', JSON.stringify(h)); }, household());
  await page.goto(BASE + '#/home'); await page.waitForSelector('.gs');
  ok(await page.locator('[data-bz=home], .bz-topbar, [data-bz=tabs]').count() === 0, `${tag}: the family's top bar and six tabs are not drawn`);
  const tabsSel = phone ? '.gs-bar .gs-tab' : '.gs-rail .gs-tab';
  ok(await page.locator(tabsSel).count() === 5 && await page.locator(phone ? '.gs-rail' : '.gs-bar').evaluate((e) => getComputedStyle(e).display === 'none'), `${tag}: five tabs, ${phone ? 'a bar below' : 'a rail'} — and only that`);
  for (const t of TABS) {
    await page.locator(`${tabsSel}[data-arg="${t}"]`).click(); await page.waitForTimeout(150);
    const r = await page.evaluate((t) => ({ hash: location.hash, cur: document.querySelector(`.gs-tab[data-arg="${t}"][aria-current="page"]`) != null, h1: (document.querySelector('.gs-h') || {}).innerText,
      main: document.querySelectorAll('.gs-main .gs-btn.main, .gs-main .btn.primary').length, side: document.documentElement.scrollWidth - innerWidth,
      small: [...document.querySelectorAll('.gs-main *')].filter((e) => e.childElementCount === 0 && e.textContent.trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent.trim().slice(0, 30)) }), t);
    ok(r.hash === '#/' + t && r.cur && r.h1, `${tag} ${t}: its own page, the tab marked (${r.h1})`);
    ok(r.main <= 1, `${tag} ${t}: at most one filled button (${r.main})`);
    ok(r.side <= 1, `${tag} ${t}: nothing sideways (${r.side}px)`);
    ok(!r.small.length, `${tag} ${t}: no text under 13px (${r.small.slice(0, 3).join(' | ')})`);
  }
  /* a screen below a tab: no tabs, one close button, back to the tab it left */
  await page.locator(`${tabsSel}[data-arg="explore"]`).click(); await page.waitForTimeout(150);
  await page.locator('.gs-tile[data-arg="capitals"]').click(); await page.waitForSelector('.gs-focus .tool-page');
  ok(await page.locator('.gs-tab:visible').count() === 0 && await page.locator('.gs-x').count() === 1, `${tag}: a tool fills the window — no tabs, one close button`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${tag}: the tool scrolls nowhere sideways`);
  await page.locator('.gs-x').click(); await page.waitForTimeout(150);
  ok(await page.evaluate(() => location.hash) === '#/explore', `${tag}: the close button goes back to the tab it left`);
  /* Continue is Home's Continue */
  await page.locator(`${tabsSel}[data-arg="home"]`).click(); await page.waitForTimeout(100);
  await page.locator('.gs-hero .gs-btn.main').click(); await page.waitForTimeout(200);
  ok(await page.evaluate(() => location.hash) === '#/stop/eight-points', `${tag}: Continue opens the next stop (an 8–10 starts on Level 3) (${await page.evaluate(() => location.hash)})`);
  await page.locator('.gs-x').click(); await page.waitForTimeout(100);
  /* the switch: Grown-ups → Original layout brings the family's bar back */
  if (!phone && mode !== 'dark') {
    await page.evaluate(() => { window.__bzg.fire('layout'); }); await page.waitForTimeout(200);
    ok(await page.locator('[data-bz=home]').count() === 1 && await page.locator('.gs').count() === 0, `${tag}: "Original layout" brings back the family's Home`);
    ok(await page.evaluate(() => JSON.parse(localStorage.getItem('bzg_device')).layout) === 'original', `${tag}: kept on this device`);
    await page.evaluate(() => { window.__bzg.fire('layout'); }); await page.waitForTimeout(200);
    ok(await page.locator('.gs').count() === 1, `${tag}: and the five tabs come back`);
  }
  ok(!errors.length, `${tag}: no errors, no third-party requests — ${errors.slice(0, 3).join(' | ')}`);
  await page.close();
}

/* ?demo writes nothing, in the new layout too */
async function demo() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await page.goto(BASE + '?demo#/home'); await page.waitForSelector('.gs');
  const before = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  for (const t of TABS) { await page.locator(`.gs-bar .gs-tab[data-arg="${t}"]`).click(); await page.waitForTimeout(100); }
  const after = await page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  ok(before === after, '?demo: walking the five tabs writes nothing');
  await page.close();
}

try {
  await Promise.all([[1180, 820], [820, 1180], [1366, 1024], [390, 844]].map(([w, h]) => centred(w, h)));
  await run({ width: 1280, height: 800 }, 'desktop', 'light');
  await run({ width: 390, height: 844 }, 'phone', 'light');
  await run({ width: 1280, height: 800 }, 'desktop dusk', 'dark');
  await demo();
} finally { await browser.close(); srv.kill(); rmSync(SITE, { recursive: true, force: true }); }
if (fails) { console.error(`✗ simple-ui: ${fails} failure(s)`); process.exit(1); }
console.log('✓ simple-ui: five tabs (rail and bar), one filled button a page, one close button back to its tab, Continue, nothing sideways or under 13px, light and dusk, the Original-layout switch, ?demo writes nothing');
