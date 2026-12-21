import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../data';
import { cropProfit, priceAt, daysUntil, eventsOn, fmtG, fmtGpd, isLive, liveRangeLabel, nextFestival, plantSlack, RANK_TITLE, RANKS, TIME_RANGE, TIMES, WEATHERS } from '../game';
import { useT, useVocab } from '../i18n';
import { bestPlan, sellOptions } from '../planner';
import { type Crafting, loadCrafting } from '../data';
import { setDate, shiftDay, toggleFlag, useStore } from '../store';
import { Icon, KIND_ICON, SEASON_ICON, TIME_ICON, WEATHER_ICON } from '../components/Icon';
import { Avatar, Chip, Chips, Empty, ItemIcon, Ring, SectionTitle } from '../components/ui';

type Kind = 'all' | 'fish' | 'insect' | 'critter';

export default function Today() {
  const { core, idx } = useData();
  const t = useT();
  const v = useVocab();
  const date = useStore((s) => s.date);
  const rank = useStore((s) => s.rank);
  const donated = useStore((s) => s.donated);
  const offered = useStore((s) => s.offered);
  const cooked = useStore((s) => s.cooked);
  const shipped = useStore((s) => s.shipped);
  const [kind, setKind] = useState<Kind>('all');
  const [plantSort, setPlantSort] = useState<PlantSort>('profit');
  const nav = useNavigate();

  const live = useMemo(() => core.critters.filter((c) => isLive(c, date)), [core, date]);
  const counts = { all: live.length, fish: 0, insect: 0, critter: 0 } as Record<Kind, number>;
  for (const c of live) counts[c.k]++;
  const shown = live
    .filter((c) => kind === 'all' || c.k === kind)
    .sort((a, b) => Number(!!donated[a.id]) - Number(!!donated[b.id]) || (core.items[b.id]?.p ?? 0) - (core.items[a.id]?.p ?? 0));

  const upcoming = useMemo(() => {
    const out = [];
    for (let d = date.d; d <= 28; d++) out.push(...eventsOn(core, date.s, d));
    return out;
  }, [core, date.s, date.d]);
  const bdays = upcoming.filter((e) => e.kind === 'bday');
  const nf = nextFestival(core, date);
  const nfIn = daysUntil(date, nf.s, nf.d);
  const festToday = upcoming.find((e) => e.kind === 'fest' && e.d === date.d);

  const rankIdx = RANKS.indexOf(rank);
  const underwaterOpen = useStore((s) => !!s.unlocks.underwater);
  const machines = useStore((s) => s.ui.plan.machines);
  const quality = useStore((s) => s.ui.quality);
  const [craft, setCraft] = useState<Crafting | null>(null);
  useEffect(() => {
    loadCrafting().then(setCraft, () => setCraft(null));
  }, []);
  const { plantable, underwater, lockedCount } = useMemo(() => {
    // same maths as the Season Planner: profit on one tile from today to the end of the season,
    // sold the best way the machines you own allow
    const all = core.crops
      .map((c) => {
        const opts = sellOptions(c.id, core, craft, machines, quality);
        return {
          c,
          slack: plantSlack(c, date),
          p: cropProfit(c, core.items[c.id], 0),
          season: bestPlan([c], date.s, date.d, () => opts[0]?.value ?? priceAt(core.items[c.id], quality)).profit,
          sellAs: opts[0]?.path.length ? opts[0].path[opts[0].path.length - 1].out : null,
        };
      })
      .filter((x) => x.slack !== null);
    const ok = all.filter((x) => (x.c.rk ?? 0) <= rankIdx).sort((a, b) => b.p.gpd - a.p.gpd);
    const land = ok.filter((x) => x.c.k !== 'underwater');
    return {
      plantable: land,
      underwater: ok.filter((x) => x.c.k === 'underwater'),
      lockedCount: all.filter((x) => x.c.k !== 'underwater').length - land.length,
    };
  }, [core, date, rankIdx, craft, machines, quality]);

  const altarDone = core.altars.reduce((n, a) => n + a.bundles.filter((b) => b.items.filter((i) => offered[i.k]).length >= b.need).length, 0);
  const museumDone = Object.values(core.museum).flat().filter((id) => donated[id]).length;
  const cookDone = core.recipes.filter((r) => cooked[r.id]).length;
  const shipDone = core.crops.filter((c) => shipped[c.id]).length;

  const winterish = date.s === 3;
  const weathers = WEATHERS.filter((w) => (winterish ? w !== 'Rain' && w !== 'Storm' : w !== 'Snow' && w !== 'Blizzard'));
  const season = v.season(date.s);

  return (
    <div className="page">
      <section className={`hero-today season-${date.s}`}>
        <div className="hero-fx" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} />
          ))}
        </div>
        <div className="hero-top">
          <span className="island-pill">
            <Icon name={SEASON_ICON[date.s]} size={18} /> {t('STARLET ISLAND')}
          </span>
          <div className="hero-top-right">
            <Link to="/settings" className="rank-pill" aria-label={t('Town rank & settings')}>
              {t('RANK')} <b>{rank}</b>
            </Link>
            <Link to="/settings" className="round-btn glass sm-hero" aria-label={t('Settings')}>
              <Icon name="gear" size={20} />
            </Link>
          </div>
        </div>
        <div className="hero-date">
          <div>
            <h1 key={`${date.s}-${date.d}`} className="date-flip">{t('{season} · Day {d}', { season, d: date.d })}</h1>
            <p>
              {t('Year {y}', { y: date.y })} · {v.weekday(date.d)} · {v.word(date.w)} · {v.word(date.t)} ({TIME_RANGE[date.t]})
            </p>
          </div>
        </div>
        <div className="picker">
          <div className="picker-row four tall">
            {[0, 1, 2, 3].map((i) => (
              <button key={i} className={date.s === i ? 'sel-white' : ''} onClick={() => setDate({ s: i })}>
                <Icon name={SEASON_ICON[i]} size={20} />
                <span>{v.seasonShort(i)}</span>
              </button>
            ))}
          </div>
          <div className="picker-row four tall">
            {weathers.map((w) => (
              <button key={w} className={date.w === w ? 'sel-mint' : ''} onClick={() => setDate({ w })}>
                <Icon name={WEATHER_ICON[w]} size={20} />
                <span>{v.word(w)}</span>
              </button>
            ))}
          </div>
          <div className="picker-row four tall">
            {TIMES.map((tm) => (
              <button key={tm} className={date.t === tm ? 'sel-sand' : ''} onClick={() => setDate({ t: tm })}>
                <Icon name={TIME_ICON[tm]} size={20} />
                <span>{v.word(tm)}</span>
              </button>
            ))}
          </div>
          <div className="day-slider">
            <span>1</span>
            <input type="range" min={1} max={28} value={date.d} onChange={(e) => setDate({ d: Number(e.target.value) })} aria-label={t('Day of season')} />
            <span>28</span>
          </div>
          <div className="day-nav">
            <button className="prev-day" onClick={() => shiftDay(-1)} aria-label={t('Previous day')}>
              <Icon name="back" size={20} /> {t('Prev Day')}
            </button>
            <button className="next-day" onClick={() => shiftDay(1)}>
              {t('Next Day')} <Icon name="chevron" size={20} />
            </button>
          </div>
        </div>
      </section>

      <SectionTitle title={t('Birthdays & Festivals')} sub={t('Upcoming in {season}', { season })} badge={t('{n} left', { n: upcoming.length })} />
      {bdays.length ? (
        <div className="h-scroll stagger">
          {bdays.map((e) =>
            e.kind === 'bday' ? (
              <Link key={e.npc.key} to={`/townies/${e.npc.key}`} className="bday-card tap">
                <div className="bday-avatar">
                  <Avatar npc={e.npc} size={88} ring="var(--orange)" />
                  <span className={`bday-badge s${e.s} ${e.d === date.d ? 'today' : ''}`}>{e.d === date.d ? t('Today!') : `${v.seasonShort(e.s)} ${e.d}`}</span>
                </div>
                <b>{e.npc.name}</b>
                <LovedChip npcKey={e.npc.key} />
              </Link>
            ) : null,
          )}
        </div>
      ) : (
        <Empty>{t('No more birthdays this season.')}</Empty>
      )}
      <Link to="/almanac?tab=calendar" className={`banner ${festToday ? 'hot' : ''}`}>
        <Icon name="sparkle" size={22} />
        <span>
          {festToday && festToday.kind === 'fest' ? (
            <>
              {t('Today:')} <b>{v.word(festToday.f.n)}</b> · {festToday.f.time} {t('at {loc}', { loc: v.word(festToday.f.loc) })}
            </>
          ) : (
            <>
              {t('Next festival:')} <b>{v.word(nf.n)}</b> {t('on {date}', { date: `${v.season(nf.s)} ${nf.d}` })}
              {nfIn > 0 && <em> · {t('in {n}d', { n: nfIn })}</em>}
            </>
          )}
        </span>
        <Icon name="chevron" size={18} />
      </Link>

      <SectionTitle
        title={t('Catchable Right Now')}
        sub={t('Out in the {weather} this {time}', { weather: v.word(date.w).toLowerCase(), time: v.word(date.t).toLowerCase() })}
        badge={t('{n} out now', { n: live.length })}
      />
      <Chips>
        <Chip active={kind === 'all'} onClick={() => setKind('all')} color="mint">
          {t('All')} ({counts.all})
        </Chip>
        <Chip active={kind === 'fish'} onClick={() => setKind('fish')} color="mint">
          {t('Fish')} ({counts.fish})
        </Chip>
        <Chip active={kind === 'insect'} onClick={() => setKind('insect')} color="mint">
          {t('Insects')} ({counts.insect})
        </Chip>
        <Chip active={kind === 'critter'} onClick={() => setKind('critter')} color="mint">
          {t('Ocean Critters')} ({counts.critter})
        </Chip>
      </Chips>
      <div className="grid-2 stagger" key={`${kind}-${date.s}-${date.d}-${date.w}-${date.t}`}>
        {shown.slice(0, 6).map((c) => {
          const it = core.items[c.id];
          const range = liveRangeLabel(c, date, v.seasonShort);
          const rare = c.r !== 'Common' && c.r !== 'Uncommon';
          const loc = c.sp.find((sp) => sp.s.includes(date.s))?.l[0] || c.sp[0]?.l[0];
          return (
            <Link key={c.id} to={`/item/${c.id}`} className={`catch-card tap ${donated[c.id] ? 'done' : ''}`}>
              <div className="catch-top">
                {range ? <span className="tag hot">{range}</span> : rare ? <span className={`tag r-${c.r.toLowerCase()}`}>{v.word(c.r)}</span> : null}
                <button
                  className={`plus ${donated[c.id] ? 'on' : ''}`}
                  aria-label={t('Mark donated')}
                  onClick={(e) => {
                    e.preventDefault();
                    toggleFlag('donated', c.id);
                  }}
                >
                  <Icon name={donated[c.id] ? 'check' : 'plus'} size={20} />
                </button>
                <ItemIcon id={c.id} size={92} />
              </div>
              <div className="catch-body">
                <b className="ellipsis">{it?.n}</b>
                <span className="muted ellipsis">{loc}</span>
                <div className="catch-foot">
                  <span className="gold">{fmtG(it?.p ?? 0)}</span>
                  <Icon name={KIND_ICON[c.k]} size={22} className={`k-${c.k}`} />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
      {!shown.length && <Empty>{t('Nothing out right now. Try another time or weather.')}</Empty>}
      {shown.length > 6 && (
        <button className="see-all" onClick={() => nav(`/museum?tab=${kind === 'insect' ? 'insects' : kind === 'critter' ? 'critters' : 'fish'}&f=now`)}>
          <Icon name="museum" size={24} />
          <span>{t('See all {n} critters out right now', { n: live.length })}</span>
          <Icon name="chevron" size={20} />
        </button>
      )}

      <SectionTitle
        title={t('Still Plantable Today')}
        sub={
          <>
            {t('Profit per tile if planted today, same as the Season Planner')}
            {lockedCount > 0 && (
              <>
                <br />
                <Link to="/settings" className="lock-note">
                  <Icon name="lock" size={13} /> {t('{n} more at higher rank', { n: lockedCount })}
                </Link>
              </>
            )}
          </>
        }
        badge={t('{n} crops', { n: plantable.length })}
      />
      <div className="sub-head">
        <Icon name="leaf" size={18} /> {t('Land farm')}
      </div>
      <Chips>
        <Chip active={plantSort === 'profit'} onClick={() => setPlantSort('profit')} color="mint" icon="coin">
          {t('Most profit this season')}
        </Chip>
        <Chip active={plantSort === 'urgent'} onClick={() => setPlantSort('urgent')} color="mint" icon="clock">
          {t('Plant soonest')}
        </Chip>
        <Chip active={plantSort === 'fast'} onClick={() => setPlantSort('fast')} color="mint" icon="leaf">
          {t('Fastest grow')}
        </Chip>
      </Chips>
      <PlantRow list={sortPlants(plantable, plantSort)} />
      <div className="sub-head">
        <Icon name="waves" size={18} /> {t('Underwater farm')}
        {underwaterOpen && <span className="muted small">· {t('{n} crops', { n: underwater.length })}</span>}
      </div>
      {underwaterOpen ? (
        <PlantRow list={sortPlants(underwater, plantSort)} />
      ) : (
        <button className="locked-card tap" onClick={() => toggleFlag('unlocks', 'underwater', true)}>
          <Icon name="lock" size={22} />
          <span className="row-text">
            <b>{t('Underwater farm not unlocked yet')}</b>
            <small>{t('Unlocked it in your game? Tap to show underwater crops.')}</small>
          </span>
        </button>
      )}

      <Link to="/planner" className="planner-cta tap">
        <span className="app-tile sm bg-green">
          <Icon name="calendar" size={24} />
        </span>
        <span className="row-text">
          <b>{date.d > 21 ? t('Plan next season') : t('Season Planner')}</b>
          <small>{t('Which seeds to buy & how to sell them for max profit')}</small>
        </span>
        <Icon name="chevron" size={20} />
      </Link>

      <section className="progress-card">
        <div className="progress-head">
          <div>
            <span className="eyebrow pink">{t('STARLET TOWN RANK {r}', { r: rank })}</span>
            <h2>{v.word(RANK_TITLE[rank])}</h2>
          </div>
          <span className="pill">{t('{p} done', { p: pct(altarDone + museumDone + cookDone, idx.totals.bundles + idx.totals.museum + idx.totals.recipes) })}</span>
        </div>
        <div className="rings">
          <Link to="/altars">
            <Ring value={altarDone} max={idx.totals.bundles} color="var(--orange)">
              {pct(altarDone, idx.totals.bundles)}
            </Ring>
            <b>{t('Altars')}</b>
            <span>
              {altarDone}/{idx.totals.bundles}
            </span>
          </Link>
          <Link to="/museum">
            <Ring value={museumDone} max={idx.totals.museum} color="var(--teal)">
              {pct(museumDone, idx.totals.museum)}
            </Ring>
            <b>{t('Museum')}</b>
            <span>
              {museumDone}/{idx.totals.museum}
            </span>
          </Link>
          <Link to="/almanac?tab=cooking">
            <Ring value={cookDone} max={idx.totals.recipes} color="var(--yellow)">
              {pct(cookDone, idx.totals.recipes)}
            </Ring>
            <b>{t('Cooking')}</b>
            <span>
              {cookDone}/{idx.totals.recipes}
            </span>
          </Link>
        </div>
        <Link to="/almanac?tab=crops" className="ship-line">
          <Icon name="box" size={20} /> {t('Crops shipped:')} <b>{shipDone}</b> / {core.crops.length}
          <Icon name="chevron" size={18} />
        </Link>
      </section>
    </div>
  );
}

const pct = (a: number, b: number) => `${b ? Math.round((a / b) * 100) : 0}%`;

function LovedChip({ npcKey }: { npcKey: string }) {
  const { core, idx } = useData();
  const n = idx.npcByKey.get(npcKey)!;
  const first = n.g.love[0];
  if (!first) return null;
  if (typeof first === 'string')
    return (
      <span className="loved-chip">
        <ItemIcon id={first} size={28} />
        <span className="ellipsis">{core.items[first]?.n}</span>
      </span>
    );
  return (
    <span className="loved-chip">
      <Icon name="gift" size={20} className="pink" />
      <span className="ellipsis">{first.n}</span>
    </span>
  );
}

type PlantItem = { c: import('../data').Crop; slack: number | null; p: { gpd: number }; season: number; sellAs: string | null };
type PlantSort = 'profit' | 'urgent' | 'fast';
function sortPlants(list: PlantItem[], by: PlantSort) {
  const out = [...list];
  if (by === 'profit') out.sort((a, b) => b.season - a.season);
  else if (by === 'urgent') out.sort((a, b) => (a.slack ?? 0) - (b.slack ?? 0) || b.season - a.season);
  else out.sort((a, b) => (a.c.fy ?? a.c.g) - (b.c.fy ?? b.c.g) || b.season - a.season);
  return out;
}
function PlantRow({ list }: { list: PlantItem[] }) {
  const { core } = useData();
  const t = useT();
  if (!list.length) return <Empty>{t('Nothing can still grow before the season ends.')}</Empty>;
  return (
    <div className="h-scroll stagger">
      {list.map(({ c, slack, season, sellAs }) => {
        const it = core.items[c.id];
        const urgent = slack !== null && slack !== Infinity && slack <= 3;
        return (
          <Link key={c.id} to={`/item/${c.id}`} className={`plant-card tap ${urgent ? 'urgent' : ''}`}>
            <div className="plant-head">
              <span className="icon-box">
                <ItemIcon id={c.id} size={50} />
              </span>
              <div>
                <b className="ellipsis">{it?.n}</b>
                <span className="muted">
                  {t('{n}d grow', { n: c.fy ?? c.g })}
                  {c.rg ? ` · +${c.rg}` : ''}
                </span>
              </div>
            </div>
            {sellAs && (
              <span className="sell-as small ellipsis">
                → {t('Sell as')} {core.items[sellAs]?.n}
              </span>
            )}
            <div className="plant-foot">
              <span className={`gold ${season < 0 ? 'neg' : ''}`}>
                {season >= 0 ? '+' : ''}
                {fmtG(season)}
                <small> /{t('tile')}</small>
              </span>
              <span className="left-pill">{slack === Infinity ? t('Year-round') : t('{n}d left', { n: slack ?? 0 })}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
