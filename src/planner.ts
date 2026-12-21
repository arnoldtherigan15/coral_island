import type { Core, Crafting, Crop } from './data';
import { isPerennial, priceAt } from './game';

/** Machines that turn one crop into a product (1:1-ish) worth considering for profit. */
export const PLAN_MACHINES = ['preservejar', 'keg', 'barrel', 'mill', 'oilpress', 'dehydrator', 'dyemakermachine'] as const;
export type PlanMachine = (typeof PLAN_MACHINES)[number];
export const MACHINE_ITEM: Record<string, string> = {
  preservejar: 'item_65017',
  keg: 'item_65020',
  barrel: 'item_65022',
  mill: 'item_110007',
  oilpress: 'item_65021',
  dehydrator: 'item_94067',
  dyemakermachine: 'item_65059',
};

export type SellOption = {
  path: { machine: string; out: string; tm: number }[]; // empty = sell raw
  value: number; // gold per harvested crop
  time: number; // total processing minutes
};

/** Every way to sell one unit of a crop with the allowed machines, best first. */
export function sellOptions(cropId: string, core: Core, craft: Crafting | null, machines: string[], q: number): SellOption[] {
  const raw: SellOption = { path: [], value: priceAt(core.items[cropId], q), time: 0 };
  if (!craft) return [raw];
  const allowed = new Set(machines);
  const step = (input: string) => {
    const out: { machine: string; out: string; tm: number; per: number }[] = [];
    for (const m of craft.machines) {
      if (!allowed.has(m.key)) continue;
      for (const r of m.rows) if (r.i === input && !r.ad?.length && r.o !== input) out.push({ machine: m.key, out: r.o, tm: r.tm, per: r.oa / (r.ia || 1) });
    }
    return out;
  };
  const opts: SellOption[] = [raw];
  for (const s1 of step(cropId)) {
    const v1 = priceAt(core.items[s1.out], q) * s1.per;
    opts.push({ path: [{ machine: s1.machine, out: s1.out, tm: s1.tm }], value: v1, time: s1.tm });
    for (const s2 of step(s1.out)) {
      opts.push({
        path: [
          { machine: s1.machine, out: s1.out, tm: s1.tm },
          { machine: s2.machine, out: s2.out, tm: s2.tm },
        ],
        value: priceAt(core.items[s2.out], q) * s1.per * s2.per,
        time: s1.tm + s2.tm,
      });
    }
  }
  return opts.sort((a, b) => b.value - a.value);
}

export type Step = { crop: Crop; day: number; harvests: number[]; profit: number };
export type Plan = { steps: Step[]; profit: number };

function windowEnd(c: Crop, season: number) {
  // last day (absolute, from day 1 of `season`) the crop can still grow
  if (c.s.length === 4) return 28; // year-round (underwater) crops: plan within this season
  let n = 1;
  while (n < 4 && c.s.includes((season + n) % 4)) n++;
  return 28 * n;
}

/**
 * Best sequence of crops for one tile from `startDay` to the end of the season.
 * Single-harvest crops can be chained; a regrowing crop keeps the tile until its last harvest.
 */
export function bestPlan(crops: Crop[], season: number, startDay: number, value: (c: Crop) => number): Plan {
  const best: { profit: number; step?: Step; next?: number }[] = Array.from({ length: 30 }, () => ({ profit: 0 }));
  for (let d = 28; d >= startDay; d--) {
    // option: leave the tile idle today
    let cur: (typeof best)[number] = { profit: best[d + 1].profit, next: d + 1 };
    for (const c of crops) {
      const v = value(c) * c.y;
      if (c.rg) {
        const end = windowEnd(c, season);
        const harvests: number[] = [];
        for (let h = d + c.g; h <= end; h += c.rg) harvests.push(h);
        if (!harvests.length) continue;
        const profit = harvests.length * v - c.cost;
        if (profit > cur.profit) cur = { profit, step: { crop: c, day: d, harvests, profit }, next: undefined };
      } else {
        const h = d + c.g;
        if (h > windowEnd(c, season)) continue;
        const profit = v - c.cost + (h <= 28 ? best[h].profit : 0);
        if (profit > cur.profit) cur = { profit, step: { crop: c, day: d, harvests: [h], profit: v - c.cost }, next: h <= 28 ? h : undefined };
      }
    }
    best[d] = cur;
  }
  const steps: Step[] = [];
  let d: number | undefined = startDay;
  while (d !== undefined && d <= 28) {
    const b: (typeof best)[number] = best[d];
    if (b.step) steps.push(b.step);
    d = b.next;
  }
  return { steps, profit: best[startDay].profit };
}

/** Profit for one tile if you keep replanting just this crop from startDay. */
export function singleCropProfit(c: Crop, season: number, startDay: number, v: number) {
  return bestPlan([c], season, startDay, () => v);
}

export const plannable = (c: Crop, season: number, rankIdx: number) => !isPerennial(c) && c.s.includes(season) && (c.rk ?? 0) <= rankIdx;

/** Machine-hours helper: how long N crops take in M machines. */
export function processingHours(n: number, machines: number, minutesEach: number) {
  if (!machines) return 0;
  return (Math.ceil(n / machines) * minutesEach) / 60;
}
