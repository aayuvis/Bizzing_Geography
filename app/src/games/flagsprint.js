/* Flag Sprint (F2) — as many flags as you can name in 60 seconds, four names each.

   Only the 195 are asked (geo.js QUIZ): a territory's flag is drawn elsewhere in the app,
   never asked as a country's. The flags are the app's own files (flags/<cc>.svg, as the
   Flags tool draws them). Wrong names come from the flag's own continent where it has
   enough countries, so the choice is about the flag and not about geography guessed from
   the options — and two flags that are all but identical (Chad and Romania, Indonesia and
   Monaco, the Netherlands and Luxembourg — the Flags stop warns of the first two) are never
   offered against each other. No flag comes twice in one run.

   Score = number right; the best is kept, and today's round is the same 60 seconds of flags
   for everyone (kit.js todaySeed). The clock is injectable (setClock) so a test can run a
   whole minute in no time. */
import { GAME_META } from './meta.js';
import { QUIZ, byCc } from '../geo.js';
import { FAMOUS } from '../chapters/kit.js';
import { seeded, shuffle } from '../rand.js';
import { esc, todaySeed, keepToday } from './kit.js';
import { LEVELS, LV_BAND, levelOf, keepRound, starsOf, collect, fresh, frame, pill, prompt, answers, title, end, onward, howAct } from './stage.js';

export const TOOL = GAME_META.flagsprint;
export const SECONDS = 60;
/* The family rule is that a wrong answer holds until it is dismissed. In a sprint against a
   clock that would turn one slip into lost seconds the child never chose to spend, so here a
   wrong answer holds for HOLD ms with the right flag named — long enough to read it — and a
   tap (or Enter) moves on sooner. The right name is always shown before the next flag. */
export const HOLD = 1200;
const TWINS = [['TD', 'RO'], ['ID', 'MC'], ['NL', 'LU']];
const twin = (a, b) => TWINS.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

let clock = () => Date.now();
export const setClock = (fn) => { clock = fn || (() => Date.now()); };

export const POOL = QUIZ.filter((c) => c.hasFlag !== false);
const poolFor = (band) => (band === '6-7' ? POOL.filter((c) => FAMOUS.has(c.cc)) : POOL);
/* four names for one flag: the answer and three from its continent where there are enough */
export function optionsFor(cc, r, pool = POOL, n = 4) {
  const c = byCc[cc];
  const near = shuffle(pool.filter((x) => x.cc !== cc && x.cont === c.cont && !twin(x.cc, cc)), r);
  const far = shuffle(pool.filter((x) => x.cc !== cc && x.cont !== c.cont && !twin(x.cc, cc)), r);
  const wrong = [...near, ...far].slice(0, n - 1).map((x) => x.cc);
  return shuffle([cc, ...wrong], seeded('fs|' + cc + '|' + wrong.join()));
}
/* a run: every flag of the pool once, in a seeded order (no one names 195 in a minute) */
export function makeRun(seed, band, n = 4) {
  const r = seeded(seed), pool = poolFor(band);
  return shuffle(pool, r).map((c) => ({ cc: c.cc, opts: optionsFor(c.cc, r, pool.length >= 40 ? pool : POOL, n) }));
}
/* a good minute, level by level: what three stars' full mark means (a child who knows a flag names it in about two
   seconds; six names take longer to read) */
export const GOOD = [18, 22, 20];
function start(ctx, daily, lv) {
  ctx.ui.g = { run: makeRun(daily ? todaySeed('flagsprint') : 'fs' + Date.now() + Math.random(), LV_BAND[lv], lv === 2 ? 6 : 4), i: 0, right: 0, won: null, got: [], wrong: [], t0: clock(), hold: null, over: false, daily, lv };
  arm(ctx);
}
const left = (g) => Math.max(0, SECONDS * 1000 - (clock() - g.t0));

/* The clock: a quarter-second beat that writes the seconds into the HUD (no full re-render),
   ends the hold, and ends the run at 0. Exported so a test can drive it by hand. */
let beat = null;
export function step(ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  if (left(g) <= 0) { finish(ctx); return true; }
  if (g.hold && clock() >= g.hold.until) { g.hold = null; g.i++; return true; }
  return false;
}
function arm(ctx) {
  if (typeof window === 'undefined' || typeof setInterval === 'undefined') return;
  clearInterval(beat);
  const g0 = ctx.ui.g;
  beat = setInterval(() => {
    if (ctx.ui.g !== g0 || g0.over) { clearInterval(beat); return; }
    const el = document.getElementById('fs-clock'); if (el) { el.textContent = Math.ceil(left(g0) / 1000) + 's'; const ring = el.closest('.gx-clock'); if (ring) { ring.style.setProperty('--p', (left(g0) / (SECONDS * 1000)).toFixed(4)); ring.classList.toggle('low', left(g0) <= 10000); } }
    if (step(ctx)) { if (g0.over) clearInterval(beat); ctx.render(); }
  }, 250);
}
function finish(ctx) {
  const g = ctx.ui.g, d = ctx.data; if (!g || g.over) return;
  g.over = true; g.hold = null;
  d.plays = (d.plays || 0) + 1;
  if (g.daily) { keepToday(d, g.right); g.won = { stars: starsOf(g.right / GOOD[1]) }; } else g.won = keepRound(d, g.lv, g.right, GOOD[g.lv]);
  if (ctx.sfx.finish) ctx.sfx.finish(); if (ctx.session) ctx.session(); if (ctx.earn) ctx.earn('stop'); ctx.save();
}

const flag = (cc, w) => `<img src="flags/${cc.toLowerCase()}.svg" alt="" width="${w}" height="${(w * 3) / 4}">`;
export function view(ctx) {
  const g = ctx.ui.g;
  if (!g) return title('flagsprint', ctx, {
    promise: 'Sixty seconds. How many flags can you name?',
    levels: ['famous flags, four names', 'all 195, four names', 'all 195, six names'], fmt: (x) => `${x} ${x === 1 ? 'flag' : 'flags'}`,
    how: ['A flag comes up. Tap the country it belongs to.', 'Name as many as you can before the ring runs out. No flag comes twice.'],
  });
  if (g.over) {
    const on = onward('flagsprint', g.lv, g.won.stars, g.daily);
    return end('flagsprint', ctx, { score: g.right, of: g.right === 1 ? 'flag in 60 seconds' : 'flags in 60 seconds', kicker: g.daily ? 'Today’s round' : LEVELS[g.lv], won: g.won, ...on,
      body: g.wrong.length ? `<h2 class="gx-h">Look at these again</h2><div class="gx-again">${[...new Set(g.wrong)].slice(0, 8).map((cc) => `<figure>${flag(cc, 120)}<figcaption>${esc(byCc[cc].name)}</figcaption></figure>`).join('')}</div>` : '' });
  }
  const P = g.run[g.i], h = g.hold, l = left(g);
  return frame('flagsprint', { cls: h ? 'is-wrong' : '',
    top: `<div class="gx-wall" aria-label="${g.right} named">${g.got.slice(-14).map((cc, i, a) => `<span class="${i === a.length - 1 ? fresh(g, 'w' + g.got.length, 'pop').trim() : ''}">${flag(cc, 32)}</span>`).join('')}</div>${pill(`<b>${g.right}</b>`, `${g.right} named`)}`,
    ask: prompt(h ? `That is <b>${esc(byCc[P.cc].name)}</b>.` : 'Whose flag is this?'),
    board: `<div class="gx-flagbox${fresh(g, 'f' + g.i, 'slide')}"><img class="fs-flag" src="flags/${P.cc.toLowerCase()}.svg" alt="A flag" width="480" height="360"></div>
      <div class="gx-clock${l <= 10000 ? ' low' : ''}" style="--p:${(l / (SECONDS * 1000)).toFixed(4)}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle class="t" cx="50" cy="50" r="43" pathLength="1"/></svg><b id="fs-clock" role="timer" aria-live="off">${Math.ceil(l / 1000)}s</b></div>`,
    /* while a miss is held, a tap on any block goes on (the hold's own rule, above) */
    foot: h ? answers('flagsprint', P.opts, { act: 'skip', state: (x) => (x === P.cc ? 'right' : x === h.pick ? 'miss' : 'dim'), html: (x) => `<span>${esc(byCc[x].name)}</span>`, cls: 'fs-opts' })
      : answers('flagsprint', P.opts, { html: (x) => `<span>${esc(byCc[x].name)}</span>`, cls: 'fs-opts' + fresh(g, 'q' + g.i) }) });
}

export function act(name, arg, ctx) {
  const g = ctx.ui.g;
  if (name === 'start') { start(ctx, false, levelOf(arg, ctx)); ctx.sfx.click(); return; }
  if (name === 'daily') { start(ctx, true, 1); return; }
  if (name === 'how') { howAct(ctx); return; }
  if (name === 'home') { ctx.ui.g = null; return; }
  if (!g || g.over) return;
  if (left(g) <= 0) { finish(ctx); return; }
  if (name === 'skip' && g.hold) { g.hold = null; g.i++; }
  else if (name === 'pick' && !g.hold) {
    const P = g.run[g.i];
    if (!P.opts.includes(arg)) return;
    const right = arg === P.cc; ctx.tick(right);
    if (right) { g.right++; g.got.push(P.cc); collect(ctx.data, g, P.cc); g.i++; ctx.sfx.good(); }
    else { g.wrong.push(P.cc); g.hold = { pick: arg, until: clock() + HOLD }; ctx.sfx.bad(); }
  }
  if (g.i >= g.run.length) finish(ctx);
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  if (g.hold) { if (e.key === 'Enter' || e.key === ' ') { act('skip', '', ctx); return true; } return false; }
  const n = parseInt(e.key, 10), o = g.run[g.i].opts;
  if (n >= 1 && n <= o.length) { act('pick', o[n - 1], ctx); return true; }
  return false;
}

export function selftest(ok) {
  const Q = new Set(QUIZ.map((c) => c.cc));
  ok(POOL.length === 195 && POOL.every((c) => Q.has(c.cc)), `the pool is the 195 (${POOL.length})`);
  for (const band of ['6-7', '8-10', '11-14']) for (let i = 0; i < 6; i++) {
    const run = makeRun('t' + band + i, band);
    ok(new Set(run.map((x) => x.cc)).size === run.length, `${band}: no flag twice in a run`);
    ok(run.every((x) => Q.has(x.cc) && x.opts.every((o) => Q.has(o))), `${band}: no territory is ever asked or offered`);
    ok(run.every((x) => x.opts.length === 4 && new Set(x.opts).size === 4 && x.opts.filter((o) => o === x.cc).length === 1), `${band}: four distinct names, the right one among them once`);
    ok(run.every((x) => !x.opts.some((o) => o !== x.cc && twin(o, x.cc))), `${band}: near-identical flags are never offered against each other`);
    const same = run.filter((x) => x.opts.filter((o) => byCc[o].cont === byCc[x.cc].cont).length === 4).length;
    ok(same / run.length > 0.85, `${band}: options come from the flag's own continent (${same} of ${run.length})`);
  }
  { const six = makeRun('six', '11-14', 6); ok(six.every((x) => new Set(x.opts).size === 6 && x.opts.filter((o) => o === x.cc).length === 1 && !x.opts.some((o) => o !== x.cc && twin(o, x.cc))), 'Hard offers six names under the same rules'); }
  /* a whole minute on a fake clock: right answers count, a wrong one holds then moves on, time ends it */
  let t = 0; setClock(() => t);
  const ctx = { band: '8-10', ui: {}, data: {}, save() {}, render() {}, sfx: { good() {}, bad() {}, click() {} }, tick() {} };
  act('start', '', ctx); const g = ctx.ui.g;
  for (let i = 0; i < 5; i++) { t += 1000; act('pick', g.run[g.i].cc, ctx); }
  t += 1000; act('pick', g.run[g.i].opts.find((o) => o !== g.run[g.i].cc), ctx);
  ok(g.right === 5 && !!g.hold && g.i === 5, 'five right, then a wrong one holds on the same flag');
  t += HOLD - 100; step(ctx); ok(!!g.hold, 'the hold lasts its time…');
  t += 200; step(ctx); ok(!g.hold && g.i === 6, '…then moves on by itself');
  t = SECONDS * 1000 + 1; step(ctx);
  ok(g.over && ctx.data.best === 5 && ctx.data.plays === 1, 'at sixty seconds the sprint ends and the best is kept');
  act('pick', 'XX', ctx); ok(ctx.data.plays === 1, 'nothing counts after the whistle');
  setClock(null);
}
