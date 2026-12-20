<div align="center">

<img src="./src/assets/images/readme_neon_wave_banner_1797781308004.jpg" alt="Nexa Top 3D Neon Wave Portfolio Banner" width="100%" />

# Nexa Top — jp.Dinujaya Portfolio

**Open-Source, Multi-Page, 3D Neon Wave Developer Portfolio & Self-Managed Studio**

[English Setup Guide](#english-guide) · [සිංහල සැකසුම් මාර්ගෝපදේශය](#sinhala-guide)

</div>

---

<a id="english-guide"></a>

## English Guide

A modern, responsive developer portfolio built for desktop and mobile with an interactive **Three.js 3D Neon Wave** background, dedicated pages (`Home`, `Work`, `Skills`, `About`, `Contact`), a hidden password-protected **Customize Studio**, image uploads, optional contact links, and **MongoDB** persistence ready to deploy anywhere.

### Key Highlights

- **3D Neon Wave Experience:** Real-time WebGL shader wave surface, glowing wireframe horizon ridge, drifting photon particles, and smooth camera glides between pages. Includes a graceful fallback for reduced-motion or non-WebGL devices.
- **Separate Pages & Responsive Design:** Dedicated `Home`, `Work`, `Skills`, `About`, and `Contact` pages with desktop top navigation tabs and a compact mobile bottom tab bar.
- **Hidden Customize Studio:** Change brand name, bio, headlines, theme presets, primary & secondary neon colors, font pairings, corner radius, wave speed/height, projects, skills, images, and visibility toggles—without editing code.
- **Privacy-First Contact Links:** Email, phone, WhatsApp, Telegram, GitHub, LinkedIn, and custom links remain hidden until you explicitly enable them in the studio.
- **MongoDB + Local Fallback:** Connects directly to any `MONGODB_URI` (MongoDB Atlas, Railway MongoDB, or self-hosted). Automatically stores data locally in `data/store.json` if `MONGODB_URI` is unset during local development.
- **Persistent Image Uploads:** Images uploaded inside the studio are validated on the server and saved directly inside MongoDB so they survive cloud container restarts.

### Visual Overview

| Workspace Hero | Showcase Card |
| :---: | :---: |
| <img src="./src/assets/images/hero_developer_workspace_1797779568090.jpg" alt="Developer Workspace Hero Visual" width="420" /> | <img src="./src/assets/images/project_commerce_platform_1797779569533.jpg" alt="Project Showcase Visual" width="420" /> |

> **Tip — Adding Your Own Screenshots:** Drop your own `.png` or `.jpg` screenshots into `src/assets/images/` (or a `docs/` folder), then embed them anywhere in this file using:
> ```markdown
> ![My Screenshot](./src/assets/images/your-screenshot.png)
> ```

---

### Step-by-Step Setup

#### Step 1: Prerequisites
Make sure you have the following installed on your computer:
- **Node.js 22+** (check with `node -v`)
- **npm** (included with Node.js)
- **Git**
- A free **MongoDB Atlas** account (optional for local testing, recommended for live hosting)

#### Step 2: Clone & Install Dependencies
```bash
git clone <your-repository-url>
cd <your-project-folder>
npm install
```

#### Step 3: Create Your MongoDB Database (Atlas)
1. Sign up or log in to [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a free shared cluster (`M0 Free`).
3. Under **Database Access**, create a database user with a strong password.
4. Under **Network Access**, add `0.0.0.0/0` so cloud hosting platforms can connect (or restrict to your host's IP range).
5. Click **Connect -> Drivers**, copy your connection string, and replace `<password>` with your database user password:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/nexatop_portfolio?retryWrites=true&w=majority
   ```

#### Step 4: Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Edit `.env` with your values:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `MONGODB_URI` | Recommended | MongoDB connection string for persistent storage across restarts. |
| `MONGODB_DB_NAME` | No | Database name (default: `nexatop_portfolio`). |
| `ADMIN_PASSCODE` | Recommended | Server-side password for the secret Customize Studio. Overrides any password created in the UI. |
| `STUDIO_PATH` | No | Custom secret URL path for the studio (default: `studio-ntx`). |
| `SESSION_SECRET` | Recommended | Random secret string (16+ chars) used to sign studio session tokens. |
| `PORT` | No | HTTP server port (default: `3000`; automatically set by most hosts). |

#### Step 5: Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

To run a production build locally:
```bash
npm run build
npm run start
```

---

### Accessing & Using the Secret Customize Studio

<img src="./src/assets/images/readme_customize_studio_1797781308257.jpg" alt="Customize Studio Controls Overview" width="100%" />

The Customize Studio is intentionally hidden from visitors. Open it using any of these **3 methods**:

1. **Direct Secret URL:** Visit `https://your-site.com/studio-ntx` (or your custom `STUDIO_PATH`).
2. **Keyboard Shortcut:** Press `Ctrl + Shift + K` (Windows/Linux) or `Cmd + Shift + K` (macOS).
3. **Hidden Footer Trigger:** Triple-click the copyright line (`© 2026 Nexa Top · jp.Dinujaya`) in the footer.

> If `ADMIN_PASSCODE` is **not** set in your environment variables, the first visit prompts you to create a password (minimum 6 characters). Once you deploy publicly, setting `ADMIN_PASSCODE` in your host dashboard is strongly recommended.

Inside the Studio you can manage:
- **Identity:** Brand name (`Nexa Top`), full name (`jp.Dinujaya`), headline, hero intro, hero image, CTAs, stats strip, about story, and footer note.
- **Theme:** Switch between built-in neon & light presets (`Neon Cyan Wave`, `Ultraviolet Pulse`, `Emerald Current`, `Crimson Horizon`, `Obsidian Amber`, `Crisp Studio`), edit any hex color including **Wave Secondary**, choose font pairings, corner radius, and background texture.
- **Motion & 3D Wave:** Toggle the 3D Neon Wave, wireframe horizon ridge, floating photon particles, wave speed, wave height, hero image animation, scroll reveals, and marquee text/speed.
- **Sections:** Turn any section on or off (`Stats`, `Marquee`, `Work`, `Skills`, `About`, `Contact Links`, `Contact Form`, `Skill Meters`).
- **Projects:** Add, edit, delete, reorder, mark featured wide cards, upload cover images, add stack labels, and attach live/repository links.
- **Skills:** Add/edit/remove skills, group by category, adjust levels, and hide individual items.
- **Links:** Add email, phone, WhatsApp, Telegram, GitHub, LinkedIn, YouTube, Instagram, X, website, location, or custom links—each with its own **Shown / Hidden** switch.
- **Media & Inbox:** Upload images directly into MongoDB (JPEG/PNG/WebP/GIF up to 4 MB) and read/manage messages sent through the contact form.
- **System & Backup:** Check MongoDB connection status, change password, export/import a full JSON backup, or restore defaults.

---

### Multi-Platform Deployment

<img src="./src/assets/images/readme_deploy_flow_1797781309038.jpg" alt="Cloud Deployment Architecture Diagram" width="100%" />

> **Important Note:** To run the Express backend, contact form inbox, secret studio auth, image uploads, and MongoDB connection together, deploy on a Node.js host such as **Railway**, **Heroku**, **Render**, or **Fly.io**. Config files for static SPA hosting (`Vercel`, `Netlify`, `Cloudflare Pages`) are also included for the frontend bundle (`dist/`).

#### Railway (`railway.json` included)
1. Push your repository to GitHub.
2. Create a new project in [Railway](https://railway.app) and select your repository.
3. Open **Variables** and add `MONGODB_URI`, `MONGODB_DB_NAME`, `ADMIN_PASSCODE`, `STUDIO_PATH`, and `SESSION_SECRET`.
4. Deploy — Railway runs `npm install && npm run build` and starts with `npm run start`, checking `/api/health`.

#### Heroku (`Procfile` included)
1. Log in and create an app:
   ```bash
   heroku create nexa-top-portfolio
   ```
2. Add your environment variables:
   ```bash
   heroku config:set MONGODB_URI="mongodb+srv://..." ADMIN_PASSCODE="your-strong-passcode" STUDIO_PATH="studio-ntx" SESSION_SECRET="a-long-random-secret"
   ```
3. Deploy:
   ```bash
   git push heroku main
   ```

#### Vercel / Netlify / Cloudflare Pages
- **`vercel.json`**, **`netlify.toml`**, and **`wrangler.toml`** are pre-configured with build command `npm run build`, output directory `dist`, and SPA fallback routing.
- Pair a static frontend deployment with a Node backend host (like Railway/Heroku) if you want full MongoDB persistence and live studio edits.

---

### Project Structure

```text
├── server.ts                  # Express server, API routes, Vite dev / static prod serving
├── server/
│   ├── auth.ts                # scrypt password hashing, HMAC tokens, rate limiting
│   ├── store.ts               # MongoDB driver persistence + local JSON fallback
│   └── validation.ts          # Zod schemas & safe URL validation
├── src/
│   ├── App.tsx                # Multi-page state & secret studio routing
│   ├── index.css              # Tailwind v4 theme variables & Neon Wave styles
│   ├── data/defaults.ts       # Default Nexa Top config, neon presets & bundled images
│   ├── lib/
│   │   ├── api.ts             # Typed API client (in-memory Bearer auth)
│   │   └── theme.ts           # Live CSS custom property & URL helpers
│   ├── types/portfolio.ts     # Shared TypeScript interfaces
│   ├── assets/images/         # Showcase & README visual assets
│   └── components/
│       ├── NeonWaveCanvas.tsx # Interactive Three.js 3D Neon Wave WebGL scene
│       ├── PortfolioView.tsx  # Multi-page public portfolio (Desktop + Mobile nav)
│       ├── StudioView.tsx     # Password-protected Customize Studio
│       ├── TiltCard.tsx       # GPU-composited 3D perspective card hover effect
│       ├── ImagePickerField.tsx
│       └── ResilientImage.tsx
├── Procfile                   # Heroku config
├── railway.json               # Railway config
├── vercel.json                # Vercel SPA config
├── netlify.toml               # Netlify SPA config
├── wrangler.toml              # Cloudflare Pages config
└── .env.example               # Environment variable template
```

---

<a id="sinhala-guide"></a>

## සිංහල සැකසුම් මාර්ගෝපදේශය (Sinhala Guide)

Desktop සහ Mobile දෙකටම ගැලපෙන, සැබෑ **Three.js 3D Neon Wave** පසුබිමක්, වෙන වෙනම Pages/Tabs (`Home`, `Work`, `Skills`, `About`, `Contact`), රහසිගත **Customize Studio** එකක්, Image Uploads, සහ **MongoDB** support සහිත Open-Source Developer Portfolio වෙබ් අඩවියකි.

### ප්‍රධාන විශේෂාංග

- **3D Neon Wave පෙනුම:** Mouse movement එකට සහ page switch එකට smooth ලෙස ප්‍රතිචාර දක්වන 3D neon wave shader එකක්, glowing wireframe ridge එකක්, සහ floating particles.
- **වෙන වෙනම Pages (Mobile + PC):** Desktop එකේ top navigation tabs සහ Mobile එකේ පහළින් compact fixed tab bar එකක් සමඟ `Home`, `Work`, `Skills`, `About`, සහ `Contact` pages.
- **රහසිගත Customize Studio:** කේත (code) වෙනස් නොකරම පාටවල්, Neon Wave presets, fonts, animations, wave speed/height, images, projects, skills සහ sections on/off වෙනස් කරගත හැක.
- **ඔබට අවශ්‍ය Contact Links පමණක්:** Email, Phone, WhatsApp, Telegram, GitHub වැනි දේවල් ඔබ Studio එකෙන් `Shown` කළොත් පමණක් visitors ලාට පෙනේ.
- **MongoDB සහ Local Backup:** `MONGODB_URI` දැමූ විගස සියලුම දත්ත, contact messages සහ upload කළ images MongoDB එකේ සුරැකේ. `MONGODB_URI` නැතිව local/preview එකේ run කරන විට `data/store.json` එකේ සුරැකේ.

---

### පියවරෙන් පියවර Setup කරගන්නා ආකාරය (Step by Step)

#### පියවර 1: අවශ්‍ය දේවල් සූදානම් කරගන්න
- **Node.js 22+** (`node -v` මගින් පරීක්ෂා කරන්න)
- **npm** සහ **Git**
- **MongoDB Atlas** free account එකක් (Live hosting සඳහා)

#### පියවර 2: Project එක Download / Clone කර Install කරන්න
```bash
git clone <your-repository-url>
cd <your-project-folder>
npm install
```

#### පියවර 3: MongoDB Database එකක් හදාගන්න (Atlas Free Tier)
1. [MongoDB Atlas](https://www.mongodb.com/atlas) වෙත ගොස් free account එකක් හදන්න.
2. **M0 Free** cluster එකක් create කරන්න.
3. **Database Access** යටතේ username සහ ශක්තිමත් password එකක් සමඟ user කෙනෙක් හදන්න.
4. **Network Access** යටතේ `0.0.0.0/0` add කරන්න (ඕනෑම cloud host එකකින් connect වීමට).
5. **Connect → Drivers** click කර connection URL එක copy කර `<password>` වෙනුවට ඔබේ password එක දමන්න:
   ```text
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/nexatop_portfolio?retryWrites=true&w=majority
   ```

#### පියවර 4: `.env` File එක සකසන්න
`.env.example` file එක `.env` ලෙස copy කරන්න:
```bash
cp .env.example .env
```

ඉන්පසු `.env` තුළ මෙම variables සකසන්න:
- `MONGODB_URI` — ඔබේ MongoDB connection URL එක.
- `MONGODB_DB_NAME` — Database නම (default: `nexatop_portfolio`).
- `ADMIN_PASSCODE` — Secret Customize Studio එක unlock කිරීමට password එක.
- `STUDIO_PATH` — Studio එකට යන රහස් URL path එක (default: `studio-ntx`).
- `SESSION_SECRET` — අකුරු 16+ ක අහඹු secret string එකක්.
- `PORT` — Server port එක (default: `3000`).

#### පියවර 5: Local Computer එකේ Run කරන්න
```bash
npm run dev
```
Browser එකෙන් `http://localhost:3000` විවෘත කරන්න.

Production build එකක් test කිරීමට:
```bash
npm run build
npm run start
```

---

### Secret Customize Studio එකට යන්නේ කොහොමද?

<img src="./src/assets/images/readme_customize_studio_1797781308257.jpg" alt="Customize Studio Preview" width="100%" />

Visitors ලාට කිසිම Admin/Customize button එකක් පෙනෙන්නේ නැහැ. ඔබට පහත ක්‍රම **3න් ඕනෑම එකකින්** Studio එක විවෘත කළ හැක:

1. **URL එකෙන්:** `/studio-ntx` වෙත යන්න (හෝ `STUDIO_PATH` එකට දුන් නම).
2. **Keyboard Shortcut:** `Ctrl + Shift + K` (Mac නම් `Cmd + Shift + K`) ඔබන්න.
3. **Footer Click:** පහළම තියෙන `© 2026 Nexa Top · jp.Dinujaya` පේළිය 3 වතාවක් ඉක්මනින් click කරන්න.

> `ADMIN_PASSCODE` env variable එක දාලා නැත්නම් මුල් වරට යන විට අලුත් password එකක් හදාගන්න අහයි. Live host කරන විට hosting dashboard එකේ `ADMIN_PASSCODE` දමා ගැනීම වඩාත් ආරක්ෂිතයි.

**Studio එකෙන් කළ හැකි දේවල්:**
- **Identity:** `Nexa Top`, `jp.Dinujaya`, headline, hero image, bio, highlight stats සහ footer text වෙනස් කරන්න.
- **Theme:** Neon presets (`Neon Cyan Wave`, `Ultraviolet Pulse`, `Emerald Current`, `Crimson Horizon`, `Obsidian Amber`, `Crisp Studio`) තෝරන්න හෝ කැමති hex color (`Accent`, `Wave Secondary`, `Canvas` ආදිය) සහ font pairing දමන්න.
- **Motion & 3D Wave:** 3D Neon Wave on/off, wireframe ridge, floating particles, wave speed, wave height, hero animation, marquee text සහ speed වෙනස් කරන්න.
- **Sections:** ඕනෑම section එකක් show/hide කරන්න.
- **Projects & Media:** අලුත් projects දමන්න, images upload කරන්න (JPEG/PNG/WebP/GIF — 4 MB දක්වා), order එක මාරු කරන්න, featured wide cards තෝරන්න.
- **Skills:** ඕනෑ තරම් skills සහ categories දමන්න, percentages on/off කරන්න.
- **Links:** Email, Phone, WhatsApp, Telegram, GitHub, LinkedIn සහ custom links එකතු කර, ඔබට අවශ්‍ය ඒවා පමණක් **Shown** කරන්න.
- **Inbox & Backup:** Contact form එකෙන් එන messages බලන්න, JSON backup export/import කරන්න, හෝ defaults වලට reset කරන්න.

---

### Hosting Platforms වල Deploy කරන ආකාරය

<img src="./src/assets/images/readme_deploy_flow_1797781309038.jpg" alt="Cloud Deployment Flow" width="100%" />

> **වැදගත්:** MongoDB, image uploads, contact form inbox සහ secret studio auth සියල්ල එකට run වීමට **Railway**, **Heroku**, **Render** හෝ **Fly.io** වැනි Node.js hosting platform එකක deploy කරන්න. `Vercel`, `Netlify`, සහ `Cloudflare Pages` config files ද static frontend (`dist/`) සඳහා ඇතුළත් කර ඇත.

- **Railway (`railway.json`):** GitHub repo එක connect කර **Variables** වලට `MONGODB_URI` සහ `ADMIN_PASSCODE` දමා Deploy කරන්න.
- **Heroku (`Procfile`):** `heroku create` → `heroku config:set MONGODB_URI="..." ADMIN_PASSCODE="..."` → `git push heroku main`.
- **Vercel / Netlify / Cloudflare Pages:** Included `vercel.json`, `netlify.toml`, සහ `wrangler.toml` files මගින් `npm run build` (`dist/`) auto-deploy කළ හැක. Full database features සඳහා Node.js backend එක Railway/Heroku වැනි host එකක run කරන්න.

---

### ඔබේම Screenshots README එකට ඇඩ් කරන විදිය

1. ඔබ ගත් screenshots `src/assets/images/` folder එකට upload/copy කරන්න (උදා: `desktop-preview.png`, `mobile-preview.png`).
2. `README.md` file එකේ ඔබට කැමති තැනක මෙසේ add කරන්න:
   ```markdown
   | Desktop View | Mobile View |
   | :---: | :---: |
   | ![Desktop View](./src/assets/images/desktop-preview.png) | ![Mobile View](./src/assets/images/mobile-preview.png) |
   ```
3. Git commit & push කළ විගස GitHub README එකේ ලස්සනට පෙනේ.

---

## License

MIT License — Open Source by **jp.Dinujaya (Nexa Top)**.
