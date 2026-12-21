import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { type Crafting, type Crop, loadCrafting, useData } from '../data';
import { fmt, fmtG, RANKS } from '../game';
import { useLang, useT, useVocab } from '../i18n';
import { bestPlan, PLAN_MACHINES, plannable, processingHours, type SellOption, sellOptions } from '../planner';
import { getState, setState, setUi, toggleFlag, useStore } from '../store';
import { Icon, SEASON_ICON } from '../components/Icon';
import { Chip, Chips, Empty, ItemIcon, PageHeader, SkeletonList } from '../components/ui';
import { fmtDuration } from './Crafting';

const MACHINE_FALLBACK: Record<string, string> = { preservejar: 'Preserve Jar', keg: 'Keg', barrel: 'Aging Barrel', mill: 'Mill', oilpress: 'Oil Press', dehydrator: 'Dehydrator', dyemakermachine: 'Dye Maker' };

function setPlan(patch: Partial<ReturnType<typeof getState>['ui']['plan']>) {
  setState((s) => ({ ...s, ui: { ...s.ui, plan: { ...s.ui.plan, ...patch } } }));
}

export default function Planner() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const lang = useLang();
  const date = useStore((s) => s.date);
  const rank = useStore((s) => s.rank);
  const quality = useStore((s) => s.ui.quality);
  const plan = useStore((s) => s.ui.plan);
  const rankIdx = RANKS.indexOf(rank);
  const [craft, setCraft] = useState<Crafting | null>(null);
  useEffect(() => {
    loadCrafting().then(setCraft, () => setCraft(null));
  }, []);

  // late in the season you are most likely planning the next one
  const planNext = date.d > 21;
  const [season, setSeason] = useState(planNext ? (date.s + 1) % 4 : date.s);
  const [day, setDay] = useState(planNext ? 1 : date.d);
  const [open, setOpen] = useState<string | null>(null);
  const [farm, setFarm] = useState<'land' | 'underwater'>('land');
  const underwaterOpen = useStore((s) => !!s.unlocks.underwater);

  const machineName = (key: string) => {
    const m = craft?.machines.find((x) => x.key === key);
    return (m?.id && core.items[m.id]?.n) || (lang === 'id' && key === 'barrel' ? 'Tong Penuaan' : MACHINE_FALLBACK[key] || key);
  };

  const options = useMemo(() => {
    const m = new Map<string, SellOption[]>();
    for (const c of core.crops) m.set(c.id, sellOptions(c.id, core, craft, plan.machines, quality));
    return m;
  }, [core, craft, plan.machines, quality]);
  const bestValue = (c: Crop) => options.get(c.id)?.[0]?.value ?? 0;

  const onFarm = (c: Crop) => (farm === 'land' ? c.k === 'crop' : c.k === 'underwater');
  const candidates = useMemo(() => core.crops.filter((c) => onFarm(c) && plannable(c, season, rankIdx)), [core, season, rankIdx, farm]);
  const locked = useMemo(() => core.crops.filter((c) => onFarm(c) && plannable(c, season, 6) && !plannable(c, season, rankIdx)), [core, season, rankIdx, farm]);
  const best = useMemo(() => bestPlan(candidates, season, day, bestValue), [candidates, season, day, options]);
  const ranking = useMemo(
    () =>
      candidates
        .map((c) => ({ c, p: bestPlan([c], season, day, bestValue) }))
        .filter((x) => x.p.steps.length)
        .sort((a, b) => b.p.profit - a.p.profit),
    [candidates, season, day, options],
  );
  const lockedBest = useMemo(
    () =>
      locked
        .map((c) => ({ c, p: bestPlan([c], season, day, bestValue) }))
        .filter((x) => x.p.profit > (ranking[0]?.p.profit ?? 0))
        .sort((a, b) => b.p.profit - a.p.profit)
        .slice(0, 4),
    [locked, ranking, season, day, options],
  );

  const tiles = Math.max(1, plan.tiles || 1);
  const firstCost = best.steps[0]?.crop.cost ?? 0;
  const affordable = plan.budget > 0 && firstCost > 0 ? Math.min(tiles, Math.floor(plan.budget / firstCost)) : tiles;
  const seedTotal = best.steps.reduce((a, s) => a + s.crop.cost * affordable, 0);
  const seasonName = v.season(season);

  return (
    <div className="page">
      <PageHeader icon="calendar" color="green" title={t('Season Planner')} sub={t('What to plant & how to sell it')} />

      <section className="card plan-controls">
        <div className="tabbar no-bleed">
          <button className={`tap ${farm === 'land' ? 'active' : ''}`} onClick={() => setFarm('land')}>
            <Icon name="leaf" size={18} /> {t('Land farm')}
          </button>
          <button className={`tap ${farm === 'underwater' ? 'active' : ''}`} onClick={() => setFarm('underwater')}>
            <Icon name="waves" size={18} /> {t('Underwater farm')}
          </button>
        </div>
        <span className="field-label">{t('Season')}</span>
        <Chips>
          {[0, 1, 2, 3].map((i) => (
            <Chip key={i} active={season === i} onClick={() => setSeason(i)} color={`season${i}`} icon={SEASON_ICON[i]}>
              {v.season(i)}
            </Chip>
          ))}
        </Chips>
        <div className="row between">
          <span className="field-label">{t('Plant from day')}</span>
          <b className="plan-day">
            {v.seasonShort(season)} {day}
          </b>
        </div>
        <input type="range" min={1} max={28} value={day} onChange={(e) => setDay(Number(e.target.value))} className="range" aria-label={t('Plant from day')} />
        <div className="plan-grid">
          <label>
            <span className="field-label">{t('Tiles to plant')}</span>
            <input type="number" inputMode="numeric" min={1} value={plan.tiles || ''} onChange={(e) => setPlan({ tiles: Number(e.target.value) })} />
          </label>
          <label>
            <span className="field-label">{t('Seed budget (g)')}</span>
            <input type="number" inputMode="numeric" min={0} placeholder={t('No limit')} value={plan.budget || ''} onChange={(e) => setPlan({ budget: Number(e.target.value) })} />
          </label>
        </div>
        <span className="field-label">
          {t('Town rank')} · <span className="muted">{t('only seeds you can buy')}</span>
        </span>
        <div className="rank-picker">
          {RANKS.map((r) => (
            <button key={r} className={r === rank ? 'active' : ''} onClick={() => setState((s) => ({ ...s, rank: r }))}>
              {r}
            </button>
          ))}
        </div>
        <span className="field-label">{t('Crop quality')}</span>
        <Chips>
          {[0, 1, 2, 3, 4].map((i) => (
            <Chip key={i} active={quality === i} onClick={() => setUi('quality', i)} color={`q${i}`}>
              {i > 0 && '★ '}
              {v.quality(i)}
            </Chip>
          ))}
        </Chips>
        <span className="field-label">{t('Machines I own')}</span>
        <Chips>
          {PLAN_MACHINES.map((m) => {
            const on = plan.machines.includes(m);
            return (
              <Chip key={m} active={on} color="orange" icon={on ? 'check' : 'plus'} onClick={() => setPlan({ machines: on ? plan.machines.filter((x) => x !== m) : [...plan.machines, m] })}>
                {machineName(m)}
              </Chip>
            );
          })}
        </Chips>
      </section>

      {farm === 'underwater' && !underwaterOpen && (
        <button className="locked-card tap" onClick={() => toggleFlag('unlocks', 'underwater', true)}>
          <Icon name="lock" size={22} />
          <span className="row-text">
            <b>{t('Underwater farm not unlocked yet')}</b>
            <small>{t('Unlocked it in your game? Tap to show underwater crops.')}</small>
          </span>
        </button>
      )}
      {!craft && <SkeletonList rows={3} />}

      {craft && (farm === 'land' || underwaterOpen) && (
        <>
          <section className="plan-hero">
            <span className="eyebrow">{t('BEST PLAN · {season} {d}–28', { season: seasonName.toUpperCase(), d: day })}</span>
            {best.steps.length > 0 && (
              <div className="plan-total">
                <b>{fmtG(best.profit * affordable)}</b>
                <span>
                  {t('profit on {n} tiles', { n: affordable })} · {fmtG(best.profit)} / {t('tile')}
                </span>
              </div>
            )}
            {affordable < tiles && <p className="plan-warn">{t('Budget only covers {a} of {b} tiles.', { a: affordable, b: tiles })}</p>}
            {!best.steps.length && <p className="plan-empty">{t('Nothing you can buy at rank {r} grows in {season}. Try another season or a higher rank.', { r: rank, season: seasonName })}</p>}
            <ol className="timeline">
              {best.steps.map((s, i) => {
                const opt = options.get(s.crop.id)?.[0];
                const last = opt?.path[opt.path.length - 1];
                return (
                  <li key={i} className="stagger-item">
                    <span className="tl-day">
                      {t('Day')} {s.day}
                    </span>
                    <Link to={`/item/${s.crop.id}`} className="tl-card tap">
                      <span className="icon-box sm">
                        <ItemIcon id={s.crop.seed ?? s.crop.id} size={34} />
                      </span>
                      <span className="row-text">
                        <b>
                          {t('Buy {n}× {seed}', { n: affordable, seed: s.crop.seed ? core.items[s.crop.seed]?.n : core.items[s.crop.id]?.n })}
                        </b>
                        <small>
                          {fmtG(s.crop.cost * affordable)} · {t('harvest day {d}', { d: s.harvests.map((h) => (h > 28 ? `${v.seasonShort((season + Math.floor((h - 1) / 28)) % 4)} ${((h - 1) % 28) + 1}` : h)).join(', ') })}
                        </small>
                        {last && (
                          <small className="sell-as">
                            → {t('Sell as')} <b>{core.items[last.out]?.n}</b> ({opt!.path.map((p) => machineName(p.machine)).join(' → ')})
                          </small>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            {best.steps.length > 0 && (
              <div className="plan-summary">
                <span>
                  <Icon name="coin" size={18} /> {t('Seeds to buy')}: <b>{fmtG(seedTotal)}</b>
                </span>
                <span>
                  <Icon name="box" size={18} /> {t('Crops harvested')}: <b>{fmt(best.steps.reduce((a, s) => a + s.harvests.length * s.crop.y, 0) * affordable)}</b>
                </span>
              </div>
            )}
          </section>

          {lockedBest.length > 0 && (
            <section className="card top-coral">
              <h3>
                <Icon name="lock" size={20} /> {t('Worth unlocking')}
              </h3>
              <div className="rows">
                {lockedBest.map(({ c, p }) => (
                  <Link key={c.id} to={`/item/${c.id}`} className="row-link">
                    <span className="icon-box sm">
                      <ItemIcon id={c.id} size={32} />
                    </span>
                    <span className="row-text">
                      <b>{core.items[c.id]?.n}</b>
                      <small>{t('Town rank {r}', { r: RANKS[c.rk ?? 0] })}</small>
                    </span>
                    <span className="gold">
                      {fmtG(p.profit)}/{t('tile')}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="section-title">
            <div>
              <h3>{t('Best crops for {season}', { season: seasonName })}</h3>
              <p>{t('Replanting one crop on 1 tile · tap for selling options')}</p>
            </div>
          </div>
          <div className="list stagger">
            {ranking.map(({ c, p }, i) => {
              const opts = options.get(c.id) || [];
              const top = opts[0];
              const raw = opts.find((o) => !o.path.length);
              const harvested = p.steps.reduce((a, s) => a + s.harvests.length * c.y, 0);
              const isOpen = open === c.id;
              return (
                <div key={c.id} className={`plan-row ${isOpen ? 'open' : ''}`}>
                  <button className="plan-row-head tap" onClick={() => setOpen(isOpen ? null : c.id)}>
                    <span className={`rank-num ${i < 3 ? 'r' + (i + 1) : ''}`}>{i + 1}</span>
                    <span className="icon-box sm">
                      <ItemIcon id={c.id} size={34} />
                    </span>
                    <span className="row-text">
                      <b>{core.items[c.id]?.n}</b>
                      <small>
                        {fmtG(c.cost)} · {c.g}d{c.rg ? ` +${c.rg}d` : ''} · {t('{n} harvests', { n: harvested })}
                      </small>
                      {top?.path.length ? (
                        <small className="sell-as">
                          → {core.items[top.path[top.path.length - 1].out]?.n}
                          {raw && raw.value > 0 && <em> +{Math.round((top.value / raw.value - 1) * 100)}%</em>}
                        </small>
                      ) : null}
                    </span>
                    <span className="gold">{fmtG(p.profit)}</span>
                  </button>
                  {isOpen && <SellDetail cropId={c.id} opts={opts} machineName={machineName} crops={harvested * tiles} />}
                </div>
              );
            })}
          </div>
          {!ranking.length && <Empty>{t('Nothing you can buy at rank {r} grows in {season}. Try another season or a higher rank.', { r: rank, season: seasonName })}</Empty>}
          <p className="muted small footnote">
            {t('Profit = selling value − seed cost, using the best way to sell with the machines you picked. Machine capacity and fertilizer are not counted. Fruit trees are left out because they take years to pay off.')}
          </p>
        </>
      )}
    </div>
  );
}

function SellDetail({ cropId, opts, machineName, crops }: { cropId: string; opts: SellOption[]; machineName: (k: string) => string; crops: number }) {
  const { core } = useData();
  const t = useT();
  const lang = useLang();
  const [machines, setMachines] = useState(5);
  const best = opts[0];
  const first = best?.path[0];
  return (
    <div className="sell-detail">
      {opts.slice(0, 6).map((o, i) => {
        const last = o.path[o.path.length - 1];
        return (
          <div key={i} className={`sell-opt ${i === 0 ? 'best' : ''}`}>
            <span className="icon-box xs">
              <ItemIcon id={last ? last.out : cropId} size={22} />
            </span>
            <span className="row-text">
              <b>{last ? core.items[last.out]?.n : t('Sell raw')}</b>
              <small>{o.path.length ? `${o.path.map((p) => machineName(p.machine)).join(' → ')} · ${fmtDuration(o.time, lang)}` : t('No processing')}</small>
            </span>
            <span className="gold">{fmtG(o.value)}</span>
          </div>
        );
      })}
      {first && (
        <div className="calc">
          <span>
            {t('{n} crops in', { n: crops })}{' '}
            <input type="number" min={1} value={machines} onChange={(e) => setMachines(Math.max(1, Number(e.target.value)))} /> × {machineName(first.machine)}
          </span>
          <b>≈ {fmtDuration(Math.round(processingHours(crops, machines, first.tm) * 60), lang)}</b>
        </div>
      )}
    </div>
  );
}
