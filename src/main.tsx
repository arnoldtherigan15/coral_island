import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { buildIndex, type Core, DataCtx, loadCore } from './data';
import { applyTheme, useStore } from './store';
import { Icon } from './components/Icon';
import Today from './pages/Today';
import Altars, { AltarDetail } from './pages/Altars';
import Museum from './pages/Museum';
import Townies, { NpcDetail } from './pages/Townies';
import Almanac from './pages/Almanac';
import ItemDetail from './pages/ItemDetail';
import Settings from './pages/Settings';

const TABS = [
  { to: '/', icon: 'today', label: 'Today' },
  { to: '/altars', icon: 'sparkle', label: 'Altars' },
  { to: '/museum', icon: 'museum', label: 'Museum' },
  { to: '/townies', icon: 'people', label: 'Townies' },
  { to: '/almanac', icon: 'book', label: 'Almanac' },
];

function BottomNav() {
  return (
    <nav className="bottom-nav">
      {TABS.map((t) => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon name={t.icon} size={26} />
          <span>{t.label}</span>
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
  const ctx = useMemo(() => (core ? { core, idx: buildIndex(core) } : null), [core]);
  if (err)
    return (
      <div className="splash">
        <p>Could not load game data.</p>
        <button className="btn" onClick={() => location.reload()}>
          Retry
        </button>
      </div>
    );
  if (!ctx)
    return (
      <div className="splash">
        <div className="splash-logo">
          <Icon name="sparkle" size={40} />
        </div>
        <p>Loading island…</p>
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
