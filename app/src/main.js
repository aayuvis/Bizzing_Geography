/* main.js — the shell: boot, hash routing, the question runner, keys, and
   every data-act in one table. */

import { gi, ico } from './icons.js';
import { R } from './runtime.js';
import { Store, pinHash } from './store.js';
import { on, fire, bindRoot, sfx, setSound, setCalm, onSound, ac, toast, confetti, say, hush, setSayRate } from './ui.js';
import * as C from './chrome.js';
import { bindShell } from './bizzing-shell.js';
import { oops } from './mascot.js';
import * as M from './music.js';
import { viewSearch, placeOf, placesReady } from './search.js';
import { missAdd, missDue, missRight, missWrong, keyOf } from './mistakes.js';
import { CATALOGUE, byAvatar, worldNo, canWear, stateOf as avState } from './avatars.js';
import { buy as buyAvatar, buyWorld as buyWorldFam, worldOpen } from './bizzing-avatars.js';
import { byId, drill, correct, worldOf, STOPS, newSeen, remember, vary } from './stops.js';
import * as CZ from './coach.js';
import * as S from './simple.js';
import { isCap, capState, nextSet, setQuestions, capRecord } from './capset.js';
import { newHousehold, newKid, kid, AVATARS, tick, session, GOALS, stopRec, scoreRun, road, stopOpen, lvFor, passLevel, levelOf, CHECK_PASS } from './model.js';
import { byCc } from './geo.js';
import { shuffle, rnd } from './rand.js';
import { storyById } from './data/stories.js';
import * as V from './views.js';
import { toolById, SHELF, loadTool, GAMES, GAME_IDS, metaOf } from './library/index.js';
import { gameTile } from './games/tile.js';
import { bindMaps, restoreMaps, zoomMap, resetMap } from './mapui.js';
import { shapeName, project, regionsReady } from './map.js';
import { regionsOf } from './library/states.js';
import { THEMES, themeOf, isTheme, applyTheme, syncThemeColor } from './themes.js';
import { syncScene } from './scenes.js';
import * as X from './expeditions.js';
import { APP, trackActivity, trackMilestone, familyOff, earn as famEarn, spend, balance as famBalance } from './family.js';
import { xpFor, bonus, newMedals, SHOP, shopOf } from './rewards.js';
import { sendSticker, byStk, markSeen } from './stickers.js';
import { nextStep, nextStopId } from './next.js';
import { LEVELS } from './levels.js';
import { newPlace, placeQuestion, placeAnswer, placeKid, placing, gapsOf } from './place.js';
import { demoHousehold } from './demo.js';
import { expeditionById } from './data/expeditions.js';
import { hintFor, hint2 } from './hints.js';
import { certificatesOf, shareCertificate } from './certificate.js';
import { dayKey } from './rand.js';
import { feedCard, feedEnd, feedHead, bindFeedKeys } from './bizzing-feed.js';
import { feedOn, feedSession, feedRec } from './feed.js';
import { empty } from './mascot.js';

const root = document.getElementById('app');

/* ------------------------------------------------------------- boot */

/* ?demo: a sample explorer with weeks of made-up progress, held in memory only —
   never saved, never written to the family's shared feeds (standard §14).
   ?from=hive: the child came from the Hive; a chip goes back to their day. */
const QS = new URLSearchParams(location.search);
R.demo = QS.has('demo');
try { if (QS.get('from') === 'hive') sessionStorage.setItem('bzg.fromHive', '1'); R.fromHive = sessionStorage.getItem('bzg.fromHive') === '1'; } catch (_) { R.fromHive = QS.get('from') === 'hive'; }
familyOff(R.demo);
R.h = R.demo ? demoHousehold() : Store.loadHousehold() || newHousehold();
R.sound = Store.loadDevice('sound', true); setSound(R.sound);
const mode = Store.loadDevice('mode', null);
const sysDark = matchMedia('(prefers-color-scheme: dark)');
document.documentElement.setAttribute('data-mode', mode || (sysDark.matches ? 'dark' : 'light'));
sysDark.addEventListener && sysDark.addEventListener('change', (e) => { if (!Store.loadDevice('mode', null)) document.documentElement.setAttribute('data-mode', e.matches ? 'dark' : 'light'); });

/* coins only through the family wallet, only for the standard events; a toast says so */
function earn(why, quiet = false) { const k = kid(R.h); if (!k) return 0; const n = famEarn(APP, k.name, why); if (n && !quiet) R.ui.coinToast = (R.ui.coinToast || 0) + n; return n; }
/* every save is a moment to notice a medal: recorded once, so celebrated once */
function checkMedals() {
  const k = kid(R.h); if (!k) return;
  const quiet = k.medalsQuiet; const got = newMedals(k);
  if (quiet) { delete k.medalsQuiet; return; }     // medals earned before medals existed: kept, not re-celebrated
  if (got.length) { R.ui.medalPop = [...(R.ui.medalPop || []), ...got]; for (const m of got) trackMilestone(APP, k.name, m.id.startsWith('world-') ? 'world' : 'mastery', `Medal: ${m.name}`); sfx.level(); confetti(70); }
}
function save() { checkMedals(); if (!R.demo) Store.saveHousehold(R.h); }

/* The Library's context: everything a tool may touch, and no more. */
function libCtx(id) {
  const k = kid(R.h); R.ui.lib = R.ui.lib || {};
  const ui = R.ui.lib[id] || (R.ui.lib[id] = {});
  const data = k.lib[id] || (k.lib[id] = {});
  return {
    id, kid: k, band: k.band, ui, data, save, render, toast, sfx, confetti, say,
    tick: (right) => { tick(k, right, right ? xpFor(k, id) : 0); if (right) earn('right'); save(); },
    known: () => bonus(k, 'known'),             // a capital or flag just became known (two different days)
    earn: (why) => earn(why),
    session: () => session(k), fire: (name, arg) => fire('lib', `${id}|${name}|${arg}`),
    startRun: (title, items, extra = {}) => startRun('lib', title, items, { ...extra, lib: id }),
    go: (nav, arg) => go(nav, arg), openStop: (sid) => fire('openStop', sid),
  };
}

/* ------------------------------------------------------------- routing */

let selfHash = false;
function writeHash(replace = false) {
  const { nav, arg } = R.ui;
  const h = '#/' + nav + (arg ? '/' + encodeURIComponent(arg) : '');
  /* a corrected address REPLACES the bad one: pushing it left #/stop/nope behind, and Back landed on it,
     was corrected to the Atlas again, and Back seemed to repeat the Atlas (audit v4) */
  if (location.hash !== h) { if (replace) history.replaceState(history.state, '', h); else { selfHash = true; location.hash = h; } }
}
/* #/continue (from the Hive): straight to the Continue card's target */
function doContinue() { const k = kid(R.h); if (!k) return go(R.h.kids.length ? 'home' : 'welcome'); const n = nextStep(k); fire(n.act, n.arg); }
function readHash() {
  if (/^#\/continue\b/.test(location.hash || '')) { R.ui.nav = 'home'; return doContinue(); }
  /* the home's links (Bee's home is anchors): a trip, the place of the hour, the word of the hour */
  const hm = /^#\/(trip|place|word)(?:\/(.+))?$/.exec(location.hash || '');
  if (hm && kid(R.h)) { const a = hm[2] ? decodeURIComponent(hm[2]) : ''; if (hm[1] === 'trip') return fire('trip'); if (hm[1] === 'place') return fire('openPlace', a); return fire('openWord', a); }
  const m = /^#\/([a-z]+)(?:\/(.+))?$/.exec(location.hash || '');
  if (m) go(m[1], m[2] ? decodeURIComponent(m[2]) : null, true); else render();
}
addEventListener('hashchange', () => { if (selfHash) { selfHash = false; return; } readHash(); });

/* A link to ONE thing, not its shelf (the owner: "navigation to that specific topic, not the generic
   tool"): #/lib/<tool>/<item> opens the tool ON the item, #/expd/<id>/<day> opens the expedition on that
   day's part with the day lit. FOCUS says what "on the item" means for each tool; test/feed.mjs holds
   every card about one thing to a link like this. */
const FOCUS = {
  /* a country by its code, or a city by its place id (a feed card about a city opens the map on it) */
  explorer: (t, x, id) => { if (/^[A-Z]{2}$/.test(id)) { t.act('sel', id, x); return; }
    placesReady().then(() => { const p = placeOf(id); if (!p) return; t.act('place', JSON.stringify({ cc: p.cc, n: p.n, at: p.at }), x); if (R.ui.nav === 'lib' && R.ui.arg === 'explorer') render(); }); },
  capitals: (t, x, cc) => { t.act('cont', 'All', x); t.act('sel', cc, x); },
  flags: (t, x, cc) => { t.act('sel', cc, x); },
  states: (t, x, id) => { t.act('c', id.split('-')[0], x); t.act('sel', id, x); },
  time: (t, x, id) => { t.act('id', id, x); },
};
function focusTool(id, item) {
  if (!FOCUS[id]) return;
  loadTool(id).then((t) => { if (!t) return; FOCUS[id](t, libCtx(id), item); if (R.ui.nav === 'lib' && R.ui.arg === id) render(); });
}
const ROUTES = new Set(['home', 'atlas', 'world', 'stop', 'road', 'exp', 'expd', 'proj', 'library', 'play', 'lib', 'game', 'me', 'settings', 'shop', 'collection', 'medals', 'help', 'search', 'mistakes', 'coach', 'feed', 'run', 'welcome', 'grownups', 'privacy', 'story', 'learn', 'review', 'explore', 'mypage', 'swipe']);
function go(nav, arg = null, fromHash = false) {
  let focus = null;
  if ((nav === 'lib' || nav === 'expd') && arg && arg.includes('/')) { const i = arg.indexOf('/'); focus = arg.slice(i + 1); arg = arg.slice(0, i); }
  if (nav === 'expd' && focus) { const j = X.partOfDay(arg, focus); if (j != null && j >= 0) { R.ui.part = j; R.ui.focusDay = focus; } }
  else if (nav === 'expd') R.ui.focusDay = null;
  if (nav === 'run' && !R.run) nav = 'home';
  if (nav !== 'run' && R.run) R.run = null;
  /* a link to something that is not there lands on its shelf AND says so in the address (#/lib/nope was the audit's trap) */
  const asked = nav;
  if (!ROUTES.has(nav)) { nav = 'home'; arg = null; }          // #/qqq: Home, and the address is corrected (was kept)
  if (nav === 'stop' && !byId[arg]) { nav = 'atlas'; arg = null; }
  if (nav === 'lib' && GAME_IDS.has(arg)) nav = 'game';     // a game is on the Play shelf, wherever it was linked from
  if (nav === 'lib' && !SHELF.some((t) => t.id === arg)) { nav = 'library'; arg = null; }
  if (nav === 'game' && !GAME_IDS.has(arg)) { nav = 'play'; arg = null; }
  if (nav === 'world' && !worldOf(arg)) { nav = 'atlas'; arg = null; }
  if (nav === 'story' && !storyById(arg)) { nav = 'atlas'; arg = null; }
  /* the five-tab layout's own tabs land on their nearest screen in the original layout */
  if (!S.simpleOn() && ({ learn: 1, review: 1, explore: 1 })[nav]) { nav = { learn: 'atlas', review: 'mistakes', explore: 'library' }[nav]; arg = null; }
  /* the Coach is a pill on Review there; the swipe cards belong to that layout (and to a child whose feed is on) */
  if (S.simpleOn() && nav === 'coach' && kid(R.h)) { nav = 'review'; R.ui.sRev = 'coach'; }
  if (nav === 'swipe' && (!S.simpleOn() || !feedOn(R.h) || !kid(R.h))) nav = 'home';
  if (nav === 'learn' && R.ui.nav !== 'learn') R.ui.sLv = 0;
  if (S.TAB_IDS.has(nav)) R.ui.sTab = nav;
  if (nav === 'story' && (R.ui.nav !== 'story' || R.ui.arg !== arg)) R.ui.storyPage = 0;
  const corrected = fromHash && nav !== asked;
  if (nav !== asked) fromHash = false;
  if (nav === 'grownups' && R.ui.nav !== 'grownups') { R.ui.gate = false; R.ui.gateIn = ''; }
  if (nav !== R.ui.nav) R.ui.prev = R.ui.nav;
  R.ui.nav = nav; R.ui.arg = arg; R.ui.confirm = null; R.ui.menu = false; R.ui.drawer = false; R.ui.sheet = null;
  hush();
  if (!fromHash) writeHash(corrected);
  render();
  if (!fromHash) scrollTo(0, 0);
  if (nav === 'lib' && focus) focusTool(arg, focus);
  if (nav === 'expd' && R.ui.focusDay) requestAnimationFrame(() => { const el = root.querySelector('.crs-step.focus'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); } });
}

/* ------------------------------------------------------------- render */

function screen() {
  const k = kid(R.h), n = R.ui.nav;
  if (n === 'privacy') return V.viewPrivacy();
  if (n === 'settings' && !k) return C.viewSettings();
  if (n === 'help') return C.viewHelp();
  if (n === 'grownups') return V.viewGrownups();
  if (n === 'run' && R.run) return V.viewRun();
  if (!k || n === 'welcome') return V.viewWelcome();
  switch (n) {
    case 'atlas': return V.viewAtlas();
    case 'world': return worldOf(R.ui.arg) ? V.viewWorld(R.ui.arg) : V.viewAtlas();
    case 'story': return V.viewStory(R.ui.arg);
    case 'stop': return stopOpen(R.h, k, R.ui.arg) || X.expAllows(k, R.ui.arg) ? V.viewStop(R.ui.arg) : V.viewWorld(byId[R.ui.arg].world);
    case 'road': return V.viewRoad();
    case 'exp': return X.viewHub(k, V.pageHead);
    case 'expd': return X.viewExpedition(k, R.ui.arg, V, { part: R.ui.part, focus: R.ui.focusDay });
    case 'proj': return X.viewProject(k, R.ui.arg, V);
    case 'library': return libraryView();
    case 'play': return playView();
    case 'lib': case 'game': {
      if (toolById[R.ui.arg]) return toolView(toolById[R.ui.arg]);
      const meta = metaOf(R.ui.arg); if (!meta) return n === 'game' ? playView() : libraryView();
      loadTool(meta.id).then(() => { if (isTool() && R.ui.arg === meta.id) render(); });
      return `<section class="tool-page">${V.pageHead(`${gi(meta.glyph)} ${meta.name}`, '', n === 'game' ? V.back('nav', 'Play', 'play') : V.back('nav', 'Library', 'library'))}<div class="card center-card"><p class="muted">Opening ${V.esc(meta.name)}…</p></div></section>`;
    }
    case 'me': if (S.simpleOn()) return S.tabView('me'); // falls through to My page in the original layout
    case 'mypage': { const out = C.viewMe(); markSeen(k); return out; }   // a new sticker is shown once as new, then kept
    case 'learn': case 'review': case 'explore': return S.tabView(n);
    case 'settings': return C.viewSettings();
    case 'shop': return C.viewShop();
    case 'collection': return C.viewCollection();
    case 'medals': return C.viewMedals();
    case 'help': return C.viewHelp();
    case 'search': return viewSearch(R.ui.q || R.ui.arg || '');
    case 'mistakes': return V.viewMistakes();
    case 'coach': return V.viewCoach();
    case 'feed': return viewFeed(k);
    case 'swipe': return viewSwipe(k);
    default: return S.simpleOn() ? S.tabView('home') : V.viewHome();
  }
}
/* the Play tab: the flagship as a big painted card, then every game */
const isTool = () => R.ui.nav === 'lib' || R.ui.nav === 'game';
const playView = () => {
  const k = kid(R.h);
  return `<section class="play-page">${V.pageHead('Play')}<div class="gt-grid">${GAMES.map((g, i) => gameTile(g, (k.lib || {})[g.id], V.esc, i ? 'play-card' : 'play-hero')).join('')}</div></section>`;
};
/* My Feed (§6a): the index loads with the route, never on the first screen; a card's words load in
   its road's group (data/feed/g-L<n>.js, g-any.js), and only the groups today's session uses */
let FEED = null, feedLoading = false, FEED_BY = {};
const FEED_G = {}, feedGroup = (g) => FEED_G[g] || (FEED_G[g] = import(`./data/feed/g-${g}.js`).then((m) => Object.assign(FEED_BY, m.CARDS)));
function feedItems() {
  if (FEED || feedLoading) return FEED;
  feedLoading = true;
  import('./data/feed/index.js').then((m) => { FEED = m.INDEX; if (R.ui.nav === 'feed' || R.ui.nav === 'swipe') render(); });
  return null;
}
function viewFeed(k) {
  /* the owner: no subtitle saying what a feed is, no end card explaining that it ended */
  const head = feedHead({ name: 'My Feed' }).replace(/<small>[\s\S]*?<\/small>/, '');
  if (!feedOn(R.h)) return `<section class="feed-page">${head}${empty('My Feed is switched off on this device. A grown-up can switch it back on behind the PIN.', btn0('Home', 'home'))}</section>`;
  const items = feedItems(), wait = `<section class="feed-page">${head}<div class="card center-card" role="status"><p class="muted">Opening your feed…</p></div></section>`;
  if (!items) return wait;
  const list = feedSession(R.h, k, items); save();
  const need = [...new Set(list.map((x) => items.find((i) => i.id === x.id).g))];
  if (list.some((x) => !FEED_BY[x.id])) { Promise.all(need.map(feedGroup)).then(() => { if (R.ui.nav === 'feed') render(); }); return wait; }
  const play = R.ui.feedPlay || (R.ui.feedPlay = {});
  return `<section class="feed-page">${head}<div class="bzf-list" data-feed="1">${list.map((x) => feedCard(FEED_BY[x.id], x, play[x.id] || {})).join('')}${feedEnd({ href: '#/continue', label: 'Continue your journey' }).replace(/<p class="bzf-body">[\s\S]*?<\/p>/, '')}</div></section>`;
}
/* Swipe cards (swipe.js, Bee's): the same index and the same groups as the feed, dealt twelve at a time */
let SW = null, swAsked = false, swFly = 0;
function viewSwipe(k) {
  if (!SW && !swAsked) { swAsked = true; import('./swipe.js').then((m) => { SW = m; if (R.ui.nav === 'swipe') render(); }, () => { swAsked = false; }); }
  const items = feedItems(), wait = '<section class="sw"><p class="sw-wait" role="status">Dealing your cards…</p></section>';
  R.ui.swBar = '';
  if (!SW || !items) return wait;
  const S0 = SW.rec(k); if (!S0.cards.length && S0.r < SW.ROUNDS) { SW.deal(R.h, k, items); save(); }
  if (S0.cards.some((x) => !items.some((i) => i.id === x.id))) { S0.cards = []; SW.deal(R.h, k, items); save(); }   // a card a new build no longer has
  R.ui.swBar = SW.bar(k);
  if (S0.cards.some((x) => !FEED_BY[x.id])) { Promise.all([...new Set(S0.cards.map((x) => x.g))].map(feedGroup)).then(() => { if (R.ui.nav === 'swipe') render(); }); return wait; }
  setTimeout(() => { SW.fit(); const b = document.querySelector('.sw-next'); if (b && R.ui.nav === 'swipe' && !b.closest('.sw-top:not(.yes):not(.oops):has(.sw-o)')) b.focus({ preventScroll: true }); }, 0);
  return SW.view(k, FEED_BY);
}
addEventListener('resize', () => { if (SW && R.ui.nav === 'swipe') SW.fit(); });
on('openSwipe', () => go('swipe'));
on('swMore', () => { const k = kid(R.h); if (k && k.swipe && k.swipe.r < 4) { k.swipe.cards = []; k.swipe.at = 0; } go('swipe'); });
on('swPick', (i) => {
  const k = kid(R.h), a = SW && !swFly && SW.answer(k, FEED_BY, +i); if (!a) return;
  tick(k, a.right, 0); if (a.pay) earn('right'); a.right ? sfx.good() : sfx.bad(); save(); render();
});
function swTurn(d, way) {
  const k = kid(R.h), el = document.querySelector('.sw-top:not(.sw-fin)'); if (!SW || !el || swFly) return;
  if (d < 0 && !SW.rec(k).at) { el.style.transform = ''; return; }
  const then = () => { swFly = 0; if (R.ui.nav !== 'swipe') return; const end = SW.turn(k, d); if (end) { session(k); const q = SW.rec(k).cards.filter((x) => x.a != null); if (q.filter((x) => x.r).length * 2 >= q.length) { sfx.level(); confetti(40); } } save(); hush(); render(); const t = document.querySelector('.sw-top'); if (t) t.classList.add(d < 0 ? 'sw-back' : 'sw-in'); };
  if (Store.loadDevice('motion', false) || matchMedia('(prefers-reduced-motion:reduce)').matches) return then();
  el.classList.add('sw-out-' + (way || (d < 0 ? 'r' : 'l'))); swFly = setTimeout(then, 180);
}
on('swNext', () => swTurn(1));
on('swBack', () => swTurn(-1));
{ /* the card goes with the finger: left or up is the next one, right or down the one before */
  let D = null, ate = 0;
  root.addEventListener('pointerdown', (e) => { const el = e.target.closest && e.target.closest('.sw-top:not(.sw-fin)'); D = el && !swFly && e.button === 0 ? { el, x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now(), on: false } : null; });
  addEventListener('pointermove', (e) => { if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x, dy = e.clientY - D.y; if (!D.on && Math.hypot(dx, dy) < 9) return; D.on = true; D.el.style.transform = `translate(${dx}px,${dy * 0.6}px) rotate(${(dx / 26).toFixed(2)}deg)`; });
  const rest = (el) => { el.classList.add('sw-rest'); el.style.transform = ''; setTimeout(() => el.classList.remove('sw-rest'), 220); };
  addEventListener('pointerup', (e) => { const d = D; D = null; if (!d || !d.on || e.pointerId !== d.id) return; ate = Date.now();
    const dx = e.clientX - d.x, dy = e.clientY - d.y, far = Date.now() - d.t < 300 ? 45 : 85, side = Math.abs(dx) > Math.abs(dy), v = side ? dx : dy;
    if (Math.abs(v) < far || (v > 0 && !SW.rec(kid(R.h)).at)) return rest(d.el);
    swTurn(v < 0 ? 1 : -1, side ? (v < 0 ? 'l' : 'r') : (v < 0 ? 'u' : 'd')); });
  addEventListener('pointercancel', () => { if (D && D.on) rest(D.el); D = null; });
  root.addEventListener('click', (e) => { if (Date.now() - ate < 250 && e.target.closest('.sw-top')) { e.stopPropagation(); e.preventDefault(); } }, true);   // a drag that ends on an answer is not an answer
}
const btn0 = (label, nav) => `<button class="btn" data-act="nav" data-arg="${nav}">${label}</button>`;
/* a card's question: options in the engine's order; a right answer pays one coin, once; a wrong one
   holds with the right answer named, until Continue */
root.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-bzf]'); if (!b || R.ui.nav !== 'feed') return;
  const id = b.dataset.id, it = FEED_BY[id], k = kid(R.h); if (!it || !it.play || !k) return;
  const play = R.ui.feedPlay || (R.ui.feedPlay = {});
  if (b.dataset.bzf === 'ans') {
    if (play[id] && play[id].st) return;
    const o = +b.dataset.o, f = feedRec(k);
    if (o === 0) { play[id] = { st: 'right', o }; sfx.good(); if (!f.paid[id]) { f.paid[id] = Date.now(); earn('right'); save(); } }
    else { play[id] = { st: 'wrong', o }; sfx.bad(); }
  } else if (b.dataset.bzf === 'cont') play[id] = { st: 'shown', o: (play[id] || {}).o };
  render();
  const card = root.querySelector(`.bzf-card[data-id="${CSS.escape(id)}"]`);
  if (card) (card.querySelector('[data-bzf=cont], .bzf-row a') || card).focus({ preventScroll: true });
});
bindFeedKeys();
const libraryView = () => `<section>${V.pageHead('The Explorer’s Library')}
  <div class="lib-grid">${SHELF.map(V.libTile).join('')}</div></section>`;
on('openGame', (id) => go('game', id));
function toolView(tool) {
  let body;
  try { body = tool.view(libCtx(tool.TOOL.id)); } catch (e) { console.error(e); body = oops('Something went wrong in this tool. It is not your fault — try it again.', `<button class="btn primary" data-act="openTool" data-arg="${tool.TOOL.id}">Try again</button>`); }
  if (GAME_IDS.has(tool.TOOL.id)) return `<section class="tool-page game-page tool-${tool.TOOL.id}">${body}</section>`;
  return `<section class="tool-page tool-${tool.TOOL.id}">${V.pageHead(`${gi(tool.TOOL.glyph)} ${tool.TOOL.name}`, '', V.back('nav', 'Library', 'library'))}${body}</section>`;
}

let focusId = null, woPic = {}, autoReadAt = '', lastLoopTheme = null, lastStingWorld = null;
M.attach(ac); onSound((secs) => M.duck(secs || 0.9));
function render() {
  const a = document.activeElement;
  focusId = a && a.id ? a.id : null;
  const caret = a && a.selectionStart != null ? a.selectionStart : null;
  /* the active child's theme; on the welcome's last step, the world being chosen */
  const th = (!kid(R.h) || R.ui.nav === 'welcome') && R.ui.draft && R.ui.draft.step === 3 ? R.ui.draft.theme : themeOf(kid(R.h));
  applyTheme(th);
  const kk = kid(R.h), html = document.documentElement; html.setAttribute('data-frame', kk ? shopOf(kk).frame : 'plain');
  /* the device's comfort and look settings (standard §5) */
  html.toggleAttribute('data-bz-dark', html.getAttribute('data-mode') === 'dark');
  html.setAttribute('data-text', Store.loadDevice('text', 'm'));
  if (Store.loadDevice('motion', false)) html.setAttribute('data-motion', 'reduced'); else html.removeAttribute('data-motion');
  html.classList.toggle('calm', !!Store.loadDevice('calm', false));
  html.classList.toggle('gs-on', S.simpleOn());   // the five-tab layout: plain ground, no living scene
  setCalm(!!Store.loadDevice('calm', false));
  if (kk) setSayRate((kk.prefs || {}).rate || 1);
  /* music: the world's loop, home's, or the games' (a run is a game) */
  const nav = R.ui.nav, loop = nav === 'run' || (isTool() && C.inGame()) ? 'game' : nav === 'home' || nav === 'welcome' ? 'home' : th;
  M.want(loop, { on: !!Store.loadDevice('music', true), calm: !!Store.loadDevice('calm', false), vol: Store.loadDevice('vol', 40), sting: loop === th && lastLoopTheme !== th && lastLoopTheme != null });
  if (loop === th) lastLoopTheme = th;
  if (nav === 'world' && lastStingWorld !== R.ui.arg) M.worldSting(R.ui.arg);   // entering a world: its own sting, once
  lastStingWorld = nav === 'world' || nav === 'stop' || nav === 'story' ? (nav === 'world' ? R.ui.arg : lastStingWorld) : null;
  if (R.ui.coinToast) { const c = R.ui.coinToast; R.ui.coinToast = 0; setTimeout(() => toast(`+${c} Bizzing ${c === 1 ? 'coin' : 'coins'}`), 0); }
  syncScene(th, R.ui.nav === 'run' || Store.loadDevice('still', false) || Store.loadDevice('motion', false));   // a quiz run gets a still, faded scene
  const stage = isTool() && GAME_IDS.has(R.ui.arg) && !!toolById[R.ui.arg];
  html.classList.toggle('gx-on', stage);
  root.innerHTML = C.shell(screen(), { home: R.ui.nav === 'home' && !!kid(R.h), stage });
  starsToIcons(root);
  restoreMaps(root);
  root.querySelectorAll('.wo-view').forEach((v) => {   // a new picture starts in the middle; a re-render keeps where the child looked
    const src = (v.querySelector('img:not(.wo-bg)') || {}).src;
    if (v.scrollWidth > v.clientWidth) v.scrollLeft = src === woPic.src ? woPic.x : (v.scrollWidth - v.clientWidth) / 2;
    v.addEventListener('scroll', () => { woPic = { src, x: v.scrollLeft }; }, { passive: true });
    woPic = { src, x: v.scrollLeft };
  });
  root.querySelectorAll('[data-center]').forEach((v) => { if (v.scrollWidth > v.clientWidth && !v.dataset.done) { v.scrollLeft = (v.scrollWidth - v.clientWidth) / 2; v.dataset.done = '1'; } });
  root.querySelectorAll('.seg .on').forEach((b) => { const s = b.parentElement; if (s.scrollWidth > s.clientWidth) s.scrollLeft = b.offsetLeft - (s.clientWidth - b.offsetWidth) / 2; });
  const af = root.querySelector('.mp-card [data-act=medalOk], [data-autofocus] .gmap, [data-autofocus].pop');
  if (af) af.focus({ preventScroll: true });
  else if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); if (caret != null && el.setSelectionRange) try { el.setSelectionRange(caret, caret); } catch (_) {} } }
  document.title = 'Bizzing Geography';
  if (stage && toolById[R.ui.arg].mount) toolById[R.ui.arg].mount(root, libCtx(R.ui.arg));   // a game's own drawing (the globe) goes back in
  if (stage) fitPins();
  root.querySelectorAll('[data-end]').forEach((el) => { el.scrollLeft = el.scrollWidth; });
  /* a score counts up to itself (F3) */
  root.querySelectorAll('[data-count]').forEach((el) => {
    const to = +el.dataset.count; if (matchMedia('(prefers-reduced-motion: reduce)').matches || !to) return;
    const t0 = performance.now(), fmt = (n) => Math.round(n).toLocaleString('en-US');
    const step = (t) => { const p = Math.min(1, (t - t0) / 700); el.textContent = fmt(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    el.textContent = '0'; requestAnimationFrame(step);
  });
  /* 6–7: each new question reads itself (the child can still tap 🔊 again); older on tap */
  const kr = kid(R.h), rr = R.run;
  if (rr && !rr.over && !rr.fb && kr && V.autoRead(kr) && R.sound && autoReadAt !== rr.items.length + ':' + rr.i + rr.title) { autoReadAt = rr.items.length + ':' + rr.i + rr.title; setTimeout(() => readOut('#q-text, .choice-row'), 250); }
}
R.render = render;
/* on a game's stage a map is as big as the window allows, so its pins and names are sized back to the screen's own pixels */
function fitPins() {
  root.querySelectorAll('.gx:not(.gx-tw) .gmap svg').forEach((svg) => { const v = svg.viewBox.baseVal, r = svg.getBoundingClientRect(); if (r.width && v.width) svg.style.setProperty('--lab', (1000 / (Math.min(r.width / v.width, r.height / v.height) * v.width)).toFixed(3)); });
}
addEventListener('resize', () => { if (document.documentElement.classList.contains('gx-on')) fitPins(); });
/* ★ is drawn as the family's star icon wherever it sits in a control or heading — some
   systems paint the character as a coloured emoji (§9: no emoji in controls) */
const STAR = '<svg class="ico st" viewBox="0 0 24 24" aria-hidden="true"><path class="d" d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.9z"/></svg>';
function starsToIcons(el) {
  for (const host of el.querySelectorAll('button, .chip, h1, h2, h3, [role=tab], nav, .stars')) {
    const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT), hit = [];
    while (w.nextNode()) if (w.currentNode.nodeValue.includes('★')) hit.push(w.currentNode);
    for (const t of hit) { const sp = document.createElement('span'); sp.className = 'st-txt'; sp.innerHTML = t.nodeValue.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/★/g, STAR); t.replaceWith(sp); }
  }
}

/* ------------------------------------------------------------- the runner */

/* the run's back pill names where it goes (quitRun): never a bare "Stop" */
function backLabel(r) {
  if (r.kind === 'lib') return (toolById[r.lib] && toolById[r.lib].TOOL.name) || 'Library';
  if (r.kind === 'drill') return (byId[r.stop] || {}).title || 'The stop';
  if (r.kind === 'sprint') return (expeditionById[r.exp] || {}).name || 'The expedition';
  if (r.kind === 'mist') return 'My mistakes';
  if (r.kind === 'check') return 'Your journey';
  if (r.kind === 'trial') return 'Back';
  return 'Home';
}
function startRun(kind, title, items, extra = {}) {
  if (!items.length) { toast('Nothing to ask here yet.'); return; }
  /* a mixed set, never all choosing: Library quizzes, the trip and level checks (stops.js vary) */
  if (kind === 'lib' || kind === 'trip' || kind === 'check') items = vary(items, rnd);
  const kk0 = kid(R.h);
  /* a stop's own drill is mixed too (audit v4: 97% choosing): about a third asked another way — for a 6–7 a
     tap on the map only, never spelling a name out */
  if (kind === 'drill') items = vary(items, rnd, 0.3, kk0 && kk0.band === '6-7' ? ['map'] : ['map', 'type']);
  R.run = { kind, title, items, i: 0, results: [], fb: null, over: false, t0: Date.now(), coins: 0, hints: {}, bal0: kk0 ? famBalance(kk0.name) : 0, stars0: extra.stop && kk0 ? ((kk0.stops[extra.stop] || {}).stars || 0) : null, ...extra };
  R.run.back = backLabel(R.run);
  R.ui.mapPick = null;
  go('run');
}
function answer(given) {
  const run = R.run; if (!run || run.fb || run.over) return;
  const q = run.items[run.i], right = correct(q, given), k = kid(R.h);
  const givenName = q.kind !== 'map' ? '' : q.region ? ((regionsOf(q.region).find((s) => s.id === given) || {}).name || '') : byCc[given] ? byCc[given].name : shapeName(given);
  run.fb = { right, given, givenName };
  if (q.kind === 'map' && !q.targetName) q.targetName = byCc[q.target] ? byCc[q.target].name : q.target;
  run.results.push({ right });
  const hinted = !!(run.hints || {})[run.i];
  if (k && run.kind !== 'trial') {
    const place = run.kind === 'place', src = run.kind === 'drill' ? run.stop : run.kind === 'lib' ? run.lib : run.kind === 'sprint' ? 'exp:' + run.exp : run.kind;
    /* a hint halves the reward: the answer still counts, but a hinted right one pays no coin and no rank */
    tick(k, right, right && !hinted && !place ? xpFor(k, src, run.kind === 'drill' ? { stop: run.stop, lv: run.lv } : {}) : 0);
    if (right && !hinted && !place) run.coins = (run.coins || 0) + earn('right', true);
    /* the mistakes deck (F3): a miss is kept, with its picture, and comes back after a gap */
    /* a capital is one record, wherever it is asked */
    if (q.cap) capRecord(k, q.cap, right);
    if (q.missKey) { const r2 = right ? missRight(k, q.missKey) : missWrong(k, q.missKey); run.fb.deck = r2; }
    else if (!right && !place) missAdd(k, q, q.from || (run.kind === 'drill' && byId[run.stop] ? byId[run.stop].title : run.title));
    /* the first right answer this explorer ever gives is a moment (A8) — not the sign-up */
    if (right && !k.firstRight) { k.firstRight = Date.now(); R.ui.firstPop = q.kind === 'map' ? `You found ${q.targetName || 'it'} on the map. Every place you find stays found.` : `“${q.ans}” — right first time. That is how explorers start.`; confetti(60); setTimeout(() => sfx.level(), 350); }
  }
  if (run.kind === 'place' && k && placing(k)) {   // the ladder moves with each answer, and is kept as it goes
    placeAnswer(k.road.place, q.stop, right);
    const nq = k.road.place.due && placeQuestion(k.road.place, rnd, run.seen);
    if (nq) { remember(run.seen, nq); run.items.push(nq); }
  }
  if (run.kind === 'ten' && k && k.ten) { k.ten.res.push(right ? 1 : 0); if (k.ten.res.length >= run.items.length) k.ten.done = true; }   // kept as it goes, so half a set waits
  if (run.kind === 'lib' && toolById[run.lib] && toolById[run.lib].answered) toolById[run.lib].answered(q, right, libCtx(run.lib));
  save();
  right ? sfx.good() : sfx.bad();
  render();
  /* the family rule: a right answer moves on by itself; a wrong one waits */
  const at = run.i;   // only this question: Enter may already have moved on, and the next one's feedback must wait to be read
  if (right) setTimeout(() => { if (R.run === run && run.fb && run.i === at) nextQ(); }, q.why ? 1500 : 900);
}
function nextQ() {
  const run = R.run; if (!run) return;
  run.fb = null; run.i++; run.typed = ''; run.order = [];
  if (run.i >= run.items.length) finish(run);
  render();
}
function finish(run) {
  run.over = true;
  const k = kid(R.h), right = run.results.filter((r) => r.right).length, n = run.results.length;
  if (run.kind === 'trial') { R.trial = { right, n }; run.summary = { lines: [right ? 'That is how it works: read, think, answer. Make your explorer and the journey starts here.' : 'Not this time — that is how you learn. Make your explorer and the journey starts here.'], buttons: [] }; return; }
  if (n) session(k);   // one notch on Today’s ring
  if (run.kind === 'drill') {
    const caps = isCap(run.stop) ? capState(k, run.stop) : null, res = scoreRun(k, run.stop, run.lv, right, n, Date.now(), !caps || caps.all);
    const rd = road(k);
    const best = Math.round((100 * right) / n) >= (stopRec(k, run.stop).best || 0) && res.passed;
    run.summary = { stars: res.stars, lines: [res.passed ? `You ${res.firstPass ? 'passed' : 'walked'} <b>${V.esc(byId[run.stop].title)}</b> with ${right} of ${n}${best && stopRec(k, run.stop).runs > 1 ? ' — your best yet' : ''}${res.gained ? ` · ${'★'.repeat(res.stars)}` : ''}.` : `${right} of ${n} on ${V.esc(byId[run.stop].title)}. ${caps && n !== 10 ? 'Seven in ten' : 'Seven right'} passes it — read the lesson again, then have another go.`] };
    if (caps) run.summary.lines.push(caps.all ? `You have every capital here: all <b>${caps.ask.length}</b>.` : `You have <b>${caps.got.length}</b> of ${caps.ask.length} capitals.`);
    if (caps && !caps.all) run.summary.buttons = [V.btn(`Next ${Math.min(10, caps.ask.length - caps.got.length)} capitals →`, 'openStop', run.stop, 'big'), ...(res.passed && rd.next ? [V.btn(`Next stop: ${byId[rd.next.stop].title}`, 'openStop', rd.next.stop, 'ghost')] : [])];
    else if (res.passed && nextStopId(k)) run.summary.buttons = [V.btn(`Next stop: ${byId[nextStopId(k)].title} →`, 'openStop', nextStopId(k), 'big')];
    if (res.passed && rd.all) run.summary.lines.push(`Every stop on Level ${rd.L.n} is done. Take the level check to open the next level.`);
    if (res.slipped) run.summary.lines.push(`This stop had not been practised for a few weeks and slipped: ${'★'.repeat(res.stars)} now. One more pass brings it back.`);
    if (res.reviewed) run.summary.lines.push('Reviewed after a few weeks — still yours.');
    if (res.gained) { sfx.level(); confetti(30); }
    k.last = { k: res.passed ? 'stop' : 'try', title: byId[run.stop].title, at: Date.now(), right, n };
    if (res.passed && res.firstPass) { bonus(k, 'stop'); earn('stop'); }
    if (res.passed && res.gained) trackMilestone(APP, k.name, 'stop', `Passed ${byId[run.stop].title}`);
  } else if (run.kind === 'check') {
    const pass = right / n >= CHECK_PASS;
    earn('contest');
    if (pass) { bonus(k, 'level'); earn('mastered'); const L = passLevel(k); k.last = { k: 'check', title: `Level ${L}`, at: Date.now() }; trackMilestone(APP, k.name, 'band', `Reached Level ${L}: ${levelOf(L).name}`); run.summary = { stars: 3, lines: [`Level check passed. Welcome to Level ${L}: ${levelOf(L).name}.`] }; sfx.level(); confetti(60); }
    else run.summary = { stars: right / n >= 0.6 ? 1 : 0, lines: [`Ten right opens the next level. Walk a few more stops on your road, then try again.`] };
  } else if (run.kind === 'sprint') {
    run.summary = X.finishDay(k, run, right, n);
    earn('stop'); if (run.summary.big) { bonus(k, 'part'); earn('mastered'); }
    k.last = { k: 'exp', title: (expeditionById[run.exp] || {}).name || run.title, at: Date.now() };
    if (run.summary.big) { sfx.level(); confetti(40); }
  } else if (run.kind === 'trip' || run.kind === 'ten') {
    earn('stop'); if (run.kind === 'ten' && k.ten) { k.ten.done = true; k.ten.items = []; }
    k.trips = k.trips || {}; k.trips[dayKey()] = { n, right };
    const ks = Object.keys(k.trips).sort(); while (ks.length > 30) delete k.trips[ks.shift()];
    run.summary = { lines: [`You practised ${[...new Set(run.items.map((q) => q.from).filter(Boolean))].join(', ')}.`] };
    if (right >= n - 1) { sfx.level(); confetti(25); }
  } else if (run.kind === 'warm') {
    run.summary = { only: true, lines: ['Next, let us find your level. The questions get harder as you go, so nobody gets them all — tap “I don’t know this yet” whenever you like.'], buttons: [V.btn(`Find my level ${'→'}`, 'findLevel', '', 'primary big')] };
  } else if (run.kind === 'place') {
    const P = k.road.place, was = k.road.level, lv = placeKid(k, P, dayKey(), (run.was || {}).gaps), L = levelOf(lv), gaps = gapsOf(k), first = nextStopId(k);
    run.summary = { only: true, title: `Level ${lv} · ${V.esc(L.name)}`, lines: [P.again && lv === was ? 'This is still the right level for you.' : `${P.again ? 'You have moved up.' : 'This is where your journey starts.'} ${V.esc(L.blurb)}`],
      buttons: first ? [V.btn(`${P.again ? 'Next stop' : 'First stop'}: ${V.esc(byId[first].title)} ${'→'}`, 'warmNext', first, 'primary big')] : [V.btn('Done', 'endRun', '', 'primary big')] };
    if (gaps.length) run.summary.lines.push(`Before that, ${gaps.length === 1 ? 'one stop' : gaps.length + ' stops'} to catch up on: ${gaps.map((g) => `<b>${V.esc(byId[g].title)}</b>`).join(', ')}.`);
    if (!P.again || lv > was) { trackMilestone(APP, k.name, 'band', `Placed on Level ${lv}: ${L.name}`); sfx.level(); confetti(40); }
  } else if (run.kind === 'mist') {
    const left = missDue(k).length;
    k.last = { k: 'mist', title: 'My mistakes', at: Date.now(), right, n };
    run.summary = { lines: [`${right} of ${n} came back right after the gap${right === n ? ' — every one' : ''}.`, left ? `${left} more ${left === 1 ? 'is' : 'are'} ready.` : ''].filter(Boolean) };
    if (right) earn('stop');
  } else if (run.kind === 'lib') {
    const t = toolById[run.lib];
    run.summary = t && t.done ? t.done(run, libCtx(run.lib)) : null;
  }
  /* F4: the finish names what was practised, how long it took, what it earned and what is next */
  run.summary = run.summary || {};
  run.summary.secs = Math.round((Date.now() - run.t0) / 1000);
  run.summary.coins = run.kind === 'place' ? null : Math.max(0, famBalance(k.name) - run.bal0);
  run.summary.practised = run.kind === 'place' ? [] : [...new Set(run.items.map((q) => q.from || (q.stop && byId[q.stop] && byId[q.stop].title)).filter(Boolean))].slice(0, 4);
  if (run.stars0 != null && run.summary.stars != null) run.summary.starsUp = Math.max(0, (run.summary.stars || 0) - run.stars0);
  if (!run.summary.next && !run.summary.only) { const nx = nextStep(k); run.summary.next = { act: nx.act, arg: nx.arg, title: nx.html ? String(nx.title).replace(/<[^>]+>/g, '') : nx.title }; }
  if (right / Math.max(1, n) >= 0.7) sfx.finish();
  save();
}

/* ------------------------------------------------------------- actions */

on('nav', (a) => go(a || 'home'));
/* the five-tab layout (simple.js): a screen and its item in one argument, Continue, the one close button, a trap, the switch */
on('to', (a) => { const [n, x] = String(a).split('|'); go(n, x || null); });
on('continue', () => doContinue());
on('simpleBack', () => { R.run = null; go(R.ui.sTab || 'home'); });
/* a game's one way out: from a round to the game's first page, from there to where the games are */
on('gameX', () => {
  const id = R.ui.arg, t = toolById[id], u = (R.ui.lib || {})[id] || {};
  if (id === 'tradewinds' ? t && !u.title && (kid(R.h).lib.tradewinds || {}).save : u.g) { t.act(id === 'tradewinds' ? 'title' : 'home', '', libCtx(id)); render(); return; }
  if (S.simpleOn()) fire('simpleBack'); else go('play');
});
on('coachOpen', (t) => { R.ui.coachTrap = t; go('coach'); });
on('layout', () => { Store.saveDevice('layout', S.simpleOn() ? 'original' : 'simple'); go('home'); });
on('openWorld', (w) => { R.ui.pick = null; go('world', w); });
on('openStory', (w) => go('story', w));
on('storyPage', (i) => { R.ui.storyPage = +i; hush(); render(); storyRead(); const b = root.querySelector('.st-nav .primary') || root.querySelector('.st-nav button'); if (b) b.focus({ preventScroll: true }); });
/* the youngest band hears each page read in the device's own voice, as they hear every question */
function storyRead() { const k = kid(R.h); if (k && V.autoRead(k) && R.sound) setTimeout(() => readOut('#story .st-text'), 250); }
on('pickStop', (id) => { R.ui.pick = id; render(); });
on('openStop', (id) => { if (!stopOpen(R.h, kid(R.h), id) && !X.expAllows(kid(R.h), id)) { toast('That stop opens on a later level.'); return; } go('stop', id); });
on('openTool', (id) => go('lib', id));
/* the place of the hour: Where on Earth? opens on THAT postcard, not on its menu */
on('openPlace', (id) => { loadTool('geoguess').then((t) => { t.act('place', id, libCtx('geoguess')); go('lib', 'geoguess'); }); });
on('openEra', (id) => { loadTool('time').then((t) => { t.act('id', id, libCtx('time')); go('lib', 'time'); }); });
on('openLandmark', (id) => { loadTool('landmarks').then((t) => { t.act('sel', id, libCtx('landmarks')); go('lib', 'landmarks'); }); });
/* expeditions: the engine decides what a day is; the host only goes, runs or toasts */
on('expOpen', (id) => { R.ui.part = null; go('expd', id); });
on('expPart', (j) => { R.ui.part = +j; render(); });
/* a project's builder: every control is data-act="proj", arg "name|value" */
on('proj', (a) => { const i = String(a).indexOf('|'), msg = X.projAct(kid(R.h), R.ui.arg, a.slice(0, i), a.slice(i + 1)); save(); if (msg) toast(msg); render(); });
on('projDone', () => {
  const k = kid(R.h), msg = X.projAct(k, R.ui.arg, 'done');
  if (msg !== 'made') { toast(msg); return; }
  k.last = { k: 'made', title: (X.projOf(...String(R.ui.arg).split('|')) || { d: {} }).d.name || 'your project', at: Date.now() };
  bonus(k, 'made'); earn('stop');
  session(k); save(); sfx.level(); confetti(50); toast('Made! It is in your expedition gallery.');
  go('expd', String(R.ui.arg).split('|')[0]);
});
on('expDay', (arg) => {
  const [eid, n] = String(arg).split('|'), k = kid(R.h), r = X.doDay(k, eid, n);
  if (!r) return;
  save();
  if (r.run) return startRun('sprint', r.run.title, r.run.items, r.run.extra);
  if (r.go || /^Made/.test(r.toast || '')) { session(k); save(); }
  if (r.toast) toast(r.toast);
  if (r.go) go(r.go[0], r.go[1]); else render();
});
on('learned', (id) => { const r = stopRec(kid(R.h), id); if (!r.learned) { r.learned = true; r.stars = Math.max(r.stars, 1); save(); sfx.coin(); } render(); });
function startDrill(id, extra = {}, all = false) { const s = byId[id], k = kid(R.h), lv = lvFor(k, id); startRun('drill', s.title, k && isCap(id) ? setQuestions(id, lv, all ? capState(k, id).ask : nextSet(k, id)) : drill(s, lv, 10), { stop: id, lv, sub: `${gi(s.glyph)} ${['', 'First look', 'Deeper', 'Stretch'][lv]}`, ...extra }); }
on('startDrill', (id) => startDrill(id));
on('drillAll', (id) => startDrill(id, {}, true));
/* try one question before making an explorer (A5): nothing is saved until sign-up */
/* the landing's own round and its three live frames (views.js viewLanding) */
on('landAns', (a) => { const L = R.ui.land, q = V.landRound()[L.i]; if (!q || L.picks[L.i]) return; L.picks[L.i] = a; if (a === q.ans) { L.score++; sfx.good(); } else sfx.bad(); render(); const b = root.querySelector('.lh-try .btn.primary'); if (b) b.focus({ preventScroll: true }); });
on('landNext', () => { R.ui.land.i++; render(); const b = root.querySelector('.lh-try .opt, .lh-try .btn.primary'); if (b) b.focus({ preventScroll: true }); });
on('landAgain', () => { R.ui.land = { i: 0, score: 0, picks: [], frames: R.ui.land.frames, map: R.ui.land.map }; render(); });
on('landMap', (cc) => { if (R.ui.land.map) return; R.ui.land.map = cc; cc === V.landMap().c.cc ? sfx.good() : sfx.bad(); render(); });
on('landPin', (id) => { R.ui.land.frames.pin = id; render(); });
on('landBig', (cc) => { const F = R.ui.land.frames; if (F.big) return; F.big = cc; const [a, b] = V.landPair(); (a.area > b.area ? a : b).cc === cc ? sfx.good() : sfx.bad(); render(); });
on('trial', () => startRun('trial', 'Try one question', drill(byId['find-continent'], 1, 1), {}));
/* the timed round of Where on Earth? (E2): a clock per card, ticking on screen only */
setInterval(() => {
  const g = isTool() && R.ui.arg === 'geoguess' && ((R.ui.lib || {}).geoguess || {}).g;
  if (!g || !g.timed || g.i >= g.cards.length || g.done[g.i]) return;
  const left = Math.max(0, Math.ceil((g.deadline - Date.now()) / 1000)), el = root.querySelector('.wo-clock');
  if (el) { el.textContent = `${left}s`; el.classList.toggle('low', left <= 10); }
  if (left <= 0) { fire('lib', 'geoguess|timeout'); buzz(30); }
}, 500);
/* the 5-minute trip (E1): three from what you have passed, one new, one on the map — then it ends */
on('trip', () => {
  const k = kid(R.h), passed = shuffle(Object.keys(k.stops).filter((id) => byId[id] && k.stops[id].stars >= 2), rnd), rd = road(k), items = [], S = newSeen();   // one memory: the trip never repeats itself
  const tag = (qs, id) => qs.map((q) => ({ ...q, from: byId[id].title }));
  for (const id of passed.slice(0, 3)) items.push(...tag(drill(byId[id], lvFor(k, id), 1, rnd, S), id));
  const nx = rd.next ? rd.next.stop : rd.steps[0].stop;
  items.push(...tag(drill(byId[nx], lvFor(k, nx), 1, rnd, S), nx));
  const mapStop = shuffle([...passed, nx], rnd).find((id) => drill(byId[id], lvFor(k, id), 6).some((q) => q.kind === 'map'));
  if (mapStop) { const q = drill(byId[mapStop], lvFor(k, mapStop), 12, rnd, newSeen()).find((x) => x.kind === 'map' && S.fits(x)); if (q) { remember(S, q); items.push({ ...q, from: byId[mapStop].title }); } }
  for (let t = 0; items.length < 5 && t < 20; t++) items.push(...tag(drill(byId[nx], lvFor(k, nx), 1, rnd, S), nx));
  startRun('trip', '5-minute trip', items.slice(0, 5), { sub: 'Review · one new · one map' });
});
/* TODAY'S TEN (Bee's; the five-tab Today): one set a day, the same ten until it is done — up to three misses that are due, one from each of
   four stops already passed, two on the map, the rest from the next stop. Left half way, it opens where it was left (k.ten). */
on('ten', () => {
  const k = kid(R.h), d = dayKey(); if (!k) return;
  if (!k.ten || k.ten.d !== d) {
    const S1 = newSeen(), items = [], rd = road(k), nx = rd.next ? rd.next.stop : rd.steps[0].stop, old = shuffle(Object.keys(k.stops).filter((id) => byId[id] && k.stops[id].stars >= 2), rnd);
    const put = (qs, id) => { for (const q of qs) if (items.length < 10) items.push({ ...q, from: byId[id].title }); };
    for (const m of missDue(k).slice(0, 3)) if (S1.fits(m.q)) { remember(S1, m.q); items.push({ ...m.q, missKey: m.key, from: m.from }); }
    for (const id of old.slice(0, 4)) put(drill(byId[id], lvFor(k, id), 1, rnd, S1), id);
    let maps = 0; for (const id of shuffle([...old, nx], rnd)) { if (maps >= 2) break; const q = drill(byId[id], lvFor(k, id), 8).find((x) => x.kind === 'map' && S1.fits(x)); if (q) { remember(S1, q); put([q], id); maps++; } }
    for (let t = 0; items.length < 10 && t < 40; t++) put(drill(byId[nx], lvFor(k, nx), 1, rnd, S1), nx);
    k.ten = { d, items: shuffle(vary(items, rnd, 0.3, k.band === '6-7' ? ['map'] : ['map', 'type']).map((q, i) => (items[i].missKey ? { ...q, missKey: items[i].missKey } : q)), rnd), res: [], done: false };
  }
  if (k.ten.done) { toast('Today’s ten are done.'); return; }
  save(); startRun('ten', 'Today’s ten', k.ten.items, { i: k.ten.res.length, results: k.ten.res.map((r) => ({ right: !!r })) });
});
on('quickCheck', () => {
  const k = kid(R.h), old = shuffle(Object.keys(k.stops).filter((id) => byId[id] && k.stops[id].stars >= 2), rnd), S1 = newSeen(), items = [];
  for (let t = 0; old.length && items.length < 10 && t < 40; t++) { const id = old[t % old.length]; items.push(...drill(byId[id], lvFor(k, id), 1, rnd, S1).map((q) => ({ ...q, from: byId[id].title }))); }
  startRun('trip', 'Quick check', items);
});
on('sRev', (v) => { R.ui.sRev = v; render(); });
on('sLevel', (n) => { R.ui.sLv = +n; render(); scrollTo(0, 0); });
on('sWorld', (id) => { const k = kid(R.h); if (worldOpen(worldNo(id), C.ctxOf(k))) fire('theme', id); else go('shop'); });
/* the shop: printed prices, from the family wallet; a look, never content */
on('buy', (id) => {
  const k = kid(R.h), it = SHOP.find((x) => x.id === id), sh = shopOf(k); if (!it || sh.owned.includes(id)) return;
  if (R.demo) { toast('The sample cannot buy — make your own explorer.'); return; }
  if (!spend(APP, k.name, it.price, id)) { toast(`${it.price} coins needed.`); return; }
  sh.owned.push(id); sh[it.kind] = id.split(':')[1]; sfx.coin(); toast(`${it.name} is yours — and in use.`); save(); render();
});
on('use', (id) => { const k = kid(R.h), it = SHOP.find((x) => x.id === id), sh = shopOf(k); if (!it || !sh.owned.includes(id)) return; sh[it.kind] = id.split(':')[1]; save(); render(); });
on('sticker', (arg) => {
  const k = kid(R.h), [to, s] = String(arg).split('|'); if (!k || R.demo) return;
  const r = sendSticker(R.h, k, to, s), o = R.h.kids.find((x) => x.id === to);
  if (r === 'sent') { sfx.click(); toast(`Sent ${byStk[s].g} to ${o.name}.`); save(); } else if (r === 'limit') toast('Three today already — more tomorrow.');
  render();
});
/* the deck (Bizzing Bee's): the hello card's avatar opens the cards the child owns; the Collection opens any */
on('openDeck', () => { const k = kid(R.h); if (!k) return; R.ui.deck = { all: false, i: 0 }; const ids = C.deckIds(k); R.ui.deck.i = Math.max(0, ids.indexOf(k.avatar)); sfx.click(); render(); focusIn('[data-deck] .avd-bar .btn'); });
on('openCard', (id) => { const k = kid(R.h); if (!k) return; R.ui.deck = { all: true, i: 0 }; R.ui.deck.i = Math.max(0, C.deckIds(k).indexOf(id)); sfx.click(); render(); focusIn('[data-deck] .avd-bar .btn'); });
on('deckAll', () => { const k = kid(R.h), cur = C.deckIds(k)[R.ui.deck.i]; R.ui.deck = { all: true, i: 0 }; R.ui.deck.i = Math.max(0, C.deckIds(k).indexOf(cur)); render(); });
on('deckGo', (n) => { const k = kid(R.h), N = C.deckIds(k).length; if (!R.ui.deck || N < 2) return; R.ui.deck.i = (R.ui.deck.i + (+n) + N) % N; sfx.click(); render(); });
on('deckWear', (id) => { const k = kid(R.h); if (!k || !canWear(id, C.ctxOf(k))) return; k.avatar = id; sfx.unlock ? sfx.unlock() : sfx.click(); confetti(40); save(); render(); });
on('deckClose', () => { R.ui.deck = null; render(); focusIn('[data-act=openDeck]'); });
on('medalOk', () => { R.ui.medalPop = (R.ui.medalPop || []).slice(1); render(); });
on('firstOk', () => { R.ui.firstPop = null; render(); });

/* ---- the family chrome (standard §1, §3, §5, §8) */
function focusIn(sel) { const f = root.querySelector(sel); if (f) f.focus(); }
on('drawer', () => { R.ui.drawer = !R.ui.drawer; R.ui.menu = false; render(); if (R.ui.drawer) focusIn('.drawer .dr-x'); else focusIn('.burger'); });
on('wallet', () => { R.ui.sheet = R.ui.sheet === 'wallet' ? null : 'wallet'; R.ui.drawer = false; render(); if (R.ui.sheet) focusIn('#wallet-sheet .tool'); else focusIn('.coin-chip'); });
on('back', () => history.back());
on('openCollection', (t) => { R.ui.menu = false; R.ui.colTab = ['medals', 'avatars', 'worlds'].includes(t) ? t : 'medals'; go('collection'); });
on('colTab', (t) => { if (!['medals', 'avatars', 'worlds'].includes(t)) return; R.ui.colTab = t; render(); focusIn('.col-tabs .on'); });
on('printCards', () => {
  const k = kid(R.h); if (!k) return;
  const w = window.open('', '_blank'); if (!w) { toast('Allow pop-ups for this page to print your cards.'); return; }
  w.document.open(); w.document.write(C.printCardsDoc(k)); w.document.close();
  w.addEventListener('load', () => setTimeout(() => w.print(), 300));
});
on('shopTab', (t) => { R.ui.shopTab = t; render(); focusIn('.shop-tabs .on'); });
on('buyAv', (id) => {
  const k = kid(R.h), a = byAvatar[id]; if (!k || !a) return;
  if (R.demo) { toast('The sample cannot buy — make your own explorer.'); return; }
  const ctx = C.ctxOf(k);
  if (!buyAvatar(APP, k.name, a, ctx)) { toast(`Not yet: ${avState(id, ctx).say}.`); return; }
  k.owned = [...new Set([...(k.owned || []), id])]; k.avatar = id; sfx.unlock(); confetti(30); save(); render(); toast(`${a.name} is yours — and you are wearing it.`);
});
on('buyWorld', (n) => {
  const k = kid(R.h); n = +n; if (!k) return;
  if (R.demo) { toast('The sample cannot buy — make your own explorer.'); return; }
  if (!buyWorldFam(APP, k.name, n, C.ctxOf(k))) { toast('240 coins needed.'); return; }
  k.worlds = [...new Set([...(k.worlds || []), n])]; sfx.unlock(); confetti(40); save(); render(); toast('A new world is open — and two more packs of faces with it.');
});
on('music', () => { Store.saveDevice('music', !Store.loadDevice('music', true)); render(); });
on('readAuto', () => { const k = kid(R.h); k.prefs.readAuto = !V.autoRead(k); save(); render(); });
on('rate', (r) => { const k = kid(R.h); k.prefs.rate = r === 'slow' ? 0.85 : 1; setSayRate(k.prefs.rate); save(); render(); });
on('setMode', (m) => {
  if (m === 'auto') { Store.saveDevice('mode', null); document.documentElement.setAttribute('data-mode', sysDark.matches ? 'dark' : 'light'); }
  else { Store.saveDevice('mode', m); document.documentElement.setAttribute('data-mode', m); }
  syncThemeColor(); render();
});
on('setText', (t) => { if (['s', 'm', 'l'].includes(t)) { Store.saveDevice('text', t); render(); } });
on('motion', () => { Store.saveDevice('motion', !Store.loadDevice('motion', false)); render(); });
on('calm', () => { Store.saveDevice('calm', !Store.loadDevice('calm', false)); render(); });
on('plan', () => { if (!R.ui.gate) return; R.h.parent.plan = R.h.parent.plan === 'family' ? 'free' : 'family'; save(); render(); });
on('openState', (a) => { const [c, id] = a.split('|'); loadTool('states').then((t) => { const x = libCtx('states'); t.act('c', c, x); t.act('sel', id, x); go('lib', 'states'); }); });
on('openCity', (id) => { const p = placeOf(id); if (!p) return; loadTool('explorer').then((t) => { t.act('place', JSON.stringify({ cc: p.cc, n: p.n, at: p.at }), libCtx('explorer')); go('lib', 'explorer'); }); });
if (typeof window !== 'undefined') window.addEventListener('bzg-search-ready', () => { if (R.ui.nav === 'search') render(); });
if (typeof window !== 'undefined') window.addEventListener('bzg-regions-ready', () => { if (document.querySelector('.reg-wait')) render(); });
on('openCountry', (cc) => { loadTool('explorer').then((t) => { if (t) t.act('sel', cc, libCtx('explorer')); go('lib', 'explorer'); }); });
on('practiseMisses', () => {
  const k = kid(R.h), due = missDue(k).sort((a, b) => a.at - b.at).slice(0, 10);
  if (!due.length) { toast('Nothing is ready yet.'); return; }
  startRun('mist', 'My mistakes', due.map((m) => ({ ...m.q, missKey: m.key, from: m.from })), {});
});
/* read it to me: the text of whatever the button points at, in the device's voice */
function readOut(sel) {
  const els = [...root.querySelectorAll(sel)]; if (!els.length) return;
  const plain = (e) => { const c = e.cloneNode(true); c.querySelectorAll('.read-btn, kbd, .chip').forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
  const text = els.map((e) => e.classList.contains('choice-row') ? 'Is it ' + [...e.querySelectorAll('.opt span')].map((x) => x.textContent).join(', or ') + '?' : plain(e)).filter(Boolean).join('. ');
  els.forEach((e) => e.classList.add('reading'));
  say(text, () => els.forEach((e) => e.classList.remove('reading')));
}
on('read', (sel) => readOut(sel));
on('readAuto', () => { const k = kid(R.h); k.prefs.readAuto = !V.autoRead(k); save(); render(); });
on('listMode', () => { Store.saveDevice('listMode', !Store.loadDevice('listMode', false)); render(); const f = root.querySelector('.map-list .opt'); if (f) f.focus(); });
on('openWord', (w) => { libCtx('dictionary').ui.q = w; go('lib', 'dictionary'); });
on('menu', () => { R.ui.menu = !R.ui.menu; render(); if (R.ui.menu) { const f = root.querySelector('.who-menu button'); if (f) f.focus(); } });
on('levelCheck', () => {
  const k = kid(R.h), L = levelOf(k.road.level), items = [], S = newSeen();   // one memory: the check never repeats itself
  for (const s of shuffle(L.steps, rnd)) items.push(...drill(byId[s.stop], s.lv, 1, rnd, S));
  for (let t = 0; items.length < 12 && t < 60; t++) { const s = L.steps[t % L.steps.length]; items.push(...drill(byId[s.stop], s.lv, 1, rnd, S)); }
  startRun('check', `Level ${L.n} check`, shuffle(items, rnd).slice(0, 12), { sub: L.name });
});
on('lvShow', (n) => { R.ui.lvShow = +n; render(); });
on('choose', (a) => answer(a));
/* E6: one hint per question, recorded on the run so the reward rule can see it */
on('hint', () => { const run = R.run; if (!run || run.fb || run.over) return; const q = run.items[run.i]; run.hints = run.hints || {}; const had = run.hints[run.i];
  if (had) { const h2 = hint2(q); if (h2) run.hints[run.i] = { ...had, ...h2, opt: had.opt, kind: had.kind === 'strike' ? 'strike' : h2.kind }; sfx.click(); render(); return; }   // the second step: where on the map
  run.hints[run.i] = hintFor(q, byId[q.stop || run.stop]); if (run.hints[run.i].kind === 'first' && !(run.order || []).length) run.order = [run.hints[run.i].first]; sfx.click(); render(); });
/* E4: a typed answer, and a put-in-order answer */
on('typeGo', () => { const run = R.run; if (!run || run.fb) return; const v = (root.querySelector('#type-in') || {}).value || run.typed || ''; if (!v.trim()) return; run.typed = ''; answer(v.trim()); });
on('orderPick', (x) => { const run = R.run; if (!run || run.fb) return; const q = run.items[run.i]; run.order = [...(run.order || []), x].filter((v, i, a) => a.indexOf(v) === i); sfx.click(); if (run.order.length === q.items.length) { const g = run.order.join('|'); run.order = []; answer(g); } else render(); });
on('orderUndo', () => { const run = R.run; if (!run || run.fb) return; run.order = (run.order || []).slice(0, -1); render(); });
on('nextQ', () => nextQ());
on('quitRun', () => { const r = R.run; R.run = null; if (r && r.kind === 'place') { const k = kid(R.h); if (placing(k) && k.road.place.again) { if (r.was) k.road.place = r.was; else delete k.road.place; save(); } return go('home'); } if (r && r.kind === 'mist') return go('mistakes'); if (r && r.kind === 'trial') return go('welcome'); if (r && r.kind === 'sprint') return go('expd', r.exp); if (r && r.kind === 'lib') return go('lib', r.lib); if (r && r.kind === 'drill') return go('stop', r.stop); go(r && r.kind === 'check' ? 'road' : 'home'); });
/* finding the level (place.js): a new child's ladder carries on where it stopped; a child who has a level may look again, and only move up */
on('findLevel', () => {
  const k = kid(R.h); if (!k) return; const was = placing(k) ? null : k.road.place;
  if (!placing(k)) k.road.place = newPlace(k.band, k.road.level);
  const seen = newSeen(), q = placeQuestion(k.road.place, rnd, seen); if (!q) return;
  remember(seen, q); save();
  startRun('place', 'Find your level', [q], { seen, was, sub: 'Each one a little harder' });
});
on('placeSkip', () => { if (R.run && R.run.kind === 'place') answer(''); });
on('kidLevel', (a) => { const [id, d] = String(a).split('|'), k = R.h.kids.find((x) => x.id === id); if (!k) return; k.road.level = Math.min(LEVELS.length, Math.max(1, k.road.level + +d)); if (k.road.place && k.road.place.due) delete k.road.place; save(); render(); });
on('warmNext', (id) => { R.run = null; startDrill(id, { intro: true }); });
on('endRun', () => { const r = R.run; R.run = null; if (r && r.kind === 'warm') return fire('findLevel'); if (r && r.kind === 'place') { const st = nextStopId(kid(R.h)); return st ? startDrill(st, { intro: true }) : go('home'); } if (r && r.kind === 'mist') return go('mistakes'); if (r && r.kind === 'trial') { R.ui.draft = { step: 0, name: '', band: '', avatar: V.STARTER_AVATARS[0], theme: 'atlas' }; return go('welcome'); } if (r && r.kind === 'sprint') return go('expd', r.exp); if (r && r.kind === 'lib') return go('lib', r.lib); if (r && r.kind === 'drill') return go('stop', r.stop); go(r && r.kind === 'check' ? 'road' : 'home'); });
on('mapZoom', (a) => { const [key, how] = a.split('|'); zoomMap(root, key, how); });
on('lib', (a) => {
  const [id, name, ...rest] = a.split('|'), tool = toolById[id];
  if (!tool) return;
  tool.act(name, rest.join('|'), libCtx(id)); render();
});

/* a map tap: an answer in a run, or a tool's own */
function mapTap(t) {
  if (R.run && !R.run.fb && !R.run.over) {
    const q = R.run.items[R.run.i];
    if (q.kind === 'map' && t.cc) answer(t.cc);
    return;
  }
  if (R.ui.nav === 'proj') { fire('proj', 'tap|' + JSON.stringify(t)); return; }
  if (isTool() && toolById[R.ui.arg]) { toolById[R.ui.arg].act('tap', JSON.stringify(t), libCtx(R.ui.arg)); buzz(12); render(); }
}
/* a small, gentle buzz where the device has one (never on a wrong answer) */
const buzz = (ms) => { try { if (R.sound && navigator.vibrate) navigator.vibrate(ms); } catch (_) {} };
bindMaps(root, mapTap);

/* Earth Through Time: a swipe across the painting steps through time */
{
  let sw = null;
  root.addEventListener('pointerdown', (e) => {
    const st = e.target.closest && e.target.closest('[data-swipe]');
    sw = st && e.pointerType !== 'mouse' && !e.target.closest('button, a, summary, details') ? { x: e.clientX, y: e.clientY, id: e.pointerId, k: st.dataset.swipe } : null;
  });
  root.addEventListener('pointerup', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y, k = sw.k; sw = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (k === 'tabs') { const T = S.TABS.map((t) => t[0]), n = T[T.indexOf(R.ui.nav) + (dx < 0 ? 1 : -1)]; if (n) go(n); } else fire('lib', `${k}|step|${dx < 0 ? 1 : -1}`); }
  });
  root.addEventListener('pointercancel', () => { sw = null; });
}

/* welcome */
on('obStart', () => { R.ui.draft.step = 0; render(); });
on('obNext', () => { const d = R.ui.draft; if (d.step === 0 && !d.name.trim()) return; d.step++; sfx.click && sfx.click(); render(); scrollTo(0, 0); });
on('obBack', () => { const d = R.ui.draft; d.step = d.step === 'ready' ? 1 : d.step === 2 || d.step === 3 ? 'ready' : Math.max(0, d.step - 1); render(); });
/* A3's ready step (views.js viewWelcome) */
on('obReady', () => { R.ui.draft.step = 'ready'; render(); scrollTo(0, 0); });
on('obGo', (n) => { R.ui.draft.step = +n; render(); scrollTo(0, 0); });
on('draftBand', (b) => { R.ui.draft.band = b; R.ui.draft.step = 'ready'; render(); scrollTo(0, 0); });
on('draftAv', (a) => { R.ui.draft.avatar = a; render(); });
on('draftTheme', (t) => { if (isTheme(t)) { R.ui.draft.theme = t; applyTheme(t); syncScene(t, false); render(); } });
on('createKid', () => {
  const d = R.ui.draft; if (!d || !d.name.trim() || !d.band) return;
  const k = newKid(d.name, d.band, d.avatar);
  if (d.theme) k.prefs.theme = d.theme;
  k.road.place = newPlace(d.band);   // the age says where the ladder starts; the answers say where the journey does (place.js)
  R.h.kids.push(k); R.h.active = k.id; R.ui.draft = null;
  if (R.trial) { tick(k, R.trial.right > 0, 1); R.trial = null; }   // the question tried first counts
  save(); sfx.click();
  /* A8: the welcome ends IN an easy, confident first question — find a continent on the
     whole map — whose right answer is celebrated; then the ladder that finds their level, and the first stop on it */
  const warm = drill(byId['find-continent'], 1, 6).filter((q) => q.kind === 'map').slice(0, 1);
  if (warm.length) return startRun('warm', 'Your first question', warm, {});
  fire('findLevel');
});
on('switchKid', (id) => { if (!R.h.kids.some((x) => x.id === id)) return; R.h.active = id; R.ui.lib = {}; R.ui.menu = false; save(); go('home'); });
on('setAv', (a) => { const k = kid(R.h); if (canWear(a, C.ctxOf(k))) { k.avatar = a; sfx.click(); save(); render(); } else toast('That face is not yours yet — its card says how.'); });
on('hourAns', (cc) => {
  const k = kid(R.h); if (!k) return;
  const hk = V.hourKey(), q = V.hourQuestion(V.todaysCard()); k.lib.hourq = k.lib.hourq || {};
  if (k.lib.hourq[hk]) return;
  const right = cc === q.c.cc; k.lib.hourq[hk] = { cc, right };
  for (const key of Object.keys(k.lib.hourq)) if (!key.startsWith(dayKey())) delete k.lib.hourq[key];   // today only
  if (right) { sfx.good(); earn('right'); confetti(14); } else sfx.bad();
  save(); render();
});
on('goal', (n) => { const k = kid(R.h); if (GOALS.includes(+n)) { k.prefs.goal = +n; save(); render(); } });
/* the Coach (Bizzing Bee's): the child's own daily targets, a trap to look at, a habit to turn over */
on('tgt', (a) => { const k = kid(R.h), [f, v] = String(a).split('|'); if (!k || !CZ.TGT_CHOICES[f] || !CZ.TGT_CHOICES[f].includes(+v)) return; k.prefs.tgt = { ...CZ.targets(k), [f]: +v }; save(); render(); focusIn(`[data-act=tgt][data-arg="${f}|${v}"]`); });
on('coachTrap', (t) => { if (!CZ.TRAPS[t]) return; R.ui.coachTrap = t; render(); });
on('coachTip', (i) => { R.ui.coachTip = +i || 0; render(); });
on('beatTrap', (t) => { const k = kid(R.h), id = CZ.TRAPS[t] && CZ.beatStop(k, t); if (!id || !byId[id]) return; if (!stopOpen(k, id)) { toast('That stop is further along your road.'); return; } startDrill(id); });
/* the daily goal's clock (Bee's metricTick): app time while the page is looked at, practice time
   only while a question run is on screen; a sample explorer is never timed */
setInterval(() => {
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  const k = kid(R.h); if (!k || R.demo || R.ui.nav === 'welcome' || R.ui.nav === 'landing') return;
  CZ.metricTick(k, !!(R.run && R.run.kind !== 'trial'));
  if (!R.czSave) R.czSave = setTimeout(() => { R.czSave = null; save(); }, 60000);
  const el = !R.run && root.querySelector('.cz-goal'); if (el) el.outerHTML = V.dailyGoal(k);   // Home's rings move in place, nothing else re-renders
}, CZ.TICK * 1000);
on('still', () => { Store.saveDevice('still', !Store.loadDevice('still', false)); render(); });
/* themes belong to the child: chosen on their page, applied at once */
on('theme', (id) => {
  const k = kid(R.h); if (!k || !isTheme(id)) return;
  if (!worldOpen(worldNo(id), C.ctxOf(k))) { toast('That world opens with the family plan, or for 240 Bizzing coins in the Shop.'); return; }
  k.prefs = k.prefs || {}; k.prefs.theme = id; save(); render();
  const el = document.getElementById('theme-' + id); if (el) el.focus();
});
on('themes', () => {
  go('settings');
  const on1 = document.querySelector('.world-thumb[aria-checked="true"]'); if (on1) { on1.scrollIntoView({ block: 'center' }); on1.focus({ preventScroll: true }); }
});

/* chrome */
on('sound', () => { R.sound = !R.sound; setSound(R.sound); Store.saveDevice('sound', R.sound); render(); });
/* the menu closes on a tap outside it, or Escape */
root.addEventListener('click', (e) => { if (R.ui.menu && !e.target.closest('.who-menu, .who, [data-bz=kid]')) { R.ui.menu = false; render(); } }, true);
on('mode', () => {
  const m = document.documentElement.getAttribute('data-mode') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-mode', m); Store.saveDevice('mode', m); syncThemeColor(); render();
});

/* grown-ups */
on('gate', () => {
  const pin = (R.ui.gateIn || '').replace(/\D/g, '');
  if (pin.length !== 4) { toast('Four digits, please.'); return; }
  if (!R.h.parent.pinHash) { R.h.parent.pinHash = pinHash(pin); save(); R.ui.gate = true; }
  else if (pinHash(pin) === R.h.parent.pinHash) R.ui.gate = true;
  else { toast('That PIN is not right.'); R.ui.gateIn = ''; }
  render();
});
on('cert', (a) => { if (!R.ui.gate) return; const [kid1, cid] = String(a).split('|'), k = R.h.kids.find((x) => x.id === kid1); const c = k && certificatesOf(k).find((x) => x.id === cid); if (c) shareCertificate(k, c).then((how) => toast(how === 'shared' ? 'Shared.' : 'Saved as a picture.')); });
on('feedToggle', () => { if (!R.ui.gate) return; R.h.parent.feedOff = !R.h.parent.feedOff; save(); render(); });
on('tester', () => { R.h.parent.tester = !R.h.parent.tester; save(); render(); });
on('testerOff', () => { R.h.parent.tester = false; save(); render(); });
on('backup', () => {
  const b = new Blob([Store.exportBlob(R.h)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'bizzing-geography-backup.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
});
on('restore', () => {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'application/json,.json';
  i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then((t) => { try { R.h = Store.importBlob(t); Store.saveNow(R.h); toast('Restored.'); go('home'); } catch (e) { toast(e.message); } }); };
  i.click();
});
on('wipe', () => { R.ui.confirm = 'wipe'; render(); });
/* per child, behind the PIN: the ring goal, reading aloud, and deleting one child (with a confirm) */
on('kidGoal', (a) => { const [id, n] = String(a).split('|'), k = R.h.kids.find((x) => x.id === id); if (k && GOALS.includes(+n)) { k.prefs.goal = +n; save(); render(); } });
on('kidRead', (id) => { const k = R.h.kids.find((x) => x.id === id); if (k) { k.prefs.readAuto = !V.autoRead(k); save(); render(); } });
on('delKid', (id) => { R.ui.confirm = 'del:' + id; render(); });
on('delKidYes', (id) => {
  if (!R.ui.gate) return;
  R.h.kids = R.h.kids.filter((x) => x.id !== id);
  if (R.h.active === id) R.h.active = R.h.kids[0] ? R.h.kids[0].id : null;
  R.ui.confirm = null; R.ui.lib = {}; save(); toast('Deleted.'); render();
});
on('wipeYes', () => { Store.wipe(); R.h = newHousehold(); R.ui = { nav: 'welcome', arg: null }; go('welcome'); });

/* ------------------------------------------------------------- inputs & keys */

bindRoot(root);
/* the family shell's own buttons, wired once by delegation (bizzing-shell.js) */
bindShell({
  onTheme: () => { if (holdFired) { holdFired = false; return; } fire('mode'); render(); },
  onLock: () => go('grownups'),
  onKid: () => fire('menu'),
  onCoins: () => fire('wallet'),
  onSearch: (q) => { R.ui.q = q; go('search'); },
  onSound: () => fire('sound'),
});
/* long-press the theme button: the worlds (Settings → Look), as Bee does */
let holdT = null, holdFired = false;
addEventListener('pointerdown', (e) => { if (!e.target.closest('[data-bz=theme]')) return; holdT = setTimeout(() => { holdFired = true; fire('themes'); }, 600); }, true);
addEventListener('pointerup', () => clearTimeout(holdT), true);
let inT = null;
root.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.projInput) { X.projAct(kid(R.h), R.ui.arg, t.dataset.projInput, t.value); save(); render(); return; }
  if (t.dataset.draft) {
    if (t.dataset.draft === 'pin') { R.ui.gateIn = t.value.replace(/\D/g, '').slice(0, 4); return; }
    R.ui.draft[t.dataset.draft] = t.value;
    const b = root.querySelector('[data-act=obNext]'); if (b && t.dataset.draft === 'name') b.disabled = !R.ui.draft.name.trim();
    return;
  }
  if (t.dataset.typed != null && R.run) { R.run.typed = t.value; return; }
  if (t.dataset.set === 'name') { const k = kid(R.h), v = t.value.trim().slice(0, 20); if (k && v) { k.name = v; save(); } return; }
  if (t.dataset.set === 'vol') { Store.saveDevice('vol', +t.value); M.setVolume(+t.value); const l = t.closest('.set-r').querySelector('i'); if (l) l.textContent = t.value + '%'; return; }
  if (t.dataset.search != null) { R.ui.q = t.value; clearTimeout(inT); inT = setTimeout(() => { render(); }, 80); return; }
  if (t.dataset.libQuiet) { libCtx(R.ui.arg).ui[t.dataset.libQuiet] = t.value; return; }   // kept, never re-rendered while typing
  if (t.dataset.libInput) { const ctx = libCtx(R.ui.arg); ctx.ui[t.dataset.libInput] = t.value; clearTimeout(inT); inT = setTimeout(render, 90); }
  if (t.dataset.libRange) { const tool = toolById[t.dataset.libRange]; tool.act('range', t.value, libCtx(t.dataset.libRange)); render(); }
});
root.addEventListener('change', (e) => { if (e.target.dataset.act === 'tester') { /* handled by click */ } });

addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (document.querySelector('.mp-veil') && (R.ui.medalPop || []).length && (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ')) { e.preventDefault(); fire('medalOk'); return; }
  if (R.ui.nav === 'swipe' && SW && !document.querySelector('.mp-veil') && !R.ui.sheet && !R.ui.menu) {
    const o = document.querySelectorAll('.sw-o:not([disabled])'), n = +e.key;
    if (n >= 1 && n <= o.length) { e.preventDefault(); fire('swPick', n - 1); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); fire('swNext'); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); fire('swBack'); return; }
    if (e.key === 'Escape') { e.preventDefault(); fire('simpleBack'); return; }
  }
  if (R.ui.deck && !(R.ui.medalPop || []).length) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); fire('deckGo', e.key === 'ArrowLeft' ? '-1' : '1'); return; } if (e.key === 'Escape') { e.preventDefault(); fire('deckClose'); return; } }
  if ((R.ui.drawer || R.ui.sheet) && e.key === 'Escape') { e.preventDefault(); if (R.ui.drawer) fire('drawer'); else fire('wallet'); return; }
  if ((R.ui.drawer || R.ui.sheet) && e.key === 'Tab') {   // focus stays inside the open drawer or sheet
    const box = root.querySelector(R.ui.drawer ? '.drawer' : '.sheet'), f = box ? [...box.querySelectorAll('button, a, input')] : [];
    if (f.length) { const i = f.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === f.length - 1 || i < 0)) { e.preventDefault(); f[0].focus(); } }
    return;
  }
  if (R.ui.menu && e.key === 'Escape') { R.ui.menu = false; render(); const w = root.querySelector('.who'); if (w) w.focus(); return; }
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  if (R.ui.nav === 'grownups' && e.key === 'Enter' && e.target.id === 'pin') { fire('gate'); return; }
  if (e.key === 'Enter' && e.target.id === 'kname') { fire('obNext'); return; }
  if (e.target && e.target.dataset && e.target.dataset.projKeys && /^(Arrow(Up|Down|Left|Right)|Enter| |[1-9]|f|F)$/.test(e.key)) { e.preventDefault(); fire('proj', 'key|' + e.key); return; }
  if (R.run && !R.run.over) {
    const q = R.run.items[R.run.i];
    if (R.run.fb) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextQ(); } return; }
    if (q.kind === 'type' && e.key === 'Enter' && e.target.id === 'type-in') { e.preventDefault(); fire('typeGo'); return; }
    if (q.kind === 'order' && !typing) {
      const n = parseInt(e.key, 10); if (n >= 1 && n <= q.items.length && !(R.run.order || []).includes(q.items[n - 1])) { e.preventDefault(); fire('orderPick', q.items[n - 1]); }
      if (e.key === 'Backspace') { e.preventDefault(); fire('orderUndo'); }
    }
    if (q.kind === 'mc' && !typing) {
      const n = parseInt(e.key, 10);
      const hh = (R.run.hints || {})[R.run.i];
      if (n >= 1 && n <= q.opts.length && !(hh && hh.opt === q.opts[n - 1])) { e.preventDefault(); answer(q.opts[n - 1]); }
    }
    if (q.kind === 'map' && !typing) {          // list mode: 1–6 choose, as for any list
      const n = parseInt(e.key, 10), b = root.querySelectorAll('.map-list .opt')[n - 1];
      if (b) { e.preventDefault(); answer(b.dataset.arg); }
    }
    return;
  }
  if (R.run && R.run.over && e.key === 'Enter' && !typing) { e.preventDefault(); fire('endRun'); return; }
  if (R.ui.land && (R.ui.draft || {}).step === 'land' && !kid(R.h) && !typing && !R.run) {     // the landing's round: 1–4 answer, Enter next
    const L = R.ui.land, q = V.landRound()[L.i];
    if (q && !L.picks[L.i] && +e.key >= 1 && +e.key <= q.opts.length) { e.preventDefault(); fire('landAns', q.opts[+e.key - 1]); return; }
    if (q && L.picks[L.i] && e.key === 'Enter' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); fire('landNext'); return; }
  }
  if (R.ui.nav === 'story' && !typing && /^Arrow(Left|Right)$/.test(e.key)) {
    const n = storyById(R.ui.arg).pages.length, i = (R.ui.storyPage || 0) + (e.key === 'ArrowRight' ? 1 : -1);
    if (i >= 0 && i < n) { e.preventDefault(); fire('storyPage', String(i)); }
    return;
  }
  /* a game's first page: Enter is its dark button, wherever nothing else is chosen */
  if (e.key === 'Enter' && document.documentElement.classList.contains('gx-on') && (e.target === document.body || e.target.id === 'main')) { const go1 = root.querySelector('.gx-title .gx-lv.own'); if (go1) { e.preventDefault(); go1.click(); return; } }
  if (isTool() && toolById[R.ui.arg] && toolById[R.ui.arg].key) {
    if (e.key === 'Enter' && e.target.closest && e.target.closest('.gx-x,.gx-zoom,.read-btn,.gx-help')) return;   // a button that is not the answer keeps its own Enter
    if ((!typing || e.key === 'Enter' || e.key === 'Escape') && toolById[R.ui.arg].key(e, libCtx(R.ui.arg))) { e.preventDefault(); render(); }
  }
});
/* a story turns its page with a swipe, as a picture book would */
let stX = null, dkX = null;
/* the deck flips under a swipe, like Bee's */
root.addEventListener('pointerdown', (e) => { dkX = R.ui.deck && e.target.closest('.avdeck-stage') ? e.clientX : null; });
root.addEventListener('pointerup', (e) => { if (dkX == null) return; const d = e.clientX - dkX; dkX = null; if (Math.abs(d) > 45) fire('deckGo', d < 0 ? '1' : '-1'); });
root.addEventListener('pointerdown', (e) => { stX = R.ui.nav === 'story' && e.target.closest('.st-art') ? e.clientX : null; });
root.addEventListener('pointerup', (e) => {
  if (stX == null) return; const d = e.clientX - stX; stX = null; if (Math.abs(d) < 50) return;
  const i = (R.ui.storyPage || 0) + (d < 0 ? 1 : -1); if (i >= 0 && i < storyById(R.ui.arg).pages.length) fire('storyPage', String(i));
});
/* avatar grid: arrow keys move through the faces */
/* the theme picker is a radio group: arrows move the choice and apply it */
root.addEventListener('keydown', (e) => {
  const t = e.target;
  if (!(t && t.classList && t.classList.contains('world-thumb') && /^Arrow(Left|Right|Up|Down)$/.test(e.key))) return;
  e.preventDefault(); e.stopPropagation();
  const k = kid(R.h), open = THEMES.filter((x) => worldOpen(worldNo(x.id), C.ctxOf(k)));
  const i = open.findIndex((x) => x.id === themeOf(k)), d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
  fire('theme', open[(i + d + open.length) % open.length].id);
});
root.addEventListener('keydown', (e) => {
  const b = e.target.closest && e.target.closest('.av-pick'); if (!b) return;
  const all = [...root.querySelectorAll('[data-avgrid] .av-pick')], i = all.indexOf(b);
  const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key];
  if (d == null) return;
  e.preventDefault(); const n = all[Math.max(0, Math.min(all.length - 1, i + d))]; n.focus();
});

/* ------------------------------------------------------------- service worker */

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          const bar = document.createElement('div'); bar.className = 'update-bar';
          bar.innerHTML = 'A new version is ready. <button>Update</button>';
          bar.querySelector('button').onclick = () => w.postMessage({ type: 'SKIP_WAITING' });
          document.body.appendChild(bar);
        }
      });
    });
  }).catch(() => {});
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

/* the family's activity feed: active minutes for the Hive, per child, never sent anywhere */
const act = trackActivity(APP, () => (kid(R.h) || {}).name);
window.__bzg = { nextStep: () => nextStep(kid(R.h)), swRight: () => { const S1 = kid(R.h).swipe; return SW.options(FEED_BY[S1.cards[S1.at].id]).findIndex((o) => o.ok); }, landRound: () => V.landRound(), hourRight: () => V.hourQuestion(V.todaysCard()).c.cc, R, go, fire, music: M.musicState, next: nextStep, project, byCc, SHELF,
  NB: (cc) => toolById.chain.NB[cc], get TW() { return toolById.tradewinds; } };   // for test/ui.mjs, which drives the built app
/* the tools kept out of the first download arrive once the app is idle, so they work offline too */
setTimeout(() => (window.requestIdleCallback || ((f) => setTimeout(f, 1)))(() => { loadTool('geoguess'); loadTool('time'); regionsReady(); placesReady(); }), 4000);
R.ui.nav = kid(R.h) ? 'home' : 'welcome';
if (location.hash) readHash(); else render();
