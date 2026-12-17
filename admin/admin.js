/* Athena Drug Store – Admin / CMS (vanilla JS, no build step) */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') e.value = v; else if (k === 'checked') e.checked = v; else e.setAttribute(k, v === true ? '' : v); } kids.flat().forEach(c => c != null && c !== false && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slugify = s => String(s).toLowerCase().normalize('NFKD').replace(/[®™]/g, '').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
const clone = o => JSON.parse(JSON.stringify(o));
const money = n => `${(S.content && S.content.settings.store && S.content.settings.store.currency) || 'JOD'} ${Number(n || 0).toFixed(3)}`;
const STATUSES = [['new', 'New', '#C31D37'], ['confirmed', 'Confirmed', '#1356A0'], ['preparing', 'Preparing', '#7a4cc2'], ['shipped', 'Out for delivery', '#c47a00'], ['delivered', 'Delivered', '#1d8a4a'], ['cancelled', 'Cancelled', '#7d8ea3']];
const stBadge = st => { const x = STATUSES.find(s => s[0] === st) || [st, st, '#7d8ea3']; return h('span', { class: 'badge', style: `background:${x[2]}1a;color:${x[2]}` }, x[1]); };
const sellableA = p => S.content.settings.store.enabled !== false && p.purchasable && p.inStock !== false && ((p.variants || []).filter(v => v.name).length ? p.variants.some(v => Number(v.price) > 0) : Number(p.priceValue) > 0);

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const o = { method: opts.method || 'GET', headers: { 'X-Requested-With': 'ads-admin' }, credentials: 'same-origin' };
  if (opts.body !== undefined) { o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.body); }
  const r = await fetch('/api/admin/' + path, o);
  if (opts.raw) { if (!r.ok) throw new Error('Request failed (' + r.status + ')'); return r; }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { showLogin(); throw new Error('Please log in again'); }
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}
function toast(msg, err) { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(t._t); t._t = setTimeout(() => t.className = 'toast', 3200); }
const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message, true); } };

/* ---------- state ---------- */
const S = { content: null, saved: null, dirty: false, me: {}, view: 'dashboard', stats: {} };
function markDirty() { S.dirty = true; $('#dirty').hidden = false; $('#saveBtn').disabled = false; }
function markClean() { S.dirty = false; $('#dirty').hidden = true; $('#saveBtn').disabled = true; }
window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
const save = guard(async () => {
  $('#saveBtn').disabled = true;
  const r = await api('content', { method: 'PUT', body: S.content });
  S.content.updatedAt = r.updatedAt; S.saved = clone(S.content); markClean(); toast('Saved ✓ – the website is updated');
});

/* ---------- login ---------- */
function showLogin() { $('#app').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { await api('login', { method: 'POST', body: { password: $('#pw').value } }); $('#pw').value = ''; boot(); }
  catch (err) { $('#loginErr').textContent = err.message; }
});
$('#logout').addEventListener('click', guard(async () => { if (S.dirty && !confirm('You have unsaved changes. Log out anyway?')) return; await api('logout', { method: 'POST' }); location.reload(); }));
$('#saveBtn').addEventListener('click', save);
$('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('open'));
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (S.dirty) save(); } });

/* ---------- navigation ---------- */
const VIEWS = [
  ['Overview', [['dashboard', 'Dashboard']]],
  ['Sales', [['orders', 'Orders']]],
  ['Catalogue', [['products', 'Products'], ['partners', 'Partners & Brands'], ['images', 'Product Images']]],
  ['Website', [['sections', 'Page Content'], ['media', 'Media Library']]],
  ['SEO', [['seo', 'SEO & Tracking'], ['seofiles', 'Sitemap · Robots · llms.txt']]],
  ['Inbox', [['messages', 'Messages'], ['subscribers', 'Subscribers']]],
  ['System', [['store', 'Store & Delivery'], ['settings', 'Settings'], ['backup', 'Backup & History']]]
];
function renderNav() {
  const nav = $('#nav'); nav.innerHTML = '';
  VIEWS.forEach(([grp, items]) => {
    nav.append(h('div', { class: 'grp' }, grp));
    items.forEach(([k, label]) => {
      const badge = k === 'messages' && S.stats.unread ? h('i', {}, S.stats.unread) : k === 'orders' && S.stats.newOrders ? h('i', { style: 'background:#C31D37;color:#fff' }, S.stats.newOrders) : k === 'products' ? h('i', {}, S.content.products.length) : null;
      nav.append(h('a', { href: '#' + k, class: S.view === k ? 'on' : '' }, label, badge));
    });
  });
}
window.addEventListener('hashchange', () => go(location.hash.slice(1) || 'dashboard'));
function go(view, arg) {
  const all = VIEWS.flatMap(v => v[1]); const item = all.find(x => x[0] === view) || all[0];
  S.view = item[0]; $('#viewTitle').textContent = item[1]; $('#side').classList.remove('open');
  renderNav(); const v = $('#view'); v.innerHTML = ''; window.scrollTo(0, 0);
  (R[S.view] || R.dashboard)(v, arg);
}

/* ---------- reusable fields ---------- */
function field(label, input, hint) { return h('div', { class: 'f' }, h('label', {}, label), input, hint ? h('div', { class: 'hint' }, hint) : null); }
function text(obj, key, opts = {}) {
  const tag = opts.area ? 'textarea' : 'input';
  const el = h(tag, { type: opts.type || 'text', value: obj[key] == null ? '' : obj[key], placeholder: opts.placeholder || '', rows: opts.rows || null, class: opts.code ? 'code' : null });
  if (opts.area) el.value = obj[key] == null ? '' : obj[key];
  el.addEventListener('input', () => { obj[key] = opts.number ? Number(el.value) : el.value; markDirty(); opts.onInput && opts.onInput(el.value); });
  return el;
}
function lines(obj, key) { const el = h('textarea', { rows: 4 }); el.value = (obj[key] || []).join('\n'); el.addEventListener('input', () => { obj[key] = el.value.split('\n').map(x => x.trim()).filter(Boolean); markDirty(); }); return el; }
function counter(input, min, max) {
  const c = h('span', { class: 'count' });
  const upd = () => { const n = input.value.length; c.textContent = `${n} characters · ideal ${min}–${max}`; c.className = 'count ' + (n === 0 ? 'bad' : n < min ? 'warn' : n <= max ? 'ok' : 'bad'); };
  input.addEventListener('input', upd); upd(); return c;
}
function serp(titleEl, descEl, urlPath) {
  const box = h('div', { class: 'serp' }, h('div', { class: 'u' }), h('div', { class: 't' }), h('div', { class: 'd' }));
  const base = (S.content.settings.siteUrl || '').replace(/\/$/, '');
  const upd = () => { box.querySelector('.u').textContent = base.replace(/^https?:\/\//, '') + ' › ' + urlPath.replace(/^\/|\/$/g, '').replace(/\//g, ' › '); const t = titleEl.value || '(no title)'; box.querySelector('.t').textContent = t.length > 62 ? t.slice(0, 60) + '…' : t; const d = descEl.value || '(no description)'; box.querySelector('.d').textContent = d.length > 162 ? d.slice(0, 158) + '…' : d; };
  titleEl.addEventListener('input', upd); descEl.addEventListener('input', upd); upd(); return box;
}
function seoBlock(obj, tKey, dKey, urlPath, ogKey) {
  const t = text(obj, tKey, { placeholder: 'SEO title' }), d = text(obj, dKey, { area: true, rows: 3, placeholder: 'Meta description' });
  return h('div', {}, field('SEO title', t), counter(t, 45, 62), h('br'), field('Meta description', d), counter(d, 120, 160), serp(t, d, urlPath), ogKey ? h('div', { style: 'margin-top:14px' }, field('Social share image (Open Graph) – optional', imageField(obj, ogKey), 'Shown when the page is shared on WhatsApp, Facebook, LinkedIn. 1200×630 recommended.')) : null);
}

/* ---------- image handling ---------- */
function readFile(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
async function compress(file) {
  if (file.type === 'image/gif' || (file.size < 1.2e6 && file.type !== 'image/heic')) return { name: file.name, data: await readFile(file) };
  const url = await readFile(file); const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const max = 2000, k = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
  const ctx = cv.getContext('2d'); const png = file.type === 'image/png';
  if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); }
  ctx.drawImage(img, 0, 0, cv.width, cv.height);
  let data = cv.toDataURL(png ? 'image/webp' : 'image/jpeg', .85), ext = png ? '.webp' : '.jpg';
  if (png && !data.startsWith('data:image/webp')) { data = cv.toDataURL('image/png'); ext = '.png'; }
  return { name: file.name.replace(/\.[^.]+$/, '') + ext, data };
}
async function uploadFiles(files) {
  const out = [];
  for (const f of files) { if (!/^image\//.test(f.type)) { toast(f.name + ' is not an image', true); continue; } toast('Uploading ' + f.name + '…'); const c = await compress(f); const r = await api('upload', { method: 'POST', body: { filename: c.name, data: c.data } }); out.push(r); }
  if (out.length) toast(`Uploaded ${out.length} image${out.length > 1 ? 's' : ''} ✓`);
  return out;
}
function imageField(obj, key) {
  const pv = h('div', { class: 'pv' });
  const inp = h('input', { type: 'text', value: obj[key] || '', placeholder: '/uploads/… or https://…' });
  const upd = () => { pv.style.backgroundImage = obj[key] ? `url("${String(obj[key]).replace(/"/g, '%22')}")` : 'none'; inp.value = obj[key] || ''; };
  inp.addEventListener('input', () => { obj[key] = inp.value.trim(); markDirty(); upd(); });
  const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: guard(async () => { const r = await uploadFiles([...file.files]); if (r[0]) { obj[key] = r[0].url; markDirty(); upd(); } file.value = ''; }) });
  const wrap = h('div', { class: 'imgf' }, pv, h('div', { class: 'ctl' }, inp, h('div', { class: 'row' },
    h('button', { class: 'btn sm', type: 'button', onclick: () => file.click() }, '⬆ Upload'),
    h('button', { class: 'btn sm soft', type: 'button', onclick: () => pickMedia(url => { obj[key] = url; markDirty(); upd(); }) }, 'Choose from library'),
    obj[key] ? h('a', { class: 'btn sm soft', href: obj[key], target: '_blank' }, 'Open') : null), file));
  upd(); return wrap;
}
const pickMedia = guard(async cb => {
  const list = await api('media');
  const grid = h('div', { class: 'media' }, list.length ? list.map(m => h('div', { class: 'mitem', onclick: () => { cb(m.url); closeModal(); } }, h('div', { class: 'im', style: `background-image:url("${m.url}")` }), h('div', { class: 'n' }, m.name))) : h('p', { class: 'empty' }, 'No uploads yet – use “Upload” instead.'));
  openModal('Choose an image', grid);
});
function openModal(title, body) { $('#modalTitle').textContent = title; const b = $('#modalBody'); b.innerHTML = ''; b.append(body); $('#modal').classList.add('open'); }
function closeModal() { $('#modal').classList.remove('open'); }
$('#modalX').addEventListener('click', closeModal);
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });

/* ---------- generic object editor (page sections) ---------- */
const LABELS = { introEyebrow: 'Intro – small label', introTitle: 'Intro – headline', introTitleEm: 'Intro – highlighted words', introText: 'Intro – paragraph', outroEyebrow: 'Final screen – small label', outroTitle: 'Final screen – headline', outroTitleEm: 'Final screen – highlighted words', outroText: 'Final screen – paragraph', eyebrow: 'Small label above title', title: 'Title', titleEm: 'Highlighted words', titleEnd: 'Title ending', text: 'Paragraph', items: 'Items', label: 'Label', mission: 'Mission (circle badge)', image: 'Image', why: 'Why choose us', button: 'Button text', enabled: 'Show this section', packImage: 'Pack image', product: 'Linked product', note: 'Small note', facts: 'Facts (circles)', value: 'Value', categories: 'Category chips (one per line)', image1: 'Image 1', label1Small: 'Image 1 – small label', label1: 'Image 1 – caption', image2: 'Image 2', label2Small: 'Image 2 – small label', label2: 'Image 2 – caption', services: 'Services (one per line)', details: 'Extra paragraphs on Regional Agent page (one per line)', background: 'Background image', mapQuery: 'Google Map location', newsletterText: 'Newsletter text' };
const SECTION_NAMES = { hero: 'Home · Hero animation', gifts: 'Home · Three symbols of Athena', about: 'About section', partners: 'Partners intro', spotlight: 'Product spotlight (Energy Boost)', favourites: 'Customer favourites carousel', catalog: 'Product catalogue intro', shop: 'Shopping & delivery', regional: 'Regional agent', cta: 'Contact call-to-action', contact: 'Contact page', footer: 'Footer' };
const human = k => LABELS[k] || k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
const isImgKey = k => /(image|img|background|logo|ogimage)\d*$/i.test(k);
function objEditor(obj) {
  const box = h('div');
  Object.keys(obj).forEach(k => {
    const v = obj[k];
    if (k === 'product') { const sel = h('select', { onchange: () => { obj[k] = sel.value; markDirty(); } }, S.content.products.map(p => h('option', { value: p.slug, selected: p.slug === v }, p.name))); box.append(field(human(k), sel)); }
    else if (typeof v === 'boolean') { const cb = h('input', { type: 'checkbox', checked: v, onchange: () => { obj[k] = cb.checked; markDirty(); } }); box.append(h('label', { class: 'check f' }, cb, human(k))); }
    else if (typeof v === 'string' && isImgKey(k)) box.append(field(human(k), imageField(obj, k)));
    else if (typeof v === 'string' || typeof v === 'number') box.append(field(human(k), text(obj, k, { area: typeof v === 'string' && (v.length > 80 || /text|description|note|mission/i.test(k)), rows: 3 })));
    else if (Array.isArray(v) && (v.length === 0 || typeof v[0] === 'string')) box.append(field(human(k), lines(obj, k), 'One per line'));
    else if (Array.isArray(v)) box.append(listEditor(obj, k));
    else if (v && typeof v === 'object') box.append(h('fieldset', {}, h('legend', {}, human(k)), objEditor(v)));
  });
  return box;
}
function listEditor(obj, k) {
  const wrap = h('fieldset', {}, h('legend', {}, human(k)));
  const draw = () => {
    wrap.querySelectorAll('.rep,.addrow').forEach(e => e.remove());
    obj[k].forEach((it, i) => wrap.append(h('div', { class: 'rep' }, h('div', { class: 'rep-head' }, `#${i + 1}`, h('div', { class: 'acts' },
      i > 0 ? h('button', { class: 'btn sm soft', type: 'button', onclick: () => { [obj[k][i - 1], obj[k][i]] = [obj[k][i], obj[k][i - 1]]; markDirty(); draw(); } }, '↑') : null,
      h('button', { class: 'btn sm danger', type: 'button', onclick: () => { if (confirm('Remove this item?')) { obj[k].splice(i, 1); markDirty(); draw(); } } }, 'Remove'))), objEditor(it))));
    wrap.append(h('div', { class: 'addrow' }, h('button', { class: 'btn sm soft', type: 'button', onclick: () => { const tpl = obj[k][0] ? Object.fromEntries(Object.entries(obj[k][0]).map(([a, b]) => [a, typeof b === 'string' ? '' : Array.isArray(b) ? [] : b])) : { title: '', text: '' }; obj[k].push(tpl); markDirty(); draw(); } }, '+ Add item')));
  };
  draw(); return wrap;
}

/* ================= VIEWS ================= */
const R = {};

R.dashboard = guard(async v => {
  S.stats = await api('stats'); renderNav();
  const st = S.stats;
  v.append(h('div', { class: 'stats' },
    h('a', { class: 'stat', href: '#orders', style: 'text-decoration:none' }, h('b', { style: st.newOrders ? 'color:#C31D37' : '' }, st.newOrders), h('span', {}, `New orders (${st.orders} total)`)),
    h('div', { class: 'stat' }, h('b', {}, money(st.pipeline)), h('span', {}, 'Open orders value')),
    h('div', { class: 'stat' }, h('b', {}, money(st.revenue)), h('span', {}, 'Delivered revenue')),
    h('div', { class: 'stat' }, h('b', {}, `${st.forSale}/${st.published}`), h('span', {}, 'Products for sale / live'))),
    h('div', { class: 'stats' },
    h('div', { class: 'stat' }, h('b', {}, st.published), h('span', {}, 'Published products')),
    h('div', { class: 'stat' }, h('b', {}, st.partners), h('span', {}, 'Partners')),
    h('div', { class: 'stat' }, h('b', {}, st.unread), h('span', {}, `Unread messages (${st.messages} total)`)),
    h('div', { class: 'stat' }, h('b', {}, st.subscribers), h('span', {}, 'Newsletter subscribers'))));
  const remote = S.content.products.filter(p => /^https?:/.test(p.image)).length;
  if (remote) v.append(h('div', { class: 'note warn' }, `${remote} product images are still loaded from another website. `, h('a', { href: '#images' }, 'Import them to this server →')));
  try { const miss = (await api('legacy-status')).filter(x => !x.stored).length; if (miss) v.append(h('div', { class: 'note warn' }, `${miss} original product images / logos are missing. `, h('a', { href: '#images' }, 'Restore them now →'))); } catch (e) {}
  if (!S.me.envPassword) v.append(h('div', { class: 'note' }, 'Tip: set an ADMIN_PASSWORD secret on your host, or change the password in Settings.'));
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Quick actions'), h('div', { class: 'row' },
    h('a', { class: 'btn', href: '#products', onclick: e => { e.preventDefault(); location.hash = 'products'; setTimeout(() => R.editProduct(null), 80); } }, '+ Add product'),
    h('a', { class: 'btn soft', href: '#sections' }, 'Edit page content'), h('a', { class: 'btn soft', href: '#seo' }, 'SEO titles & descriptions'),
    h('a', { class: 'btn soft', href: '#images' }, 'Export product images'), h('a', { class: 'btn soft', href: '/', target: '_blank' }, 'View website ↗'))),
    h('div', { class: 'card' }, h('h3', {}, 'Site status'), h('p', {}, `Content last saved: ${st.updatedAt ? new Date(st.updatedAt).toLocaleString() : '—'}`), h('p', {}, `Media files: ${st.media}`), h('p', { class: 'hint' }, `Storage: ${S.me.dataDir || ''}`)));
});

/* ----- products ----- */
R.products = v => {
  const c = S.content; let q = '', pf = 'all';
  const tbody = h('tbody');
  const draw = () => {
    tbody.innerHTML = '';
    c.products.forEach((p, i) => {
      if (pf !== 'all' && p.partner !== pf) return;
      if (q && !(p.name + ' ' + p.slug).toLowerCase().includes(q)) return;
      const fav = h('input', { type: 'checkbox', checked: !!p.featured, title: 'Show in “Customer favourites”', onchange: () => { p.featured = fav.checked; markDirty(); } });
      tbody.append(h('tr', {},
        h('td', {}, h('img', { class: 'th', src: p.image, alt: '', loading: 'lazy' })),
        h('td', { style: 'cursor:pointer', onclick: () => R.editProduct(i) }, h('b', {}, p.name), h('div', { class: 'hint' }, '/product/' + p.slug + '/')),
        h('td', { class: 'hide-m' }, (c.partners.find(x => x.slug === p.partner) || {}).name || p.partner),
        h('td', { class: 'hide-m' }, Number(p.priceValue) > 0 || (p.variants || []).length ? (p.variants || []).length ? `${p.variants.length} options` : money(p.priceValue) : '—'),
        h('td', {}, h('span', { class: 'badge ' + (p.status === 'draft' ? 'draft' : '') }, p.status === 'draft' ? 'Draft' : 'Live'), ' ', sellableA(p) ? h('span', { class: 'badge', style: 'background:#e4f6ec;color:#1d8a4a' }, '🛒 For sale') : h('span', { class: 'badge', style: 'background:#f1f4f8;color:#7d8ea3' }, p.purchasable && p.inStock === false ? 'Out of stock' : 'Display only')),
        h('td', { class: 'hide-m' }, fav),
        h('td', {}, h('div', { class: 'acts' },
          i > 0 ? h('button', { class: 'btn sm soft', title: 'Move up', onclick: () => { [c.products[i - 1], c.products[i]] = [c.products[i], c.products[i - 1]]; markDirty(); draw(); } }, '↑') : null,
          h('button', { class: 'btn sm', onclick: () => R.editProduct(i) }, 'Edit'),
          h('button', { class: 'btn sm soft hide-m', onclick: () => { const d = clone(p); d.name += ' (copy)'; d.slug = slugify(d.name); d.status = 'draft'; c.products.splice(i + 1, 0, d); markDirty(); draw(); } }, 'Duplicate'),
          h('a', { class: 'btn sm soft hide-m', href: '/product/' + p.slug + '/', target: '_blank' }, '↗'),
          h('button', { class: 'btn sm danger', onclick: () => { if (confirm(`Delete “${p.name}”?`)) { c.products.splice(i, 1); markDirty(); draw(); renderNav(); } } }, 'Delete')))));
    });
    if (!tbody.children.length) tbody.append(h('tr', {}, h('td', { colspan: 7, class: 'empty' }, 'No products found')));
  };
  const search = h('input', { type: 'search', placeholder: 'Search products…', oninput: () => { q = search.value.toLowerCase(); draw(); } });
  const sel = h('select', { onchange: () => { pf = sel.value; draw(); } }, h('option', { value: 'all' }, 'All partners'), c.partners.map(p => h('option', { value: p.slug }, p.name)));
  v.append(h('div', { class: 'card' }, h('div', { class: 'row', style: 'margin-bottom:14px' }, h('div', { style: 'flex:1;min-width:200px' }, search), h('div', { style: 'min-width:180px' }, sel), h('button', { class: 'btn', onclick: () => R.editProduct(null) }, '+ Add product')),
    h('div', { style: 'overflow:auto' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', {}, 'Product'), h('th', { class: 'hide-m' }, 'Partner'), h('th', { class: 'hide-m' }, 'Price'), h('th', {}, 'Status'), h('th', { class: 'hide-m' }, 'Fav.'), h('th', {}, ''))), tbody)),
    h('p', { class: 'hint', style: 'margin-top:10px' }, 'Tick “Fav.” to show a product in the “Customer favourites” carousel. Remember to press Save changes.')));
  draw();
};
function saleCard(p) {
  const box = h('div', { class: 'card' });
  const draw = () => {
    box.innerHTML = '';
    const buy = h('input', { type: 'checkbox', checked: !!p.purchasable, onchange: () => { p.purchasable = buy.checked; markDirty(); draw(); } });
    const stock = h('input', { type: 'checkbox', checked: p.inStock !== false, onchange: () => { p.inStock = stock.checked; markDirty(); } });
    const price = h('input', { type: 'number', min: 0, step: '0.001', value: p.priceValue || '', placeholder: '0.000', oninput: () => { p.priceValue = Number(price.value) || 0; markDirty(); }, onchange: () => draw() });
    const vtxt = h('textarea', { rows: 3, placeholder: '60 ml | 4.500\n100 ml | 6.250' }); vtxt.value = (p.variants || []).map(v => `${v.name} | ${v.price}`).join('\n');
    vtxt.addEventListener('change', () => draw());
    vtxt.addEventListener('input', () => { p.variants = vtxt.value.split('\n').map(l => l.split('|')).filter(a => a[0] && a[0].trim()).map(a => ({ name: a[0].trim(), price: Number(String(a[1] || '').replace(/[^0-9.]/g, '')) || 0 })); markDirty(); });
    box.append(h('h3', {}, 'Selling', sellableA(p) ? h('span', { class: 'badge', style: 'background:#e4f6ec;color:#1d8a4a' }, '🛒 Customers can buy') : h('span', { class: 'badge', style: 'background:#f1f4f8;color:#7d8ea3' }, 'Display only')),
      h('label', { class: 'check f' }, buy, 'Sell online – show “Add to cart”'),
      h('p', { class: 'hint', style: 'margin:-6px 0 12px' }, 'Untick to show the product for information only, with a “Read more” button and WhatsApp enquiry.'),
      h('div', { class: 'grid g2' }, field(`Price (${(S.content.settings.store || {}).currency || 'JOD'})`, price, 'Leave 0 for “Ask for price”'), h('div', {}, h('label', { class: 'check f', style: 'margin-top:28px' }, stock, 'In stock'))),
      field('Options with their own price (optional)', vtxt, 'One per line: name | price  –  e.g. “100 ml | 6.250”. Customers choose one; overrides the single price.'),
      p.purchasable && !sellableA(p) ? h('div', { class: 'note warn' }, 'Add a price (or options with prices) and tick “In stock” so customers can buy it.') : null);
  };
  draw(); return box;
}
R.editProduct = idx => {
  const c = S.content, isNew = idx == null;
  const p = isNew ? { slug: '', name: '', partner: c.partners[0].slug, image: '', priceValue: 0, purchasable: false, inStock: true, variants: [], imageFit: 'cover', sizes: [], tagline: '', description: '', points: [], warning: '', featured: false, status: 'published', seoTitle: '', seoDescription: '' } : c.products[idx];
  const v = $('#view'); v.innerHTML = ''; $('#viewTitle').textContent = isNew ? 'New product' : 'Edit · ' + p.name;
  let slugTouched = !isNew;
  const slugIn = text(p, 'slug', { placeholder: 'auto-generated-from-name', onInput: () => { slugTouched = true; } });
  const nameIn = text(p, 'name', { onInput: val => { if (!slugTouched) { p.slug = slugify(val); slugIn.value = p.slug; } } });
  const partnerSel = h('select', { onchange: () => { p.partner = partnerSel.value; markDirty(); } }, c.partners.map(x => h('option', { value: x.slug, selected: x.slug === p.partner }, `${x.name} (${x.country})`)));
  const statusSel = h('select', { onchange: () => { p.status = statusSel.value; markDirty(); } }, h('option', { value: 'published', selected: p.status !== 'draft' }, 'Published'), h('option', { value: 'draft', selected: p.status === 'draft' }, 'Draft (hidden)'));
  const fav = h('input', { type: 'checkbox', checked: !!p.featured, onchange: () => { p.featured = fav.checked; markDirty(); } });
  v.append(
    h('div', { class: 'row', style: 'margin-bottom:16px' }, h('a', { class: 'btn soft', href: '#products', onclick: () => setTimeout(() => go('products'), 0) }, '← All products'), h('span', { class: 'spacer' }), !isNew ? h('a', { class: 'btn soft', href: '/product/' + p.slug + '/', target: '_blank' }, 'View on site ↗') : null),
    h('div', { class: 'grid g2' },
      h('div', {}, h('div', { class: 'card' }, h('h3', {}, 'Product details'),
        field('Product name *', nameIn), field('URL slug *', slugIn, 'Lowercase letters, numbers and dashes. Changing it changes the page address.'),
        h('div', { class: 'grid g2' }, field('Partner / brand', partnerSel), field('Status', statusSel)),
        field('Short tagline', text(p, 'tagline')),
        field('Sizes / variants', lines(p, 'sizes'), 'One per line, e.g. 60 ml'),
        field('Description', text(p, 'description', { area: true, rows: 5 })),
        field('Key points / how to use', lines(p, 'points'), 'One per line'),
        field('Warning / safety note', text(p, 'warning', { area: true, rows: 2 })),
        h('label', { class: 'check f' }, fav, 'Show in “Customer favourites” carousel'))),
      h('div', {}, saleCard(p), h('div', { class: 'card' }, h('h3', {}, 'Product image'), imageField(p, 'image'),
          field('Image display', (() => { const sel = h('select', { onchange: () => { p.imageFit = sel.value; markDirty(); } }, h('option', { value: 'cover', selected: p.imageFit !== 'contain' }, 'Fill the frame (crop edges) – recommended'), h('option', { value: 'contain', selected: p.imageFit === 'contain' }, 'Show the whole image (white margins)')); return sel; })()),
          h('p', { class: 'hint', style: 'margin-top:4px' }, 'Square photos (min. 800×800) fill the frames perfectly.')),
        h('div', { class: 'card' }, h('h3', {}, 'SEO for this product'), h('p', { class: 'hint', style: 'margin-bottom:10px' }, 'Leave empty to auto-generate from the name and description.'), seoBlock(p, 'seoTitle', 'seoDescription', '/product/' + (p.slug || 'new') + '/')))),
    h('div', { class: 'row' }, isNew ? h('button', { class: 'btn', onclick: () => {
      if (!p.name || !p.slug) return toast('Name and slug are required', true);
      if (c.products.some(x => x.slug === p.slug)) return toast('Another product already uses this slug', true);
      c.products.push(p); markDirty(); save().then(() => go('products'));
    } }, 'Create product') : h('button', { class: 'btn', onclick: () => save() }, 'Save changes')));
  if (isNew) nameIn.focus();
};

/* ----- partners ----- */
R.partners = v => {
  const c = S.content;
  const draw = () => {
    v.innerHTML = '';
    v.append(h('div', { class: 'note' }, 'Partners appear as circle cards on the site and as filters in the catalogue. Each partner also gets its own page: /product-category/slug/'));
    c.partners.forEach((p, i) => {
      const used = c.products.filter(x => x.partner === p.slug).length;
      v.append(h('div', { class: 'card' }, h('h3', {}, `${p.name} · ${p.country}`, h('div', { class: 'acts' },
        i > 0 ? h('button', { class: 'btn sm soft', onclick: () => { [c.partners[i - 1], c.partners[i]] = [c.partners[i], c.partners[i - 1]]; markDirty(); draw(); } }, '↑') : null,
        h('a', { class: 'btn sm soft', href: `/product-category/${p.slug}/`, target: '_blank' }, '↗'),
        h('button', { class: 'btn sm danger', onclick: () => { if (used) return toast(`${used} products use this partner – move or delete them first`, true); if (confirm('Delete ' + p.name + '?')) { c.partners.splice(i, 1); markDirty(); draw(); } } }, 'Delete'))),
        h('div', { class: 'grid g2' }, h('div', {}, h('div', { class: 'grid g2' }, field('Name', text(p, 'name')), field('Country', text(p, 'country'))), field('Slug', text(p, 'slug'), used ? `Used by ${used} products – changing it also updates them.` : null), field('Description', text(p, 'description', { area: true, rows: 3 }))),
          h('div', {}, field('Logo', imageField(p, 'logo')), h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:800;margin:6px 0' }, 'SEO for the partner page'), seoBlock(p, 'seoTitle', 'seoDescription', `/product-category/${p.slug}/`))))));
    });
    v.append(h('button', { class: 'btn', onclick: () => { c.partners.push({ slug: 'new-partner-' + (c.partners.length + 1), name: 'New partner', country: '', logo: '', description: '', seoTitle: '', seoDescription: '' }); markDirty(); draw(); } }, '+ Add partner'));
  };
  // keep product links when a slug changes
  const before = c.partners.map(p => p.slug);
  v.addEventListener('change', () => { c.partners.forEach((p, i) => { if (before[i] && before[i] !== p.slug) { c.products.forEach(x => { if (x.partner === before[i]) x.partner = p.slug; }); before[i] = p.slug; } }); });
  draw();
};

/* ----- product images (export / import) ----- */
/* Read only the needed images out of a ZIP file in the browser (no full upload). */
async function zipImages(file, wanted) {
  const u8 = async (start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer());
  const tail = await u8(Math.max(0, file.size - 66000), file.size);
  let eocd = -1; for (let i = tail.length - 22; i >= 0; i--) if (tail[i] === 0x50 && tail[i + 1] === 0x4b && tail[i + 2] === 5 && tail[i + 3] === 6) { eocd = i; break; }
  if (eocd < 0) throw new Error('Not a valid ZIP file');
  const dv = new DataView(tail.buffer, tail.byteOffset);
  const count = dv.getUint16(eocd + 10, true), cdSize = dv.getUint32(eocd + 12, true), cdOff = dv.getUint32(eocd + 16, true);
  const cd = await u8(cdOff, cdOff + cdSize), cv = new DataView(cd.buffer);
  const out = []; let p = 0;
  for (let n = 0; n < count && p < cd.length; n++) {
    const method = cv.getUint16(p + 10, true), csize = cv.getUint32(p + 20, true), nlen = cv.getUint16(p + 28, true), elen = cv.getUint16(p + 30, true), clen = cv.getUint16(p + 32, true), loff = cv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(cd.slice(p + 46, p + 46 + nlen)); p += 46 + nlen + elen + clen;
    if (name.endsWith('/') || !wanted(name)) continue;
    const lh = await u8(loff, loff + 30), lv = new DataView(lh.buffer);
    const start = loff + 30 + lv.getUint16(26, true) + lv.getUint16(28, true);
    let data = await u8(start, start + csize);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    else if (method !== 0) continue;
    out.push({ name, data });
  }
  return out;
}
const b64 = u8 => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(new Blob([u8])); });
function legacyCard() {
  const box = h('div', { class: 'card' }, h('h3', {}, 'Restore original product images & logos'), h('p', { class: 'hint' }, 'Loading…'));
  const load = guard(async () => {
    const list = await api('legacy-status');
    const missing = list.filter(x => !x.stored);
    box.innerHTML = '';
    const multi = h('input', { type: 'file', multiple: true, accept: 'image/*,.zip,application/zip', hidden: true });
    const log = h('pre', { style: 'white-space:pre-wrap;font-size:13px;margin-top:10px' });
    multi.addEventListener('change', guard(async () => {
      const byName = new Map(); list.forEach(x => { const k = x.file.toLowerCase(); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(x.rel); });
      const lines = []; let done = 0;
      const put = async (name, u8) => { const rels = byName.get(name.split('/').pop().toLowerCase()); if (!rels) return; for (const rel of rels) { await api('legacy-upload', { method: 'POST', body: { rel, data: await b64(u8) } }); done++; lines.push('✓ ' + rel); log.textContent = lines.join('\n'); } };
      for (const f of multi.files) {
        if (/\.zip$/i.test(f.name)) { toast('Reading ZIP…'); const items = await zipImages(f, n => byName.has(n.split('/').pop().toLowerCase())); for (const it of items) await put(it.name, it.data); }
        else await put(f.name, new Uint8Array(await f.arrayBuffer()));
      }
      toast(done ? `Restored ${done} image${done > 1 ? 's' : ''} ✓` : 'No matching file names found', !done); multi.value = ''; setTimeout(load, 600);
    }));
    box.append(h('h3', {}, 'Restore original product images & logos', h('span', { class: 'badge', style: missing.length ? 'background:#fdecee;color:#C31D37' : 'background:#e4f6ec;color:#1d8a4a' }, missing.length ? `${missing.length} missing` : 'All restored ✓')),
      h('p', {}, 'These images used the old WordPress addresses (/wp-content/uploads/…). Upload the original files and they are matched by file name, stored permanently in the database and served at the same addresses (good for SEO).'),
      h('p', { class: 'hint', style: 'margin:6px 0 12px' }, 'Tip: in your old hosting (GoDaddy → File Manager → public_html/wp-content/uploads) compress the folder to a ZIP and select it here – only the needed images are read from it.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => multi.click() }, '⬆ Upload ZIP or images'), multi),
      log,
      h('div', { style: 'overflow:auto;margin-top:12px' }, h('table', {}, h('tbody', {}, list.map(x => {
        const one = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: guard(async () => { const f = one.files[0]; if (!f) return; await api('legacy-upload', { method: 'POST', body: { rel: x.rel, data: await b64(new Uint8Array(await f.arrayBuffer())) } }); toast('Image restored ✓'); load(); }) });
        return h('tr', {}, h('td', {}, x.stored ? h('img', { class: 'th', src: x.url + '?v=' + Date.now(), alt: '' }) : h('span', { class: 'badge', style: 'background:#fdecee;color:#C31D37' }, 'Missing')),
          h('td', {}, h('b', {}, x.usedBy.join(', ')), h('div', { class: 'hint' }, x.file)),
          h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn sm ' + (x.stored ? 'soft' : ''), onclick: () => one.click() }, x.stored ? 'Replace' : 'Upload'), one)));
      })))));
  });
  load(); return box;
}
R.images = v => {
  v.append(legacyCard());
  const c = S.content;
  const remote = c.products.filter(p => /^https?:/.test(p.image)).length + c.partners.filter(p => /^https?:/.test(p.logo)).length;
  const log = h('pre', { style: 'white-space:pre-wrap;font-size:13px;margin-top:12px' });
  v.append(
    h('div', { class: 'card' }, h('h3', {}, 'Download all product images (ZIP)'), h('p', {}, `Exports all ${c.products.length} product images and ${c.partners.length} partner logos in one ZIP file, each named after its product (e.g. products/eace-energy-gum.jpg).`), h('br'),
      h('button', { class: 'btn', onclick: guard(async e => { const b = e.target; b.disabled = true; b.textContent = 'Preparing ZIP…'; try { const r = await api('export-images', { raw: true }); const blob = await r.blob(); const a = h('a', { href: URL.createObjectURL(blob), download: `athena-product-images-${new Date().toISOString().slice(0, 10)}.zip` }); document.body.append(a); a.click(); a.remove(); toast(`ZIP ready: ${r.headers.get('X-Images-Ok')} images${+r.headers.get('X-Images-Failed') ? ', ' + r.headers.get('X-Images-Failed') + ' failed (see README in ZIP)' : ''}`); } finally { b.disabled = false; b.textContent = '⬇ Download images ZIP'; } }) }, '⬇ Download images ZIP')),
    h('div', { class: 'card' }, h('h3', {}, 'Import images from the old website'), h('p', {}, remote ? `${remote} images are still loaded from another website (e.g. the old athena-ds.com WordPress). Import copies them into this server’s Media Library and updates all links automatically – do this before switching the domain.` : 'All images are served by this server ✓ – old WordPress image addresses (/wp-content/uploads/…) are restored automatically and stored permanently.'), h('br'),
      h('button', { class: 'btn', disabled: !remote || S.dirty, onclick: guard(async e => { const b = e.target; b.disabled = true; b.textContent = 'Importing…'; const r = await api('import-images', { method: 'POST' }); log.textContent = r.log.join('\n'); toast(`Imported ${r.imported} images${r.failed ? ', ' + r.failed + ' failed' : ''}`, r.failed > 0); S.content = await api('content'); S.saved = clone(S.content); markClean(); b.textContent = 'Done'; }) }, '⇣ Import all images now'),
      S.dirty ? h('p', { class: 'hint' }, 'Save your changes first.') : null, log));
};

/* ----- page sections ----- */
R.sections = (v, key) => {
  const sec = S.content.sections; const keys = Object.keys(sec);
  const cur = key && sec[key] ? key : keys[0];
  const tabs = h('div', { class: 'tabs' }, keys.map(k => h('button', { class: k === cur ? 'on' : '', onclick: () => { v.innerHTML = ''; R.sections(v, k); } }, SECTION_NAMES[k] || human(k))));
  v.append(tabs, h('div', { class: 'card' }, h('h3', {}, SECTION_NAMES[cur] || human(cur), h('a', { class: 'btn sm soft', href: '/', target: '_blank' }, 'Preview site ↗')), objEditor(sec[cur])),
    h('p', { class: 'hint' }, 'Changes go live when you press “Save changes” (top right).'));
};

/* ----- media ----- */
R.media = guard(async v => {
  const list = await api('media');
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: guard(async () => { await uploadFiles([...input.files]); go('media'); }) });
  const drop = h('div', { class: 'drop', onclick: () => input.click() }, h('b', {}, 'Click or drop images here to upload'), h('div', { class: 'hint' }, 'JPG, PNG, WEBP, GIF · large photos are resized to 2000px automatically'));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', guard(async e => { e.preventDefault(); drop.classList.remove('over'); await uploadFiles([...e.dataTransfer.files]); go('media'); }));
  const used = JSON.stringify(S.content);
  v.append(drop, input, h('div', { class: 'media' }, list.length ? list.map(m => h('div', { class: 'mitem' }, h('div', { class: 'im', style: `background-image:url("${m.url}")` }), h('div', { class: 'n' }, m.name, h('div', { class: 'hint' }, `${Math.round(m.size / 1024)} KB${used.includes(m.url) ? ' · in use' : ''}`), h('div', { class: 'acts', style: 'justify-content:flex-start;margin-top:6px' },
    h('button', { class: 'btn sm soft', onclick: () => { navigator.clipboard.writeText(location.origin + m.url); toast('URL copied'); } }, 'Copy URL'),
    h('button', { class: 'btn sm danger', onclick: guard(async () => { if (used.includes(m.url) && !confirm('This image is used on the website. Delete anyway?')) return; if (!confirm('Delete ' + m.name + '?')) return; await api('media?name=' + encodeURIComponent(m.name), { method: 'DELETE' }); go('media'); }) }, 'Delete'))))) : h('p', { class: 'empty' }, 'No uploads yet')));
});

/* ----- SEO ----- */
R.seo = v => {
  const c = S.content, seo = c.seo, tr = c.settings.tracking;
  const PAGES = [['home', 'Home page', '/'], ['about', 'About us', '/about-athena-drug-store/'], ['partners', 'Partners & brands', '/brands-of-athena-drug-store/'], ['products', 'All products', '/products-of-athena-drug-store/'], ['regional', 'Regional agent', '/regional-agent/'], ['contact', 'Contact us', '/contact-us/']];
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Global'),
    h('div', { class: 'grid g2' }, field('Website address (canonical URL)', text(c.settings, 'siteUrl'), 'Used for canonical tags, sitemap and social sharing, e.g. https://athena-ds.com'), field('Title suffix', text(seo, 'titleSuffix'), 'Added after product & category titles'))),
    field('Default social share image', imageField(seo, 'defaultOgImage')));
  PAGES.forEach(([k, label, url]) => { seo.pages[k] = seo.pages[k] || { title: '', description: '', ogImage: '' }; v.append(h('div', { class: 'card' }, h('h3', {}, label, h('a', { class: 'btn sm soft', href: url, target: '_blank' }, url)), seoBlock(seo.pages[k], 'title', 'description', url, 'ogImage'))); });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Tracking & verification'),
    h('div', { class: 'grid g2' }, field('Google Analytics 4 – Measurement ID', text(tr, 'ga4', { placeholder: 'G-XXXXXXX' })), field('Google Tag Manager – Container ID', text(tr, 'gtm', { placeholder: 'GTM-XXXXXX' })),
      field('Meta (Facebook) Pixel ID', text(tr, 'facebookPixel')), field('Google Search Console – verification code', text(tr, 'googleVerification', { placeholder: 'content value of the meta tag' })),
      field('Bing Webmaster – verification code', text(tr, 'bingVerification'))),
    h('p', { class: 'hint' }, 'Product pages get Product + Breadcrumb structured data automatically; every page includes Pharmacy (LocalBusiness) schema.')));
};

/* ----- SEO files ----- */
R.seofiles = guard(async v => {
  const f = await api('seofiles'); const st = { robots: f.robots, llms: f.llms, sitemapMode: f.sitemapMode, sitemapCustom: f.sitemapCustom };
  const saveFiles = guard(async () => { await api('seofiles', { method: 'PUT', body: st }); toast('SEO files saved ✓'); });
  const fileLoader = (accept, cb) => { const i = h('input', { type: 'file', accept, hidden: true, onchange: async () => { const t = await i.files[0].text(); cb(t); i.value = ''; } }); return [i, h('button', { class: 'btn sm soft', type: 'button', onclick: () => i.click() }, '⬆ Upload file')]; };
  // sitemap
  const smArea = h('textarea', { class: 'code' }); smArea.value = st.sitemapCustom || ''; smArea.addEventListener('input', () => st.sitemapCustom = smArea.value);
  const modeSel = h('select', { onchange: () => { st.sitemapMode = modeSel.value; smWrap.hidden = st.sitemapMode !== 'custom'; } }, h('option', { value: 'auto', selected: st.sitemapMode !== 'custom' }, 'Automatic – always up to date (recommended)'), h('option', { value: 'custom', selected: st.sitemapMode === 'custom' }, 'Custom – use my uploaded sitemap'));
  const [smFile, smBtn] = fileLoader('.xml,text/xml', t => { smArea.value = t; st.sitemapCustom = t; st.sitemapMode = 'custom'; modeSel.value = 'custom'; smWrap.hidden = false; toast('Sitemap loaded – press Save SEO files'); });
  const smWrap = h('div', { hidden: st.sitemapMode !== 'custom' }, field('Custom sitemap.xml', smArea), h('div', { class: 'row' }, smBtn, smFile));
  // robots
  const rbArea = h('textarea', { class: 'code', style: 'min-height:160px', placeholder: f.robotsAuto }); rbArea.value = st.robots; rbArea.addEventListener('input', () => st.robots = rbArea.value);
  // llms
  const llArea = h('textarea', { class: 'code', placeholder: 'Leave empty to auto-generate from your content' }); llArea.value = st.llms; llArea.addEventListener('input', () => st.llms = llArea.value);
  const [llFile, llBtn] = fileLoader('.txt,.md,text/plain', t => { llArea.value = t; st.llms = t; toast('llms.txt loaded – press Save SEO files'); });
  v.append(
    h('div', { class: 'card' }, h('h3', {}, 'sitemap.xml', h('a', { class: 'btn sm soft', href: '/sitemap.xml', target: '_blank' }, 'Open ↗')), field('Mode', modeSel), smWrap,
      h('details', { style: 'margin-top:10px' }, h('summary', { style: 'cursor:pointer;font-weight:800' }, 'View the automatic sitemap'), h('pre', { style: 'white-space:pre-wrap;font-size:12px;max-height:300px;overflow:auto' }, f.sitemapAuto)),
      h('p', { class: 'hint' }, 'Submit ' + f.base + '/sitemap.xml in Google Search Console.')),
    h('div', { class: 'card' }, h('h3', {}, 'robots.txt', h('a', { class: 'btn sm soft', href: '/robots.txt', target: '_blank' }, 'Open ↗')), field('Custom robots.txt', rbArea, 'Leave empty to use the automatic version shown in grey.')),
    h('div', { class: 'card' }, h('h3', {}, 'llms.txt (for AI assistants)', h('a', { class: 'btn sm soft', href: '/llms.txt', target: '_blank' }, 'Open ↗')), h('p', { class: 'hint', style: 'margin-bottom:10px' }, 'A plain-text summary of your site for ChatGPT, Claude, Perplexity and other AI tools. Empty = generated automatically from your products and pages.'),
      field('llms.txt content', llArea), h('div', { class: 'row' }, llBtn, llFile, h('button', { class: 'btn sm soft', type: 'button', onclick: () => { llArea.value = f.llmsAuto; st.llms = f.llmsAuto; } }, 'Start from automatic version'))),
    h('div', { class: 'row', style: 'margin-bottom:22px' }, h('button', { class: 'btn', onclick: saveFiles }, 'Save SEO files')));
  // root / verification files
  const roots = await api('rootfiles');
  const rf = h('input', { type: 'file', hidden: true, multiple: true, onchange: guard(async () => { for (const file of rf.files) await api('rootfiles', { method: 'POST', body: { filename: file.name, data: await readFile(file) } }); toast('Uploaded ✓'); go('seofiles'); }) });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Verification & root files'), h('p', { class: 'hint', style: 'margin-bottom:12px' }, 'Upload files that must live at the root of your domain, e.g. Google Search Console “googleXXXX.html”, Bing “BingSiteAuth.xml”, Apple/Meta domain files (.html .txt .xml .json).'),
    roots.length ? h('table', {}, h('tbody', {}, roots.map(r => h('tr', {}, h('td', {}, h('a', { href: r.url, target: '_blank' }, r.url)), h('td', {}, `${r.size} B`), h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn sm danger', onclick: guard(async () => { if (!confirm('Delete ' + r.name + '?')) return; await api('rootfiles?name=' + encodeURIComponent(r.name), { method: 'DELETE' }); go('seofiles'); }) }, 'Delete'))))))) : h('p', { class: 'empty' }, 'No files uploaded'),
    h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn soft', onclick: () => rf.click() }, '⬆ Upload root file'), rf)));
});

/* ----- messages ----- */
R.messages = guard(async v => {
  const list = await api('messages');
  if (!list.length) return v.append(h('p', { class: 'empty' }, 'No messages yet. Messages sent from the Contact page will appear here.'));
  const csv = () => { const rows = [['Date', 'Name', 'Email', 'Phone', 'Subject', 'Message']].concat(list.map(m => [m.date, m.name, m.email, m.phone, m.subject, m.message])); download('athena-messages.csv', rows.map(r => r.map(x => `"${String(x || '').replace(/"/g, '""')}"`).join(',')).join('\n')); };
  v.append(h('div', { class: 'row', style: 'margin-bottom:14px' }, h('span', { class: 'spacer' }), h('button', { class: 'btn soft', onclick: csv }, 'Export CSV')));
  list.forEach(m => v.append(h('div', { class: 'msg' + (m.read ? '' : ' unread') },
    h('div', { class: 'row' }, h('b', {}, m.name), m.read ? null : h('span', { class: 'badge unread' }, 'New'), h('span', { class: 'badge' }, m.subject || 'Message'), h('span', { class: 'spacer' }), h('span', { class: 'meta' }, new Date(m.date).toLocaleString())),
    h('div', { class: 'meta' }, h('a', { href: 'mailto:' + m.email }, m.email), m.phone ? ' · ' : '', m.phone ? h('a', { href: 'tel:' + m.phone }, m.phone) : ''),
    h('p', {}, m.message),
    h('div', { class: 'acts', style: 'margin-top:10px;justify-content:flex-start' },
      h('a', { class: 'btn sm', href: `mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'Your message to Athena Drug Store'))}` }, 'Reply by email'),
      m.phone ? h('a', { class: 'btn sm soft', target: '_blank', href: 'https://wa.me/' + m.phone.replace(/\D/g, '') }, 'WhatsApp') : null,
      h('button', { class: 'btn sm soft', onclick: guard(async () => { await api('messages', { method: 'PATCH', body: { id: m.id, read: !m.read } }); go('messages'); }) }, m.read ? 'Mark unread' : 'Mark read'),
      h('button', { class: 'btn sm danger', onclick: guard(async () => { if (!confirm('Delete this message?')) return; await api('messages?id=' + encodeURIComponent(m.id), { method: 'DELETE' }); go('messages'); }) }, 'Delete')))));
  S.stats.unread = list.filter(x => !x.read).length; renderNav();
});
function download(name, text) { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })), download: name }); document.body.append(a); a.click(); a.remove(); }

/* ----- subscribers ----- */
R.subscribers = guard(async v => {
  const list = await api('subscribers');
  v.append(h('div', { class: 'card' }, h('h3', {}, `${list.length} subscribers`, h('button', { class: 'btn sm soft', onclick: () => download('athena-subscribers.csv', 'email,date\n' + list.map(s => `${s.email},${s.date}`).join('\n')) }, 'Export CSV')),
    list.length ? h('table', {}, h('tbody', {}, list.map(s => h('tr', {}, h('td', {}, s.email), h('td', { class: 'hide-m' }, new Date(s.date).toLocaleDateString()), h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn sm danger', onclick: guard(async () => { if (!confirm('Remove ' + s.email + '?')) return; await api('subscribers?email=' + encodeURIComponent(s.email), { method: 'DELETE' }); go('subscribers'); }) }, 'Remove'))))))) : h('p', { class: 'empty' }, 'No subscribers yet')));
});

/* ----- orders ----- */
R.orders = guard(async (v, openId) => {
  const list = await api('orders');
  S.stats.newOrders = list.filter(o => o.status === 'new').length; renderNav();
  let f = 'all', q = '';
  const tbody = h('tbody');
  const draw = () => {
    tbody.innerHTML = '';
    list.filter(o => (f === 'all' || o.status === f) && (!q || (o.number + ' ' + o.customer.name + ' ' + o.customer.phone).toLowerCase().includes(q))).forEach(o => tbody.append(h('tr', { style: 'cursor:pointer', onclick: () => orderDetail(o, list, draw) },
      h('td', {}, h('b', {}, o.number), h('div', { class: 'hint' }, new Date(o.date).toLocaleString())),
      h('td', {}, o.customer.name, h('div', { class: 'hint' }, o.customer.phone)),
      h('td', { class: 'hide-m' }, o.items.reduce((a, i) => a + i.qty, 0) + ' items', h('div', { class: 'hint' }, o.customer.zone)),
      h('td', {}, h('b', {}, money(o.total)), h('div', { class: 'hint' }, o.payment === 'cliq' ? 'CliQ' : 'Cash on delivery')),
      h('td', {}, stBadge(o.status)))));
    if (!tbody.children.length) tbody.append(h('tr', {}, h('td', { colspan: 5, class: 'empty' }, list.length ? 'No orders match' : 'No orders yet. When customers check out, their orders appear here.')));
  };
  const tabs = h('div', { class: 'tabs' }, [['all', 'All']].concat(STATUSES).map(s => h('button', { class: s[0] === f ? 'on' : '', onclick: e => { f = s[0]; tabs.querySelectorAll('button').forEach(b => b.classList.remove('on')); e.target.classList.add('on'); draw(); } }, `${s[1]} (${s[0] === 'all' ? list.length : list.filter(o => o.status === s[0]).length})`)));
  const search = h('input', { type: 'search', placeholder: 'Search order number, name or phone…', oninput: () => { q = search.value.toLowerCase(); draw(); } });
  const csv = () => download('athena-orders.csv', [['Order', 'Date', 'Status', 'Name', 'Phone', 'Email', 'Area', 'Address', 'Payment', 'Items', 'Subtotal', 'Delivery', 'Total']].concat(list.map(o => [o.number, o.date, o.status, o.customer.name, o.customer.phone, o.customer.email, o.customer.zone, o.customer.address, o.payment, o.items.map(i => `${i.qty}x ${i.name}${i.variant ? ' (' + i.variant + ')' : ''}`).join('; '), o.subtotal, o.delivery, o.total])).map(r => r.map(x => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`).join(',')).join('\n'));
  v.append(tabs, h('div', { class: 'card' }, h('div', { class: 'row', style: 'margin-bottom:12px' }, h('div', { style: 'flex:1;min-width:220px' }, search), h('button', { class: 'btn soft', onclick: csv }, 'Export CSV'), h('button', { class: 'btn soft', onclick: () => go('orders') }, '↻ Refresh')),
    h('div', { style: 'overflow:auto' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Order'), h('th', {}, 'Customer'), h('th', { class: 'hide-m' }, 'Items'), h('th', {}, 'Total'), h('th', {}, 'Status'))), tbody))));
  draw();
  if (openId) { const o = list.find(x => x.id === openId || x.number === openId); if (o) orderDetail(o, list, draw); }
});
function orderDetail(o, list, redraw) {
  const c = o.customer;
  const phoneIntl = c.phone.replace(/\D/g, '').replace(/^0/, '962');
  const note = h('textarea', { rows: 3, placeholder: 'Internal note (only visible to admins)' }); note.value = o.adminNote || '';
  const update = guard(async body => { const r = await api('orders', { method: 'PATCH', body: Object.assign({ id: o.id }, body) }); Object.assign(o, r.order); redraw(); S.stats.newOrders = list.filter(x => x.status === 'new').length; renderNav(); toast('Order updated ✓'); orderDetail(o, list, redraw); });
  const waMsg = `Hello ${c.name.split(' ')[0]}, this is Athena Drug Store about your order ${o.number} (${money(o.total)}). `;
  const body = h('div', {},
    h('div', { class: 'row', style: 'margin-bottom:14px' }, stBadge(o.status), h('span', { class: 'hint' }, new Date(o.date).toLocaleString()), h('span', { class: 'spacer' }), h('a', { class: 'btn sm soft', href: `/order/${o.number}/?k=${o.key}`, target: '_blank' }, 'Customer page ↗'), h('button', { class: 'btn sm soft', onclick: () => printInvoice(o) }, '🖨 Invoice')),
    h('div', { class: 'f' }, h('label', {}, 'Update status'), h('div', { class: 'row' }, STATUSES.map(s => h('button', { class: 'btn sm ' + (o.status === s[0] ? '' : 'soft'), onclick: () => o.status !== s[0] && update({ status: s[0] }) }, s[1])))),
    h('div', { class: 'grid g2' },
      h('div', { class: 'card', style: 'margin:0' }, h('h3', {}, 'Customer'), h('p', {}, h('b', {}, c.name)), h('p', {}, h('a', { href: 'tel:' + c.phone }, c.phone)), c.email ? h('p', {}, h('a', { href: 'mailto:' + c.email }, c.email)) : null, h('p', {}, `${c.zone} – ${c.address}`), c.notes ? h('p', { class: 'note', style: 'margin-top:8px' }, '“' + c.notes + '”') : null,
        h('div', { class: 'row', style: 'margin-top:10px' }, h('a', { class: 'btn sm', target: '_blank', href: `https://wa.me/${phoneIntl}?text=${encodeURIComponent(waMsg)}` }, 'WhatsApp customer'), h('a', { class: 'btn sm soft', href: 'tel:' + c.phone }, 'Call'))),
      h('div', { class: 'card', style: 'margin:0' }, h('h3', {}, 'Items'), o.items.map(i => h('div', { class: 'row', style: 'padding:6px 0;border-bottom:1px solid #E3EAF2;flex-wrap:nowrap' }, h('img', { src: i.image, style: 'width:44px;height:44px;object-fit:cover;border-radius:10px' }), h('div', { style: 'flex:1' }, h('b', {}, i.name), i.variant ? h('div', { class: 'hint' }, i.variant) : null, h('div', { class: 'hint' }, `${i.qty} × ${money(i.price)}`)), h('b', {}, money(i.total)))),
        h('p', { class: 'row' }, 'Subtotal', h('span', { class: 'spacer' }), money(o.subtotal)), h('p', { class: 'row' }, 'Delivery', h('span', { class: 'spacer' }), o.delivery ? money(o.delivery) : 'Free'), h('p', { class: 'row', style: 'font-size:18px' }, h('b', {}, 'Total'), h('span', { class: 'spacer' }), h('b', {}, money(o.total))), h('p', { class: 'hint' }, 'Payment: ' + (o.payment === 'cliq' ? 'CliQ transfer' : 'Cash on delivery')))),
    h('div', { class: 'f', style: 'margin-top:16px' }, h('label', {}, 'Internal note'), note, h('div', { class: 'row' }, h('button', { class: 'btn sm', onclick: () => update({ adminNote: note.value }) }, 'Save note'))),
    h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:800' }, 'Status history'), h('ul', { style: 'margin:8px 0 0 18px' }, (o.history || []).map(x => h('li', {}, `${(STATUSES.find(s => s[0] === x.status) || [0, x.status])[1]} – ${new Date(x.at).toLocaleString()}`)))),
    h('div', { class: 'row', style: 'margin-top:16px' }, h('span', { class: 'spacer' }), h('button', { class: 'btn sm danger', onclick: guard(async () => { if (!confirm(`Delete order ${o.number}? This cannot be undone.`)) return; await api('orders?id=' + encodeURIComponent(o.id), { method: 'DELETE' }); closeModal(); go('orders'); }) }, 'Delete order')));
  openModal(`Order ${o.number} · ${money(o.total)}`, body);
}
function printInvoice(o) {
  const s = S.content.settings, w = window.open('', '_blank');
  if (!w) return toast('Allow pop-ups to print the invoice', true);
  const e = x => esc(x);
  w.document.write(`<!DOCTYPE html><html><head><title>Invoice ${e(o.number)}</title><style>body{font-family:Arial,sans-serif;color:#0F2440;padding:40px;max-width:760px;margin:auto}h1{color:#1356A0;margin:0}table{width:100%;border-collapse:collapse;margin:24px 0}td,th{padding:10px;border-bottom:1px solid #ddd;text-align:left}th{background:#E8F5FD}.r{text-align:right}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #1356A0;padding-bottom:16px}.tot td{font-weight:bold;font-size:18px}</style></head><body>
  <div class="top"><div><h1>${e(s.siteName)}</h1><div>${e(s.address)} · ${e(s.phone)} · ${e(s.email)}</div></div><img src="/img/icon-192.png" width="70"></div>
  <h2>Invoice / Delivery note ${e(o.number)}</h2><p>Date: ${new Date(o.date).toLocaleString()}<br>Customer: <b>${e(o.customer.name)}</b> · ${e(o.customer.phone)}<br>Address: ${e(o.customer.zone)} – ${e(o.customer.address)}<br>Payment: ${o.payment === 'cliq' ? 'CliQ transfer' : 'Cash on delivery'}</p>
  <table><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Total</th></tr>${o.items.map(i => `<tr><td>${e(i.name)}${i.variant ? ' – ' + e(i.variant) : ''}</td><td class="r">${i.qty}</td><td class="r">${money(i.price)}</td><td class="r">${money(i.total)}</td></tr>`).join('')}
  <tr><td colspan="3" class="r">Subtotal</td><td class="r">${money(o.subtotal)}</td></tr><tr><td colspan="3" class="r">Delivery</td><td class="r">${o.delivery ? money(o.delivery) : 'Free'}</td></tr><tr class="tot"><td colspan="3" class="r">Total</td><td class="r">${money(o.total)}</td></tr></table>
  ${o.customer.notes ? `<p><b>Notes:</b> ${e(o.customer.notes)}</p>` : ''}<p style="margin-top:40px">Thank you for shopping with ${e(s.siteName)}.</p><script>onload=()=>print()<\/script></body></html>`);
  w.document.close();
}

/* ----- store & delivery ----- */
R.store = v => {
  const st = S.content.settings.store;
  const en = h('input', { type: 'checkbox', checked: st.enabled !== false, onchange: () => { st.enabled = en.checked; markDirty(); } });
  const cod = h('input', { type: 'checkbox', checked: st.payments.cod !== false, onchange: () => { st.payments.cod = cod.checked; markDirty(); } });
  const cliq = h('input', { type: 'checkbox', checked: !!st.payments.cliq, onchange: () => { st.payments.cliq = cliq.checked; markDirty(); } });
  const num = (o, k) => { const i = h('input', { type: 'number', min: 0, step: '0.001', value: o[k] || 0, oninput: () => { o[k] = Number(i.value) || 0; markDirty(); } }); return i; };
  const zones = h('fieldset', {}, h('legend', {}, 'Delivery areas & fees'));
  const drawZ = () => {
    zones.querySelectorAll('.zrow,.zadd').forEach(e => e.remove());
    st.zones.forEach((z, i) => zones.append(h('div', { class: 'row zrow', style: 'margin-bottom:8px;flex-wrap:nowrap' }, h('div', { style: 'flex:2' }, text(z, 'name', { placeholder: 'Area name' })), h('div', { style: 'flex:1' }, num(z, 'fee')), h('button', { class: 'btn sm danger', onclick: () => { st.zones.splice(i, 1); markDirty(); drawZ(); } }, '×'))));
    zones.append(h('button', { class: 'btn sm soft zadd', onclick: () => { st.zones.push({ name: '', fee: 0 }); markDirty(); drawZ(); } }, '+ Add area'));
  };
  drawZ();
  v.append(
    h('div', { class: 'card' }, h('h3', {}, 'Online store'), h('label', { class: 'check f' }, en, 'Accept online orders (cart & checkout)'), h('p', { class: 'hint' }, 'When off, all products become display-only and the cart is hidden.'),
      h('div', { class: 'grid g3', style: 'margin-top:12px' }, field('Currency', text(st, 'currency')), field('Free delivery from (0 = never)', num(st, 'freeDeliveryOver')), field('Minimum order (0 = none)', num(st, 'minOrder')))),
    h('div', { class: 'card' }, h('h3', {}, 'Delivery'), zones, field('Message shown after ordering', text(st, 'orderNote', { area: true, rows: 2 }))),
    h('div', { class: 'card' }, h('h3', {}, 'Payment methods'), h('label', { class: 'check f' }, cod, 'Cash on delivery'), h('label', { class: 'check f' }, cliq, 'CliQ transfer'),
      h('div', { class: 'grid g2' }, field('CliQ alias', text(st.payments, 'cliqAlias')), field('CliQ instructions', text(st.payments, 'cliqNote', { area: true, rows: 2 })))),
    h('div', { class: 'card' }, h('h3', {}, 'Order notifications'), field('Webhook URL (optional)', text(st, 'notifyWebhook', { placeholder: 'https://hook.make.com/…' }), 'Every new order is POSTed here as JSON – connect Make, Zapier or n8n to get an email, Slack or WhatsApp alert. New orders also show as a red badge in this admin.')));
};

/* ----- settings ----- */
R.settings = v => {
  const s = S.content.settings;
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Business information'), h('div', { class: 'grid g2' },
    field('Business name', text(s, 'siteName')), field('Short name', text(s, 'shortName')),
    field('Phone (shown on site)', text(s, 'phone')), field('WhatsApp number', text(s, 'whatsapp'), 'International format, digits only – e.g. 962790598125'),
    field('Email', text(s, 'email')), field('Address', text(s, 'address')),
    field('Working hours (shown)', text(s, 'hours')), field('Working hours (for Google)', text(s, 'hoursSchema'), 'Format: Su,Mo,Tu,We,Th 09:00-16:00'))),
    h('div', { class: 'card' }, h('h3', {}, 'Social media links'), h('div', { class: 'grid g2' }, Object.keys(s.social).map(k => field(human(k), text(s.social, k, { placeholder: 'https://…' }))))),
    h('div', { class: 'card' }, h('h3', {}, 'Footer credit'), h('div', { class: 'grid g2' }, field('Label', text(s.designedBy, 'label')), field('Link', text(s.designedBy, 'url')))));
  // password
  const cur = h('input', { type: 'password', autocomplete: 'current-password' }), nx = h('input', { type: 'password', autocomplete: 'new-password' });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Admin password'), S.me.envPassword ? h('p', {}, 'The password is managed by the ADMIN_PASSWORD secret on your host.') : h('div', {},
    h('div', { class: 'grid g2' }, field('Current password', cur), field('New password (min. 10 characters)', nx)),
    h('button', { class: 'btn', onclick: guard(async () => { await api('password', { method: 'POST', body: { current: cur.value, next: nx.value } }); cur.value = nx.value = ''; toast('Password changed ✓'); }) }, 'Change password'))));
};

/* ----- backup ----- */
R.backup = guard(async v => {
  const revs = await api('revisions');
  const rf = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: guard(async () => {
    const t = await rf.files[0].text(); let data; try { data = JSON.parse(t); } catch (e) { throw new Error('Not a valid backup file'); }
    if (!confirm('Restore this backup? Current content will be replaced (a revision is kept).')) return;
    await api('restore', { method: 'POST', body: data }); toast('Backup restored ✓'); S.content = await api('content'); S.saved = clone(S.content); markClean(); go('dashboard');
  }) });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Full backup'), h('p', {}, 'Download everything – content, products, uploaded images, messages, subscribers and SEO files – in one file. Keep it safe; you can restore it on any server.'), h('br'),
    h('div', { class: 'row' }, h('a', { class: 'btn', href: '/api/admin/backup' }, '⬇ Download backup'), h('button', { class: 'btn soft', onclick: () => rf.click() }, '⬆ Restore from backup'), rf)),
    h('div', { class: 'card' }, h('h3', {}, 'Content history'), h('p', { class: 'hint', style: 'margin-bottom:10px' }, 'The last 20 saved versions are kept automatically.'),
      revs.length ? h('table', {}, h('tbody', {}, revs.map(r => h('tr', {}, h('td', {}, r.name.replace('content-', '').replace('.json', '').replace(/T(\d\d)-(\d\d)-(\d\d).*/, ' $1:$2:$3')), h('td', { class: 'hide-m' }, `${Math.round(r.size / 1024)} KB`),
        h('td', {}, h('div', { class: 'acts' }, h('button', { class: 'btn sm soft', onclick: guard(async () => { if (!confirm('Restore this version? Current content becomes a new history entry.')) return; await api('revisions', { method: 'POST', body: { name: r.name } }); S.content = await api('content'); S.saved = clone(S.content); markClean(); toast('Version restored ✓'); go('backup'); }) }, 'Restore'))))))) : h('p', { class: 'empty' }, 'No history yet – it starts with your first save.')));
});

/* ---------- boot ---------- */
async function boot() {
  try { S.me = await api('me'); } catch (e) { return showLogin(); }
  S.content = await api('content'); S.saved = clone(S.content);
  try { S.stats = await api('stats'); } catch (e) {}
  $('#login').hidden = true; $('#app').hidden = false; markClean();
  go(location.hash.slice(1) || 'dashboard');
}
boot();
})();
