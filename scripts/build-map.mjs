// Builds the island & diving maps from the Coral Island Wiki interactive maps (CC-BY-SA).
// Output: public/maps/{island,diving}.webp and public/data/map.json
// Needs network and `cwebp` (brew install webp).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const TMP = path.join(ROOT, '.cache/map');
const OUT_MAPS = path.join(ROOT, 'public/maps');
fs.mkdirSync(TMP, { recursive: true });
fs.mkdirSync(OUT_MAPS, { recursive: true });
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; coral-pal-build)' };

async function wikiMap(title) {
  const url = `https://coralisland.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&titles=${encodeURIComponent(title)}`;
  const j = await (await fetch(url, { headers: UA })).json();
  const page = Object.values(j.query.pages)[0];
  return JSON.parse(page.revisions[0].slots.main['*']);
}
async function imageUrl(file) {
  const url = `https://coralisland.fandom.com/api.php?action=query&prop=imageinfo&iiprop=url&format=json&titles=File:${encodeURIComponent(file)}`;
  const j = await (await fetch(url, { headers: UA })).json();
  return Object.values(j.query.pages)[0].imageinfo[0].url;
}
async function download(url, dest) {
  const r = await fetch(url, { headers: UA });
  fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
}

const MAPS = [
  { key: 'island', title: 'Map:Coral Island', width: 2400, cats: { 1: 'place', 2: 'shop', 4: 'waypoint', 6: 'fishing' } },
  { key: 'diving', title: 'Map:Coral Island Diving Map', width: 1600, cats: { 2: 'place', 3: 'area', 4: 'waypoint', 6: 'shop' } },
];

// game spawn-location names -> where they are. `at` names a wiki marker; `xy` is a manual 0–100 position (from top-left).
const GAME_LOCATIONS = {
  Beach: { map: 'island', at: 'Beach Waypoint' },
  'Ocean Beach': { map: 'island', at: 'Ocean Beach', cat: 'fishing' },
  'Ocean Dock': { map: 'island', at: 'Ocean Dock', cat: 'fishing' },
  'Ocean Forest': { map: 'island', at: 'Ocean Forest', cat: 'fishing' },
  'Ocean Lookout': { map: 'island', at: 'Ocean Lookout', cat: 'fishing' },
  Estuary: { map: 'island', at: 'Estuary', cat: 'fishing' },
  Lookout: { map: 'island', at: 'Lookout Waypoint' },
  'Lake Temple': { map: 'island', at: 'Lake Temple', cat: 'fishing' },
  Lake: { map: 'island', at: 'Lake sacred tree' },
  'River Farm': { map: 'island', at: 'Farm River' },
  'River Town': { map: 'island', at: 'Town River' },
  'River Forest': { map: 'island', at: 'Forest River' },
  Pond: { map: 'island', at: 'Pond' },
  'Rice Field': { map: 'island', at: 'Rice Field' },
  'Deep Forest': { map: 'island', at: 'Deep Forest' },
  Forest: { map: 'island', at: 'Mid Forest' },
  Woodlands: { map: 'island', at: 'Woodlands Waypoint' },
  Town: { map: 'island', at: 'Town Waypoint' },
  'Garden Lane': { map: 'island', at: 'Community Center', approx: true },
  Vineyard: { map: 'island', xy: [56, 34] }, // wiki 'Vineyard Greenhouse' residence marker
  'Hot Spring': { map: 'island', at: 'Hot Spring Waypoint' },
  Savannah: { map: 'island', at: 'Savannah Waypoint' },
  'Cave Entrance': { map: 'island', at: 'Cavern', note: 'cave' },
  'Cave Mining Air': { map: 'island', at: 'Cavern', note: 'mine' },
  'Cave Mining Earth': { map: 'island', at: 'Cavern', note: 'mine' },
  'Cave Mining Fire': { map: 'island', at: 'Cavern', note: 'mine' },
  'Cave Mining Fire Lava': { map: 'island', at: 'Cavern', note: 'mine' },
  'Cave Mining Water': { map: 'island', at: 'Cavern', note: 'mine' },
  Dump: { map: 'island', at: 'Recycling Center', approx: true },
  Diving: { map: 'island', at: 'Diving Pier' },
  '10m Herding Area': { map: 'diving', at: '10m Herding Area' },
  '10m Jellyfish Area': { map: 'diving', at: '10m Jellyfish Area' },
  '10m Natural Area': { map: 'diving', at: '10m Natural Area' },
  '10m Orchestra Area': { map: 'diving', at: '10m Orchestra Area' },
  '20m Herding Area': { map: 'diving', at: '20m Herding Area' },
  '20m Kelp Forest Area': { map: 'diving', at: '20m Kelp Forest Area' },
  '20m Orchestra Area': { map: 'diving', at: '20m Orchestra Area' },
  '20m Seahorse Area': { map: 'diving', at: '20m Seahorse Area' },
  '40m Orchestra Area': { map: 'diving', at: '40m Orchestra Area' },
  '40m Yoga Retreat Area': { map: 'diving', at: '40m Yoga Retreat Area' },
  '40m Zone3': { map: 'diving', at: 'Zone 3 - 40m' },
  '40m Mid Area': { map: 'diving', at: 'Empat Pulu Cave', approx: true },
  '40m Zone1': { map: 'diving', at: 'Empat Pulu Waypoint', approx: true },
  '40m Zone5': { map: 'diving', at: 'Zone 3 - 40m', approx: true },
  '50m Zone1': { map: 'diving', at: 'Zone 1 - 50m' },
  '50m Zone4': { map: 'diving', at: 'Zone 4 - 50m' },
  '50m Zone5': { map: 'diving', at: 'Zone 5 - 50m' },
  '50m Mid Area': { map: 'diving', at: 'Manta ray express - 50m station', approx: true },
  '50m Orchestra Area': { map: 'diving', at: 'Lima Pulu Cave', approx: true },
};

const out = { maps: {}, locations: {} };
for (const m of MAPS) {
  const data = await wikiMap(m.title);
  const [[x0, y0], [x1, y1]] = data.mapBounds;
  const bottom = data.origin === 'bottom-left';
  const pos = ([x, y]) => ({
    x: +(((x - x0) / (x1 - x0)) * 100).toFixed(2),
    y: +((bottom ? 1 - (y - y0) / (y1 - y0) : (y - y0) / (y1 - y0)) * 100).toFixed(2),
  });
  const pois = data.markers
    .filter((mk) => m.cats[mk.categoryId] && !/orb pillar/i.test(mk.popup?.title || ''))
    .map((mk) => ({ n: mk.popup.title, c: m.cats[mk.categoryId], ...pos(mk.position) }));
  const src = path.join(TMP, m.key + '.src');
  await download(await imageUrl(data.mapImage), src);
  const dest = path.join(OUT_MAPS, m.key + '.webp');
  execFileSync('cwebp', ['-quiet', '-q', '72', '-resize', String(m.width), '0', src, '-o', dest]);
  out.maps[m.key] = { pois };
  for (const [name, loc] of Object.entries(GAME_LOCATIONS)) {
    if (loc.map !== m.key) continue;
    const hits = loc.xy ? [{ x: loc.xy[0], y: loc.xy[1] }] : pois.filter((p) => p.n === loc.at && (!loc.cat || p.c === loc.cat));
    if (!hits.length) {
      console.warn('no marker for', name, '->', loc.at);
      continue;
    }
    out.locations[name] = { map: m.key, pts: hits.map(({ x, y }) => ({ x, y })), ...(loc.approx ? { approx: 1 } : {}), ...(loc.note ? { note: loc.note } : {}) };
  }
}
// image aspect ratios (needed for layout before the image loads)
for (const key of Object.keys(out.maps)) {
  const buf = fs.readFileSync(path.join(OUT_MAPS, key + '.webp'));
  // VP8 bitstream: width/height at bytes 26..29 of the RIFF file
  const w = buf.readUInt16LE(26) & 0x3fff;
  const h = buf.readUInt16LE(28) & 0x3fff;
  out.maps[key].ratio = +(w / h).toFixed(4);
}
fs.writeFileSync(path.join(ROOT, 'public/data/map.json'), JSON.stringify(out));
console.log('locations', Object.keys(out.locations).length, 'island pois', out.maps.island.pois.length, 'diving pois', out.maps.diving.pois.length, out.maps.island.ratio, out.maps.diving.ratio);
