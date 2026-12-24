/* capset.js — a continent's capitals, ALL of them (the owner, 24 Dec 2026: "If I am practicing capitals of Asia I should learn
   all capitals, no? Not just 10"). A capitals stop used to draw ten at random from the famous few, for ever. Now it works
   through the whole continent, ten at a time: the next ten are shown, then exactly those ten are asked, and a capital counts
   once it has been answered right. The record is Country Capitals' own (k.lib.capitals.box), so the stop, the shelf, the
   5-minute trip and the mistakes deck all move one count.

   A capital that carries its country's name (Kuwait City, Singapore) would answer its own question, so it is shown and never asked. */
import { capitalGroup, capitalOne, givesAway } from './chapters/capitals.js';
import { FAMOUS } from './chapters/kit.js';
import { shuffle, rnd } from './rand.js';
import { record } from './library/capitals.js';

export const SET = 10;
export const isCap = (stop) => !!capitalGroup(stop);
const box = (k) => ((k.lib || {}).capitals || {}).box || {}, last = (k) => ((k.lib || {}).capitals || {}).last || {};
export function capState(k, stop) {
  const list = capitalGroup(stop), ask = list.filter((c) => !givesAway(c)), same = list.filter(givesAway), B = box(k);
  const got = ask.filter((c) => (B[c.cc] || 0) >= 1);
  return { list, ask, same, got, all: got.length === ask.length };
}
/* the next ten: missed ones first, then new ones (the famous, then the largest), then — once all are met — the ones
   known least, longest ago */
export function nextSet(k, stop, n = SET) {
  const B = box(k), L = last(k), { ask } = capState(k, stop);
  const rank = (c) => ((B[c.cc] || 0) >= 1 ? 3 : L[c.cc] ? 0 : FAMOUS.has(c.cc) ? 1 : 2);
  return ask.slice().sort((a, b) => rank(a) - rank(b)
    || (rank(a) === 3 ? (B[a.cc] || 0) - (B[b.cc] || 0) || String(L[a.cc] || '').localeCompare(String(L[b.cc] || '')) : 0) || b.area - a.area).slice(0, n);
}
/* one question for each capital in the set, in a shuffled order; the deeper levels also ask it backwards */
export const setQuestions = (stop, lv, set, r = rnd) => shuffle(set, r).map((c) => ({ ...capitalOne(r, c, capitalGroup(stop), lv), stop, lv }));
/* an answered capital, wherever it was asked (Country Capitals' own rule: right on a new day climbs a box, a miss drops one) */
export function capRecord(k, cc, right, day) { k.lib = k.lib || {}; record(k.lib.capitals || (k.lib.capitals = {}), cc, right, day); }
