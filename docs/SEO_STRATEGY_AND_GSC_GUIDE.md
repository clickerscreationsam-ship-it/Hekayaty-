# Hekayaty — Keyword Strategy, Content SEO & Google Search Console Guide

## 1. Arabic & English Keyword Strategy (Phase 5)

To avoid keyword cannibalization, each primary keyword cluster is mapped to **one authoritative canonical URL**. Secondary modifiers map to filtered discovery, entity, or editorial landing pages.

### A. Arabic Primary Keyword Mapping

| Keyword Group (Arabic) | Search Intent | Target Page | Notes & Content Focus |
|---|---|---|---|
| `حكاياتي` / `منصة حكاياتي` | Brand / Navigational | `/` | Brand H1/Title, Organization + WebSite JSON-LD |
| `منصة قراءة عربية` / `منصة للكتّاب` | Commercial / Platform | `/` & `/about-us` | Homepage highlights reading + writing; `/about-us` covers story, leadership & 4 pillars |
| `روايات عربية` / `قراءة روايات أونلاين` / `روايات إلكترونية` | Informational / Transactional | `/stories` | Unique H1, genre filters, internal links to individual `/stories/:id` |
| `كتب عربية` / `روايات وقصص جديدة` | Discovery / Browsing | `/discover` | Consolidated discovery portal (`/search` permanently redirects here) |
| `روايات فانتازيا عربية` / `سلاسل روايات` | Genre / Serialized | `/series` & `/worlds` | Serialized books & interconnected fictional universes |
| `قصص مصورة عربية` / `كوميكس عربي` | Format Discovery | `/comics` | Illustrated series & graphic novel issues |
| `قصص أصلية` / `نشر الروايات` | Editorial & Publishing | `/selected` | Curated works & partner publishing highlights |
| `اكتشاف كتّاب جدد` / `دور نشر عربية` | Community / Directory | `/community` | Writers & publishing houses directory linking to `/writer/:username` and `/publisher/:username` |
| `كرنفال حكاياتي` / `أفضل كتّاب عرب` | Event / Authority | `/events` & `/carnival/top-10` | Event & official Top 10 Writers ceremony page |

### B. English Primary Keyword Mapping

| Keyword Group (English) | Search Intent | Target Page | Notes & Content Focus |
|---|---|---|---|
| `Hekayaty` / `Arabic Reading Platform` / `Arabic Storytelling Platform` | Brand / Navigational | `/?lang=en` | Bilingual meta, `hreflang="en"` -> `/?lang=en`, `x-default` -> `/` |
| `Read Arabic Novels Online` | Transactional / Reading | `/stories?lang=en` | English landing metadata + story directory |
| `Arabic Books Online` | Discovery | `/discover?lang=en` | Bilingual catalog discovery |
| `Discover Arabic Writers` / `Arabic Literary Community` | Community | `/community?lang=en` | Author & publisher cards linking to canonical profiles |
| `Arabic Publishers` | Directory / Partnership | `/selected?lang=en` & `/community?lang=en` | Partner publishing houses & curated books |
| `Original Arabic Stories` | Creative Universes | `/series?lang=en` & `/worlds?lang=en` | Original serialized novels, comics, and story worlds |
| `About Hekayaty` / `Digital Book Publishing` | Brand Story | `/about-us?lang=en` | Six-chapter brand narrative & ecosystem overview |

> Note: No search volume figures are fabricated or estimated here; live keyword impressions, clicks, and average positions should be pulled directly from Google Search Console once connected.

---

## 2. Content SEO & Internal Linking Architecture (Phases 8 & 9)

1. **Entity-to-Entity Graph (Real `<a href>` Links):**
   - Homepage (`/`) → Literary Portals Grid (`/stories`, `/comics`, `/series`, `/selected`, `/community`, `/worlds`, `/characters`, `/discover`, `/carnival/top-10`, `/about-us`) + dynamic community sections (`/writer/:username`, `/publisher/:username`).
   - Category Portals (`/stories`, `/comics`, `/series`, `/community`) → Individual item pages (`/stories/:id`, `/comics/:id`, `/series/:slug`, `/writer/:username`, `/publisher/:username`).
   - Book/Story Pages (`/stories/:id`) → Author community search link (`/community?tab=directory&q=...`), World (`/worlds/:id`), Character (`/characters/:id`).
   - Writer / Publisher Profiles (`/writer/:username`, `/publisher/:username`) → Published works (`/stories/:id`, `/comics/:id`, `/series/:slug`).
   - Bot Pre-rendered SSR HTML (`GET /api/seo/render` / `crawlerSeoMiddleware`) renders the same semantic `<main>`, `<h1>`, paragraphs, `<img alt>`, breadcrumbs, internal `<a href>` links, and JSON-LD without requiring JavaScript execution.

2. **Recommended Future Editorial Topics (Non-Thin, Human-Written):**
   - Best Arabic fantasy novels and worldbuilding traditions (`/news` or editorial articles).
   - Discovering emerging Arabic writers across independent & digital publishing.
   - How independent publishing houses curate debut novels in the Arab world.
   - Exploring interconnected fictional universes & character arcs on Hekayaty.

---

## 3. Google Search Console (GSC) Setup Instructions (Phase 11)

Google Search Console is **not** connected automatically by code changes. Complete these manual steps with domain ownership access:

1. **Create Domain Property in GSC:**
   - Open https://search.google.com/search-console
   - Click **Add property** → Choose **Domain** (covers `hekayaty.com` + `www.hekayaty.com` + HTTPS).
   - Enter `hekayaty.com`.
2. **DNS Verification:**
   - Copy the `google-site-verification=...` TXT record provided by GSC.
   - Add a `TXT` record on `@` (root) in your DNS provider (Cloudflare / Vercel DNS / registrar).
   - Click **Verify** in GSC (DNS propagation typically takes 5–60 minutes).
3. **Submit XML Sitemap Index:**
   - In GSC sidebar → **Sitemaps** → Submit:
     - `https://hekayaty.com/sitemap.xml`
   - Verify that GSC discovers the 4 sectioned child sitemaps cleanly:
     - `https://hekayaty.com/sitemap-core.xml`
     - `https://hekayaty.com/sitemap-works.xml`
     - `https://hekayaty.com/sitemap-community.xml`
     - `https://hekayaty.com/sitemap-lore.xml`
4. **URL Inspection & Live Indexing Checks:**
   - Inspect and request indexing for priority URLs first:
     - `https://hekayaty.com/`
     - `https://hekayaty.com/about-us`
     - `https://hekayaty.com/stories`
     - `https://hekayaty.com/community`
     - `https://hekayaty.com/carnival/top-10`
   - Use **View Tested Page → HTML** to confirm Googlebot receives the server-rendered HTML `<title>`, canonical, JSON-LD, and Arabic/English copy.
5. **Confirm Exclusion Boundaries in GSC:**
   - Check **Indexing → Pages** after the first crawl cycle to ensure `/admin`, `/login`, `/profile`, `/my-series`, and `/*/read` stay excluded (`Blocked by robots.txt` or `Excluded by 'noindex' tag`), and zero unintended 404s or redirect loops appear.

---

## 4. Google Analytics 4 (GA4) Activation (Phase 11)

The frontend includes an optional, zero-overhead GA4 helper in `artifacts/hekayaty-world/src/lib/analytics.ts` that remains dormant unless configured:

1. Create a GA4 Web Data Stream for `https://hekayaty.com` in https://analytics.google.com and copy your Measurement ID (`G-XXXXXXXXXX`).
2. Add the environment variable in Vercel Project Settings (and local `.env` if needed):
   ```env
   VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
   ```
3. Redeploy the frontend. Once active, `analytics.ts` automatically tracks:
   - `page_view` (including bilingual `page_language: 'ar' | 'en'`)
   - `view_literary_work` (book/story/comic visits)
   - `view_creator_profile` (writer/publisher profile visits)
   - `sign_up` (registration completions by role)
4. Link your GA4 property to Google Search Console (**Search Console → Settings → Associations**) to combine organic search queries, impressions, CTR, and landing page engagement in one report.
