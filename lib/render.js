'use strict';
/* Server-side page rendering for Athena Drug Store.
   Every page is fully rendered HTML (SEO-friendly); /js/site.js adds interaction. */
const LOGO = require('../seed/logo.json');
const GIFT_SVGS = ["<svg viewBox=\"0 0 130 130\"><circle class=\"fillin\" cx=\"65\" cy=\"65\" r=\"56\" opacity=\".35\"/><path class=\"draw\" d=\"M38 40 Q65 18 92 40 L96 30 M38 40 L34 30\"/><path class=\"draw\" d=\"M38 40 C30 62 32 92 48 104 Q65 114 82 104 C98 92 100 62 92 40\"/><circle class=\"draw\" cx=\"52\" cy=\"56\" r=\"11\"/><circle class=\"draw\" cx=\"78\" cy=\"56\" r=\"11\"/><circle cx=\"52\" cy=\"56\" r=\"3.5\" fill=\"#1356A0\"/><circle cx=\"78\" cy=\"56\" r=\"3.5\" fill=\"#1356A0\"/><path class=\"draw\" d=\"M61 66 L65 74 L69 66\"/><path class=\"draw\" d=\"M52 84 Q65 92 78 84 M54 94 Q65 101 76 94\"/><path class=\"draw\" d=\"M44 106 L40 114 M86 106 L90 114 M20 114 H110\"/></svg>", "<svg viewBox=\"0 0 130 130\"><circle class=\"fillin\" cx=\"65\" cy=\"65\" r=\"56\" opacity=\".35\"/><path class=\"draw\" d=\"M22 108 C50 90 78 62 108 22\"/><path class=\"draw\" d=\"M42 94 C30 88 24 76 26 66 C38 70 44 82 42 94 Z\"/><path class=\"draw\" d=\"M48 89 C56 80 68 78 76 82 C70 92 58 94 48 89 Z\"/><path class=\"draw\" d=\"M62 72 C54 62 54 48 60 40 C68 48 68 62 62 72 Z\"/><path class=\"draw\" d=\"M70 66 C80 60 92 62 98 68 C88 74 78 72 70 66 Z\"/><path class=\"draw\" d=\"M86 44 C82 34 86 24 94 20 C98 30 94 40 86 44 Z\"/><ellipse cx=\"36\" cy=\"104\" rx=\"5\" ry=\"7\" fill=\"#1356A0\" transform=\"rotate(-30 36 104)\"/><ellipse cx=\"80\" cy=\"54\" rx=\"5\" ry=\"7\" fill=\"#1356A0\" transform=\"rotate(-30 80 54)\"/></svg>", "<svg viewBox=\"0 0 130 130\"><circle class=\"fillin\" cx=\"65\" cy=\"65\" r=\"56\" opacity=\".35\"/><path class=\"draw\" d=\"M28 52 H102 C100 74 86 86 65 86 C44 86 30 74 28 52 Z\"/><path class=\"draw\" d=\"M65 86 V104 M46 112 H84 M52 104 H78\"/><path class=\"draw\" d=\"M40 86 C30 76 34 60 48 58 C62 56 70 44 64 34 C60 26 66 18 76 20 C82 22 84 28 80 32\"/><path class=\"draw\" d=\"M80 32 L86 30 L82 36\"/><circle cx=\"75\" cy=\"24\" r=\"2\" fill=\"#1356A0\"/></svg>"];

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const attr = esc;
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
const dotsBefore = '';

/* ---------- logo (inline vector, colours via CSS variables) ---------- */
function logoSymbol() {
  const d = LOGO.dots.map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('');
  const m = LOGO.moon;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="ads-logo" viewBox="115 125 560 425"><g fill="var(--lg-dot)">${d}</g><circle cx="${m[0]}" cy="${m[1]}" r="${m[2]}" fill="var(--lg-moon)"/><g fill="var(--lg-thena)">${LOGO.thena.map(p => `<path d="${p}"/>`).join('')}</g><g fill="var(--lg-dot)">${LOGO.word.map(p => `<path d="${p}"/>`).join('')}</g></symbol></svg>`;
}
const logoSVG = (label = 'Athena Drug Store') => `<svg class="logo-mini" viewBox="115 125 560 425" role="img" aria-label="${attr(label)}"><use href="#ads-logo"/></svg>`;

const NAV = [
  ['about', '/about-athena-drug-store/', 'About'],
  ['partners', '/brands-of-athena-drug-store/', 'Partners'],
  ['products', '/products-of-athena-drug-store/', 'Products'],
  ['regional', '/regional-agent/', 'Regional Agent'],
  ['contact', '/contact-us/', 'Contact']
];

const SOCIAL_ICONS = {
  facebook: 'M14 9h3V5h-3c-2.8 0-4 1.7-4 4v2H7v4h3v8h4v-8h3l1-4h-4V9.5c0-.3.2-.5.5-.5z',
  instagram: 'M12 7a5 5 0 100 10 5 5 0 000-10zm0 8.2a3.2 3.2 0 110-6.4 3.2 3.2 0 010 6.4zM17.3 5.5a1.2 1.2 0 100 2.4 1.2 1.2 0 000-2.4zM21.9 7.1c-.1-1.6-.4-3-1.6-4.2S17.6 1.4 16 1.3C14.3 1.2 9.7 1.2 8 1.3 6.4 1.4 5 1.7 3.8 2.9S2.2 5.5 2.1 7.1C2 8.8 2 13.4 2.1 15c.1 1.6.4 3 1.6 4.2S6.4 20.8 8 20.9c1.7.1 6.3.1 8 0 1.6-.1 3-.4 4.2-1.6s1.5-2.6 1.6-4.2c.1-1.7.1-6.3 0-8z',
  youtube: 'M23 7.2a3 3 0 00-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 001 7.2 31 31 0 00.5 12c0 1.6.2 3.2.5 4.8a3 3 0 002.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 002.1-2.1c.3-1.6.5-3.2.5-4.8s-.2-3.2-.5-4.8zM9.8 15V9l5.8 3-5.8 3z',
  twitter: 'M22 5.9c-.7.3-1.5.5-2.3.6.8-.5 1.5-1.3 1.8-2.2-.8.5-1.7.8-2.6 1a4.1 4.1 0 00-7 3.7A11.6 11.6 0 013 4.8a4.1 4.1 0 001.3 5.5c-.7 0-1.3-.2-1.9-.5 0 2 1.4 3.7 3.3 4-.6.2-1.2.2-1.9.1.5 1.6 2 2.8 3.8 2.8A8.2 8.2 0 012 18.4 11.6 11.6 0 008.3 20c7.5 0 11.7-6.2 11.7-11.7v-.5c.8-.6 1.5-1.3 2-2z',
  linkedin: 'M4.98 3.5a2.5 2.5 0 11-.01 5 2.5 2.5 0 01.01-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.7-2 4 0 4.7 2.6 4.7 6V21h-4v-5.6c0-1.3 0-3-1.9-3s-2.1 1.4-2.1 2.9V21H9z'
};

const waLink = (c, text) => `https://wa.me/${encodeURIComponent(c.settings.whatsapp || '')}${text ? '?text=' + encodeURIComponent(text) : ''}`;
const partnerOf = (c, slug) => c.partners.find(p => p.slug === slug) || { name: slug, country: '', slug };
const published = c => c.products.filter(p => p.status !== 'draft');
const store = c => c.settings.store || {};
const money = (c, n) => `${store(c).currency || 'JOD'} ${Number(n || 0).toFixed(3)}`;
const minPrice = p => (p.variants || []).length ? Math.min(...p.variants.map(v => Number(v.price) || 0).filter(x => x > 0).concat([Infinity])) : Number(p.priceValue) || 0;
const sellable = (c, p) => store(c).enabled !== false && !!p.purchasable && p.inStock !== false && minPrice(p) > 0 && minPrice(p) !== Infinity;
const priceLabel = (c, p) => { const m = minPrice(p); if (!m || m === Infinity) return 'Ask for price'; return ((p.variants || []).length > 1 ? 'From ' : '') + money(c, m); };
const fitClass = p => p.imageFit === 'contain' ? ' fit-contain' : '';
const BAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 8V7a5 5 0 0110 0v1h2.2a1 1 0 011 .92l1 12A1 1 0 0120.2 22H3.8a1 1 0 01-1-1.08l1-12A1 1 0 014.8 8zm2 0h6V7a3 3 0 00-6 0zm-2 2v2h2v-2zm8 0v2h2v-2z"/></svg>';
function cardCta(c, p, cls) {
  if (sellable(c, p)) return (p.variants || []).length > 1
    ? `<a class="btn sm${cls || ''}" href="/product/${attr(p.slug)}/">Choose options</a>`
    : `<button type="button" class="btn sm add${cls || ''}" data-add="${attr(p.slug)}" data-variant="${attr((p.variants[0] || {}).name || '')}">${BAG}Add to cart</button>`;
  if (p.purchasable && p.inStock === false) return `<span class="btn sm soft disabled">Out of stock</span>`;
  return `<a class="btn sm soft${cls || ''}" href="/product/${attr(p.slug)}/">Read more →</a>`;
}
const abs = (c, u) => !u ? '' : /^https?:\/\//.test(u) ? u : (c.settings.siteUrl || '').replace(/\/$/, '') + u;

/* ---------- head / layout ---------- */
function layout(c, o) {
  const s = c.settings, t = s.tracking || {};
  const base = (s.siteUrl || '').replace(/\/$/, '');
  const canonical = base + o.path;
  const og = abs(c, o.ogImage || c.seo.defaultOgImage || '/img/og-default.jpg');
  const org = {
    '@context': 'https://schema.org', '@type': 'Pharmacy', name: s.siteName, alternateName: s.shortName, url: base + '/',
    logo: base + '/img/icon-512.png', image: abs(c, c.seo.defaultOgImage), telephone: s.phone, email: s.email,
    address: { '@type': 'PostalAddress', addressLocality: 'Amman', addressCountry: 'JO', streetAddress: s.address },
    openingHours: s.hoursSchema, sameAs: Object.values(s.social || {}).filter(Boolean)
  };
  const ld = [org].concat(o.jsonld || []);
  const nav = NAV.map(n => `<a href="${n[1]}"${o.active === n[0] ? ' aria-current="page"' : ''}>${n[2]}</a>`).join('');
  const drawer = [['home', '/', 'Home']].concat(NAV).map((n, i) => `<a href="${n[1]}"><span>0${i + 1}</span>${n[2]}</a>`).join('');
  const soc = Object.entries(s.social || {}).filter(([, v]) => v).map(([k, v]) => `<a href="${attr(v)}" target="_blank" rel="noopener" aria-label="${k}"><svg viewBox="0 0 24 24"><path d="${SOCIAL_ICONS[k] || ''}"/></svg></a>`).join('');
  const st = store(c);
  const ads = { whatsapp: s.whatsapp, products: productsData(c), logo: o.withLogo ? LOGO : undefined,
    store: { enabled: st.enabled !== false, currency: st.currency || 'JOD', freeOver: Number(st.freeDeliveryOver) || 0, minOrder: Number(st.minOrder) || 0, zones: st.zones || [] } };
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(o.title)}</title>
<meta name="description" content="${attr(o.description)}">
<link rel="canonical" href="${attr(canonical)}">
<meta name="robots" content="${o.noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}">
<meta name="theme-color" content="#1356A0">
<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="${attr(s.siteName)}">
<meta property="og:title" content="${attr(o.title)}">
<meta property="og:description" content="${attr(o.description)}">
<meta property="og:url" content="${attr(canonical)}">
<meta property="og:image" content="${attr(og)}">
<meta name="twitter:card" content="summary_large_image">
${t.googleVerification ? `<meta name="google-site-verification" content="${attr(t.googleVerification)}">` : ''}
${t.bingVerification ? `<meta name="msvalidate.01" content="${attr(t.bingVerification)}">` : ''}
<link rel="icon" type="image/png" sizes="32x32" href="/img/icon-32.png">
<link rel="apple-touch-icon" href="/img/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Comfortaa:wght@400;600;700&family=Nunito:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/site.css?v=${o.v || 1}">
${ld.map(x => `<script type="application/ld+json">${json(x)}</script>`).join('\n')}
${t.gtm ? `<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${json(t.gtm)});</script>` : ''}
${t.ga4 ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${attr(t.ga4)}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${json(t.ga4)});</script>` : ''}
${t.facebookPixel ? `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${json(t.facebookPixel)});fbq('track','PageView');</script>` : ''}
</head>
<body class="${o.bodyClass || ''}">
${logoSymbol()}
<header id="hdr" class="${String(o.bodyClass || '').split(' ').includes('inner') ? 'solid' : ''}">
  <div class="wrap">
    <a href="/" class="logo" aria-label="${attr(s.siteName)} home">${logoSVG(s.siteName)}</a>
    <nav aria-label="Main">${nav}</nav>
    <a href="/products-of-athena-drug-store/" class="btn light cta-sm">Shop Now</a>
    ${st.enabled !== false ? `<button type="button" class="cart-btn" data-cart-open aria-label="Open cart">${BAG}<b class="cart-count" hidden>0</b></button>` : ''}
    <button class="burger" aria-label="Open menu"><i></i><i></i><i></i></button>
  </div>
</header>
<div class="drawer">${drawer}<div class="meta">${esc(s.phone)}<br>${esc(s.email)}<br>${esc(s.hours)}</div></div>
${st.enabled !== false ? `<div class="cart-shade" data-cart-close></div>
<aside class="cart" id="cart" aria-label="Shopping cart" aria-hidden="true">
  <div class="cart-head"><h3>Your cart</h3><button type="button" class="x" data-cart-close aria-label="Close cart">×</button></div>
  <div class="cart-items" id="cartItems"></div>
  <div class="cart-foot">
    <div class="cart-free" id="cartFree"></div>
    <div class="cart-row"><span>Subtotal</span><b id="cartSub">${money(c, 0)}</b></div>
    <p class="cart-hint">Delivery is calculated at checkout.</p>
    <a href="/checkout/" class="btn block" id="cartCheckout">Checkout →</a>
    <button type="button" class="btn soft block" data-cart-close>Continue shopping</button>
  </div>
</aside>` : ''}
<main>
${o.body}
</main>
<footer>
  <div class="wrap">
    <div class="grid">
      <div>
        <a href="/" class="logo">${logoSVG(s.siteName)}</a>
        <p>${esc(c.sections.footer.text)}</p>
        <div class="social">${soc}</div>
      </div>
      <div><h4>Explore</h4><ul><li><a href="/about-athena-drug-store/">About Us</a></li><li><a href="/brands-of-athena-drug-store/">Our Partners</a></li><li><a href="/products-of-athena-drug-store/">All Products</a></li><li><a href="/regional-agent/">Regional Agent</a></li><li><a href="/contact-us/">Contact Us</a></li></ul></div>
      <div><h4>Brands</h4><ul>${c.partners.map(p => `<li><a href="/product-category/${attr(p.slug)}/">${esc(p.name)}</a></li>`).join('')}</ul></div>
      <div><h4>Newsletter</h4><p>${esc(c.sections.footer.newsletterText)}</p>
        <form class="news" data-api="/api/subscribe" data-ok="Subscribed – thank you!"><input type="email" name="email" placeholder="Your email" required aria-label="Email"><input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"><button class="btn" type="submit">Subscribe</button></form>
        <ul style="margin-top:16px"><li><a href="tel:${attr(String(s.phone).replace(/\s/g, ''))}">${esc(s.phone)}</a></li><li><a href="mailto:${attr(s.email)}">${esc(s.email)}</a></li><li>${esc(s.address)} · ${esc(s.hours)}</li></ul>
      </div>
    </div>
    <div class="copy"><span>© ${new Date().getFullYear()} ${esc(s.siteName)} (${esc(s.shortName)}). All Rights Reserved.</span>${s.designedBy && s.designedBy.url ? `<a class="designed" href="${attr(s.designedBy.url)}" target="_blank" rel="noopener">${esc(s.designedBy.label)}</a>` : ''}</div>
  </div>
</footer>
<a class="wa" href="${waLink(c)}" target="_blank" rel="noopener" aria-label="WhatsApp"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.8 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3.1s.8-2.2 1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.2.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 .9c.3.1.5.2.5.3.1.2.1.8-.1 1.4z"/></svg></a>
<script>window.ADS=${json(ads)};</script>
<script src="/js/site.js?v=${o.v || 1}" defer></script>
</body>
</html>`;
}

/* ---------- reusable sections ---------- */
const eyebrow = (t, light) => `<span class="eyebrow${light ? ' light' : ''}" data-reveal${light ? ' style="color:var(--sky)"' : ''}>${esc(t)}</span>`;
const dotRule = () => `<div class="dotrule" aria-hidden="true">${[4, 6, 8, 11, 15, 11, 8, 6, 4].map(s => `<i${s === 15 ? ' class="s"' : ''} style="width:${s}px;height:${s}px"></i>`).join('')}</div>`;

function heroSection(c) {
  const h = c.sections.hero;
  return `<section class="hero" id="top">
  <div class="stage" id="stage">
    <canvas id="cv" aria-hidden="true"></canvas>
    <div class="intro" id="intro">
      <span class="eyebrow light">${esc(h.introEyebrow)}</span>
      <h1>${esc(h.introTitle)} <em>${esc(h.introTitleEm)}</em></h1>
      <p>${esc(h.introText)}</p>
    </div>
    <div class="scroll-cue" id="cue"><b></b>SCROLL</div>
    <div class="outro" id="outro">
      <span class="eyebrow light">${esc(h.outroEyebrow)}</span>
      <h2 style="margin-top:10px">${esc(h.outroTitle)} <em>${esc(h.outroTitleEm)}</em></h2>
      <p>${esc(h.outroText)}</p>
      <div class="btns"><a href="/products-of-athena-drug-store/" class="btn light">Explore Products</a><a href="/contact-us/" class="btn ghost">Contact Us</a></div>
    </div>
    <div class="hdots" id="hdots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  </div>
</section>`;
}

function giftsSection(c) {
  const g = c.sections.gifts;
  return `<section class="gifts pad" id="gifts"><div class="wrap">
  <div class="head" data-reveal><span class="eyebrow">${esc(g.eyebrow)}</span><h2 class="h2">${esc(g.title)}</h2><p>${esc(g.text)}</p></div>
  <div class="gift-grid">${(g.items || []).map((it, i) => `<div class="gift" data-reveal data-d="${i}"><div class="num">0${i + 1}</div>${GIFT_SVGS[i % 3]}<div class="gk">${esc(it.label)}</div><h3>${esc(it.title)}</h3><p>${esc(it.text)}</p></div>`).join('')}</div>
</div></section>`;
}

function aboutSection(c, full) {
  const a = c.sections.about;
  return `<section class="about pad" id="about"><div class="wrap split">
  <div class="about-art" data-reveal>
    <div class="arch"><img id="parallaxImg" src="${attr(a.image)}" alt="${attr(c.settings.siteName)} – beauty and health products" loading="lazy"></div>
    <span class="trail" style="width:10px;height:10px;right:178px;bottom:20px"></span><span class="trail" style="width:6px;height:6px;right:196px;bottom:12px"></span>
    <div class="arch-badge"><small>OUR MISSION</small>${esc(a.mission)}</div>
  </div>
  <div>
    ${eyebrow(a.eyebrow)}
    <${full ? 'h2' : 'h2'} class="h2" data-reveal>${esc(a.title)}</${full ? 'h2' : 'h2'}>
    <p data-reveal>${esc(a.text)}</p>
    <div class="why" data-reveal data-d="1">${(a.why || []).map((w, i) => `<div><b>0${i + 1}</b><h4>${esc(w.title)}</h4><p>${esc(w.text)}</p></div>`).join('')}</div>
    <a href="${waLink(c, 'Hello, I have a question for the pharmacist.')}" target="_blank" rel="noopener" class="btn" data-reveal data-d="2">${esc(a.button)} →</a>
  </div>
</div></section>`;
}

function partnersSection(c, linkToCategory) {
  const p = c.sections.partners;
  return `<section class="partners pad" id="partners"><div class="wrap">
  <div style="text-align:center;max-width:700px;margin:auto" data-reveal><span class="eyebrow">${esc(p.eyebrow)}</span><h2 class="h2">${esc(p.title)}</h2><p>${esc(p.text)}</p></div>
  <div class="pillars">${c.partners.map((x, i) => `<a class="pc" href="${linkToCategory ? `/product-category/${attr(x.slug)}/` : '#catalog'}" data-k="${attr(x.slug)}" data-reveal data-d="${i % 4}"><div class="plogo"><img src="${attr(x.logo)}" alt="${attr(x.name)} logo" loading="lazy"></div><span class="ctry">${esc(x.country)}</span><h3>${esc(x.name)}</h3><p>${esc(x.description)}</p><span class="more">View products →</span></a>`).join('')}</div>
</div></section>`;
}

function spotlightSection(c) {
  const s = c.sections.spotlight;
  if (!s || s.enabled === false) return '';
  const prod = c.products.find(p => p.slug === s.product);
  return `<section class="spot" id="spotlight">
  <div class="spot-bg"><img id="spotImg" src="${attr(s.image)}" alt="${attr(prod ? prod.name : s.title)}" loading="lazy"></div>
  <div class="wrap spot-in">
    <div class="spot-copy">
      ${eyebrow(s.eyebrow, true)}
      <h2 class="h2" data-reveal style="color:#fff">${esc(s.title)} <em>${esc(s.titleEm)}</em> ${esc(s.titleEnd)}</h2>
      <p data-reveal>${esc(s.text)}</p>
      <div class="facts" data-reveal data-d="1">${(s.facts || []).map(f => `<div><b>${esc(f.value)}</b><span>${esc(f.label)}</span></div>`).join('')}</div>
      <div data-reveal data-d="2" style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">
        <a href="${waLink(c, 'I want to order ' + (prod ? prod.name : ''))}" target="_blank" rel="noopener" class="btn light">${esc(s.button)}</a>
        ${prod ? `<a href="/product/${attr(prod.slug)}/" class="btn ghost">Details</a>` : ''}
        <span style="color:#9fc3e4;font-size:13px;width:100%">${esc(s.note)}</span>
      </div>
    </div>
    <div class="spot-pack" data-reveal data-d="1"><img src="${attr(s.packImage)}" alt="${attr(prod ? prod.name : '')} pack" loading="lazy"></div>
  </div>
</section>`;
}

function favouritesSection(c) {
  const f = c.sections.favourites;
  const list = published(c).filter(p => p.featured);
  const total = published(c).length;
  return `<section class="hs" id="products"><div class="stick">
  <div class="wrap head"><div class="head-row"><div>${eyebrow(f.eyebrow, true)}<h2 class="h2" style="margin-bottom:0">${esc(f.title)}</h2></div><a href="/products-of-athena-drug-store/" class="btn light">View All ${total} Products</a></div></div>
  <div class="track" id="track">${list.map(p => { const pt = partnerOf(c, p.partner); return `<article class="pcard"><a class="cover" href="/product/${attr(p.slug)}/"><div class="img${fitClass(p)}"><img src="${attr(p.image)}" alt="${attr(p.name)}" loading="lazy"></div><span class="go" aria-hidden="true">→</span><div class="b"><div class="tag">${esc(pt.name).toUpperCase()}</div><h3>${esc(p.name)}</h3>${p.tagline ? `<div class="tl">${esc(p.tagline)}</div>` : ''}<div class="chips">${[].concat(p.sizes || []).slice(0, 2).map(x => `<span>${esc(x)}</span>`).join('')}</div></div></a><div class="pfoot"><b class="pr">${esc(priceLabel(c, p))}</b>${cardCta(c, p)}</div></article>`; }).join('')}<div class="pcard end"><span class="eyebrow" style="color:var(--sky)">${total} products · ${c.partners.length} partners</span><h3 style="margin:12px 0 18px">Discover the full collection</h3><a href="/products-of-athena-drug-store/" class="btn light">Browse All Products</a></div></div>
  <div class="wrap"><div class="progress"><i id="prog"></i></div></div>
</div></section>`;
}

function productsData(c) {
  const o = {};
  published(c).forEach(p => { const pt = partnerOf(c, p.partner); o[p.slug] = { name: p.name, image: p.image, fit: p.imageFit || 'cover', priceLabel: priceLabel(c, p), price: Number(p.priceValue) || 0, variants: (p.variants || []).filter(v => v.name), sizes: p.sizes, description: p.description, points: p.points, warning: p.warning, partnerName: pt.name, country: pt.country, buy: sellable(c, p), out: !!p.purchasable && p.inStock === false }; });
  return o;
}

function citem(c, p, pt, filterable) {
  return `<article class="citem" data-slug="${attr(p.slug)}" data-k="${attr(p.partner)}"${filterable ? ` data-s="${attr((p.name + ' ' + pt.name + ' ' + p.description + ' ' + (p.tagline || '')).toLowerCase())}"` : ''}><a class="cover" href="/product/${attr(p.slug)}/"><div class="im${fitClass(p)}"><img src="${attr(p.image)}" alt="${attr(p.name)}" loading="lazy">${sellable(c, p) ? '<span class="flag">Shop</span>' : ''}</div><div class="b"><span class="tag">${esc(pt.name).toUpperCase()}</span><h3>${esc(p.name)}</h3><span class="pr">${esc(priceLabel(c, p))}</span></div></a><div class="cfoot">${cardCta(c, p, ' block')}</div></article>`;
}

function catalogSection(c, initial, headingTag) {
  const s = c.sections.catalog;
  const list = published(c);
  const tabs = [['all', 'All Products', list.length]].concat(c.partners.map(p => [p.slug, p.name, list.filter(x => x.partner === p.slug).length]));
  const H = headingTag || 'h2';
  return `<section class="catalog pad" id="catalog"><div class="wrap">
  <div class="cat-head" data-reveal><span class="eyebrow">${esc(s.eyebrow)}</span><${H} class="h2">${esc(s.title)}</${H}><p>${esc(s.text)}</p></div>
  <div class="tabs" id="tabs" role="tablist">${tabs.map(t => `<button type="button" data-k="${attr(t[0])}" class="${t[0] === (initial || 'all') ? 'on' : ''}">${esc(t[1])}<span>${t[2]}</span></button>`).join('')}</div>
  <div class="search"><input id="q" type="search" placeholder="Search products… e.g. iron, gum, Biofrost" aria-label="Search products"></div>
  <div class="cgrid" id="cgrid" data-initial="${attr(initial || 'all')}">${list.map(p => { const pt = partnerOf(c, p.partner); return citem(c, p, pt, true); }).join('')}</div>
  <p class="empty" id="empty">No products match your search. <a href="${waLink(c)}" style="color:var(--blue);font-weight:700">Ask us on WhatsApp →</a></p>
</div></section>
<div class="modal" id="modal"><div class="mbox" role="dialog" aria-modal="true" aria-labelledby="mTitle">
  <button class="x" aria-label="Close">×</button>
  <div class="mi"><img id="mImg" alt="" onerror="this.style.visibility='hidden'"></div>
  <div class="mc"><span class="eyebrow" id="mBrand"></span><h3 id="mTitle"></h3><div class="meta" id="mMeta"></div><p id="mDesc"></p><ul id="mList"></ul><div class="warn" id="mWarn"></div>
  <div class="mbuy" id="mBuy"><div class="vpills" id="mVar"></div><div class="row-buy"><div class="qty"><button type="button" data-q="-1" aria-label="Less">−</button><input id="mQty" type="number" min="1" max="20" value="1" aria-label="Quantity"><button type="button" data-q="1" aria-label="More">+</button></div><button type="button" class="btn" id="mAdd">${BAG}Add to cart</button></div></div>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px"><a class="btn soft" id="mMore">Full details</a><a class="btn soft" id="mOrder" target="_blank" rel="noopener">Ask on WhatsApp</a></div></div>
</div></div>`;
}

function shopSection(c) {
  const s = c.sections.shop;
  return `<section class="shop pad" id="shop"><div class="wrap">
  <div class="shop-head"><div>${eyebrow(s.eyebrow)}<h2 class="h2" data-reveal>${esc(s.title)}</h2><p data-reveal style="max-width:560px">${esc(s.text)}</p></div>
  <div class="cats" data-reveal data-d="1">${(s.categories || []).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>
  <div class="shop-grid">
    <div class="wipe" data-reveal><div class="clip"><img src="${attr(s.image1)}" alt="${attr(s.label1)}" loading="lazy"><div class="lab"><small>${esc(s.label1Small).toUpperCase()}</small>${esc(s.label1)}</div></div></div>
    <div class="wipe" data-reveal data-d="1"><div class="clip"><img src="${attr(s.image2)}" alt="${attr(s.label2)}" loading="lazy"><div class="lab"><small>${esc(s.label2Small).toUpperCase()}</small>${esc(s.label2)}</div></div></div>
  </div>
</div></section>`;
}

function regionalSection(c) {
  const r = c.sections.regional;
  return `<section class="region pad" id="region"><div class="wrap split">
  <div>
    ${eyebrow(r.eyebrow)}
    <h2 class="h2" data-reveal>${esc(r.title)}</h2>
    <p data-reveal>${esc(r.text)}</p>
    <div class="services" data-reveal data-d="1">${(r.services || []).map(x => `<div><i>✓</i>${esc(x)}</div>`).join('')}</div>
    <a href="/contact-us/?subject=partnership" class="btn" data-reveal data-d="2">${esc(r.button)} →</a>
  </div>
  <div class="map" data-reveal><svg viewBox="0 0 640 460" id="mapSvg" role="img" aria-label="ADS regional network: Amman to the GCC, Iraq, Egypt, Lebanon and Palestine"></svg></div>
</div></section>`;
}

function ctaSection(c) {
  const t = c.sections.cta, s = c.settings;
  return `<section class="cta pad" id="contact">
  <div class="cta-bg"><img src="${attr(t.background)}" alt="" aria-hidden="true" loading="lazy"></div>
  <div class="wrap" style="position:relative">
    ${eyebrow(t.eyebrow, true)}
    <h2 class="h2" data-reveal>${esc(t.title)}</h2>
    <p data-reveal>${esc(t.text)}</p>
    <div data-reveal data-d="1" style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap"><a href="${waLink(c)}" target="_blank" rel="noopener" class="btn light">WhatsApp Us</a><a href="/contact-us/" class="btn ghost">Send a Message</a></div>
    <div class="contact-cards" data-reveal data-d="2">
      <a href="tel:${attr(String(s.phone).replace(/\s/g, ''))}"><small>PHONE</small><b>${esc(s.phone)}</b></a>
      <a href="mailto:${attr(s.email)}"><small>EMAIL</small><b>${esc(s.email)}</b></a>
      <div><small>LOCATION</small><b>${esc(s.address)}</b></div>
      <div><small>HOURS</small><b>${esc(s.hours)}</b></div>
    </div>
  </div>
</section>`;
}

function pageHero(title, text, crumbs, eyebrowText) {
  return `<section class="page-hero"><div class="wrap">
  ${eyebrowText ? `<span class="eyebrow" style="color:var(--sky)">${esc(eyebrowText)}</span>` : ''}
  <h1>${esc(title)}</h1>${text ? `<p>${esc(text)}</p>` : ''}
  <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a>${crumbs.map(c => c[1] ? ` / <a href="${attr(c[1])}">${esc(c[0])}</a>` : ` / <span>${esc(c[0])}</span>`).join('')}</nav>
</div></section>`;
}

function crumbLD(c, items) {
  const base = (c.settings.siteUrl || '').replace(/\/$/, '');
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '/']].concat(items).map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x[0], item: base + x[1] })) };
}

const seoFor = (c, key) => c.seo.pages[key] || {};

/* ---------- pages ---------- */
const pages = {
  home(c, v) {
    const s = seoFor(c, 'home');
    return layout(c, { v, path: '/', title: s.title, description: s.description, ogImage: s.ogImage, withLogo: true,
      body: heroSection(c) + giftsSection(c) + dotRule() + aboutSection(c) + partnersSection(c, false) + spotlightSection(c) + favouritesSection(c) + catalogSection(c) + shopSection(c) + regionalSection(c) + ctaSection(c) });
  },
  about(c, v) {
    const s = seoFor(c, 'about'), a = c.sections.about;
    return layout(c, { v, path: '/about-athena-drug-store/', active: 'about', bodyClass: 'inner', title: s.title, description: s.description, ogImage: s.ogImage,
      jsonld: [crumbLD(c, [['About Us', '/about-athena-drug-store/']])],
      body: pageHero('About Athena Drug Store', c.sections.hero.introText, [['About Us']], 'Who we are') + aboutSection(c, true) + dotRule() + giftsSection(c) + ctaSection(c) });
  },
  regional(c, v) {
    const s = seoFor(c, 'regional'), r = c.sections.regional;
    return layout(c, { v, path: '/regional-agent/', active: 'regional', bodyClass: 'inner', title: s.title, description: s.description, ogImage: s.ogImage,
      jsonld: [crumbLD(c, [['Regional Agent', '/regional-agent/']])],
      body: pageHero('Regional Agent', r.text, [['About Us', '/about-athena-drug-store/'], ['Regional Agent']], 'Middle East market access') + regionalSection(c) +
        `<section class="pad" style="background:var(--marble)"><div class="wrap"><div class="prose" style="max-width:820px;margin:auto" data-reveal>${(r.details || []).map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <div class="svc-grid">${(r.services || []).map((x, i) => `<div data-reveal data-d="${i % 3}"><b>0${i + 1}</b><h3 style="font-size:17px">${esc(x)}</h3></div>`).join('')}</div></div></section>` + ctaSection(c) });
  },
  partners(c, v) {
    const s = seoFor(c, 'partners');
    return layout(c, { v, path: '/brands-of-athena-drug-store/', active: 'partners', bodyClass: 'inner', title: s.title, description: s.description, ogImage: s.ogImage,
      jsonld: [crumbLD(c, [['Our Partners', '/brands-of-athena-drug-store/']])],
      body: pageHero('Our Partners & Brands', c.sections.partners.text, [['Our Partners']], 'Partners & Brands') + partnersSection(c, true) + spotlightSection(c) + favouritesSection(c) + ctaSection(c) });
  },
  products(c, v, cat) {
    const p = cat ? c.partners.find(x => x.slug === cat) : null;
    if (cat && !p) return null;
    const s = seoFor(c, 'products');
    const title = p ? (p.seoTitle || `${p.name} Products in Jordan${c.seo.titleSuffix}`) : s.title;
    const desc = p ? (p.seoDescription || p.description) : s.description;
    const path = p ? `/product-category/${p.slug}/` : '/products-of-athena-drug-store/';
    const list = published(c).filter(x => !p || x.partner === p.slug);
    const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: (c.settings.siteUrl || '').replace(/\/$/, '') + `/product/${x.slug}/`, name: x.name })) };
    return layout(c, { v, path, active: 'products', bodyClass: 'inner', title, description: desc, ogImage: p ? p.logo : s.ogImage,
      jsonld: [crumbLD(c, p ? [['Products', '/products-of-athena-drug-store/'], [p.name, path]] : [['Products', '/products-of-athena-drug-store/']]), itemList],
      body: pageHero(p ? `${p.name} · ${p.country}` : 'All Products', p ? p.description : c.sections.catalog.text, p ? [['Products', '/products-of-athena-drug-store/'], [p.name]] : [['Products']], 'Partners & Brands') + catalogSection(c, p ? p.slug : 'all', 'h2') + ctaSection(c) });
  },
  product(c, v, slug) {
    const p = c.products.find(x => x.slug === slug && x.status !== 'draft');
    if (!p) return null;
    const pt = partnerOf(c, p.partner);
    const base = (c.settings.siteUrl || '').replace(/\/$/, '');
    const title = p.seoTitle || `${p.name} in Jordan${c.seo.titleSuffix}`;
    const desc = p.seoDescription || String(p.description).slice(0, 158);
    const ld = { '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: abs(c, p.image), description: p.description, sku: p.slug, brand: { '@type': 'Brand', name: pt.name }, url: base + `/product/${p.slug}/` };
    const num = minPrice(p);
    if (num > 0 && num !== Infinity) ld.offers = { '@type': 'Offer', price: num.toFixed(3), priceCurrency: 'JOD', availability: 'https://schema.org/InStock', url: ld.url, seller: { '@type': 'Organization', name: c.settings.siteName } };
    const rel = published(c).filter(x => x.partner === p.partner && x.slug !== p.slug).slice(0, 4);
    return layout(c, { v, path: `/product/${p.slug}/`, active: 'products', bodyClass: 'inner', ogType: 'product', title, description: desc, ogImage: p.image,
      jsonld: [ld, crumbLD(c, [['Products', '/products-of-athena-drug-store/'], [pt.name, `/product-category/${pt.slug}/`], [p.name, `/product/${p.slug}/`]])],
      body: `<section class="pad" style="padding-top:140px"><div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb" style="color:var(--text);margin:0 0 30px"><a href="/" style="color:var(--blue)">Home</a> / <a href="/products-of-athena-drug-store/" style="color:var(--blue)">Products</a> / <a href="/product-category/${attr(pt.slug)}/" style="color:var(--blue)">${esc(pt.name)}</a> / <span>${esc(p.name)}</span></nav>
      <div class="pd">
        <div class="pd-img${fitClass(p)}" data-reveal><img src="${attr(p.image)}" alt="${attr(p.name)}"></div>
        <div>
          <span class="eyebrow">${esc(pt.name)} · ${esc(pt.country)}</span>
          <h1>${esc(p.name)}</h1>
          ${p.tagline ? `<p style="font-family:var(--head);color:var(--blue);font-weight:700">${esc(p.tagline)}</p>` : ''}
          <div class="price-big" id="pdPrice">${esc(priceLabel(c, p))}</div>
          <div class="meta">${(p.sizes || []).map(s => `<span>${esc(s)}</span>`).join('')}${p.purchasable ? (p.inStock === false ? '<span class="out">Out of stock</span>' : '<span class="ok">In stock</span>') : '<span>Available in store</span>'}</div>
          <p>${esc(p.description)}</p>
          ${(p.points || []).length ? `<h2 style="font-size:18px;margin-top:20px">Key points</h2><ul>${p.points.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
          ${p.warning ? `<div class="warn">${esc(p.warning)}</div>` : ''}
          ${sellable(c, p) ? `<form class="buybox" data-slug="${attr(p.slug)}">
            ${(p.variants || []).filter(x => x.name).length ? `<div class="f"><label>Choose option</label><div class="vpills">${p.variants.filter(x => x.name).map((x, i) => `<label class="vp"><input type="radio" name="variant" value="${attr(x.name)}" data-price="${Number(x.price) || 0}"${i === 0 ? ' checked' : ''}><span>${esc(x.name)}<small>${esc(money(c, x.price))}</small></span></label>`).join('')}</div></div>` : ''}
            <div class="row-buy"><div class="qty"><button type="button" data-q="-1" aria-label="Less">−</button><input name="qty" type="number" min="1" max="20" value="1" aria-label="Quantity"><button type="button" data-q="1" aria-label="More">+</button></div>
            <button type="submit" class="btn">${BAG}Add to cart</button><button type="button" class="btn dark" data-buynow>Buy now</button></div>
            <p class="buy-note">✓ Cash on delivery &amp; CliQ · ✓ Delivery across Jordan · <a href="${waLink(c, 'Hello, I have a question about ' + p.name)}" target="_blank" rel="noopener">Questions? WhatsApp us</a></p>
          </form>` : `<div class="acts"><a class="btn" href="${waLink(c, 'Hello Athena Drug Store, I would like to ask about: ' + p.name)}" target="_blank" rel="noopener">Ask about this product</a><a class="btn soft" href="tel:${attr(String(c.settings.phone).replace(/\s/g, ''))}">Call Us</a></div>`}
          <p style="font-size:13px;margin-top:18px;opacity:.8">Use as directed on the pack or by your doctor or pharmacist.</p>
        </div>
      </div></div></section>
      ${rel.length ? `<section class="related pad"><div class="wrap"><div class="cat-head"><span class="eyebrow">More from ${esc(pt.name)}</span><h2 class="h2">Related products</h2></div><div class="cgrid">${rel.map(x => citem(c, x, pt, false)).join('')}</div></div></section>` : ''}` + ctaSection(c) });
  },
  contact(c, v) {
    const s = seoFor(c, 'contact'), k = c.sections.contact, st = c.settings;
    return layout(c, { v, path: '/contact-us/', active: 'contact', bodyClass: 'inner', title: s.title, description: s.description, ogImage: s.ogImage,
      jsonld: [crumbLD(c, [['Contact Us', '/contact-us/']])],
      body: pageHero('Contact Us', k.text, [['Contact Us']], k.eyebrow) + `<section class="pad"><div class="wrap split" style="align-items:start">
      <div><span class="eyebrow">${esc(k.eyebrow)}</span><h2 class="h2">${esc(k.title)}</h2>
        <div class="cinfo">
          <a href="tel:${attr(String(st.phone).replace(/\s/g, ''))}"><i>☎</i><span><small>PHONE</small><b>${esc(st.phone)}</b></span></a>
          <a href="${waLink(c)}" target="_blank" rel="noopener"><i>✆</i><span><small>WHATSAPP</small><b>Chat with us</b></span></a>
          <a href="mailto:${attr(st.email)}"><i>@</i><span><small>EMAIL</small><b>${esc(st.email)}</b></span></a>
          <div><i>⌂</i><span><small>LOCATION</small><b>${esc(st.address)}</b></span></div>
          <div><i>◷</i><span><small>WORKING HOURS</small><b>${esc(st.hours)}</b></span></div>
        </div></div>
      <form class="cform" data-api="/api/contact" data-ok="Thank you! Your message has been sent – we will reply soon.">
        <h3 style="margin-bottom:18px">Send us a message</h3>
        <div class="row2"><div class="f"><label for="cn">Full name</label><input id="cn" name="name" required maxlength="120"></div><div class="f"><label for="cp">Phone</label><input id="cp" name="phone" maxlength="40"></div></div>
        <div class="f"><label for="ce">Email</label><input id="ce" name="email" type="email" required maxlength="160"></div>
        <div class="f"><label for="cs">Subject</label><select id="cs" name="subject"><option>Product enquiry</option><option>Order &amp; delivery</option><option value="Partnership / Regional agent">Partnership / Regional agent</option><option>Other</option></select></div>
        <div class="f"><label for="cm">Message</label><textarea id="cm" name="message" rows="5" required maxlength="4000"></textarea></div>
        <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <button class="btn" type="submit" style="width:100%;justify-content:center">Send Message</button>
        <p class="form-msg" role="status"></p>
      </form></div>
      <div class="wrap"><iframe class="mapf" loading="lazy" title="Map – ${attr(k.mapQuery)}" src="https://maps.google.com/maps?q=${encodeURIComponent(k.mapQuery || 'Amman, Jordan')}&z=12&output=embed"></iframe></div></section>
      <script>(function(){var s=new URLSearchParams(location.search).get('subject');if(s==='partnership'){var e=document.getElementById('cs');e.value='Partnership / Regional agent'}})();</script>` });
  },
  checkout(c, v) {
    const st = store(c), pay = st.payments || {};
    const zones = (st.zones || []).filter(z => z.name);
    const body = st.enabled === false
      ? `<section class="notfound"><div class="wrap"><h1 class="h2">Online ordering is paused</h1><p>Please contact us on WhatsApp to order.</p><br><a class="btn" href="${waLink(c)}">WhatsApp us</a></div></section>`
      : `<section class="pad checkout-sec" style="padding-top:130px"><div class="wrap">
  <div class="steps"><span class="on">1 · Cart</span><span class="on">2 · Details</span><span>3 · Confirmation</span></div>
  <h1 class="h2" style="margin:10px 0 28px">Checkout</h1>
  <div class="co-empty" id="coEmpty" hidden><p>Your cart is empty.</p><br><a class="btn" href="/products-of-athena-drug-store/">Browse products</a></div>
  <form class="co" id="coForm" novalidate>
    <div class="co-main">
      <div class="co-card"><h2>Your details</h2>
        <div class="row2"><div class="f"><label for="oName">Full name *</label><input id="oName" name="name" required maxlength="120" autocomplete="name"></div>
        <div class="f"><label for="oPhone">Mobile number *</label><input id="oPhone" name="phone" required maxlength="30" inputmode="tel" autocomplete="tel" placeholder="07X XXX XXXX"></div></div>
        <div class="f"><label for="oEmail">Email (optional)</label><input id="oEmail" name="email" type="email" maxlength="160" autocomplete="email"></div>
      </div>
      <div class="co-card"><h2>Delivery</h2>
        <div class="f"><label for="oZone">City / area *</label><select id="oZone" name="zone" required><option value="">Select…</option>${zones.map(z => `<option value="${attr(z.name)}" data-fee="${Number(z.fee) || 0}">${esc(z.name)} – ${Number(z.fee) ? esc(money(c, z.fee)) : 'Free'}</option>`).join('')}</select></div>
        <div class="f"><label for="oAddr">Full address *</label><textarea id="oAddr" name="address" rows="3" required maxlength="500" placeholder="Area, street, building, floor, nearby landmark" autocomplete="street-address"></textarea></div>
        <div class="f"><label for="oNotes">Order notes (optional)</label><textarea id="oNotes" name="notes" rows="2" maxlength="600" placeholder="Best time to deliver, special requests…"></textarea></div>
      </div>
      <div class="co-card"><h2>Payment</h2>
        ${pay.cod !== false ? `<label class="payopt"><input type="radio" name="payment" value="cod" checked><span><b>Cash on delivery</b><small>Pay the driver when your order arrives.</small></span></label>` : ''}
        ${pay.cliq ? `<label class="payopt"><input type="radio" name="payment" value="cliq"${pay.cod === false ? ' checked' : ''}><span><b>CliQ transfer</b><small>${esc(pay.cliqNote || '')}${pay.cliqAlias ? ` Alias: <strong>${esc(pay.cliqAlias)}</strong>` : ''}</small></span></label>` : ''}
      </div>
      <input type="text" name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    </div>
    <aside class="co-sum"><div class="co-card sticky"><h2>Order summary</h2>
      <div id="coItems"></div>
      <div class="sumrow"><span>Subtotal</span><b id="coSub">–</b></div>
      <div class="sumrow"><span>Delivery</span><b id="coDel">Select area</b></div>
      <div class="sumrow total"><span>Total</span><b id="coTotal">–</b></div>
      <p class="cart-free" id="coFree"></p>
      <button class="btn block" type="submit" id="coBtn">Place order</button>
      <p class="form-msg" id="coMsg" role="status"></p>
      <p class="buy-note">${esc(st.orderNote || '')}</p>
    </div></aside>
  </form>
</div></section>`;
    return layout(c, { v, path: '/checkout/', bodyClass: 'inner checkout-page', noindex: true, title: 'Checkout' + c.seo.titleSuffix, description: 'Complete your order from Athena Drug Store.', body });
  },
  order(c, v, o) {
    const st = store(c), pay = st.payments || {};
    const statusTxt = { new: 'Received – awaiting confirmation', confirmed: 'Confirmed', preparing: 'Being prepared', shipped: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' }[o.status] || o.status;
    const wa = waLink(c, `Hello Athena Drug Store, I just placed order ${o.number} (${money(c, o.total)}).`);
    return layout(c, { v, path: '/order/' + o.number + '/', bodyClass: 'inner', noindex: true, title: `Order ${o.number}` + c.seo.titleSuffix, description: 'Your order confirmation.',
      body: `<section class="pad" style="padding-top:130px"><div class="wrap" style="max-width:860px">
  <div class="steps"><span class="on">1 · Cart</span><span class="on">2 · Details</span><span class="on">3 · Confirmation</span></div>
  <div class="thanks"><div class="tick">✓</div><h1 class="h2">Thank you, ${esc(o.customer.name.split(' ')[0])}!</h1><p>Your order <b>${esc(o.number)}</b> has been received. ${esc(st.orderNote || '')}</p></div>
  <div class="co-card"><div class="sumrow"><span>Order number</span><b>${esc(o.number)}</b></div><div class="sumrow"><span>Status</span><b>${esc(statusTxt)}</b></div><div class="sumrow"><span>Date</span><b>${new Date(o.date).toLocaleString('en-GB', { timeZone: 'Asia/Amman' })}</b></div>
    <div class="sumrow"><span>Payment</span><b>${o.payment === 'cliq' ? 'CliQ transfer' : 'Cash on delivery'}</b></div><div class="sumrow"><span>Deliver to</span><b>${esc(o.customer.zone)} – ${esc(o.customer.address)}</b></div></div>
  ${o.payment === 'cliq' && pay.cliqAlias ? `<div class="co-card cliq"><h2>Complete your CliQ payment</h2><p>Send <b>${esc(money(c, o.total))}</b> to the CliQ alias <b>${esc(pay.cliqAlias)}</b> and include <b>${esc(o.number)}</b> in the note. Then share the receipt with us on WhatsApp.</p></div>` : ''}
  <div class="co-card"><h2>Items</h2>${o.items.map(i => `<div class="oline"><img src="${attr(i.image)}" alt=""><div><b>${esc(i.name)}</b>${i.variant ? `<small>${esc(i.variant)}</small>` : ''}<small>${i.qty} × ${esc(money(c, i.price))}</small></div><b>${esc(money(c, i.total))}</b></div>`).join('')}
    <div class="sumrow"><span>Subtotal</span><b>${esc(money(c, o.subtotal))}</b></div><div class="sumrow"><span>Delivery</span><b>${o.delivery ? esc(money(c, o.delivery)) : 'Free'}</b></div><div class="sumrow total"><span>Total</span><b>${esc(money(c, o.total))}</b></div></div>
  <div class="row-buy" style="justify-content:center"><a class="btn" href="${wa}" target="_blank" rel="noopener">Send order to WhatsApp</a><a class="btn soft" href="/products-of-athena-drug-store/">Continue shopping</a></div>
  <p class="buy-note" style="text-align:center">Keep this page link to check your order status.</p>
</div></section><script>try{localStorage.removeItem('ads_cart')}catch(e){}</script>` });
  },
  notFound(c, v) {
    return layout(c, { v, path: '/404', bodyClass: 'inner', noindex: true, title: 'Page not found' + c.seo.titleSuffix, description: 'This page could not be found.',
      body: `<section class="notfound"><div class="wrap"><span class="eyebrow">404</span><h1 class="h2">This page wandered off</h1><p>Let’s get you back to something useful.</p><br><a class="btn" href="/">Back to Home</a> <a class="btn soft" href="/products-of-athena-drug-store/">Browse Products</a></div></section>` });
  }
};

module.exports = { pages, esc, published, partnerOf, LOGO, sellable, minPrice, money };
