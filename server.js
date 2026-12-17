'use strict';
/* Athena Drug Store – website + CMS server.
   Zero dependencies: runs with plain Node.js 18+  →  node server.js */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const store = require('./lib/store');
const { pages, esc, published, sellable, money } = require('./lib/render');
const images = require('./lib/images');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const BOOT = Date.now().toString(36);
const ver = () => BOOT + (store.getContent().updatedAt || '').replace(/\D/g, '').slice(-6);

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.pdf': 'application/pdf', '.woff2': 'font/woff2' };
const IMG_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
const ROOTFILE_EXT = ['.html', '.txt', '.xml', '.json'];
const RESERVED_ROOT = ['robots.txt', 'sitemap.xml', 'llms.txt'];

/* ---------- helpers ---------- */
function send(req, res, status, body, type, extra = {}) {
  const headers = { 'Content-Type': type || 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', ...extra };
  let buf = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
  if (buf.length > 1024 && /text|json|javascript|xml|svg/.test(headers['Content-Type']) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    buf = zlib.gzipSync(buf); headers['Content-Encoding'] = 'gzip'; headers['Vary'] = 'Accept-Encoding';
  }
  headers['Content-Length'] = buf.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : buf);
}
const sendJSON = (req, res, status, obj) => send(req, res, status, JSON.stringify(obj), MIME['.json'], { 'Cache-Control': 'no-store' });
const redirect = (res, to, code = 301) => { res.writeHead(code, { Location: to }); res.end(); };

function serveFile(req, res, file, cache) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(req, res);
    const ext = path.extname(file).toLowerCase();
    const etag = `"${st.size.toString(36)}-${st.mtimeMs.toString(36)}"`;
    const headers = { 'Cache-Control': cache || 'public, max-age=86400', ETag: etag };
    if (ext === '.svg') headers['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'";
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    send(req, res, 200, fs.readFileSync(file), MIME[ext] || 'application/octet-stream', headers);
  });
}
function safeJoin(base, rel) {
  const p = path.normalize(path.join(base, decodeURIComponent(rel)));
  return p.startsWith(base + path.sep) || p === base ? p : null;
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
const buckets = new Map();
function limited(key, max, windowMs) {
  const now = Date.now(); const arr = (buckets.get(key) || []).filter(t => now - t < windowMs);
  arr.push(now); buckets.set(key, arr); return arr.length > max;
}
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s.-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');
const isEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s));

/* ---------- sessions ---------- */
const COOKIE = 'ads_admin';
function sign(data) { return crypto.createHmac('sha256', store.sessionSecret()).update(data).digest('base64url'); }
function makeToken() { const d = Buffer.from(JSON.stringify({ exp: Date.now() + 7 * 864e5 })).toString('base64url'); return d + '.' + sign(d); }
function authed(req) {
  const m = (req.headers.cookie || '').match(new RegExp(COOKIE + '=([^;]+)'));
  if (!m) return false;
  const [d, s] = m[1].split('.');
  if (!d || !s) return false;
  const good = sign(d);
  if (good.length !== s.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(s))) return false;
  try { return JSON.parse(Buffer.from(d, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
}
const secureCookie = req => (req.headers['x-forwarded-proto'] || '').includes('https') || req.socket.encrypted;

/* ---------- SEO files ---------- */
function siteBase() { return (store.getContent().settings.siteUrl || '').replace(/\/$/, ''); }
function autoSitemap() {
  const c = store.getContent(), base = siteBase(), lm = (c.updatedAt || new Date().toISOString()).slice(0, 10);
  const urls = [['/', '1.0'], ['/about-athena-drug-store/', '0.8'], ['/brands-of-athena-drug-store/', '0.8'], ['/products-of-athena-drug-store/', '0.9'], ['/regional-agent/', '0.7'], ['/contact-us/', '0.7']]
    .map(([u, p]) => ({ loc: base + u, p }))
    .concat(c.partners.map(p => ({ loc: `${base}/product-category/${p.slug}/`, p: '0.7' })))
    .concat(published(c).map(p => ({ loc: `${base}/product/${p.slug}/`, p: '0.8', img: /^https?:/.test(p.image) ? p.image : base + p.image, title: p.name })));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n` +
    urls.map(u => `  <url><loc>${esc(u.loc)}</loc><lastmod>${lm}</lastmod><priority>${u.p}</priority>${u.img ? `<image:image><image:loc>${esc(u.img)}</image:loc><image:title>${esc(u.title)}</image:title></image:image>` : ''}</url>`).join('\n') + '\n</urlset>\n';
}
const autoRobots = () => `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /checkout/\nDisallow: /order/\n\nSitemap: ${siteBase()}/sitemap.xml\n`;
function autoLlms() {
  const c = store.getContent(), s = c.settings, base = siteBase();
  return `# ${s.siteName} (${s.shortName})\n\n> ${c.seo.pages.home.description}\n\n` +
    `Family-owned drug store in ${s.address} and regional agent for pharmaceutical and wellness manufacturers across the Middle East (Saudi Arabia & GCC, Iraq, Egypt, Lebanon, Palestine, Jordan).\n\n` +
    `## Key pages\n- [Home](${base}/)\n- [About us](${base}/about-athena-drug-store/)\n- [Partners & brands](${base}/brands-of-athena-drug-store/)\n- [All products](${base}/products-of-athena-drug-store/)\n- [Regional agent services](${base}/regional-agent/)\n- [Contact](${base}/contact-us/)\n\n` +
    `## Partners\n${c.partners.map(p => `- [${p.name}](${base}/product-category/${p.slug}/) (${p.country}): ${p.description}`).join('\n')}\n\n` +
    `## Products\n${published(c).map(p => `- [${p.name}](${base}/product/${p.slug}/): ${String(p.description).split('. ')[0]}.`).join('\n')}\n\n` +
    `## Contact\n- Phone / WhatsApp: ${s.phone}\n- Email: ${s.email}\n- Location: ${s.address}\n- Hours: ${s.hours}\n`;
}
function seoFiles() {
  const f = store.get('files');
  return { robots: f.robots || '', llms: f.llms || '', sitemapMode: f.sitemapMode || 'auto', sitemapCustom: f.sitemapCustom || '' };
}

/* ---------- content validation ---------- */
function validateContent(c) {
  if (!c || typeof c !== 'object') return 'Content must be an object';
  for (const k of ['settings', 'seo', 'sections']) if (!c[k] || typeof c[k] !== 'object') return `Missing "${k}"`;
  if (!Array.isArray(c.products) || !Array.isArray(c.partners)) return 'Products and partners must be lists';
  const seen = new Set();
  for (const p of c.partners) { if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) return `Partner "${p.name || '?'}" needs a valid slug (a-z, 0-9, -)`; if (seen.has('pt:' + p.slug)) return `Duplicate partner slug "${p.slug}"`; seen.add('pt:' + p.slug); }
  for (const p of c.products) {
    if (!p.name) return 'Every product needs a name';
    if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) return `Product "${p.name}" needs a valid slug (a-z, 0-9, -)`;
    if (seen.has(p.slug)) return `Duplicate product slug "${p.slug}"`; seen.add(p.slug);
    if (!c.partners.find(x => x.slug === p.partner)) return `Product "${p.name}" has an unknown partner`;
    if (p.priceValue != null && (isNaN(Number(p.priceValue)) || Number(p.priceValue) < 0)) return `Product "${p.name}" has an invalid price`;
    if (p.variants && !Array.isArray(p.variants)) return `Product "${p.name}" variants must be a list`;
  }
  return null;
}

/* ---------- admin API ---------- */
async function adminApi(req, res, route, url) {
  const m = req.method;
  if (route === 'login' && m === 'POST') {
    if (limited('login:' + ipOf(req), 10, 15 * 60e3)) return sendJSON(req, res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
    const b = await readBody(req, 4096);
    if (!store.checkPassword(b.password || '')) return sendJSON(req, res, 401, { error: 'Wrong password' });
    res.setHeader('Set-Cookie', `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * 86400}${secureCookie(req) ? '; Secure' : ''}`);
    return sendJSON(req, res, 200, { ok: true });
  }
  if (route === 'logout' && m === 'POST') { res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`); return sendJSON(req, res, 200, { ok: true }); }
  if (!authed(req)) return sendJSON(req, res, 401, { error: 'Not logged in' });
  if (m !== 'GET' && req.headers['x-requested-with'] !== 'ads-admin') return sendJSON(req, res, 403, { error: 'Bad request origin' });

  const c = store.getContent();
  switch (route) {
    case 'me': return sendJSON(req, res, 200, { ok: true, envPassword: !!process.env.ADMIN_PASSWORD, dataDir: store.backendName() });
    case 'stats': {
      const msgs = await store.fresh('messages');
      const orders = await store.fresh('orders');
      const live = orders.filter(o => o.status !== 'cancelled');
      return sendJSON(req, res, 200, { orders: orders.length, newOrders: orders.filter(o => o.status === 'new').length, revenue: live.reduce((a, o) => a + (o.status === 'delivered' ? o.total : 0), 0), pipeline: live.filter(o => o.status !== 'delivered').reduce((a, o) => a + o.total, 0), currency: (c.settings.store || {}).currency || 'JOD', products: c.products.length, forSale: c.products.filter(p => sellable(c, p) && p.status !== 'draft').length, published: published(c).length, partners: c.partners.length, messages: msgs.length, unread: msgs.filter(x => !x.read).length, subscribers: store.get('subscribers').length, media: (await store.listFiles('uploads')).length, updatedAt: c.updatedAt });
    }
    case 'content':
      if (m === 'GET') return sendJSON(req, res, 200, c);
      if (m === 'PUT') {
        const b = await readBody(req, 4e6); const err = validateContent(b);
        if (err) return sendJSON(req, res, 400, { error: err });
        return sendJSON(req, res, 200, { ok: true, updatedAt: (await store.saveContent(b)).updatedAt });
      }
      break;
    case 'revisions':
      if (m === 'GET') return sendJSON(req, res, 200, store.listRevisions());
      if (m === 'POST') { const b = await readBody(req, 4096); const r = store.readRevision(b.name || ''); if (!r) return sendJSON(req, res, 404, { error: 'Revision not found' }); await store.saveContent(r); return sendJSON(req, res, 200, { ok: true }); }
      break;
    case 'upload': {
      const b = await readBody(req, 14e6);
      const ext = path.extname(String(b.filename || '')).toLowerCase();
      if (!IMG_EXT.includes(ext)) return sendJSON(req, res, 400, { error: 'Images only: JPG, PNG, WEBP or GIF' });
      const data = Buffer.from(String(b.data || '').replace(/^data:[^;]+;base64,/, ''), 'base64');
      if (!data.length || data.length > 10e6) return sendJSON(req, res, 400, { error: 'Image must be under 10 MB' });
      let name = slugify(path.basename(b.filename, ext)).slice(0, 60) || 'image';
      let file = name + ext, i = 1;
      while (await store.fileExists('uploads', file)) file = `${name}-${i++}${ext}`;
      await store.saveFile('uploads', file, data);
      return sendJSON(req, res, 200, { ok: true, url: '/uploads/' + file, name: file });
    }
    case 'media':
      if (m === 'GET') return sendJSON(req, res, 200, (await store.listFiles('uploads')).map(f => ({ ...f, url: '/uploads/' + f.name })).sort((a, b) => b.mtime - a.mtime));
      if (m === 'DELETE') { const ok = await store.deleteFile('uploads', path.basename(url.searchParams.get('name') || '')); return ok ? sendJSON(req, res, 200, { ok: true }) : sendJSON(req, res, 404, { error: 'Not found' }); }
      break;
    case 'seofiles':
      if (m === 'GET') return sendJSON(req, res, 200, { ...seoFiles(), sitemapAuto: autoSitemap(), robotsAuto: autoRobots(), llmsAuto: autoLlms(), base: siteBase() });
      if (m === 'PUT') {
        const b = await readBody(req, 2e6);
        if (b.sitemapMode === 'custom' && b.sitemapCustom && !/<urlset|<sitemapindex/.test(b.sitemapCustom)) return sendJSON(req, res, 400, { error: 'That does not look like a valid sitemap XML (missing <urlset> or <sitemapindex>).' });
        await store.set('files', { robots: String(b.robots || ''), llms: String(b.llms || ''), sitemapMode: b.sitemapMode === 'custom' ? 'custom' : 'auto', sitemapCustom: String(b.sitemapCustom || '') });
        return sendJSON(req, res, 200, { ok: true });
      }
      break;
    case 'rootfiles':
      if (m === 'GET') return sendJSON(req, res, 200, (await store.listFiles('root')).map(f => ({ name: f.name, url: '/' + f.name, size: f.size })));
      if (m === 'POST') {
        const b = await readBody(req, 2e6); const name = path.basename(String(b.filename || '')).replace(/[^\w.-]/g, '');
        if (!ROOTFILE_EXT.includes(path.extname(name).toLowerCase())) return sendJSON(req, res, 400, { error: 'Allowed: .html .txt .xml .json (e.g. Google/Bing verification files)' });
        if (RESERVED_ROOT.includes(name.toLowerCase())) return sendJSON(req, res, 400, { error: `${name} is managed in the SEO Files section` });
        await store.saveFile('root', name, Buffer.from(String(b.data || '').replace(/^data:[^;]*;base64,/, ''), 'base64'));
        return sendJSON(req, res, 200, { ok: true });
      }
      if (m === 'DELETE') { const ok = await store.deleteFile('root', path.basename(url.searchParams.get('name') || '')); return ok ? sendJSON(req, res, 200, { ok: true }) : sendJSON(req, res, 404, { error: 'Not found' }); }
      break;
    case 'messages': {
      let list = await store.fresh('messages');
      if (m === 'GET') return sendJSON(req, res, 200, list);
      if (m === 'PATCH') { const b = await readBody(req, 4096); list = list.map(x => x.id === b.id ? { ...x, read: !!b.read } : x); await store.set('messages', list); return sendJSON(req, res, 200, { ok: true }); }
      if (m === 'DELETE') { await store.set('messages', list.filter(x => x.id !== url.searchParams.get('id'))); return sendJSON(req, res, 200, { ok: true }); }
      break;
    }
    case 'orders': {
      let list = await store.fresh('orders');
      if (m === 'GET') return sendJSON(req, res, 200, list);
      if (m === 'PATCH') {
        const b = await readBody(req, 20e3);
        const STAT = ['new', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled'];
        list = list.map(o => {
          if (o.id !== b.id) return o;
          const n = { ...o };
          if (b.status && STAT.includes(b.status) && b.status !== o.status) { n.status = b.status; n.history = (o.history || []).concat([{ status: b.status, at: new Date().toISOString() }]); }
          if (typeof b.adminNote === 'string') n.adminNote = b.adminNote.slice(0, 2000);
          return n;
        });
        await store.set('orders', list); return sendJSON(req, res, 200, { ok: true, order: list.find(o => o.id === b.id) });
      }
      if (m === 'DELETE') { await store.set('orders', list.filter(o => o.id !== url.searchParams.get('id'))); return sendJSON(req, res, 200, { ok: true }); }
      break;
    }
    case 'subscribers': {
      const list = await store.fresh('subscribers');
      if (m === 'GET') return sendJSON(req, res, 200, list);
      if (m === 'DELETE') { await store.set('subscribers', list.filter(x => x.email !== url.searchParams.get('email'))); return sendJSON(req, res, 200, { ok: true }); }
      break;
    }
    case 'password': {
      if (process.env.ADMIN_PASSWORD) return sendJSON(req, res, 400, { error: 'The password is set by the ADMIN_PASSWORD secret. Change it there.' });
      const b = await readBody(req, 4096);
      if (!store.checkPassword(b.current || '')) return sendJSON(req, res, 400, { error: 'Current password is wrong' });
      if (String(b.next || '').length < 10) return sendJSON(req, res, 400, { error: 'New password must be at least 10 characters' });
      await store.setPassword(b.next);
      res.setHeader('Set-Cookie', `${COOKIE}=${makeToken()}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${7 * 86400}${secureCookie(req) ? '; Secure' : ''}`);
      return sendJSON(req, res, 200, { ok: true });
    }
    case 'backup': {
      const enc = async bucket => { const o = {}; for (const f of await store.listFiles(bucket)) { const p = await store.filePath(bucket, f.name); if (p) o[f.name] = fs.readFileSync(p).toString('base64'); } return o; };
      const data = { app: 'athena-drug-store', version: 1, createdAt: new Date().toISOString(), content: c, messages: await store.fresh('messages'), subscribers: await store.fresh('subscribers'), orders: await store.fresh('orders'), files: store.get('files'), uploads: await enc('uploads'), rootFiles: await enc('root') };
      return send(req, res, 200, JSON.stringify(data), MIME['.json'], { 'Content-Disposition': `attachment; filename="athena-backup-${new Date().toISOString().slice(0, 10)}.json"`, 'Cache-Control': 'no-store' });
    }
    case 'export-images': {
      const out = await images.exportProductImages(c, readLocalImage);
      return send(req, res, 200, out.buffer, 'application/zip', { 'Content-Disposition': `attachment; filename="athena-product-images-${new Date().toISOString().slice(0, 10)}.zip"`, 'Cache-Control': 'no-store', 'X-Images-Ok': String(out.ok), 'X-Images-Failed': String(out.failed) });
    }
    case 'import-images': {
      if (m !== 'POST') break;
      const next = JSON.parse(JSON.stringify(c));
      const r = await images.importRemoteImages(next, saveUploadUnique);
      if (r.imported) await store.saveContent(next);
      return sendJSON(req, res, 200, r);
    }
    case 'legacy-status': {
      // every old WordPress image referenced by the content, and whether it is stored yet
      const refs = new Map();
      const add = (u, label) => { if (typeof u === 'string' && u.startsWith('/wp-content/uploads/')) { const rel = u.slice(20); if (!refs.has(rel)) refs.set(rel, []); refs.get(rel).push(label); } };
      c.products.forEach(p => add(p.image, p.name));
      c.partners.forEach(p => add(p.logo, p.name + ' logo'));
      const walk = (o, k) => { if (!o || typeof o !== 'object') return; for (const key of Object.keys(o)) { const v = o[key]; if (typeof v === 'string') add(v, (k ? k + '.' : '') + key); else walk(v, key); } };
      walk(c.sections, 'sections'); walk(c.seo, 'seo');
      const out = [];
      for (const [rel, usedBy] of refs) out.push({ rel, file: path.basename(rel), url: '/wp-content/uploads/' + rel, usedBy, stored: !!bundledLegacy(rel) || await store.fileExists('legacy', rel) });
      return sendJSON(req, res, 200, out.sort((a, b) => a.stored - b.stored || a.rel.localeCompare(b.rel)));
    }
    case 'legacy-upload': {
      if (m !== 'POST') break;
      const b = await readBody(req, 14e6);
      const rel = String(b.rel || '');
      if (!/^[\w\-./]+\.(jpe?g|png|webp|gif)$/i.test(rel) || rel.includes('..')) return sendJSON(req, res, 400, { error: 'Invalid image path' });
      const data = Buffer.from(String(b.data || '').replace(/^data:[^;]+;base64,/, ''), 'base64');
      if (data.length < 100 || data.length > 10e6) return sendJSON(req, res, 400, { error: 'Image must be under 10 MB' });
      await store.saveFile('legacy', rel, data);
      legacyFail.delete(rel);
      return sendJSON(req, res, 200, { ok: true, url: '/wp-content/uploads/' + rel });
    }
    case 'restore': {
      const b = await readBody(req, 150e6);
      if (b.app !== 'athena-drug-store' || !b.content) return sendJSON(req, res, 400, { error: 'This is not an Athena backup file' });
      const err = validateContent(b.content); if (err) return sendJSON(req, res, 400, { error: 'Backup content invalid: ' + err });
      await store.saveContent(b.content);
      if (Array.isArray(b.messages)) await store.set('messages', b.messages);
      if (Array.isArray(b.subscribers)) await store.set('subscribers', b.subscribers);
      if (Array.isArray(b.orders)) await store.set('orders', b.orders);
      if (b.files) await store.set('files', b.files);
      const dec = async (bucket, obj, allowed) => { for (const [n, d] of Object.entries(obj || {})) { const name = path.basename(n); if (allowed.includes(path.extname(name).toLowerCase())) await store.saveFile(bucket, name, Buffer.from(d, 'base64')); } };
      await dec('uploads', b.uploads, IMG_EXT); await dec('root', b.rootFiles, ROOTFILE_EXT);
      return sendJSON(req, res, 200, { ok: true });
    }
  }
  return sendJSON(req, res, 404, { error: 'Unknown admin endpoint' });
}

/* ---------- public API ---------- */
async function publicApi(req, res, route) {
  if (req.method !== 'POST') return sendJSON(req, res, 405, { error: 'Method not allowed' });
  if (limited(route + ':' + ipOf(req), route === 'order' ? 8 : 6, 10 * 60e3)) return sendJSON(req, res, 429, { error: 'Too many requests – please try again later or contact us on WhatsApp.' });
  const b = await readBody(req, 20e3);
  if (b.website) return sendJSON(req, res, 200, { ok: true }); // honeypot
  if (route === 'contact') {
    const clip = (v, n) => String(v || '').trim().slice(0, n);
    const msg = { id: crypto.randomUUID(), date: new Date().toISOString(), name: clip(b.name, 120), email: clip(b.email, 160), phone: clip(b.phone, 40), subject: clip(b.subject, 80), message: clip(b.message, 4000), read: false };
    if (!msg.name || !isEmail(msg.email) || !msg.message) return sendJSON(req, res, 400, { error: 'Please add your name, a valid email and a message.' });
    const list = await store.fresh('messages'); list.unshift(msg); await store.set('messages', list.slice(0, 5000));
    return sendJSON(req, res, 200, { ok: true });
  }
  if (route === 'order') return createOrder(req, res, b);
  if (route === 'subscribe') {
    const email = String(b.email || '').trim().toLowerCase().slice(0, 160);
    if (!isEmail(email)) return sendJSON(req, res, 400, { error: 'Please enter a valid email.' });
    const list = await store.fresh('subscribers');
    if (!list.find(x => x.email === email)) { list.unshift({ email, date: new Date().toISOString() }); await store.set('subscribers', list); }
    return sendJSON(req, res, 200, { ok: true });
  }
  return sendJSON(req, res, 404, { error: 'Not found' });
}

/* ---------- orders ---------- */
async function createOrder(req, res, b) {
  const c = store.getContent(), st = c.settings.store || {};
  if (st.enabled === false) return sendJSON(req, res, 400, { error: 'Online ordering is currently paused. Please contact us on WhatsApp.' });
  const clip = (v, n) => String(v || '').trim().slice(0, n);
  const cu = b.customer || {};
  const customer = { name: clip(cu.name, 120), phone: clip(cu.phone, 30), email: clip(cu.email, 160), zone: clip(cu.zone, 80), address: clip(cu.address, 500), notes: clip(cu.notes, 600) };
  if (!customer.name || customer.phone.replace(/\D/g, '').length < 7 || !customer.address) return sendJSON(req, res, 400, { error: 'Please add your name, a valid mobile number and your address.' });
  if (customer.email && !isEmail(customer.email)) return sendJSON(req, res, 400, { error: 'Please check your email address.' });
  const zone = (st.zones || []).find(z => z.name === customer.zone);
  if (!zone) return sendJSON(req, res, 400, { error: 'Please choose your city / area.' });
  const pay = st.payments || {};
  const payment = b.payment === 'cliq' && pay.cliq ? 'cliq' : (pay.cod !== false ? 'cod' : (pay.cliq ? 'cliq' : null));
  if (!payment) return sendJSON(req, res, 400, { error: 'No payment method is available.' });
  if (!Array.isArray(b.items) || !b.items.length) return sendJSON(req, res, 400, { error: 'Your cart is empty.' });
  const items = [];
  for (const it of b.items.slice(0, 50)) {
    const p = c.products.find(x => x.slug === it.slug && x.status !== 'draft');
    if (!p || !sellable(c, p)) return sendJSON(req, res, 400, { error: `${p ? p.name : 'A product'} is no longer available online. Please remove it from your cart.` });
    let price = Number(p.priceValue) || 0, variant = '';
    const vs = (p.variants || []).filter(v => v.name);
    if (vs.length) { const v = vs.find(x => x.name === it.variant) || (vs.length === 1 ? vs[0] : null); if (!v) return sendJSON(req, res, 400, { error: `Please choose an option for ${p.name}.` }); price = Number(v.price) || 0; variant = v.name; }
    if (!(price > 0)) return sendJSON(req, res, 400, { error: `${p.name} has no price yet.` });
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    const ex = items.find(x => x.slug === p.slug && x.variant === variant);
    if (ex) { ex.qty = Math.min(20, ex.qty + qty); ex.total = +(ex.qty * ex.price).toFixed(3); continue; }
    items.push({ slug: p.slug, name: p.name, variant, price, qty, total: +(price * qty).toFixed(3), image: p.image });
  }
  const subtotal = +items.reduce((a, x) => a + x.total, 0).toFixed(3);
  if (st.minOrder && subtotal < Number(st.minOrder)) return sendJSON(req, res, 400, { error: `The minimum order is ${money(c, st.minOrder)}.` });
  const delivery = st.freeDeliveryOver && subtotal >= Number(st.freeDeliveryOver) ? 0 : (Number(zone.fee) || 0);
  const list = await store.fresh('orders');
  const next = list.reduce((a, o) => Math.max(a, parseInt(String(o.number).replace(/\D/g, ''), 10) || 0), 1000) + 1;
  const order = { id: crypto.randomUUID(), number: 'ADS-' + next, key: crypto.randomBytes(9).toString('base64url'), date: new Date().toISOString(), status: 'new',
    customer, payment, items, subtotal, delivery, total: +(subtotal + delivery).toFixed(3), currency: st.currency || 'JOD', adminNote: '', history: [{ status: 'new', at: new Date().toISOString() }] };
  list.unshift(order); await store.set('orders', list);
  if (st.notifyWebhook && /^https:\/\//.test(st.notifyWebhook)) fetch(st.notifyWebhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'order.created', order, adminUrl: siteBase() + '/admin/#orders' }), signal: AbortSignal.timeout(8000) }).catch(e => console.error('Order webhook failed:', e.message));
  return sendJSON(req, res, 200, { ok: true, number: order.number, url: `/order/${order.number}/?k=${order.key}` });
}

/* ---------- images: local resolver, uploads, legacy WordPress paths ---------- */
async function readLocalImage(u) {
  u = String(u || '');
  let f = null;
  if (u.startsWith('/uploads/')) f = await store.filePath('uploads', path.basename(u));
  else if (u.startsWith('/img/')) f = safeJoin(path.join(ROOT, 'public', 'img'), u.slice(5));
  else if (u.startsWith('/wp-content/uploads/')) f = await legacyFile(decodeURIComponent(u.slice(20)));
  if (!f || !fs.existsSync(f)) throw new Error('File not found');
  return { data: fs.readFileSync(f), ext: path.extname(f).toLowerCase() };
}
async function saveUploadUnique(base, ext, data) {
  let file = base + ext, i = 1;
  while (await store.fileExists('uploads', file)) file = `${base}-${i++}${ext}`;
  await store.saveFile('uploads', file, data);
  return '/uploads/' + file;
}
/* Old WordPress image URLs (/wp-content/uploads/YYYY/MM/file.jpg) keep working after the domain moved to
   this site: served from storage; on first request fetched from LEGACY_IMAGE_ORIGIN (old host, if set) or
   the Internet Archive, then saved permanently (database or disk). */
const legacyFail = new Map(), legacyBusy = new Map();
const BUNDLED_LEGACY = path.join(ROOT, 'public', 'img', 'legacy');
const bundledLegacy = rel => { const f = safeJoin(BUNDLED_LEGACY, rel); return f && fs.existsSync(f) ? f : null; };
async function legacyFile(rel) {
  if (!/^[\w\-./]+\.(jpe?g|png|webp|gif)$/i.test(rel) || rel.includes('..')) return null;
  const have = await store.filePath('legacy', rel);   // admin upload / restored copy wins
  if (have) return have;
  const bundled = bundledLegacy(rel);                  // images shipped with the site (public/img/legacy)
  if (bundled) return bundled;
  if ((legacyFail.get(rel) || 0) > Date.now()) return null;
  if (!legacyBusy.has(rel)) legacyBusy.set(rel, (async () => {
    const orig = 'https://athena-ds.com/wp-content/uploads/' + rel;
    const sources = [];
    if (process.env.LEGACY_IMAGE_ORIGIN) sources.push(process.env.LEGACY_IMAGE_ORIGIN.replace(/\/$/, '') + '/wp-content/uploads/' + rel);
    sources.push('https://web.archive.org/web/2026id_/' + orig, 'https://web.archive.org/web/2024id_/' + orig);
    for (const src of sources) {
      try {
        const r = await fetch(src, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 AthenaCMS legacy-image-restore' }, signal: AbortSignal.timeout(25000) });
        const type = r.headers.get('content-type') || '';
        if (!r.ok || !type.startsWith('image/')) continue;
        const data = Buffer.from(await r.arrayBuffer());
        if (data.length < 200) continue;
        await store.saveFile('legacy', rel, data);
        console.log('[legacy] restored', rel, 'from', new URL(src).host);
        return await store.filePath('legacy', rel);
      } catch (e) { /* try next source */ }
    }
    legacyFail.set(rel, Date.now() + 30 * 60e3);
    console.warn('[legacy] could not restore', rel);
    return null;
  })().finally(() => setTimeout(() => legacyBusy.delete(rel), 1000)));
  return legacyBusy.get(rel);
}
async function legacyImage(req, res, rel) {
  let f = null;
  try { f = await legacyFile(decodeURIComponent(rel)); } catch (e) { f = null; }
  if (!f) return send(req, res, 404, fs.readFileSync(path.join(ROOT, 'public', 'img', 'placeholder.svg')), MIME['.svg'], { 'Cache-Control': 'no-store' });
  serveFile(req, res, f, 'public, max-age=2592000');
}

function notFound(req, res) { send(req, res, 404, pages.notFound(store.getContent(), ver())); }

/* ---------- router ---------- */
const OLD_REDIRECTS = { '/about-us/': '/about-athena-drug-store/', '/shop/': '/products-of-athena-drug-store/', '/home/': '/', '/products/': '/products-of-athena-drug-store/', '/brands/': '/brands-of-athena-drug-store/', '/contact/': '/contact-us/', '/about/': '/about-athena-drug-store/' };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    store.sync();
    let p = url.pathname;
    if (p.startsWith('/api/')) {
      if (p.startsWith('/api/admin/')) return await adminApi(req, res, p.slice(11).replace(/\/$/, ''), url);
      return await publicApi(req, res, p.slice(5).replace(/\/$/, ''));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(req, res, 405, 'Method not allowed', MIME['.txt']);

    // static assets
    if (/^\/(css|js|img)\//.test(p)) { const f = safeJoin(path.join(ROOT, 'public'), p); return f ? serveFile(req, res, f, url.search ? 'public, max-age=31536000, immutable' : 'public, max-age=86400') : notFound(req, res); }
    if (p.startsWith('/uploads/')) { const f = await store.filePath('uploads', path.basename(decodeURIComponent(p.slice(9)))); return f ? serveFile(req, res, f, 'public, max-age=604800') : notFound(req, res); }
    if (p.startsWith('/wp-content/uploads/')) return legacyImage(req, res, p.slice(20));
    if (p === '/admin') return redirect(res, '/admin/', 302);
    if (p.startsWith('/admin/')) { const rel = p.slice(7) || 'index.html'; const f = safeJoin(path.join(ROOT, 'admin'), rel); return f ? serveFile(req, res, f, 'no-cache') : notFound(req, res); }
    if (p === '/favicon.ico') return serveFile(req, res, path.join(ROOT, 'public/img/icon-32.png'));

    // SEO files
    if (p === '/robots.txt') { const f = seoFiles(); return send(req, res, 200, f.robots.trim() ? f.robots : autoRobots(), MIME['.txt']); }
    if (p === '/sitemap.xml') { const f = seoFiles(); return send(req, res, 200, f.sitemapMode === 'custom' && f.sitemapCustom.trim() ? f.sitemapCustom : autoSitemap(), MIME['.xml']); }
    if (p === '/llms.txt') { const f = seoFiles(); return send(req, res, 200, f.llms.trim() ? f.llms : autoLlms(), MIME['.txt']); }
    // verification / root files uploaded from the admin
    if (/^\/[\w.-]+\.(html|txt|xml|json)$/i.test(p)) { const f = await store.filePath('root', path.basename(p)); if (f) return serveFile(req, res, f, 'no-cache'); }

    // pretty URLs: enforce trailing slash
    if (p !== '/' && !p.endsWith('/') && !path.extname(p)) return redirect(res, p + '/' + url.search);
    if (OLD_REDIRECTS[p]) return redirect(res, OLD_REDIRECTS[p]);

    const c = store.getContent(), v = ver();
    let html = null, mm;
    if (p === '/') html = pages.home(c, v);
    else if (p === '/about-athena-drug-store/') html = pages.about(c, v);
    else if (p === '/regional-agent/') html = pages.regional(c, v);
    else if (p === '/brands-of-athena-drug-store/') html = pages.partners(c, v);
    else if (p === '/products-of-athena-drug-store/' || /^\/products-of-athena-drug-store\/page\/\d+\/$/.test(p)) html = pages.products(c, v);
    else if (p === '/contact-us/') html = pages.contact(c, v);
    else if (p === '/checkout/' || p === '/cart/') html = pages.checkout(c, v);
    else if ((mm = p.match(/^\/order\/(ADS-\d+)\/$/))) { const o = (await store.fresh('orders')).find(x => x.number === mm[1] && x.key === url.searchParams.get('k')); html = o ? pages.order(c, v, o) : null; }
    else if ((mm = p.match(/^\/product-category\/([\w-]+)\/$/))) html = mm[1] === 'all-products' ? pages.products(c, v) : pages.products(c, v, mm[1]);
    else if ((mm = p.match(/^\/product\/([\w-]+)\/$/))) html = pages.product(c, v, mm[1]);
    if (!html) return notFound(req, res);
    send(req, res, 200, html, MIME['.html'], { 'Cache-Control': 'no-cache' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJSON(req, res, e.status || 500, { error: e.status ? e.message : 'Server error' });
  }
});

store.init().then(() => {
  server.listen(PORT, '0.0.0.0', () => console.log(`Athena Drug Store running on http://localhost:${PORT}  (storage: ${store.backendName()})`));
}).catch(e => { console.error('Could not start – storage error:', e); process.exit(1); });
