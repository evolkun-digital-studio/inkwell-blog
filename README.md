# PlaySphereWorld — free multilingual publishing platform

A calm, "cozy storybook" reading site — cream pages, forest-green and plum sections, wavy section edges and little twinkling sparkles — built with **Next.js 15 (App Router)**, plus a private admin panel with an AI writing assistant, **English / Dutch / French / Arabic / Portuguese** support, plagiarism checking with one-click rewrite, and an image picker that offers **stock photos** or **AI-generated images**.

**The public site is free and open.** Visitors never sign up, log in or pay: every story is shown in full to everyone. Only the editorial team signs in, at **`/admin/login`**.

> The site brand is configured with `NEXT_PUBLIC_SITE_NAME` in `.env`; the favicon lives in `src/app/icon.svg`.

## Quick start

```bash
npm install
cp .env.example .env      # fill in MONGODB_URI; everything else runs in demo mode without keys
npm run dev               # site: http://localhost:3000 · admin: http://localhost:3000/admin/login
```

### Database: MongoDB Atlas

The app uses **MongoDB** (`MONGODB_URI` and `MONGODB_DB` in `.env`; `.env` is already filled in for your Atlas cluster). On first start it creates the indexes it needs and, in development, fills an **empty** database with demo content in English, Dutch and French.

Before the first run, in the Atlas dashboard:
1. **Network Access → Add IP Address**: add your current IP for local development. For Vercel/serverless hosting, allow `0.0.0.0/0` (Vercel has no fixed IPs).
2. **Database Access**: make sure the user has *Read and write to any database* (or at least to the `inkwell` database).

Handy commands:

```bash
npm run db:setup   # connect once and create indexes (good first test of the connection)
npm run db:seed    # add demo content to an empty database
```

`SEED_DEMO=false` starts with a completely empty site; create your first admin with `npm run admin:reset -- <login-id> <password>`.


### Admin account

There are no demo accounts. Sign in at **`/admin/login`** with the admin login ID **`inkwell@admin`** and password **`admin@123123`** — then change the password right away in **Admin → My account**, where every team member can change their own name, login ID and password.

| Role | Can do |
|---|---|
| **Admin** | Everything: articles, comments, team (add / remove / change roles), settings, permanent delete |
| **Sub-admin** | Write, edit, schedule and publish articles; moderate comments; media, calendar, SEO |

Admins add sub-admins (or other admins) in **Admin → Team** with a login ID (any ID without spaces, or an email) and a temporary password, and remove them there too. A removed member's articles move to the admin who removed them and keep the original author name.

A new, empty database gets this first admin automatically (override with `ADMIN_LOGIN` / `ADMIN_PASSWORD`). To apply new `ADMIN_LOGIN` / `ADMIN_PASSWORD` values from `.env` to an existing database, run `npm run admin:reset`. Locked out? Run `npm run admin:reset -- <login-id> <new-password>`.

## Who can do what

- **Visitors** read everything, like stories, save stories and leave comments — all without an account.
  - **Likes** are anonymous. On the first visit the middleware sets an httpOnly `inkwell_vid` cookie with a random id; each visitor can like a story once (unique `{ visitorId, postId }` index, max 30 likes a minute per visitor).
  - **Saved** stories are kept in the browser (`localStorage["inkwell_saved"]`) and listed on `/[locale]/saved`.
  - **Comments** need a name (max 60 characters). They are stored as *pending* and only appear after a team member approves them in **Admin → Comments**. A hidden honeypot field and a per-IP rate limit keep bots out.
- **Staff** (admins and sub-admins) are the only accounts. They work in the admin panel at **`/admin`**; the server checks the role on every admin page and API call. AI, image and plagiarism endpoints are staff-only, so outsiders can't run up your API bill.
- Nothing on the public site links to the admin panel. `/admin` is excluded in `robots.txt` and sends `X-Robots-Tag: noindex`.

## Public pages

All public pages exist in English, Dutch, French, Arabic and Portuguese (`/en/…`, `/nl/…`, `/fr/…`, `/ar/…`, `/pt/…`), each with its own title, description, canonical URL, hreflang alternates and Open Graph tags.

| Path | What it shows |
|---|---|
| `/` | Hero (latest featured cover or plum gradient) · intro · **Latest news** (plum) · **From the blog** · category tiles · about teaser + contact CTA |
| `/news` | Posts with content type *Newsroom*, newest first: a large **Top story** on page 1, then *Today / This week / Earlier*; paginated |
| `/blog` | *Journal*, *Guide* and *Case study* posts, 12 per page, category filter chips and a search box (filtered/search views are `noindex`) |
| `/categories`, `/category/[slug]` | All categories as tiles; one category with its hero (name, description, cover/icon, post count) and paginated posts |
| `/about` | Editable hero + mission text, values with sparkle icons, the writers grid (admins/sub-admins **with a bio**), contact CTA |
| `/contact` | Contact form (name, email, subject, message; zod validation, honeypot, **5 messages per IP per hour**) + editable details and an optional map |
| `/privacy-policy`, `/disclaimer` | Editable rich text with "Last updated" and a table of contents built from the H2/H3 headings |
| `/search`, `/saved`, `/@handle`, `/@handle/slug` | Search, saved stories, writer profiles, articles |

**Look & feel:** one minimal sans family: Apple devices use the system SF Pro, everyone else gets Inter (300/400, self-hosted with `@fontsource/inter`). Nothing is heavier than 400; italics (from the editor) use the real Inter italic. The home hero is the illustration in `src/assets/hero-cozy-forest.webp` (imported statically, so Next serves responsive WebP sizes with a blur placeholder). Articles use a ~680px reading column; the navbar slides away while you scroll down and comes back on scroll up. Colour tokens live in `src/app/globals.css` (`--cream`, `--green`, `--plum`, `--amber`, …) and `tailwind.config.ts`; dark mode is plum-based. Reusable pieces: `<WaveDivider from to flip />`, `<Sparkle />`, `<SparkleField />`, `<Eyebrow />` and `<SectionHeader />` in `src/components/ui/storybook.tsx`. Sparkles stop twinkling for people who prefer reduced motion.

## Structured data & sitemaps

Helpers in `src/lib/schema.ts` (tested in `src/lib/schema.test.ts`; run `npm test`):

- Every page: `NewsMediaOrganization` + `WebSite` with a `SearchAction` to `/{locale}/search?q=`.
- Articles: `NewsArticle` (headline ≤ 110 chars, image in **1:1, 4:3 and 16:9**, dates, `Person` author, publisher with logo, `articleSection`, `keywords`, `inLanguage`, `isAccessibleForFree`, `speakable` for title + summary) + `BreadcrumbList`.
- `/news`, `/blog`, category pages: `CollectionPage` + `ItemList` + `BreadcrumbList`. `/contact`: `ContactPage`. `/about`: `AboutPage`.
- Image ratios: Unsplash, Pexels and Cloudinary crop on their CDN; everything else goes through `/api/images/crop?src=…&ar=16x9` (local images and allow-listed hosts only).
- `/sitemap.xml` lists every page, category and article in all languages with hreflang; `/news-sitemap.xml` is a Google News sitemap of articles from the last 48 hours. Both are linked from `robots.txt`.

## Admin panel (`/admin`)

Anything under `/admin` without a session redirects to `/admin/login?next=…`. Signing in with an account that isn't staff ends the session and shows "no admin access".

| Page | What it does |
|---|---|
| **Overview** | Greeting, article / published / draft / scheduled counts, recently edited, publishing queue, pending comments, likes, views, recent activity |
| **Articles** | Tabs (All, Draft, Published, Unpublished, Scheduled, Deleted), search, content-type filter, sort, bulk publish / unpublish / feature / duplicate / trash / restore / delete forever (admin) |
| **Editor** | Cover image (stock, AI, upload, or link), title with required check, editable article link, summary, toolbar (paragraph/headings, text size, bold, italic, underline, strike, link, text & highlight colour, alignment, bullet/numbered lists, checklists, quote, Insert menu with images, tables, YouTube videos, divider and code block; More menu with superscript, subscript, inline code, remove link, clear formatting; a table bar for rows, columns, header row, merge/split and delete appears while the cursor is in a table), **"/" block menu**, undo/redo, **Preview** (desktop/tablet/phone), autosave for drafts, Ctrl/Cmd+S, word count, read time and SEO score footer |
| ↳ Images & alt text | Click an image in the editor for a toolbar: **Alt text** (0/150), **Caption** (saved as `<figure><figcaption>`), **Replace**, **Delete**. Images without alt get an amber "Alt missing" badge. The image picker (stock / AI / upload / link) always asks for alt text first, prefilled from the photo description or the AI. Publishing is blocked while the cover or any inline image has no alt (admins can override); the SEO checklist lists each image and scrolls to it |
| ↳ Document tab | Publishing status, **Schedule** (Tomorrow 9:00 / Next Monday / In a week / custom), unpublish; Organize: content type, category (searchable, "+ Create category"), tags (20), author byline, publish date, language, publication, featured / staff pick; Image details (alt with "✨ Generate alt text", caption); clickable **Outline**; **Revision history** with restore |
| ↳ SEO tab | Live SEO score + checklist, focus keyword, meta title/description with counters, Google preview, "Generate meta with AI", **originality check + Remove plagiarism** |
| ↳ Enrich tab | AI writing (full article or outline, EN/NL/FR), rewrite/expand/shorten/grammar/tone/translate on selected text, translate the whole article into linked drafts |
| **Categories** *(admin)* | Create, edit and delete categories (name + description in EN/NL/FR, link, icon picker, colour, cover + alt text); drag (or use the arrows) to set the order used on the site; deleting asks where its posts should move. Staff can also create a category inline from the editor |
| **Pages** | About, Contact info, Privacy policy and Disclaimer in the same Tiptap editor with EN/NL/FR tabs, meta title/description per language, values (About), email/phone/address/map (Contact info). "Last updated" is set on save |
| **Media library** | Every upload, stock photo, AI image and linked image. Click one for a side panel: preview, alt text (0/150), caption, credit, file info, Copy URL and **Used in**; "Also update in N articles" rewrites the alt text where the image is already used |
| **Messages** | Contact-form inbox with an unread badge in the sidebar: open (marks read), mark unread, reply by email, delete |
| **Subscribers** | Newsletter sign-ups from the form at the bottom of every public page (email, language, date), counts per language, remove one, **Export CSV** (`/api/admin/subscribers?format=csv`) |
| **Comments** | Guest comments, filtered by Pending / Approved: approve, approve all, unapprove, delete |
| **Calendar** | Month view of published and scheduled articles |
| **SEO** | All articles ranked by SEO score with their issues and originality |
| **Activity** | Log of who created, published, scheduled, trashed, approved… |
| **Team** *(admin)* | Add admins / sub-admins, change roles |
| **Settings** *(admin)* | Minimum originality, tagline, integration status |

The sidebar footer has **Sign out**, which ends the session and returns to `/admin/login`.

## Reading experience

Storybook layout: section headers (icon + eyebrow + large heading), polaroid "featured story", plum media frame, postcard gallery with a zoom-from-card lightbox (Esc, ←/→, swipe), numbered journal lists, and a forest-green newsletter block (`POST /api/newsletter`, zod-validated, honeypot, 5 sign-ups per IP per hour, stored in `subscribers`). Motion: scroll reveals, Lenis smooth scrolling, hero parallax, drifting sparkles and doodles, slowly moving wavy dividers, a tilting polaroid, a cursor dot on desktop mouse only, and 200ms page fades. With "reduce motion" on, only opacity fades remain. No italics anywhere: emphasis uses the accent colour.

Reading progress bar with "time left" tooltip · ⌘K / Ctrl+K search palette with instant results · feed with animated tabs (swipeable on phones), instant topic filters and infinite scroll · like button with heart pop and number roll, plus double-tap/double-click on the cover · save with toast · floating action bar (like, save, share, listen) once the title scrolls away, and a bottom action bar on phones · table of contents in the left margin on wide screens · image lightbox · dark mode (remembered, no flash on load) · back-to-top button. All motion follows the system "reduce motion" setting.

## Plagiarism check (OpenAI)

On every check, and always on the server before publishing, two things run:

1. **Site check:** every sentence is compared with all articles already on your site (word 6-gram overlap). This always runs, even with no key.
2. **Web check with OpenAI:** with `OPENAI_API_KEY` set, the most distinctive sentences (12 by default, see `OPENAI_PLAGIARISM_SAMPLE`) are searched on the web using OpenAI's `web_search` tool, and verbatim or near-verbatim matches are flagged with their source URL.

Flagged sentences are highlighted in red in the editor. **Remove plagiarism** rewrites only those sentences with AI, then checks again. Articles below the minimum (default 85%, set in Settings) can't be published; admins can override.

> Note: the OpenAI web check is search-based, not a dedicated plagiarism database like Copyscape or Turnitin. It reliably catches copied sentences that are indexed online, but it only samples the most distinctive sentences of long articles.


## Environment variables

| Variable | Required | Used for |
|---|---|---|
| `MONGODB_URI`, `MONGODB_DB` | **yes** | MongoDB Atlas connection (database defaults to `inkwell`) |
| `NEXT_PUBLIC_SITE_URL` | in production | Canonical URLs, sitemap, Open Graph |
| `NEXT_PUBLIC_SITE_NAME` | no | Brand name (default "PlaySphereWorld") |
| `ADMIN_LOGIN`, `ADMIN_PASSWORD` | no | First admin created in an empty database (default `inkwell@admin` / `admin@123123`) |
| `SEED_DEMO` | no | Seed demo content into an empty database (default: on in development, off in production) |
| `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_PLAGIARISM_MODEL`, `OPENAI_PLAGIARISM_SAMPLE`, `OPENAI_IMAGE_MODEL` | no | Plagiarism web check, AI images, AI writing (if no Anthropic key) |
| `AI_PROVIDER`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | no | AI writing with Claude |
| `AI_RATE_LIMIT_PER_MIN` | no | Per-IP limit for the AI endpoints (default 30) |
| `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY`, `PIXABAY_API_KEY` | no | Stock photo search |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` | on Vercel | Cloudflare R2 image storage (preferred) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET` | optional | Image storage fallback when R2 is not configured |
| `PLAGIARISM_MIN_SCORE` | no | Default minimum originality (admins can change it in Settings) |
| `RESEND_API_KEY` | no | Also email contact-form messages via Resend (they are always stored in Admin → Messages) |
| `CONTACT_TO_EMAIL`, `RESEND_FROM` | no | Recipient (defaults to the email in Admin → Pages → Contact info) and verified sender for those emails |

## Deploying (Vercel + MongoDB Atlas)

1. Set `MONGODB_URI` and `MONGODB_DB` in Vercel, and allow `0.0.0.0/0` in Atlas Network Access.
2. Run `npm run db:setup` once. Run `npm run db:seed` too if you want demo content (it also creates the first admin); in production nothing is seeded automatically unless `SEED_DEMO=true`.
3. Set the keys above and `NEXT_PUBLIC_SITE_URL`.
4. Sign in and **change the admin password** in Admin → My account.
5. Optional: a Vercel Cron job that calls the site every 15 minutes, so scheduled posts go live on time even when nobody visits.

Collections added in this version: `categories`, `pages`, `messages`. On first connect the app turns the old free-text `post.category` into `categories` documents (posts get a `categoryId`) and creates the four editable pages; run it explicitly with `npm run db:migrate`. Other scripts: `npm test` (structured-data and media unit tests), `npm run typecheck`.

MongoDB needs no manual migrations: document types live in `src/db/schema.ts`, and indexes are created in `src/db/index.ts`. Databases created by the older members-only version are upgraded automatically on first start (likes and highlights move to visitor ids, existing comments become approved guest comments).

## Before going live

- Change the admin password (Admin → My account).
- The rate limits (likes, comments, login, AI) are in memory per server (`src/lib/api.ts`); swap them for Redis/Upstash if you run more than one instance.
- The admin panel is English-only; the public site is EN / NL / FR / AR / PT.
- There's no password reset email yet: use `npm run admin:reset -- <login-id> <new-password>` on the server.

## Project structure

```
src/
  middleware.ts             visitor cookie, /admin session gate, next-intl for the public site
  app/[locale]/(main)/      home, news, blog, categories, category/[slug], about, contact, privacy-policy, disclaimer, search, article, profile, saved
  app/admin/login/          admin sign-in (no public navbar)
  app/admin/(shell)/        overview, articles, categories, pages, media, comments, messages, calendar, seo, activity, team, settings
  app/admin/(editor)/       full-screen editor (new / [id])
  app/api/auth/*            login, logout
  app/api/admin/*           save/publish/schedule, bulk actions, revisions, comments, users, settings, media, categories, pages, messages
  app/api/contact           public contact form
  app/news-sitemap.xml      Google News sitemap
  app/api/feed, search      infinite-scroll feed pages, ⌘K search
  app/api/posts             ?ids=… for Saved; [id]/like, [id]/comments, [id]/highlight
  app/api/ai/*              generate (streaming), transform, meta, translate
  app/api/plagiarism/*      check, fix
  app/api/images/*          stock search, AI generate, upload, placeholder
  components/article|feed|layout|interactions|ui/   public site
  components/editor/        editor, toolbar + slash menu, sidebar (Document/SEO/Enrich), preview, AI, plagiarism, image picker
  components/studio/        admin shell, tables, media grid, team, comments, settings
  db/                       MongoDB client + indexes + migration (index.ts), document types (schema.ts), demo seed
  lib/ai/                   provider abstraction (Anthropic/OpenAI/demo), prompts
  lib/auth.ts               staff sessions, roles (admin / subadmin), guards
  lib/visitor.ts, saved.ts  anonymous visitor id (server), saved stories (browser)
  lib/plagiarism.ts         site check + OpenAI web check
  lib/schema.ts, seo.ts     JSON-LD builders (+ unit test), per-page metadata with hreflang
  lib/seo-score.ts          shared SEO checklist
  lib/images.ts, storage.ts, queries.ts, studio-queries.ts, settings.ts, toc.ts
  messages/en.json nl.json fr.json
```

**Stack:** Next.js 15 · React 19 · TypeScript · Tailwind CSS · Framer Motion · Tiptap 3 · next-intl 4 · MongoDB (official driver) · Anthropic & OpenAI SDKs · SF Pro / Inter (self-hosted).
