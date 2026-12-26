/* Where on Earth? — look at a place, pin where in the world you think it is. The
   score is the distance; the reason is shown after.

   One journey, two kinds of card, mixed in every round:
   · REAL PHOTOS — freely licensed pictures from Wikimedia Commons, each looked at before it was kept and
     STORED IN THE APP (data/photos.js, public/photos/; tools/photos). The photographer is named with the answer.
   · PAINTED POSTCARDS — 42 paintings (tools/art/gen.py), labelled "a painting, not a photo".
   NO GOOGLE: the Maps Platform terms (3.2.1) forbid Street View in anything directed to children, so it was
   taken out on 26 Dec 2026 and must not come back. This game asks nobody for anything (test/photos.mjs).

   Never the device's location. Scoring is by distance only — it rewards
   reading the picture, and there is nothing to buy, spin or win back. */
import { ico } from '../icons.js';
import { POSTCARDS, postcardById } from '../data/postcards.js';
import { PHOTOS } from '../data/photos.js';
import { worldSVG, viewFor, nearCountry, countryAt } from '../map.js';
import { title, end, collect, howAct } from '../games/stage.js';
import { haversine, fmtKm, byCc, capOf, hemiNS, hemiEW } from '../geo.js';
import { FAMOUS } from '../chapters/kit.js';
import { seeded, shuffle, dayKey } from '../rand.js';
import { PIN_PATH } from '../rewards.js';

import { GEOGUESS } from './meta.js';
export const TOOL = GEOGUESS;

const ROUND = 5;
export const FREE = /^(CC0|Public domain|CC BY(-SA)? [234]\.0)/;
/* 5,000 for a perfect tap, halving about every 1,400 km. */
/* "1 point", "2 points": the audit found "1 points" on a results card */
export const pts = (n) => `${n.toLocaleString('en-US')} ${n === 1 ? 'point' : 'points'}`;
export const points = (km) => Math.round(5000 * Math.exp(-km / 2000));
const BANDS = ['6-7', '8-10', '11-14'];
const bandOK = (p, band) => BANDS.indexOf(p.band) <= BANDS.indexOf(band);
const placeById = Object.fromEntries(PHOTOS.map((p) => [p.id, p]));

/* The photo deck for a child: well-known countries for the youngest, everything from 8. */
export function photoPool(band) {
  const pool = band === '6-7' ? PHOTOS.filter((p) => FAMOUS.has(p.cc)) : PHOTOS;
  return pool.length >= 20 ? pool : PHOTOS;
}
/* a round's worth of photos, every one of a different country */
export function pickPhotos(band, r, not = new Set()) {
  const out = [], cc = new Set(not);
  for (const p of shuffle(photoPool(band), r)) { if (cc.has(p.cc)) continue; cc.add(p.cc); out.push(p.id); if (out.length >= ROUND) break; }
  return out;
}

/* ONE journey: three real photos and two paintings, five different countries.
   Today's place is one card for everyone, chosen by the date. */
export const PHOTOS_PER_ROUND = 3;
export function buildRound(band, r, daily = false) {
  if (daily) {
    const all = [...PHOTOS.map((p) => ({ k: 'photo', id: p.id })), ...POSTCARDS.map((p) => ({ k: 'painted', id: p.id }))];
    return { cards: [shuffle(all, seeded('geo' + dayKey()))[0]] };
  }
  const nPhoto = PHOTOS.length ? PHOTOS_PER_ROUND : 0, painted = [], used = new Set();
  for (const p of shuffle(POSTCARDS.filter((x) => bandOK(x, band)), r)) { if (painted.length >= ROUND - nPhoto) break; if (used.has(p.cc)) continue; used.add(p.cc); painted.push({ k: 'painted', id: p.id }); }
  const photos = nPhoto ? pickPhotos(band, r, used).slice(0, nPhoto).map((id) => ({ k: 'photo', id })) : [];
  return { cards: shuffle([...photos, ...painted], r) };
}
/* A timed round gives each card TIMED seconds (more for the youngest); when the clock
   runs out the pin on the map is the guess — or, with no pin, the card scores nothing.
   The score is still the distance: the clock adds pace, never luck. */
export const TIMED = { '6-7': 75, '8-10': 60, '11-14': 45 };
function newRound(ctx, daily, timed = false) {
  const r = seeded(Date.now() + ':' + (ctx.data.rounds || 0));
  ctx.ui.g = { ...buildRound(ctx.band, r, daily), i: 0, guess: null, done: [], daily, timed, secs: TIMED[ctx.band] || 60 };
  if (timed) ctx.ui.g.deadline = Date.now() + ctx.ui.g.secs * 1000;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* One card's facts, whichever deck it came from. */
function card(g) {
  const { k, id } = g.cards[g.i];
  if (k === 'photo') {
    const p = placeById[id], c = byCc[p.cc];
    return { k, id, cc: p.cc, at: p.at, place: `${p.n}, ${c.name}`, short: p.n, credit: p,
      clues: [`${c.name} is in ${c.cont}${c.sub && c.sub !== c.cont ? ` (${c.sub})` : ''}.`, `Its capital is ${capOf(c)}.`,
        `This place is in the ${hemiNS(p.at[0])} and ${hemiEW(p.at[1])} hemispheres.`, c.landlocked ? `${c.name} has no coast at all.` : `${c.name} has a coastline.`] };
  }
  const p = postcardById[id];
  return { k, id, cc: p.cc, at: p.at, place: p.place, short: p.place.split(',')[0], clues: p.clues };
}

/* the reveal looks at the pin and the place, near when the guess was near — but never the short way over the date line */
function revealBox(a, b) {
  a = a || b; const la = [a[0], b[0]].sort((x, y) => x - y), lo = [a[1], b[1]].sort((x, y) => x - y), p = Math.max(12, (lo[1] - lo[0]) * 0.25), q = Math.max(9, (la[1] - la[0]) * 0.3);
  return [Math.max(-180, lo[0] - p), Math.max(-85, la[0] - q), Math.min(180, lo[1] + p), Math.min(85, la[1] + q)];
}
/* The play screen is the picture (GeoGuessr's lesson): the place fills the
   stage, the map waits as a small inset in the corner. Click it (or M) and it
   opens; tap or drag to drop a pin; Guess confirms. */
const MAPK = (g) => 'geo' + (g.daily ? 'd' : 'r') + g.i;
function stagePic(c) {
  const src = c.k === 'photo' ? `photos/${c.id}.webp` : `art/${c.id}.webp`, alt = c.k === 'photo' ? 'A real photo. Where in the world is it?' : 'A painted scene. Where in the world is it?';
  return `<div class="wo-view painted"><img class="wo-bg" src="${src}" alt="" draggable="false"><img src="${src}" alt="${alt}" width="1280" height="720" draggable="false"></div>`;
}
/* the photographer is named with the answer — before it, the name of the picture would give the place away */
const creditLine = (p) => `<p class="muted small wo-credit">Photo: ${esc(p.by)} · ${esc(p.lic)} · Wikimedia Commons · <a href="photo-credits.html#${p.id}" target="_blank" rel="noopener">all credits</a></p>`;
export function view(ctx) {
  const g = ctx.ui.g, d = ctx.data;
  if (!g) {
    const today = (d.daily || {})[dayKey()], ways = [['start', 'Play', `${ROUND} places, as long as you like`, 'pin'], ['timed', 'Against the clock', `${TIMED[ctx.band] || 60} seconds a place`, 'timer']];
    return title('geoguess', ctx, {
      promise: 'You are somewhere on Earth. Where?', daily: false,
      how: ['<b>Look</b> round the place: the land, the light, the roads, the roofs.', '<b>Open</b> the map and drop your pin.', '<b>Guess.</b> The nearer you are, the more it is worth, up to 5,000.'],
      extra: `${ways.map(([id, n, say, i], j) => `<button class="gx-lv l${j}${j ? '' : ' own'}" data-act="lib" data-arg="geoguess|${id}"><span><b>${n}</b><i>${say}</i></span>${ico(i)}</button>`).join('')}
        <button class="gx-lv day" data-act="lib" data-arg="geoguess|daily" ${today != null ? 'disabled' : ''}><span><b>Today’s place</b><i>${today != null ? `you got ${pts(today)}` : 'one for everyone, new tomorrow'}</i></span>${ico(today != null ? 'check' : 'sun')}</button>
        ${d.best ? `<p class="gx-note">Best round <b>${d.best.toLocaleString('en-US')}</b>${d.bestKm != null && d.bestKm < 1e9 ? ` · nearest pin <b>${fmtKm(d.bestKm)}</b>` : ''}</p>` : ''}
        <p class="gx-note">${PHOTOS.length ? `Rounds mix <b>real photos</b> (${PHOTOS.length} places in ${new Set(PHOTOS.map((p) => p.cc)).size} countries) with <b>painted postcards</b> made with an AI image model. Every card says which it is.`
        : `${POSTCARDS.length} painted postcards of real kinds of places, made with an AI image model.`}</p>`,
    });
  }
  if (g.i >= g.cards.length) {
    const tot = g.done.reduce((a, x) => a + x.pts, 0), max = g.cards.length * 5000;
    return end('geoguess', ctx, { score: tot, of: `of ${max.toLocaleString('en-US')} points`, kicker: g.daily ? 'Today’s place' : g.timed ? 'Against the clock' : g.place ? 'One place' : 'Round complete',
      won: { stars: tot >= max * 0.7 ? 3 : tot >= max * 0.45 ? 2 : tot >= max * 0.2 ? 1 : 0, newTop: g.newTop }, again: [g.timed ? 'geoguess|timed' : 'geoguess|start', 'Play again'],
      body: `<div class="gx-endmap">${worldSVG({ key: 'geoend', pins: g.done.flatMap((x, j) => [...(x.at ? [{ at: x.at, cls: 'guess', r: 5 }] : []), { at: x.to, cls: 'good', r: 6, label: String(j + 1) }]), arcs: g.done.filter((x) => x.at).map((x) => [x.at, x.to]), label: 'Your pins and the places' })}</div>
        <ul class="gx-rows">${g.done.map((x, j) => `<li><b class="gx-num">${j + 1}</b><span><b>${esc(x.place)}</b><i>${x.late ? 'time ran out' : fmtKm(x.km) + ' away'}</i></span><b class="gx-n">${x.pts.toLocaleString('en-US')}</b></li>`).join('')}</ul>` });
  }
  const c = card(g), last = g.done[g.i], key = MAPK(g), big = !!(g.big || last);
  const so = g.done.reduce((a, x) => a + (x ? x.pts : 0), 0);
  const pins = [];
  const skin = ((ctx.kid && ctx.kid.shop) || {}).pin;
  if (g.guess) pins.push({ at: g.guess, cls: 'guess', r: 7, shape: PIN_PATH[skin] || null });
  if (last) pins.push({ at: c.at, cls: 'good', r: 8, label: c.short });
  const focus = g.focusMap; g.focusMap = false;   // focus the map once, when it opens
  return `<div class="gx gx-wo" data-g="geoguess"><div class="wo${big ? ' big' : ''}${last ? ' res' : ''}">
    <button class="gx-x" data-act="gameX" aria-label="Close">${ico('close')}</button>
    ${stagePic(c)}
    <div class="wo-hud"><span class="wo-chip">${g.daily ? 'Today’s place' : `Card ${g.i + 1} of ${g.cards.length}`} · ${c.k === 'photo' ? 'a real photo' : 'a painting, not a photo'}</span>
      <span class="row gap">${g.timed && !last ? `<span class="wo-chip wo-clock" role="timer" aria-live="off">${Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000))}s</span>` : ''}${g.daily ? '' : `<span class="wo-chip wo-score">${pts(so)}</span>`}</span></div>
    <div class="wo-map"${focus ? ' data-autofocus="1"' : ''}>
      ${big && !last ? `<div class="wo-bar"><button class="btn small" data-act="mapZoom" data-arg="${key}|in" aria-label="Zoom in">＋</button><button class="btn small" data-act="mapZoom" data-arg="${key}|out" aria-label="Zoom out">－</button><button class="btn small" data-act="mapZoom" data-arg="${key}|home" aria-label="Whole map">⟲</button>
        <span class="wo-tip">${g.guess ? 'Drag the pin, or tap somewhere else' : 'Tap or drag to drop your pin'}</span><button class="btn small" data-act="lib" data-arg="geoguess|map|0" aria-label="Close the map (Esc)">✕</button></div>` : ''}
      ${worldSVG({ key: last ? key + 'r' : key, view: last ? viewFor(revealBox(g.guess, c.at)) : null, tap: big && !last, drag: big && !last, pins, fill: last ? { [c.cc]: 'ok' } : {}, arcs: last && g.guess ? [[g.guess, c.at]] : [], label: 'Drop your pin where you think this is' })}
      ${big ? '' : `<button class="wo-open" data-act="lib" data-arg="geoguess|map|1" aria-label="Open the map (M)"><span>${ico('map')} ${g.guess ? 'Your pin' : 'Open the map'} <kbd>M</kbd></span></button>`}
      ${last ? '' : `<button class="btn primary wo-guess" data-act="lib" data-arg="geoguess|guess" ${g.guess ? '' : 'disabled'}>${g.guess ? 'Guess' : 'Place your pin on the map'} <kbd>G</kbd></button>`}
    </div>
    ${last ? `<div class="t-geo-res wo-res"><p class="wo-big"><b data-count="${last.pts}">${last.pts.toLocaleString('en-US')}</b><span>${last.pts === 1 ? 'point' : 'points'}</span></p><span class="gx-meter" aria-hidden="true"><i style="width:${(last.pts / 50).toFixed(1)}%"></i></span><p class="wo-away">${last.late ? 'Time ran out — no pin' : `${fmtKm(last.km)} away`}</p><h3>${esc(c.place)}</h3>
        <p class="muted small">${c.k === 'photo' ? 'About this place:' : 'What gave it away:'}</p><ul>${c.clues.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${c.credit ? creditLine(c.credit) : ''}
        <button class="gx-btn" data-act="lib" data-arg="geoguess|next">${g.i + 1 < g.cards.length ? 'Next place' : 'See the score'} <kbd>Enter</kbd></button></div>` : ''}
  </div></div>`;
}

export function act(name, arg, ctx) {
  const g = ctx.ui.g;
  if (name === 'start') { newRound(ctx, false); ctx.sfx.click(); }
  else if (name === 'daily') newRound(ctx, true);
  /* the home's "Place of the hour" card opens THAT place, one card (the audit's broken link) */
  else if (name === 'place' && postcardById[arg]) ctx.ui.g = { cards: [{ k: 'painted', id: arg }], i: 0, guess: null, done: [], daily: false, place: true, timed: false };
  else if (name === 'timed') { newRound(ctx, false, true); ctx.sfx.click(); }
  else if (name === 'timeout' && g && g.timed && !g.done[g.i]) {
    if (g.guess) return act('guess', '', ctx);
    const c = card(g); g.done[g.i] = { id: c.id, place: c.place, to: c.at, km: null, pts: 0, late: true }; g.big = false; ctx.sfx.bad();
  }
  else if (name === 'home') ctx.ui.g = null;
  else if (name === 'how') howAct(ctx);
  else if (name === 'map' && g && !g.done[g.i]) { g.big = arg === '1'; g.focusMap = g.big; }
  else if (name === 'tap' && g && !g.done[g.i]) { const t = JSON.parse(arg); if (t.lat != null) g.guess = [t.lat, t.lng]; }
  else if (name === 'guess' && g && g.guess && !g.done[g.i]) {
    const c = card(g), km = haversine(g.guess, c.at), pts = points(km);
    g.done[g.i] = { id: c.id, place: c.place, at: g.guess, to: c.at, km, pts }; g.big = false;
    if (countryAt(g.guess) === c.cc) collect(ctx.data, g, c.cc);   // the pin is in the right country: that country is on your map
    ctx.data.bestKm = Math.min(ctx.data.bestKm ?? 1e9, Math.round(km));
    if (pts >= 2500) { ctx.sfx.good(); ctx.tick(true, pts >= 4500 ? 3 : pts >= 3500 ? 2 : 1); } else ctx.sfx.bad();
  } else if (name === 'next' && g && g.done[g.i]) {
    g.i++; g.guess = null; g.big = false;
    if (g.timed) g.deadline = Date.now() + g.secs * 1000;
    if (g.i >= g.cards.length) {
      const tot = g.done.reduce((a, x) => a + x.pts, 0), d = ctx.data;
      if (ctx.session && !g.place) ctx.session();   // a round is one notch on Today’s ring
      if (ctx.earn && !g.place) ctx.earn('stop');   // a round finished: the standard 5 (one place of the hour is not a round)
      if (ctx.kid) ctx.kid.last = { k: 'geo', title: 'Where on Earth?', n: Math.max(tot, d.best || 0), at: Date.now() };
      if (g.daily) { d.daily = d.daily || {}; d.daily[dayKey()] = tot; const ks = Object.keys(d.daily).sort(); while (ks.length > 30) delete d.daily[ks.shift()]; }
      else if (!g.place) { d.rounds = (d.rounds || 0) + 1; if (tot > (d.best || 0)) { g.newTop = d.best > 0; d.best = tot; ctx.confetti(40); ctx.sfx.level(); } }
      ctx.save();
    }
  }
}
export function key(e, ctx) {
  const g = ctx.ui.g; if (!g) return false;
  if ((e.key === 'g' || e.key === 'G') && g.guess && !g.done[g.i]) { act('guess', '', ctx); return true; }
  if (e.key === 'Enter' && g.done[g.i]) { act('next', '', ctx); return true; }
  if ((e.key === 'm' || e.key === 'M') && g.i < g.cards.length && !g.done[g.i]) { act('map', g.big ? '0' : '1', ctx); return true; }
  if (e.key === 'Escape' && g.big && !g.done[g.i]) { act('map', '0', ctx); return true; }
  return false;
}
export function selftest(ok) {
  ok(points(0) === 5000, 'a perfect guess scores 5000');
  ok(pts(1) === '1 point' && pts(2) === '2 points' && pts(5000) === '5,000 points', 'one point is "1 point", never "1 points"');
  ok(points(20000) < 50, 'the far side of the world scores almost nothing');
  ok(points(500) > points(1500), 'closer is better');
  ok(new Set(PHOTOS.map((p) => p.id)).size === PHOTOS.length, 'photo ids are unique');
  for (const p of PHOTOS) {
    ok(byCc[p.cc] && byCc[p.cc].quiz && nearCountry(p.at, p.cc, 5), `${p.id}: ${p.n} lies inside ${p.cc}`);
    ok(p.by && FREE.test(p.lic) && /^https:\/\/commons\.wikimedia\.org\//.test(p.page), `${p.id}: photographer, a free licence and its Commons page`);
  }
  for (const band of BANDS) for (let t = 0; t < 20; t++) {
    const { cards } = buildRound(band, seeded(band + t)), ccs = cards.map((x) => (x.k === 'photo' ? placeById[x.id].cc : postcardById[x.id].cc));
    ok(cards.length === ROUND && new Set(ccs).size === ROUND, `${band}: five cards, five different countries`);
    ok(cards.filter((x) => x.k === 'photo').length === (PHOTOS.length ? PHOTOS_PER_ROUND : 0), `${band}: photos and paintings mixed`);
  }
  for (const p of POSTCARDS) {
    ok(byCc[p.cc] || p.cc === 'AQ', `${p.id}: country ${p.cc} exists`);
    ok(nearCountry(p.at, p.cc, p.small ? 150 : 25), `${p.id}: ${p.place} is inside ${p.cc} on the map`);
    ok(p.clues.length >= 2, `${p.id} has clues`);
  }
}
