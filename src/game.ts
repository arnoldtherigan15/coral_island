import type { Core, Critter, Crop, Festival, Item, Npc, Spawn } from './data';
import type { GameDate } from './store';

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'];
export const SEASON_SHORT = ['Spr', 'Sum', 'Fall', 'Win'];
export const WEATHERS = ['Sunny', 'Rain', 'Windy', 'Storm', 'Snow', 'Blizzard'] as const;
export const TIMES = ['Morning', 'Afternoon', 'Evening', 'Night'] as const;
export const TIME_RANGE: Record<string, string> = {
  Morning: '06:00–11:59',
  Afternoon: '12:00–17:59',
  Evening: '18:00–23:59',
  Night: '00:00–05:59',
};
export const QUALITIES = ['Base', 'Bronze', 'Silver', 'Gold', 'Osmium'];
export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
export const RANK_TITLE: Record<string, string> = {
  F: 'Fresh Arrival',
  E: 'Island Helper',
  D: 'Rising Star',
  C: 'Community Pillar',
  B: 'Town Champion',
  A: 'Island Hero',
  S: 'Coral Legend',
};
export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const weekday = (d: number) => WEEKDAYS[(d - 1) % 7];

export const ord = (s: number, d: number) => s * 28 + d;

export function priceAt(it: Item | undefined, q: number) {
  if (!it) return 0;
  if (q === 0 || !it.q) return it.p;
  return it.q[q - 1] || it.p;
}

// ---------- critters ----------
function inRanges(sp: Spawn, date: GameDate) {
  if (!sp.r?.length) return true;
  const o = ord(date.s, date.d);
  return sp.r.some((r) => {
    const a = ord(r.s, r.f);
    const b = ord(r.es, r.t);
    return a <= b ? o >= a && o <= b : o >= a || o <= b;
  });
}
export function spawnMatches(sp: Spawn, date: GameDate, opts: { weather?: boolean; time?: boolean } = {}) {
  if (!sp.s.includes(date.s)) return false;
  if (opts.weather !== false && !sp.w.includes(date.w)) return false;
  if (opts.time !== false && !sp.t.includes(date.t)) return false;
  return inRanges(sp, date);
}
export const isLive = (c: Critter, date: GameDate) => c.sp.some((sp) => spawnMatches(sp, date));
export const isInSeason = (c: Critter, s: number) => c.sp.some((sp) => sp.s.includes(s));
export const isToday = (c: Critter, date: GameDate) => c.sp.some((sp) => spawnMatches(sp, date, { weather: false, time: false }));

export function critterSeasons(c: Critter) {
  return [...new Set(c.sp.flatMap((s) => s.s))].sort();
}
export const ALL_TIMES = (t: string[]) => t.length === 4;
export const ALL_WEATHER = (w: string[]) => w.length >= 6;

type Short = (i: number) => string;
const defShort: Short = (i) => SEASON_SHORT[i];
const oneRange = (r: { s: number; f: number; es: number; t: number }, sh: Short) =>
  r.s === r.es ? `${sh(r.s)} ${r.f}–${r.t}` : `${sh(r.s)} ${r.f} – ${sh(r.es)} ${r.t}`;
export function rangeLabel(sp: Spawn, sh: Short = defShort) {
  if (!sp.r?.length) return null;
  return sp.r.map((r) => oneRange(r, sh)).join(', ');
}
export function liveRangeLabel(c: Critter, date?: GameDate, sh: Short = defShort) {
  for (const sp of c.sp) {
    if (!sp.r?.length) continue;
    const r = (date && sp.r.find((x) => x.s === date.s || x.es === date.s)) || sp.r[0];
    return oneRange(r, sh);
  }
  return null;
}

// ---------- crops ----------
/** number of consecutive growable days starting at the given season (inclusive of the whole season) */
function windowSeasons(c: Crop, start: number) {
  if (c.s.length === 4) return 4;
  let n = 0;
  while (n < 4 && c.s.includes((start + n) % 4)) n++;
  return n;
}
export const isPerennial = (c: Crop) => c.k === 'fruitTree' || c.k === 'fruitPlant';

export type Profit = { gpd: number; harvests: number; days: number; total: number };
export function cropProfit(c: Crop, it: Item | undefined, q: number): Profit {
  const price = priceAt(it, q);
  if (isPerennial(c)) {
    const rg = c.rg || 1;
    const per = (c.y * price) / rg;
    const harvests = Math.max(0, 1 + Math.floor((28 - (c.fy ?? c.g)) / rg));
    return { gpd: per, harvests, days: 28, total: per * 28 };
  }
  // best window: longest consecutive growable stretch
  const seasons = Math.max(...c.s.map((s) => windowSeasons(c, s)), 1);
  const D = Math.min(seasons, 4) * 28;
  let harvests: number;
  let total: number;
  if (c.rg) {
    harvests = c.g <= D ? 1 + Math.floor((D - c.g) / c.rg) : 0;
    total = harvests * c.y * price - c.cost;
  } else {
    harvests = Math.floor(D / c.g);
    total = harvests * (c.y * price - c.cost);
  }
  return { gpd: total / D, harvests: harvests / (D / 28), days: D, total };
}

/** days you can still wait before planting today and still get a harvest; null = not plantable */
export function plantSlack(c: Crop, date: GameDate): number | null {
  if (!c.s.includes(date.s)) return null;
  if (c.s.length === 4) return Infinity;
  let remaining = 28 - date.d;
  for (let n = 1; n < 4 && c.s.includes((date.s + n) % 4); n++) remaining += 28;
  const firstHarvest = c.fy ?? c.g;
  const left = remaining - firstHarvest;
  return left >= 0 ? left : null;
}

// ---------- calendar ----------
export type CalEvent = { kind: 'bday'; s: number; d: number; npc: Npc } | { kind: 'fest'; s: number; d: number; f: Festival };
export function eventsOn(core: Core, s: number, d: number): CalEvent[] {
  const out: CalEvent[] = [];
  for (const f of core.festivals) if (f.s === s && (f.d === d || (f.end && d >= f.d && d <= f.end))) out.push({ kind: 'fest', s, d, f });
  for (const n of core.npcs) if (n.bd && n.bd.s === s && n.bd.d === d) out.push({ kind: 'bday', s, d, npc: n });
  return out;
}

export function nextFestival(core: Core, date: GameDate) {
  const o = ord(date.s, date.d);
  const sorted = [...core.festivals].sort((a, b) => ord(a.s, a.d) - ord(b.s, b.d));
  return sorted.find((f) => ord(f.s, f.end ?? f.d) >= o) || sorted[0];
}

export function daysUntil(date: GameDate, s: number, d: number) {
  let diff = ord(s, d) - ord(date.s, date.d);
  if (diff < 0) diff += 112;
  return diff;
}

export const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
export const fmtG = (n: number) => `${fmt(n)} g`;
export const fmtGpd = (n: number) => `${n >= 100 ? Math.round(n) : n.toFixed(1)} g/d`;
