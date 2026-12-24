/* swipe.mjs — the swipe cards' rules (swipe.js), over many days, bands and levels, with the real feed. */
import { newHousehold, newKid } from '../src/model.js';
import { deal, answer, turn, options, rec, about, asks, pictureOf, ROUND, ROUNDS } from '../src/swipe.js';
import { INDEX } from '../src/data/feed/index.js';
import { weekOf } from '../src/simple.js';
import { R } from '../src/runtime.js';
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.error('✗ ' + m); } };
const CARDS = {}; for (const g of [...new Set(INDEX.map((x) => x.g))]) Object.assign(CARDS, (await import(`../src/data/feed/g-${g}.js`)).CARDS);
const by = new Map(INDEX.map((x) => [x.id, x]));
for (const [band, lv] of [['6-7', 1], ['6-7', 2], ['8-10', 3], ['8-10', 5], ['11-14', 6], ['11-14', 10]]) {
  const h = newHousehold(), k = newKid('A', band); h.kids.push(k); h.active = k.id; R.h = h; k.road.level = lv; const seen = new Set();
  for (let r = 0; r < ROUNDS; r++) {
    const S = deal(h, k, INDEX), its = S.cards.map((x) => by.get(x.id)); k.swipe.end = false;
    ok(its.length === ROUND, `${band} L${lv} round ${r + 1}: twelve cards (${its.length})`);
    ok(new Set(its.map(about)).size === ROUND, `${band} L${lv} round ${r + 1}: no two about one thing`);
    ok(its.every((x) => !seen.has(x.id)), `${band} L${lv} round ${r + 1}: nothing dealt twice in a day`); its.forEach((x) => seen.add(x.id));
    ok(its.every((x) => !x.bands || x.bands.includes(band)), `${band} L${lv}: every card is for this age`);
    ok(its.every((x) => asks(x) === !!CARDS[x.id].play && (CARDS[x.id].play || CARDS[x.id].body)), `${band} L${lv}: a question asks, a card to read says`);
    ok(its.filter(asks).length >= 7 && its.filter((x) => !asks(x)).length >= 2, `${band} L${lv} round ${r + 1}: things to read and things to answer`);
    for (let i = 0; i < ROUND; i++) turn(k, 1);
    ok(k.swipe.r === r + 1, 'a round ends once');
  }
  ok(deal(h, k, INDEX).r === ROUNDS && k.swipe.n === 48, `${band}: four rounds a day, then no more`);
}
/* the right answer moves about, is marked on the right option, pays once; a miss comes back after three days and not before */
{ const slot = [0, 0, 0, 0]; let k0 = 0; for (const c of Object.values(CARDS)) if (c.play) { const o = options(c); if (o.length === 4) slot[o.findIndex((x) => x.ok)]++; if (o.filter((x) => x.ok).length !== 1 || o.find((x) => x.ok).t !== c.play.opts[0]) k0++; }
  ok(!k0, 'one right option, the feed’s own'); const all = slot.reduce((a, x) => a + x, 0); ok(slot.every((x) => x / all > 0.22 && x / all < 0.28), `no favourite place for the answer (${slot})`);
  const h = newHousehold(), k = newKid('B', '8-10'); h.kids.push(k); h.active = k.id; R.h = h; const d0 = new Date(); deal(h, k, INDEX);
  const c = CARDS[k.swipe.cards[0].id], good = options(c).findIndex((o) => o.ok), a = answer(k, CARDS, good); ok(a.right && a.pay && answer(k, CARDS, 0) === null, 'right pays one coin, and a card is answered once');
  turn(k, 1); const at = k.swipe.cards.findIndex((x, i) => i > 0 && CARDS[x.id].play); k.swipe.at = at; const m = k.swipe.cards[at].id, bad = options(CARDS[m]).findIndex((o) => !o.ok); ok(!answer(k, CARDS, bad).right && k.swipe.miss[m], 'a miss is put by');
  /* a card this child would not be dealt today for any other reason */
  k.feed.seen = {}; k.swipe.d = 'x'; k.swipe.miss = {}; const plain = new Set(deal(h, k, INDEX).cards.map((x) => x.id)), far = INDEX.filter((x) => x.kind === 'city' && x.bands.includes('8-10') && !plain.has(x.id)).pop().id;
  const back = (days) => { const d = new Date(d0); d.setDate(d.getDate() - days); const p = (v) => String(v).padStart(2, '0'); k.swipe.miss = { [far]: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }; k.feed.seen = {}; k.swipe.d = 'x'; return deal(h, k, INDEX).cards.some((x) => x.id === far); };
  ok(back(3), 'dealt again after three days'); ok(!back(2), 'and not before');
  /* and its map never says the answer first */
  const leak = Object.values(CARDS).filter((x) => x.play && /class="ct[^"]*hl/.test(pictureOf(x, false))).length; ok(!leak, `no question shows its country lit before it is answered (${leak})`); }
/* the week: Monday first, nothing for a day to come */
{ const w = weekOf({ days: { '2026-12-21': { ok: 4 }, '2026-12-24': { ok: 7 }, '2026-12-20': { ok: 99 } } }, new Date(2026, 11, 24, 12)); ok(w.at === 3 && w.v.join() === '4,0,0,7,0,0,0', `the week is Monday to today (${w.v})`); }
console.log(`${fails ? '✗' : '✓'} swipe: ${n} checks`); process.exit(fails ? 1 : 0);
