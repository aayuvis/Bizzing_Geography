/* place.mjs — the ladder that finds a child's level: simulated children, on real questions. */
import { newPlace, placeQuestion, placeAnswer, placeKid, gapsOf, placing, TOP, MAX, GAPS } from '../src/place.js';
import { LEVELS, START } from '../src/levels.js';
import { newKid, passLevel, road, stopOpen } from '../src/model.js';
import { nextStep, nextStopId, homeExpedition } from '../src/next.js';
import { newSeen, remember, correct, byId } from '../src/stops.js';
import { EXPEDITIONS } from '../src/data/expeditions.js';
import { seeded } from '../src/rand.js';
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.error('✗ ' + m); } };
/* a child who truly knows levels up to `knows`; above it they guess (slip and guess rates as given) */
function sit(band, knows, r, { slip = 0, guess = 0, from = 0 } = {}) {
  const P = newPlace(band, from), seen = newSeen(), qs = [];
  while (P.due) { const q = placeQuestion(P, r, seen); if (!q) { ok(false, `no question at level ${P.at}`); break; } remember(seen, q); qs.push({ q, lv: P.at });
    placeAnswer(P, q.stop, P.at <= knows ? r() >= slip : r() < guess); }
  return { P, qs };
}
for (const band of Object.keys(START)) for (let knows = 0; knows <= 10; knows++) for (let s = 0; s < 12; s++) {
  const { P, qs } = sit(band, knows, seeded(`${band}${knows}${s}`)), want = Math.min(TOP[band], knows + 1);
  ok(P.level === want, `${band} who knows ${knows} levels starts on ${want} (got ${P.level})`);
  ok(qs.length <= MAX, `${band}/${knows}: ${qs.length} questions, never more than ${MAX}`);
  ok(qs[0].lv === START[band], 'the age says which level is tried first');
  ok(qs.every(({ q, lv }) => LEVELS[lv - 1].steps.some((x) => x.stop === q.stop) && (q.kind === 'map' || q.opts.length >= 3)), 'every question is from that level’s own road, and never a coin toss');
  for (const lv of new Set(qs.map((x) => x.lv))) { const here = qs.filter((x) => x.lv === lv); ok(new Set(here.map((x) => x.q.stop)).size === here.length, 'each question of a level is from a different stop'); }
  let up = true; for (let i = 1; i < qs.length; i++) if (qs[i].lv < qs[i - 1].lv && qs[i - 1].lv <= knows) up = false; ok(up, 'a level known is never followed by an easier one');
  ok(P.gaps.length <= GAPS, 'at most three gaps');
}
/* a real child slips and guesses: 1 in 10 slips, 1 in 4 lucky */
{ let near = 0, tot = 0, len = 0; for (const band of Object.keys(START)) for (let knows = 0; knows < TOP[band]; knows++) for (let s = 0; s < 150; s++) { const { P, qs } = sit(band, knows, seeded(`n${band}${knows}${s}`), { slip: 0.1, guess: 0.25 }); tot++; len += qs.length; if (Math.abs(P.level - Math.min(TOP[band], knows + 1)) <= 1) near++; }
  console.log(`  with slips and guesses: within one level ${(100 * near / tot).toFixed(0)}%, ${(len / tot).toFixed(1)} questions on average`); ok(near / tot > 0.85, 'a child who slips and guesses still lands within one level'); }
/* a skipped question is wrong, whatever it asks */
{ const P = newPlace('8-10'), q = placeQuestion(P); ok(!correct(q, ''), '“I don’t know this yet” is never right'); }
/* the journey from there */
{ const k = newKid('Ahana', '8-10', 'compowl'), P = newPlace('8-10'); k.road.place = P;
  ok(placing(k) && nextStep(k).act === 'findLevel', 'until the level is found, finding it is the next step');
  let miss = null; while (P.due) { const q = placeQuestion(P); const right = P.at < 6 && !(P.at === 3 && !miss && !LEVELS[5].steps.some((x) => x.stop === q.stop)); if (!right && P.at === 3) miss = q.stop; placeAnswer(P, q.stop, right); }
  placeKid(k, P, '2026-12-28');
  ok(k.road.level === 6 && gapsOf(k).join() === miss, `placed on Level 6 with the one stop missed below it as a gap (${k.road.level}, ${gapsOf(k)})`);
  ok(nextStep(k).arg === miss && nextStopId(k) === miss && stopOpen({ parent: {} }, k, miss), 'the gap is the first stop, and it is open');
  k.stops[miss] = { stars: 2, lv: {} }; ok(!gapsOf(k).length && nextStep(k).arg === LEVELS[5].steps[0].stop, 'passed, the road of the level found begins');
  ok(!k.road.finished.length && k.xp === 0 && Object.keys(k.stops).length === 1, 'a placement finishes no level, earns no rank and passes no stop');
  const e = homeExpedition(k); ok(e.ages[0] <= 10 && 10 <= e.ages[1], 'the expedition follows the level, inside the child’s age'); }
{ let back = 0; for (let s = 0; s < 200; s++) { const { P } = sit('8-10', 5, seeded('g' + s), { slip: 0.2 }); if (P.gaps.some((g) => LEVELS[P.level - 1].steps.some((x) => x.stop === g))) back++; } ok(!back, 'a stop the road itself comes back to is never also a gap'); }
/* looking again: only up */
{ const k = newKid('Rev', '8-10', 'compowl'); passLevel(k); passLevel(k); const at = k.road.level;
  let { P } = sit('8-10', 0, seeded('again'), { from: at }); placeKid(k, P, 'd'); ok(k.road.level === at && P.res.length === 2, 'looking again never moves a child down');
  ({ P } = sit('8-10', 6, seeded('again2'), { from: at })); placeKid(k, P, 'd'); ok(k.road.level === 7, 'and moves up as far as the answers go'); }
{ const k = newKid('Old', '6-7', 'compowl'); ok(nextStep(k).act !== 'findLevel', 'a child from before the placement carries on where they were'); }
ok(road(newKid('x', '11-14', 'compowl')).L.n === START['11-14'], 'bands unchanged');
console.log(fails ? `✗ place: ${fails} failed` : `✓ place: ${n} checks`); process.exit(fails ? 1 : 0);
