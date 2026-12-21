import { createContext, useContext } from 'react';

export type Item = {
  n: string; // name
  i: string | null; // icon file (no ext)
  c: string; // category
  p: number; // base sell price
  b?: number; // buy price
  q?: [number, number, number, number]; // bronze, silver, gold, osmium sell
  d?: string; // description
  g?: string; // gift category
};

export type Spawn = { s: number[]; w: string[]; t: string[]; l: string[]; r?: { s: number; f: number; es: number; t: number }[] };
export type Critter = {
  id: string;
  k: 'fish' | 'insect' | 'critter';
  r: string;
  sz: { c?: string; min: number; max: number };
  pat?: string;
  dif?: string;
  sp: Spawn[];
};
export type Crop = {
  id: string;
  seed: string | null;
  k: 'crop' | 'underwater' | 'fruitPlant' | 'fruitTree';
  s: number[];
  g: number;
  rg: number;
  y: number;
  cost: number;
  fy?: number;
  tr?: 1;
  rk?: number; // town rank needed to buy the seed (0=F)
};
export type Loose = { n: string; i: string | null };
export type BundleItem = { k: string; id?: string; n?: string; i?: string | null; a: number; q?: string };
export type Bundle = { name: string; need: number; items: BundleItem[]; rewards: ({ id?: string; n?: string; i?: string | null; a: number; recipe?: boolean })[] };
export type Altar = { key: string; slug: string; name: string; reward: string | null; icon: string; color: string; bundles: Bundle[] };
export type GiftRef = string | { c: string; n: string; i: string | null };
export type Prefs = { love: GiftRef[]; like: GiftRef[]; neutral: GiftRef[]; dislike: GiftRef[]; hate: GiftRef[]; fav?: GiftRef[] };
export type Npc = { key: string; name: string; cat: 'town' | 'merfolk' | 'giant' | 'other'; date: 0 | 1; bd?: { s: number; d: number }; img: string | null; desc?: string; g: Prefs };
export type Ingredient = { id?: string; n?: string; i?: string | null; a: number; or?: string[] };
export type Recipe = { id: string; u: string; ing: Ingredient[] };
export type Festival = { n: string; s: number; d: number; end?: number; time: string; loc: string };

export type Core = {
  version: string;
  builtAt: string;
  items: Record<string, Item>;
  critters: Critter[];
  museum: Record<'fish' | 'insects' | 'critters' | 'artifacts' | 'gems' | 'fossils', string[]>;
  crops: Crop[];
  altars: Altar[];
  npcs: Npc[];
  universal: Prefs;
  giftCats: Record<string, string[]>;
  recipes: Recipe[];
  festivals: Festival[];
};

export type DetailRow = { id?: string; txt?: string; i?: string | null; sub?: string; icon?: string; altar?: string };
export type Detail = { s: { t: string; r: DetailRow[] }[]; gift?: Record<string, string[]>; eat?: { h: number; st: number; buff?: string } };

const base = import.meta.env.BASE_URL;
export const iconUrl = (i?: string | null) => (i ? `${base}icons/${i}.webp` : '');
export const portraitUrl = (key?: string | null) => (key ? `${base}portraits/${key}.webp` : '');

export async function loadCore(): Promise<Core> {
  const r = await fetch(`${base}data/core.json`);
  if (!r.ok) throw new Error('Failed to load game data');
  return r.json();
}

export type Crafting = {
  generic: Record<string, { n: string; i: string | null }>;
  craft: { id: string; a: number; cat: string; ing: { id?: string; g?: string; a: number }[]; m?: { t: string; l: number } }[];
  machines: { key: string; id: string | null; n: string | null; rows: { i?: string; ia?: number; g?: string; ga?: number; ad?: [string, number][]; o: string; oa: number; tm: number }[] }[];
};
let craftingPromise: Promise<Crafting> | null = null;
export function loadCrafting() {
  craftingPromise ??= fetch(`${base}data/crafting.json`).then((r) => {
    if (!r.ok) throw new Error('crafting');
    return r.json();
  });
  return craftingPromise;
}

const detailCache = new Map<string, Promise<Detail | null>>();
export function loadDetail(id: string): Promise<Detail | null> {
  if (!detailCache.has(id)) {
    detailCache.set(
      id,
      fetch(`${base}data/items/${id}.json`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return detailCache.get(id)!;
}

// derived indexes, built once
export type Index = {
  critterById: Map<string, Critter>;
  cropById: Map<string, Crop>;
  recipeById: Map<string, Recipe>;
  npcByKey: Map<string, Npc>;
  museumKind: Map<string, keyof Core['museum']>;
  lovedBy: Map<string, string[]>; // item id -> npc keys (love)
  altarUses: Map<string, { altar: Altar; bundle: Bundle; item: BundleItem }[]>;
  totals: { altarItems: number; bundles: number; museum: number; recipes: number };
};

export function buildIndex(core: Core): Index {
  const museumKind = new Map<string, keyof Core['museum']>();
  for (const [k, ids] of Object.entries(core.museum) as [keyof Core['museum'], string[]][]) for (const id of ids) museumKind.set(id, k);
  const lovedBy = new Map<string, string[]>();
  for (const n of core.npcs)
    for (const g of n.g.love)
      if (typeof g === 'string') lovedBy.set(g, [...(lovedBy.get(g) || []), n.key]);
  const altarUses = new Map<string, { altar: Altar; bundle: Bundle; item: BundleItem }[]>();
  let altarItems = 0;
  let bundles = 0;
  for (const a of core.altars)
    for (const b of a.bundles) {
      bundles++;
      altarItems += b.need;
      for (const it of b.items) if (it.id) altarUses.set(it.id, [...(altarUses.get(it.id) || []), { altar: a, bundle: b, item: it }]);
    }
  return {
    critterById: new Map(core.critters.map((c) => [c.id, c])),
    cropById: new Map(core.crops.map((c) => [c.id, c])),
    recipeById: new Map(core.recipes.map((r) => [r.id, r])),
    npcByKey: new Map(core.npcs.map((n) => [n.key, n])),
    museumKind,
    lovedBy,
    altarUses,
    totals: {
      altarItems,
      bundles,
      museum: Object.values(core.museum).reduce((a, b) => a + b.length, 0),
      recipes: core.recipes.length,
    },
  };
}

export const DataCtx = createContext<{ core: Core; idx: Index; tx: (s?: string) => string } | null>(null);
export function useData() {
  const v = useContext(DataCtx);
  if (!v) throw new Error('data not loaded');
  return v;
}
