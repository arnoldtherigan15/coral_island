// Builds the compact data bundle the app ships with.
// Input:  .cache/cig (run `npm run data:fetch` first)
// Output: public/data/core.json, public/data/items/<id>.json, public/icons/*.webp, public/portraits/*.webp
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, '.cache/cig/packages/guide/src/assets/live');
const DB = path.join(SRC, 'database');
const OUT = path.join(ROOT, 'public');
const OUT_DATA = path.join(OUT, 'data');
const OUT_ITEMS = path.join(OUT_DATA, 'items');
const OUT_ICONS = path.join(OUT, 'icons');
const OUT_PORTRAITS = path.join(OUT, 'portraits');

if (!fs.existsSync(DB)) {
  console.error('Source data not found. Run `npm run data:fetch` first.');
  process.exit(1);
}

const read = (f) => JSON.parse(fs.readFileSync(path.join(DB, f), 'utf8'));
const en = read('i18n/en.json');
const idLang = read('i18n/id.json');
// every English string we resolve from a game key also records its Indonesian version
const textId = {};
const t = (k) => {
  if (k == null) return '';
  const e = en[k] ?? k;
  const i = idLang[k];
  if (i && i !== e && typeof e === 'string') textId[e] = i;
  return e;
};
const isKeyLike = (s) => /^[0-9A-F]{32}$/.test(s) || s.startsWith('DT_');

const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
const seasonIdx = (s) => SEASONS.findIndex((x) => x.toLowerCase() === String(s).toLowerCase());
const QUALS = ['bronze', 'silver', 'gold', 'osmium'];

// ---------- icons ----------
const iconDir = path.join(SRC, 'items/icons');
const iconFiles = new Set(fs.readdirSync(iconDir));
const iconLower = new Map([...iconFiles].map((f) => [f.toLowerCase(), f]));
const usedIcons = new Set();
function icon(name) {
  if (!name) return null;
  const tries = [name, name + '_Sprite', name.replace(/_Sprite_?$/, '')];
  for (const n of tries) {
    const f = iconLower.get((n + '.webp').toLowerCase());
    if (f) {
      usedIcons.add(f);
      return f.replace(/\.webp$/, '');
    }
  }
  return null;
}

// ---------- items ----------
const SKIP_CATS = new Set(['Decor', 'Outfit', 'Decoration', 'Wallpapers', 'Floors', 'Furniture', 'Window', 'TBD', 'Test', 'None']);
const rawItems = read('items.json');
const itemsById = new Map(rawItems.map((i) => [i.id, i]));
const items = {};
function itemName(id, fallback) {
  const it = itemsById.get(id);
  const n = it ? t(it.displayName) : t(fallback);
  return n;
}
function addItem(id) {
  if (!id || items[id]) return id && items[id] ? id : null;
  const it = itemsById.get(id);
  if (!it) return null;
  const name = t(it.displayName);
  if (!name || isKeyLike(name)) return null;
  const q = it.qualities || {};
  const desc = t(it.description);
  items[id] = {
    n: name,
    i: icon(it.iconName),
    c: isKeyLike(it.inventoryCategory) ? 'Misc' : it.inventoryCategory,
    p: it.sellPrice || 0,
    ...(it.price ? { b: it.price } : {}),
    ...(q.bronze ? { q: QUALS.map((k) => q[k]?.sellPrice ?? 0) } : {}),
    ...(desc && !isKeyLike(desc) ? { d: desc } : {}),
    ...(it.giftCategory ? { g: it.giftCategory } : {}),
  };
  return id;
}
for (const it of rawItems) {
  if (SKIP_CATS.has(it.inventoryCategory) || isKeyLike(it.inventoryCategory)) continue;
  addItem(it.id);
}
const ref = (id) => addItem(id); // ensure an item referenced elsewhere is included

// ---------- critters (museum) ----------
const boolKeys = (o) => Object.entries(o || {}).filter(([, v]) => v).map(([k]) => k[0].toUpperCase() + k.slice(1));
const seasonsOf = (o) => SEASONS.map((s, i) => (o?.[s.toLowerCase()] ? i : -1)).filter((i) => i >= 0);
const cleanLoc = (l) => l.replace(/\s+/g, ' ').trim();
function rangesOf(list) {
  return (list || []).map((r) => ({
    s: seasonIdx(r.startsFrom.season),
    f: r.startsFrom.day,
    es: seasonIdx(r.lastsTill.season),
    t: r.lastsTill.day,
  }));
}
function spawnOf(s) {
  return {
    s: seasonsOf(s.spawnSeason),
    w: boolKeys(s.spawnWeather),
    t: boolKeys(s.spawnTime),
    l: (s.spawnLocation || []).map(cleanLoc).filter(Boolean),
    ...(s.isUsingSpecificDate && s.dateRangeList?.length ? { r: rangesOf(s.dateRangeList) } : {}),
  };
}
function mergeSpawns(spawns) {
  // merge spawns that share identical conditions (only location differs)
  const m = new Map();
  for (const sp of spawns) {
    const k = JSON.stringify({ ...sp, l: undefined });
    if (m.has(k)) m.get(k).l = [...new Set([...m.get(k).l, ...sp.l])];
    else m.set(k, { ...sp, l: [...sp.l] });
  }
  return [...m.values()].filter((sp) => sp.s.length);
}
const critters = [];
for (const f of read('fish.json')) {
  if (!ref(f.item.id)) continue;
  critters.push({
    id: f.item.id,
    k: 'fish',
    r: f.rarity,
    sz: { c: f.fishSize, min: f.minCaughtSize, max: f.maxCaughtSize },
    pat: f.pattern,
    dif: f.difficulty,
    sp: mergeSpawns((f.spawnSettings || []).map(spawnOf)),
  });
}
for (const [file, kind] of [['bugs-and-insects.json', 'insect'], ['ocean-critters.json', 'critter']]) {
  for (const b of read(file)) {
    if (!ref(b.item.id)) continue;
    critters.push({
      id: b.item.id,
      k: kind,
      r: b.rarity,
      sz: { min: b.minCaughtSize, max: b.maxCaughtSize },
      sp: mergeSpawns([spawnOf(b)]),
    });
  }
}

// ---------- museum ----------
const museumRaw = read('museum-checklist.json')[0];
const museum = {};
const MUSEUM_KEYS = { Fish: 'fish', Insects: 'insects', 'Sea critters': 'critters', Artifacts: 'artifacts', Gems: 'gems', Fossil: 'fossils' };
for (const [k, list] of Object.entries(museumRaw)) {
  museum[MUSEUM_KEYS[k] || k] = list.map((x) => ref(x.id)).filter(Boolean);
}

// ---------- crops ----------
const crops = [];
// lowest town rank (0=F … 6=S) at which a regular shop sells the seed; Ben's Caravan is random, so it doesn't count
function seedRank(seedId) {
  const f = path.join(DB, 'items', seedId + '.json');
  if (!fs.existsSync(f)) return undefined;
  const buy = (JSON.parse(fs.readFileSync(f, 'utf8')).buyAt || []).filter((b) => !/caravan/i.test(b.shop?.displayName || ''));
  if (!buy.length) return undefined;
  return Math.min(...buy.map((b) => b.townRank || 0));
}
function cropFrom(c, kind) {
  const drop = c.dropData?.[0];
  const cropId = ref(drop?.itemId || c.pickupableItemId);
  const seedId = ref(c.item.id);
  if (!cropId) return;
  const cropItem = itemsById.get(cropId);
  let k = kind;
  if (kind === 'crop' && (cropItem?.tags || []).some((tg) => tg === 'item.crop.diving')) k = 'underwater';
  crops.push({
    id: cropId,
    seed: seedId,
    k,
    s: c.growableSeason.map(seasonIdx),
    g: c.growTime,
    rg: c.isRegrowable ? c.regrowableLength : 0,
    y: drop ? (drop.dropRange.min + drop.dropRange.max) / 2 : 1,
    cost: c.item.price || 0,
    ...(c.firstYield ? { fy: c.firstYield } : {}),
    ...(seedRank(c.item.id) ? { rk: seedRank(c.item.id) } : {}),
    ...(c.isTrellisCrop ? { tr: 1 } : {}),
  });
}
for (const c of read('crops.json')) if (c.dropData?.length) cropFrom(c, 'crop');
for (const c of read('fruit-plants.json')) cropFrom(c, 'fruitPlant');
for (const c of read('fruit-trees.json')) cropFrom(c, 'fruitTree');

// ---------- altars ----------
const ALTAR_STYLE = {
  CropBased: { icon: 'leaf', color: 'green' },
  CatchingBased: { icon: 'fish', color: 'blue' },
  SpecialityBased: { icon: 'sun', color: 'orange' },
  RareBased: { icon: 'sparkle', color: 'purple' },
  DivingBased: { icon: 'waves', color: 'teal' },
  HeritageBased: { icon: 'crown', color: 'red' },
};
const OFFERING_TITLE_FIX = { MasterSlime: 'Master Slime', KingTan: 'King Tan', Pandazen: 'Pandazen', LadyLavanna: 'Lady Lavanna' };
const altars = read('offerings.json').map((g) => {
  const reward = t(g.offeringGroupRewardText);
  return {
    key: g.key,
    slug: g.urlPath,
    name: t(g.offeringGroupTitle),
    reward: reward && !isKeyLike(reward) && reward !== 'None' ? reward : null,
    ...ALTAR_STYLE[g.key],
    bundles: g.offerings.map((o, bi) => {
      const req = o.requiredItems.map((r, ri) => {
        const id = r.item.id ? ref(r.item.id) : null;
        return {
          k: `${g.key}.${bi}.${ri}`,
          ...(id ? { id } : { n: t(r.item.displayName), i: icon(r.item.iconName) }),
          a: r.amount,
          ...(r.quality && r.quality !== 'base' ? { q: r.quality } : {}),
        };
      });
      const rw = [
        ...o.rewards.items.map((x) => {
          const id = ref(x.item.id);
          return { ...(id ? { id } : { n: t(x.item.displayName), i: icon(x.item.iconName) }), a: x.amount };
        }),
        ...o.rewards.recipes.map((x) => ({ id: ref(x.item.id), a: 1, recipe: true })),
      ];
      const title = t(o.title);
      return {
        name: OFFERING_TITLE_FIX[title] || title,
        need: o.numOfItemRequired > 0 ? o.numOfItemRequired : req.length,
        items: req,
        rewards: rw,
      };
    }),
  };
});

// ---------- npcs & gifts ----------
const GIFT_CAT_LABEL = {
  Cooking: 'All Cooked Dishes', OceanCritters: 'All Ocean Critters', Bugs: 'All Insects', Fish: 'All Fish',
  ArtisanGoods: 'All Artisan Goods', AnimalProduct: 'All Animal Products', DinosourBones: 'All Fossils',
  BeachScavangeables: 'All Beach Scavengeables', MetalBars: 'All Metal Bars', MetalOres: 'All Ores',
  BuildingMaterial: 'All Building Materials', UnderwaterArtisan: 'All Underwater Artisan', UnderwaterFlower: 'All Underwater Flowers',
  UnderwaterFruit: 'All Underwater Fruits', UnderwaterHoney: 'All Underwater Honey', UnderwaterMushroom: 'All Underwater Mushrooms',
  UnderwaterVegetables: 'All Underwater Vegetables', UnderwaterWine: 'All Underwater Wine', BottledKelps: 'All Bottled Kelps',
  Driedsnack: 'All Dried Snacks', FarmingEquipment: 'All Farming Equipment', DivingLoot: 'All Diving Loot',
};
const catLabel = (c) => GIFT_CAT_LABEL[c] || 'All ' + c.replace(/([a-z])([A-Z])/g, '$1 $2');
const giftCatItems = read('gift-category-items.json');
const giftCats = {};
for (const [k, list] of Object.entries(giftCatItems)) {
  giftCats[k.toLowerCase()] = list.map((x) => x.id);
}
function prefList(list) {
  return (list || [])
    .map((p) => {
      if (p.type === 'item') {
        const id = ref(p.item.id);
        return id ? id : null;
      }
      if (p.type === 'category') {
        return { c: p.categoryName, n: catLabel(p.categoryName), i: icon(p.iconName) };
      }
      return null;
    })
    .filter(Boolean);
}
const npcRaw = new Map(read('npcs.json').map((n) => [n.key, n]));
const portraitDir = path.join(SRC, 'head-portraits');
fs.mkdirSync(OUT_PORTRAITS, { recursive: true });
function portrait(key, n) {
  const candidates = [key, n?.characterName?.replace(/\s/g, ''), 'KingKrakatoa', 'QueenNandaDevi'];
  for (const c of candidates) {
    if (!c) continue;
    const dir = path.join(portraitDir, c);
    if (fs.existsSync(dir)) {
      const f = fs.readdirSync(dir).find((x) => x.endsWith('.webp'));
      if (f) {
        fs.copyFileSync(path.join(dir, f), path.join(OUT_PORTRAITS, key + '.webp'));
        return key;
      }
    }
  }
  return null;
}
const CAT = { CoralFolks: 'town', MerfolkKingdom: 'merfolk', GiantFolks: 'giant' };
let universal = null;
const npcs = [];
for (const entry of read('gift-preferences.json')) {
  const [key, v] = Object.entries(entry)[0];
  const prefs = {
    love: prefList(v.lovePreferences),
    like: prefList(v.likePreferences),
    neutral: prefList(v.neutralPreferences),
    dislike: prefList(v.dislikePreferences),
    hate: prefList(v.hatePreferences),
  };
  if (v.favoritePreferences?.length) prefs.fav = prefList(v.favoritePreferences);
  if (key === 'ci_universal') {
    universal = prefs;
    continue;
  }
  const n = npcRaw.get(key);
  if (!n) continue;
  const desc = t(n.description);
  npcs.push({
    key,
    name: isKeyLike(t(n.characterName)) ? key : t(n.characterName),
    cat: CAT[n.characterCategory] || 'other',
    date: n.isDateable ? 1 : 0,
    ...(n.birthday && n.birthday.day > 0 ? { bd: { s: seasonIdx(n.birthday.season), d: n.birthday.day } } : {}),
    img: portrait(key, n),
    ...(desc && !isKeyLike(desc) ? { desc } : {}),
    g: prefs,
  });
}
npcs.sort((a, b) => a.name.localeCompare(b.name));


// ---------- cooking ----------
const UTENSIL = { ChefKnife: 'Chef Knife', FryingPan: 'Frying Pan', SeasoningSet: 'Seasoning Set', CeramicBowl: 'Ceramic Bowl' };
const recipes = [];
for (const [utensil, list] of Object.entries(read('cooking-recipes.json')[0])) {
  for (const r of list) {
    const id = ref(r.item.id);
    if (!id) continue;
    recipes.push({
      id,
      u: UTENSIL[utensil] || utensil,
      ing: [
        ...r.ingredients.map((x) => ({ id: ref(x.item.id), a: x.amount })).filter((x) => x.id),
        ...r.genericIngredients.map((x) => ({ n: t(x.genericItem.displayName), i: icon(x.genericItem.iconName), a: x.amount })),
        ...r.eitherOrIngredients.map((opts) => ({
          or: opts.map((x) => ref(x.item.id)).filter(Boolean),
          a: opts[0]?.amount || 1,
        })),
      ],
    });
  }
}

// ---------- festivals (from the Coral Island wiki; days are fixed every year) ----------
const festivals = [
  { n: 'Cherry Blossom Potluck', s: 0, d: 10, time: '09:00–14:00', loc: 'Alun-Alun Square' },
  { n: 'Tree Planting Festival', s: 0, d: 21, time: '08:00–14:00', loc: 'Near the Ranch' },
  { n: 'Animal Festival', s: 1, d: 12, time: '09:00–14:00', loc: 'Starlet Town' },
  { n: 'Beach Clean Up', s: 1, d: 27, time: '09:00–14:00', loc: 'Beach' },
  { n: 'Harvest Festival', s: 2, d: 15, time: '19:00–22:00', loc: 'Alun-Alun Square' },
  { n: 'Spooky Day Festival', s: 2, d: 28, time: '19:00–22:00', loc: 'Starlet Town' },
  { n: 'Winter Fair', s: 3, d: 17, end: 21, time: '18:00–late', loc: 'Beach' },
  { n: 'New Year Eve Feast', s: 3, d: 28, time: '19:00–22:00', loc: 'Vineyard' },
];

// ---------- per-item details ----------
fs.rmSync(OUT_ITEMS, { recursive: true, force: true });
fs.mkdirSync(OUT_ITEMS, { recursive: true });
const row = (id, extra = {}) => {
  const rid = ref(id);
  return rid ? { id: rid, ...extra } : null;
};
const fmtTime = (d, tm) => {
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (tm?.hours) parts.push(`${tm.hours}h`);
  if (tm?.minutes) parts.push(`${tm.minutes}m`);
  return parts.join(' ') || 'instant';
};
const human = (s) => String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
const altarNameByKey = Object.fromEntries(altars.map((a) => [a.key, a]));
let detailCount = 0;
for (const id of Object.keys(items)) {
  const f = path.join(DB, 'items', id + '.json');
  if (!fs.existsSync(f)) continue;
  const d = JSON.parse(fs.readFileSync(f, 'utf8'));
  const sections = [];
  const push = (title, rows) => {
    const r = rows.filter(Boolean);
    if (r.length) sections.push({ t: title, r });
  };
  push('Where to buy', [
    ...(d.buyAt || []).map((b) => ({
      txt: b.shop?.displayName || 'Shop',
      sub: [
        (b.priceOverride || b.item?.price) ? `${b.priceOverride || b.item.price} g` : null,
        b.allowedSeasons?.length ? b.allowedSeasons.join('/') : null,
        b.townRank ? `Town rank ${b.townRank}` : null,
      ].filter(Boolean).join(' · '),
      icon: 'shop',
    })),
    ...(d.buyAtFestivalShop || []).map((b) => ({
      txt: b.festival?.displayName || 'Festival shop',
      sub: [b.item?.price ? `${b.item.price} g` : null, 'Festival'].filter(Boolean).join(' · '),
      icon: 'sparkle',
    })),
  ]);
  push('Grows from', (d.comesFromSeed || []).map((c) => row(c.item?.id, { sub: `${c.growableSeason.join('/')} · ${c.growTime}d grow${c.isRegrowable ? ` · regrows ${c.regrowableLength}d` : ''}` })));
  push('Seed for', (d.isSeedFor || []).map((c) => row(c.pickupableItemId || c.dropData?.[0]?.itemId, { sub: `${c.growableSeason.join('/')} · ${c.growTime}d grow` })));
  const recipeRows = (list) =>
    list.flatMap((r) => [
      ...(r.ingredients || []).map((x) => row(x.item?.id, { sub: `×${x.amount}` })),
      ...(r.genericIngredients || []).map((x) => ({ txt: t(x.genericItem?.displayName), i: icon(x.genericItem?.iconName), sub: `×${x.amount}` })),
      ...(r.eitherOrIngredients || []).map((opts) => ({ txt: opts.map((o) => itemName(o.item.id, o.item.displayName)).join(' / '), i: icon(opts[0]?.item?.iconName), sub: `×${opts[0]?.amount || 1}` })),
    ]);
  if (d.cookedFrom?.length) push(`Recipe · ${d.cookedFrom[0].utensils?.map((u) => UTENSIL[u] || u).join(', ') || 'Kitchen'}`, recipeRows(d.cookedFrom));
  if (d.craftedFrom?.length) push('Crafting recipe', recipeRows(d.craftedFrom));
  if (d.mixedFrom?.length) push('Mixing recipe', recipeRows(d.mixedFrom));
  push('Made in machine', (d.artisanResult || []).filter((a) => a.input?.item?.id !== id).map((a) => {
    const inId = a.input?.item?.id;
    const r = inId ? row(inId) : { txt: t(a.genericInput?.displayName) || 'Any', i: icon(a.genericInput?.iconName) };
    if (!r) return null;
    return { ...r, sub: `${human(a.machine)} · ×${a.input?.amount || 1} → ×${a.output?.amount || 1} · ${fmtTime(a.day, a.time)}` };
  }));
  push('Process into', (d.artisanIngredient || []).filter((a) => a.output?.item?.id && a.output.item.id !== id).map((a) =>
    row(a.output.item.id, { sub: `${human(a.machine)} · ${fmtTime(a.day, a.time)}` })));
  if (d.producedByAnimal) {
    const a = d.producedByAnimal;
    push('Produced by', [{ txt: t(a.displayName) && !isKeyLike(t(a.displayName)) ? t(a.displayName) : human(a.key), sub: `${human(a.building)} · every ${a.harvestCooldown || 1}d`, icon: 'paw' }]);
  }
  push('Dropped by', (d.fromEnemies || []).map((e) => {
    const dr = e.dropRates?.find((x) => x.item?.id === id);
    const nm = t(e.displayName);
    return { txt: isKeyLike(nm) ? human(e.key) : nm, i: icon(e.iconName), sub: dr ? `${dr.chance}% chance` : '' };
  }));
  push('Found in', (d.chanceAsProcessResult || []).map((p) => {
    const oc = p.outputChanges?.find((x) => x.item?.id === id);
    return row(p.input?.id, { sub: `${p.shop?.displayName || ''}${oc ? ` · ${oc.chance}%` : ''}` });
  }));
  push('Used in cooking', (d.usedToCook || []).map((r) => row(r.item?.id, { sub: r.utensils?.map((u) => UTENSIL[u] || u).join(', ') })));
  push('Used in crafting', (d.usedToCraft || []).map((r) => row(r.key, { sub: `makes ×${r.amount}` }) || { txt: r.displayName, sub: `makes ×${r.amount}` }));
  push('Used in mixing', (d.usedToMix || []).map((r) => row(r.key) || { txt: r.displayName }));
  push('Altar offering', (d.requiredAsOffering || []).flatMap((g) => (g.offerings || []).map((o) => {
    const req = o.requiredItems?.find((x) => x.item?.id === id);
    const title = t(o.title);
    return {
      txt: `${altarNameByKey[g.key]?.name || t(g.offeringGroupTitle)} · ${OFFERING_TITLE_FIX[title] || title}`,
      sub: req ? `×${req.amount}${req.quality && req.quality !== 'base' ? ` (${req.quality})` : ''}` : '',
      icon: 'sparkle',
      altar: altarNameByKey[g.key]?.slug,
    };
  })));
  push('Altar reward', (d.isBundleRewardIn || []).flatMap((g) => (g.offerings || []).filter((o) => o.rewards?.items?.some((x) => x.item?.id === id)).map((o) => ({
    txt: `${altarNameByKey[g.key]?.name || t(g.offeringGroupTitle)} · ${t(o.title)}`,
    icon: 'sparkle',
    altar: altarNameByKey[g.key]?.slug,
  }))));
  const gifts = {};
  for (const gft of d.asGift || []) {
    const lbl = gft.pref?.label || 'Gift';
    gifts[lbl] = (gifts[lbl] || []).concat((gft.npcs || []).map((n) => n.key));
  }
  const det = { s: sections };
  if (Object.keys(gifts).length) det.gift = gifts;
  if (d.consumables?.base) {
    const c = d.consumables.base;
    det.eat = { h: c.healthDelta, st: c.staminaDelta, ...(c.buff && c.buff !== 'None' ? { buff: human(c.buff) } : {}) };
  }
  if (sections.length || det.gift || det.eat) {
    fs.writeFileSync(path.join(OUT_ITEMS, id + '.json'), JSON.stringify(det));
    detailCount++;
  }
}

// ---------- crafting & artisan machines ----------
const generic = {};
const addGeneric = (g) => {
  if (!g?.key || generic[g.key]) return;
  const n = t(g.displayName);
  generic[g.key] = { n: n && !isKeyLike(n) ? n : human(g.key.replace(/^(Generic|Any)_/, 'Any ')), i: icon(g.iconName) };
};
for (const f of fs.readdirSync(path.join(DB, 'items'))) {
  const d = JSON.parse(fs.readFileSync(path.join(DB, 'items', f), 'utf8'));
  for (const k of ['craftedFrom', 'cookedFrom', 'usedToCraft', 'usedToCook', 'mixedFrom'])
    for (const r of d[k] || []) for (const g of r.genericIngredients || []) addGeneric(g.genericItem);
  for (const k of ['artisanResult', 'artisanIngredient']) for (const r of d[k] || []) if (r.genericInput) addGeneric(r.genericInput);
}
const genRef = (key) => {
  if (!generic[key]) generic[key] = { n: human(key.replace(/^(Generic|Any)_/, 'Any ')), i: null };
  return key;
};
const craft = read('crafting-recipes.json')
  .map((r) => {
    const id = ref(r.key);
    if (!id) return null;
    return {
      id,
      a: r.amount,
      cat: r.category,
      ing: [
        ...r.ingredients.map((x) => ({ id: ref(x.item.id), a: x.amount })).filter((x) => x.id),
        ...r.genericIngredients.map((x) => ({ g: genRef(x.key), a: x.amount })),
      ],
      ...(r.craftingUnlock ? { m: { t: r.craftingUnlock.masteryType, l: r.craftingUnlock.masteryLevel } } : {}),
    };
  })
  .filter(Boolean);
const procMap = read('processor-mapping.json')[0];
const MACHINE_ALIAS = { yogurtmachine: 'yoghurtmachine' };
const minutes = (d, tm) => (d || 0) * 1440 + (tm?.hours || 0) * 60 + (tm?.minutes || 0);
const machines = Object.entries(read('item-processing.json')[0]).map(([key, rows]) => {
  const lk = key.toLowerCase();
  const mItem = procMap[MACHINE_ALIAS[lk] || lk];
  const mid = mItem ? ref(mItem.id) : null;
  return {
    key: lk,
    id: mid,
    n: mid ? null : human(key),
    rows: rows
      .map((r) => {
        const o = ref(r.output?.item?.id);
        if (!o) return null;
        const inId = r.input?.item?.id ? ref(r.input.item.id) : null;
        const g = r.genericInput ? genRef(r.genericInput.key) : null;
        if (!inId && !g) return null;
        return {
          ...(inId ? { i: inId, ia: r.input.amount } : {}),
          ...(g ? { g, ga: r.genericInput.amount } : {}),
          ...(r.additionalInput?.length ? { ad: r.additionalInput.map((x) => [ref(x.item.id), x.amount]).filter((x) => x[0]) } : {}),
          o,
          oa: r.output.amount,
          tm: minutes(r.day, r.time),
        };
      })
      .filter(Boolean),
  };
}).filter((m) => m.rows.length);
fs.writeFileSync(path.join(OUT_DATA, 'crafting.json'), JSON.stringify({ generic, craft, machines }));
console.log(`crafting ${craft.length}, machines ${machines.length} (${machines.reduce((a, m) => a + m.rows.length, 0)} rows), generic ${Object.keys(generic).length}`);

// ---------- copy icons ----------
fs.rmSync(OUT_ICONS, { recursive: true, force: true });
fs.mkdirSync(OUT_ICONS, { recursive: true });
// make sure every kept item's icon is present
for (const it of Object.values(items)) if (it.i) usedIcons.add(it.i + '.webp');
for (const f of usedIcons) fs.copyFileSync(path.join(iconDir, f), path.join(OUT_ICONS, f));

// gift categories: keep only ids we ship
for (const k of Object.keys(giftCats)) giftCats[k] = giftCats[k].filter((id) => items[id]);
const version = JSON.parse(fs.readFileSync(path.join(SRC, 'version.json'), 'utf8')).version;
const core = { version, builtAt: new Date().toISOString().slice(0, 10), items, critters, museum, crops, altars, npcs, universal, giftCats, recipes, festivals };
fs.mkdirSync(OUT_DATA, { recursive: true });
fs.writeFileSync(path.join(OUT_DATA, 'core.json'), JSON.stringify(core));

const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0) + ' KB';
// ---------- Indonesian overlay ----------
const itemsId = {};
for (const id of Object.keys(items)) {
  const it = itemsById.get(id);
  if (!it) continue;
  const n = idLang[it.displayName];
  const d = idLang[it.description];
  const out = [];
  if (n && n !== items[id].n) out[0] = n;
  if (d && d !== items[id].d) out[1] = d;
  if (out.length) itemsId[id] = out;
}
// item names/descriptions are already covered per id
for (const it of Object.values(items)) {
  delete textId[it.n];
  if (it.d) delete textId[it.d];
}
fs.writeFileSync(path.join(OUT_DATA, 'lang-id.json'), JSON.stringify({ items: itemsId, text: textId }));
console.log(`lang-id: ${Object.keys(itemsId).length} items, ${Object.keys(textId).length} texts, ${kb(path.join(OUT_DATA, 'lang-id.json'))}`);

console.log(`game version ${version}`);
console.log(`items ${Object.keys(items).length}, critters ${critters.length}, crops ${crops.length}, altars ${altars.length} (${altars.reduce((a, b) => a + b.bundles.length, 0)} bundles)`);
console.log(`npcs ${npcs.length}, recipes ${recipes.length}, museum ${Object.values(museum).reduce((a, b) => a + b.length, 0)}`);
console.log(`details ${detailCount}, icons ${usedIcons.size}, core.json ${kb(path.join(OUT_DATA, 'core.json'))}`);
