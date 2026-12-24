/* simple.js — the five-tab layout (the owner, Dec 2026: "look at bizzingpath and new bizzing bee and make overall
   ui change"). Bizzing Bee's "Bee Simple" brought here: Today · Learn · Review · Explore · Me — a rail from 900px, a
   bar on a phone — and ANY other screen (a stop, a question run, a tool, a game, the Coach) drawn full screen with ONE
   close button that goes back to the tab it left, Bizzing Path's lesson frame. A second SHELL, not a second app:
   every tile is the app's own opener and every number is the app's own, so locks, gates and the PIN stand.

   THE LOOK (`.gs`, styles/simple.css): solid blocks, no borders or shadows, radii 14–20, one family (Hanken Grotesk)
   set tight and heavy for titles and numbers, the world's own action colour for the ONE next step on a screen, quiet
   grey for every other button, labels in sentence case, nothing under 13px. The original layout is kept: Grown-ups →
   "Original layout", on this device (`layout`), and test/ui.mjs drives it. */
import { R } from './runtime.js';
import { esc, plural } from './ui.js';
import { ico } from './icons.js';
import { shelly, shellyHead } from './mascot.js';
import { Store } from './store.js';
import { kid, road, starsTotal, rankOf } from './model.js';
import { LEVELS } from './levels.js';
import { WORLDS, stopsIn } from './stops.js';
import { nextStep, homeExpedition } from './next.js';
import { stats as expStats } from './expeditions.js';
import { EXPEDITIONS } from './data/expeditions.js';
import { missDue, missCount } from './mistakes.js';
import * as CZ from './coach.js';
import { SHELF, GAMES } from './library/index.js';
import { gameTile } from './games/tile.js';
import { feedOn } from './feed.js';
import { byAvatar } from './avatars.js';
import { balance } from './family.js';
import { earned, MEDALS } from './rewards.js';
import { QUIZ } from './geo.js';
import { known as capKnown } from './library/capitals.js';
import { dayKey } from './rand.js';

/* the layout is the device's (like light/dark): new by default, the original one switch away */
export const simpleOn = () => Store.loadDevice('layout', 'simple') !== 'original';
export const TABS = [['home', 'Today', 'home'], ['learn', 'Learn', 'map'], ['review', 'Review', 'retry'], ['explore', 'Explore', 'compass'], ['me', 'Me', 'user']];
export const TAB_IDS = new Set(TABS.map((t) => t[0]));
/* screens that own the whole window in either layout: the welcome, the landing, the privacy page before a child exists */
const BARE = new Set(['welcome']);

const dark = () => document.documentElement.getAttribute('data-mode') === 'dark';
const art = (name) => `art/${name}.webp`;
const capsKnown = (k) => QUIZ.filter((c) => capKnown(k.lib.capitals || {}, c.cc)).length;
const passed = (k, id) => ((k.stops || {})[id] || {}).stars >= 2;

/* ------------------------------------------------------------------ the parts */
const go = (label, act, arg = '', main = false) => `<button class="gs-btn${main ? ' main' : ''}" data-act="${act}"${arg !== '' ? ` data-arg="${esc(arg)}"` : ''}>${label}</button>`;
const goNav = (label, nav, main = false) => go(label, 'nav', nav, main);
const stat = (n, label) => `<div class="gs-stat"><b>${n}</b><span>${label}</span></div>`;
const tile = (title, sub, pic, act, arg, extra = '') => `<button class="gs-tile" data-act="${act}" data-arg="${esc(arg)}"${extra}>${pic ? `<span class="gs-tile-p" style="background-image:url(${esc(pic)})"></span>` : ''}<span class="gs-tile-t"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</span></button>`;
const head = (title, kicker = '', right = '') => `<header class="gs-head"><div>${kicker ? `<p class="gs-kick">${kicker}</p>` : ''}<h1 class="gs-h">${title}</h1></div>${right}</header>`;
const searchBtn = `<button class="gs-round" data-act="nav" data-arg="search" aria-label="Search">${ico('search')}</button>`;
const section = (title, body) => `<section class="gs-sec"><h2 class="gs-h2">${title}</h2>${body}</section>`;

/* ------------------------------------------------------------------ Today */
function today(k) {
  const n = nextStep(k), m = CZ.today(k), plainT = String(n.title).replace(/<[^>]+>/g, '');
  const e = homeExpedition(k), es = expStats(k, e), due = missDue(k).length;
  const hero = `<article class="gs-hero">
      <span class="gs-hero-p" style="background-image:url(${art(n.art)})" aria-hidden="true"></span>
      <div class="gs-hero-t"><p class="gs-kick">Up next · ${esc(String(n.kicker).replace(/<[^>]+>/g, ''))}</p><h2>${esc(plainT)}</h2>
        <p class="gs-sub">Level ${n.level} · ${n.done} of ${n.total} stops</p>
        ${go('Continue', 'continue', '', true)}</div></article>`;
  const goal = `<button class="gs-card gs-goal" data-act="nav" data-arg="coach">
      <span class="gs-goal-r">${CZ.ringsSVG(76, [m.pApp, m.pPrac, m.pRight])}</span>
      <span class="gs-goal-t"><b>Daily goal${CZ.allClosed(m) ? ' ✓' : ''}</b>
        <span>${CZ.fmtMins(m.app)} of ${m.t.app}m in the app · ${CZ.fmtMins(m.prac)} of ${m.t.prac}m practice · ${m.right} of ${m.t.right} right</span></span>
      <span class="gs-chev" aria-hidden="true">${ico('next')}</span></button>`;
  const trip = (k.trips || {})[dayKey()];
  const rows = `<div class="gs-row">
      <span class="gs-big">5</span><div class="gs-row-t"><b>5-minute trip</b><span>${trip ? `done today — ${trip.right} of ${trip.n}` : 'review, one new thing, one map'}</span></div>${go('Start', 'trip')}</div>
    ${due ? `<div class="gs-row"><span class="gs-big">${due}</span><div class="gs-row-t"><b>Mistakes to try again</b><span>back after a gap</span></div>${go('Start', 'practiseMisses')}</div>` : ''}
    <div class="gs-row gs-row-p"><span class="gs-row-pic" style="background-image:url(${art('crs-' + e.id)})" aria-hidden="true"></span><div class="gs-row-t"><b>${esc(e.name)}</b><span>${es.started ? `day ${es.next ? es.next.n : es.days} of ${es.days}` : `${es.days} days`}</span></div>${go(es.started ? 'Open' : 'Look', 'to', 'expd|' + e.id)}</div>`;
  const nums = `<div class="gs-stats">${stat(starsTotal(k), 'stars')}${stat(capsKnown(k), 'capitals known')}${stat(n.level, 'your level')}</div>`;
  return `<div class="gs-page">${head('Today', `Hi, ${esc(k.name)}`, searchBtn)}${hero}${goal}${rows}${nums}</div>`;
}

/* ------------------------------------------------------------------ Learn: the road, the worlds, the expeditions */
function learn(k) {
  const rd = road(k), L = rd.L;
  const level = `<article class="gs-card gs-level"><div><p class="gs-kick">Level ${L.n} of ${LEVELS.length}</p><h2>${esc(L.name)}</h2><p class="gs-sub">${esc(L.blurb)}</p>
      <div class="gs-bar" role="progressbar" aria-label="Stops done on this level" aria-valuenow="${rd.done}" aria-valuemin="0" aria-valuemax="${rd.steps.length}"><i style="width:${Math.round((100 * rd.done) / Math.max(1, rd.steps.length))}%"></i></div>
      <p class="gs-sub">${rd.done} of ${rd.steps.length} stops</p></div>${goNav('Your journey', 'road')}</article>`;
  const worlds = WORLDS.map((w) => { const ss = stopsIn(w.id), d = ss.filter((s) => passed(k, s.id)).length;
    return tile(esc(w.name), `${d} of ${ss.length} stops`, art('w-' + w.id), 'to', 'world|' + w.id); }).join('');
  const exps = EXPEDITIONS.map((e) => { const es = expStats(k, e); return tile(esc(e.name), es.started ? `${es.done} of ${es.days} days` : `${es.days} days`, art('crs-' + e.id), 'to', 'expd|' + e.id); }).join('');
  return `<div class="gs-page">${head('Learn', '', `<button class="gs-round" data-act="nav" data-arg="atlas" aria-label="The Atlas map">${ico('map')}</button>`)}${level}
    ${section('Worlds', `<div class="gs-tiles">${worlds}</div>`)}${section('Expeditions', `<div class="gs-tiles">${exps}</div>`)}</div>`;
}

/* ------------------------------------------------------------------ Review: what came back, and what catches you */
function review(k) {
  const due = missDue(k).length, all = missCount(k), read = CZ.readLine(k), g = CZ.traps(k);
  const deck = `<article class="gs-card gs-deck"><span class="gs-big">${due}</span><div class="gs-row-t"><b>${due === 1 ? 'card is' : 'cards are'} ready to try again</b><span>${all} in your mistakes deck</span></div>
      ${due ? go('Practise', 'practiseMisses', '', true) : goNav('Open', 'mistakes')}</article>`;
  const coach = `<button class="gs-card gs-coach" data-act="nav" data-arg="coach">${shelly(read.pose, 64)}<span class="gs-row-t"><b>Coach</b><span>${read.line.replace(/<[^>]+>/g, '')}</span></span><span class="gs-chev" aria-hidden="true">${ico('next')}</span></button>`;
  const traps = g.length ? section('What catches you', `<div class="gs-list">${g.slice(0, 5).map((t) => `<button class="gs-li" data-act="coachOpen" data-arg="${t.k}"><span class="gs-dot" style="background:${CZ.TRAPS[t.k].col}"></span><b>${esc(CZ.TRAPS[t.k].label)}</b><span class="gs-n">${t.n}</span></button>`).join('')}</div>`) : '';
  const trip = `<div class="gs-row"><span class="gs-big">5</span><div class="gs-row-t"><b>5-minute trip</b><span>review, one new thing, one map</span></div>${go('Start', 'trip', '', !due)}</div>`;
  return `<div class="gs-page">${head('Review')}${deck}${coach}${trip}${traps}</div>`;
}

/* ------------------------------------------------------------------ Explore: a place for everything */
function explore(k) {
  const h = R.h;
  const find = `<button class="gs-find" data-act="nav" data-arg="search"><span aria-hidden="true">${ico('search')}</span><span>Countries, capitals, cities, words…</span></button>`;
  const feed = feedOn(h) ? `<button class="gs-card gs-feed" data-act="nav" data-arg="feed"><b>My Feed</b><span>Today's cards</span><span class="gs-chev" aria-hidden="true">${ico('next')}</span></button>` : '';
  const games = GAMES.map((g) => gameTile(g, (k.lib || {})[g.id], esc)).join('');
  const tools = SHELF.map((t) => tile(esc(t.name), '', art(t.art), 'openTool', t.id)).join('');
  return `<div class="gs-page">${head('Explore')}${find}${feed}${section('Play', `<div class="gs-tiles">${games}</div>`)}${section('Library', `<div class="gs-tiles">${tools}</div>`)}</div>`;
}

/* ------------------------------------------------------------------ Me */
function me(k) {
  const a = byAvatar[k.avatar], rk = rankOf(k.xp), owned = Object.keys(byAvatar).filter((id) => (k.owned || []).includes(id) || byAvatar[id].tier === 'common').length;
  const card = `<article class="gs-card gs-me"><button class="gs-face" data-act="openDeck" aria-label="Your avatar cards"><img src="${esc(a ? a.art : 'mascot/shelly-wave.webp')}" alt=""></button>
      <div><h2>${esc(k.name)}</h2><p class="gs-sub">Level ${k.road.level} · ${esc(rk.n)}</p><p class="gs-sub">${plural(balance(k.name), 'Bizzing coin')}</p></div>
      ${R.h.kids.length > 1 && !R.demo ? go('Switch', 'menu') : ''}</article>`;
  const li = (icon, label, sub, act, arg) => `<button class="gs-li" data-act="${act}" data-arg="${arg}">${ico(icon)}<b>${label}</b>${sub ? `<span class="gs-n">${sub}</span>` : ''}</button>`;
  const list = `<div class="gs-list">
      ${li('cards', 'Collection', `${owned} of 96`, 'openCollection', 'avatars')}${li('medal', 'Medals', `${earned(k).length} of ${MEDALS.length}`, 'openCollection', 'medals')}
      ${li('bag', 'Shop', '', 'nav', 'shop')}${li('user', 'My progress', '', 'nav', 'mypage')}${li('gear', 'Settings', '', 'nav', 'settings')}
      ${li('lock', 'Grown-ups', '', 'nav', 'grownups')}${li('help', 'Help', '', 'nav', 'help')}${li('shield', 'Privacy', '', 'nav', 'privacy')}</div>`;
  return `<div class="gs-page">${head('Me')}${card}${list}</div>`;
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
    return `<div class="gs gs-focus" data-gs-look="${mode}">${pre}
      <div class="gs-fbar"><button class="gs-x" data-act="simpleBack" aria-label="Close — back to ${t[1]}">${ico('close')}</button>
        <span class="gs-coins" role="button" tabindex="0" data-act="wallet" aria-label="${balance(k.name)} Bizzing coins">${ico('coin')}<b>${balance(k.name).toLocaleString('en-US')}</b></span></div>
      <main id="main" class="gs-main gs-mainf">${body}</main></div>`;
  }
  const tabs = TABS.map(([id, label, icon]) => `<a class="gs-tab" href="#/${id}" data-act="nav" data-arg="${id}" aria-current="${id === nav ? 'page' : 'false'}">${ico(icon)}<span>${label}</span></a>`).join('');
  return `<div class="gs" data-gs-look="${mode}">${pre}
    <aside class="gs-rail">${brand}<nav class="gs-tabs" aria-label="Primary">${tabs}</nav></aside>
    <div class="gs-top">${brand}<span class="gs-coins" role="button" tabindex="0" data-act="wallet" aria-label="${balance(k.name)} Bizzing coins">${ico('coin')}<b>${balance(k.name).toLocaleString('en-US')}</b></span></div>
    <main id="main" class="gs-main" data-swipe="tabs">${body}</main>
    <nav class="gs-bar" aria-label="Primary">${tabs}</nav></div>`;
}
