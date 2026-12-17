# Athena Drug Store (ADS) – Website & CMS

The interactive website for **Athena Drug Store**, Amman, Jordan, with a built-in admin panel for managing content, products, SEO, media and messages.

- **One dependency** (`pg`), and only when a database is used. Locally it also runs with plain Node.js 18+ and file storage.
- **Server-rendered pages**: every page reaches Google as complete HTML, and `/js/site.js` adds the animations.
- **Brand system**: built from the logo's dots and circles, using brand blue `#1356A0`, sky `#B9E2FA` and white, with Comfortaa for headings.

---

## Quick start

```bash
node server.js            # → http://localhost:3000
```

Open **`/admin`** to manage the site. On first run, if no `ADMIN_PASSWORD` is set, a random password is printed to the console. Log in with it and change it under **Settings**.

## Deploy on Replit

1. Import this GitHub repo into Replit. The `.replit` file already runs `node server.js`.
2. Add a **PostgreSQL database** (Replit → Database). This sets `DATABASE_URL` for the workspace and for deployments.
3. Add these **Secrets**:
   - `ADMIN_PASSWORD`: the admin login password.
   - `SESSION_SECRET`: any long random string.
   - Optional: `LEGACY_IMAGE_ORIGIN`, the old WordPress host, so old images can be fetched from it.
4. Press **Run** to test, then **Deploy**.
5. Point the `athena-ds.com` domain to the deployment, then set **SEO & Tracking → Website address** to `https://athena-ds.com`.

### Storage: PostgreSQL in production

When a `DATABASE_URL` is set (Replit → **Database → PostgreSQL**), **everything is stored in the database**: content, products, orders, messages, subscribers, SEO files, admin password, content history, and **all uploaded images**. Redeploys, restarts and multiple instances never lose data. The local disk is only used as an image cache.

- Two tables are created automatically: `ads_kv` for JSON data and `ads_files` for images and files.
- On first start with a database, any existing file-based data in `./storage` is **migrated automatically**.
- Without `DATABASE_URL` (local development), everything is stored as files in `DATA_DIR` (default `./storage`).

You can still use **Admin → Backup & History → Download backup** to keep an offline copy.

### Old WordPress image addresses

Requests to `/wp-content/uploads/...` (the old WordPress image paths, still used by the original product images and indexed by Google) are served by this site:

1. If the image is already stored, it is served right away.
2. Otherwise it is fetched once, from `LEGACY_IMAGE_ORIGIN` (the old host, if you set it) or from the Internet Archive.
3. The fetched image is then **saved permanently** in the database.

An image that isn't available from either source stays broken. Replace it from **Admin → Products → Product image → Upload**.

---

## Website pages

| URL | Page |
|---|---|
| `/` | Home: cinematic scroll story (the logo assembles from pills and builds the Parthenon), plus all sections |
| `/about-athena-drug-store/` | About us |
| `/brands-of-athena-drug-store/` | Partners & brands |
| `/products-of-athena-drug-store/` | Full catalogue with filters, search and quick view |
| `/product-category/{partner}/` | Partner pages: `biofrost`, `eacegum`, `cpc1hn`, `polypharma` |
| `/product/{slug}/` | 17 product pages, same URLs as the old WordPress site |
| `/regional-agent/` | Regional agent services |
| `/contact-us/` | Contact form (messages are stored in the admin), WhatsApp and map |

Old WordPress URLs are kept, so existing Google rankings carry over. Common old paths (for example `/about-us/`) are 301-redirected.

## Online store

Each product is either **for sale** or **display only**, and you switch it per product in the admin.

**For-sale products** have:
- A price.
- Optional options, each with its own price (for example `100 ml | 6.250`).
- An in-stock switch.
- An **Add to cart** button on the cards and in quick view, plus **Add to cart** and **Buy now** on the product page.

**Display-only products** show **Read more** and a WhatsApp enquiry instead.

**The purchase flow:**
1. The cart is a slide-in drawer, with a counter in the header and quantities and options that can be edited.
2. On `/checkout/`, the customer enters their details and delivery area, chooses Cash on delivery or CliQ, and sees the order summary.
3. A confirmation page follows, at a private link (`/order/ADS-1001/?k=…`), with a "Send order to WhatsApp" button.
4. Prices, stock and delivery fees are **always recalculated on the server**, so a customer can't change them.

**Delivery and payments** are set in **Admin → Store & Delivery**: areas and fees, the free-delivery threshold, the minimum order, CliQ details and an optional webhook for new-order alerts.

> The delivery fees and CliQ alias in the seed content are placeholders. Set the real values before launch.

## Admin panel (`/admin`)

- **Dashboard**: shows new orders, the value of open orders, delivered revenue, messages and quick actions.
- **Orders**:
  - Filter orders by status (New → Confirmed → Preparing → Out for delivery → Delivered / Cancelled).
  - Search orders and open the full order details.
  - Contact the customer on WhatsApp or by phone, add internal notes and view the status history.
  - Print an invoice or delivery note and export orders as CSV.
  - The customer's order page always shows the current status.
- **Store & Delivery**: online ordering on/off, currency, delivery areas and fees, free delivery, minimum order, payment methods and the order webhook.
- **Products**: add, edit, duplicate, delete and reorder products. Each product has a for-sale or display-only setting, a price, priced options, stock status, sizes, a description, key points, a warning, an image (fill or fit), draft or live status, a "Customer favourites" toggle and its own SEO title and description, with a Google preview.
- **Partners & Brands**: edit each partner's logo, country, description and SEO for its category page.
- **Product Images**:
  - **Download all product images (ZIP)**: one ZIP with every product image and partner logo, named by slug.
  - **Import images from the old website**: copies every image still loaded from athena-ds.com into this server and updates all links.
- **Page Content**: edit every text and image on the site, including the hero, the three symbols, about, spotlight, shop, regional agent, contact call-to-action, contact page and footer.
- **Media Library**: drag-and-drop uploads. Large photos are resized to 2000px automatically.
- **SEO & Tracking**:
  - Per-page title, description and social image, with character counters and a Google preview.
  - Canonical URL.
  - GA4, GTM, Meta Pixel, and Google and Bing verification.
- **Sitemap · Robots · llms.txt**:
  - `sitemap.xml` is automatic, with product images, or you can upload your own.
  - `robots.txt` can be edited.
  - `llms.txt` (for AI assistants) is automatic, or you can edit or upload your own.
  - You can also upload root verification files, such as Google `.html` files or `BingSiteAuth.xml`.
- **Messages**: read, mark, reply by email or WhatsApp, export as CSV.
- **Subscribers**: newsletter list with CSV export.
- **Settings**: business info, phone, WhatsApp, hours, social links, footer credit and admin password.
- **Backup & History**:
  - Full backup and restore.
  - The last 20 saved versions are kept automatically, and any of them can be restored.

## Built-in SEO

- A canonical tag, Open Graph and Twitter tags, and a robots meta tag on every page.
- JSON-LD structured data:
  - **Pharmacy** (LocalBusiness) on all pages.
  - **Product** (with an Offer when a price is set) and **BreadcrumbList** on product pages.
  - **ItemList** on catalogue pages.
- `sitemap.xml` with image entries, `robots.txt` and `llms.txt`.
- Clean URLs with trailing slashes, gzip, cache headers and lazy-loaded images.

## Project structure

```
server.js          HTTP server, routing, admin & public API
lib/render.js      Page templates (server-side rendering)
lib/store.js       Storage: PostgreSQL (DATABASE_URL) or files, revisions, admin credentials
lib/images.js      Product-image ZIP export & remote image import
public/            CSS, JS, brand images, icons
admin/             Admin panel (HTML/CSS/JS)
seed/content.json  Initial content (copied to DATA_DIR on first run)
seed/logo.json     Logo vector data (dots, "thena", wordmark)
```

## Security notes

- Admin sessions use signed, HttpOnly, SameSite=Strict cookies.
- Every write request is checked with a custom header.
- Logins are rate-limited.
- The contact form and newsletter have a honeypot field and rate limits.
- Image uploads only accept JPG, PNG, WEBP and GIF. SVG uploads are blocked.

---

Designed & built by [Abdallah Battah](https://abdallahbattah.com).
