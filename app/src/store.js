/* store.js — THE SEAM. The only module that touches storage.

   Bizzing Bee's commercialisation plan called this the "Phase 1 linchpin":
   free if done on day one, expensive for ever after. Finance did it on day
   one; so does this. Everything persistent goes through Store, so the day a
   server arrives it is one file that changes, not forty.

   Two buckets:
     household — the children, their progress, the grown-up's settings. This
                 is what would sync one day.
     device    — this screen's preferences (sound, look). Never syncs.

   Versioned: SCHEMA goes up by one, and a vN_to_vN+1 step is ADDED below.
   Never edit an old step — a device that skipped a release still has to walk
   every step in order. */

const KEY = 'bzg_household';
const DEV = 'bzg_device';
export const SCHEMA = 8;

import { hash } from './rand.js';
/* The PIN is kept hashed (family standard §15). It is a deterrent, not security: anyone who
   can clear this browser's storage can reset it, and the grown-ups' page says so. */
export const pinHash = (pin) => 'h1:' + hash('bizzing-geography|pin|' + String(pin)).toString(36);
import { WORLD_IDS as WORLDS, COMMONS } from './avatars.js';
const COMMON = new Set(COMMONS);

const STEPS = {
  // v0 is "no version field at all": anything from a pre-release build
  0: (h) => { h.v = 1; h.kids = h.kids || []; h.parent = h.parent || { pin: null, tester: false }; return h; },
  // v2: real Street View photos in Where on Earth? — off until a grown-up switches them on
  1: (h) => { h.v = 2; h.parent.streetview = !!h.parent.streetview; return h; },
  // v3: real photos become the default (the owner's decision); a grown-up can switch them off
  2: (h) => { h.v = 3; h.parent.streetview = true; return h; },
  // v4: Expeditions — each child gets an empty record of the ten learning sprints
  3: (h) => { h.v = 4; (h.kids || []).forEach((k) => { k.exp = k.exp || {}; }); return h; },
  // v5: the family layer — a shop of map looks, medals from evidence. Medals already deserved
  //     are recorded quietly on first sight (medalsQuiet), never re-celebrated as new.
  /* v6: the family avatar engine and worlds (standard v2 §7–8). Every face was free before
         tiers, so a child KEEPS the face they wear and the world they explore in — never
         taken away; the rest are now earned. A plan flag (free until the family server),
         an empty mistakes deck, and the PIN kept hashed. */
  5: (h) => {
    h.v = 6; h.parent = h.parent || {};
    if (!h.parent.plan) h.parent.plan = 'free';
    if (h.parent.pin) { h.parent.pinHash = pinHash(h.parent.pin); }
    delete h.parent.pin;
    (h.kids || []).forEach((k) => {
      k.owned = k.owned || []; if (k.avatar && !COMMON.has(k.avatar) && !k.owned.includes(k.avatar)) k.owned.push(k.avatar);
      const w = WORLDS.indexOf((k.prefs || {}).theme) + 1; k.worlds = k.worlds || []; if (w > 2 && !k.worlds.includes(w)) k.worlds.push(w);
      k.miss = k.miss || {};
    });
    return h;
  },
  /* v7: Shelly, the app's mascot, becomes a free face (the owner) and takes Backpack Bear's Common
         slot; a child who wore the bear now wears Shelly — Commons are everyone's, so nothing is lost
         that was bought. */
  6: (h) => { h.v = 7; (h.kids || []).forEach((k) => { if (k.avatar === 'backpackbear') k.avatar = 'shelly'; k.owned = (k.owned || []).filter((x) => x !== 'backpackbear'); }); return h; },
  /* v8: Street View is gone (Google's terms forbid it in anything made for children), and so is its switch. */
  7: (h) => { h.v = 8; if (h.parent) delete h.parent.streetview; return h; },
  4: (h) => { h.v = 5; (h.kids || []).forEach((k) => { k.shop = k.shop || { owned: ['pin:dot', 'frame:plain'], pin: 'dot', frame: 'plain' }; k.medals = k.medals || {}; k.medalsQuiet = true; }); return h; },
};

export function migrate(h) {
  if (!h || typeof h !== 'object') return null;
  if (!('v' in h)) h.v = 0;
  if (h.v > SCHEMA) return h;     // written by a newer build: leave it be, never downgrade
  while (h.v < SCHEMA) {
    const step = STEPS[h.v];
    if (!step) throw new Error(`no migration from v${h.v}`);
    h = step(h);
  }
  return h;
}

const ls = (() => { try { const k = '__bzg'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; } })();
const mem = {};

function read(k) {
  try { const raw = ls ? ls.getItem(k) : mem[k]; return raw ? JSON.parse(raw) : null; } catch { return null; }
}
function write(k, v) {
  const raw = JSON.stringify(v);
  try { if (ls) ls.setItem(k, raw); else mem[k] = raw; return true; } catch { return false; }
}

let timer = null, pending = null;

export const Store = {
  available: !!ls,
  loadHousehold() { return migrate(read(KEY)); },
  /* debounced: save() runs on nearly every tap */
  saveHousehold(h) {
    pending = h;
    clearTimeout(timer);
    timer = setTimeout(() => { write(KEY, pending); pending = null; }, 150);
  },
  saveNow(h) { clearTimeout(timer); pending = null; return write(KEY, h); },
  flush() { if (pending) this.saveNow(pending); },
  loadDevice(k, fb) { const d = read(DEV) || {}; return k in d ? d[k] : fb; },
  saveDevice(k, v) { const d = read(DEV) || {}; d[k] = v; write(DEV, d); },
  wipe() { try { if (ls) { ls.removeItem(KEY); ls.removeItem(DEV); } } catch {} for (const k in mem) delete mem[k]; },
  exportBlob(h) { return JSON.stringify({ app: 'bizzing-geography', schema: SCHEMA, at: new Date().toISOString(), household: h }, null, 1); },
  importBlob(text) {
    const o = JSON.parse(text);
    if (!o || o.app !== 'bizzing-geography' || !o.household) throw new Error('That file is not a Bizzing Geography backup.');
    return migrate(o.household);
  },
};

if (typeof window !== 'undefined') window.addEventListener('pagehide', () => Store.flush());
