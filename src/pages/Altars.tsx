import { Link, useParams } from 'react-router-dom';
import { type Altar, type Bundle, useData } from '../data';
import { RANK_TITLE } from '../game';
import { useT, useVocab } from '../i18n';
import { setUi, toggleFlag, useStore } from '../store';
import { Icon } from '../components/Icon';
import { Bar, CheckCircle, DetailHeader, Empty, ItemIcon, PageHeader, Ring } from '../components/ui';

export function bundleDone(b: Bundle, offered: Record<string, true>) {
  return Math.min(b.need, b.items.filter((i) => offered[i.k]).length);
}
const altarStats = (a: Altar, offered: Record<string, true>) => {
  let items = 0;
  let need = 0;
  let bundles = 0;
  for (const b of a.bundles) {
    const d = bundleDone(b, offered);
    items += d;
    need += b.need;
    if (d >= b.need) bundles++;
  }
  return { items, need, bundles };
};

export default function Altars() {
  const { core, idx } = useData();
  const t = useT();
  const v = useVocab();
  const offered = useStore((s) => s.offered);
  const hide = useStore((s) => s.ui.hideDoneAltars);
  const rank = useStore((s) => s.rank);
  const done = core.altars.reduce((n, a) => n + altarStats(a, offered).bundles, 0);
  const total = idx.totals.bundles;
  return (
    <div className="page">
      <PageHeader
        icon="sparkle"
        color="coral"
        title={t('Lake Temple & Altars')}
        sub={t('{a} Temple Shrines · {b} Offerings', { a: core.altars.length, b: total })}
      />
      <section className="temple-card">
        <Ring value={done} max={total} size={104} stroke={11} color="var(--teal)">
          <span className="temple-ring-text">
            <b>{done}</b>
            <span>{t('of {n}', { n: total })}</span>
          </span>
        </Ring>
        <div className="temple-text">
          <span className="eyebrow">
            <span className="mint">{t('LAKE TEMPLE PROGRESS')}</span> <span className="pink">· {t('RANK')} {rank}</span>
          </span>
          <h2>{t(done === total ? 'All shrines restored!' : 'Restore the Island Shrines')}</h2>
          <Bar value={done} max={total} color="linear-gradient(90deg, var(--orange), var(--yellow), var(--teal))" />
          <span className="muted small">{v.word(RANK_TITLE[rank])}</span>
        </div>
      </section>
      <div className="row between altar-filter">
        <span className="muted strong">{t('{n} offering bundles', { n: total })}</span>
        <button className={`text-btn sm ${hide ? 'on' : ''}`} onClick={() => setUi('hideDoneAltars', !hide)}>
          <Icon name={hide ? 'eyeOff' : 'eye'} size={16} /> {t(hide ? 'Show completed' : 'Hide completed')}
        </button>
      </div>
      {core.altars.map((a) => {
        const st = altarStats(a, offered);
        if (hide && st.bundles === a.bundles.length) return null;
        const preview = a.bundles.flatMap((b) => b.items).slice(0, 4);
        return (
          <Link key={a.key} to={`/altars/${a.slug}`} className={`altar-card top-${a.color}`}>
            <div className="altar-head">
              <span className={`altar-badge bg-${a.color}`}>
                <Icon name={a.icon} size={34} />
              </span>
              <div className="altar-title">
                <div className="row">
                  <h3>{a.name}</h3>
                  <span className={`count cnt-${a.color}`}>
                    {st.bundles}/{a.bundles.length}
                  </span>
                </div>
                {a.reward ? (
                  <span className="reward-pill">
                    <Icon name="trophy" size={18} /> {a.reward}
                  </span>
                ) : (
                  <span className="muted">{t('{n} offering bundles', { n: a.bundles.length })}</span>
                )}
              </div>
              <Icon name="chevron" size={22} className="muted" />
            </div>
            <div className="altar-mid">
              <div className="icon-strip">
                {preview.map((p) => (
                  <span key={p.k} className={`strip-cell bg-soft-${a.color}`}>
                    <ItemIcon id={p.id} icon={p.i} size={34} />
                  </span>
                ))}
              </div>
              <span className="muted strong">
                {t('{a}/{b} items offered', { a: st.items, b: st.need })}
              </span>
            </div>
            <div className="chips no-pad">
              {a.bundles.map((b) => {
                const d = bundleDone(b, offered);
                const full = d >= b.need;
                return (
                  <span key={b.name} className={`bundle-chip ${full ? 'full' : ''}`}>
                    {full ? <Icon name="check" size={16} /> : <span className="dash-circle" />} {b.name}
                  </span>
                );
              })}
            </div>
          </Link>
        );
      })}
      {hide && done === total && <Empty>{t('All altars complete. 🎉')}</Empty>}
    </div>
  );
}

export function AltarDetail() {
  const { slug } = useParams();
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const offered = useStore((s) => s.offered);
  const hide = useStore((s) => s.ui.hideDoneItems);
  const a = core.altars.find((x) => x.slug === slug);
  if (!a) return <Empty>{t('Altar not found.')}</Empty>;
  const st = altarStats(a, offered);
  return (
    <div className="page">
      <DetailHeader
        title={a.name}
        action={
          <button className="text-btn" onClick={() => setUi('hideDoneItems', !hide)}>
            {t(hide ? 'Show Done' : 'Hide Done')}
          </button>
        }
      />
      <section className={`altar-hero bg-${a.color}`}>
        <div className="row">
          <span className="hero-icon">
            <Icon name={a.icon} size={40} />
          </span>
          <div>
            <span className="small strong">
              {t('{a} of {b} Bundles Complete', { a: st.bundles, b: a.bundles.length })}
            </span>
            <h1>{a.name}</h1>
          </div>
        </div>
        {a.reward && (
          <div className="hero-reward">
            <Icon name="trophy" size={26} />
            <span>
              {t('Altar Reward:')} <b>{a.reward}</b>
            </span>
          </div>
        )}
      </section>
      {a.bundles.map((b) => {
        const d = bundleDone(b, offered);
        const full = d >= b.need;
        if (hide && full) return null;
        return (
          <section key={b.name} className={`bundle-card top-${a.color} ${full ? 'full' : ''}`}>
            <div className="bundle-head">
              <div className="row between">
                <h3>{b.name}</h3>
                <span className={`count cnt-${a.color}`}>
                  {d}/{b.need}
                  {b.need < b.items.length ? ` · ${t('Pick {a} of {b}', { a: b.need, b: b.items.length })}` : ''}
                </span>
              </div>
              <Bar value={d} max={b.need} color={`var(--${a.color})`} />
            </div>
            <div className="bundle-reward">
              <Icon name="gift" size={20} /> {t('Reward:')}{' '}
              {b.rewards.map((r, i) => (
                <span key={i}>
                  {i > 0 && ', '}
                  {r.id ? (
                    <Link to={`/item/${r.id}`}>
                      {core.items[r.id]?.n}
                      {r.recipe ? ` ${t('recipe')}` : ''}
                    </Link>
                  ) : (
                    r.n
                  )}
                  {r.a > 1 ? ` ×${r.a}` : ''}
                </span>
              ))}
            </div>
            <ul className="bundle-items">
              {b.items.map((it) => {
                const on = !!offered[it.k];
                if (hide && on) return null;
                const name = it.id ? core.items[it.id]?.n : it.n;
                return (
                  <li key={it.k} className={on ? 'on' : ''}>
                    <CheckCircle on={on} onClick={() => toggleFlag('offered', it.k)} label={t('Offered {name}', { name: name ?? '' })} />
                    <Link to={it.id ? `/item/${it.id}` : '#'} className="bundle-item-link" onClick={(e) => !it.id && e.preventDefault()}>
                      <span className={`icon-box bg-soft-${a.color}`}>
                        <ItemIcon id={it.id} icon={it.i} size={46} />
                      </span>
                      <span className="bundle-item-name">
                        <b>
                          {name} ×{it.a}
                        </b>
                        {it.q && <span className={`qual q-${it.q}`}>★ {t('{q} quality+', { q: v.quality(['base', 'bronze', 'silver', 'gold', 'osmium'].indexOf(it.q)) })}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
