/* capset.mjs — a capitals stop teaches EVERY capital of its continent, not ten (the owner, 24 Dec 2026). */
import { newKid, scoreRun, stopRec } from '../src/model.js';
import { capState, nextSet, setQuestions, capRecord, isCap } from '../src/capset.js';
import { capitalGroup, givesAway } from '../src/chapters/capitals.js';
import { vary, qKey, STOPS } from '../src/stops.js';
import { known } from '../src/library/capitals.js';
import { QUIZ } from '../src/geo.js';
import { seeded } from '../src/rand.js';
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.error('✗ ' + m); } };
const CAPS = STOPS.filter((s) => isCap(s.id)).map((s) => s.id), all = new Set();
ok(CAPS.length === 5 && !isCap('flags'), 'five capitals stops');
for (const id of CAPS) {
  const k = newKid('A', '8-10'), total = capState(k, id).ask.length, r = seeded(id); let rounds = 0; const met = new Set();
  capitalGroup(id).forEach((c) => all.add(c.cc));
  while (!capState(k, id).all && rounds < 20) {
    const set = nextSet(k, id), qs = vary(setQuestions(id, 1 + (rounds % 3), set, r), r, 0.3); rounds++;
    ok(qs.length === set.length && new Set(qs.map((q) => q.cap)).size === set.length && qs.every((q) => set.some((c) => c.cc === q.cap)), `${id}: the ten shown are the ten asked, once each`);
    ok(new Set(qs.map(qKey)).size === qs.length, `${id}: no question twice`);
    ok(set.filter((c) => !met.has(c.cc)).length === Math.min(set.length, total - met.size), `${id}: a set is all new, until fewer than ten are left`);
    ok(qs.every((q) => { const c = QUIZ.find((x) => x.cc === q.cap); return q.kind === 'map' ? q.ok.includes(c.cc) : q.ans === c.name || c.cap.includes(q.ans); }), `${id}: each question is about its own capital`);
    qs.forEach((q) => { met.add(q.cap); capRecord(k, q.cap, true, '2026-01-01'); });
  }
  ok(rounds === Math.ceil(total / 10) && met.size === total, `${id}: every one of ${total} capitals asked in ${rounds} rounds`);
  ok(capState(k, id).ask.length + capState(k, id).same.length === capitalGroup(id).length && capState(k, id).same.every(givesAway), `${id}: asked and shown-only make the whole continent`);
}
ok(all.size === 195, `the five stops hold all 195 countries (${all.size})`);
{ const k = newKid('B', '8-10'), a = nextSet(k, 'cap-asia'); a.forEach((c, i) => capRecord(k, c.cc, i !== 3, '2026-01-01'));
  ok(nextSet(k, 'cap-asia')[0].cc === a[3].cc, 'a missed capital leads the next set'); ok(capState(k, 'cap-asia').got.length === 9, 'only right answers count');
  capRecord(k, a[3].cc, true, '2026-01-01'); ok(capState(k, 'cap-asia').got.length === 10, 'a miss can be won back the same day'); capRecord(k, a[3].cc, true, '2026-01-01');
  ok(!known(k.lib.capitals, a[3].cc), 'but “known” still needs another day'); capRecord(k, a[0].cc, true, '2026-01-02'); ok(known(k.lib.capitals, a[0].cc), 'the stop and Country Capitals keep one record'); }
{ const k = newKid('C', '8-10'); ok(scoreRun(k, 'cap-asia', 1, 10, 10, Date.now(), false).stars === 2 && stopRec(k, 'cap-asia').lv[1], 'ten right passes the stop, but the third star waits');
  ok(scoreRun(k, 'cap-asia', 1, 45, 45, Date.now(), true).stars === 3, 'the whole continent earns it');
  k.stops['cap-africa'] = { stars: 3, best: 90, learned: false, runs: 1, lv: { 1: true } }; ok(scoreRun(k, 'cap-africa', 1, 10, 10, Date.now(), false).stars === 3, 'a star already won is never taken'); }
console.log(`${fails ? '✗' : '✓'} capset: ${n} checks`); process.exit(fails ? 1 : 0);
