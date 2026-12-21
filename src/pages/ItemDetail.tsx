import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type Detail, loadDetail, useData } from '../data';
import {
  ALL_TIMES,
  ALL_WEATHER,
  cropProfit,
  fmt,
  fmtG,
  fmtGpd,
  isLive,
  isPerennial,
  plantSlack,
  priceAt,
  rangeLabel,
  RANKS,
} from '../game';
import { useLang, useT, useVocab } from '../i18n';
import { toggleFlag, useStore } from '../store';
import { Icon, KIND_ICON } from '../components/Icon';
import { MiniMap } from './MapPage';
import { Avatar, DetailHeader, Empty, ItemIcon, SkeletonList, ToggleBar } from '../components/ui';

const KIND_LABEL: Record<string, string> = { fish: 'Fish', insect: 'Insect', critter: 'Ocean Critter' };
const HERO_COLOR: Record<string, string> = { fish: 'blue', insect: 'green', critter: 'teal' };
const CROP_KIND: Record<string, string> = { crop: 'Crop', underwater: 'Underwater Crop', fruitPlant: 'Fruit Plant', fruitTree: 'Fruit Tree' };
const MUSEUM_LABEL: Record<string, string> = { fish: 'Fish', insects: 'Insect', critters: 'Ocean Critter', artifacts: 'Artifact', gems: 'Gem', fossils: 'Fossil' };

export default function ItemDetail() {
  const { id = '' } = useParams();
  const { core, idx, tx } = useData();
  const t = useT();
  const v = useVocab();
  const lang = useLang();
  const subTx = (x?: string) =>
    x && lang === 'id'
      ? x
          .replace(/\b(Spring|Summer|Fall|Winter)\b/g, (m) => v.seasonShort(['Spring', 'Summer', 'Fall', 'Winter'].indexOf(m)))
          .replace(/(\d+)d grow/g, 'tumbuh $1h')
          .replace(/regrows (\d+)d/g, 'tumbuh lagi $1h')
          .replace(/% chance/g, '% peluang')
          .replace(/makes ×/g, 'jadi ×')
          .replace(/Town rank/g, 'Rank kota')
      : x;
  const it = core.items[id];
  const date = useStore((s) => s.date);
  const donated = useStore((s) => !!s.donated[id]);
  const shipped = useStore((s) => !!s.shipped[id]);
  const cooked = useStore((s) => !!s.cooked[id]);
  const offered = useStore((s) => s.offered);
  const [detail, setDetail] = useState<Detail | null | undefined>(undefined);
  useEffect(() => {
    setDetail(undefined);
    loadDetail(id).then(setDetail);
  }, [id]);
  if (!it) return <Empty>{t('Item not found.')}</Empty>;

  const critter = idx.critterById.get(id);
  const crop = idx.cropById.get(id);
  const recipe = idx.recipeById.get(id);
  const museumKind = idx.museumKind.get(id);
  const live = critter && isLive(critter, date);
  const color = critter ? HERO_COLOR[critter.k] : crop ? 'green' : recipe ? 'yellow' : museumKind ? 'orange' : 'teal';
  const typeLabel = v.word(critter ? KIND_LABEL[critter.k] : crop ? CROP_KIND[crop.k] : museumKind ? MUSEUM_LABEL[museumKind] : it.c).replace(/([a-z])([A-Z])/g, '$1 $2');
  const uses = idx.altarUses.get(id) || [];
  const lovedBy = idx.lovedBy.get(id) || [];
  const profit = crop ? cropProfit(crop, it, 0) : null;
  const profitOs = crop ? cropProfit(crop, it, 4) : null;
  const slack = crop ? plantSlack(crop, date) : null;

  return (
    <div className="page">
      <DetailHeader title={it.n} />
      <section className={`hero-card bg-${color}-grad`}>
        <div className="hero-item">
          <ItemIcon id={id} size={128} />
        </div>
        <h1>{it.n}</h1>
        {crop?.seed && core.items[crop.seed] && (
          <Link to={`/item/${crop.seed}`} className="hero-sub">
            {core.items[crop.seed].n}
          </Link>
        )}
        <div className="hero-chips">
          <span className="hchip dark">
            {critter && <Icon name={KIND_ICON[critter.k]} size={18} />} {typeLabel}
          </span>
          {critter && <span className={`hchip rarity r-${critter.r.toLowerCase()}`}>{v.word(critter.r)}</span>}
          {critter && (live ? <span className="hchip live"><Icon name="check" size={16} /> {t('Live Now')}</span> : <span className="hchip dim">{t('Not out now')}</span>)}
          {profit && <span className="hchip sand">{fmtGpd(profit.gpd)}</span>}
        </div>
        {it.d && <p>{it.d}</p>}
      </section>

      {museumKind && <ToggleBar on={donated} onClick={() => toggleFlag('donated', id)} icon="museum" label={t('Donate to Museum')} onLabel={t('Donated to Museum')} color="teal" />}
      {crop && <ToggleBar on={shipped} onClick={() => toggleFlag('shipped', id)} icon="box" label={t('Mark as Shipped')} onLabel={t('Shipped')} color="green" />}
      {recipe && <ToggleBar on={cooked} onClick={() => toggleFlag('cooked', id)} icon="pot" label={t('Mark as Cooked')} onLabel={t('Cooked')} color="yellow" />}

      {critter && (
        <section className={`card top-${color}`}>
          <h3>{t('Where & When to Catch')}</h3>
          {critter.sp.map((sp, i) => (
            <div key={i} className={`spawn ${critter.sp.length > 1 ? 'multi' : ''}`}>
              <Field label={t('Seasons')} value={sp.s.length === 4 ? t('All seasons') : sp.s.map((x) => v.season(x)).join(', ')} />
              <Field label={t('Weather')} value={ALL_WEATHER(sp.w) ? t('Any weather') : sp.w.map(v.word).join(', ') || '—'} />
              <Field label={t('Time')} value={ALL_TIMES(sp.t) ? t('All day') : sp.t.map(v.word).join(', ') || '—'} />
              {rangeLabel(sp) && <Field label={t('Active days')} value={rangeLabel(sp, v.seasonShort)!} />}
              <div className="field">
                <span>{t('Locations')}</span>
                <div className="loc-chips">
                  {sp.l.map((l) => (
                    <Link key={l} to={`/map?loc=${encodeURIComponent(l)}`} className="loc-chip tap">
                      <Icon name="pin" size={14} /> {l}
                    </Link>
                  ))}
                  {!sp.l.length && '—'}
                </div>
              </div>
            </div>
          ))}
          <MiniMap locations={[...new Set(critter.sp.flatMap((x) => x.l))]} />
          <Field label={t('Size')} value={`${critter.sz.c ? v.word(critter.sz.c) + ' · ' : ''}${critter.sz.min}–${critter.sz.max} cm`} />
          {critter.dif && <Field label={t('Difficulty')} value={`${v.word(critter.dif)}${critter.pat ? ` · ${t('{x} pattern', { x: critter.pat })}` : ''}`} />}
        </section>
      )}

      {crop && profit && profitOs && (
        <section className="card top-green">
          <h3>{t('Growth & Seasonal Profit')}</h3>
          <KV k={t('Seasons')} v={crop.s.length === 4 ? t('All year') : crop.s.map((x) => v.season(x)).join(', ')} />
          <KV k={t('Seed Cost')} v={fmtG(crop.cost)} />
          {crop.rk ? <KV k={t('Seed unlocks at')} v={t('Town rank {r}', { r: RANKS[crop.rk] })} /> : null}
          <KV k={t(isPerennial(crop) ? 'First harvest' : 'Grow Time')} v={t('{n} days', { n: crop.fy ?? crop.g })} />
          {crop.rg > 0 && <KV k={t('Regrows every')} v={t('{n} days', { n: crop.rg })} />}
          {crop.y !== 1 && <KV k={t('Yield / harvest')} v={`${crop.y}`} />}
          {!isPerennial(crop) && <KV k={t('Harvests / Season')} v={t('{n} harvests', { n: Math.round(profit.harvests * 10) / 10 })} />}
          <KV k={t('Base Gold / Day')} v={fmtGpd(profit.gpd)} />
          <KV k={t('Osmium Gold / Day')} v={fmtGpd(profitOs.gpd)} />
          <KV k={t('Plant today?')} v={slack === null ? t('Not this season') : slack === Infinity ? t('Any day') : t('{n} days to spare', { n: slack })} />
          {crop.tr && <KV k={t('Trellis')} v={t('Yes')} />}
        </section>
      )}

      {recipe && (
        <section className="card top-yellow">
          <h3>{t('Recipe · {u}', { u: v.word(recipe.u) })}</h3>
          <div className="rows">
            {recipe.ing.map((i, k) => (
              <RowLink key={k} id={i.id ?? (i.or?.length === 1 ? i.or[0] : undefined)} icon={i.i ?? (i.or ? core.items[i.or[0]]?.i : undefined)} txt={i.id ? core.items[i.id]?.n : i.or ? i.or.map((x) => core.items[x]?.n).join(' / ') : i.n} sub={`×${i.a}`} />
            ))}
          </div>
        </section>
      )}

      {(it.p > 0 || it.q) && (
        <section className="card">
          <h3>{t('Sell Price by Quality')}</h3>
          <div className="qual-grid">
            {[0, 1, 2, 3, 4].map((i) =>
              i === 0 || it.q ? (
                <div key={i} className={`qual-cell q${i}`}>
                  <span>
                    {i > 0 && '★ '}
                    {v.quality(i)}
                  </span>
                  <b>{fmt(priceAt(it, i))} g</b>
                </div>
              ) : null,
            )}
          </div>
          {it.b ? <p className="muted small">{t('Shop price: {p}', { p: fmtG(it.b) })}</p> : null}
        </section>
      )}

      {detail?.eat && (
        <section className="card">
          <h3>{t('When Eaten')}</h3>
          <KV k={t('Health')} v={`+${detail.eat.h}`} />
          <KV k={t('Stamina')} v={`+${detail.eat.st}`} />
          {detail.eat.buff && <KV k={t('Buff')} v={detail.eat.buff} />}
        </section>
      )}

      {uses.length > 0 && (
        <section className="card top-coral">
          <h3>{t('Altar Offerings')}</h3>
          <div className="rows">
            {uses.map((u) => (
              <Link key={u.item.k} to={`/altars/${u.altar.slug}`} className={`row-link ${offered[u.item.k] ? 'done' : ''}`}>
                <span className={`app-tile xs bg-${u.altar.color}`}>
                  <Icon name={u.altar.icon} size={18} />
                </span>
                <span className="row-text">
                  <b>
                    {u.altar.name} · {u.bundle.name}
                  </b>
                  <small>
                    ×{u.item.a}
                    {u.item.q ? ` · ${v.quality(['base', 'bronze', 'silver', 'gold', 'osmium'].indexOf(u.item.q))}+` : ''} {offered[u.item.k] ? `· ${t('offered ✓')}` : ''}
                  </small>
                </span>
                <Icon name="chevron" size={18} />
              </Link>
            ))}
          </div>
        </section>
      )}

      {(lovedBy.length > 0 || detail?.gift) && <GiftReactions lovedBy={lovedBy} gift={detail?.gift} />}

      {detail === undefined && <SkeletonList rows={3} />}
      {detail?.s
        .filter((s) => !(recipe && s.t.startsWith('Recipe')) && !(crop && s.t === 'Grows from') && s.t !== 'Altar offering')
        .map((s) => (
          <section key={s.t} className="card">
            <h3>{t(s.t)}</h3>
            <div className="rows">
              {s.r.slice(0, 40).map((r, i) =>
                r.altar ? (
                  <Link key={i} to={`/altars/${r.altar}`} className="row-link">
                    <span className="app-tile xs bg-coral">
                      <Icon name="sparkle" size={18} />
                    </span>
                    <span className="row-text">
                      <b>{tx(r.txt)}</b>
                      {r.sub && <small>{r.sub}</small>}
                    </span>
                  </Link>
                ) : (
                  <RowLink key={i} id={r.id} icon={r.i} txt={r.txt ? tx(r.txt) : undefined} sub={subTx(r.sub)} glyph={r.icon} />
                ),
              )}
              {s.r.length > 40 && <p className="muted small">{t('+{n} more', { n: s.r.length - 40 })}</p>}
            </div>
          </section>
        ))}
      {critter && (
        <p className="muted small center">
          {t('Seasons')}: {critter.sp.flatMap((x) => x.s).filter((x, i, a) => a.indexOf(x) === i).map((x) => v.seasonShort(x)).join(' · ')}
        </p>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="field">
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}
function KV({ k, v }: { k: string; v: string }) {
  return (
    <div className="kv">
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
}

function RowLink({ id, icon, txt, sub, glyph }: { id?: string; icon?: string | null; txt?: string; sub?: string; glyph?: string }) {
  const { core } = useData();
  const name = txt ?? (id ? core.items[id]?.n : '');
  const inner = (
    <>
      <span className="icon-box sm">{glyph && !icon && !id ? <Icon name={glyph} size={22} /> : <ItemIcon id={id} icon={icon} size={32} />}</span>
      <span className="row-text">
        <b>{name}</b>
        {sub && <small>{sub}</small>}
      </span>
      {id && <Icon name="chevron" size={18} />}
    </>
  );
  return id && core.items[id] ? (
    <Link to={`/item/${id}`} className="row-link">
      {inner}
    </Link>
  ) : (
    <div className="row-link">{inner}</div>
  );
}

const PREF_ORDER = ['Love', 'Like', 'Neutral', 'Dislike', 'Hate'];
function GiftReactions({ lovedBy, gift }: { lovedBy: string[]; gift?: Record<string, string[]> }) {
  const { idx } = useData();
  const t = useT();
  const groups: [string, string[]][] = gift
    ? PREF_ORDER.filter((k) => gift[k]?.length).map((k) => [k, gift[k]])
    : [['Love', lovedBy]];
  return (
    <section className="card top-pink">
      <h3 className="pink">
        <Icon name="heart" size={22} fill /> {t('Gift Reactions')}
      </h3>
      {groups.map(([k, keys]) => (
        <div key={k} className="gift-react">
          <span className={`react-label r-${k.toLowerCase()}`}>{t(k)}</span>
          <div className="avatar-row">
            {keys
              .map((key) => idx.npcByKey.get(key))
              .filter((n): n is NonNullable<typeof n> => !!n)
              .map((n) => (
                <Link key={n.key} to={`/townies/${n.key}`} className="avatar-link">
                  <Avatar npc={n} size={44} />
                  <small>{n.name}</small>
                </Link>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
}
