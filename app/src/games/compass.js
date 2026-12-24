/* Hot & Cold Compass — a hidden capital; every guess answers HOW FAR and WHICH WAY.

   A guess is a tap on a globe the child can spin (globe.js), or Enter at the cross in its middle. The reply is measured, never
   typed: the great-circle distance and the compass bearing from the guess to the
   capital (geo.js haversine / bearing), said as one of eight points with an arrow.
   Found = a tap inside the capital's own country, or within 150 km of the capital (a coastal
   capital — Dakar, Reykjavík — can sit just off the drawn coast). Eight guesses; fewer is better. */
import { GAME_META } from './meta.js';
import { QUIZ, byCc, capOf, haversine, bearing, fmtKm } from '../geo.js';
import { countryAt } from '../map.js';
import { FAMOUS } from '../chapters/kit.js';
import { seeded, shuffle } from '../rand.js';
import { esc, POINTS, pointOf, todaySeed, keepToday } from './kit.js';
import { LEVELS, LV_BAND, levelOf, keepRound, starsOf, collect, once, fresh, frame, progress, pill, prompt, sheet, title, end, onward, howAct } from './stage.js';
import { globeBox, mountGlobe, flyTo, spinGlobe, globeKey } from './globe.js';

export const TOOL = GAME_META.compass;
const ROUND = 5, MAX = 8;
/* hidden places: capitals of countries big enough to tap; the youngest get well-known ones */
const pool = (band) => QUIZ.filter((c) => c.area >= 20000 && (band !== '6-7' || FAMOUS.has(c.cc)));
export const pointsFor = (n) => Math.max(1, MAX + 1 - n);           // found on guess n
function newRound(ctx, daily, lv) {
  const r = seeded(daily ? todaySeed('compass') : 'compass' + Date.now());
  const list = shuffle(pool(LV_BAND[lv]), r).slice(0, daily ? 1 : ROUND).map((c) => c.cc);
  ctx.ui.g = { list, i: 0, guesses: [], done: [], daily, lv };
}
/* how hot a distance is, 0 (icy) to 5 (burning): the whole stage takes its colour from it (stage.css [data-heat]) */
export const heatOf = (km) => (km <= 600 ? 5 : km <= 1500 ? 4 : km <= 3000 ? 3 : km <= 6000 ? 2 : km <= 10000 ? 1 : 0);
export const HEAT = ['Icy', 'Cold', 'Cool', 'Warm', 'Hot', 'Burning'];
const HEAT_C = ['#3E7BFF', '#33A7F2', '#2CC4A8', '#FFC233', '#FF8A3D', '#FF4D3D'];
/* what a reply gives away: Easy the way, the distance and its ring · Medium the way and the distance ·
   Hard the distance and its ring only — two rings cross in two places, and thinking does the rest */
const TELLS = [{ way: true, ring: true }, { way: true, ring: false }, { way: false, ring: true }];
/* the reply to one guess */
export function reply(at, cc) {
  const c = byCc[cc], to = c.capAt[0], km = haversine(at, to), deg = bearing(at, to), p = pointOf(deg);
  return { at, km, p, inside: countryAt(at) === cc || km <= 150 };
}

const arrow = (p) => `<svg class="gx-arrow" viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${p * 45}deg)"><path d="M12 2l7 9h-4.4v11H9.4V11H5z"/></svg>`;
export function view(ctx) {
  const g = ctx.ui.g;
  if (!g) return title('compass', ctx, {
    promise: 'A capital is hidden on the globe. Are you getting warmer?',
    levels: ['famous capitals · which way, how far, and a ring', 'any capital · which way and how far', 'a ring, and nothing else'], fmt: (x) => `${x} points`,
    how: ['Spin the globe and tap where you think the hidden capital is.', 'You are told how far away you are, and the whole screen turns hot or cold.', 'Land in its country to find it. Eight guesses; the fewer you use, the more it is worth.'],
  });
  if (g.over) {
    const tot = g.done.reduce((a, x) => a + x.pts, 0), on = onward('compass', g.lv, g.won.stars, g.daily);
    return end('compass', ctx, { score: tot, of: `of ${g.list.length * MAX} points`, kicker: g.daily ? 'Today’s round' : LEVELS[g.lv], won: g.won, ...on,
      body: `<ul class="gx-rows">${g.done.map((x, j) => { const c = byCc[g.list[j]]; return `<li><img src="flags/${c.cc.toLowerCase()}.svg" alt="" width="44" height="33"><span><b>${esc(capOf(c))}, ${esc(c.name)}</b><i>${x.found ? `found in ${x.n} ${x.n === 1 ? 'guess' : 'guesses'}` : 'not found this time'}</i></span><b class="gx-n">${x.pts}</b></li>`; }).join('')}</ul>` });
  }
  const cc = g.list[g.i], c = byCc[cc], done = g.done[g.i], last = g.guesses.at(-1), prev = g.guesses.at(-2), T = TELLS[g.lv];
  const h = done ? (done.found ? 5 : 0) : last ? heatOf(last.km) : null;
  const move = last && prev && !done ? (last.km < prev.km - 50 ? 'warmer' : last.km > prev.km + 50 ? 'colder' : 'the same') : '';
  const ask = done ? (done.found ? `Found it — <b>${esc(capOf(c))}</b>!` : `It was <b>${esc(capOf(c))}</b>.`)
    : !last ? 'Where is the hidden capital? Tap the globe.'
    : `<b>${HEAT[h]}${move && move !== 'the same' ? `, and ${move}` : ''}.</b> It is <b>${fmtKm(last.km)}</b> away${T.way ? `, to the <b>${POINTS[last.p]}</b> ${arrow(last.p)}` : ''}`;
  return frame('compass', { cls: done ? (done.found ? 'is-right' : '') : '', attr: h == null ? '' : ` data-heat="${h}"`,
    top: `${progress(g.list.map((_, j) => (g.done[j] ? (g.done[j].found ? 'r' : 'w') : j === g.i ? 'n' : '')), `Capital ${g.i + 1} of ${g.list.length}`)}${pill(`<b>${MAX - g.guesses.length}</b> left`, `${MAX - g.guesses.length} guesses left`)}`,
    ask: prompt(ask),
    board: `${globeBox('A globe: guess where the hidden capital is', !done)}<div class="gx-zoom" role="group" aria-label="Globe"><button data-act="lib" data-arg="compass|zoom|in" aria-label="Nearer">＋</button><button data-act="lib" data-arg="compass|zoom|out" aria-label="Further">－</button><button data-act="lib" data-arg="compass|zoom|home" aria-label="Whole globe">⟲</button></div>`,
    foot: `<ol class="gx-heat gm-trail" aria-label="Your guesses">${Array.from({ length: MAX }, (_, j) => { const x = g.guesses[j]; return x ? `<li class="h${heatOf(x.km)}${j === g.guesses.length - 1 ? fresh(g, `h${g.i}.${j}`, 'pop') : ''}"><b>${x.inside ? 'Found' : fmtKm(x.km)}</b><span>${x.inside ? '' : T.way ? POINTS[x.p] : HEAT[heatOf(x.km)].toLowerCase()}</span></li>` : '<li class="wait"><b></b></li>'; }).join('')}</ol>`,
    sheet: done ? sheet({ ok: done.found, title: `${esc(capOf(c))}, ${esc(c.name)}`, body: done.found ? `Found in ${done.n} ${done.n === 1 ? 'guess' : 'guesses'} — ${done.pts} ${done.pts === 1 ? 'point' : 'points'}.` : `Your nearest guess was ${fmtKm(Math.min(...g.guesses.map((x) => x.km)))} away.`, extra: `<img class="gx-sheet-flag" src="flags/${cc.toLowerCase()}.svg" alt="" width="88" height="66">`, next: 'compass|next', label: g.i + 1 < g.list.length ? 'Next capital' : 'See your points' }) : '' });
}
/* the globe is put back after every redraw; what it shows is worked out from the guesses each time */
export function mount(root, ctx) {
  const g = ctx.ui.g; if (!g || g.over || !g.list[g.i]) return;
  const cc = g.list[g.i], done = g.done[g.i], T = TELLS[g.lv], n = g.guesses.length, now = performance.now();
  const isNew = n && once(g, `m${g.i}.${n}`); if (isNew) g.t0 = now;
  const last = g.guesses[n - 1];
  mountGlobe(root, { key: `cmp${g.i}.${g.list.join('')}`, start: [12, 15],
    fill: done ? { [cc]: 'ok' } : {},
    pins: [...g.guesses.map((x, j) => ({ at: x.at, c: HEAT_C[heatOf(x.km)], n: String(j + 1), t0: j === n - 1 ? g.t0 : 0 })), ...(done ? [{ at: byCc[cc].capAt[0], c: '#14161A', ink: '#fff', n: '★', big: true, label: capOf(byCc[cc]), t0: g.t0 + 500 }] : [])],
    rings: T.ring && !done ? g.guesses.map((x, j) => ({ at: x.at, km: x.km, c: HEAT_C[heatOf(x.km)], t0: j === n - 1 ? g.t0 : 0 })) : [],
    arcs: done && last ? [{ a: last.at, b: byCc[cc].capAt[0], t0: g.t0 }] : [],
    onTap: done ? null : (t) => ctx.fire('tap', JSON.stringify(t)) });
  if (done && isNew) flyTo(byCc[cc].capAt[0], 1, 1100);
}

export function act(name, arg, ctx) {
  const g = ctx.ui.g;
  if (name === 'start') { newRound(ctx, false, levelOf(arg, ctx)); ctx.sfx.click(); }
  else if (name === 'daily') newRound(ctx, true, 1);
  else if (name === 'home') ctx.ui.g = null;
  else if (name === 'how') howAct(ctx);
  else if (name === 'zoom') spinGlobe(arg);
  else if (!g || g.over) return;
  else if (name === 'tap' && !g.done[g.i]) {
    const t = JSON.parse(arg); if (t.lat == null) return;
    const cc = g.list[g.i], r = reply([t.lat, t.lng], cc);
    g.guesses.push(r);
    if (r.inside) { const pts = pointsFor(g.guesses.length); g.done[g.i] = { found: true, n: g.guesses.length, pts }; collect(ctx.data, g, cc); ctx.tick(true); ctx.sfx.good(); if (g.guesses.length <= 3) ctx.confetti(26); }
    else if (g.guesses.length >= MAX) { g.done[g.i] = { found: false, n: MAX, pts: 0 }; ctx.tick(false); ctx.sfx.bad(); }
    else if (ctx.sfx.heat) ctx.sfx.heat(heatOf(r.km)); else ctx.sfx.click();
  } else if (name === 'next' && g.done[g.i]) {
    g.i++; g.guesses = [];
    if (g.i >= g.list.length) {
      g.over = true; const d = ctx.data, tot = g.done.reduce((a, x) => a + x.pts, 0);
      d.plays = (d.plays || 0) + 1;
      /* a hunt found in three guesses every time is as good as a hunt gets: that is the full mark for the stars */
      if (g.daily) { keepToday(d, tot); g.won = { stars: starsOf(tot / (MAX - 2)) }; } else g.won = keepRound(d, g.lv, tot, g.list.length * (MAX - 2));
      d.quick = Math.max(d.quick || 0, ...g.done.filter((x) => x.found).map((x) => MAX + 1 - x.n));
      if (ctx.sfx.finish) ctx.sfx.finish(); if (ctx.session) ctx.session(); if (ctx.earn) ctx.earn('stop'); ctx.save();
    }
  }
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  if (g.done[g.i]) { if (e.key === 'Enter') { act('next', '', ctx); return true; } return false; }
  return globeKey(e);
}
export function selftest(ok) {
  ok(pool('11-14').length > 100 && pool('6-7').length >= 20, 'enough hidden capitals for every age');
  ok(pool('11-14').every((c) => reply(c.capAt[0], c.cc).inside), 'a tap on any hidden capital finds it — coastal capitals included');
  const r1 = reply([28.6, 77.2], 'JP');
  ok(POINTS[r1.p] === 'east' || POINTS[r1.p] === 'north-east', `from Delhi, Tokyo is to the east (${POINTS[r1.p]})`);
  ok(Math.abs(reply([51.5, -0.13], 'FR').km - 344) < 40, 'London to Paris is about 340 km');
  ok(POINTS[reply([0, 0], 'NO').p] === 'north' && POINTS[reply([60, 10], 'ZA').p] === 'south', 'north is north, south is south');
  ok(pointsFor(1) === MAX && pointsFor(MAX) === 1, 'fewer guesses, more points');
  ok([20000, 9000, 5000, 2000, 1000, 100].map(heatOf).join() === '0,1,2,3,4,5' && HEAT.length === 6, 'nearer is always hotter');
  ok(TELLS.every((t) => t.way || t.ring), 'every level tells a child something to think with');
}
