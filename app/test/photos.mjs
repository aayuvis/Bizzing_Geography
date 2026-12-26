/* photos.mjs — Where on Earth?'s photos: each one is a file in the app, credited, and freely licensed; and Google Maps is
   nowhere in the app. Its terms (3.2.1) forbid the Maps services in "a Website or online service directed to children". */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { PHOTOS } from '../src/data/photos.js';
import { migrate } from '../src/store.js';
const HERE = resolve(import.meta.dirname, '..'); let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.error('✗ ' + m); } };
const walk = (d) => readdirSync(resolve(HERE, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
for (const f of [...walk('src'), 'index.html', 'sw.js', 'deploy.sh', 'vite.config.js']) {
  const t = readFileSync(resolve(HERE, f), 'utf8');
  ok(!/maps\.google|maps\.googleapis|GMAPS|AIzaSy/.test(t), `${f} reaches for Google Maps`);
}
const dir = resolve(HERE, 'public/photos'), files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.webp')) : [];
ok(files.length === PHOTOS.length, `every photo file is a photo in the game, and the other way round (${files.length} / ${PHOTOS.length})`);
const credits = existsSync(resolve(HERE, 'public/photo-credits.html')) ? readFileSync(resolve(HERE, 'public/photo-credits.html'), 'utf8') : '';
for (const p of PHOTOS) {
  ok(existsSync(resolve(dir, p.id + '.webp')) && statSync(resolve(dir, p.id + '.webp')).size < 330e3, `${p.id}: its file is there and under 330 KB`);
  ok(credits.includes(`id="${p.id}"`) && credits.includes(p.page.replace(/&/g, '&amp;')), `${p.id}: on the credits page, with its source`);
}
const old = migrate({ v: 7, kids: [], active: null, parent: { pin: null, tester: false, streetview: true, plan: 'free' } });
ok(old.v === 8 && !('streetview' in old.parent), 'an old household loses the Street View switch');
console.log(`${fails ? '✗' : '✓'} photos: ${PHOTOS.length} stored, ${n} checks, no Google Maps`); process.exit(fails ? 1 : 0);
