import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../data';
import {
  cropProfit,
  daysUntil,
  eventsOn,
  fmtG,
  fmtGpd,
  isLive,
  liveRangeLabel,
  nextFestival,
  plantSlack,
  RANK_TITLE,
  SEASON_SHORT,
  SEASONS,
  TIME_RANGE,
  TIMES,
  weekday,
  WEATHERS,
} from '../game';
import { setDate, shiftDay, toggleFlag, useStore } from '../store';
import { Icon, KIND_ICON, SEASON_ICON, TIME_ICON, WEATHER_ICON } from '../components/Icon';
import { Avatar, Chip, Chips, Empty, ItemIcon, Ring, SectionTitle } from '../components/ui';

type Kind = 'all' | 'fish' | 'insect' | 'critter';

export default function Today() {
  const { core, idx } = useData();
  const date = useStore((s) => s.date);
  const rank = useStore((s) => s.rank);
  const donated = useStore((s) => s.donated);
  const offered = useStore((s) => s.offered);
  const cooked = useStore((s) => s.cooked);
  const shipped = useStore((s) => s.shipped);
  const [kind, setKind] = useState<Kind>('all');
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

  const plantable = useMemo(
    () =>
      core.crops
        .map((c) => ({ c, slack: plantSlack(c, date), p: cropProfit(c, core.items[c.id], 0) }))
        .filter((x) => x.slack !== null)
        .sort((a, b) => b.p.gpd - a.p.gpd),
    [core, date],
  );

  // progress
  const altarDone = core.altars.reduce(
    (n, a) => n + a.bundles.filter((b) => b.items.filter((i) => offered[i.k]).length >= b.need).length,
    0,
  );
  const museumDone = Object.values(core.museum).flat().filter((id) => donated[id]).length;
  const cookDone = core.recipes.filter((r) => cooked[r.id]).length;
  const shipDone = core.crops.filter((c) => shipped[c.id]).length;

  const winterish = date.s === 3;
  const weathers = WEATHERS.filter((w) => (winterish ? w !== 'Rain' && w !== 'Storm' : w !== 'Snow' && w !== 'Blizzard'));

  return (
    <div className="page">
      <section className={`hero-today season-${date.s}`}>
        <div className="hero-top">
          <span className="island-pill">
            <Icon name={SEASON_ICON[date.s]} size={18} /> STARLET ISLAND
          </span>
          <div className="hero-top-right">
            <Link to="/settings" className="rank-pill" aria-label="Town rank & settings">
              RANK <b>{rank}</b>
            </Link>
            <Link to="/settings" className="round-btn glass" aria-label="Settings">
              <Icon name="gear" size={22} />
            </Link>
          </div>
        </div>
        <div className="hero-date">
          <div>
            <h1>
              {SEASONS[date.s]} · Day {date.d}
            </h1>
            <p>
              Year {date.y} · {weekday(date.d)} · {date.w} · {date.t} ({TIME_RANGE[date.t]})
            </p>
          </div>
          <div className="day-nav">
            <button className="round-btn glass" onClick={() => shiftDay(-1)} aria-label="Previous day">
              <Icon name="back" size={22} />
            </button>
            <button className="next-day" onClick={() => shiftDay(1)}>
              Next Day <Icon name="chevron" size={20} />
            </button>
          </div>
        </div>
        <div className="picker">
          <div className="picker-row four">
            {SEASON_SHORT.map((s, i) => (
              <button key={s} className={date.s === i ? 'sel-white' : ''} onClick={() => setDate({ s: i })}>
                <Icon name={SEASON_ICON[i]} size={18} /> {s}
              </button>
            ))}
          </div>
          <div className="picker-row four scroll">
            {weathers.map((w) => (
              <button key={w} className={date.w === w ? 'sel-mint' : ''} onClick={() => setDate({ w })}>
                <Icon name={WEATHER_ICON[w]} size={18} /> {w}
              </button>
            ))}
          </div>
          <div className="picker-row four tall">
            {TIMES.map((t) => (
              <button key={t} className={date.t === t ? 'sel-sand' : ''} onClick={() => setDate({ t })}>
                <Icon name={TIME_ICON[t]} size={20} />
                <span>{t}</span>
              </button>
            ))}
          </div>
          <div className="day-slider">
            <input type="range" min={1} max={28} value={date.d} onChange={(e) => setDate({ d: Number(e.target.value) })} aria-label="Day of season" />
          </div>
        </div>
      </section>

      <SectionTitle title="Birthdays & Festivals" sub={`Upcoming in ${SEASONS[date.s]}`} badge={`${upcoming.length} left`} />
      {bdays.length ? (
        <div className="h-scroll">
          {bdays.map((e) =>
            e.kind === 'bday' ? (
              <Link key={e.npc.key} to={`/townies/${e.npc.key}`} className="bday-card">
                <div className="bday-avatar">
                  <Avatar npc={e.npc} size={88} ring="var(--orange)" />
                  <span className={`bday-badge ${e.d === date.d ? 'today' : ''}`}>{e.d === date.d ? 'Today!' : `${SEASON_SHORT[e.s]} ${e.d}`}</span>
                </div>
                <b>{e.npc.name}</b>
                <LovedChip npcKey={e.npc.key} />
              </Link>
            ) : null,
          )}
        </div>
      ) : (
        <Empty>No more birthdays this season.</Empty>
      )}
      <Link to="/almanac?tab=calendar" className={`banner ${festToday ? 'hot' : ''}`}>
        <Icon name="sparkle" size={22} />
        <span>
          {festToday && festToday.kind === 'fest' ? (
            <>
              Today: <b>{festToday.f.n}</b> · {festToday.f.time} at {festToday.f.loc}
            </>
          ) : (
            <>
              Next festival: <b>{nf.n}</b> on {SEASONS[nf.s]} {nf.d}
              {nfIn > 0 && <em> · in {nfIn}d</em>}
            </>
          )}
        </span>
        <Icon name="chevron" size={18} />
      </Link>

      <SectionTitle
        title="Catchable Right Now"
        sub={`Out in the ${date.w.toLowerCase()} this ${date.t.toLowerCase()}`}
        badge={`${live.length} out now`}
      />
      <Chips>
        <Chip active={kind === 'all'} onClick={() => setKind('all')} color="mint">
          All ({counts.all})
        </Chip>
        <Chip active={kind === 'fish'} onClick={() => setKind('fish')} color="mint">
          Fish ({counts.fish})
        </Chip>
        <Chip active={kind === 'insect'} onClick={() => setKind('insect')} color="mint">
          Insects ({counts.insect})
        </Chip>
        <Chip active={kind === 'critter'} onClick={() => setKind('critter')} color="mint">
          Ocean Critters ({counts.critter})
        </Chip>
      </Chips>
      <div className="grid-2">
        {shown.slice(0, 6).map((c) => {
          const it = core.items[c.id];
          const range = liveRangeLabel(c, date);
          const rare = c.r !== 'Common' && c.r !== 'Uncommon';
          const loc = c.sp.find((sp) => sp.s.includes(date.s))?.l[0] || c.sp[0]?.l[0];
          return (
            <Link key={c.id} to={`/item/${c.id}`} className={`catch-card ${donated[c.id] ? 'done' : ''}`}>
              <div className="catch-top">
                {range ? <span className="tag hot">{range}</span> : rare ? <span className={`tag r-${c.r.toLowerCase()}`}>{c.r}</span> : null}
                <button
                  className={`plus ${donated[c.id] ? 'on' : ''}`}
                  aria-label="Mark donated"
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
      {!shown.length && <Empty>Nothing out right now. Try another time or weather.</Empty>}
      {shown.length > 6 && (
        <button className="see-all" onClick={() => nav(`/museum?tab=${kind === 'insect' ? 'insects' : kind === 'critter' ? 'critters' : 'fish'}&f=now`)}>
          <Icon name="museum" size={24} />
          <span>See all {live.length} critters out right now</span>
          <Icon name="chevron" size={20} />
        </button>
      )}

      <SectionTitle
        title="Still Plantable Today"
        sub={`Finish before ${SEASONS[date.s]} Day 28`}
        badge={`${plantable.length} crops`}
      />
      <div className="h-scroll">
        {plantable.map(({ c, slack, p }) => {
          const it = core.items[c.id];
          const urgent = slack !== null && slack !== Infinity && slack <= 3;
          return (
            <Link key={c.id} to={`/item/${c.id}`} className={`plant-card ${urgent ? 'urgent' : ''}`}>
              <div className="plant-head">
                <span className="icon-box">
                  <ItemIcon id={c.id} size={50} />
                </span>
                <div>
                  <b className="ellipsis">{it?.n}</b>
                  <span className="muted">
                    {c.fy ?? c.g}d grow{c.rg ? ` · +${c.rg}d` : ''}
                  </span>
                </div>
              </div>
              <div className="plant-foot">
                <span className="gold">{fmtGpd(p.gpd)}</span>
                <span className="left-pill">{slack === Infinity ? 'Year-round' : `${slack}d left`}</span>
              </div>
            </Link>
          );
        })}
      </div>

      <section className="progress-card">
        <div className="progress-head">
          <div>
            <span className="eyebrow pink">STARLET TOWN RANK {rank}</span>
            <h2>{RANK_TITLE[rank]}</h2>
          </div>
          <span className="pill">FREE</span>
        </div>
        <div className="rings">
          <Link to="/altars">
            <Ring value={altarDone} max={idx.totals.bundles} color="var(--orange)">
              {pct(altarDone, idx.totals.bundles)}
            </Ring>
            <b>Altars</b>
            <span>
              {altarDone}/{idx.totals.bundles}
            </span>
          </Link>
          <Link to="/museum">
            <Ring value={museumDone} max={idx.totals.museum} color="var(--teal)">
              {pct(museumDone, idx.totals.museum)}
            </Ring>
            <b>Museum</b>
            <span>
              {museumDone}/{idx.totals.museum}
            </span>
          </Link>
          <Link to="/almanac?tab=cooking">
            <Ring value={cookDone} max={idx.totals.recipes} color="var(--yellow)">
              {pct(cookDone, idx.totals.recipes)}
            </Ring>
            <b>Cooking</b>
            <span>
              {cookDone}/{idx.totals.recipes}
            </span>
          </Link>
        </div>
        <Link to="/almanac?tab=crops" className="ship-line">
          <Icon name="box" size={20} /> Crops shipped: <b>{shipDone}</b> / {core.crops.length}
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
