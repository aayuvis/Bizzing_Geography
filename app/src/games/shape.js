/* Shape Detective — a country's true outline and a trail of clues.

   The outline is drawn from the data in an equal-area projection centred on the country
   (map.js shapeSVG), so no shape is stretched. Six names to choose from, all of a similar
   size so size gives nothing away. Each clue comes from the data — continent, coast or
   landlocked, how many countries it touches, one neighbour's name — and costs a point; a
   wrong pick holds, costs a point and says why it is not that one. */
import { GAME_META } from './meta.js';
import { QUIZ, byCc, capOf } from '../geo.js';
import { shapeSVG, hasShape, worldSVG, viewOfCountry } from '../map.js';
import { FAMOUS } from '../chapters/kit.js';
import { seeded, shuffle } from '../rand.js';
import { esc, todaySeed, keepToday } from './kit.js';
import { LEVELS, LV_BAND, levelOf, keepRound, starsOf, collect, fresh, frame, progress, pill, prompt, answers, sheet, title, end, onward, howAct } from './stage.js';
import { NB } from './chain.js';

export const TOOL = GAME_META.shape;
const ROUND = 8, START = 5;
const pool = (band) => QUIZ.filter((c) => hasShape(c.cc) && c.area >= (band === '11-14' ? 5000 : 40000) && (band !== '6-7' || FAMOUS.has(c.cc)));
export function clues(c) {
  const nb = NB[c.cc] || [];
  return [
    `It is in <b>${esc(c.cont)}</b>.`,
    c.landlocked ? 'It has <b>no coast</b> — it is landlocked.' : 'It has a <b>coast</b> on the sea.',
    nb.length ? `It shares a land border with <b>${nb.length}</b> ${nb.length === 1 ? 'country' : 'countries'}.` : 'It shares a land border with <b>no</b> other country.',
    nb.length ? `One of its neighbours is <b>${esc(byCc[nb[0]].name)}</b>.` : 'It is an island country, or a set of islands.',
  ];
}
/* six choices: the answer and five of a similar size (within ×3), from anywhere */
export function choices(c, r, band) {
  const near = shuffle(pool(band === '6-7' ? '8-10' : band).filter((x) => x.cc !== c.cc && x.area >= c.area / 3 && x.area <= c.area * 3), r).slice(0, 5);
  return shuffle([c.cc, ...near.map((x) => x.cc)], r);
}
function newRound(ctx, daily, lv) {
  const r = seeded(daily ? todaySeed('shape') : 'shape' + Date.now()), band = LV_BAND[lv];
  /* on Hard the outline is turned round, so it is the shape a child must know and not the way it sits */
  const list = shuffle(pool(band), r).slice(0, daily ? 3 : ROUND).map((c) => ({ cc: c.cc, opts: choices(c, r, band), turn: lv === 2 ? (r() < 0.5 ? -1 : 1) * (60 + Math.round(r() * 120)) : 0 }));
  ctx.ui.g = { list, i: 0, shown: 0, wrong: [], done: [], daily, lv };
}
const CLUE = ['Continent', 'Coast', 'Borders', 'Neighbour'];

export function view(ctx) {
  const g = ctx.ui.g;
  if (!g) return title('shape', ctx, {
    promise: 'One outline. Six names. Which country is it?',
    levels: ['famous countries', 'any country', 'small ones too, and turned round'], fmt: (x) => `${x} points`,
    how: ['Look at the outline. It is drawn true, not stretched.', 'Pick its name from the six.', `A case is worth <b>${START}</b>. Each clue you turn over, and each wrong name, costs one.`],
  });
  if (g.over) {
    const tot = g.done.reduce((a, x) => a + x.pts, 0), on = onward('shape', g.lv, g.won.stars, g.daily), sharp = g.done.filter((x) => x.pts === START).length;
    return end('shape', ctx, { score: tot, of: `of ${g.list.length * START} points`, kicker: g.daily ? 'Today’s round' : LEVELS[g.lv], won: g.won, ...on,
      lines: [sharp ? `${sharp} solved with no clue at all.` : ''],
      body: `<div class="gx-shapes">${g.done.map((x, j) => { const c = byCc[g.list[j].cc]; return `<figure class="${x.pts === START ? 'top' : ''}">${shapeSVG(c.cc, 120)}<figcaption>${esc(c.name)}<b>${x.pts}</b></figcaption></figure>`; }).join('')}</div>` });
  }
  const P = g.list[g.i], c = byCc[P.cc], done = g.done[g.i], cl = clues(c), pts = Math.max(1, START - g.shown - g.wrong.length), n = g.done.reduce((a, x) => a + x.pts, 0);
  return frame('shape', { cls: done ? 'is-right' : '',
    top: `${progress(g.list.map((_, j) => (g.done[j] ? 'r' : j === g.i ? 'n' : '')), `Case ${g.i + 1} of ${g.list.length}`)}${pill(`<b>${n}</b> ${n === 1 ? 'point' : 'points'}`)}`,
    ask: prompt(done ? `It is <b>${esc(c.name)}</b>` : g.wrong.length ? `<span class="gx-no">Not ${esc(byCc[g.wrong.at(-1)].name)}.</span> Worth <b>${pts}</b> now.` : `Which country is this? Worth <b>${pts}</b>.`),
    board: `<div class="gx-case"><div class="gx-out sd-shape${fresh(g, 'o' + g.i, 'pop')}${done ? ' solved' : ''}" style="--turn:${done ? 0 : P.turn}deg">${shapeSVG(P.cc, 420, 'shape big')}</div>
      ${done ? `<div class="gx-where">${worldSVG({ key: 'sd' + g.i, fill: { [P.cc]: 'ok' }, view: viewOfCountry(P.cc, 1.6), label: `Where ${c.name} is` })}</div>`
        : `<ol class="gx-clues sd-clues" aria-live="polite">${cl.map((x, j) => (j < g.shown ? `<li class="up${fresh(g, `c${g.i}.${j}`, 'flip')}"><span>${x}</span></li>` : `<li class="dn">${j === g.shown ? `<button data-act="lib" data-arg="shape|clue"><b>${CLUE[j]}</b><i>−1 <kbd>C</kbd></i></button>` : `<b>${CLUE[j]}</b>`}</li>`)).join('')}</ol>`}</div>`,
    foot: answers('shape', P.opts, { done: !!done, state: (x) => (done && x === P.cc ? 'right' : g.wrong.includes(x) ? 'wrong' : done ? 'gone' : ''), html: (x) => `<span>${esc(byCc[x].name)}</span>`, cls: 'sd-opts' + fresh(g, 'q' + g.i) }),
    sheet: done ? sheet({ ok: true, title: done.pts === START ? 'Case closed, no clues!' : 'Case closed', body: `${esc(c.name)} — ${done.pts} ${done.pts === 1 ? 'point' : 'points'}. Its capital is ${esc(capOf(c))}.`, extra: `<img class="gx-sheet-flag" src="flags/${c.cc.toLowerCase()}.svg" alt="" width="88" height="66">`, next: 'shape|next', label: g.i + 1 < g.list.length ? 'Next case' : 'See your score' }) : '' });
}

export function act(name, arg, ctx) {
  const g = ctx.ui.g;
  if (name === 'start') { newRound(ctx, false, levelOf(arg, ctx)); ctx.sfx.click(); }
  else if (name === 'daily') newRound(ctx, true, 1);
  else if (name === 'home') ctx.ui.g = null;
  else if (name === 'how') howAct(ctx);
  else if (!g || g.over || g.done[g.i] && name !== 'next') return;
  else if (name === 'clue' && g.shown < 4) { g.shown++; ctx.sfx.click(); }
  else if (name === 'pick') {
    const P = g.list[g.i]; if (!P.opts.includes(arg)) return;
    if (arg === P.cc) { const pts = Math.max(1, START - g.shown - g.wrong.length); g.done[g.i] = { pts }; collect(ctx.data, g, P.cc); ctx.tick(g.wrong.length === 0); ctx.sfx.good(); if (pts === START) ctx.confetti(26); }
    else if (!g.wrong.includes(arg)) { g.wrong.push(arg); ctx.sfx.bad(); }
  } else if (name === 'next' && g.done[g.i]) {
    g.i++; g.shown = 0; g.wrong = [];
    if (g.i >= g.list.length) {
      g.over = true; const d = ctx.data, tot = g.done.reduce((a, x) => a + x.pts, 0);
      d.plays = (d.plays || 0) + 1;
      if (g.daily) { keepToday(d, tot); g.won = { stars: starsOf(tot / (g.list.length * START)) }; } else g.won = keepRound(d, g.lv, tot, g.list.length * START);
      d.noClue = (d.noClue || 0) + g.done.filter((x) => x.pts === START).length;
      if (ctx.sfx.finish) ctx.sfx.finish(); if (ctx.session) ctx.session(); if (ctx.earn) ctx.earn('stop'); ctx.save();
    }
  }
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  if (g.done[g.i]) { if (e.key === 'Enter') { act('next', '', ctx); return true; } return false; }
  if (e.key === 'c' || e.key === 'C') { act('clue', '', ctx); return true; }
  const n = parseInt(e.key, 10), o = g.list[g.i].opts;
  if (n >= 1 && n <= o.length) { act('pick', o[n - 1], ctx); return true; }
  return false;
}
export function selftest(ok) {
  for (const band of ['6-7', '8-10', '11-14']) {
    ok(pool(band).length >= 20, `${band}: enough shapes (${pool(band).length})`);
    for (const c of pool(band)) {
      const o = choices(c, seeded(band + c.cc), band);
      ok(o.length >= 4 && new Set(o).size === o.length && o.filter((x) => x === c.cc).length === 1, `${band} ${c.cc}: distinct choices, the answer once`);
      ok(clues(c).every((x) => !x.toLowerCase().includes(c.name.toLowerCase())), `${c.cc}: no clue names the answer`);
    }
  }
  ok(shapeSVG('IN').includes('<path d="M'), 'a shape draws');
}
