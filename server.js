const express = require('express');
const cors = require('cors');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'tryfit-dev-secret-change-this-on-railway';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function id(prefix) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 18)}`;
}

function now() {
  return new Date().toISOString();
}

function emptyDb() {
  return {
    users: [],
    avatars: [],
    clothing: [],
    tryons: [],
    outfits: []
  };
}

function readDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(emptyDb(), null, 2));
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (error) {
    console.error('DB read failed:', error);
    return emptyDb();
  }
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 7 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new Error('Only image uploads are supported.'));
    cb(null, true);
  }
});

app.use(cors());
app.use(express.json({ limit: '8mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

function publicFileUrl(req, file) {
  if (!file) return null;
  return `/uploads/${file.filename}`;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function signUser(user) {
  return jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '30d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing auth token' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const db = readDb();
    const user = db.users.find((item) => item.id === payload.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid auth token' });
  }
}

function numberOr(value, fallback) {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : fallback;
}

const SIZE_INDEX = { XXS: 0, XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6, XXXL: 7 };
const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

function categoryFromText(text) {
  const t = String(text || '').toLowerCase();
  if (/hoodie|sweatshirt|pullover/.test(t)) return 'hoodie';
  if (/jacket|coat|parka|bomber|blazer/.test(t)) return 'jacket';
  if (/jeans|denim/.test(t)) return 'jeans';
  if (/trouser|pants|chino|cargo/.test(t)) return 'trousers';
  if (/dress|gown/.test(t)) return 'dress';
  if (/skirt/.test(t)) return 'skirt';
  if (/shorts/.test(t)) return 'shorts';
  if (/shoe|sneaker|trainer|boot/.test(t)) return 'shoes';
  if (/shirt|button/.test(t)) return 'shirt';
  if (/tee|t-shirt|tshirt/.test(t)) return 'tshirt';
  return 'top';
}

function materialFromText(text) {
  const t = String(text || '').toLowerCase();
  if (/denim|jean/.test(t)) return 'denim';
  if (/leather|suede/.test(t)) return 'leather';
  if (/wool|cashmere/.test(t)) return 'wool';
  if (/silk|satin/.test(t)) return 'satin';
  if (/nylon|polyester|technical|shell/.test(t)) return 'technical nylon';
  if (/linen/.test(t)) return 'linen';
  if (/cotton|jersey|fleece|hoodie|tee|t-shirt/.test(t)) return 'cotton jersey';
  return 'structured cotton blend';
}

function fitFromText(text) {
  const t = String(text || '').toLowerCase();
  if (/oversized|baggy|wide/.test(t)) return 'oversized';
  if (/slim|skinny|tailored|fitted/.test(t)) return 'slim';
  if (/relaxed|loose/.test(t)) return 'relaxed';
  return 'regular';
}

function fabricProperties(material) {
  const key = String(material || '').toLowerCase();
  if (key.includes('denim')) return { stretch: 0.18, stiffness: 0.78, drape: 'structured', weight: 'medium-heavy' };
  if (key.includes('leather')) return { stretch: 0.08, stiffness: 0.9, drape: 'rigid', weight: 'heavy' };
  if (key.includes('satin') || key.includes('silk')) return { stretch: 0.12, stiffness: 0.22, drape: 'fluid', weight: 'light' };
  if (key.includes('wool')) return { stretch: 0.22, stiffness: 0.48, drape: 'soft structured', weight: 'medium' };
  if (key.includes('nylon')) return { stretch: 0.2, stiffness: 0.55, drape: 'technical', weight: 'light' };
  if (key.includes('jersey') || key.includes('cotton')) return { stretch: 0.32, stiffness: 0.34, drape: 'soft', weight: 'medium' };
  return { stretch: 0.2, stiffness: 0.45, drape: 'balanced', weight: 'medium' };
}

function estimateAvatar(measurements) {
  const height = numberOr(measurements.height, 175);
  const weight = numberOr(measurements.weight, Math.round((height - 100) * 0.9));
  const chest = numberOr(measurements.chest, Math.round(height * 0.535));
  const waist = numberOr(measurements.waist, Math.round(height * 0.455));
  const hips = numberOr(measurements.hips, Math.round(height * 0.545));
  const shoulders = numberOr(measurements.shoulders, Math.round(height * 0.255));
  const inseam = numberOr(measurements.inseam, Math.round(height * 0.455));
  const arm = numberOr(measurements.arm, Math.round(height * 0.34));
  const torso = numberOr(measurements.torso, Math.round(height * 0.31));
  const posture = measurements.posture || 'neutral';
  const fitPreference = measurements.fitPreference || 'regular';

  const bmi = weight / Math.pow(height / 100, 2);
  let bodyShape = 'balanced';
  if (shoulders > hips * 0.49 && chest > hips * 0.95) bodyShape = 'athletic';
  if (hips > chest * 1.08) bodyShape = 'lower-body dominant';
  if (waist > chest * 0.92) bodyShape = 'soft midsection';
  if (bmi < 20) bodyShape = 'lean';

  return {
    height,
    weight,
    chest,
    waist,
    hips,
    shoulders,
    inseam,
    arm,
    torso,
    posture,
    fitPreference,
    bmi: Number(bmi.toFixed(1)),
    bodyShape,
    confidence: {
      height: measurements.height ? 0.96 : 0.72,
      chest: measurements.chest ? 0.9 : 0.58,
      waist: measurements.waist ? 0.9 : 0.58,
      hips: measurements.hips ? 0.9 : 0.58,
      shoulders: measurements.shoulders ? 0.84 : 0.55,
      inseam: measurements.inseam ? 0.84 : 0.52
    }
  };
}

function classifyClothing(payload, file) {
  const text = [payload.title, payload.url, payload.barcode, payload.notes, payload.material, file?.originalname].filter(Boolean).join(' ');
  const category = payload.category && payload.category !== 'auto' ? payload.category : categoryFromText(text);
  const material = payload.material && payload.material !== 'auto' ? payload.material : materialFromText(text);
  const intendedFit = payload.intendedFit && payload.intendedFit !== 'auto' ? payload.intendedFit : fitFromText(text);
  const fabric = fabricProperties(material);
  return {
    category,
    material,
    intendedFit,
    fabric,
    confidence: Math.min(0.95, 0.62 + (payload.title ? 0.12 : 0) + (payload.material && payload.material !== 'auto' ? 0.12 : 0) + (file ? 0.08 : 0)),
    attributes: attributesForCategory(category, intendedFit)
  };
}

function attributesForCategory(category, intendedFit) {
  const base = {
    sleeve: ['hoodie', 'jacket', 'shirt', 'top'].includes(category) ? 'long' : 'none',
    closure: category === 'jacket' || category === 'shirt' ? 'front' : 'none',
    layer: ['jacket', 'hoodie'].includes(category) ? 'outer' : 'base',
    silhouette: intendedFit
  };
  if (category === 'jeans' || category === 'trousers') return { ...base, rise: 'mid', leg: intendedFit === 'oversized' ? 'wide' : 'straight' };
  if (category === 'dress') return { ...base, length: 'knee-to-midi', skirt: 'a-line' };
  if (category === 'shoes') return { ...base, type: 'footwear' };
  return base;
}

function baseGarmentMeasurements(category, size, intendedFit) {
  const index = SIZE_INDEX[size] ?? 3;
  const fitEase = intendedFit === 'oversized' ? 10 : intendedFit === 'relaxed' ? 6 : intendedFit === 'slim' ? -2 : 3;
  const topBase = {
    chest: 86 + index * 6 + fitEase,
    waist: 78 + index * 5 + fitEase,
    hips: 88 + index * 5 + fitEase,
    shoulders: 38 + index * 2.1 + Math.max(0, fitEase * 0.2),
    length: 62 + index * 1.5 + Math.max(0, fitEase * 0.4),
    sleeve: 59 + index * 1.2
  };
  if (['hoodie', 'jacket', 'shirt', 'tshirt', 'top'].includes(category)) return topBase;
  if (category === 'dress') {
    return {
      chest: 84 + index * 6 + fitEase,
      waist: 68 + index * 5 + fitEase,
      hips: 90 + index * 6 + fitEase,
      shoulders: 36 + index * 1.8,
      length: 92 + index * 2.5
    };
  }
  if (['jeans', 'trousers', 'shorts', 'skirt'].includes(category)) {
    return {
      waist: 66 + index * 6 + fitEase,
      hips: 88 + index * 6 + fitEase,
      thigh: 52 + index * 3 + Math.max(0, fitEase * 0.35),
      inseam: category === 'shorts' ? 22 + index : 72 + index * 1.4,
      rise: 26 + index * 0.5
    };
  }
  if (category === 'shoes') return { shoeLength: 24 + index * 0.55 };
  return topBase;
}

function analyzeZone(zone, bodyValue, garmentValue, materialStretch, intendedFit, userIntent) {
  if (!bodyValue || !garmentValue) return { zone, status: 'unknown', delta: null, severity: 0, message: 'Not enough data.' };
  const ease = garmentValue - bodyValue;
  const stretchAllowance = materialStretch * 8;
  let minEase = 2;
  let idealEase = 5;
  if (['waist'].includes(zone)) { minEase = 1; idealEase = 4; }
  if (['hips'].includes(zone)) { minEase = 2; idealEase = 5; }
  if (['shoulders'].includes(zone)) { minEase = 0; idealEase = 2.2; }
  if (intendedFit === 'slim' || userIntent === 'snug') { minEase -= 1.5; idealEase -= 2; }
  if (intendedFit === 'relaxed' || userIntent === 'relaxed') { minEase += 2; idealEase += 3; }
  if (intendedFit === 'oversized' || userIntent === 'oversized') { minEase += 5; idealEase += 8; }

  const effectiveEase = ease + stretchAllowance;
  let status = 'good';
  let severity = 0.1;
  let message = 'Balanced fit.';
  if (effectiveEase < minEase - 3) {
    status = 'tight';
    severity = Math.min(1, Math.abs(effectiveEase - minEase) / 10 + 0.35);
    message = `Likely tight at ${zone}.`;
  } else if (effectiveEase < minEase) {
    status = 'close';
    severity = 0.46;
    message = `Close fit at ${zone}.`;
  } else if (ease > idealEase + 14) {
    status = 'oversized';
    severity = 0.35;
    message = `Very roomy at ${zone}.`;
  } else if (ease > idealEase + 7) {
    status = 'relaxed';
    severity = 0.22;
    message = `Relaxed at ${zone}.`;
  }
  return { zone, status, delta: Number(ease.toFixed(1)), severity: Number(severity.toFixed(2)), message };
}

function fitRecommendation(avatar, clothing, selectedSize, userIntent) {
  const size = selectedSize || 'M';
  const gm = baseGarmentMeasurements(clothing.analysis.category, size, clothing.analysis.intendedFit);
  const stretch = clothing.analysis.fabric.stretch || 0.2;
  const zones = [];
  const category = clothing.analysis.category;

  if (['hoodie', 'jacket', 'shirt', 'tshirt', 'top', 'dress'].includes(category)) {
    zones.push(analyzeZone('chest', avatar.chest, gm.chest, stretch, clothing.analysis.intendedFit, userIntent));
    zones.push(analyzeZone('waist', avatar.waist, gm.waist, stretch, clothing.analysis.intendedFit, userIntent));
    zones.push(analyzeZone('shoulders', avatar.shoulders, gm.shoulders, stretch, clothing.analysis.intendedFit, userIntent));
    if (category === 'dress') zones.push(analyzeZone('hips', avatar.hips, gm.hips, stretch, clothing.analysis.intendedFit, userIntent));
  }
  if (['jeans', 'trousers', 'shorts', 'skirt'].includes(category)) {
    zones.push(analyzeZone('waist', avatar.waist, gm.waist, stretch, clothing.analysis.intendedFit, userIntent));
    zones.push(analyzeZone('hips', avatar.hips, gm.hips, stretch, clothing.analysis.intendedFit, userIntent));
  }
  if (category === 'shoes') {
    zones.push({ zone: 'foot length', status: 'estimated', delta: null, severity: 0.28, message: 'Footwear fit is estimated. Add foot length later for stronger results.' });
  }

  const tightZones = zones.filter((z) => z.status === 'tight');
  const closeZones = zones.filter((z) => z.status === 'close');
  const roomyZones = zones.filter((z) => ['relaxed', 'oversized'].includes(z.status));
  const avgSeverity = zones.length ? zones.reduce((sum, z) => sum + (z.severity || 0), 0) / zones.length : 0.35;
  const returnRisk = Math.min(0.92, Math.max(0.08, avgSeverity + tightZones.length * 0.18 + closeZones.length * 0.08));

  let verdict = 'Strong match';
  if (tightZones.length) verdict = 'Size up recommended';
  else if (closeZones.length) verdict = 'Close fit';
  else if (roomyZones.length >= 2 && userIntent !== 'oversized') verdict = 'Relaxed / oversized';

  const currentIndex = SIZE_INDEX[size] ?? 3;
  let recommendedSize = size;
  if (tightZones.length && currentIndex < SIZES.length) recommendedSize = SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(size) + 1))] || size;
  if (!tightZones.length && roomyZones.length >= 3 && userIntent === 'snug') recommendedSize = SIZES[Math.max(0, SIZES.indexOf(size) - 1)] || size;

  const confidenceSources = Object.values(avatar.confidence || {});
  const avatarConfidence = confidenceSources.length ? confidenceSources.reduce((a, b) => a + b, 0) / confidenceSources.length : 0.66;
  const confidence = Math.max(0.4, Math.min(0.96, avatarConfidence * 0.62 + clothing.analysis.confidence * 0.28 + 0.1 - returnRisk * 0.12));

  return {
    selectedSize: size,
    recommendedSize,
    verdict,
    confidence: Number(confidence.toFixed(2)),
    returnRisk: Number(returnRisk.toFixed(2)),
    garmentMeasurements: gm,
    zones,
    summary: buildFitSummary(verdict, zones, recommendedSize, size),
    simulation: {
      mode: '3D template approximation',
      garmentScale: buildGarmentScale(category, zones, clothing.analysis.intendedFit),
      heatmap: zones.map((z) => ({ zone: z.zone, status: z.status, severity: z.severity }))
    }
  };
}

function buildGarmentScale(category, zones, intendedFit) {
  const isOuter = ['hoodie', 'jacket'].includes(category);
  const tight = zones.some((z) => z.status === 'tight');
  const relaxed = zones.filter((z) => ['relaxed', 'oversized'].includes(z.status)).length;
  return {
    torso: tight ? 0.94 : relaxed >= 2 ? 1.1 : isOuter ? 1.05 : 1,
    arms: intendedFit === 'oversized' ? 1.1 : 1,
    legs: intendedFit === 'oversized' ? 1.08 : 1,
    length: intendedFit === 'oversized' ? 1.08 : 1
  };
}

function buildFitSummary(verdict, zones, recommendedSize, selectedSize) {
  const risk = zones.filter((z) => ['tight', 'close'].includes(z.status)).map((z) => z.zone);
  if (recommendedSize !== selectedSize) return `${verdict}. Try ${recommendedSize}; risk areas: ${risk.join(', ') || 'general fit'}.`;
  if (risk.length) return `${verdict}. Watch ${risk.join(', ')}.`;
  return `${verdict}. Selected size looks consistent with the intended cut.`;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'tryfit-premium-3d', time: now() });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
    const db = readDb();
    const normalizedEmail = String(email).toLowerCase().trim();
    if (db.users.some((user) => user.email === normalizedEmail)) return res.status(409).json({ error: 'Email already registered.' });
    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = { id: id('usr'), name: name || 'TryFit User', email: normalizedEmail, passwordHash, createdAt: now(), updatedAt: now() };
    db.users.push(user);
    writeDb(db);
    res.json({ token: signUser(user), user: sanitizeUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not register user.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const db = readDb();
    const user = db.users.find((item) => item.email === String(email || '').toLowerCase().trim());
    if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
    const ok = await bcrypt.compare(String(password || ''), user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials.' });
    res.json({ token: signUser(user), user: sanitizeUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not login.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

app.get('/api/avatar', requireAuth, (req, res) => {
  const db = readDb();
  const avatar = db.avatars.find((item) => item.userId === req.user.id) || null;
  res.json({ avatar });
});

app.post('/api/avatar', requireAuth, upload.fields([
  { name: 'selfie', maxCount: 1 },
  { name: 'front', maxCount: 1 },
  { name: 'side', maxCount: 1 }
]), (req, res) => {
  try {
    const db = readDb();
    const measurements = {
      height: req.body.height,
      weight: req.body.weight,
      chest: req.body.chest,
      waist: req.body.waist,
      hips: req.body.hips,
      shoulders: req.body.shoulders,
      inseam: req.body.inseam,
      arm: req.body.arm,
      torso: req.body.torso,
      posture: req.body.posture,
      fitPreference: req.body.fitPreference
    };
    const estimated = estimateAvatar(measurements);
    const files = req.files || {};
    const images = {
      selfie: publicFileUrl(req, files.selfie?.[0]),
      front: publicFileUrl(req, files.front?.[0]),
      side: publicFileUrl(req, files.side?.[0])
    };
    const existingIndex = db.avatars.findIndex((item) => item.userId === req.user.id);
    const avatar = {
      id: existingIndex >= 0 ? db.avatars[existingIndex].id : id('avt'),
      userId: req.user.id,
      displayName: req.body.displayName || req.user.name,
      measurements: estimated,
      images: {
        ...(existingIndex >= 0 ? db.avatars[existingIndex].images : {}),
        ...Object.fromEntries(Object.entries(images).filter(([, value]) => Boolean(value)))
      },
      scanMode: req.body.scanMode || 'manual-plus-images',
      privacyMode: req.body.privacyMode || 'private-body-model',
      updatedAt: now(),
      createdAt: existingIndex >= 0 ? db.avatars[existingIndex].createdAt : now()
    };
    if (existingIndex >= 0) db.avatars[existingIndex] = avatar;
    else db.avatars.push(avatar);
    writeDb(db);
    res.json({ avatar });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save avatar.' });
  }
});

app.get('/api/clothing', requireAuth, (req, res) => {
  const db = readDb();
  const items = db.clothing.filter((item) => item.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ items });
});

app.post('/api/clothing', requireAuth, upload.single('image'), (req, res) => {
  try {
    const db = readDb();
    const analysis = classifyClothing(req.body || {}, req.file);
    const item = {
      id: id('clo'),
      userId: req.user.id,
      title: req.body.title || 'Untitled garment',
      brand: req.body.brand || 'Unknown brand',
      url: req.body.url || '',
      barcode: req.body.barcode || '',
      notes: req.body.notes || '',
      imageUrl: publicFileUrl(req, req.file),
      analysis,
      sizes: SIZES,
      createdAt: now(),
      updatedAt: now()
    };
    db.clothing.push(item);
    writeDb(db);
    res.json({ item });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not save clothing item.' });
  }
});

app.delete('/api/clothing/:id', requireAuth, (req, res) => {
  const db = readDb();
  const before = db.clothing.length;
  db.clothing = db.clothing.filter((item) => !(item.id === req.params.id && item.userId === req.user.id));
  writeDb(db);
  res.json({ deleted: before !== db.clothing.length });
});

app.post('/api/tryon', requireAuth, (req, res) => {
  try {
    const { clothingId, size = 'M', intent = 'regular' } = req.body || {};
    const db = readDb();
    const avatar = db.avatars.find((item) => item.userId === req.user.id);
    if (!avatar) return res.status(400).json({ error: 'Create an avatar before generating a try-on.' });
    const clothing = db.clothing.find((item) => item.id === clothingId && item.userId === req.user.id);
    if (!clothing) return res.status(404).json({ error: 'Clothing item not found.' });
    const fit = fitRecommendation(avatar.measurements, clothing, size, intent);
    const tryon = {
      id: id('try'),
      userId: req.user.id,
      avatarId: avatar.id,
      clothingId: clothing.id,
      size,
      intent,
      fit,
      createdAt: now()
    };
    db.tryons.push(tryon);
    writeDb(db);
    res.json({ tryon, avatar, clothing });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not generate try-on.' });
  }
});

app.get('/api/tryon/history', requireAuth, (req, res) => {
  const db = readDb();
  const history = db.tryons
    .filter((item) => item.userId === req.user.id)
    .slice(-20)
    .reverse()
    .map((tryon) => ({
      ...tryon,
      clothing: db.clothing.find((item) => item.id === tryon.clothingId) || null,
      avatar: db.avatars.find((item) => item.id === tryon.avatarId) || null
    }));
  res.json({ history });
});

app.post('/api/outfits', requireAuth, (req, res) => {
  const db = readDb();
  const outfit = { id: id('out'), userId: req.user.id, name: req.body.name || 'Saved outfit', itemIds: req.body.itemIds || [], notes: req.body.notes || '', createdAt: now() };
  db.outfits.push(outfit);
  writeDb(db);
  res.json({ outfit });
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.type('html').send('<h1>TryFit API is running.</h1><p>Run npm run build before starting the production server.</p>');
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`TryFit Premium 3D running on port ${PORT}`);
});
