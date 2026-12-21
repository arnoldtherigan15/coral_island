import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource/quicksand/latin-600.css';
import '@fontsource/quicksand/latin-700.css';
import '@fontsource/nunito/latin-500.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-700.css';
import './styles.css';
import { buildIndex, type Core, DataCtx, loadCore } from './data';
import { applyTheme, useStore } from './store';
import { Icon } from './components/Icon';
import { SkeletonPage } from './components/ui';
import { loadOverlay, localizeCore, type Overlay, useT } from './i18n';
import Today from './pages/Today';
import Altars, { AltarDetail } from './pages/Altars';
import Museum from './pages/Museum';
import Townies, { NpcDetail } from './pages/Townies';
import Almanac from './pages/Almanac';
import ItemDetail from './pages/ItemDetail';
import Settings from './pages/Settings';
import Planner from './pages/Planner';
import MapPage from './pages/MapPage';

const TABS = [
  { to: '/', icon: 'today', label: 'Today' },
  { to: '/altars', icon: 'sparkle', label: 'Altars' },
  { to: '/museum', icon: 'museum', label: 'Museum' },
  { to: '/townies', icon: 'people', label: 'Townies' },
  { to: '/almanac', icon: 'book', label: 'Almanac' },
];

function BottomNav() {
  const t = useT();
  return (
    <nav className="bottom-nav">
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon name={tab.icon} size={26} />
          <span>{t(tab.label)}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function App() {
  const [core, setCore] = useState<Core | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const theme = useStore((s) => s.ui.theme);
  const lang = useStore((s) => s.ui.lang);
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const t = useT();
  useEffect(() => {
    document.documentElement.lang = lang;
    if (lang === 'id') loadOverlay().then((o) => setOverlay(o ?? { items: {}, text: {} }));
  }, [lang]);
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: light)');
    const h = () => applyTheme('system');
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [theme]);
  useEffect(() => {
    loadCore().then(setCore, (e) => setErr(String(e)));
  }, []);
  const ctx = useMemo(() => {
    if (!core) return null;
    if (lang === 'id' && !overlay) return null;
    const c = lang === 'id' && overlay ? localizeCore(core, overlay) : core;
    const tx = (s?: string) => (s ? (lang === 'id' && overlay ? overlay.text[s] ?? s : s) : '');
    return { core: c, idx: buildIndex(c), tx };
  }, [core, lang, overlay]);
  if (err)
    return (
      <div className="splash">
        <p>{t('Could not load game data.')}</p>
        <button className="btn" onClick={() => location.reload()}>
          {t('Retry')}
        </button>
      </div>
    );
  if (!ctx)
    return (
      <div className="app">
        <SkeletonPage />
      </div>
    );
  return (
    <DataCtx.Provider value={ctx}>
      <HashRouter>
        <ScrollTop />
        <main className="app">
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/altars" element={<Altars />} />
            <Route path="/altars/:slug" element={<AltarDetail />} />
            <Route path="/museum" element={<Museum />} />
            <Route path="/townies" element={<Townies />} />
            <Route path="/townies/:key" element={<NpcDetail />} />
            <Route path="/almanac" element={<Almanac />} />
            <Route path="/item/:id" element={<ItemDetail />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="*" element={<Today />} />
          </Routes>
        </main>
        <BottomNav />
      </HashRouter>
    </DataCtx.Provider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
