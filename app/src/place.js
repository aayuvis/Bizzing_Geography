/* place.js — finding a child's level (the owner, 28 Dec 2026: "There must be a placement test in the beginning with
   progressive hard questions to find the right level … and the level along with the age group should define where the
   kids start and their journey from there on").

   A ladder, not a quiz. The AGE says which rung to try first (levels.js START) and how high a first placement may reach
   (TOP: a six-year-old who knows a great deal still starts on a road they can read). The ANSWERS say everything else:
     · a level is KNOWN at three right before two are wrong — each question from a different stop of that level's own road;
     · known → a harder level (two up when nothing was missed), not known → an easier one;
     · it ends when a known level sits right under one that is not: the child starts on the first level they do not know.
   Never more than MAX questions; most children see about ten.

   What was missed on the way, on levels below the start, is kept as GAPS: up to three stops the journey visits first
   (next.js). Nothing here pays coins, moves the rank, passes a stop or finishes a level — it is a measurement. */
import { LEVELS, START, firstLevel } from './levels.js';
import { byId, drill, newSeen } from './stops.js';
import { shuffle, rnd } from './rand.js';

export const TOP = { '6-7': 4, '8-10': 7, '11-14': 10 };
export const MAX = 16, KNOW = 3, MISS = 2, GAPS = 3;
const levelAt = (n) => LEVELS[n - 1];
const onRoad = (n, stop) => levelAt(n).steps.some((s) => s.stop === stop);   // the road itself comes back to it: not a gap

/* `from`: the level a child already has. Looking again can only move them up (a grown-up can move the level either way). */
export function newPlace(band, from = 0) {
  const at = from || START[band] || 3;
  return { due: true, top: Math.max(TOP[band] || 10, Math.min(LEVELS.length, from + 1)), lo: from ? from - 1 : 0, hi: 0, at, r: 0, w: 0, res: [], again: !!from };
}

/* the next question: choosing or a tap on the map, from a stop of this level not asked yet — the ones this level is the first to teach, first */
export function placeQuestion(P, r = rnd, seen = newSeen()) {
  const used = new Set(P.res.map((x) => x.stop)), here = new Set(P.res.filter((x) => x.lv === P.at).map((x) => x.stop));
  const rank = (s) => (here.has(s.stop) ? 4 : 0) + (used.has(s.stop) ? 2 : 0) + (firstLevel(s.stop) === P.at ? 0 : 1);
  for (const s of shuffle(levelAt(P.at).steps, r).sort((a, b) => rank(a) - rank(b))) {
    const q = drill(byId[s.stop], s.lv, 8, r, newSeen()).find((x) => seen.fits(x) && (x.kind === 'map' || (x.kind === 'mc' && x.opts.length >= 3)));
    if (q) return { ...q, from: byId[s.stop].title };
  }
  return null;
}

/* one answer in; P moves on, and P.due turns false when the level is found */
export function placeAnswer(P, stop, right) {
  P.res.push({ lv: P.at, stop, ok: right ? 1 : 0 });
  if (right) P.r++; else P.w++;
  if (P.r < KNOW && P.w < MISS) return P.res.length >= MAX ? settle(P) : P;
  const clean = P.w === 0;
  if (P.r >= KNOW) P.lo = P.at; else P.hi = P.at;
  P.r = P.w = 0;
  const end = P.hi || P.top;                               // the top level is never asked: knowing the one below it is what opens it
  if (end - P.lo <= 1 || P.res.length >= MAX) return settle(P);
  P.at = P.hi ? (P.lo ? Math.floor((P.lo + P.hi) / 2) : Math.max(1, P.hi - 2)) : Math.min(P.top - 1, P.lo + (clean ? 2 : 1));
  return P;
}
function settle(P) {
  P.due = false; P.level = Math.min(P.top, P.lo + 1);
  P.gaps = [...new Set(P.res.filter((x) => !x.ok && x.lv < P.level && !onRoad(P.level, x.stop)).sort((a, b) => a.lv - b.lv).map((x) => x.stop))].slice(0, GAPS);
  return P;
}

/* the child's record once the level is found: where they start, and the gaps to close first */
export function placeKid(k, P, day, before = []) {
  if (!P.again || P.level > k.road.level) k.road.level = P.level;
  k.road.place = { day, level: P.level, n: P.res.length, right: P.res.filter((x) => x.ok).length, gaps: [...new Set([...(before || []), ...P.gaps])] };
  return k.road.level;
}
export const placing = (k) => !!(k.road.place && k.road.place.due);
/* the gaps on the way to this level (a grown-up may move the level), and the ones still open: a gap closes when its stop is passed, like any other */
export const gapsAll = (k) => ((k.road.place || {}).gaps || []).filter((id) => byId[id] && firstLevel(id) < k.road.level && !onRoad(k.road.level, id));
export const gapsOf = (k) => gapsAll(k).filter((id) => !(((k.stops || {})[id] || {}).stars >= 2));
