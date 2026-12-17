'use strict';
/* Storage layer.
   - With DATABASE_URL set (e.g. Replit production PostgreSQL), everything – content, orders, messages,
     subscribers, SEO files, admin credentials, revisions AND uploaded images – is stored in PostgreSQL.
     The local disk is only used as a fast cache for image files.
   - Without DATABASE_URL, everything is stored as files in DATA_DIR (default ./storage). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'storage'));
const DIRS = {
  uploads: path.join(DATA_DIR, 'uploads'),
  root: path.join(DATA_DIR, 'root-files'),
  legacy: path.join(DATA_DIR, 'legacy')
};
const KEYS = ['content', 'messages', 'subscribers', 'orders', 'files', 'admin', 'revisions'];
const F = Object.fromEntries(KEYS.map(k => [k, path.join(DATA_DIR, (k === 'files' ? 'seo-files' : k) + '.json')]));
const DEFAULTS = { messages: [], subscribers: [], orders: [], revisions: [], files: { robots: '', llms: '', sitemapMode: 'auto', sitemapCustom: '' } };

const USE_PG = !!process.env.DATABASE_URL;
let pool = null;
const cache = {};
const stamps = {};
let lastSync = 0;

function readJSON(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; } }
function writeJSON(file, data) { const tmp = file + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data, null, 2)); fs.renameSync(tmp, file); }

/* ---------- content normalisation (fields added in later versions) ---------- */
const STORE_DEFAULTS = {
  enabled: true, currency: 'JOD', minOrder: 0, freeDeliveryOver: 30,
  zones: [{ name: 'Amman', fee: 2 }, { name: 'Zarqa & Russeifa', fee: 3 }, { name: 'Irbid', fee: 4 }, { name: 'Other governorates', fee: 5 }],
  payments: { cod: true, cliq: true, cliqAlias: 'ATHENADS', cliqNote: 'Send the total by CliQ to our alias and share the receipt on WhatsApp.' },
  orderNote: 'Our team confirms every order by phone or WhatsApp before delivery.',
  notifyWebhook: ''
};
// Old WordPress image links (https://athena-ds.com/wp-content/uploads/…) become site-relative,
// so they are served by this server (see the /wp-content/uploads route) on any domain.
const LEGACY_RE = /^https?:\/\/(www\.)?athena-ds\.com(\/wp-content\/uploads\/)/i;
function fixUrls(o) {
  if (!o || typeof o !== 'object') return;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (typeof v === 'string' && LEGACY_RE.test(v)) o[k] = v.replace(LEGACY_RE, '$2');
    else if (v && typeof v === 'object') fixUrls(v);
  }
}
function normalize(c) {
  if (!c) return c;
  c.settings.store = Object.assign({}, STORE_DEFAULTS, c.settings.store || {});
  c.settings.store.payments = Object.assign({}, STORE_DEFAULTS.payments, (c.settings.store || {}).payments || {});
  (c.products || []).forEach(p => {
    if (p.priceValue === undefined) { const n = parseFloat(String(p.price || '').replace(/[^0-9.]/g, '')); p.priceValue = n > 0 ? n : 0; }
    delete p.price;
    if (p.purchasable === undefined) p.purchasable = p.priceValue > 0;
    if (p.inStock === undefined) p.inStock = true;
    if (!Array.isArray(p.variants)) p.variants = [];
    if (!p.imageFit) p.imageFit = 'cover';
  });
  fixUrls(c);
  return c;
}

/* ---------- persistence ---------- */
const queues = {};
function persist(key) {
  const run = async () => {
    const data = cache[key];
    if (USE_PG) {
      const r = await pool.query('INSERT INTO ads_kv (key, value, updated_at) VALUES ($1, $2::jsonb, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now() RETURNING updated_at', [key, JSON.stringify(data)]);
      stamps[key] = r.rows[0].updated_at.getTime();
    } else writeJSON(F[key], data);
  };
  queues[key] = (queues[key] || Promise.resolve()).then(run, run);
  return queues[key].catch(e => { console.error(`[store] could not save "${key}":`, e.message); throw e; });
}

async function init() {
  Object.values(DIRS).concat([DATA_DIR]).forEach(d => fs.mkdirSync(d, { recursive: true }));
  if (USE_PG) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    await pool.query(`CREATE TABLE IF NOT EXISTS ads_kv (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`);
    await pool.query(`CREATE TABLE IF NOT EXISTS ads_files (bucket text NOT NULL, name text NOT NULL, mime text, data bytea NOT NULL, size integer NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (bucket, name))`);
    const r = await pool.query('SELECT key, value, updated_at FROM ads_kv');
    r.rows.forEach(row => { cache[row.key] = row.value; stamps[row.key] = row.updated_at.getTime(); });
    // one-time migration: anything that was stored as files before moves into the database
    for (const k of KEYS) if (!(k in cache)) { const local = readJSON(F[k], null); if (local != null) { cache[k] = local; await persist(k); console.log(`[store] migrated ${k} from disk to PostgreSQL`); } }
    const have = new Set((await pool.query('SELECT bucket, name FROM ads_files')).rows.map(x => x.bucket + '/' + x.name));
    for (const b of ['uploads', 'root']) for (const n of listDisk(b)) if (!have.has(b + '/' + n)) { await saveFile(b, n, fs.readFileSync(path.join(DIRS[b], n))); console.log(`[store] migrated file ${b}/${n}`); }
    console.log('[store] using PostgreSQL (DATABASE_URL)');
  } else {
    for (const k of KEYS) { const local = readJSON(F[k], null); if (local != null) cache[k] = local; }
  }
  if (!cache.content) {
    const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'seed', 'content.json'), 'utf8'));
    seed.updatedAt = new Date().toISOString();
    cache.content = seed; await persist('content');
  }
  normalize(cache.content);
  for (const k of Object.keys(DEFAULTS)) if (!cache[k]) { cache[k] = JSON.parse(JSON.stringify(DEFAULTS[k])); await persist(k); }
  adminConfig();
  lastSync = Date.now();
}

/* Several server instances (autoscale) may share one database: pick up changes made elsewhere. */
async function sync(force) {
  if (!USE_PG || (!force && Date.now() - lastSync < 8000)) return;
  lastSync = Date.now();
  try {
    const r = await pool.query('SELECT key, updated_at FROM ads_kv');
    const changed = r.rows.filter(x => x.updated_at.getTime() !== stamps[x.key]).map(x => x.key);
    if (changed.length) {
      const v = await pool.query('SELECT key, value, updated_at FROM ads_kv WHERE key = ANY($1)', [changed]);
      v.rows.forEach(row => { cache[row.key] = row.key === 'content' ? normalize(row.value) : row.value; stamps[row.key] = row.updated_at.getTime(); });
    }
  } catch (e) { console.error('[store] sync failed:', e.message); }
}
async function fresh(key) { // always-current read for data that changes often (orders, messages)
  if (!USE_PG) return get(key);
  const r = await pool.query('SELECT value, updated_at FROM ads_kv WHERE key = $1', [key]);
  if (r.rows[0]) { cache[key] = r.rows[0].value; stamps[key] = r.rows[0].updated_at.getTime(); }
  return get(key);
}

const getContent = () => cache.content;
async function saveContent(next) {
  const prev = cache.content;
  if (prev) {
    const revs = cache.revisions || [];
    revs.unshift({ name: 'content-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json', content: prev });
    cache.revisions = revs.slice(0, 20); persist('revisions').catch(() => {});
  }
  normalize(next);
  next.updatedAt = new Date().toISOString();
  cache.content = next;
  await persist('content');
  return next;
}
const listRevisions = () => (cache.revisions || []).map(r => ({ name: r.name, size: JSON.stringify(r.content).length }));
const readRevision = name => { const r = (cache.revisions || []).find(x => x.name === name); return r ? JSON.parse(JSON.stringify(r.content)) : null; };
const get = key => { if (cache[key] == null) cache[key] = JSON.parse(JSON.stringify(DEFAULTS[key] || [])); return cache[key]; };
const set = (key, data) => { cache[key] = data; return persist(key); };

/* ---------- files (uploads, root verification files, legacy WordPress images) ---------- */
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.html': 'text/html', '.txt': 'text/plain', '.xml': 'application/xml', '.json': 'application/json' };
const diskPath = (bucket, name) => { const p = path.normalize(path.join(DIRS[bucket], name)); return p.startsWith(DIRS[bucket] + path.sep) ? p : null; };
function listDisk(bucket) { try { return fs.readdirSync(DIRS[bucket]).filter(f => !f.startsWith('.') && fs.statSync(path.join(DIRS[bucket], f)).isFile()); } catch (e) { return []; } }
async function saveFile(bucket, name, data) {
  const p = diskPath(bucket, name); if (!p) throw new Error('Bad file name');
  if (USE_PG) await pool.query('INSERT INTO ads_files (bucket, name, mime, data, size, updated_at) VALUES ($1,$2,$3,$4,$5,now()) ON CONFLICT (bucket, name) DO UPDATE SET mime = EXCLUDED.mime, data = EXCLUDED.data, size = EXCLUDED.size, updated_at = now()', [bucket, name, MIME[path.extname(name).toLowerCase()] || 'application/octet-stream', data, data.length]);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data);
}
async function deleteFile(bucket, name) {
  const p = diskPath(bucket, name); if (!p) return false;
  let found = false;
  if (fs.existsSync(p)) { fs.unlinkSync(p); found = true; }
  if (USE_PG) { const r = await pool.query('DELETE FROM ads_files WHERE bucket = $1 AND name = $2', [bucket, name]); found = found || r.rowCount > 0; }
  return found;
}
async function fileExists(bucket, name) {
  const p = diskPath(bucket, name); if (!p) return false;
  if (fs.existsSync(p)) return true;
  if (!USE_PG) return false;
  return (await pool.query('SELECT 1 FROM ads_files WHERE bucket = $1 AND name = $2', [bucket, name])).rowCount > 0;
}
async function listFiles(bucket) {
  if (USE_PG) {
    const r = await pool.query('SELECT name, size, extract(epoch from updated_at)*1000 AS mtime FROM ads_files WHERE bucket = $1', [bucket]);
    return r.rows.map(x => ({ name: x.name, size: x.size, mtime: Number(x.mtime) }));
  }
  return listDisk(bucket).map(n => { const st = fs.statSync(path.join(DIRS[bucket], n)); return { name: n, size: st.size, mtime: st.mtimeMs }; });
}
/* Local disk path for a stored file, pulling it from the database into the disk cache when needed. */
async function filePath(bucket, name) {
  const p = diskPath(bucket, name); if (!p) return null;
  if (fs.existsSync(p)) return p;
  if (!USE_PG) return null;
  const r = await pool.query('SELECT data FROM ads_files WHERE bucket = $1 AND name = $2', [bucket, name]);
  if (!r.rows[0]) return null;
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, r.rows[0].data);
  return p;
}

/* ---------- admin credentials ---------- */
function hashPassword(pw, salt) { return crypto.scryptSync(String(pw), salt, 64).toString('hex'); }
function adminConfig() {
  let a = cache.admin;
  if (!a) {
    const salt = crypto.randomBytes(16).toString('hex');
    let initial = null;
    a = { salt, hash: null, secret: crypto.randomBytes(32).toString('hex') };
    if (!process.env.ADMIN_PASSWORD) { initial = crypto.randomBytes(9).toString('base64url'); a.hash = hashPassword(initial, salt); }
    cache.admin = a; persist('admin').catch(() => {});
    if (initial) {
      console.log('\n================ ATHENA ADMIN ================');
      console.log(' First run – an admin password was generated:');
      console.log('   ' + initial);
      console.log(' Log in at /admin and change it, or set the');
      console.log(' ADMIN_PASSWORD secret/environment variable.');
      console.log('==============================================\n');
    }
  }
  return a;
}
function checkPassword(pw) {
  if (process.env.ADMIN_PASSWORD) {
    const a = Buffer.from(String(pw)), b = Buffer.from(process.env.ADMIN_PASSWORD);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const a = adminConfig();
  if (!a.hash) return false;
  return crypto.timingSafeEqual(Buffer.from(hashPassword(pw, a.salt), 'hex'), Buffer.from(a.hash, 'hex'));
}
async function setPassword(pw) {
  const a = adminConfig();
  a.salt = crypto.randomBytes(16).toString('hex');
  a.hash = hashPassword(pw, a.salt);
  a.secret = crypto.randomBytes(32).toString('hex'); // log out all sessions
  await persist('admin');
}
const sessionSecret = () => process.env.SESSION_SECRET || adminConfig().secret;
const backendName = () => USE_PG ? 'PostgreSQL database' : 'files in ' + DATA_DIR;

module.exports = { normalize, DATA_DIR, DIRS, init, sync, fresh, getContent, saveContent, listRevisions, readRevision, get, set, saveFile, deleteFile, fileExists, listFiles, filePath, adminConfig, checkPassword, setPassword, sessionSecret, backendName, USE_PG };
