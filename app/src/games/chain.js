/* Neighbour Chain — from one country to another, one land border at a time.

   The board is the real map; a move is a country that shares a land border with the
   last one in the chain (byCc.borders, from the data — never typed). Every puzzle is
   PROVED solvable before it is shown, and its shortest chain is known: the score is
   how close the child's chain comes to it (★★★ shortest, ★★ one longer, ★ any other).
   A wrong tap is held and explained ("Peru and Chile do not touch") — it costs nothing. */
import { GAME_META } from './meta.js';
import { QUIZ, byCc } from '../geo.js';
import { worldSVG, worldPath, viewFor } from '../map.js';
import { seeded, shuffle } from '../rand.js';
import { ico, esc, todaySeed, keepToday } from './kit.js';
import { LEVELS, LV_BAND, levelOf, keepRound, starsOf, starRow, collect, fresh, frame, progress, pill, prompt, zoom, sheet, title, end, onward, howAct } from './stage.js';

export const TOOL = GAME_META.chain;
const ROUND = 5;
const Q = new Set(QUIZ.map((c) => c.cc));
/* the land graph, among the 195 only (Western Sahara and the like are drawn, never stepped on).
   A border counts when BOTH countries list it — the data once had Sri Lanka "touching" India,
   from one side only; there is no land border, and the selftest now holds the rule. */
const RAW = Object.fromEntries(QUIZ.map((c) => [c.cc, (c.borders || []).filter((b) => Q.has(b))]));
export const NB = Object.fromEntries(QUIZ.map((c) => [c.cc, RAW[c.cc].filter((b) => (RAW[b] || []).includes(c.cc))]));
export function bfs(a) {
  const d = { [a]: 0 }, prev = {}, q = [a];
  while (q.length) { const x = q.shift(); for (const y of NB[x]) if (d[y] == null) { d[y] = d[x] + 1; prev[y] = x; q.push(y); } }
  return { d, prev };
}
export function shortest(a, b) { const { d, prev } = bfs(a); if (d[b] == null) return null; const p = [b]; while (p[0] !== a) p.unshift(prev[p[0]]); return p; }
const RANGE = { '6-7': [2, 3], '8-10': [3, 5], '11-14': [4, 7] };

/* a puzzle: start, goal, and the shortest chain between them (proved here) */
export function makePuzzle(r, band) {
  const [lo, hi] = RANGE[band] || RANGE['8-10'];
  const starts = shuffle(QUIZ.filter((c) => NB[c.cc].length), r);
  for (const s of starts) {
    const { d } = bfs(s.cc);
    const goals = shuffle(Object.keys(d).filter((x) => d[x] >= lo && d[x] <= hi), r);
    if (goals.length) { const path = shortest(s.cc, goals[0]); return { a: s.cc, b: goals[0], best: path.length - 1, path }; }
  }
  return null;
}
function newRound(ctx, daily, lv) {
  const r = seeded(daily ? todaySeed('chain') : 'chain' + Date.now());
  const n = daily ? 1 : ROUND, list = [];
  while (list.length < n) { const p = makePuzzle(r, LV_BAND[lv]); if (p && !list.some((x) => x.a === p.a && x.b === p.b)) list.push(p); }
  ctx.ui.g = { list, i: 0, chain: [list[0].a], done: [], msg: '', bad: null, daily, lv, hint: false };
}
const name = (cc) => (byCc[cc] || {}).name || cc;
const starsFor = (steps, best) => (steps <= best ? 3 : steps === best + 1 ? 2 : 1);
function bboxOf(ccs) {
  const pts = ccs.map((c) => byCc[c].at);
  let w = Math.min(...pts.map((p) => p[1])), e = Math.max(...pts.map((p) => p[1])), s = Math.min(...pts.map((p) => p[0])), n = Math.max(...pts.map((p) => p[0]));
  const padLng = Math.max(12, (e - w) * 0.5), padLat = Math.max(9, (n - s) * 0.5);
  return [w - padLng, s - padLat, e + padLng, n + padLat];
}

const flag = (cc) => `<img src="flags/${cc.toLowerCase()}.svg" alt="" width="44" height="33">`;
/* the way walked, as stepping stones: one for every step of the shortest chain, so how much is left can be seen;
   a longer way simply adds stones */
function stones(P, g, solved) {
  const n = Math.max(P.best + 1, g.chain.length + (solved ? 0 : 1)), out = [];
  for (let i = 0; i < n; i++) {
    const cc = g.chain[i], last = i === n - 1;
    if (cc) out.push(`<li class="on${i === 0 ? ' start' : ''}${cc === P.b ? ' goal' : ''}${i > P.best ? ' over' : ''}${i === g.chain.length - 1 ? fresh(g, 's' + g.i + '.' + i + cc, 'pop') + ' now' : ''}">${flag(cc)}<span>${esc(name(cc))}</span></li>`);
    else out.push(`<li class="${last ? 'goal wait' : 'wait'}">${last ? `${flag(P.b)}<span>${esc(name(P.b))}</span>` : '<b></b>'}</li>`);
  }
  return `<ol class="gx-stones gm-chain" aria-label="Your chain" data-end="1">${out.join('')}</ol>`;
}
const legs = (ccs, cls) => ccs.slice(1).map((c, i) => `<path class="gx-leg ${cls}" d="${worldPath({ type: 'LineString', coordinates: [ccs[i], c].map((x) => [byCc[x].at[1], byCc[x].at[0]]) })}"/>`).join('');

export function view(ctx) {
  const g = ctx.ui.g;
  if (!g) return title('chain', ctx, {
    promise: 'Cross the world one land border at a time.',
    levels: ['2 or 3 steps', '3 to 5 steps', '4 to 7 steps'], fmt: (x) => `${x} of 3 stars`,
    how: ['You start in one country and must reach another.', 'Tap a country that shares a <b>land border</b> with the one you are in.', 'Every stepping stone is a step. Fill only the stones you were given and it is ★★★.'],
  });
  if (g.over) {
    const tot = g.done.reduce((a, x) => a + x.stars, 0), on = onward('chain', g.lv, g.won.stars, g.daily);
    return end('chain', ctx, { score: tot, of: `of ${g.list.length * 3} stars`, kicker: g.daily ? 'Today’s round' : LEVELS[g.lv], won: g.won, ...on,
      body: `<ul class="gx-rows">${g.done.map((x, j) => { const P = g.list[j]; return `<li>${flag(P.a)}<span><b>${esc(name(P.a))} to ${esc(name(P.b))}</b><i>${x.steps === P.best ? `the shortest way, ${x.steps} steps` : `you took ${x.steps} · shortest is ${P.best}: ${P.path.map(name).map(esc).join(', ')}`}</i></span>${starRow(x.stars)}</li>`; }).join('')}</ul>` });
  }
  const P = g.list[g.i], last = g.chain[g.chain.length - 1], steps = g.chain.length - 1, solved = last === P.b;
  const fill = {}; for (const c of g.chain) fill[c] = 'pick'; fill[last] = 'now'; fill[P.a] = last === P.a ? 'now' : 'start'; fill[P.b] = solved ? 'ok' : 'goal';
  if (g.bad) fill[g.bad] = 'bad';
  if (g.hint && !solved) for (const c of NB[last]) if (!fill[c]) fill[c] = 'can';
  const view = viewFor(bboxOf([P.a, P.b, ...P.path]));
  const st = solved ? starsFor(steps, P.best) : 0, better = solved && steps > P.best;
  return frame('chain', { cls: solved ? 'is-right' : '',
    top: `${progress(g.list.map((_, j) => (g.done[j] ? 'r' : j === g.i ? 'n' : '')), `Chain ${g.i + 1} of ${g.list.length}`)}${pill(`<b>${steps}</b> of ${P.best}`, `${steps} steps taken. The shortest chain is ${P.best}`)}`,
    ask: prompt(solved ? `You made it to <b class="c-goal">${esc(name(P.b))}</b>` : g.msg ? `<span class="gx-no">${g.msg}</span>` : `You are in <b class="c-start">${esc(name(last))}</b> Get to <b class="c-goal">${esc(name(P.b))}</b>`, g.msg ? 'shake' : ''),
    board: `${worldSVG({ key: 'chain' + g.i, tap: !solved, fill, view, pins: [{ at: byCc[P.b].at, cls: solved ? 'good' : 'gx-flagpin', r: 7, label: name(P.b) }, { at: byCc[last].at, cls: 'gx-me', r: 7, label: solved ? '' : name(last) }], extra: legs(g.chain, 'mine') + (better ? legs(P.path, 'best') : ''), label: `Neighbour Chain: from ${name(P.a)} to ${name(P.b)}` })}${zoom('chain' + g.i)}`,
    foot: `${stones(P, g, solved)}${solved ? '' : `<div class="gx-tools"><button class="gx-tool" data-act="lib" data-arg="chain|undo" ${g.chain.length > 1 ? '' : 'disabled'}>${ico('back')} Undo <kbd>U</kbd></button><button class="gx-tool${g.hint ? ' on' : ''}" data-act="lib" data-arg="chain|hint" ${g.hint ? 'disabled' : ''}>${ico('hint')} Who touches ${esc(name(last))}? <kbd>H</kbd></button></div>
      ${g.hint ? `<div class="gx-names gm-nb" role="group" aria-label="${esc(name(last))} touches">${NB[last].map((c, j) => `<button class="gx-name-b opt" data-act="lib" data-arg="chain|step|${c}">${flag(c)}${esc(name(c))}${j < 9 ? ` <kbd>${j + 1}</kbd>` : ''}</button>`).join('')}</div>` : ''}`}`,
    sheet: solved ? sheet({ ok: true, title: st === 3 ? 'The shortest way there is!' : `You made it in ${steps}`, extra: starRow(st, 'big'), body: better ? `The gold line does it in ${P.best}: ${P.path.map(name).map(esc).join(', ')}.` : '', next: 'chain|next', label: g.i + 1 < g.list.length ? 'Next chain' : 'See your stars' }) : '' });
}

export function act(name_, arg, ctx) {
  const g = ctx.ui.g;
  if (name_ === 'start') { newRound(ctx, false, levelOf(arg, ctx)); ctx.sfx.click(); }
  else if (name_ === 'daily') newRound(ctx, true, 1);
  else if (name_ === 'home') ctx.ui.g = null;
  else if (name_ === 'how') howAct(ctx);
  else if (!g || g.over) return;
  else if (name_ === 'tap') { const t = JSON.parse(arg); if (t.cc) act('step', t.cc, ctx); }
  else if (name_ === 'step') {
    const P = g.list[g.i], last = g.chain[g.chain.length - 1];
    if (last === P.b) return;
    if (arg === last) return;
    if (!NB[last].includes(arg)) { g.bad = Q.has(arg) ? arg : null; g.msg = Q.has(arg) ? `${esc(name(arg))} does not touch ${esc(name(last))}.` : 'That is not one of the 195 countries.'; ctx.sfx.bad(); return; }
    g.msg = ''; g.bad = null; g.chain.push(arg); g.hint = false; ctx.sfx.click();
    if (arg === P.b) {
      const steps = g.chain.length - 1, stars = starsFor(steps, P.best);
      g.done[g.i] = { steps, stars }; collect(ctx.data, g, ...g.chain); ctx.tick(stars === 3); ctx.sfx.good(); if (stars === 3) ctx.confetti(26);
    }
  } else if (name_ === 'undo' && g.chain.length > 1 && g.chain[g.chain.length - 1] !== g.list[g.i].b) { g.chain.pop(); g.msg = ''; g.bad = null; g.hint = false; ctx.sfx.click(); }
  else if (name_ === 'hint') g.hint = true;
  else if (name_ === 'next' && g.done[g.i]) {
    g.i++; g.hint = false; g.msg = ''; g.bad = null;
    if (g.i >= g.list.length) {
      g.over = true; const d = ctx.data, tot = g.done.reduce((a, x) => a + x.stars, 0);
      d.plays = (d.plays || 0) + 1;
      if (g.daily) { keepToday(d, tot); g.won = { stars: starsOf(tot / 3) }; } else g.won = keepRound(d, g.lv, tot, g.list.length * 3);
      d.perfect = (d.perfect || 0) + g.done.filter((x) => x.stars === 3).length;
      if (ctx.sfx.finish) ctx.sfx.finish(); if (ctx.session) ctx.session(); if (ctx.earn) ctx.earn('stop'); ctx.save();
    } else g.chain = [g.list[g.i].a];
  }
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g || g.over) return false;
  const P = g.list[g.i], solved = g.chain[g.chain.length - 1] === P.b;
  if (solved && e.key === 'Enter') { act('next', '', ctx); return true; }
  if (e.key === 'u' || e.key === 'U') { act('undo', '', ctx); return true; }
  if (e.key === 'h' || e.key === 'H') { act('hint', '', ctx); return true; }
  const n = parseInt(e.key, 10), last = g.chain[g.chain.length - 1];
  if (g.hint && n >= 1 && NB[last][n - 1]) { act('step', NB[last][n - 1], ctx); return true; }
  return false;
}
export function selftest(ok) {
  ok(QUIZ.every((c) => NB[c.cc].every((b) => NB[b] && NB[b].includes(c.cc))), 'borders are symmetric: if A touches B, B touches A');
  ok(NB.FR.includes('ES') && NB.IN.includes('NP') && !NB.IN.includes('LK'), 'France touches Spain, India touches Nepal, not Sri Lanka');
  for (const band of ['6-7', '8-10', '11-14']) for (let i = 0; i < 40; i++) {
    const p = makePuzzle(seeded(band + i), band), [lo, hi] = RANGE[band];
    ok(p && p.best >= lo && p.best <= hi, `${band}: a puzzle in range (${p && p.best})`);
    ok(p && p.path[0] === p.a && p.path[p.path.length - 1] === p.b && p.path.every((c, j) => !j || NB[p.path[j - 1]].includes(c)), `${band}: its shortest chain is a real chain of neighbours`);
    ok(p && shortest(p.a, p.b).length - 1 === p.best, `${band}: and it is the shortest`);
  }
}
