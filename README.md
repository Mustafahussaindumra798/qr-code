# QR Code Studio Pro

A complete, client-side QR Code creation, customization, and export web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES6+ Modules)**. Designed with a dark SaaS aesthetic inspired by Linear and Raycast, ready for deployment on static hosting platforms or marketplace distribution.

## Features

- **7 QR Payload Generators** with live validation and standards-compliant formatting:
  - **URL** (automatic `https://` protocol normalization)
  - **Text** (multi-line support up to 2,000 characters)
  - **Email** (`mailto:` with subject and body)
  - **Phone** (`tel:` direct dial)
  - **SMS** (`SMSTO:` with recipient and message)
  - **vCard 3.0** (full contact card with organization, title, phone, email, website, address)
  - **Wi-Fi** (`WIFI:` payload with WPA/WEP/Open security, hidden SSID toggle, and special character escaping)
- **QR Customization Studio**:
  - Solid foreground/background color pickers + hex inputs
  - Linear & Radial gradients with custom start/end colors and rotation angle
  - Transparent background export option
  - 6 dot patterns (`Square`, `Dots`, `Rounded`, `Extra Round`, `Classy`, `Classy Round`)
  - Corner eye frame (`Square`, `Dot`, `Extra Round`) and pupil (`Square`, `Dot`) styles
  - Center logo upload (`PNG`, `JPG`, `SVG`) with preview, size/margin sliders, and automatic Error Correction Level **H**
  - Configurable preview size, quiet-zone margin, and error correction level (`L`, `M`, `Q`, `H`)
  - Automatic scannability & contrast warnings
- **Live Preview & Export System**:
  - Real-time canvas preview with type, dimensions, and ECC badges
  - Standard PNG (1x), High-Res PNG (2x), Ultra HD PNG (4x), and Custom Dimension PNG exports (128–4096 px)
  - Vector **SVG** export preserving styling
- **My QR Designs & Dashboard**:
  - Browser LocalStorage persistence with safe quota handling
  - Save, reopen, rename, filter, and delete designs
  - Live workspace statistics calculated directly from saved designs (no fabricated analytics)
- **QR Templates Gallery**:
  - 8 functional presets across **Business**, **Restaurant**, **Personal**, **Wi-Fi**, **Social Media**, and **Events**
- **Settings & Accessibility**:
  - Configurable default colors, size, and export format
  - Confirmation modals for destructive actions
  - Keyboard shortcuts (`/`, `Ctrl/Cmd+B`, `Ctrl/Cmd+S`, `Esc`) and responsive mobile navigation

---

## Project Structure

```text
qr-code-studio-pro/
├── index.html                # Main Landing Page (entry point + live Blogger section)
├── app.html                  # QR Studio Pro SPA workspace
├── blog.html                 # Dedicated Blog Hub (search, keyword tags, view counts)
├── article.html              # Full-page Article Reader (/api/blog?id=... + live views)
├── pricing.html              # Cloud SaaS (Free/Credits) & White-Label Acquisition
├── about.html                # About QR Code Studio Pro & Cloudexify
├── privacy.html              # Privacy Policy
├── terms.html                # Terms & Conditions
├── landing.html              # Legacy redirect to index.html
├── favicon.svg
├── sitemap.xml               # Search engine XML sitemap
├── robots.txt                # Search & AI crawler directives
├── llms.txt                  # Structured summary for AI / LLM crawlers
├── vercel.json               # Vercel caching & headers config
├── .env.example              # Vercel Environment Variables template
├── README.md
├── api/
│   ├── blog.js               # Vercel Serverless Function fetching live Blogger posts
│   └── views.js              # Vercel Serverless Function for real-time article view counts
└── assets/
    ├── css/
    │   ├── style.css         # Design tokens, dark/light themes, shell, sidebar, topbar
    │   ├── components.css    # Cards, buttons, forms, modals, toasts
    │   ├── dashboard.css     # Studio 3-column grid, dashboard, templates, settings
    │   ├── landing.css       # Landing, Blog, Pricing, About, Legal pages styles
    │   └── responsive.css    # Desktop, tablet, and mobile breakpoints
    └── js/
        ├── app.js            # Main application controller & studio orchestration
        ├── blog.js           # Blogger feed client (/api/blog + JSONP fallback) & reader
        ├── router.js         # Hash-based SPA router
        ├── qr-generator.js   # qr-code-styling wrapper & scannability checks
        ├── qr-customizer.js  # Customization panel UI & logo optimization
        ├── qr-export.js      # PNG (multi-scale/custom) & SVG download handler
        ├── qr-types.js       # 7 QR schemas, validation & payload builders
        ├── vcard.js          # vCard 3.0 generator
        ├── wifi.js           # Wi-Fi payload generator & escaping
        ├── templates.js      # Template presets & gallery renderer
        ├── designs.js        # Saved QR designs library view
        ├── analytics.js      # Chart.js analytics & activity timeline views
        ├── settings.js       # Settings & Help documentation views
        ├── storage.js        # LocalStorage persistence & quota safety
        ├── dashboard.js      # Real LocalStorage metrics & recent designs
        └── utils.js          # Debounce, contrast ratio, modals, toasts
```

---

## Setup & Local Development

Because the application uses native **ES6 JavaScript modules** (`<script type="module">`), it must be served over HTTP rather than opened via `file://`.

### Option 1: Node.js (`serve`)
```bash
npx serve .
```

### Option 2: Python 3
```bash
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

### Option 3: VS Code Live Server
Open the project folder in VS Code and click **Go Live** using the Live Server extension.

---

## Libraries & Dependencies

All dependencies are client-side only with zero backend requirements:

| Library | Version | Purpose |
| :--- | :--- | :--- |
| [`qr-code-styling`](https://github.com/kozakdenys/qr-code-styling) | `1.8.4` (CDN) | Client-side Canvas & SVG QR generation and styling |
| [`Chart.js`](https://www.chartjs.org/) | `4.4.7` (CDN) | Interactive Dashboard & Analytics charts |
| [`Lucide Icons`](https://lucide.dev/) | `0.460.0` (CDN) | Crisp vector UI icons |
| [`Google Fonts (Inter & JetBrains Mono)`](https://fonts.google.com/) | — | UI & monospace typography |

---

## Customization Guide

### Changing Theme Colors
Edit the CSS custom properties at the top of `assets/css/style.css`:
```css
:root {
  --bg-app: #0B0D12;
  --bg-sidebar: #10131A;
  --bg-card: #151922;
  --border-subtle: #252B36;
  --accent-primary: #8B5CF6;
  --accent-secondary: #22D3EE;
}
```

### Adding New QR Templates
Open `assets/js/templates.js` and append a new object to `QR_TEMPLATES` specifying `id`, `name`, `category`, `description`, `type`, `fields`, and `config`.

### Adjusting Default Studio Values
Open `assets/js/storage.js` to modify `DEFAULT_SETTINGS`, or configure defaults directly in the **Settings** view inside the app.

---

## Deployment

Since QR Code Studio Pro is 100% static HTML/CSS/JS, deployment requires no build step.

### Deploy to Netlify
1. Log in to [Netlify](https://app.netlify.com/) and click **Add new site** → **Deploy manually** (or connect your Git repository).
2. Drag and drop the project folder (containing `index.html` and `assets/`), or set **Build command** to empty and **Publish directory** to `.` when deploying from Git.

### Deploy to Vercel (Recommended — Includes Live Blogger API)
1. Import your repository at [Vercel](https://vercel.com/new) (or run `vercel` from the project root).
2. Leave **Framework Preset: Other** and **Build Command** empty (Output Directory `.`). Vercel automatically deploys `/api/blog.js` as a Serverless Function.
3. In **Vercel Dashboard → Project Settings → Environment Variables**, add:

| Variable | Required | Default / Example | Purpose |
| :--- | :--- | :--- | :--- |
| `BLOGGER_URL` | **Yes** | `https://qr-code-cloudexify.blogspot.com` | Your Blogger site URL (no trailing slash). Any post published here appears automatically on `index.html` and `blog.html`. |
| `BLOGGER_MAX_RESULTS` | Optional | `12` | Number of posts to fetch (`1`–`25`). |
| `BLOGGER_API_KEY` | Optional | — | Only needed if you prefer Google Blogger Data API v3 over the public JSON feed. |
| `BLOGGER_BLOG_ID` | Optional | — | Required only when `BLOGGER_API_KEY` is set. |
| `KV_REST_API_URL` | Optional | — | Vercel KV / Upstash Redis REST URL for persistent real-time article view counts (`/api/views`). |
| `KV_REST_API_TOKEN` | Optional | — | Vercel KV / Upstash Redis REST Token for `/api/views`. |

4. Redeploy once after adding Environment Variables so `/api/blog` picks them up.

### Blogger Live Sync & White-Label Handoff
- **How it works:** On Vercel, `assets/js/blog.js` fetches `/api/blog` (server-side cached for 5 minutes via `s-maxage=300`). When running locally without Vercel (`python -m http.server`), it automatically falls back to Blogger's public JSONP feed.
- **SEO & Keywords:** Labels added to your Blogger posts automatically render as keyword tags, power tag filtering on `blog.html`, and inject `BlogPosting` JSON-LD structured data for search engines and AI crawlers.
- **White-Labeling:** To transfer this project to a client, update `BLOGGER_URL` in Vercel Environment Variables, replace the brand/credit in `index.html`, `pricing.html`, `about.html`, `privacy.html`, and `terms.html`, and update `sitemap.xml` / `llms.txt` with the client's domain.

---

Built & Powered by **Cloudexify** (`https://www.cloudexify.site`).
