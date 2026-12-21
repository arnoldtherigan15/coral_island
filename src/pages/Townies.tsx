import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { type GiftRef, type Npc, useData } from '../data';
import { ord } from '../game';
import { useT, useVocab } from '../i18n';
import { giftsThisWeek, setGifts, setHearts, setUi, useStore } from '../store';
import { Icon, SEASON_ICON } from '../components/Icon';
import { Avatar, Chip, Chips, DetailHeader, Empty, ItemIcon, PageHeader, RoundButton, SearchBox } from '../components/ui';

type F = 'all' | 'date' | 'town' | 'merfolk' | 'giant' | 'season';
const CAT_LABEL: Record<string, string> = { town: 'Starlet Town', merfolk: 'Merfolk', giant: 'Giant', other: 'Islander' };
const SORTS = ['name', 'birthday', 'hearts'] as const;

function giftName(g: GiftRef, items: Record<string, { n: string }>) {
  return typeof g === 'string' ? items[g]?.n ?? '' : g.n;
}

export default function Townies() {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const [q, setQ] = useState('');
  const [f, setF] = useState<F>('all');
  const sort = useStore((s) => s.ui.townSort);
  const hearts = useStore((s) => s.hearts);
  const date = useStore((s) => s.date);
  const counts = {
    all: core.npcs.length,
    date: core.npcs.filter((n) => n.date).length,
    town: core.npcs.filter((n) => n.cat === 'town').length,
    merfolk: core.npcs.filter((n) => n.cat === 'merfolk').length,
    giant: core.npcs.filter((n) => n.cat === 'giant').length,
    season: core.npcs.filter((n) => n.bd?.s === date.s).length,
  };
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = core.npcs.filter((n) => {
      if (f === 'date' && !n.date) return false;
      if (f === 'season' && n.bd?.s !== date.s) return false;
      if ((f === 'town' || f === 'merfolk' || f === 'giant') && n.cat !== f) return false;
      if (!needle) return true;
      return n.name.toLowerCase().includes(needle) || n.g.love.some((g) => giftName(g, core.items).toLowerCase().includes(needle));
    });
    const now = ord(date.s, date.d);
    const bdOrd = (n: Npc) => (n.bd ? (ord(n.bd.s, n.bd.d) - now + 112) % 112 : 999);
    if (sort === 'birthday') out.sort((a, b) => bdOrd(a) - bdOrd(b));
    else if (sort === 'hearts') out.sort((a, b) => (hearts[b.key] || 0) - (hearts[a.key] || 0) || a.name.localeCompare(b.name));
    return out;
  }, [core, q, f, sort, hearts, date]);
  const nextSort = SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length];
  return (
    <div className="page">
      <PageHeader
        icon="heart"
        color="pink"
        title={t('Townies & Gifts')}
        sub={t('{a} Islanders · {b} Romanceable', { a: counts.all, b: counts.date })}
        action={<RoundButton icon="sort" label={t('Sort by {x}', { x: t(nextSort) })} onClick={() => setUi('townSort', nextSort)} />}
      >
        <SearchBox value={q} onChange={setQ} placeholder={t('Search villagers or loved gifts…')} />
      </PageHeader>
      <Chips>
        <Chip active={f === 'all'} onClick={() => setF('all')} color="coral">
          {t('All')} ({counts.all})
        </Chip>
        <Chip active={f === 'date'} onClick={() => setF('date')} color="coral" icon="heart">
          {t('Dateables')} ({counts.date})
        </Chip>
        <Chip active={f === 'season'} onClick={() => setF('season')} color="coral" icon={SEASON_ICON[date.s]}>
          {t('{season} birthdays', { season: v.season(date.s) })} ({counts.season})
        </Chip>
        <Chip active={f === 'town'} onClick={() => setF('town')} color="coral">
          {t('Starlet Town')} ({counts.town})
        </Chip>
        <Chip active={f === 'merfolk'} onClick={() => setF('merfolk')} color="coral">
          {t('Merfolk')} ({counts.merfolk})
        </Chip>
        <Chip active={f === 'giant'} onClick={() => setF('giant')} color="coral">
          {t('Giants')} ({counts.giant})
        </Chip>
      </Chips>
      <p className="muted small sort-note">
        {t('Sorted by {x}', { x: t(sort === 'birthday' ? 'next birthday' : sort) })}
      </p>
      <div className="grid-2">
        {list.map((n) => (
          <NpcCard key={n.key} npc={n} />
        ))}
      </div>
      {!list.length && <Empty>{t('No townies match.')}</Empty>}
    </div>
  );
}

function NpcCard({ npc }: { npc: Npc }) {
  const { core } = useData();
  const t = useT();
  const v = useVocab();
  const given = useStore((s) => giftsThisWeek(s, npc.key));
  const date = useStore((s) => s.date);
  const isBday = npc.bd && npc.bd.s === date.s && npc.bd.d === date.d;
  const loved = npc.g.love.filter((g): g is string => typeof g === 'string').slice(0, 2);
  const firstName = npc.g.love[0] ? giftName(npc.g.love[0], core.items) : '';
  return (
    <Link to={`/townies/${npc.key}`} className={`npc-card ${isBday ? 'bday' : ''}`}>
      <div className={`npc-band season-band-${npc.bd?.s ?? 'x'}`}>
        {npc.bd && (
          <span className="npc-bd">
            <Icon name={SEASON_ICON[npc.bd.s]} size={16} /> {isBday ? t('Today!') : `${v.seasonShort(npc.bd.s)} ${npc.bd.d}`}
          </span>
        )}
        {npc.date ? (
          <span className="npc-heart">
            <Icon name="heart" size={20} fill />
          </span>
        ) : null}
      </div>
      <div className="npc-avatar">
        <Avatar npc={npc} size={104} />
      </div>
      <b className="npc-name">{npc.name}</b>
      <div className="npc-loved">
        {loved.map((id) => (
          <span key={id} className="mini-box">
            <ItemIcon id={id} size={30} />
          </span>
        ))}
        <span className="muted ellipsis">{loved.length ? core.items[loved[loved.length - 1]]?.n : firstName}</span>
      </div>
      <div
        className={`weekly ${given >= 2 ? 'full' : ''}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          navigator.vibrate?.(8);
          setGifts(npc.key, given >= 2 ? 0 : given + 1);
        }}
        role="button"
        aria-label={t('Log a gift this week')}
      >
        <Icon name="gift" size={20} className={given >= 1 ? 'pink' : ''} />
        <Icon name="gift" size={20} className={given >= 2 ? 'pink' : ''} />
        <span>{t('{n}/2 weekly', { n: given })}</span>
      </div>
    </Link>
  );
}

const PREF_SECTIONS: { k: keyof Npc['g']; label: string; color: string; icon: string }[] = [
  { k: 'love', label: 'Loved Gifts (+80 pts)', color: 'pink', icon: 'heart' },
  { k: 'like', label: 'Liked Gifts', color: 'green', icon: 'star' },
  { k: 'neutral', label: 'Neutral', color: 'muted', icon: 'dot' },
  { k: 'dislike', label: 'Disliked', color: 'orange', icon: 'minus' },
  { k: 'hate', label: 'Hated', color: 'red', icon: 'x' },
];

export function NpcDetail() {
  const { key } = useParams();
  const { core, idx } = useData();
  const t = useT();
  const v = useVocab();
  const npc = idx.npcByKey.get(key || '');
  const given = useStore((s) => (npc ? giftsThisWeek(s, npc.key) : 0));
  const hearts = useStore((s) => (npc ? s.hearts[npc.key] || 0 : 0));
  const [showUniversal, setShowUniversal] = useState(false);
  if (!npc) return <Empty>{t('Townie not found.')}</Empty>;
  const maxHearts = npc.date ? 14 : 10;
  return (
    <div className="page">
      <DetailHeader title={npc.name} />
      <section className="hero-card bg-teal-grad">
        <div className="hero-avatar">
          <Avatar npc={npc} size={150} ring="rgba(255,255,255,.9)" />
        </div>
        <h1>{npc.name}</h1>
        <div className="hero-chips">
          <span className="hchip dark">
            <Icon name={npc.cat === 'merfolk' ? 'waves' : npc.cat === 'giant' ? 'crown' : 'people'} size={18} /> {t(CAT_LABEL[npc.cat])}
          </span>
          {npc.bd && (
            <span className="hchip sand">
              <Icon name={SEASON_ICON[npc.bd.s]} size={18} /> {v.seasonShort(npc.bd.s)} {npc.bd.d}
            </span>
          )}
          {npc.date ? (
            <span className="hchip hchip-pink">
              <Icon name="heart" size={16} fill /> {t('Dateable')}
            </span>
          ) : null}
        </div>
        {npc.desc && <p>{npc.desc}</p>}
      </section>

      <section className="card tracker">
        <button className="tracker-row" onClick={() => setGifts(npc.key, given >= 2 ? 0 : given + 1)}>
          <Icon name="gift" size={28} className={given >= 1 ? 'pink' : 'muted'} />
          <Icon name="gift" size={28} className={given >= 2 ? 'pink' : 'muted'} />
          <b>{t('Weekly Gifts: {n} / 2', { n: given })}</b>
          <span className="muted small">{t('tap to log')}</span>
        </button>
        <div className="hearts-row">
          <button className="round-btn sm" onClick={() => setHearts(npc.key, hearts - 1)} aria-label={t('Remove heart')}>
            <Icon name="minus" size={18} />
          </button>
          <div className="hearts">
            {Array.from({ length: maxHearts }, (_, i) => (
              <button key={i} onClick={() => setHearts(npc.key, i + 1 === hearts ? i : i + 1)} aria-label={`${i + 1} hearts`}>
                <Icon name="heart" size={20} fill={i < hearts} className={i < hearts ? 'pink' : 'muted'} />
              </button>
            ))}
          </div>
          <button className="round-btn sm" onClick={() => setHearts(npc.key, hearts + 1)} aria-label={t('Add heart')}>
            <Icon name="plus" size={18} />
          </button>
        </div>
      </section>

      {PREF_SECTIONS.map((sec) => {
        const list = npc.g[sec.k] || [];
        if (!list.length) return null;
        return <GiftSection key={sec.k} title={t(sec.label)} color={sec.color} icon={sec.icon} list={list} />;
      })}
      <button className="see-all" onClick={() => setShowUniversal(!showUniversal)}>
        <Icon name="grid" size={22} />
        <span>{t('{x} universal preferences', { x: t(showUniversal ? 'Hide' : 'Show') })}</span>
        <Icon name="chevron" size={18} />
      </button>
      {showUniversal &&
        PREF_SECTIONS.map((sec) => {
          const list = core.universal[sec.k] || [];
          if (!list.length) return null;
          return <GiftSection key={sec.k} title={`${t('Universal')} · ${t(sec.label).replace(/ \(.*\)/, '')}`} color={sec.color} icon={sec.icon} list={list} />;
        })}
    </div>
  );
}

function GiftSection({ title, color, icon, list }: { title: string; color: string; icon: string; list: GiftRef[] }) {
  const { core } = useData();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className={`card gifts top-${color}`}>
      <h3 className={color}>
        <Icon name={icon} size={24} fill={icon === 'heart'} /> {title}
      </h3>
      <div className="gift-grid">
        {list.map((g) =>
          typeof g === 'string' ? (
            <Link key={g} to={`/item/${g}`} className="gift-tile">
              <span className="mini-box">
                <ItemIcon id={g} size={36} />
              </span>
              <b>{core.items[g]?.n}</b>
            </Link>
          ) : (
            <button key={g.c} className={`gift-tile cat ${open === g.c ? 'open' : ''}`} onClick={() => setOpen(open === g.c ? null : g.c)}>
              <span className="mini-box cat-box">{g.i ? <ItemIcon icon={g.i} size={36} /> : <Icon name="grid" size={24} />}</span>
              <b>{g.n}</b>
            </button>
          ),
        )}
      </div>
      {open && <CategoryItems cat={open} />}
    </section>
  );
}

function CategoryItems({ cat }: { cat: string }) {
  const { core } = useData();
  const t = useT();
  const ids = core.giftCats[cat.toLowerCase()] || [];
  if (!ids.length) return <p className="muted small">{t('Any item in this category.')}</p>;
  return (
    <div className="cat-items">
      {ids.map((id) => (
        <Link key={id} to={`/item/${id}`} title={core.items[id]?.n}>
          <ItemIcon id={id} size={34} />
        </Link>
      ))}
    </div>
  );
}
