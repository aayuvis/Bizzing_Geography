/* globe.js — a real globe to spin: the app's own map data (India's depiction, map.js worldFeatures) on a sphere.

   Drawn on a canvas by its own small renderer: every vertex is a unit vector worked out once, so a frame is one matrix
   and a line per point — d3's clipped path took ~19 ms a frame on a laptop, this takes about one. A point behind the
   horizon is pushed out to the limb, which closes a country that goes over the edge.

   One globe lives in the module and is put back into the page after every redraw (`mountGlobe`), so a tap never makes it
   blink, and where the child left it is where it stays. Drag or arrow keys spin it, two fingers or the wheel or + − bring
   it nearer, a tap — or Enter, at the cross in the middle — chooses that point on Earth.

   Nothing here draws or moves a border as an event: countries are ground, lit by a fill. */
import { worldFeatures, countryAt } from '../map.js';

const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const vec = (lng, lat) => { const c = Math.cos(lat * D); return [c * Math.sin(lng * D), Math.sin(lat * D), c * Math.cos(lng * D)]; };
let RINGS = null;
function rings() {
  if (RINGS) return RINGS; RINGS = [];
  for (const f of worldFeatures()) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) for (const r of poly) {
      const n = r.length, v = new Float32Array(n * 3), seam = new Uint8Array(n);
      for (let i = 0; i < n; i++) { const [x, y, z] = vec(r[i][0], r[i][1]); v[i * 3] = x; v[i * 3 + 1] = y; v[i * 3 + 2] = z;
        /* where the flat data was cut at the date line (and along the pole) there is no border: never stroked */
        const p = r[(i || n) - 1]; seam[i] = (Math.abs(r[i][0]) > 179.9 && Math.abs(p[0]) > 179.9) || (r[i][1] < -89.5 && p[1] < -89.5) ? 1 : 0; }
      RINGS.push({ cc: f.id, v, seam, n });
    }
  }
  return RINGS;
}
const GRAT = [];
for (let lng = -180; lng < 180; lng += 30) GRAT.push(Array.from({ length: 33 }, (_, i) => vec(lng, -80 + i * 5)));
for (let lat = -60; lat <= 60; lat += 30) GRAT.push(Array.from({ length: 73 }, (_, i) => vec(-180 + i * 5, lat)));

const still = () => typeof matchMedia !== 'undefined' && (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.getAttribute('data-motion') === 'reduced' || document.documentElement.classList.contains('calm'));

const S = { el: null, cv: null, key: null, lng: 0, lat: 15, z: 1, vx: 0, vy: 0, fly: null, spec: {}, onTap: null, raf: 0, focus: false, t: 0 };
function rot(lng, lat) {                                     // the camera looks at [lat,lng], north up
  const a = -lng * D, b = lat * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  return (x, y, z) => { const x1 = x * ca + z * sa, z1 = z * ca - x * sa; return [x1, y * cb - z1 * sb, y * sb + z1 * cb]; };
}
const size = () => { const w = S.el.clientWidth, h = S.el.clientHeight; return { w, h, r: (Math.min(w, h) / 2 - 10) * S.z }; };
const css = (n, fb) => (getComputedStyle(S.el).getPropertyValue(n) || '').trim() || fb;
let C = null;
export function paint() { C = null; ask(); }                  // the colours are read again (a look or dusk changed)
function colours() { return C || (C = { sea1: css('--gl-sea1', '#8FD9FF'), sea2: css('--gl-sea2', '#2B9BE0'), land: css('--gl-land', '#FFF3D6'), edge: css('--gl-edge', '#D8BE8A'), hl: css('--gl-hl', '#FFC233'), ok: css('--gl-ok', '#4DC247'), ink: css('--gl-ink', '#14161A'), pin: css('--gl-pin', '#14161A') }); }

function draw(now) {
  S.raf = 0; if (!S.el || !S.el.isConnected) return;
  const { w, h, r } = size(), dpr = Math.min(2, window.devicePixelRatio || 1), cv = S.cv;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  /* motion: a flight to a place, or the spin a finger left behind */
  const dt = Math.min(50, now - (S.t || now)); S.t = now; let more = false;
  if (S.fly) {
    const f = S.fly, p = clamp((now - f.t0) / f.ms, 0, 1), e = 1 - Math.pow(1 - p, 3), dl = ((f.lng - f.a[0] + 540) % 360) - 180;
    S.lng = f.a[0] + dl * e; S.lat = f.a[1] + (f.lat - f.a[1]) * e; S.z = f.a[2] + (f.z - f.a[2]) * e;
    if (p >= 1) S.fly = null; more = true;
  } else if (Math.abs(S.vx) + Math.abs(S.vy) > 0.002) { S.lng += S.vx * dt; S.lat = clamp(S.lat + S.vy * dt, -85, 85); const k = Math.pow(0.996, dt); S.vx *= k; S.vy *= k; more = true; }
  S.el.dataset.at = more ? '' : [S.lat, S.lng, r, w / 2, h / 2].map((x) => +x.toFixed(3)).join(' ');   // where it is looking, once it is still
  const c = cv.getContext('2d'), P = colours(), R = rot(S.lng, S.lat), cx = w / 2, cy = h / 2, sp = S.spec;
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  /* the ocean, lit from the upper left */
  const g = c.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.08, cx, cy, r * 1.02); g.addColorStop(0, P.sea1); g.addColorStop(1, P.sea2);
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.lineJoin = 'round'; c.lineCap = 'round';
  const line = (pts, close) => { let on = false; for (const q of pts) { const v = R(q[0], q[1], q[2]); if (v[2] > 0) { const X = cx + v[0] * r, Y = cy - v[1] * r; if (on) c.lineTo(X, Y); else c.moveTo(X, Y); on = true; } else on = false; } if (close) c.closePath(); };
  c.beginPath(); GRAT.forEach((l) => line(l)); c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1; c.stroke();
  /* the land: one path for the plain countries, one a colour for the lit ones */
  const lit = {}, a = -S.lng * D, b = S.lat * D, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const trace = (ring) => { const { v, n } = ring; let any = false;
    for (let i = 0; i < n && !any; i += 1) { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]; if (y * sb + (z * ca - x * sa) * cb > 0) any = true; }
    if (!any) return false;
    for (let i = 0; i < n; i++) { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]; let X = x * ca + z * sa; const z1 = z * ca - x * sa; let Y = y * cb - z1 * sb; if (y * sb + z1 * cb < 0) { const m = 1 / (Math.hypot(X, Y) || 1e-6); X *= m; Y *= m; } if (i) c.lineTo(cx + X * r, cy - Y * r); else c.moveTo(cx + X * r, cy - Y * r); }
    c.closePath(); return true; };
  c.beginPath(); for (const q of rings()) { const f = (sp.fill || {})[q.cc]; if (f) (lit[f] = lit[f] || []).push(q); else trace(q); } c.fillStyle = P.land; c.fill();
  for (const [f, qs] of Object.entries(lit)) { c.beginPath(); qs.forEach(trace); c.fillStyle = P[f] || P.hl; c.fill(); }
  c.beginPath(); for (const { v, seam, n } of rings()) { let on = false; for (let i = 0; i < n; i++) { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2], z1 = z * ca - x * sa; if (y * sb + z1 * cb <= 0) { on = false; continue; } const X = cx + (x * ca + z * sa) * r, Y = cy - (y * cb - z1 * sb) * r; if (on && !seam[i]) c.lineTo(X, Y); else c.moveTo(X, Y); on = true; } }
  c.strokeStyle = P.edge; c.lineWidth = clamp(0.6 * S.z, 0.6, 1.4); c.stroke();
  /* rings of distance: every point on one is the same way from the guess */
  for (const o of sp.rings || []) {
    const p = o.t0 ? clamp((now - o.t0) / 700, 0, 1) : 1; if (p < 1) more = true;
    const [px, py, pz] = vec(o.at[1], o.at[0]), rad = (o.km / 6371) * (still() ? 1 : 1 - Math.pow(1 - p, 3)), u = norm(cross([px, py, pz], Math.abs(py) > 0.9 ? [1, 0, 0] : [0, 1, 0])), w2 = cross([px, py, pz], u), pts = [];
    for (let i = 0; i <= 96; i++) { const t = (i / 96) * Math.PI * 2, s = Math.sin(rad), k = Math.cos(rad); pts.push([px * k + (u[0] * Math.cos(t) + w2[0] * Math.sin(t)) * s, py * k + (u[1] * Math.cos(t) + w2[1] * Math.sin(t)) * s, pz * k + (u[2] * Math.cos(t) + w2[2] * Math.sin(t)) * s]); }
    c.beginPath(); line(pts); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = o.c; c.lineWidth = 3.5; c.stroke();
  }
  /* the shade that makes it a ball */
  const sh = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.5, cx, cy, r); sh.addColorStop(0, 'rgba(10,30,70,0)'); sh.addColorStop(0.8, 'rgba(10,30,70,.08)'); sh.addColorStop(1, 'rgba(10,30,70,.34)');
  c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fillStyle = sh; c.fill(); c.restore();
  /* the way from the last guess to the answer, then the pins on top */
  for (const l of sp.arcs || []) {
    const p = l.t0 ? clamp((now - l.t0) / 800, 0, 1) : 1; if (p < 1) more = true;
    const A = vec(l.a[1], l.a[0]), B = vec(l.b[1], l.b[0]), om = Math.acos(clamp(A[0] * B[0] + A[1] * B[1] + A[2] * B[2], -1, 1)) || 1e-6, pts = [];
    for (let i = 0; i <= 48; i++) { const t = (i / 48) * p, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om); pts.push([A[0] * s1 + B[0] * s2, A[1] * s1 + B[1] * s2, A[2] * s1 + B[2] * s2]); }
    c.beginPath(); line(pts); c.strokeStyle = P.pin; c.lineWidth = 3.5; c.setLineDash([2, 9]); c.stroke(); c.setLineDash([]);
  }
  for (const q of sp.pins || []) {
    const v = R(...vec(q.at[1], q.at[0])); if (v[2] <= 0.02) continue;
    const p = q.t0 && !still() ? clamp((now - q.t0) / 420, 0, 1) : 1; if (p < 1) more = true;
    const X = cx + v[0] * r, Y = cy - v[1] * r, drop = (1 - p) * -46, s = q.big ? 1.35 : 1;
    c.beginPath(); c.ellipse(X, Y, 6 * s, 3 * s, 0, 0, 7); c.fillStyle = 'rgba(10,20,40,.35)'; c.fill();
    c.save(); c.translate(X, Y + drop); c.scale(s, s); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-3, -9, -11, -13, -11, -22); c.arc(0, -22, 11, Math.PI, 0); c.bezierCurveTo(11, -13, 3, -9, 0, 0); c.fillStyle = q.c; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.stroke();
    if (q.n) { c.fillStyle = q.ink || '#14161A'; c.font = "900 12px 'Hanken Grotesk',system-ui,sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.n, 0, -21.5); }
    c.restore();
    if (q.label && p >= 1) { c.font = "800 15px 'Hanken Grotesk',system-ui,sans-serif"; c.textAlign = 'center'; const tw = c.measureText(q.label).width, ty = Y + 18; c.fillStyle = '#14161A'; c.beginPath(); c.roundRect ? c.roundRect(X - tw / 2 - 9, ty - 11, tw + 18, 24, 12) : c.rect(X - tw / 2 - 9, ty - 11, tw + 18, 24); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(q.label, X, ty + 1.5); }
  }
  /* the cross a keyboard chooses with */
  if (S.focus && S.onTap) { c.strokeStyle = P.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(cx, cy, 11, 0, 7); c.moveTo(cx - 18, cy); c.lineTo(cx - 6, cy); c.moveTo(cx + 6, cy); c.lineTo(cx + 18, cy); c.moveTo(cx, cy - 18); c.lineTo(cx, cy - 6); c.moveTo(cx, cy + 6); c.lineTo(cx, cy + 18); c.stroke(); }
  if (more) ask();
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const m = 1 / (Math.hypot(...a) || 1); return a.map((x) => x * m); };
function ask() { if (!S.raf && typeof requestAnimationFrame !== 'undefined') { if (!S.fly && Math.abs(S.vx) + Math.abs(S.vy) < 0.002) S.t = 0; S.raf = requestAnimationFrame(draw); } }

/* where on Earth a point of the globe's box is — null off the ball */
export function pointAt(x, y) {
  const { w, h, r } = size(), X = (x - w / 2) / r, Y = -(y - h / 2) / r, q = X * X + Y * Y; if (q > 1) return null;
  const Z = Math.sqrt(1 - q), b = S.lat * D, y1 = Y * Math.cos(b) + Z * Math.sin(b), z1 = Z * Math.cos(b) - Y * Math.sin(b), a = S.lng * D;
  const x0 = X * Math.cos(a) + z1 * Math.sin(a), z0 = z1 * Math.cos(a) - X * Math.sin(a);
  return [Math.asin(clamp(y1, -1, 1)) / D, Math.atan2(x0, z0) / D];
}
export const looking = () => [S.lat, ((S.lng + 540) % 360) - 180];
export function flyTo([lat, lng], z = S.z, ms = 900) { S.vx = S.vy = 0; if (still() || !S.el) { S.lat = clamp(lat, -85, 85); S.lng = lng; S.z = z; ask(); return; } S.fly = { a: [S.lng, S.lat, S.z], lng, lat: clamp(lat, -85, 85), z, t0: performance.now(), ms }; ask(); }
export function spinGlobe(how) { if (how === 'home') flyTo([15, S.lng], 1, 500); else flyTo([S.lat, S.lng], clamp(S.z * (how === 'in' ? 1.5 : 1 / 1.5), 1, 6), 260); }

function choose(x, y) { const at = pointAt(x, y); if (at && S.onTap) S.onTap({ lat: at[0], lng: at[1], cc: countryAt(at) }); }
function bind(cv) {
  const pts = new Map(); let st = null, moved = false, pinch = null;
  const at = (e) => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', (e) => { S.fly = null; S.vx = S.vy = 0; pts.set(e.pointerId, at(e)); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (pts.size === 1) { st = { p: at(e), t: performance.now() }; moved = false; } else { moved = true; const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: S.z }; } });
  cv.addEventListener('pointermove', (e) => { const o = pts.get(e.pointerId); if (!o) return; const p = at(e); pts.set(e.pointerId, p);
    if (pts.size >= 2 && pinch) { const [a, b] = [...pts.values()]; S.z = clamp((pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / (pinch.d || 1), 1, 6); ask(); return; }
    if (!moved && st && Math.hypot(p[0] - st.p[0], p[1] - st.p[1]) < 7) return; moved = true;
    const k = 57.3 / size().r, dx = -(p[0] - o[0]) * k, dy = (p[1] - o[1]) * k, now = performance.now(), dt = Math.max(8, now - (st.m || now - 16)); st.m = now;
    S.lng += dx / Math.max(0.35, Math.cos(S.lat * D)); S.lat = clamp(S.lat + dy, -85, 85); S.vx = dx / dt; S.vy = dy / dt; ask(); });
  const up = (e) => { if (!pts.has(e.pointerId)) return; const p = at(e); pts.delete(e.pointerId); if (pts.size) return; pinch = null; if (!moved && e.type === 'pointerup') choose(...p); else if (still() || (st && performance.now() - (st.m || 0) > 90)) S.vx = S.vy = 0; st = null; ask(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); S.fly = null; S.z = clamp(S.z * Math.pow(1.0016, -e.deltaY), 1, 6); ask(); }, { passive: false });
}
/* keys: arrows spin (Shift faster), + − come nearer, Enter or Space chooses the middle */
export function globeKey(e) {
  const a = document.activeElement; if (!S.el || !S.el.isConnected || (a !== S.el && a !== document.body)) return false;
  const k = (e.shiftKey ? 15 : 4) / S.z, m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, k], ArrowDown: [0, -k] }[e.key];
  if (m) { if (a !== S.el) S.el.focus({ preventScroll: true }); S.fly = null; S.lng += m[0]; S.lat = clamp(S.lat + m[1], -85, 85); ask(); return true; }
  if (e.key === '+' || e.key === '=') { spinGlobe('in'); return true; } if (e.key === '-') { spinGlobe('out'); return true; }
  if ((e.key === 'Enter' || e.key === ' ') && S.onTap && a === S.el) { const { w, h } = size(); choose(w / 2, h / 2); return true; }
  return false;
}
/* the box a game's view leaves for the globe, and the globe put into it after every redraw */
export const globeBox = (label, tap = true) => `<div class="gx-globe${tap ? ' tap' : ''}" id="gx-globe" data-globe tabindex="0" role="application" aria-label="${label}${tap ? '. Drag or use the arrow keys to turn it, then tap a place, or press Enter to choose the middle.' : ''}"></div>`;
export function mountGlobe(root, spec) {
  const el = root.querySelector('[data-globe]'); if (!el) return;
  if (!S.cv) { S.cv = document.createElement('canvas'); S.cv.setAttribute('aria-hidden', 'true'); bind(S.cv); new ResizeObserver(() => ask()).observe(S.cv); }
  S.el = el; el.appendChild(S.cv); S.spec = spec; S.onTap = spec.onTap || null; S.focus = document.activeElement === el;
  el.addEventListener('focus', () => { S.focus = true; ask(); }); el.addEventListener('blur', () => { S.focus = false; ask(); });
  if (S.key !== spec.key) { S.key = spec.key; S.fly = null; S.vx = S.vy = 0; S.z = 1; if (spec.start) [S.lat, S.lng] = spec.start; if (!still()) S.vx = 0.03; }
  if (S.raf) cancelAnimationFrame(S.raf);
  C = null; draw(performance.now());
}
