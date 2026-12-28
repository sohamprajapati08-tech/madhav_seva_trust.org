# Madhav Seva Trust — Existing Website Source Code Audit

**Website:** `https://madhavsevatrustgandhinagar.netlify.app/`  
**Workspace:** `d:\BCA\madhav seva trast website`  
**Audit Date:** 2026-12-24

## 1. Current Tech Stack
- **Frontend:** Static HTML5, CSS3 (`css/styles.css`), Vanilla JavaScript (`js/main.js`, `js/site-cms.js`, `js/payment.js`).
- **Existing CMS Backend:** Netlify Functions (`netlify/functions/site-cms.mjs`, `razorpay-payments.mjs`, etc.) backed by `@netlify/blobs` (single `ADMIN_PIN` auth).
- **Existing Admin UI:** `admin.html` + `css/admin.css` + `js/admin.js` (8 tabs).
- **Payments:** Razorpay Checkout integration on `donation.html` with server-side order creation, signature verification, and webhook handling.
- **Fonts & Localization:** `Noto Serif Gujarati`, `Noto Sans Gujarati` (local TTFs in `assets/fonts/`), `DM Sans`, `Playfair Display`, Google Translate widget (`gu`, `hi`, `en`).
- **Tests:** 13 passing Node tests (`node --test`).

## 2. Public Page & Section Inventory

| Page | File | Key Sections | Dynamic CMS Bindings (`data-cms-key` / `data-cms-collection`) |
|---|---|---|---|
| **Home** | `index.html` | Page loader, Event Popup, Header/Nav + Language switcher, Hero (video background, title, CTA, stats), Profile-under-hero, Marquee ticker, Announcement bar, Intro/Our Story, Services preview (3 pillars), Impact/Samuhlagna 2027, Timeline, CTA, Footer, WhatsApp float | `global.*`, `home.hero.*`, `home.popup.*`, `home.profile.*`, `home.ticker.*`, `home.announcement.*`, `home.intro.*`, `home.services_preview.*`, `home.impact.*`, `home.timeline.*`, `home.cta.*`, collections: `hero-stats`, `announcements`, `home-features`, `home-impact-points`, `home-timeline`, `event-popups`, `google-forms` |
| **About** | `about.html` | Header/Nav, Page Hero, Story & Leadership, Roles/Responsibilities, Organizational Timeline, CTA, Footer | `global.*`, `about.hero.*`, `about.story.*`, `about.roles.*`, `about.timeline.*`, `about.cta.*`, collections: `roles`, `about-timeline` |
| **Services** | `services.html` | Header/Nav, Page Hero, Services List, Samuhlagna 2027 details, Registration Process Steps, Year-wise Programs Timeline (2019–2027), CTA, Footer | `global.*`, `services.hero.*`, `services.list.*`, `services.event.*`, `services.process.*`, `services.programs.*`, `services.cta.*`, collections: `services`, `services-event-points`, `process-steps`, `programs` |
| **Gallery** | `gallery.html` | Header/Nav, Page Hero, Category Filter Toolbar (`all`, `samuhlagna`, `service`, `community`), Masonry Photo/Video Grid, CTA, Footer | `global.*`, `gallery.hero.*`, `gallery.toolbar.*`, `gallery.cta.*`, collection: `gallery` |
| **Donation** | `donation.html` | Header/Nav, Page Hero, Donation Impact & Pills, Razorpay Checkout Form (preset amounts + donor fields), Donation Uses Grid, CTA, Footer | `global.*`, `donation.hero.*`, `donation.impact.*`, `donation.form.*`, `donation.uses.*`, `donation.cta.*`, collections: `donation-pills`, `donation-amounts`, `donation-uses` |
| **Contact** | `contact.html` | Header/Nav, Page Hero, Contact Details (phone, WhatsApp, address), Google Form Registration Card, FAQ Accordion, Footer | `global.*`, `contact.hero.*`, `contact.info.*`, `contact.faq.*`, collection: `faqs`, `google-forms` |

## 3. Static Content / Gaps Identified for Full Dynamic CMS
1. **Navigation & Footer Menus:** Header links (`હોમ`, `અમારા વિશે`, `સેવાઓ`, `ગેલેરી`, `દાન`, `સંપર્ક`) and footer menu links are currently hardcoded in every HTML file.
2. **SEO Metadata:** `<title>`, `<meta name="description">`, canonical URLs, and OpenGraph tags are static per HTML file.
3. **Theme & Festival Automation:** No festival theme scheduler, priority rules, `Asia/Kolkata` timezone window activation, reduced-motion guard, or opt-in sound toggle existed.
4. **Authentication & RBAC:** Existing `admin.html` uses a single shared `ADMIN_PIN` rather than Supabase Auth with multi-user roles (`owner`, `admin`, `editor`, `staff`).
5. **Relational Database & Storage:** Existing backend stores a single JSON blob in Netlify Blobs without relational tables, Row Level Security (RLS), revision history table, or structured activity audit log.
6. **Routing:** `/admin` route was not configured in `netlify.toml` (only `/admin.html` existed).

## 4. Assets Inventory
- **Logos/Icons:** `assets/gadhav-logo.png`, `assets/logo.svg`, `assets/whatsapp.svg`
- **Videos:** `assets/hero-wedding.mp4`, `assets/whatsapp-hero.mp4`
- **Images:** `assets/pdf-image-1.jpg` through `assets/pdf-image-26.jpg`
- **Fonts:** `assets/fonts/NotoSansGujarati-{Regular,Medium,SemiBold,Bold}.ttf`

## 5. Preservation Commitments
- Existing public HTML pages, CSS (`css/styles.css`), animations, Razorpay donation checkout (`js/payment.js`), Google Translate widget, and Netlify Blobs fallback remain intact and operational.
- All 13 existing automated tests remain passing.
