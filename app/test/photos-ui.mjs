/* photos-ui.mjs — Where on Earth? in Chromium, desktop and phone: a round mixes photos stored in the app with
   paintings, each card says which it is, the photographer is named with the answer and not before, and
   NOTHING is asked of anyone else (Google's terms forbid Street View in an app for children). */
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, existsSync, symlinkSync, rmSync} from 'node:fs';
import { resolve } from 'node:path';
import { PHOTOS } from '../src/data/photos.js';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PW || '/opt/node22/lib/node_modules/playwright');

const HERE = resolve(import.meta.dirname, '..');
const OUT = resolve(HERE, '.build-key'), SITE = resolve(HERE, '.site-key'), SHOTS = resolve(HERE, '.shots');
execSync(`npx vite build --outDir ${OUT} --emptyOutDir`, { cwd: HERE, stdio: 'ignore' });
rmSync(SITE, { recursive: true, force: true }); mkdirSync(SITE, { recursive: true }); mkdirSync(SHOTS, { recursive: true });
symlinkSync(OUT, resolve(SITE, 'Bizzing_Geography'));
const port = +(process.env.PORT || 8000 + Math.floor(Math.random() * 900));
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));

let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.error('  ✗ ' + m); } else if (process.env.V) console.log('  ✓ ' + m); };
const exe = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const browser = await chromium.launch({ executablePath: existsSync(exe) ? exe : undefined });
/* this check drives the ORIGINAL layout (the family's bar and six tabs); test/simple-ui.mjs drives the five-tab one */
{ const np = browser.newPage.bind(browser); browser.newPage = async (o) => { const pg = await np(o); await pg.addInitScript(() => { try { const d = JSON.parse(localStorage.getItem('bzg_device') || '{}'); if (!d.layout) { d.layout = 'original'; localStorage.setItem('bzg_device', JSON.stringify(d)); } } catch (_) {} }); return pg; }; }
const errors = [], shot = {};
try {
  for (const [w, h, tag] of [[1280, 860, 'desktop'], [390, 844, 'phone']]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, hasTouch: w < 500 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => { const u = r.url(); if (!u.startsWith(`http://127.0.0.1:${port}/`) && !u.startsWith('data:') && !u.startsWith('blob:')) errors.push(`${tag}: third-party request: ${u}`); });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`${tag}: ${r.status()} ${r.url()}`); });
    await page.goto(`http://127.0.0.1:${port}/Bizzing_Geography/`);
    await page.click('[data-act=obStart]'); await page.fill('#kname', 'Ahana'); await page.click('[data-act=obNext]'); await page.click('[data-act=draftBand][data-arg="11-14"]'); await page.click('[data-act=obReady]'); await page.click('[data-act=createKid]');
    await page.waitForSelector('.runner'); await page.click('[data-act=quitRun]'); await page.evaluate(() => window.__bzg.go('home')); await page.waitForSelector('[data-bz=home]');
    ok(await page.evaluate(() => !('streetview' in window.__bzg.R.h.parent)), `${tag}: no Street View setting is left`);
    await page.evaluate(() => window.__bzg.go('lib', 'geoguess')); await page.waitForSelector('.gx-title'); await page.click('[data-arg="geoguess|start"]'); await page.waitForSelector('.wo');
    const kinds = await page.evaluate(() => window.__bzg.R.ui.lib.geoguess.g.cards.map((c) => c.k));
    ok(kinds.length === 5 && kinds.filter((k) => k === 'photo').length === (PHOTOS.length ? 3 : 0), `${tag}: a round is five cards, ${PHOTOS.length ? 'three of them photos' : 'all paintings'} (${kinds})`);
    for (let i = 0; i < 5; i++) {
      await page.waitForSelector('.wo-view img:not(.wo-bg)'); await page.waitForFunction(() => { const im = document.querySelector('.wo-view img:not(.wo-bg)'); return im.complete && im.naturalWidth > 600; });
      const hud = await page.locator('.wo-hud').innerText(), photo = kinds[i] === 'photo';
      ok(photo ? /a real photo/.test(hud) : /a painting, not a photo/.test(hud), `${tag}: card ${i + 1} says what it is`);
      ok(await page.locator('.wo-credit').count() === 0, `${tag}: no credit before the answer — it could name the place`);
      if (photo && !shot[tag]) { await page.screenshot({ path: `${SHOTS}/photo-${tag}.png` }); }
      await page.evaluate(() => { const B = window.__bzg; B.fire('lib', 'geoguess|tap|{"lat":20,"lng":77}'); B.fire('lib', 'geoguess|guess'); }); await page.waitForSelector('.t-geo-res');
      ok(await page.locator('.wo-credit').count() === (photo ? 1 : 0), `${tag}: ${photo ? 'the photographer is named with the answer' : 'a painting claims no photographer'}`);
      if (photo && !shot[tag]) { await page.screenshot({ path: `${SHOTS}/photo-${tag}-answer.png` }); shot[tag] = 1; }
      await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    }
    await page.waitForSelector('.gx-end');
    await page.evaluate(() => window.__bzg.go('privacy')); await page.waitForTimeout(150);
    ok(!/google|exception/i.test(await page.locator('main').innerText()), `${tag}: the privacy page has no exception left`);
    await page.close();
  }
} finally { await browser.close(); srv.kill(); rmSync(SITE, { recursive: true, force: true }); }
for (const e of errors) { fails++; console.error('  ✗ ' + e); }
console.log(`${fails ? '✗' : '✓'} photos: a mixed round, stored in the app, credited with the answer, no third-party request${fails ? `, ${fails} failures` : ''}`);
process.exit(fails ? 1 : 0);
