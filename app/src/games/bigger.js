/* Bigger or Smaller? — two countries: which has more land?

   The areas are the data's (countries.js area, km²). After each answer both shapes are
   drawn AT ONE TRUE SCALE (map.js shapesAtOneScale, an equal-area projection) — so a
   child SEES how big each really is. Some pairs are chosen because a flat world map
   fools the eye: the one further from the equator is drawn bigger than it is. Fair pairs
   only: the bigger is at least 15% bigger, never more than 8 times (no one guesses
   Russia against Monaco). */
import { GAME_META } from './meta.js';
import { QUIZ, byCc, fmtArea } from '../geo.js';
import { worldSVG, shapesAtOneScale, hasShape, drawnArea } from '../map.js';
import { FAMOUS } from '../chapters/kit.js';
import { seeded, shuffle } from '../rand.js';
import { esc, todaySeed, keepToday } from './kit.js';
import { LEVELS, LV_BAND, levelOf, keepRound, starsOf, collect, once, fresh, frame, progress, pill, prompt, sheet, title, end, onward, howAct } from './stage.js';

export const TOOL = GAME_META.bigger;
const ROUND = 10;
const pool = (band) => QUIZ.filter((c) => c.area >= 30000 && hasShape(c.cc) && (band !== '6-7' || FAMOUS.has(c.cc)));
/* a "fooler": the country further from the equator has LESS land, yet is drawn at least as
   big on this app's flat world map — measured from the map itself, never assumed */
export const fooler = (a, b) => { const hi = Math.abs(a.at[0]) > Math.abs(b.at[0]) ? a : b, lo = hi === a ? b : a; return Math.abs(hi.at[0]) - Math.abs(lo.at[0]) >= 15 && hi.area < lo.area && drawnArea(hi.cc) >= drawnArea(lo.cc); };
/* a level is how near two countries are in size, and how often the flat map lies about them */
const FAIR = { '6-7': { lo: 1.3, hi: 8, every: 4 }, '8-10': { lo: 1.15, hi: 8, every: 3 }, '11-14': { lo: 1.15, hi: 3, every: 2 } };
export function makePairs(r, band, n = ROUND) {
  const P = shuffle(pool(band), r), out = [], used = new Set(), F = FAIR[band];
  for (let i = 0; i < P.length && out.length < n; i++) for (let j = i + 1; j < P.length && out.length < n; j++) {
    const a = P[i], b = P[j]; if (used.has(a.cc) || used.has(b.cc)) continue;
    const ratio = Math.max(a.area, b.area) / Math.min(a.area, b.area);
    if (ratio < F.lo || ratio > F.hi) continue;
    if (out.length % F.every === F.every - 1 && !fooler(a, b) && j < P.length - 1) continue;   // the pairs that fool the eye
    out.push(r() < 0.5 ? [a.cc, b.cc] : [b.cc, a.cc]); used.add(a.cc); used.add(b.cc); break;
  }
  return out;
}
function newRound(ctx, daily, lv) { const r = seeded(daily ? todaySeed('bigger') : 'bigger' + Date.now()); ctx.ui.g = { pairs: makePairs(r, LV_BAND[lv], daily ? 5 : ROUND), i: 0, done: [], daily, lv }; }
const times = (x) => (x < 1.95 ? `${Math.round((x - 1) * 100)}% more` : `about ${Math.round(x)} times as much`);
/* how big the flat map draws each, against the truth: 1 is the one it flatters most. The reveal starts there and
   grows or shrinks to the true size, so the lie of the flat map is something a child watches being put right. */
export function drawnFrom(a, b) { const k = [a, b].map((c) => Math.sqrt(drawnArea(c.cc) / c.area)), m = Math.min(...k); return k.map((x) => Math.min(2.2, x / m)); }
const flag = (cc, w = 88) => `<img class="gx-flag" src="flags/${cc.toLowerCase()}.svg" alt="" width="${w}" height="${(w * 3) / 4}">`;

export function view(ctx) {
  const g = ctx.ui.g;
  if (!g) return title('bigger', ctx, {
    promise: 'Which country has more land? The flat map will try to fool you.',
    levels: ['famous countries, easy to tell apart', 'any two countries', 'close calls, and more tricks of the map'], fmt: (x) => `${x} of 5`,
    how: ['Two countries light up on the map.', 'Tap the one with <b>more land</b>.', 'Then both are drawn at their true size. A flat map stretches the land far from the equator.'],
  });
  if (g.over) {
    const right = g.done.filter((x) => x.right).length, fool = g.done.filter((x) => x.fool), on = onward('bigger', g.lv, g.won.stars, g.daily);
    return end('bigger', ctx, { score: right, of: `of ${g.pairs.length} right`, kicker: g.daily ? 'Today’s round' : LEVELS[g.lv], won: g.won, ...on,
      lines: [fool.length ? `The flat map tried to fool you ${fool.length} ${fool.length === 1 ? 'time' : 'times'}. You saw through ${fool.filter((x) => x.right).length}.` : ''],
      body: `<ul class="gx-rows">${g.done.map((x, j) => { const [a, b] = g.pairs[j].map((c) => byCc[c]), big = a.area > b.area ? a : b, sm = big === a ? b : a; return `<li class="${x.right ? 'r' : 'w'}">${flag(big.cc, 44)}<span><b>${esc(big.name)}</b><i>has ${times(big.area / sm.area)} land ${big.area / sm.area < 1.95 ? 'than' : 'as'} ${esc(sm.name)}</i></span></li>`; }).join('')}</ul>` });
  }
  const [a, b] = g.pairs[g.i].map((c) => byCc[c]), done = g.done[g.i], big = a.area > b.area ? a : b;
  const fill = { [a.cc]: 'start', [b.cc]: 'goal' }, isNew = done && once(g, 'true' + g.i);
  const shapes = done ? shapesAtOneScale([a.cc, b.cc], 300) : null, from = done ? drawnFrom(a, b) : null;
  const pick = (c, n) => `<button class="gx-ans opt bg-pick${done ? (c === big ? ' right' : done.pick === c.cc ? ' wrong' : ' gone') : ''} s${n}" id="gx-a${n}" data-act="lib" data-arg="bigger|pick|${c.cc}" ${done ? 'disabled' : ''}><kbd>${n + 1}</kbd>${flag(c.cc)}<span><b>${esc(c.name)}</b>${done ? `<i>${fmtArea(c.area)}</i>` : ''}</span></button>`;
  const ratio = Math.max(a.area, b.area) / Math.min(a.area, b.area);
  return frame('bigger', { pal: !done, cls: done ? (done.right ? 'is-right' : 'is-wrong') : '',
    top: `${progress(g.pairs.map((_, j) => (g.done[j] ? (g.done[j].right ? 'r' : 'w') : j === g.i ? 'n' : '')), `Pair ${g.i + 1} of ${g.pairs.length}`)}${pill(`<b>${g.done.filter((x) => x.right).length}</b> right`)}`,
    ask: prompt(done ? 'At their true size' : 'Which has more land?'),
    board: done ? `<div class="gx-true">${[a, b].map((c, n) => `<figure class="s${n}${isNew ? ' grow' : ''}" style="--from:${from[n].toFixed(3)}">${shapes[n]}<figcaption>${flag(c.cc, 44)}<span><b>${esc(c.name)}</b><i>${fmtArea(c.area)}</i></span></figcaption></figure>`).join('')}</div>`
      : worldSVG({ key: 'bg' + g.i, fill, pins: [a, b].map((c, n) => ({ at: c.at, cls: 'gx-tag s' + n, r: 0, label: c.name })), label: `${a.name} and ${b.name} on the world map` }),
    foot: `<div class="gx-anss n2 bg-row${fresh(g, 'q' + g.i)}">${pick(a, 0)}${pick(b, 1)}</div>`,
    sheet: done ? sheet({ ok: done.right, title: done.right ? (done.fool ? 'The map did not fool you!' : 'Right!') : done.fool ? 'The map fooled you there' : 'Not this time',
      body: `<b>${esc(big.name)}</b> has ${times(ratio)} land.${done.fool ? ` On a flat map ${esc((big === a ? b : a).name)} looks as big or bigger, because it is further from the equator.` : ''}`,
      next: 'bigger|next', label: g.i + 1 < g.pairs.length ? 'Next pair' : 'See your score' }) : '' });
}

export function act(name, arg, ctx) {
  const g = ctx.ui.g;
  if (name === 'start') { newRound(ctx, false, levelOf(arg, ctx)); ctx.sfx.click(); }
  else if (name === 'daily') newRound(ctx, true, 1);
  else if (name === 'home') ctx.ui.g = null;
  else if (name === 'how') howAct(ctx);
  else if (!g || g.over) return;
  else if (name === 'pick' && !g.done[g.i]) {
    if (!g.pairs[g.i].includes(arg)) return;
    const [a, b] = g.pairs[g.i].map((c) => byCc[c]), big = a.area > b.area ? a : b, right = arg === big.cc;
    g.done[g.i] = { right, pick: arg, fool: fooler(a, b) }; if (right) collect(ctx.data, g, a.cc, b.cc);
    ctx.tick(right); right ? ctx.sfx.good() : ctx.sfx.bad(); if (right && g.done[g.i].fool) ctx.confetti(20);
  } else if (name === 'tap' && !g.done[g.i]) { const t = JSON.parse(arg); if (t.cc) act('pick', t.cc, ctx); }
  else if (name === 'next' && g.done[g.i]) {
    g.i++;
    if (g.i >= g.pairs.length) {
      g.over = true; const d = ctx.data, right = g.done.filter((x) => x.right).length;
      d.plays = (d.plays || 0) + 1;
      if (g.daily) { keepToday(d, right); g.won = { stars: starsOf(right / g.pairs.length) }; } else g.won = keepRound(d, g.lv, right, g.pairs.length);
      d.foolsBeaten = (d.foolsBeaten || 0) + g.done.filter((x) => x.fool && x.right).length;
      if (ctx.sfx.finish) ctx.sfx.finish(); if (ctx.session) ctx.session(); if (ctx.earn) ctx.earn('stop'); ctx.save();
    }
  }
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  if (g.done[g.i]) { if (e.key === 'Enter') { act('next', '', ctx); return true; } return false; }
  const n = { 1: 0, 2: 1, ArrowLeft: 0, ArrowRight: 1 }[e.key];
  if (n != null) { act('pick', g.pairs[g.i][n], ctx); return true; }
  return false;
}
export function selftest(ok) {
  for (const band of ['6-7', '8-10', '11-14']) for (let i = 0; i < 20; i++) {
    const ps = makePairs(seeded(band + i), band);
    ok(ps.length >= 8, `${band}: a round has enough fair pairs (${ps.length})`);
    ok(ps.every(([x, y]) => { const r = Math.max(byCc[x].area, byCc[y].area) / Math.min(byCc[x].area, byCc[y].area); return r >= 1.15 && r <= 8; }), `${band}: every pair is fair — 15% to 8× apart`);
    ok(new Set(ps.flat()).size === ps.length * 2, `${band}: no country twice in a round`);
  }
  ok(makePairs(seeded('h'), '11-14').every(([x, y]) => Math.max(byCc[x].area, byCc[y].area) / Math.min(byCc[x].area, byCc[y].area) <= 3), 'Hard is close calls: never more than three times apart');
  { const [u, v] = drawnFrom(byCc.NO, byCc.IN); ok(u > 1.05 && v === 1, `the reveal starts from the size the flat map draws: Norway ${u.toFixed(2)}× too big beside India`); }
  ok(byCc.BR.area > byCc.IN.area && byCc.IN.area > byCc.FR.area, 'the data: Brazil > India > France');
  ok(QUIZ.some((a) => QUIZ.some((b) => fooler(a, b))), 'some pairs really do fool the eye');
}
