'use strict';
/* Image tools: export all product images as a ZIP, and import remote images into local storage. */
const fs = require('fs');
const path = require('path');

/* ---------- tiny ZIP writer (stored, no compression – images are already compressed) ---------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(buf) { let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zip(files) { // files: [{name, data:Buffer}]
  const parts = [], central = []; let offset = 0;
  const d = new Date(), dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8'), crc = crc32(f.data), size = f.data.length;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(0, 8); lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(size, 18); lh.writeUInt32LE(size, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    parts.push(lh, name, f.data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(0, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(size, 20); ch.writeUInt32LE(size, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += 30 + name.length + size;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cd, end]);
}

const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const isRemote = u => /^https?:\/\//i.test(String(u || ''));

/* Load an image referenced in content: local (/img, /uploads) or remote (http). */
async function loadImage(url, ROOT, uploadsDir) {
  if (isRemote(url)) {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 AthenaCMS image import' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const type = (r.headers.get('content-type') || '').split(';')[0].trim();
    const data = Buffer.from(await r.arrayBuffer());
    const ext = EXT_BY_TYPE[type] || path.extname(new URL(url).pathname).toLowerCase() || '.jpg';
    return { data, ext };
  }
  let file = null;
  if (String(url).startsWith('/uploads/')) file = path.join(uploadsDir, path.basename(url));
  else if (String(url).startsWith('/img/')) file = path.join(ROOT, 'public', 'img', path.basename(url));
  if (!file || !fs.existsSync(file)) throw new Error('File not found');
  return { data: fs.readFileSync(file), ext: path.extname(file).toLowerCase() };
}

/* ZIP of every product image (+ partner logos), named by slug. */
async function exportProductImages(content, ROOT, uploadsDir) {
  const files = [], report = [];
  const jobs = content.products.map(p => ({ name: `products/${p.slug}`, url: p.image, label: p.name }))
    .concat(content.partners.map(p => ({ name: `partner-logos/${p.slug}`, url: p.logo, label: p.name + ' logo' })));
  await Promise.all(jobs.map(async j => {
    try { const im = await loadImage(j.url, ROOT, uploadsDir); files.push({ name: j.name + im.ext, data: im.data }); report.push(`OK      ${j.name}${im.ext}  ←  ${j.url}`); }
    catch (e) { report.push(`FAILED  ${j.name}  ←  ${j.url}  (${e.message})`); }
  }));
  files.sort((a, b) => a.name.localeCompare(b.name));
  files.push({ name: 'README.txt', data: Buffer.from(`Athena Drug Store – product images export\n${new Date().toISOString()}\n\n${report.sort().join('\n')}\n`) });
  return { buffer: zip(files), ok: files.length - 1, failed: report.filter(r => r.startsWith('FAILED')).length };
}

/* Download every remote image used in the content into /uploads and rewrite the links. */
async function importRemoteImages(content, uploadsDir) {
  const done = new Map(), log = [];
  const save = async (url, base) => {
    if (done.has(url)) return done.get(url);
    const im = await loadImage(url, '', uploadsDir);
    let file = `${base}${im.ext}`, i = 1;
    while (fs.existsSync(path.join(uploadsDir, file))) file = `${base}-${i++}${im.ext}`;
    fs.writeFileSync(path.join(uploadsDir, file), im.data);
    done.set(url, '/uploads/' + file); return '/uploads/' + file;
  };
  const slug = s => String(s).toLowerCase().replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'image';
  const tasks = [];
  content.products.forEach(p => { if (isRemote(p.image)) tasks.push(() => save(p.image, slug(p.slug)).then(u => { log.push(`✓ ${p.name}`); p.image = u; })); });
  content.partners.forEach(p => { if (isRemote(p.logo)) tasks.push(() => save(p.logo, slug(p.slug) + '-logo').then(u => { log.push(`✓ ${p.name} logo`); p.logo = u; })); });
  // any other image-like URL inside sections / seo
  const walk = (obj, key) => {
    if (!obj || typeof obj !== 'object') return;
    for (const k of Object.keys(obj)) {
      const v = obj[k];
      if (typeof v === 'string' && isRemote(v) && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(v)) tasks.push(() => save(v, slug(path.basename(new URL(v).pathname, path.extname(new URL(v).pathname)))).then(u => { log.push(`✓ ${key || ''}.${k}`); obj[k] = u; }));
      else if (typeof v === 'object') walk(v, k);
    }
  };
  walk(content.sections, 'sections'); walk(content.seo, 'seo');
  let failed = 0;
  for (let i = 0; i < tasks.length; i += 4) await Promise.all(tasks.slice(i, i + 4).map(t => t().catch(e => { failed++; log.push(`✗ ${e.message}`); })));
  return { imported: tasks.length - failed, failed, log };
}

module.exports = { zip, exportProductImages, importRemoteImages };
