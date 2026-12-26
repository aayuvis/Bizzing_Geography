/* find.mjs — candidates for Where on Earth?'s real photos, from Wikimedia Commons.

   Only: a JPEG at least 1600 px wide, clearly landscape-shaped; judged a quality, featured or valued image by
   Commons' own reviewers; with the photographer named; free to store and share (public domain, CC0, CC BY,
   CC BY-SA); and with the camera's own position, which must fall inside one of the 195 on OUR map.
   It writes candidates only. A person or agent LOOKS at every one before pick.py keeps it (see pick.json).
     node tools/photos/find.mjs <out.json>            asks Commons one question at a time */
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { byCc } from '../../app/src/geo.js';
import { countryAt } from '../../app/src/map.js';
const OUT = process.argv[2] || 'candidates.json', API = 'https://commons.wikimedia.org/w/api.php';
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)? [234]\.0)/i;
const strip = (s) => String(s || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
/* Kashmir's and other contested ground is left out: a photo there would make the game argue a border */
const CONTESTED = [[32.2, 37.6, 72.4, 80.6], [44.2, 46.3, 32.4, 36.7], [31.2, 33.4, 34.1, 36.0], [20.7, 27.7, -17.2, -8.6], [38.3, 41.2, 45.0, 47.6], [34.5, 35.8, 32.2, 34.7]];
const contested = ([a, b]) => CONTESTED.some(([s, n, w, e]) => a > s && a < n && b > w && b < e);
const found = new Map(), log = { asked: 0, failed: 0 };
async function ask(name) {
  const q = new URLSearchParams({ action: 'query', format: 'json', maxlag: '5', generator: 'search', gsrnamespace: '6', gsrlimit: '50', prop: 'imageinfo|coordinates', colimit: '50', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '640',
    gsrsearch: `${name} filemime:jpeg filew:>1600 haswbstatement:P6731=Q63348069|P6731=Q63348049|P6731=Q63348040` });
  for (let t = 0; t < 12; t++) {
    const r = await fetch(`${API}?${q}`, { headers: { 'User-Agent': 'open-photo-finder/1.0 (educational; one request at a time)' }, signal: AbortSignal.timeout(20000) }).catch(() => null);
    const j = r && r.ok ? await r.json().catch(() => null) : null;
    if (j && !j.error) { log.asked++; return Object.values(j.query?.pages || {}).sort((x, y) => x.index - y.index); }
    const wait = Number(r?.headers.get('retry-after')) || 10 * (t + 1); log.waited = (log.waited || 0) + wait; await new Promise((f) => setTimeout(f, Math.min(wait, 90) * 1000));
  }
  log.failed++; console.log('gave up on', name); return [];
}
function keep(p, want, name) {
  const i = (p.imageinfo || [])[0], c = (p.coordinates || [])[0]; if (!i || !c || found.has(p.pageid)) return;
  const m = i.extmetadata || {}, lic = strip(m.LicenseShortName?.value), by = strip(m.Artist?.value), at = [+c.lat.toFixed(4), +c.lon.toFixed(4)], ar = i.width / i.height;
  if (!FREE.test(lic) || !by || by.length > 90 || ar < 1.25 || ar > 2.4 || contested(at)) return;
  const cc = countryAt(at); if (cc !== want || !byCc[cc] || !byCc[cc].quiz) return;
  if (m.Restrictions?.value && /personality|trademark|insignia/.test(m.Restrictions.value)) return;
  found.set(p.pageid, { id: p.pageid, name, cc, at, title: p.title.replace(/^File:/, ''), by, lic, licUrl: m.LicenseUrl?.value || '', page: i.descriptionurl, thumb: i.thumburl, w: i.width, h: i.height, say: strip(m.ImageDescription?.value).slice(0, 260), cats: strip(m.Categories?.value).slice(0, 400) });
}
/* the places to look for: a kind of land a child can read — never a sacred building, never a modern building
   (its architect may hold rights in it). "cc: name | name". The photo's own position decides if it is kept. */
import { WANT } from './want.mjs';
/* place by place (several places in one question found little), a country with four already is passed over. What was asked is
   kept beside the candidates, so a stopped search carries on where it was. */
const few = (cc) => [...found.values()].filter((x) => x.cc === cc).length < 4, DONE = OUT + '.asked';
const asked = new Set(existsSync(DONE) ? JSON.parse(readFileSync(DONE, 'utf8')) : []);
const again = Object.entries(WANT).flatMap(([cc, names]) => names.map((name) => [cc, name]));
if (existsSync(OUT)) for (const c of JSON.parse(readFileSync(OUT, 'utf8'))) found.set(c.id, c);
console.log('places to ask about:', again.filter(([cc, name]) => few(cc) && !asked.has(name)).length);
/* MORE=ZA,PE: go on asking about these, whatever they have (what they have may all be birds) */
const MORE = new Set((process.env.MORE || '').split(',').filter(Boolean));
let n = 0; const T = Date.now();
for (const [cc, name] of again) {
  if (asked.has(name) || (MORE.size ? !MORE.has(cc) : !few(cc))) continue;
  for (const p of await ask(name)) keep(p, cc, name);
  asked.add(name); writeFileSync(OUT, JSON.stringify([...found.values()])); writeFileSync(DONE, JSON.stringify([...asked]));
  if (++n % 5 === 0) console.log(n, found.size, new Set([...found.values()].map((x) => x.cc)).size, Math.round((Date.now() - T) / 1000) + 's');
  await new Promise((f) => setTimeout(f, 7000));   // a caller who gives no contact address may ask 10 times a minute
}
writeFileSync(OUT, JSON.stringify([...found.values()]));
console.log('done', log, found.size, 'photos in', new Set([...found.values()].map((x) => x.cc)).size, 'countries');
