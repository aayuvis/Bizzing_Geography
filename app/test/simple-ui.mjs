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
import { POSTCARDS } from '../src/data/postcards.js';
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
  await page.click('[data-act=draftBand][data-arg="8-10"]'); await mid('#main > *', 'the ready card');
  await page.click('[data-act=createKid]'); await page.waitForTimeout(400); await page.evaluate(() => { window.__bzg.R.ui.medalPop = []; window.__bzg.go('mypage'); }); await mid('.gs-focus #main > *', 'a full-window screen');
  /* the placement and the road agree: until the level is found it is the next step; then what was missed below it leads both Today and Learn */
  await page.evaluate(() => window.__bzg.go('home')); ok(/Find your level/.test(await page.locator('.gs-next').innerText()), `${w}×${h}: Today says to find the level first`);
  const gap = await page.evaluate(() => { const k = window.__bzg.R.h.kids[0]; k.road.level = 5; k.road.place = { day: '2026-12-28', level: 5, n: 9, right: 6, gaps: ['eight-points'] }; window.__bzg.go('learn'); return document.querySelector('.rd-now [data-act=openStop]').dataset.arg; });
  ok(gap === 'eight-points' && await page.locator('.rd-now').count() === 1, `${w}×${h}: the stop to catch up on leads the Learn road`);
  await page.evaluate(() => window.__bzg.go('home')); ok(/Eight compass points/.test(await page.locator('.gs-next').innerText()), `${w}×${h}: and Today names the same stop`);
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
  const st = () => page.evaluate(() => ({ hash: location.hash, k: window.__bzg.R.h.kids[0], nav: window.__bzg.R.ui.nav }));
  const clear = () => page.evaluate(() => { const R = window.__bzg.R; R.ui.medalPop = []; R.ui.firstPop = null; });
  const tab = async (t) => { await clear(); await page.evaluate((x) => window.__bzg.go(x), t); await page.waitForTimeout(120); };
  /* BEE'S TODAY: no rings anywhere; the filled button walks down the page. Day one: the first stop leads */
  await tab('home');
  const lead = () => page.evaluate(() => { const b = document.querySelector('.gs-now .gs-btn.main'); return b ? b.dataset.act : ''; });
  ok(await page.locator('.cz-rings, .cz-today').count() === 0, `${tag} Today: no rings`);
  ok(await lead() === 'continue' && await page.locator('.gs-pile img').count() === 1, `${tag} Today, day one: the first stop leads, the cards are under it (${await lead()})`);
  await page.locator('.gs-next .gs-btn.main').click(); await page.waitForTimeout(200);
  ok((await st()).hash === '#/stop/eight-points', `${tag}: Start opens the next stop (an 8–10 starts on Level 3) (${(await st()).hash})`);
  await page.evaluate(() => { const k = window.__bzg.R.h.kids[0]; k.stops['eight-points'] = { stars: 2, best: 80, learned: false, runs: 1, lv: { 1: true }, at: Date.now() }; });
  await tab('home'); ok(await lead() === 'openSwipe', `${tag} Today, once a stop is walked: the swipe cards lead (${await lead()})`);
  /* the cards: twelve, by key, touch and drag; nothing cut; a question's picture never lights its country before the answer */
  const hourId = (await page.locator('.gs-pile img').getAttribute('src')).match(/(pc-[a-z-]+)/)[1], hourFor = POSTCARDS.find((p) => p.id === hourId).band;
  await page.locator('.gs-pile .gs-btn.main').click(); await page.waitForSelector('.sw-top', { timeout: 20000 }); await page.waitForTimeout(200);
  ok(await page.locator('.gs-tab:visible').count() === 0 && await page.locator('.gs-x').count() === 1 && await page.locator('.sw-edge i').count() === 12, `${tag} cards: the window is theirs, one X, twelve marks`);
  /* the hour's place opens the pile when it is for this child's age (an 8–10 here); one kept for 11–14 stays out of it */
  ok(/Place of the hour · a painting, not a photo/.test(await page.locator('.sw-tag').first().innerText()) === (hourFor !== '11-14'), `${tag} cards: the first is the place of the hour, and says it is a painting (it is for ${hourFor})`);
  let asked = 0, right = 0; const ok0 = (await st()).k.days, base = Object.values(ok0).reduce((a, d) => a + (d.ok || 0), 0);
  for (let i = 0; i < 12; i++) {
    const at = (await st()).k.swipe.at; ok(at === i, `${tag} cards: card ${i + 1} is on top (${at})`);
    const cut = () => page.evaluate(() => { const b = document.querySelector('.sw-top .sw-in-c'), f = document.querySelector('.sw-top .sw-foot').getBoundingClientRect(); return [b.scrollHeight - b.clientHeight, innerHeight - f.bottom, parseFloat(getComputedStyle(b).fontSize)]; });
    const n = await page.locator('.sw-o').count();
    if (n) {
      ok(await page.locator('.sw-top .ct.hl').count() === 0, `${tag} cards ${i + 1}: the map does not give the answer away`);
      const good = await page.evaluate(() => { const B = window.__bzg, x = B.R.h.kids[0].swipe; return B.swRight(); }), pick = asked % 2 ? (good + 1) % n : good; asked++; if (pick === good) right++;
      if (phone && i % 2) await page.locator('.sw-o').nth(pick).tap(); else await page.keyboard.press(String(pick + 1));
      await page.waitForTimeout(120);
      ok(await page.locator('.sw-o.ok').count() === 1 && await page.locator('.sw-top').evaluate((e, y) => e.classList.contains(y), pick === good ? 'yes' : 'oops'), `${tag} cards ${i + 1}: the answer is marked and holds`);
    }
    const [c, room, size] = await cut(); ok(c <= 1 && room >= 0 && size >= 14, `${tag} cards ${i + 1}: nothing cut (${c}px over, ${room}px left, ${size}px)`);
    if (i === 3) { const b = await page.locator('.sw-top').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + 60); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 - 70, b.y + 60, { steps: 4 }); await page.mouse.move(b.x + b.width / 2 - 190, b.y + 66, { steps: 4 }); await page.mouse.up(); }
    else if (i === 5) { await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(300); ok((await st()).k.swipe.at === 4, `${tag} cards: ← goes back one`); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(300); await page.keyboard.press('ArrowRight'); }
    else if (i === 7) { await page.locator('.gs-x').click(); await tab('home'); ok(/Card 8 of 12/.test(await page.locator('.gs-pile').innerText()) && await lead() === 'openSwipe', `${tag}: left half way, Today says Card 8 of 12`); await page.locator('.gs-pile .gs-btn').click(); await page.waitForSelector('.sw-top'); await page.locator('.sw-next').click(); }
    else await page.locator('.sw-next').click();
    await page.waitForTimeout(300);
  }
  const S1 = (await st()).k, now = Object.values(S1.days).reduce((a, d) => a + (d.ok || 0), 0);
  ok(asked >= 7 && await page.locator('.sw-fin .sw-big').innerText() === String(right) && now - base === right && S1.swipe.r === 1, `${tag} cards: the end says ${right} of ${asked}, and the day's right answers say the same`);
  ok(S1.stops['eight-points'].stars === 2 && Object.keys(S1.stops).length === 1 && S1.xp === 0, `${tag} cards: choosing moves no star and no rank`);
  /* then Today's ten; half a set waits; then the next stop */
  await tab('home'); ok(await lead() === 'ten' && /right answers? this week/.test(await page.locator('.gs-week').innerText()) && await page.locator('.gs-bars span').count() === 7, `${tag} Today: the ten lead now, and the week is seven bars (${await lead()})`);
  await page.locator('.gs-now .gs-btn.main').click(); await page.waitForSelector('.qcard');
  const go1 = async () => { await page.evaluate(() => { const B = window.__bzg, r = B.R.run, q = r.items[r.i]; B.fire('choose', q.kind === 'map' ? q.ok[0] : q.ans); }); await page.waitForTimeout(60); };
  ok(await page.evaluate(() => window.__bzg.R.run.items.length) === 10, `${tag}: Today's ten is ten`);
  await go1(); await tab('home'); ok(/^1\b/.test((await page.locator('.gs-now').innerText()).trim()) && /Carry on/.test(await page.locator('.gs-now').innerText()), `${tag}: one answered, and it waits`);
  await page.locator('.gs-now .gs-btn.main').click(); await page.waitForSelector('.qcard'); ok(await page.evaluate(() => window.__bzg.R.run.i) === 1, `${tag}: it opens at the second question`);
  await page.evaluate(() => { const k = window.__bzg.R.h.kids[0]; k.ten.res = Array(10).fill(1); k.ten.done = true; });
  await tab('home'); ok(await lead() === 'continue', `${tag} Today: ten done, the next stop leads (${await lead()})`);
  /* Learn is a road: this level's stops, the child's face on the next one, one tap */
  await tab('learn');
  const rd = await page.evaluate(() => ({ n: document.querySelectorAll('.rd-row').length, now: document.querySelectorAll('.rd-now img').length, done: document.querySelectorAll('.rd-cell.done').length, off: [...document.querySelectorAll('.rd-row > *')].filter((e) => { const r = e.getBoundingClientRect(), b = document.querySelector('.rdw').getBoundingClientRect(); return r.left < b.left - 1 || r.right > b.right + 1; }).length, lv: document.querySelectorAll('.gs-lv').length }));
  ok(rd.n === 12 && rd.now === 1 && rd.done === 1 && !rd.off && rd.lv === 10, `${tag} Learn: eleven stops and the check, one done, the face on the next, all on the road, ten levels (${JSON.stringify(rd)})`);
  ok(await page.evaluate(() => [...document.querySelectorAll('.rd-m svg path')].every((e) => getComputedStyle(e).strokeDasharray === 'none')), `${tag} Learn: the marks on the road are whole, not dashes`);
  await page.locator('.rd-now .gs-btn').click(); await page.waitForTimeout(150); ok((await st()).hash === '#/stop/grid-refs', `${tag} Learn: Start opens the next stop`);
  await tab('learn'); await page.locator('.rd-row.locked').first().click({ force: true }); await page.waitForTimeout(100); ok((await st()).hash === '#/learn', `${tag} Learn: a locked stop stays shut`);
  /* Review: two pills; the Coach is one of them */
  await tab('review'); await page.locator('.gs-pill[data-arg=coach]').click(); await page.waitForTimeout(100);
  ok(await page.locator('.cz-meter').count() === 3 && await page.locator('.cz-rings').count() === 0, `${tag} Review: the Coach pill, its three measures as bars, no rings`);
  await page.locator('.gs-pill[data-arg=revise]').click();
  /* Me: a world is worn at a tap */
  await tab('me'); await page.locator('.gs-world[data-arg=ocean]').click(); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'ocean' && await page.locator('.gs-world.on').count() === 1, `${tag} Me: a tap wears Ocean Deep`);
  ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${tag} Me: nothing sideways`);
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
console.log('✓ simple-ui: five tabs (rail and bar), one filled button a page that walks down Today (first stop, cards, ten, next stop), twelve swipe cards by key, tap and drag, the road, the Coach pill, the worlds, no rings, nothing sideways or under 13px, light and dusk, the Original-layout switch, ?demo writes nothing');
