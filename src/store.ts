import { useSyncExternalStore } from 'react';

export type Weather = 'Sunny' | 'Rain' | 'Windy' | 'Storm' | 'Snow' | 'Blizzard';
export type TimeOfDay = 'Morning' | 'Afternoon' | 'Evening' | 'Night';
export type Theme = 'system' | 'dark' | 'light';

export type GameDate = { y: number; s: number; d: number; w: Weather; t: TimeOfDay };

export type State = {
  date: GameDate;
  rank: string;
  offered: Record<string, true>; // altar bundle item key
  donated: Record<string, true>; // item id
  shipped: Record<string, true>; // item id
  cooked: Record<string, true>; // recipe item id
  crafted: Record<string, true>; // crafting recipe item id
  gifts: Record<string, { wk: string; n: number }>; // weekly gifts per npc
  hearts: Record<string, number>;
  unlocks: Record<string, true>; // island facilities, e.g. underwater farm
  ui: {
    theme: Theme;
    hideDoneAltars: boolean;
    hideDoneItems: boolean;
    quality: number; // 0 base .. 4 osmium
    townSort: 'name' | 'birthday' | 'hearts';
    lang: 'en' | 'id';
    plan: { tiles: number; budget: number; machines: string[] };
  };
};

const KEY = 'coralpal:v1';

export const defaultState: State = {
  date: { y: 1, s: 0, d: 1, w: 'Sunny', t: 'Morning' },
  rank: 'F',
  offered: {},
  donated: {},
  shipped: {},
  cooked: {},
  crafted: {},
  gifts: {},
  hearts: {},
  unlocks: {},
  ui: {
    theme: 'system',
    hideDoneAltars: false,
    hideDoneItems: false,
    quality: 0,
    townSort: 'name',
    plan: { tiles: 30, budget: 0, machines: ['preservejar', 'keg'] },
    lang: typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('id') ? 'id' : 'en',
  },
};

function load(): State {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw) return defaultState;
    return { ...defaultState, ...raw, date: { ...defaultState.date, ...raw.date }, ui: { ...defaultState.ui, ...raw.ui } };
  } catch {
    return defaultState;
  }
}

let state: State = load();
const listeners = new Set<() => void>();

export function getState() {
  return state;
}

export function setState(fn: (s: State) => State) {
  state = fn(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or unavailable */
  }
  listeners.forEach((l) => l());
}

export function replaceState(next: unknown) {
  const raw = next as Partial<State>;
  setState(() => ({ ...defaultState, ...raw, date: { ...defaultState.date, ...raw.date }, ui: { ...defaultState.ui, ...raw.ui } }));
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => sel(state),
  );
}

// ---- helpers ----
type FlagKey = 'offered' | 'donated' | 'shipped' | 'cooked' | 'crafted' | 'unlocks';
export function toggleFlag(kind: FlagKey, id: string, value?: boolean) {
  setState((s) => {
    const m = { ...s[kind] };
    const on = value ?? !m[id];
    if (on) m[id] = true;
    else delete m[id];
    return { ...s, [kind]: m };
  });
}

export function setUi<K extends keyof State['ui']>(k: K, v: State['ui'][K]) {
  setState((s) => ({ ...s, ui: { ...s.ui, [k]: v } }));
}

export function setDate(patch: Partial<GameDate>) {
  setState((s) => ({ ...s, date: { ...s.date, ...patch } }));
}

export function weekKey(d: GameDate) {
  return `${d.y}-${d.s}-${Math.floor((d.d - 1) / 7)}`;
}

export function giftsThisWeek(s: State, npc: string) {
  const g = s.gifts[npc];
  return g && g.wk === weekKey(s.date) ? g.n : 0;
}

export function setGifts(npc: string, n: number) {
  setState((s) => ({ ...s, gifts: { ...s.gifts, [npc]: { wk: weekKey(s.date), n: Math.max(0, Math.min(2, n)) } } }));
}

export function setHearts(npc: string, n: number) {
  setState((s) => ({ ...s, hearts: { ...s.hearts, [npc]: Math.max(0, Math.min(14, n)) } }));
}

export function shiftDay(delta: number) {
  setState((s) => {
    let { y, s: se, d } = s.date;
    d += delta;
    while (d > 28) {
      d -= 28;
      se++;
      if (se > 3) {
        se = 0;
        y++;
      }
    }
    while (d < 1) {
      d += 28;
      se--;
      if (se < 0) {
        se = 3;
        y = Math.max(1, y - 1);
      }
    }
    // keep weather sensible for the season
    let w = s.date.w;
    if (se === 3 && (w === 'Rain' || w === 'Storm')) w = 'Snow';
    if (se !== 3 && (w === 'Snow' || w === 'Blizzard')) w = 'Sunny';
    return { ...s, date: { ...s.date, y, s: se, d, w } };
  });
}

export function applyTheme(theme: Theme) {
  const t = theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = t;
}
