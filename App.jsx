import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Environment, Float, Html } from '@react-three/drei';
import { motion } from 'framer-motion';
import {
  Activity,
  BadgeCheck,
  Boxes,
  Camera,
  Check,
  ChevronRight,
  Gem,
  ImagePlus,
  Layers3,
  Lock,
  LogOut,
  Ruler,
  ScanLine,
  Shirt,
  Sparkles,
  UploadCloud,
  User,
  Wand2,
  Zap
} from 'lucide-react';

const TOKEN_KEY = 'tryfit_premium_token';
const API = '';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch(path, options = {}) {
  const headers = options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers: { ...headers, ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed: ${response.status}`);
  return data;
}

const demoAvatar = {
  height: 178,
  weight: 74,
  chest: 98,
  waist: 82,
  hips: 99,
  shoulders: 45,
  inseam: 82,
  arm: 61,
  torso: 55,
  posture: 'neutral',
  fitPreference: 'regular',
  confidence: { chest: 0.86, waist: 0.84, hips: 0.82 }
};

const demoClothing = {
  title: 'Premium Oversized Technical Hoodie',
  brand: 'TryFit Atelier',
  analysis: {
    category: 'hoodie',
    material: 'cotton jersey',
    intendedFit: 'oversized',
    fabric: { stretch: 0.32, stiffness: 0.34, drape: 'soft', weight: 'medium' },
    confidence: 0.86,
    attributes: { sleeve: 'long', layer: 'outer', silhouette: 'oversized' }
  }
};

const demoFit = {
  selectedSize: 'M',
  recommendedSize: 'M',
  verdict: 'Strong match',
  confidence: 0.88,
  returnRisk: 0.19,
  summary: 'Strong match. Selected size looks consistent with the intended cut.',
  zones: [
    { zone: 'chest', status: 'relaxed', delta: 10, severity: 0.2, message: 'Relaxed at chest.' },
    { zone: 'waist', status: 'good', delta: 9, severity: 0.1, message: 'Balanced fit.' },
    { zone: 'shoulders', status: 'close', delta: 1.4, severity: 0.42, message: 'Close fit at shoulders.' }
  ],
  simulation: { garmentScale: { torso: 1.1, arms: 1.08, legs: 1, length: 1.08 }, heatmap: [] }
};

const categories = ['auto', 'hoodie', 'jacket', 'shirt', 'tshirt', 'dress', 'jeans', 'trousers', 'skirt', 'shorts', 'shoes'];
const materials = ['auto', 'cotton jersey', 'denim', 'leather', 'wool', 'satin', 'technical nylon', 'linen', 'structured cotton blend'];
const fits = ['auto', 'slim', 'regular', 'relaxed', 'oversized'];
const sizes = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function App() {
  const [tokenState, setTokenState] = useState(getToken());
  const [user, setUser] = useState(null);
  const [page, setPage] = useState(tokenState ? 'dashboard' : 'landing');
  const [avatar, setAvatar] = useState(null);
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');

  const isAuthed = Boolean(tokenState);

  async function loadAll() {
    if (!getToken()) return;
    try {
      const [me, avatarData, clothingData, historyData] = await Promise.all([
        apiFetch('/api/auth/me'),
        apiFetch('/api/avatar'),
        apiFetch('/api/clothing'),
        apiFetch('/api/tryon/history')
      ]);
      setUser(me.user);
      setAvatar(avatarData.avatar);
      setItems(clothingData.items || []);
      setHistory(historyData.history || []);
    } catch (error) {
      console.warn(error.message);
      setToken(null);
      setTokenState(null);
      setUser(null);
      setPage('landing');
    }
  }

  useEffect(() => {
    loadAll();
  }, [tokenState]);

  function notify(message) {
    setToast(message);
    window.setTimeout(() => setToast(''), 2600);
  }

  function logout() {
    setToken(null);
    setTokenState(null);
    setUser(null);
    setAvatar(null);
    setItems([]);
    setHistory([]);
    setPage('landing');
  }

  async function handleAuth(mode, payload) {
    setLoading(true);
    try {
      const data = await apiFetch(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(payload) });
      setToken(data.token);
      setTokenState(data.token);
      setUser(data.user);
      setPage('dashboard');
      notify(mode === 'register' ? 'Account created' : 'Signed in');
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveAvatar(formData) {
    setLoading(true);
    try {
      const data = await apiFetch('/api/avatar', { method: 'POST', body: formData });
      setAvatar(data.avatar);
      setPage('fitting');
      notify('Avatar studio profile saved');
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveClothing(formData) {
    setLoading(true);
    try {
      const data = await apiFetch('/api/clothing', { method: 'POST', body: formData });
      setItems((current) => [data.item, ...current]);
      setPage('fitting');
      notify('Garment added to wardrobe');
    } catch (error) {
      notify(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function generateTryOn({ clothingId, size, intent }) {
    setLoading(true);
    try {
      const data = await apiFetch('/api/tryon', {
        method: 'POST',
        body: JSON.stringify({ clothingId, size, intent })
      });
      setHistory((current) => [{ ...data.tryon, avatar: data.avatar, clothing: data.clothing }, ...current]);
      notify('3D fit simulation generated');
      return data;
    } catch (error) {
      notify(error.message);
      throw error;
    } finally {
      setLoading(false);
    }
  }

  if (!isAuthed) {
    return (
      <div className="app dark-stage">
        <Landing onAuth={() => setPage('auth')} />
        {page === 'auth' && <AuthOverlay onClose={() => setPage('landing')} onSubmit={handleAuth} loading={loading} />}
        {toast && <Toast message={toast} />}
      </div>
    );
  }

  return (
    <div className="app workspace">
      <Sidebar page={page} setPage={setPage} user={user} logout={logout} />
      <main className="main-panel">
        <Topbar page={page} avatar={avatar} items={items} loading={loading} />
        {page === 'dashboard' && <Dashboard avatar={avatar} items={items} history={history} setPage={setPage} />}
        {page === 'avatar' && <AvatarStudio avatar={avatar} onSave={saveAvatar} loading={loading} />}
        {page === 'wardrobe' && <Wardrobe items={items} onSave={saveClothing} loading={loading} />}
        {page === 'fitting' && <FittingRoom avatar={avatar} items={items} onGenerate={generateTryOn} history={history} setPage={setPage} />}
        {page === 'insights' && <Insights avatar={avatar} items={items} history={history} />}
      </main>
      {toast && <Toast message={toast} />}
    </div>
  );
}

function Landing({ onAuth }) {
  return (
    <div className="landing">
      <nav className="landing-nav">
        <div className="brand-mark"><span>TF</span></div>
        <div className="brand-copy">
          <strong>TryFit Studio</strong>
          <small>3D virtual try-on system</small>
        </div>
        <button className="nav-cta" onClick={onAuth}>Launch studio</button>
      </nav>
      <section className="hero-grid">
        <motion.div className="hero-copy" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <div className="eyebrow"><Sparkles size={16} /> Premium 3D fit intelligence</div>
          <h1>Build your digital fitting room.</h1>
          <p>
            Create a measurement-based avatar, ingest real clothing, preview garments in 3D, and get practical fit recommendations before buying.
          </p>
          <div className="hero-actions">
            <button className="primary-button large" onClick={onAuth}>Create your avatar <ChevronRight size={18} /></button>
            <button className="ghost-button large" onClick={onAuth}>Open demo studio</button>
          </div>
          <div className="hero-stats">
            <Stat value="3D" label="interactive try-on" />
            <Stat value="Fit AI" label="size recommendation" />
            <Stat value="No DB" label="Railway-safe MVP" />
          </div>
        </motion.div>
        <motion.div className="hero-visual" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}>
          <div className="scene-shell hero-scene-shell">
            <AvatarScene avatar={demoAvatar} clothing={demoClothing} fit={demoFit} autoRotate />
          </div>
          <div className="floating-card fit-card-mini">
            <BadgeCheck size={18} />
            <div><strong>Recommended: M</strong><span>Close shoulders, relaxed body</span></div>
          </div>
          <div className="floating-card material-card-mini">
            <Layers3 size={18} />
            <div><strong>Cotton jersey</strong><span>Soft drape · medium stretch</span></div>
          </div>
        </motion.div>
      </section>
    </div>
  );
}

function AuthOverlay({ onClose, onSubmit, loading }) {
  const [mode, setMode] = useState('register');
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  function submit(event) {
    event.preventDefault();
    onSubmit(mode, form);
  }

  async function demoAccount() {
    const stamp = Date.now();
    onSubmit('register', { name: 'Demo Founder', email: `demo-${stamp}@tryfit.app`, password: 'password123' });
  }

  return (
    <div className="modal-backdrop">
      <motion.form className="auth-card" onSubmit={submit} initial={{ opacity: 0, y: 28 }} animate={{ opacity: 1, y: 0 }}>
        <button type="button" className="modal-close" onClick={onClose}>×</button>
        <div className="auth-icon"><Lock /></div>
        <h2>{mode === 'register' ? 'Create studio access' : 'Sign in'}</h2>
        <p>Use any test email. This MVP stores accounts in a local JSON file on the Railway service.</p>
        <div className="auth-switch">
          <button type="button" className={mode === 'register' ? 'active' : ''} onClick={() => setMode('register')}>Register</button>
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
        </div>
        {mode === 'register' && (
          <label>
            Name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Founder name" />
          </label>
        )}
        <label>
          Email
          <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
        </label>
        <label>
          Password
          <input required type="password" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimum 6 characters" />
        </label>
        <button className="primary-button full" disabled={loading}>{loading ? 'Working...' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
        <button type="button" className="ghost-button full" onClick={demoAccount}>Create instant demo account</button>
      </motion.form>
    </div>
  );
}

function Sidebar({ page, setPage, user, logout }) {
  const links = [
    ['dashboard', Activity, 'Command'],
    ['avatar', User, 'Avatar Studio'],
    ['wardrobe', Shirt, 'Wardrobe'],
    ['fitting', Boxes, '3D Fitting Room'],
    ['insights', Gem, 'Fit Intelligence']
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark"><span>TF</span></div>
        <div><strong>TryFit</strong><small>Premium 3D MVP</small></div>
      </div>
      <div className="sidebar-user">
        <div className="avatar-dot">{user?.name?.[0] || 'U'}</div>
        <div><strong>{user?.name || 'User'}</strong><small>{user?.email}</small></div>
      </div>
      <nav>
        {links.map(([key, Icon, label]) => (
          <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}>
            <Icon size={18} /> {label}
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="system-pill"><Zap size={15} /> Railway-ready</div>
        <button className="logout" onClick={logout}><LogOut size={16} /> Logout</button>
      </div>
    </aside>
  );
}

function Topbar({ page, avatar, items, loading }) {
  const title = {
    dashboard: 'Command Center',
    avatar: 'Avatar Studio',
    wardrobe: 'Wardrobe Intake',
    fitting: '3D Fitting Room',
    insights: 'Fit Intelligence'
  }[page];
  return (
    <header className="topbar">
      <div>
        <span className="section-kicker">TryFit Studio</span>
        <h2>{title}</h2>
      </div>
      <div className="topbar-metrics">
        <Metric label="Avatar" value={avatar ? 'Ready' : 'Missing'} />
        <Metric label="Garments" value={items.length} />
        <Metric label="Engine" value={loading ? 'Running' : 'Idle'} />
      </div>
    </header>
  );
}

function Dashboard({ avatar, items, history, setPage }) {
  const latest = history[0];
  return (
    <div className="page-grid dashboard-grid">
      <section className="premium-panel intro-panel">
        <div className="panel-copy">
          <span className="eyebrow"><Wand2 size={16} /> Next action</span>
          <h1>{avatar ? 'Run a premium 3D fit check.' : 'Start with your avatar.'}</h1>
          <p>{avatar ? 'Your body profile is ready. Add garments and compare sizes inside the fitting room.' : 'Create your measurement-based avatar to unlock try-on simulation and fit recommendations.'}</p>
          <div className="inline-actions">
            <button className="primary-button" onClick={() => setPage(avatar ? 'fitting' : 'avatar')}>{avatar ? 'Open fitting room' : 'Create avatar'} <ChevronRight size={17} /></button>
            <button className="ghost-button" onClick={() => setPage('wardrobe')}>Add garment</button>
          </div>
        </div>
        <div className="mini-scene-wrap"><AvatarScene avatar={avatar?.measurements || demoAvatar} clothing={latest?.clothing || demoClothing} fit={latest?.fit || demoFit} autoRotate /></div>
      </section>
      <section className="premium-panel metric-stack">
        <BigMetric icon={ScanLine} label="Body profile" value={avatar ? avatar.measurements.bodyShape : 'Not built'} detail={avatar ? `${avatar.measurements.height}cm · ${avatar.measurements.fitPreference} fit` : 'Needs measurements'} />
        <BigMetric icon={Shirt} label="Wardrobe" value={`${items.length} items`} detail="Garments available for simulation" />
        <BigMetric icon={Activity} label="Last verdict" value={latest?.fit?.verdict || 'No try-on yet'} detail={latest?.fit?.summary || 'Generate your first fitting session'} />
      </section>
      <section className="premium-panel wide-panel">
        <h3>Recent fit sessions</h3>
        {history.length === 0 ? <EmptyState text="No try-on history yet." /> : <HistoryList history={history.slice(0, 5)} />}
      </section>
    </div>
  );
}

function AvatarStudio({ avatar, onSave, loading }) {
  const m = avatar?.measurements || demoAvatar;
  const [values, setValues] = useState({
    displayName: avatar?.displayName || '',
    height: m.height || 178,
    weight: m.weight || 74,
    chest: m.chest || 98,
    waist: m.waist || 82,
    hips: m.hips || 99,
    shoulders: m.shoulders || 45,
    inseam: m.inseam || 82,
    arm: m.arm || 61,
    torso: m.torso || 55,
    posture: m.posture || 'neutral',
    fitPreference: m.fitPreference || 'regular',
    privacyMode: avatar?.privacyMode || 'private-body-model'
  });

  const previewAvatar = useMemo(() => ({ ...demoAvatar, ...Object.fromEntries(Object.entries(values).map(([k, v]) => [k, Number(v) || v])) }), [values]);

  function update(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
  }

  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    Object.entries(values).forEach(([key, value]) => form.set(key, value));
    onSave(form);
  }

  return (
    <div className="split-layout">
      <section className="premium-panel form-panel">
        <div className="panel-heading">
          <span className="eyebrow"><Ruler size={16} /> Body capture</span>
          <h2>Avatar Studio</h2>
          <p>Use measurements first. Photos are optional and saved for future scan upgrades.</p>
        </div>
        <form onSubmit={submit} className="studio-form">
          <label>Display name<input name="displayName" value={values.displayName} onChange={(e) => update('displayName', e.target.value)} placeholder="My avatar" /></label>
          <div className="grid-2">
            <Measurement name="height" label="Height" unit="cm" min="130" max="220" value={values.height} update={update} />
            <Measurement name="weight" label="Weight" unit="kg" min="35" max="180" value={values.weight} update={update} />
            <Measurement name="chest" label="Chest" unit="cm" min="60" max="160" value={values.chest} update={update} />
            <Measurement name="waist" label="Waist" unit="cm" min="50" max="160" value={values.waist} update={update} />
            <Measurement name="hips" label="Hips" unit="cm" min="60" max="170" value={values.hips} update={update} />
            <Measurement name="shoulders" label="Shoulders" unit="cm" min="30" max="70" value={values.shoulders} update={update} />
            <Measurement name="inseam" label="Inseam" unit="cm" min="50" max="110" value={values.inseam} update={update} />
            <Measurement name="arm" label="Arm" unit="cm" min="40" max="80" value={values.arm} update={update} />
          </div>
          <div className="grid-2">
            <label>Posture<select value={values.posture} onChange={(e) => update('posture', e.target.value)}><option>neutral</option><option>upright</option><option>relaxed</option></select></label>
            <label>Preferred fit<select value={values.fitPreference} onChange={(e) => update('fitPreference', e.target.value)}><option>snug</option><option>regular</option><option>relaxed</option><option>oversized</option></select></label>
          </div>
          <div className="upload-grid">
            <FileBox name="selfie" label="Selfie" />
            <FileBox name="front" label="Front body" />
            <FileBox name="side" label="Side body" />
          </div>
          <button className="primary-button full" disabled={loading}>{loading ? 'Saving...' : 'Save avatar profile'}</button>
        </form>
      </section>
      <section className="premium-panel studio-preview">
        <div className="scene-shell tall"><AvatarScene avatar={previewAvatar} clothing={demoClothing} fit={demoFit} autoRotate={false} /></div>
        <div className="avatar-readout">
          <Readout label="Body shape" value={avatar?.measurements?.bodyShape || 'preview'} />
          <Readout label="Chest / Waist / Hips" value={`${values.chest} / ${values.waist} / ${values.hips}cm`} />
          <Readout label="Preference" value={values.fitPreference} />
        </div>
      </section>
    </div>
  );
}

function Wardrobe({ items, onSave, loading }) {
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave(form);
    event.currentTarget.reset();
  }

  return (
    <div className="split-layout wardrobe-layout">
      <section className="premium-panel form-panel">
        <div className="panel-heading">
          <span className="eyebrow"><ImagePlus size={16} /> Product intake</span>
          <h2>Add a garment</h2>
          <p>Paste a product link, upload an image, or add barcode metadata. The mock classifier structures the item for simulation.</p>
        </div>
        <form onSubmit={submit} className="studio-form">
          <label>Product title<input required name="title" placeholder="Oversized cotton hoodie" /></label>
          <div className="grid-2">
            <label>Brand<input name="brand" placeholder="Brand name" /></label>
            <label>Barcode / SKU<input name="barcode" placeholder="Optional" /></label>
          </div>
          <label>Product URL<input name="url" placeholder="https://store.com/product" /></label>
          <div className="grid-3">
            <label>Category<select name="category">{categories.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Material<select name="material">{materials.map((item) => <option key={item}>{item}</option>)}</select></label>
            <label>Intended fit<select name="intendedFit">{fits.map((item) => <option key={item}>{item}</option>)}</select></label>
          </div>
          <label>Notes<textarea name="notes" placeholder="Runs small, heavy fabric, cropped cut..." /></label>
          <FileBox name="image" label="Garment image" />
          <button className="primary-button full" disabled={loading}>{loading ? 'Adding...' : 'Add to wardrobe'}</button>
        </form>
      </section>
      <section className="premium-panel wardrobe-panel">
        <h3>Wardrobe library</h3>
        {items.length === 0 ? <EmptyState text="No garments yet. Add your first item." /> : <div className="garment-grid">{items.map((item) => <GarmentCard key={item.id} item={item} />)}</div>}
      </section>
    </div>
  );
}

function FittingRoom({ avatar, items, onGenerate, history, setPage }) {
  const [selectedId, setSelectedId] = useState(items[0]?.id || '');
  const [size, setSize] = useState('M');
  const [intent, setIntent] = useState('regular');
  const [active, setActive] = useState(history[0] || null);

  useEffect(() => {
    if (!selectedId && items[0]) setSelectedId(items[0].id);
  }, [items, selectedId]);

  const selected = items.find((item) => item.id === selectedId);
  const activeClothing = active?.clothing || selected || demoClothing;
  const activeFit = active?.fit || demoFit;
  const activeAvatar = active?.avatar?.measurements || avatar?.measurements || demoAvatar;

  async function run() {
    if (!avatar) return setPage('avatar');
    if (!selected) return setPage('wardrobe');
    const data = await onGenerate({ clothingId: selected.id, size, intent });
    setActive({ ...data.tryon, avatar: data.avatar, clothing: data.clothing });
  }

  return (
    <div className="fitting-layout">
      <section className="premium-panel fitting-control">
        <span className="eyebrow"><Boxes size={16} /> Simulation controls</span>
        <h2>3D Fitting Room</h2>
        {!avatar && <Warning text="Create an avatar first to use your own body measurements." action="Go to Avatar Studio" onClick={() => setPage('avatar')} />}
        {items.length === 0 && <Warning text="Add a garment before running a real try-on." action="Add garment" onClick={() => setPage('wardrobe')} />}
        <label>Garment<select value={selectedId} onChange={(e) => setSelectedId(e.target.value)}>{items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
        <div className="size-row">{sizes.map((item) => <button key={item} className={size === item ? 'selected' : ''} onClick={() => setSize(item)}>{item}</button>)}</div>
        <label>Fit intent<select value={intent} onChange={(e) => setIntent(e.target.value)}><option>snug</option><option>regular</option><option>relaxed</option><option>oversized</option></select></label>
        <button className="primary-button full" onClick={run}>Generate 3D fit check <Sparkles size={16} /></button>
        <FitResult fit={activeFit} />
      </section>
      <section className="premium-panel fitting-scene-panel">
        <div className="scene-toolbar">
          <div><strong>{activeClothing?.title || 'Preview garment'}</strong><span>{activeClothing?.analysis?.category} · {activeClothing?.analysis?.material}</span></div>
          <div className="render-badge">Template 3D renderer</div>
        </div>
        <div className="scene-shell fitting-scene"><AvatarScene avatar={activeAvatar} clothing={activeClothing} fit={activeFit} autoRotate /></div>
      </section>
      <section className="premium-panel session-panel">
        <h3>Session history</h3>
        {history.length === 0 ? <EmptyState text="No sessions yet." /> : <HistoryList history={history.slice(0, 8)} onPick={setActive} />}
      </section>
    </div>
  );
}

function Insights({ avatar, items, history }) {
  const mostCommon = history[0]?.fit?.recommendedSize || 'M';
  const riskAvg = history.length ? Math.round((history.reduce((sum, item) => sum + (item.fit?.returnRisk || 0), 0) / history.length) * 100) : 0;
  return (
    <div className="page-grid insights-grid">
      <section className="premium-panel wide-panel">
        <span className="eyebrow"><Gem size={16} /> Intelligence layer</span>
        <h2>Fit profile</h2>
        <p>This layer is deterministic in the MVP but structured like a replaceable AI service.</p>
        <div className="insight-cards">
          <BigMetric icon={Ruler} label="Body shape" value={avatar?.measurements?.bodyShape || 'Unknown'} detail={avatar ? `${avatar.measurements.height}cm · ${avatar.measurements.bmi} BMI index` : 'Avatar missing'} />
          <BigMetric icon={Shirt} label="Best current size" value={mostCommon} detail="Based on recent simulations" />
          <BigMetric icon={Activity} label="Average return risk" value={`${riskAvg}%`} detail="From generated sessions" />
        </div>
      </section>
      <section className="premium-panel">
        <h3>System modules</h3>
        <ModuleList />
      </section>
      <section className="premium-panel">
        <h3>Data readiness</h3>
        <Readiness avatar={avatar} items={items} history={history} />
      </section>
    </div>
  );
}

function AvatarScene({ avatar, clothing, fit, autoRotate = false }) {
  return (
    <Canvas camera={{ position: [0, 1.35, 4.6], fov: 36 }} dpr={[1, 1.8]} shadows>
      <color attach="background" args={["#070912"]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[3.5, 4, 3]} intensity={2.2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <pointLight position={[-3, 2.5, -2]} intensity={2.4} color="#8ac7ff" />
      <Suspense fallback={<Html center><div className="canvas-loader">Loading 3D</div></Html>}>
        <Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.08}>
          <AvatarModel avatar={avatar || demoAvatar} clothing={clothing || demoClothing} fit={fit || demoFit} />
        </Float>
        <Environment preset="city" />
        <ContactShadows opacity={0.35} scale={7} blur={2.4} far={2.8} position={[0, -1.18, 0]} />
      </Suspense>
      <OrbitControls enablePan={false} minDistance={3.1} maxDistance={7.2} autoRotate={autoRotate} autoRotateSpeed={0.7} target={[0, 0.45, 0]} />
    </Canvas>
  );
}

function AvatarModel({ avatar, clothing, fit }) {
  const m = avatar || demoAvatar;
  const heightScale = clamp((Number(m.height) || 175) / 175, 0.8, 1.25);
  const chestScale = clamp((Number(m.chest) || 96) / 96, 0.78, 1.32);
  const waistScale = clamp((Number(m.waist) || 80) / 80, 0.78, 1.35);
  const hipScale = clamp((Number(m.hips) || 98) / 98, 0.78, 1.35);
  const shoulderScale = clamp((Number(m.shoulders) || 44) / 44, 0.82, 1.28);
  const cat = clothing?.analysis?.category || 'hoodie';

  return (
    <group scale={[heightScale, heightScale, heightScale]} position={[0, -0.1, 0]}>
      <BodyMesh chestScale={chestScale} waistScale={waistScale} hipScale={hipScale} shoulderScale={shoulderScale} />
      <GarmentMesh category={cat} clothing={clothing} fit={fit} chestScale={chestScale} waistScale={waistScale} hipScale={hipScale} shoulderScale={shoulderScale} />
      <FitHeatmap fit={fit} />
    </group>
  );
}

function BodyMesh({ chestScale, waistScale, hipScale, shoulderScale }) {
  const skin = '#d7ad8a';
  const skinDark = '#b98463';
  return (
    <group>
      <mesh position={[0, 1.56, 0]} castShadow><sphereGeometry args={[0.22, 32, 32]} /><meshStandardMaterial color={skin} roughness={0.55} /></mesh>
      <mesh position={[0, 1.28, 0]} castShadow><capsuleGeometry args={[0.08, 0.15, 12, 24]} /><meshStandardMaterial color={skinDark} roughness={0.55} /></mesh>
      <mesh position={[0, 0.78, 0]} scale={[0.56 * chestScale, 0.83, 0.28]} castShadow><capsuleGeometry args={[0.46, 0.38, 20, 40]} /><meshStandardMaterial color={skin} roughness={0.62} /></mesh>
      <mesh position={[0, 0.35, 0]} scale={[0.48 * waistScale, 0.4, 0.22]} castShadow><capsuleGeometry args={[0.42, 0.2, 20, 32]} /><meshStandardMaterial color={skin} roughness={0.62} /></mesh>
      <mesh position={[0, 0.02, 0]} scale={[0.56 * hipScale, 0.28, 0.26]} castShadow><capsuleGeometry args={[0.42, 0.18, 20, 32]} /><meshStandardMaterial color={skin} roughness={0.62} /></mesh>
      <mesh position={[-0.52 * shoulderScale, 0.72, 0]} rotation={[0, 0, -0.22]} castShadow><capsuleGeometry args={[0.09, 0.86, 16, 24]} /><meshStandardMaterial color={skin} roughness={0.62} /></mesh>
      <mesh position={[0.52 * shoulderScale, 0.72, 0]} rotation={[0, 0, 0.22]} castShadow><capsuleGeometry args={[0.09, 0.86, 16, 24]} /><meshStandardMaterial color={skin} roughness={0.62} /></mesh>
      <mesh position={[-0.22 * hipScale, -0.63, 0]} castShadow><capsuleGeometry args={[0.12, 1.16, 16, 28]} /><meshStandardMaterial color={skin} roughness={0.65} /></mesh>
      <mesh position={[0.22 * hipScale, -0.63, 0]} castShadow><capsuleGeometry args={[0.12, 1.16, 16, 28]} /><meshStandardMaterial color={skin} roughness={0.65} /></mesh>
      <mesh position={[-0.22 * hipScale, -1.28, 0.05]} scale={[1.2, 0.18, 1.8]} castShadow><boxGeometry args={[0.26, 0.14, 0.48]} /><meshStandardMaterial color={skinDark} roughness={0.55} /></mesh>
      <mesh position={[0.22 * hipScale, -1.28, 0.05]} scale={[1.2, 0.18, 1.8]} castShadow><boxGeometry args={[0.26, 0.14, 0.48]} /><meshStandardMaterial color={skinDark} roughness={0.55} /></mesh>
    </group>
  );
}

function GarmentMesh({ category, clothing, fit, chestScale, waistScale, hipScale, shoulderScale }) {
  const scale = fit?.simulation?.garmentScale || { torso: 1, arms: 1, legs: 1, length: 1 };
  const material = clothing?.analysis?.material || 'cotton jersey';
  const color = garmentColor(category, material);
  const accent = garmentAccent(category, material);
  const roughness = material.includes('leather') ? 0.35 : material.includes('satin') ? 0.18 : 0.62;
  const metalness = material.includes('technical') ? 0.12 : 0.02;

  const mat = <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />;
  const accentMat = <meshStandardMaterial color={accent} roughness={0.45} metalness={0.08} />;

  if (category === 'dress') {
    return (
      <group>
        <mesh position={[0, 0.58, -0.01]} scale={[0.62 * chestScale * scale.torso, 0.64, 0.31]} castShadow>{/* bodice */}<capsuleGeometry args={[0.46, 0.22, 20, 40]} />{mat}</mesh>
        <mesh position={[0, -0.22, 0]} scale={[0.72 * hipScale * scale.torso, 0.98 * scale.length, 0.34]} rotation={[0, 0, Math.PI]} castShadow><coneGeometry args={[0.66, 1.2, 48, 1, true]} />{mat}</mesh>
        <SeamLines />
      </group>
    );
  }

  if (['jeans', 'trousers', 'shorts'].includes(category)) {
    const len = category === 'shorts' ? 0.45 : 1.15;
    const y = category === 'shorts' ? -0.25 : -0.62;
    return (
      <group>
        <mesh position={[0, 0.02, -0.005]} scale={[0.58 * hipScale, 0.22, 0.28]} castShadow><capsuleGeometry args={[0.42, 0.18, 18, 28]} />{mat}</mesh>
        <mesh position={[-0.22 * hipScale, y, 0]} scale={[1.02 * scale.legs, len, 1.05]} castShadow><capsuleGeometry args={[0.135, len * 0.62, 16, 30]} />{mat}</mesh>
        <mesh position={[0.22 * hipScale, y, 0]} scale={[1.02 * scale.legs, len, 1.05]} castShadow><capsuleGeometry args={[0.135, len * 0.62, 16, 30]} />{mat}</mesh>
        <mesh position={[0, 0.16, 0.27]} scale={[0.54 * hipScale, 0.04, 0.035]}>{accentMat}<boxGeometry args={[1, 1, 1]} /></mesh>
      </group>
    );
  }

  if (category === 'skirt') {
    return <mesh position={[0, -0.16, 0]} scale={[0.68 * hipScale, 0.62, 0.34]} rotation={[0, 0, Math.PI]} castShadow><coneGeometry args={[0.58, 0.72, 48, 1, true]} />{mat}</mesh>;
  }

  if (category === 'shoes') {
    return (
      <group>
        <mesh position={[-0.22 * hipScale, -1.3, 0.12]} scale={[1.35, 0.22, 2.1]} castShadow><boxGeometry args={[0.3, 0.14, 0.5]} />{mat}</mesh>
        <mesh position={[0.22 * hipScale, -1.3, 0.12]} scale={[1.35, 0.22, 2.1]} castShadow><boxGeometry args={[0.3, 0.14, 0.5]} />{mat}</mesh>
      </group>
    );
  }

  const outer = ['hoodie', 'jacket'].includes(category);
  const torsoY = outer ? 0.66 : 0.67;
  return (
    <group>
      <mesh position={[0, torsoY, -0.012]} scale={[0.64 * chestScale * scale.torso, 0.82 * scale.length, 0.34]} castShadow><capsuleGeometry args={[0.43, 0.34, 20, 40]} />{mat}</mesh>
      <mesh position={[0, 0.27, 0.28]} scale={[0.54 * waistScale * scale.torso, 0.05, 0.035]} castShadow><boxGeometry args={[1, 1, 1]} />{accentMat}</mesh>
      <mesh position={[-0.56 * shoulderScale, 0.64, -0.01]} rotation={[0, 0, -0.2]} scale={[1.05 * scale.arms, 1.04, 1.08]} castShadow><capsuleGeometry args={[0.12, 0.82, 16, 28]} />{mat}</mesh>
      <mesh position={[0.56 * shoulderScale, 0.64, -0.01]} rotation={[0, 0, 0.2]} scale={[1.05 * scale.arms, 1.04, 1.08]} castShadow><capsuleGeometry args={[0.12, 0.82, 16, 28]} />{mat}</mesh>
      {category === 'hoodie' && <mesh position={[0, 1.23, -0.13]} rotation={[0.35, 0, 0]} scale={[1, 0.86, 0.7]} castShadow><torusGeometry args={[0.25, 0.07, 18, 48, Math.PI * 1.35]} />{mat}</mesh>}
      {category === 'jacket' && <JacketDetails accentMat={accentMat} />}
      {category === 'shirt' && <ShirtDetails accentMat={accentMat} />}
    </group>
  );
}

function JacketDetails({ accentMat }) {
  return (
    <group>
      <mesh position={[-0.08, 0.68, 0.305]} rotation={[0, 0, -0.12]} scale={[0.035, 0.64, 0.025]}><boxGeometry args={[1, 1, 1]} />{accentMat}</mesh>
      <mesh position={[0.08, 0.68, 0.305]} rotation={[0, 0, 0.12]} scale={[0.035, 0.64, 0.025]}><boxGeometry args={[1, 1, 1]} />{accentMat}</mesh>
      <mesh position={[0, 0.36, 0.32]} scale={[0.018, 0.42, 0.02]}><boxGeometry args={[1, 1, 1]} />{accentMat}</mesh>
    </group>
  );
}

function ShirtDetails({ accentMat }) {
  return (
    <group>
      <mesh position={[0, 0.68, 0.315]} scale={[0.018, 0.62, 0.02]}><boxGeometry args={[1, 1, 1]} />{accentMat}</mesh>
      {[0.42, 0.56, 0.7, 0.84].map((y) => <mesh key={y} position={[0, y, 0.34]} scale={[0.025, 0.025, 0.018]}><sphereGeometry args={[1, 12, 12]} />{accentMat}</mesh>)}
    </group>
  );
}

function SeamLines() {
  return (
    <group>
      <mesh position={[0, 0.18, 0.32]} scale={[0.02, 1.0, 0.02]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="#f8f2e7" roughness={0.5} /></mesh>
    </group>
  );
}

function FitHeatmap({ fit }) {
  const zones = fit?.zones || [];
  const positions = { chest: [0, 0.86, 0.02], waist: [0, 0.36, 0.02], hips: [0, 0.04, 0.02], shoulders: [0, 1.02, 0.02], 'foot length': [0, -1.26, 0.05] };
  return (
    <group>
      {zones.map((zone) => {
        const pos = positions[zone.zone] || [0, 0.5, 0.02];
        const color = zoneColor(zone.status);
        const radius = zone.zone === 'shoulders' ? 0.72 : zone.zone === 'hips' ? 0.62 : zone.zone === 'waist' ? 0.48 : 0.57;
        return (
          <mesh key={zone.zone} position={pos} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[radius, 0.008 + zone.severity * 0.012, 12, 90]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.8} transparent opacity={0.72} />
          </mesh>
        );
      })}
    </group>
  );
}

function garmentColor(category, material) {
  if (category === 'jeans') return '#25395f';
  if (category === 'jacket') return '#1e2637';
  if (category === 'hoodie') return '#b8c7d9';
  if (category === 'dress') return '#7d5cff';
  if (category === 'shoes') return '#ece7dc';
  if (String(material).includes('leather')) return '#171717';
  if (String(material).includes('satin')) return '#b48aff';
  return '#f1efe8';
}

function garmentAccent(category, material) {
  if (category === 'jeans') return '#8ea0d0';
  if (String(material).includes('leather')) return '#444';
  return '#d6b46a';
}

function zoneColor(status) {
  if (status === 'tight') return '#ff3b5c';
  if (status === 'close') return '#ffb74a';
  if (status === 'relaxed') return '#56d6ff';
  if (status === 'oversized') return '#9b7cff';
  return '#49e69b';
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function Measurement({ name, label, unit, min, max, value, update }) {
  return (
    <label className="measurement">
      <span>{label}<b>{value}{unit}</b></span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => update(name, e.target.value)} />
      <input type="number" name={name} min={min} max={max} value={value} onChange={(e) => update(name, e.target.value)} />
    </label>
  );
}

function FileBox({ name, label }) {
  return (
    <label className="file-box">
      <UploadCloud size={22} />
      <span>{label}</span>
      <small>PNG / JPG</small>
      <input name={name} type="file" accept="image/*" />
    </label>
  );
}

function FitResult({ fit }) {
  if (!fit) return null;
  return (
    <div className="fit-result">
      <div className="fit-verdict">
        <span>{fit.verdict}</span>
        <strong>{Math.round((fit.confidence || 0) * 100)}%</strong>
      </div>
      <p>{fit.summary}</p>
      <div className="recommendation-row"><span>Recommended size</span><b>{fit.recommendedSize}</b></div>
      <div className="risk-meter"><span style={{ width: `${Math.round((fit.returnRisk || 0) * 100)}%` }} /></div>
      <small>Return risk estimate: {Math.round((fit.returnRisk || 0) * 100)}%</small>
      <div className="zone-list">{(fit.zones || []).map((zone) => <div key={zone.zone}><i style={{ background: zoneColor(zone.status) }} /> <span>{zone.zone}</span><b>{zone.status}</b></div>)}</div>
    </div>
  );
}

function HistoryList({ history, onPick }) {
  return (
    <div className="history-list">
      {history.map((item) => (
        <button key={item.id} onClick={() => onPick?.(item)}>
          <div><strong>{item.clothing?.title || 'Garment'}</strong><span>{item.fit?.summary}</span></div>
          <b>{item.fit?.recommendedSize || item.size}</b>
        </button>
      ))}
    </div>
  );
}

function GarmentCard({ item }) {
  return (
    <div className="garment-card">
      <div className="garment-image">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <Shirt size={40} />}</div>
      <div className="garment-info">
        <strong>{item.title}</strong>
        <span>{item.brand}</span>
        <div className="tag-row"><em>{item.analysis.category}</em><em>{item.analysis.material}</em><em>{item.analysis.intendedFit}</em></div>
      </div>
    </div>
  );
}

function Warning({ text, action, onClick }) {
  return <div className="warning"><span>{text}</span><button onClick={onClick}>{action}</button></div>;
}

function EmptyState({ text }) {
  return <div className="empty-state"><Sparkles size={20} /> {text}</div>;
}

function Stat({ value, label }) {
  return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;
}

function Metric({ label, value }) {
  return <div className="metric"><span>{label}</span><strong>{value}</strong></div>;
}

function BigMetric({ icon: Icon, label, value, detail }) {
  return <div className="big-metric"><Icon size={20} /><div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div></div>;
}

function Readout({ label, value }) {
  return <div className="readout"><span>{label}</span><strong>{value}</strong></div>;
}

function ModuleList() {
  const modules = [
    ['Body Estimation', 'Measurement ratios + confidence map'],
    ['Garment Classifier', 'Category, material, fit intent'],
    ['Fit Recommender', 'Zone-by-zone ease analysis'],
    ['3D Renderer', 'Template garments + heatmap rings'],
    ['Future AI Slot', 'Replace deterministic modules later']
  ];
  return <div className="module-list">{modules.map(([name, desc]) => <div key={name}><Check size={16} /><div><strong>{name}</strong><span>{desc}</span></div></div>)}</div>;
}

function Readiness({ avatar, items, history }) {
  const rows = [
    ['Avatar profile', Boolean(avatar)],
    ['At least 1 garment', items.length > 0],
    ['Try-on history', history.length > 0],
    ['Measurement confidence', Boolean(avatar?.measurements?.confidence)],
    ['Visual render path', true]
  ];
  return <div className="readiness">{rows.map(([label, ok]) => <div key={label}><span>{label}</span><b className={ok ? 'ok' : 'no'}>{ok ? 'Ready' : 'Missing'}</b></div>)}</div>;
}

function Toast({ message }) {
  return <motion.div className="toast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>{message}</motion.div>;
}

export default App;
