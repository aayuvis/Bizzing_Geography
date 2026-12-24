/* swipe.js — SWIPE CARDS (Bizzing Bee's, the owner 24 Dec 2026: "No rings in Bizzing Bee. Cards are there. The today page is
   dynamic"). Today opens on a pile of twelve: a thing to read, then two to answer. Loaded on demand with the feed's own index.

   NOTHING IS WRITTEN FOR IT. Every card is one of My Feed's (cut from the corpus by tools/build-feed.mjs and held to it by
   test/feed.mjs), ranked for this child by the family's engine (feed.js feedOpts). The day's first card is the place of the hour.
     · a round is twelve and then it ends; four rounds a day; left half way, it opens where it was left;
     · no two cards of a round are about one country or one stop, so no card can answer another;
     · choosing is not learning: no card moves a star, a rank or a capital's record. A right answer counts among the day's
       right answers and pays one coin, once a card for ever (the feed's own `paid`); a missed one comes back after three days;
     · a question's picture never shows its answer: the map with the country lit is drawn only once it is answered.
   Kept in k.swipe: { d, r rounds done, n cards today, at, cards: [{ id, g, a, r, done, art }], miss: { id: day } }. */
import { feedFor } from './bizzing-feed.js';
import { feedOpts, feedRec } from './feed.js';
import { seeded, shuffle, dayKey } from './rand.js';
import { esc } from './ui.js';
import { ico } from './icons.js';
import { shelly } from './mascot.js';
import { worldSVG, viewOfCountry, hasShape } from './map.js';
import { byCc } from './geo.js';
import { todaysCard, readBtn } from './views.js';
import { weekHTML } from './simple.js';

export const ROUND = 12, ROUNDS = 4, BACK = 3;
/* cards that are doors, not things to know, stay in My Feed */
const READ = new Set(['idea', 'why', 'word', 'example', 'country', 'contfact', 'continent', 'ocean', 'state', 'island', 'neighbours', 'story']);
const DOOR = new Set(['world', 'stop', 'exp', 'rank']);
const day = (d) => Math.floor(new Date(d + 'T12:00').getTime() / 864e5);
export const ccOf = (c) => ((c.topics || []).find((t) => t.startsWith('cc:')) || '').slice(3);
export const about = (it) => ccOf(it) || (it.topics || []).find((t) => /^(stop|dict|world):/.test(t)) || it.kind;
export const asks = (it) => !DOOR.has(it.kind) && !READ.has(it.kind);

export function rec(k, d = dayKey()) {
  const S = k.swipe || (k.swipe = {}); S.miss = S.miss || {};
  if (S.d !== d) { S.d = d; S.r = 0; S.n = 0; S.at = 0; S.cards = []; }
  return S;
}
/* a round: read, ask, ask — four times */
export function deal(h, k, index, now = Date.now()) {
  const S = rec(k); if (S.r >= ROUNDS) return S;
  const o = feedOpts(h, k, index, now), f = feedRec(k), by = new Map(index.map((x) => [x.id, x]));
  const used = new Set(), kinds = {}, out = [], today = day(S.d);
  const take = (it) => { used.add(about(it)); kinds[it.kind] = (kinds[it.kind] || 0) + 1; out.push(it); };
  const fits = (it, cap) => it && !out.includes(it) && !used.has(about(it)) && (kinds[it.kind] || 0) < cap && f.seen[it.id] !== o._today;
  const ranked = feedFor({ ...o, limit: 600, maxKind: 99, maxWhy: 999, maxPlay: 999 }).map((x) => by.get(x.id)).filter((it) => it && !DOOR.has(it.kind));
  const due = Object.keys(S.miss).filter((id) => today - day(S.miss[id]) >= BACK).map((id) => by.get(id)).filter((it) => it && (!it.bands || it.bands.includes(k.band)));
  const pc = by.get('p-' + todaysCard(new Date(now)).id);
  if (S.r === 0 && pc && (!pc.bands || pc.bands.includes(k.band))) take(pc);
  for (let i = out.length; i < ROUND; i++) {
    const want = i % 3 === 0 && (i > 0 || S.r > 0) ? (it) => !asks(it) : asks;
    const it = (want === asks && due.find((x) => fits(x, 3))) || ranked.find((x) => want(x) && fits(x, 2)) || ranked.find((x) => want(x) && fits(x, 4)) || ranked.find((x) => fits(x, 12));
    if (it) take(it);
  }
  S.cards = out.map((it) => ({ id: it.id, g: it.g })); S.at = 0; S.end = false;
  for (const it of out) f.seen[it.id] = o._today;
  return S;
}
/* the feed keeps the right answer first; a card shows them in an order of its own, the same every time it is drawn */
export const options = (c) => shuffle(c.play.opts.map((t, i) => ({ t, ok: i === 0 })), seeded('sw' + c.id));
/* an answer: kept on the card, the day's count moved, a miss put by for three days. Returns { right, pay } or null */
export function answer(k, cards, i) {
  const S = rec(k), x = S.cards[S.at], c = x && cards[x.id]; if (!c || !c.play || x.a != null) return null;
  const o = options(c)[i]; if (!o) return null;
  x.a = i; x.r = o.ok ? 1 : 0; const f = feedRec(k), pay = o.ok && !f.paid[c.id];
  if (pay) f.paid[c.id] = Date.now();
  if (o.ok) delete S.miss[c.id]; else S.miss[c.id] = S.d;
  return { right: o.ok, pay };
}
/* one card on (or back). True when the round has just ended */
export function turn(k, d) {
  const S = rec(k); if (!S.cards.length) return false;
  if (d < 0) { S.at = Math.max(0, S.at - 1); return false; }
  if (S.at >= S.cards.length) return false;
  if (!S.cards[S.at].done) { S.cards[S.at].done = 1; S.n++; }
  S.at++; if (S.at < S.cards.length || S.end) return false;
  S.end = true; S.r++; return true;
}

/* ------------------------------------------------------------------ what is drawn */
const WORLD_ART = { dict: 'lib-dictionary', 'tool:states': 'lib-states', 'tool:capitals': 'lib-capitals', 'tool:explorer': 'lib-explorer' };
export function pictureOf(c, done) {
  const cc = ccOf(c), A = byCc[cc];
  /* the country itself, on the map — on a card to read, or once the question is answered */
  if (A && hasShape(cc) && (!c.play || done) && !/\/(pc|st|w)-/.test(c.art || '')) {
    const v = viewOfCountry(cc, 1.1), grow = Math.max(v[2], v[3] * 2, 70), w = grow, h = grow / 2;
    return `<div class="sw-art sw-map">${worldSVG({ key: 'sw-' + c.id, view: [v[0] + v[2] / 2 - w / 2, v[1] + v[3] / 2 - h / 2, w, h], fill: { [cc]: 'hl' }, grat: false, label: `${A.name} on the map` })}</div>`;
  }
  if (c.art && c.art.startsWith('flags/')) return `<div class="sw-art sw-flag"><img src="${esc(c.art)}" alt=""></div>`;
  const t = c.topics || [], w = t.find((x) => x.startsWith('world:')), k = t.some((x) => x.startsWith('dict:')) ? 'dict' : t.find((x) => WORLD_ART[x]);
  return `<img class="sw-art" src="${esc(c.art || `art/${w ? 'w-' + w.slice(6) : WORLD_ART[k] || 'w-continents'}.webp`)}" alt="">`;
}
export function bar(k) {
  const S = rec(k), n = S.cards.length;
  return `<div class="sw-edge" role="progressbar" aria-label="Cards" aria-valuemin="0" aria-valuemax="${n || ROUND}" aria-valuenow="${Math.min(S.at + 1, n)}">${S.cards.map((x, i) => `<i class="${x.a != null ? (x.r ? 'ok' : 'no') : x.done ? 'seen' : ''}${i === S.at ? ' at' : ''}"></i>`).join('')}</div>`;
}
function face(c, x) {
  const done = x.a != null, hour = c.kind === 'where', tag = hour ? `${c.id === 'p-' + todaysCard().id ? 'Place of the hour' : 'Where on Earth?'} · a painting, not a photo` : (c.badge && c.badge.label) || '';
  const inner = c.play
    ? `<p class="sw-tag">${esc(tag)}</p>${done ? `<p class="sw-yes" role="status">${x.r ? 'Yes!' : 'Not this time'}</p>` : ''}
       <h2 class="sw-q" id="sw-text">${esc(c.play.q)}</h2>
       <div class="sw-list" role="group" aria-label="Answers">${options(c).map((o, i) => `<button class="sw-o${done ? (o.ok ? ' ok' : i === x.a ? ' no' : ' dim') : ''}" data-act="swPick" data-arg="${i}"${done ? ' disabled' : ''}><span>${esc(o.t)}</span>${done && o.ok ? ico('check') : ''}</button>`).join('')}</div>
       ${done && c.play.after ? `<p class="sw-b sw-after">${esc(c.play.after)}</p>` : ''}`
    : `<p class="sw-tag">${esc(tag)}</p><h2 class="sw-h" id="sw-text">${esc(c.title)}</h2><p class="sw-b">${esc(c.body)}</p>${c.source ? `<p class="sw-src">${esc(c.source)}</p>` : ''}`;
  return `<article class="sw-card sw-top${done ? (x.r ? ' yes' : ' oops') : ''}" data-k="${c.kind}" data-id="${esc(c.id)}">${pictureOf(c, done)}<div class="sw-in-c">${inner}</div>
    <div class="sw-foot">${readBtn('.sw-in-c')}<button class="gs-btn${c.play && !done ? '' : ' main'} sw-next" data-act="swNext">${c.play && !done ? 'Skip' : 'Next'}</button></div></article>`;
}
export function view(k, cards) {
  const S = rec(k), x = S.cards[S.at], under = Math.min(2, S.cards.length - S.at - 1);
  if (!x) return fin(k, S, cards);
  return `<section class="sw">${under > 1 ? '<div class="sw-card sw-under2" aria-hidden="true"></div>' : ''}${under > 0 ? '<div class="sw-card sw-under" aria-hidden="true"></div>' : ''}${face(cards[x.id], x)}</section>`;
}
function fin(k, S, cards) {
  const q = S.cards.filter((x) => x.a != null), right = q.filter((x) => x.r).length, miss = q.filter((x) => !x.r).map((x) => cards[x.id]).filter(Boolean), more = S.r < ROUNDS;
  const ten = !(k.ten && k.ten.d === S.d && k.ten.done);
  return `<section class="sw"><article class="sw-card sw-top sw-fin"><div class="sw-in-c">${shelly(right * 2 >= q.length ? 'cheer' : 'wave', 96)}
      <p class="sw-big">${right}</p><p class="sw-b">of ${q.length} right</p>
      ${miss.length ? `<p class="sw-tag">Back in three days</p><div class="gs-chips">${miss.slice(0, 5).map((c) => `<span class="gs-chip">${esc(c.play.opts[0])}</span>`).join('')}</div>` : ''}
      ${weekHTML(k)}</div>
    <div class="sw-foot">${more ? `<button class="gs-btn" data-act="swMore">12 more</button>` : ''}<button class="gs-btn main sw-next" data-act="${ten ? 'ten' : 'simpleBack'}">${ten ? 'Today’s ten' : 'Done'}</button></div></article></section>`;
}
/* a card never scrolls and never cuts: the picture gives way first, then the gaps, then the letters (never under 14px) */
export function fit() {
  const el = document.querySelector('.sw-top'), b = el && el.querySelector('.sw-in-c'); if (!b) return;
  const over = () => b.scrollHeight > b.clientHeight + 1; el.classList.remove('sw-tight', 'sw-snug', 'sw-noart'); b.style.fontSize = '';
  for (const c of ['sw-tight', 'sw-snug', 'sw-noart']) if (over()) el.classList.add(c);
  for (let s = 17; over() && s >= 14; s -= 0.5) b.style.fontSize = s + 'px';
}
export function selftest(h, k, index, cards) {
  const errs = [], S = deal(h, k, index);
  if (S.cards.length !== ROUND) errs.push(`a round is ${S.cards.length}, not ${ROUND}`);
  for (const x of S.cards) if (!cards[x.id]) errs.push('no words for ' + x.id);
  return errs;
}
