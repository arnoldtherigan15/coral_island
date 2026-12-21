import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { type Critter, useData } from '../data';
import { fmtG, isLive } from '../game';
import { useT } from '../i18n';
import { useStore } from '../store';
import { Icon, KIND_ICON } from '../components/Icon';
import { Chip, Chips, DetailHeader, Empty, ItemIcon, Skeleton } from '../components/ui';

export type MapData = {
  maps: Record<'island' | 'diving', { ratio: number; pois: { n: string; c: string; x: number; y: number }[] }>;
  locations: Record<string, { map: 'island' | 'diving'; pts: { x: number; y: number }[]; approx?: 1; note?: string }>;
};
const base = import.meta.env.BASE_URL;
let mapPromise: Promise<MapData> | null = null;
export function loadMap() {
  mapPromise ??= fetch(`${base}data/map.json`).then((r) => {
    if (!r.ok) throw new Error('map');
    return r.json();
  });
  return mapPromise;
}
export function useMapData() {
  const [d, setD] = useState<MapData | null>(null);
  useEffect(() => {
    loadMap().then(setD, () => setD(null));
  }, []);
  return d;
}

const POI_ICON: Record<string, string> = { place: 'pin', shop: 'shop', waypoint: 'sparkle', fishing: 'fish', area: 'waves' };

/** Static map with pins, used inside detail pages. */
export function MiniMap({ locations }: { locations: string[] }) {
  const d = useMapData();
  const t = useT();
  if (!d) return <Skeleton h={180} r={18} />;
  const known = locations.filter((l) => d.locations[l]);
  if (!known.length) return null;
  const maps = [...new Set(known.map((l) => d.locations[l].map))];
  return (
    <div className="mini-maps">
      {maps.map((m) => (
        <Link key={m} to={`/map?map=${m}&loc=${encodeURIComponent(known.find((l) => d.locations[l].map === m)!)}`} className="mini-map tap">
          <div className="map-canvas" style={{ aspectRatio: String(d.maps[m].ratio) }}>
            <img src={`${base}maps/${m}.webp`} alt="" loading="lazy" />
            {known
              .filter((l) => d.locations[l].map === m)
              .flatMap((l) => d.locations[l].pts.map((p, i) => <span key={l + i} className="pin hot" style={{ left: `${p.x}%`, top: `${p.y}%` }} />))}
          </div>
          <span className="mini-map-label">
            <Icon name={m === 'island' ? 'leaf' : 'waves'} size={14} /> {t(m === 'island' ? 'Island map' : 'Underwater map')} · {t('Tap to open')}
          </span>
        </Link>
      ))}
    </div>
  );
}

export default function MapPage() {
  const d = useMapData();
  const { core } = useData();
  const t = useT();
  const date = useStore((s) => s.date);
  const [params, setParams] = useSearchParams();
  const loc = params.get('loc') || '';
  const which = (params.get('map') as 'island' | 'diving') || (loc && d?.locations[loc]?.map) || 'island';
  const [zoom, setZoom] = useState(2);
  const [tip, setTip] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const set = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? p.set(k, v) : p.delete(k);
    setParams(p, { replace: true });
  };

  // critters per location
  const byLoc = useMemo(() => {
    const m = new Map<string, Critter[]>();
    for (const c of core.critters) for (const sp of c.sp) for (const l of sp.l) if (!m.get(l)?.includes(c)) m.set(l, [...(m.get(l) || []), c]);
    return m;
  }, [core]);

  const target = loc && d?.locations[loc]?.map === which ? d.locations[loc] : null;
  // centre the highlighted spot
  useEffect(() => {
    const el = scroller.current;
    if (!el || !target) return;
    const id = requestAnimationFrame(() => {
      const p = target.pts[0];
      const inner = el.firstElementChild as HTMLElement | null;
      if (!inner) return;
      el.scrollTo({ left: (p.x / 100) * inner.offsetWidth - el.clientWidth / 2, top: (p.y / 100) * inner.offsetHeight - el.clientHeight / 2, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [target, zoom, d]);

  if (!d)
    return (
      <div className="page">
        <DetailHeader title={t('Map')} />
        <Skeleton h={420} r={24} />
      </div>
    );
  const mapInfo = d.maps[which];
  const locNames = Object.keys(d.locations).filter((l) => d.locations[l].map === which);
  const here = loc ? (byLoc.get(loc) || []).slice().sort((a, b) => Number(isLive(b, date)) - Number(isLive(a, date)) || (core.items[b.id]?.p ?? 0) - (core.items[a.id]?.p ?? 0)) : [];

  return (
    <div className="page">
      <DetailHeader title={loc || t('Map')} />
      <div className="tabbar no-bleed">
        <button className={`tap ${which === 'island' ? 'active' : ''}`} onClick={() => set({ map: 'island', loc: d.locations[loc]?.map === 'island' ? loc : '' })}>
          <Icon name="leaf" size={18} /> {t('Island map')}
        </button>
        <button className={`tap ${which === 'diving' ? 'active' : ''}`} onClick={() => set({ map: 'diving', loc: d.locations[loc]?.map === 'diving' ? loc : '' })}>
          <Icon name="waves" size={18} /> {t('Underwater map')}
        </button>
      </div>
      <div className="map-viewer">
        <div className="map-scroll" ref={scroller}>
          <div className="map-canvas" style={{ width: `${zoom * 100}%`, aspectRatio: String(mapInfo.ratio) }} onClick={() => setTip(null)}>
            <img src={`${base}maps/${which}.webp`} alt="" draggable={false} />
            {mapInfo.pois.map((p, i) => (
              <button
                key={i}
                className={`poi c-${p.c} ${tip === p.n + i ? 'open' : ''}`}
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
                onClick={(e) => {
                  e.stopPropagation();
                  setTip(tip === p.n + i ? null : p.n + i);
                }}
                aria-label={p.n}
              >
                <Icon name={POI_ICON[p.c] || 'pin'} size={11} />
                {(tip === p.n + i || (zoom >= 3 && (p.c === 'place' || p.c === 'area'))) && <span className="poi-label">{p.n}</span>}
              </button>
            ))}
            {target?.pts.map((p, i) => (
              <span key={i} className="pin hot big" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                {i === 0 && <span className="pin-label">{loc}</span>}
              </span>
            ))}
          </div>
        </div>
        <div className="zoom-ctl">
          <button className="round-btn sm" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} aria-label="Zoom in">
            <Icon name="plus" size={18} />
          </button>
          <button className="round-btn sm" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="Zoom out">
            <Icon name="minus" size={18} />
          </button>
        </div>
      </div>
      {target?.approx && <p className="muted small">{t('Approximate spot — the wiki map has no exact marker for this area.')}</p>}
      {target?.note === 'mine' && <p className="muted small">{t('Inside the mines below the Cavern entrance.')}</p>}

      <span className="field-label">{t('Locations')}</span>
      <Chips>
        {locNames.map((l) => (
          <Chip key={l} active={l === loc} onClick={() => set({ loc: l === loc ? '' : l, map: which })} color="coral" icon="pin">
            {l}
          </Chip>
        ))}
      </Chips>

      {loc && (
        <>
          <h3 className="cal-title">{t('Found at {loc}', { loc })}</h3>
          {!here.length && <Empty>{t('No fish, insects or critters listed here.')}</Empty>}
          <div className="list stagger">
            {here.map((c) => (
              <Link key={c.id} to={`/item/${c.id}`} className="event-row tap">
                <span className="icon-box sm">
                  <ItemIcon id={c.id} size={34} />
                </span>
                <div>
                  <b>{core.items[c.id]?.n}</b>
                  <span className="muted small">
                    {fmtG(core.items[c.id]?.p ?? 0)}
                    {isLive(c, date) ? ` · ${t('Live Now')}` : ''}
                  </span>
                </div>
                <Icon name={KIND_ICON[c.k]} size={20} className={`k-${c.k}`} />
              </Link>
            ))}
          </div>
        </>
      )}
      <p className="muted small footnote">{t('Maps and markers from the Coral Island Wiki (CC-BY-SA).')}</p>
    </div>
  );
}
