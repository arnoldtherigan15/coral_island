import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { type Crafting as CraftingData, loadCrafting, useData } from '../data';
import { fmt, fmtG } from '../game';
import { useLang, useT } from '../i18n';
import { toggleFlag, useStore } from '../store';
import { Icon } from '../components/Icon';
import { Bar, CheckCircle, Chip, Chips, Empty, ItemIcon, SearchBox, SkeletonList } from '../components/ui';

function useCrafting() {
  const [d, setD] = useState<CraftingData | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    loadCrafting().then(setD, () => setErr(true));
  }, []);
  return { d, err };
}

export function fmtDuration(min: number, lang: string) {
  if (!min) return lang === 'id' ? 'langsung' : 'instant';
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  const u = lang === 'id' ? { d: 'h', h: 'j', m: 'm' } : { d: 'd', h: 'h', m: 'm' };
  return [d && `${d}${u.d}`, h && `${h}${u.h}`, m && `${m}${u.m}`].filter(Boolean).join(' ');
}

const MASTERY_ID: Record<string, string> = { Farming: 'Bertani', Foraging: 'Meramu', Mining: 'Menambang', Fishing: 'Memancing', Diving: 'Menyelam', Ranching: 'Beternak', Combat: 'Bertarung' };
const CAT_ID: Record<string, string> = { Misc: 'Lain-lain', Decor: 'Dekorasi', Farming: 'Pertanian', Scarecrow: 'Orang-orangan', Artisan: 'Artisan' };

export function CraftingTab() {
  const { core, tx } = useData();
  const t = useT();
  const lang = useLang();
  const crafted = useStore((s) => s.crafted);
  const { d, err } = useCrafting();
  const [cat, setCat] = useState('all');
  const [hideDone, setHideDone] = useState(false);
  const [q, setQ] = useState('');
  if (err) return <Empty>{t('Could not load game data.')}</Empty>;
  if (!d) return <SkeletonList rows={6} />;
  const cats = [...new Set(d.craft.map((r) => r.cat))];
  const done = d.craft.filter((r) => crafted[r.id]).length;
  const needle = q.trim().toLowerCase();
  const name = (ing: { id?: string; g?: string }) => (ing.id ? core.items[ing.id]?.n : tx(d.generic[ing.g!]?.n)) || '';
  const list = d.craft.filter((r) => {
    if (cat !== 'all' && r.cat !== cat) return false;
    if (hideDone && crafted[r.id]) return false;
    if (!needle) return true;
    return core.items[r.id]?.n.toLowerCase().includes(needle) || r.ing.some((i) => name(i).toLowerCase().includes(needle));
  });
  const catLabel = (c: string) => (lang === 'id' ? CAT_ID[c] ?? c : c);
  return (
    <>
      <section className="wing-card bg-orange">
        <span className="hero-icon">
          <Icon name="hammer" size={32} />
        </span>
        <div className="wing-body">
          <div className="row between">
            <h2>{t('Crafting Journal')}</h2>
            <b className="wing-count">
              {done} / {d.craft.length}
            </b>
          </div>
          <Bar value={done} max={d.craft.length} color="rgba(255,255,255,.85)" />
        </div>
      </section>
      <SearchBox value={q} onChange={setQ} placeholder={t('Search recipes or materials…')} />
      <Chips>
        <Chip active={cat === 'all'} onClick={() => setCat('all')} color="mint">
          {t('All')}
        </Chip>
        {cats.map((c) => (
          <Chip key={c} active={cat === c} onClick={() => setCat(c)} color="mint">
            {catLabel(c)}
          </Chip>
        ))}
        <Chip active={hideDone} onClick={() => setHideDone(!hideDone)} color="green" icon="eyeOff">
          {t('Not crafted')}
        </Chip>
      </Chips>
      <div className="list stagger">
        {list.map((r) => {
          const it = core.items[r.id];
          return (
            <Link key={r.id} to={`/item/${r.id}`} className={`recipe-row tap ${crafted[r.id] ? 'done' : ''}`}>
              <span className="icon-box">
                <ItemIcon id={r.id} size={50} />
              </span>
              <div className="crop-mid">
                <b className="ellipsis">
                  {it?.n}
                  {r.a > 1 ? ` ×${r.a}` : ''}
                </b>
                <span className="muted small">
                  {catLabel(r.cat)}
                  {r.m ? ` · ${lang === 'id' ? MASTERY_ID[r.m.t] ?? r.m.t : r.m.t} Lv ${r.m.l}` : ''}
                </span>
                <div className="ing-strip">
                  {r.ing.map((i, k) => (
                    <span key={k} className="ing" title={name(i)}>
                      <ItemIcon id={i.id} icon={i.g ? d.generic[i.g]?.i : undefined} size={24} />
                      <small>×{i.a}</small>
                    </span>
                  ))}
                </div>
              </div>
              <CheckCircle on={!!crafted[r.id]} onClick={() => toggleFlag('crafted', r.id)} dashed size={32} label={t('Crafted')} />
            </Link>
          );
        })}
      </div>
      {!list.length && <Empty>{t('No recipes match.')}</Empty>}
    </>
  );
}

type Sort = 'value' | 'name' | 'time';
export function ArtisanTab() {
  const { core, tx } = useData();
  const t = useT();
  const lang = useLang();
  const { d, err } = useCrafting();
  const [key, setKey] = useState('keg');
  const [sort, setSort] = useState<Sort>('value');
  const [q, setQ] = useState('');
  const machine = d?.machines.find((m) => m.key === key) ?? d?.machines[0];
  const rows = useMemo(() => {
    if (!machine) return [];
    const needle = q.trim().toLowerCase();
    const price = (id?: string) => (id ? core.items[id]?.p ?? 0 : 0);
    const out = machine.rows
      .map((r) => ({ r, value: price(r.o) * r.oa, cost: price(r.i) * (r.ia ?? 0) }))
      .filter(({ r }) => !needle || core.items[r.o]?.n.toLowerCase().includes(needle) || (r.i && core.items[r.i]?.n.toLowerCase().includes(needle)));
    if (sort === 'value') out.sort((a, b) => b.value - b.cost - (a.value - a.cost));
    else if (sort === 'time') out.sort((a, b) => a.r.tm - b.r.tm);
    else out.sort((a, b) => (core.items[a.r.o]?.n ?? '').localeCompare(core.items[b.r.o]?.n ?? ''));
    return out;
  }, [machine, q, sort, core]);
  if (err) return <Empty>{t('Could not load game data.')}</Empty>;
  if (!d || !machine) return <SkeletonList rows={6} />;
  const mName = (m: CraftingData['machines'][number]) => (m.id ? core.items[m.id]?.n : m.n === 'furnace' ? (lang === 'id' ? 'Tungku' : 'Furnace') : m.n) || m.key;
  return (
    <>
      <div className="machine-scroll">
        {d.machines.map((m) => (
          <button key={m.key} className={`machine-tile tap ${m.key === machine.key ? 'active' : ''}`} onClick={() => setKey(m.key)}>
            <span className="icon-box sm">{m.id ? <ItemIcon id={m.id} size={36} /> : <Icon name="sun" size={24} />}</span>
            <span className="clamp-2">{mName(m)}</span>
          </button>
        ))}
      </div>
      <section className="machine-head card top-orange">
        <span className="icon-box lg">{machine.id ? <ItemIcon id={machine.id} size={60} /> : <Icon name="sun" size={36} />}</span>
        <div>
          <h3>{mName(machine)}</h3>
          <span className="muted">{t('{n} products', { n: machine.rows.length })}</span>
          {machine.id && (
            <Link to={`/item/${machine.id}`} className="link-small">
              {t('How to get it')} <Icon name="chevron" size={14} />
            </Link>
          )}
        </div>
      </section>
      <SearchBox value={q} onChange={setQ} placeholder={t('Search inputs or products…')} />
      <Chips>
        <Chip active={sort === 'value'} onClick={() => setSort('value')} color="mint" icon="coin">
          {t('Best profit')}
        </Chip>
        <Chip active={sort === 'time'} onClick={() => setSort('time')} color="mint" icon="clock">
          {t('Fastest')}
        </Chip>
        <Chip active={sort === 'name'} onClick={() => setSort('name')} color="mint">
          A–Z
        </Chip>
      </Chips>
      <div className="list stagger">
        {rows.slice(0, 200).map(({ r, value, cost }, k) => {
          const inName = r.i ? core.items[r.i]?.n : tx(d.generic[r.g!]?.n);
          return (
            <Link key={k} to={`/item/${r.o}`} className="artisan-row tap">
              <div className="artisan-flow">
                <span className="icon-box sm">
                  <ItemIcon id={r.i} icon={r.g ? d.generic[r.g]?.i : undefined} size={32} />
                </span>
                {r.ad?.map(([id]) => (
                  <span key={id} className="icon-box xs">
                    <ItemIcon id={id} size={22} />
                  </span>
                ))}
                <Icon name="chevron" size={18} className="muted" />
                <span className="icon-box sm out">
                  <ItemIcon id={r.o} size={34} />
                </span>
              </div>
              <div className="crop-mid">
                <b className="ellipsis">
                  {core.items[r.o]?.n}
                  {r.oa > 1 ? ` ×${r.oa}` : ''}
                </b>
                <span className="muted small ellipsis">
                  {inName} ×{r.ia ?? r.ga}
                  {r.ad?.map(([id, a]) => ` + ${core.items[id]?.n} ×${a}`).join('')}
                </span>
              </div>
              <div className="crop-right">
                <span className="gold">{fmtG(value)}</span>
                {cost > 0 && <span className={`small ${value - cost >= 0 ? 'green' : 'red'}`}>{value - cost >= 0 ? '+' : ''}{fmt(value - cost)}</span>}
                <span className="muted small">
                  <Icon name="clock" size={12} /> {fmtDuration(r.tm, lang)}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
      {rows.length > 200 && <p className="muted small center">{t('Showing {a} of {b}. Search to narrow down.', { a: 200, b: rows.length })}</p>}
      {!rows.length && <Empty>{t('Nothing matches.')}</Empty>}
      <p className="muted small footnote">{t('Values use base-quality prices. Profit = product value − input value.')}</p>
    </>
  );
}
