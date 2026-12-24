/* stage.js — the games' one look and the parts every game is built from (the owner, 24 Dec 2026: "improve all the
   games to 5x quality, ux, ui and engagement level"). Bizzing Bee's games redesign brought to maps:

   · ONE solid bright colour and ONE character a game (LOOK; the colours are styles/stage.css `[data-g]`, nowhere else);
   · the game owns the window: a top line (the way out · how far along · one number), a board that fills, one place to
     answer, and a result that comes up from the bottom — never a page that scrolls;
   · three LEVELS, each a button that starts the game, each keeping the most stars it ever earned (d.stars);
   · YOUR MAP: every country a child gets right in a game is kept (d.got) and filled in on that game's own world map.
     It is evidence, never a prize: nothing is bought, lost, counted by the day, or called captured (CLAUDE.md, Maps 2);
   · things move only when they are new (`fresh`): the app redraws a screen after every action, so an entrance that was
     not remembered would play again on every tap. All motion stops under Reduce motion and Calm. */
import { esc, readBtn, ico, todayResult } from './kit.js';
import { GAME_META } from './meta.js';
import { byCc } from '../geo.js';
import { worldSVG } from '../map.js';

export const LOOK = Object.fromEntries(Object.values(GAME_META).map((g) => [g.id, { hero: g.hero, name: g.name }]));
export const hero = (id, cls = '') => `<img class="gx-hero${cls ? ' ' + cls : ''}" src="${LOOK[id].hero}.webp" alt="" width="384" height="384" decoding="async">`;

/* ---- the levels: each is the band's own generator, so a level is as fair as the band it was written for */
export const LEVELS = ['Easy', 'Medium', 'Hard'];
export const LV_BAND = ['6-7', '8-10', '11-14'];
export const ownLevel = (ctx) => Math.max(0, LV_BAND.indexOf(ctx.band));
/* the level a start button asks for; a bare start (an old link, a key) plays the child's own */
export const levelOf = (arg, ctx) => (/^[012]$/.test(String(arg)) ? +arg : ownLevel(ctx));
export const starsOf = (share) => (share >= 0.9 ? 3 : share >= 0.65 ? 2 : share >= 0.35 ? 1 : 0);
/* a round is over: the level's best stars and score, the all-levels best the medals read, one play */
export function keepRound(d, lv, score, max) {
  const s = starsOf(max ? score / max : 0);
  d.stars = d.stars || [0, 0, 0]; d.top = d.top || [0, 0, 0];
  const newStars = s > d.stars[lv], newTop = score > d.top[lv] && d.top[lv] > 0;
  d.stars[lv] = Math.max(d.stars[lv], s); d.top[lv] = Math.max(d.top[lv], score);
  if (score > (d.best || 0)) d.best = score;
  return { stars: s, newStars, newTop };
}
export const starRow = (n, cls = '') => `<span class="gx-stars${cls ? ' ' + cls : ''}" role="img" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => `<i class="${i <= n ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.4l-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg></i>`).join('')}</span>`;

/* ---- your map: the countries got right in this game (the 195 only) */
export const MARKS = [10, 25, 50, 100, 150, 195];
export const gotCount = (d) => Object.keys((d && d.got) || {}).length;
export const nextMark = (n) => MARKS.find((m) => m > n) || 195;
export function collect(d, g, ...ccs) {
  d.got = d.got || {}; g.fresh = g.fresh || [];
  for (const cc of ccs) if (byCc[cc] && byCc[cc].quiz && !d.got[cc]) { d.got[cc] = 1; g.fresh.push(cc); }
}
const flag = (cc) => `<img src="flags/${cc.toLowerCase()}.svg" alt="" width="40" height="30" loading="lazy">`;
export function mapBlock(d, fresh = []) {
  const n = gotCount(d), m = nextMark(n), got = (d && d.got) || {};
  const fill = Object.fromEntries(Object.keys(got).map((c) => [c, 'kn'])); for (const c of fresh) fill[c] = 'kn new';
  return `<div class="gx-map-block"><div class="gx-mini" aria-hidden="true">${worldSVG({ key: 'gx-got', fill, grat: false, label: 'The countries you have got right in this game' })}</div>
    <div class="gx-map-t"><b>${n}<i> of 195</i></b><span>${n >= 195 ? 'the whole world' : `countries on your map · next mark ${m}`}</span>
      <span class="gx-meter" aria-hidden="true"><i style="width:${Math.min(100, (100 * n) / m).toFixed(1)}%"></i></span></div></div>`;
}

/* ---- once: true the first time a thing is on screen in this round, and never again */
export function once(g, key) { g.seen = g.seen || {}; if (g.seen[key]) return false; g.seen[key] = 1; return true; }
export const fresh = (g, key, cls = 'gx-in') => (once(g, key) ? ' ' + cls : '');

/* ---- the frame */
const X = '<button class="gx-x" data-act="gameX" aria-label="Close">' + ico('close') + '</button>';
export const readB = (sel, label) => readBtn(sel, label);
export function frame(id, { top = '', board = '', pal = false, ask = '', foot = '', sheet = '', cls = '', attr = '' }) {
  return `<div class="gx${cls ? ' ' + cls : ''}" data-g="${id}"${attr}>
    <header class="gx-top">${X}${top}</header>
    <div class="gx-ask">${ask}</div>
    <div class="gx-board${pal ? ' pal' : ''}">${pal ? hero(id, 'pal') : ''}${board}</div>
    <div class="gx-foot">${foot}</div>
    ${sheet}</div>`;
}
/* how far along: a block for every turn, coloured by how it went ('r' right · 'w' missed · 'n' now) */
export function progress(marks, label) {
  return `<div class="gx-prog" role="img" aria-label="${esc(label)}">${marks.map((m) => `<i class="${m}"></i>`).join('')}</div>`;
}
export const pill = (html, label = '', id = '') => `<span class="gx-pill"${id ? ` id="${id}"` : ''}${label ? ` aria-label="${esc(label)}"` : ''}>${html}</span>`;
export const prompt = (html, cls = '') => `<div class="gx-q${cls ? ' ' + cls : ''}"><p class="long-q" id="gm-q" aria-live="polite">${html}</p>${readBtn('#gm-q')}</div>`;
/* the answers: solid blocks, a coloured number, the whole block a target */
export function answers(id, opts, { done = false, state = () => '', html = (o) => `<span>${esc(o)}</span>`, val = (o) => o, act = 'pick', cls = '' } = {}) {
  return `<div class="gx-anss n${opts.length}${cls ? ' ' + cls : ''}">${opts.map((o, i) => `<button class="gx-ans opt ${state(o)}" id="gx-a${i}" data-act="lib" data-arg="${id}|${act}|${esc(val(o))}" ${done || /wrong|gone/.test(state(o)) ? 'disabled' : ''}><kbd>${i + 1}</kbd>${html(o)}</button>`).join('')}</div>`;
}
export const zoom = (key) => `<div class="gx-zoom" role="group" aria-label="Map"><button data-act="mapZoom" data-arg="${key}|in" aria-label="Zoom in">＋</button><button data-act="mapZoom" data-arg="${key}|out" aria-label="Zoom out">－</button><button data-act="mapZoom" data-arg="${key}|home" aria-label="Whole map">⟲</button></div>`;
/* what happened: up from the bottom, the verdict biggest, one button */
export function sheet({ ok, title, body = '', extra = '', next, label }) {
  return `<div class="gx-sheet gm-res ${ok ? 'ok' : 'no'}" role="status"><div class="gx-sheet-in"><div class="gx-sheet-t"><h2 class="fb ${ok ? 'good' : 'bad'}">${title}</h2>${body ? `<p>${body}</p>` : ''}${extra}</div>
    <button class="gx-btn" data-act="lib" data-arg="${next}">${label} <kbd>Enter</kbd></button></div></div>`;
}

/* ---- the first page: the character, the name, and the ways in as big solid blocks — a tap on one plays */
export function title(id, ctx, { promise, levels, daily = true, fmt = (x) => x, how = [], extra = '', map = true }) {
  const d = ctx.data || {}, own = ownLevel(ctx), st = d.stars || [0, 0, 0], today = todayResult(d), ui = ctx.ui || {};
  const play = levels ? levels.map((say, i) => `<button class="gx-lv l${i}${i === own ? ' own' : ''}" data-act="lib" data-arg="${id}|start|${i}"><span><b>${LEVELS[i]}</b><i>${say}</i></span>${starRow(st[i])}</button>`).join('') : '';
  const day = daily ? `<button class="gx-lv day" data-act="lib" data-arg="${id}|daily"><span><b>Today’s round</b><i>${today != null ? `you got ${fmt(today)}` : 'one for everyone, new tomorrow'}</i></span>${ico(today != null ? 'check' : 'sun')}</button>` : '';
  const steps = `<ol class="gm-how gx-how" id="gm-how" aria-label="How to play">${how.map((h, i) => `<li><b>${i + 1}</b><span>${h}</span></li>`).join('')}</ol>`;
  const showHow = ui.how || !(d.plays > 0);
  return `<div class="gx gx-title" data-g="${id}">
    <header class="gx-top">${X}<span></span><button class="gx-help${showHow ? ' on' : ''}" data-act="lib" data-arg="${id}|how" aria-expanded="${!!showHow}" aria-label="How to play">?</button></header>
    <div class="gx-door${showHow ? ' how' : ''}">
      <div class="gx-who">${hero(id, 'bob')}</div>
      ${showHow ? `<div class="gx-howbox">${steps}${readBtn('#gm-how', 'Read how to play')}</div>` : ''}
      <div class="gx-ways"><h1 class="gx-name">${esc(LOOK[id].name)}</h1><p class="gx-promise">${promise}</p>
        <div class="gx-lvs">${play}${extra}${day}</div>
        ${map && gotCount(d) ? mapBlock(d) : ''}</div>
    </div></div>`;
}
/* ---- the last page: the score is the biggest thing on it; then the stars, what is new on your map, and again */
export function end(id, ctx, { score, of = '', kicker = '', won = null, lines = [], again, next = null, body = '', map = true }) {
  const g = ctx.ui.g, d = ctx.data, neu = (g && g.fresh) || [];
  return `<div class="gx gx-end" data-g="${id}">
    <header class="gx-top">${X}<b class="gx-kick">${esc(kicker)}</b><span></span></header>
    <div class="gx-endin">
      ${hero(id, 'cheer')}
      ${won ? starRow(won.stars, 'big') : ''}
      <p class="gx-score"><b${typeof score === 'number' ? ` data-count="${score}"` : ''}>${typeof score === 'number' ? score.toLocaleString('en-US') : score}</b><span>${of}</span></p>
      ${won && won.newTop ? '<p class="gx-new">Your best yet on this level</p>' : ''}
      <div class="gx-end-go">${next ? `<button class="gx-btn" data-act="lib" data-arg="${next[0]}">${next[1]}</button>` : ''}<button class="gx-btn${next ? ' alt' : ''}" data-act="lib" data-arg="${again[0]}">${again[1]}</button></div>
      ${body}
      ${map && (gotCount(d) || neu.length) ? `<div class="gx-gain">${neu.length ? `<p><b>+${neu.length}</b> new on your map</p><div class="gx-flags">${neu.slice(0, 24).map((c, i) => `<span style="--i:${i}" title="${esc(byCc[c].name)}">${flag(c)}</span>`).join('')}</div>` : ''}${mapBlock(d, neu)}</div>` : ''}
      ${lines.filter(Boolean).length ? `<div class="gx-lines">${lines.filter(Boolean).map((l) => `<p>${l}</p>`).join('')}</div>` : ''}
    </div></div>`;
}
/* the next thing worth playing: up a level once this one is known (two stars), else again */
export function onward(id, lv, stars, daily) {
  if (!daily && stars >= 2 && lv < 2) return { next: [`${id}|start|${lv + 1}`, `Try ${LEVELS[lv + 1]}`], again: [`${id}|start|${lv}`, 'Play again'] };
  return { next: null, again: [`${id}|start|${lv}`, 'Play again'] };
}
/* "?" on the first page: the steps, shown until the first round is played and on asking after that */
export const howAct = (ctx) => { ctx.ui.how = !(ctx.ui.how || !(ctx.data.plays > 0)); };
