/* tile.js — a game on a shelf (Play, Explore): its one colour, its one character, and how far this child has come in it.
   Light on purpose: the shelf is in the first load, the games are not. */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.4l-5.8 3 1.1-6.4L2.6 9.4l6.5-.9z"/></svg>';
export function gameTile(g, d, esc, cls = '') {
  d = d || {};
  const st = d.stars ? d.stars.reduce((a, x) => a + x, 0) : null, n = Object.keys(d.got || {}).length;
  const best = d.best != null ? (typeof d.best === 'number' ? `best ${d.best.toLocaleString('en-US')}` : `best ${esc(d.best)}`) : '';
  const say = st ? `<i class="gt-st" aria-label="${st} of 9 stars">${STAR}<b>${st}</b>/9</i>` : best ? `<i>${best}</i>` : d.plays || d.save ? '' : '<i>New</i>';
  return `<button class="gt${cls ? ' ' + cls : ''}" data-g="${g.id}" data-act="openGame" data-arg="${g.id}"><span class="gt-t"><b>${esc(g.name)}</b><span class="gt-m">${say}${n ? `<i>${n} on your map</i>` : ''}</span></span><img src="${g.hero}.webp" alt="" width="384" height="384" loading="lazy" decoding="async"></button>`;
}
