'use strict';
/* File-based storage. Everything editable lives in DATA_DIR (default ./storage). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(ROOT, 'storage'));
const DIRS = {
  uploads: path.join(DATA_DIR, 'uploads'),
  root: path.join(DATA_DIR, 'root-files'),
  revisions: path.join(DATA_DIR, 'revisions')
};
const F = {
  content: path.join(DATA_DIR, 'content.json'),
  messages: path.join(DATA_DIR, 'messages.json'),
  subscribers: path.join(DATA_DIR, 'subscribers.json'),
  orders: path.join(DATA_DIR, 'orders.json'),
  files: path.join(DATA_DIR, 'seo-files.json'),
  admin: path.join(DATA_DIR, 'admin.json')
};

function init() {
  [DATA_DIR, ...Object.values(DIRS)].forEach(d => fs.mkdirSync(d, { recursive: true }));
  if (!fs.existsSync(F.content)) {
    const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'seed', 'content.json'), 'utf8'));
    seed.updatedAt = new Date().toISOString();
    writeJSON(F.content, seed);
  }
  if (!fs.existsSync(F.messages)) writeJSON(F.messages, []);
  if (!fs.existsSync(F.subscribers)) writeJSON(F.subscribers, []);
  if (!fs.existsSync(F.orders)) writeJSON(F.orders, []);
  if (!fs.existsSync(F.files)) writeJSON(F.files, { robots: '', llms: '', sitemapMode: 'auto', sitemapCustom: '' });
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
}
function writeJSON(file, data) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

/* Fill in fields added in later versions so older content keeps working. */
const STORE_DEFAULTS = {
  enabled: true, currency: 'JOD', minOrder: 0, freeDeliveryOver: 30,
  zones: [{ name: 'Amman', fee: 2 }, { name: 'Zarqa & Russeifa', fee: 3 }, { name: 'Irbid', fee: 4 }, { name: 'Other governorates', fee: 5 }],
  payments: { cod: true, cliq: true, cliqAlias: 'ATHENADS', cliqNote: 'Send the total by CliQ to our alias and share the receipt on WhatsApp.' },
  orderNote: 'Our team confirms every order by phone or WhatsApp before delivery.',
  notifyWebhook: ''
};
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
  return c;
}
let contentCache = null;
function getContent() {
  if (!contentCache) contentCache = normalize(readJSON(F.content, null));
  return contentCache;
}
function saveContent(next) {
  const prev = getContent();
  if (prev) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    writeJSON(path.join(DIRS.revisions, `content-${stamp}.json`), prev);
    const revs = fs.readdirSync(DIRS.revisions).filter(f => f.endsWith('.json')).sort();
    revs.slice(0, Math.max(0, revs.length - 20)).forEach(f => fs.unlinkSync(path.join(DIRS.revisions, f)));
  }
  normalize(next);
  next.updatedAt = new Date().toISOString();
  writeJSON(F.content, next);
  contentCache = next;
  return next;
}
function listRevisions() {
  return fs.readdirSync(DIRS.revisions).filter(f => f.endsWith('.json')).sort().reverse()
    .map(f => ({ name: f, size: fs.statSync(path.join(DIRS.revisions, f)).size }));
}
function readRevision(name) {
  if (!/^content-[\w-]+\.json$/.test(name)) return null;
  return readJSON(path.join(DIRS.revisions, name), null);
}

const get = key => readJSON(F[key], key === 'files' ? {} : []);
const set = (key, data) => writeJSON(F[key], data);

/* ---------- admin credentials ---------- */
function hashPassword(pw, salt) {
  return crypto.scryptSync(String(pw), salt, 64).toString('hex');
}
function adminConfig() {
  let a = readJSON(F.admin, null);
  if (!a) {
    const salt = crypto.randomBytes(16).toString('hex');
    let initial = null;
    a = { salt, hash: null, secret: crypto.randomBytes(32).toString('hex') };
    if (!process.env.ADMIN_PASSWORD) {
      initial = crypto.randomBytes(9).toString('base64url');
      a.hash = hashPassword(initial, salt);
    }
    writeJSON(F.admin, a);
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
  const h = Buffer.from(hashPassword(pw, a.salt), 'hex');
  return crypto.timingSafeEqual(h, Buffer.from(a.hash, 'hex'));
}
function setPassword(pw) {
  const a = adminConfig();
  a.salt = crypto.randomBytes(16).toString('hex');
  a.hash = hashPassword(pw, a.salt);
  a.secret = crypto.randomBytes(32).toString('hex'); // log out all sessions
  writeJSON(F.admin, a);
}
const sessionSecret = () => process.env.SESSION_SECRET || adminConfig().secret;

module.exports = { normalize, DATA_DIR, DIRS, F, init, getContent, saveContent, listRevisions, readRevision, get, set, adminConfig, checkPassword, setPassword, sessionSecret, readJSON, writeJSON };
