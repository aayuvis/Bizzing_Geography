/* simple.js — the five-tab layout (the owner, Dec 2026: "look at bizzingpath and new bizzing bee and make overall
   ui change"). Bizzing Bee's "Bee Simple" brought here: Today · Learn · Review · Explore · Me — a rail from 900px, a
   bar on a phone — and ANY other screen (a stop, a question run, a tool, a game, the Coach) drawn full screen with ONE
   close button that goes back to the tab it left, Bizzing Path's lesson frame. A second SHELL, not a second app:
   every tile is the app's own opener and every number is the app's own, so locks, gates and the PIN stand.

   THE LOOK (`.gs`, styles/simple.css): solid blocks, no borders or shadows, radii 14–20, one family (Hanken Grotesk)
   set tight and heavy for titles and numbers, the world's own action colour for the ONE next step on a screen, quiet
   grey for every other button, labels in sentence case, nothing under 13px. The original layout is kept: Grown-ups →
   "Original layout", on this device (`layout`), and test/ui.mjs drives it. */
import { gapsAll, gapsOf } from './place.js';
import { R } from './runtime.js';
import { esc, plural } from './ui.js';
import { ico, gi } from './icons.js';
import { Store } from './store.js';
import { kid, road, rankOf } from './model.js';
import { LEVELS } from './levels.js';
import { WORLDS, stopsIn, byId, worldOf } from './stops.js';
import { nextStep, homeExpedition } from './next.js';
import { stats as expStats } from './expeditions.js';
import { EXPEDITIONS } from './data/expeditions.js';
import { missDue, missCount } from './mistakes.js';
import * as CZ from './coach.js';
import { SHELF, GAMES } from './library/index.js';
import { gameTile } from './games/tile.js';
import { feedOn } from './feed.js';
import { byAvatar, avCtx, worldNo } from './avatars.js';
import { worldOpen } from './bizzing-avatars.js';
import { THEMES, themeOf } from './themes.js';
import { viewCoach, todaysCard } from './views.js';
import { balance } from './family.js';
import { earned, MEDALS } from './rewards.js';
import { QUIZ } from './geo.js';
import { known as capKnown } from './library/capitals.js';
import { dayKey } from './rand.js';

/* the layout is the device's (like light/dark): new by default, the original one switch away */
export const simpleOn = () => Store.loadDevice('layout', 'simple') !== 'original';
export const TABS = [['home', 'Today', 'sun'], ['learn', 'Learn', 'book'], ['review', 'Review', 'retry'], ['explore', 'Explore', 'globe'], ['me', 'Me', 'user']];
export const TAB_IDS = new Set(TABS.map((t) => t[0]));
/* screens that own the whole window in either layout: the welcome, the landing, the privacy page before a child exists */
const BARE = new Set(['welcome']);

const dark = () => document.documentElement.getAttribute('data-mode') === 'dark';
const art = (name) => `art/${name}.webp`;
const capsKnown = (k) => QUIZ.filter((c) => capKnown(k.lib.capitals || {}, c.cc)).length;
const passed = (k, id) => ((k.stops || {})[id] || {}).stars >= 2;

/* ------------------------------------------------------------------ the parts */
const go = (label, act, arg = '', main = false) => `<button class="gs-btn${main ? ' main' : ''}" data-act="${act}"${arg !== '' ? ` data-arg="${esc(arg)}"` : ''}>${label}</button>`;
const stat = (n, label) => `<div class="gs-stat"><b>${n}</b><span>${label}</span></div>`;
const tile = (title, sub, pic, act, arg, extra = '') => `<button class="gs-tile" data-act="${act}" data-arg="${esc(arg)}"${extra}>${pic ? `<span class="gs-tile-p" style="background-image:url(${esc(pic)})"></span>` : ''}<span class="gs-tile-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span></button>`;
const head = (title, kicker = '', right = '') => `<header class="gs-head"><div>${kicker ? `<p class="gs-kick">${kicker}</p>` : ''}<h1 class="gs-h">${title}</h1></div>${right}</header>`;
const searchBtn = `<button class="gs-round" data-act="nav" data-arg="search" aria-label="Search">${ico('search')}</button>`;
const section = (title, body) => `<section class="gs-sec"><h2 class="gs-h2">${title}</h2>${body}</section>`;

/* THE WEEK, AS BARS (Bee's): right answers on each day of this week. It says what was done; an empty day is an empty day —
   nothing is lost by one and nothing counts days in a row. */
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export function weekOf(k, now = new Date()) {
  const at = (now.getDay() + 6) % 7;
  return { at, v: DAYS.map((_, i) => { if (i > at) return 0; const d = new Date(now); d.setDate(d.getDate() - at + i); return ((k.days || {})[dayKey(d)] || {}).ok || 0; }) };
}
export function weekHTML(k) {
  const { at, v } = weekOf(k), all = v.reduce((a, x) => a + x, 0), top = Math.max(...v); if (!all) return '';
  return `<section class="gs-block gs-week"><div class="gs-row-t"><b class="gs-wn">${all}</b><span>right ${all === 1 ? 'answer' : 'answers'} this week</span></div>
    <div class="gs-bars" role="img" aria-label="${DAYS.slice(0, at + 1).map((d, i) => `${d} ${v[i]}`).join(', ')}">${v.map((n, i) => `<span class="${i === at ? 'on' : ''}"><i style="height:${n ? Math.max(8, Math.round((n / top) * 64)) : 4}px"></i><em>${DAYS[i][0]}</em></span>`).join('')}</div></section>`;
}
/* one thing to do: a big number (or a picture), what it is, its button. The one that is NEXT is tinted and wears the filled button */
const block = (n, title, sub, btn, now = false, cls = '') => `<section class="gs-block${now ? ' gs-now' : ''}${cls ? ' ' + cls : ''}">${n}<div class="gs-row-t"><b>${title}</b><span>${sub}</span></div>${btn}</section>`;
const num = (n) => `<span class="gs-big">${n}</span>`;

/* ------------------------------------------------------------------ Today */
/* BEE'S TODAY (the owner, 24 Dec 2026: "No rings in Bizzing Bee. Cards are there. The today page is dynamic"). The day opens on
   the swipe cards, and the filled button walks down the page as each thing is done: the cards, Today's ten, the next stop.
   Before a first stop is walked, the first stop leads. */
export const newHere = (k) => !Object.values(k.stops || {}).some((r) => r.runs);
function pile(k, first) {
  if (!feedOn(R.h)) return { lead: false, html: '' };
  const S = k.swipe && k.swipe.d === dayKey() ? k.swipe : null, C = (S && S.cards) || [], on = C.length > 0 && S.at < C.length, fin = !!S && S.r > 0 && !on, last = fin && S.r >= 4;
  const lead = !first && !fin && !(S && S.r > 0), label = on ? 'Carry on' : fin ? '12 more' : 'Start';
  const edge = on ? `<span class="sw-edge" aria-hidden="true">${C.map((x, i) => `<i class="${x.a != null ? (x.r ? 'ok' : 'no') : x.done ? 'seen' : ''}${i === S.at ? ' at' : ''}"></i>`).join('')}</span>` : '';
  const pc = todaysCard();
  return { lead, html: `<section class="gs-block gs-pile${lead ? ' gs-now' : ''}">
      <button class="gs-deck3" data-act="openSwipe" tabindex="-1" aria-hidden="true"><i></i><i></i><img src="${art(pc.id)}" alt=""></button>
      <div class="gs-pile-b"><div class="gs-row-t"><b>Swipe cards</b><span>${on ? `Card ${S.at + 1} of ${C.length}` : fin ? `${S.n} done today${last ? ' · more tomorrow' : ''}` : '12 cards · about 4 min'}</span>${edge}</div>
      ${last ? '' : `<button class="gs-btn${lead ? ' main' : ''}" data-act="${fin ? 'swMore' : 'openSwipe'}" aria-label="Swipe cards: ${label.toLowerCase()}">${label}</button>`}</div></section>` };
}
function today(k) {
  const n = nextStep(k), title = String(n.title).replace(/<[^>]+>/g, ''), first = newHere(k), P = pile(k, first);
  const T = k.ten && k.ten.d === dayKey() ? k.ten : null, at = T ? T.res.length : 0, done = !!(T && T.done), right = T ? T.res.filter((x) => x).length : 0;
  const tenNow = !first && !P.lead && !done, stopNow = first || (!P.lead && done);
  const ten = first ? block(num(10), 'Today’s ten', 'after your first stop', '')
    : block(num(done ? right : at || 10), 'Today’s ten', done ? 'right today' : at ? 'answered' : 'questions · about 5 min', done ? '' : go(at ? 'Carry on' : 'Start', 'ten', '', tenNow), tenNow);
  const stop = `<section class="gs-block gs-next${stopNow ? ' gs-now' : ''}"><span class="gs-next-p" style="background-image:url(${art(n.art)})" aria-hidden="true"></span>
      <div class="gs-row-t"><span>Up next to learn</span><b>${esc(title)}</b><span>${esc(n.act === 'findLevel' ? n.sub : LEVELS[n.level - 1].name)}</span></div>${go('Start', 'continue', '', stopNow)}</section>`;
  const e = homeExpedition(k), es = expStats(k, e);
  const exp = es.started && es.next ? block(num(es.next.n), esc(e.name), `day ${es.next.n} of ${es.days}`, go('Open', 'to', 'expd|' + e.id)) : '';
  const due = missDue(k).length;
  return `<div class="gs-page">${head('Today', `Hi, ${esc(k.name)}`, searchBtn)}${first ? stop + P.html : P.html}${ten}${first ? '' : stop}${exp}${weekHTML(k)}
    <div class="gs-stats">${stat(capsKnown(k), 'capitals known')}${stat(due, due === 1 ? 'card to revise' : 'cards to revise')}${stat(k.road.level, 'your level')}</div></div>`;
}

/* ------------------------------------------------------------------ Learn: the road itself */
/* THE ROAD IS A ROAD (Bee's): the level's painting stands still behind a path of stops. Each stop shows what it is; the child's own
   face stands on the one that is next; a tap opens it. Same steps, same locks as Your journey (model.js road). */
const LV_ART = ['home', 'landwater', 'compass', 'capitals', 'continents', 'globe', 'restless', 'rivers', 'people', 'weather'];
const STEP = 96, NOW = 156;
function learn(k) {
  const mine = road(k), lv = Math.min(LEVELS.length, Math.max(1, R.ui.sLv || mine.L.n)), here = lv === mine.L.n, L = LEVELS[lv - 1], free = lv < mine.L.n || R.h.parent.tester;
  const steps = here ? mine.steps : L.steps.map((s, i) => ({ ...s, n: i + 1, done: !!(((k.stops || {})[s.stop] || {}).lv || {})[s.lv], open: free }));
  const nodes = steps.map((s) => ({ id: s.stop, title: byId[s.stop].title, mark: gi(byId[s.stop].glyph), col: worldOf(byId[s.stop].world).ink, done: s.done, open: s.open || free, now: here && mine.next && mine.next.stop === s.stop && mine.next.lv === s.lv }));
  /* what the placement found missing below this level stands first on the road (place.js) */
  if (here) { const open = gapsOf(k), G = gapsAll(k); if (open.length) nodes.forEach((n) => { n.now = false; });
    nodes.unshift(...G.map((id) => ({ id, title: byId[id].title, mark: gi(byId[id].glyph), col: worldOf(byId[id].world).ink, done: !open.includes(id), open: true, now: open[0] === id }))); }
  const passedL = k.road.finished.includes(lv) || lv < mine.L.n;
  if (here || passedL) nodes.push({ id: '', check: true, title: 'Level check', mark: ico('flag'), col: '#8A5A00', done: passedL, open: here, now: here && !mine.next && !passedL && !gapsOf(k).length });
  let H = 0; const X = (i) => (i % 2 ? 80 : 20), Y = nodes.map((n) => { const h = n.now ? NOW : STEP; H += h; return H - h / 2; });
  const line = (to) => nodes.slice(0, to + 1).map((n, i) => { const d = i ? (Y[i] - Y[i - 1]) * 0.62 : 0; return i ? `C${X(i - 1)} ${Y[i - 1] + d} ${X(i)} ${Y[i] - d} ${X(i)} ${Y[i]}` : `M${X(0)} ${Y[0]}`; }).join(' ');
  let got = -1; nodes.forEach((n, i) => { if ((n.done || n.now) && got === i - 1) got = i; });
  const a = byAvatar[k.avatar];
  const rows = nodes.map((n, i) => {
    const act = n.check ? (n.open ? 'levelCheck' : 'noop') : 'openStop', side = i % 2 ? ' r' : '', st = n.now ? 'now' : n.done ? 'done' : n.open ? 'open' : 'locked';
    const cell = `<span class="rd-cell ${st}${n.check ? ' chk' : ''}" style="--rc:${n.col}"><span class="rd-m">${n.now ? `<img src="${esc(a ? a.art : 'mascot/shelly-wave.webp')}" alt="">` : n.mark}</span><span class="rd-b">${n.now ? n.mark : ico(n.done ? 'check' : n.open ? 'go' : 'lock')}</span></span>`;
    if (n.now) return `<div class="rd-row rd-now${side}" style="height:${NOW}px"><button class="rd-hit" data-act="${act}" data-arg="${n.id}" tabindex="-1" aria-hidden="true">${cell}</button><div class="rd-name"><b>${esc(n.title)}</b>${go('Start', act, n.id, true)}</div></div>`;
    return `<button class="rd-row${side}${n.open || n.done ? '' : ' locked'}" style="height:${STEP}px" data-act="${n.open || n.done ? act : 'noop'}" data-arg="${n.id}"${n.open || n.done ? '' : ' aria-disabled="true"'} aria-label="${esc(n.title)}${n.done ? ' — done. Do it again' : n.open ? '' : ' — opens after the stop before it'}">${cell}<span class="rd-name"><b>${esc(n.title)}</b></span></button>`;
  }).join('');
  const levels = LEVELS.map((x) => { const st = x.n === mine.L.n ? 'You are here' : k.road.finished.includes(x.n) ? 'Done' : x.n < mine.L.n ? 'Open' : 'Ahead';
    return `<button class="gs-tile gs-lv${x.n === lv ? ' on' : ''}${st === 'Ahead' ? ' dim' : ''}" data-act="sLevel" data-arg="${x.n}" aria-pressed="${x.n === lv}"><span class="gs-tile-p" style="background-image:url(${art('w-' + LV_ART[x.n - 1])})"></span><span class="gs-tile-t"><span>Level ${x.n}</span><b>${esc(x.name)}</b><span>${st}</span></span></button>`; }).join('');
  const worlds = WORLDS.map((w) => { const ss = stopsIn(w.id), d = ss.filter((s) => passed(k, s.id)).length; return tile(esc(w.name), `${d} of ${ss.length} stops`, art('w-' + w.id), 'to', 'world|' + w.id); }).join('');
  const exps = EXPEDITIONS.map((e) => { const es = expStats(k, e); return tile(esc(e.name), es.started ? `${es.done} of ${es.days} days` : `${es.days} days`, art('crs-' + e.id), 'to', 'expd|' + e.id); }).join('');
  return `<div class="gs-page">${head('Learn', '', `<span class="gs-hr"><button class="gs-round" data-act="nav" data-arg="atlas" aria-label="The Atlas map">${ico('map')}</button>${searchBtn}</span>`)}
    <section class="rdw" aria-label="Level ${lv}: ${esc(L.name)}"><div class="rd-paint" aria-hidden="true"><i style="background-image:url(${art('w-' + LV_ART[lv - 1])})"></i></div>
      <p class="rd-place"><b>Level ${lv} · ${esc(L.name)}</b></p>
      <div class="rd-path" style="height:${H}px"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="bed" d="${line(nodes.length - 1)}"/>${got > 0 ? `<path class="gone" d="${line(got)}"/>` : ''}</svg>${rows}</div>${here && lv < LEVELS.length ? `<p class="rd-find">${go(k.road.place && k.road.place.due ? 'Find your level' : 'Too easy? Find my level', 'findLevel')}</p>` : ''}</section>
    ${section('Every level', `<div class="gs-tiles">${levels}</div>`)}${section('Worlds', `<div class="gs-tiles">${worlds}</div>`)}${section('Expeditions', `<div class="gs-tiles">${exps}</div>`)}</div>`;
}

/* ------------------------------------------------------------------ Review: two pills, Revise and the Coach */
function review(k) {
  const coach = R.ui.sRev === 'coach', pill = (id, l, ic) => `<button class="gs-pill" data-act="sRev" data-arg="${id}" aria-pressed="${coach === (id === 'coach')}">${ico(ic)}<span>${l}</span></button>`;
  const top = `${head('Review', '', searchBtn)}<div class="gs-pills" role="group" aria-label="Review">${pill('revise', 'Revise', 'retry')}${pill('coach', 'Coach', 'hint')}</div>`;
  if (coach) return `<div class="gs-page">${top}${viewCoach(true)}</div>`;
  const due = missDue(k).length, all = missCount(k), g = CZ.traps(k), n = Object.keys(k.stops || {}).filter((id) => passed(k, id)).length;
  const chips = g.length ? `<div class="gs-chips">${g.slice(0, 8).map((t) => `<button class="gs-chip" data-act="coachOpen" data-arg="${t.k}"><i style="background:${CZ.TRAPS[t.k].col}"></i>${esc(CZ.TRAPS[t.k].label)} <b>${t.n}</b></button>`).join('')}</div>` : '';
  return `<div class="gs-page">${top}
    ${block(num(due), due === 1 ? 'Card to revise' : 'Cards to revise', due ? 'missed on an earlier day' : 'nothing due today', due ? go('Revise', 'practiseMisses', '', true) : '', !!due)}
    ${chips}${n ? block(num(10), 'Quick check', 'from stops you passed before', go('Check', 'quickCheck', '', !due), !due) : ''}
    <div class="gs-list">${li('cards', 'My missed cards', all ? String(all) : '', 'nav', 'mistakes')}${li('timer', '5-minute trip', '', 'trip', '')}</div></div>`;
}

/* ------------------------------------------------------------------ Explore: a place for everything */
const li = (icon, label, sub, act, arg) => `<button class="gs-li" data-act="${act}" data-arg="${arg}">${ico(icon)}<b>${label}</b>${sub ? `<span class="gs-n">${sub}</span>` : ''}</button>`;
function explore(k) {
  const games = GAMES.map((g) => gameTile(g, (k.lib || {})[g.id], esc)).join('');
  const tools = SHELF.map((t) => tile(esc(t.name), '', art(t.art), 'openTool', t.id)).join('');
  return `<div class="gs-page">${head('Explore', '', searchBtn)}<div class="gs-list">${li('search', 'Look up any place', '', 'nav', 'search')}${feedOn(R.h) ? li('list', 'My Feed', '', 'nav', 'feed') : ''}</div>
    ${section('Games', `<div class="gs-tiles">${games}</div>`)}${section('Library', `<div class="gs-tiles">${tools}</div>`)}</div>`;
}

/* ------------------------------------------------------------------ Me */
function me(k) {
  const a = byAvatar[k.avatar], coins = balance(k.name), stops = Object.keys(k.stops || {}).filter((id) => passed(k, id)).length;
  const owned = Object.keys(byAvatar).filter((id) => (k.owned || []).includes(id) || byAvatar[id].tier === 'common').length;
  const card = `<article class="gs-block gs-me"><button class="gs-face" data-act="openDeck" aria-label="Your avatar cards"><img src="${esc(a ? a.art : 'mascot/shelly-wave.webp')}" alt=""></button>
      <div class="gs-row-t"><b>${esc(k.name)}</b><span>Level ${k.road.level} · ${esc(rankOf(k.xp).n)}</span></div>${R.h.kids.length > 1 && !R.demo ? go('Switch', 'menu') : ''}</article>`;
  /* the worlds are chosen here: an open one recolours everything at the tap, a closed one opens the Shop */
  const cur = themeOf(k), ctx = avCtx(R.h, k, Object.keys(k.medals || {})), worlds = THEMES.map((t) => { const on = t.id === cur, open = on || worldOpen(worldNo(t.id), ctx);
    return `<button class="gs-tile gs-world${on ? ' on' : ''}" data-act="sWorld" data-arg="${t.id}" aria-pressed="${on}"><span class="gs-tile-p" style="background-image:url(${art(`w${dark() ? 'n' : 'd'}-${t.id}-s`)})"></span><span class="gs-tile-t"><b>${esc(t.name)}</b><span>${on ? ico('check') + 'Your world' : open ? 'Open' : ico('lock') + 'In the Shop'}</span></span></button>`; }).join('');
  return `<div class="gs-page">${head('Me', '', searchBtn)}${card}
    <div class="gs-stats">${stat(capsKnown(k), 'capitals known')}${stat(stops, stops === 1 ? 'stop passed' : 'stops passed')}<button class="gs-stat" data-act="wallet"><b>${coins.toLocaleString('en-US')}</b><span>${coins === 1 ? 'coin' : 'coins'}</span></button></div>
    ${section('My world', `<div class="gs-tiles">${worlds}</div>`)}
    ${section('My things', `<div class="gs-list">${li('user', 'My progress', '', 'nav', 'mypage')}${li('cards', 'Collection', `${owned} of 96`, 'openCollection', 'avatars')}${li('medal', 'Medals', `${earned(k).length} of ${MEDALS.length}`, 'openCollection', 'medals')}${li('bag', 'Shop', '', 'nav', 'shop')}</div>`)}
    ${section('Settings', `<div class="gs-list">${li('gear', 'Sound, look and comfort', '', 'nav', 'settings')}${li('help', 'Help', '', 'nav', 'help')}${li('lock', 'Grown-ups', '', 'nav', 'grownups')}${li('shield', 'Privacy', '', 'nav', 'privacy')}</div>`)}</div>`;
}

export function tabView(nav) {
  const k = kid(R.h);
  return nav === 'learn' ? learn(k) : nav === 'review' ? review(k) : nav === 'explore' ? explore(k) : nav === 'me' ? me(k) : today(k);
}

/* ------------------------------------------------------------------ the shell */
const brand = `<span class="gs-brand"><img src="mascot/shelly-brand.webp" alt="" width="34" height="34"><span><i>Bizzing</i> Geography</span></span>`;
export function simpleShell(body, pre = '') {
  const nav = R.ui.nav, k = kid(R.h), mode = dark() ? 'dusk' : 'light';
  if (!k || BARE.has(nav)) return `<div class="gs gs-bare" data-gs-look="${mode}">${pre}<main id="main" class="gs-main">${body}</main></div>`;
  if (!TAB_IDS.has(nav)) {
    const t = TABS.find((x) => x[0] === (R.ui.sTab || 'home')) || TABS[0];
    const deck = nav === 'swipe', bg = deck ? `<span class="sw-bg" style="background-image:url(${art(`w${dark() ? 'n' : 'd'}-${themeOf(k)}`)})" aria-hidden="true"></span>` : '';
    return `<div class="gs gs-focus${deck ? ' gs-deck' : ''}" data-gs-look="${mode}">${bg}${pre}
      <div class="gs-fbar"><button class="gs-x" data-act="simpleBack" aria-label="Close — back to ${t[1]}">${ico('close')}</button>${deck ? R.ui.swBar || '' : ''}</div>
      <main id="main" class="gs-main gs-mainf">${body}</main></div>`;
  }
  const tabs = TABS.map(([id, label, icon]) => `<a class="gs-tab" href="#/${id}" data-act="nav" data-arg="${id}" aria-current="${id === nav ? 'page' : 'false'}">${ico(icon)}<span>${label}</span></a>`).join('');
  return `<div class="gs" data-gs-look="${mode}">${pre}
    <aside class="gs-rail">${brand}<nav class="gs-tabs" aria-label="Primary">${tabs}</nav></aside>
    <main id="main" class="gs-main" data-swipe="tabs">${body}</main>
    <nav class="gs-bar" aria-label="Primary">${tabs}</nav></div>`;
}
