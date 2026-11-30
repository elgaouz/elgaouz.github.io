# Imane El Gaouz — Portfolio

Personal portfolio of **Imane El Gaouz**, Data Scientist, Data Engineer and AI Engineer.

A fast, static, single-page site built with plain HTML, CSS and JavaScript. It has no framework, no build step and no dependencies to install. It is available in three languages (**English, French and Arabic with right-to-left layout**), supports light and dark themes, and is designed to be hosted for free on **GitHub Pages**.

**Live site:** https://elgaouz.github.io

---

## Features

- **Trilingual content.** English, French and Arabic (RTL). All visible text lives in JSON translation files, and the language can be switched at runtime or forced with `?lang=en|fr|ar`.
- **Light and dark themes** built on design tokens. The dark theme uses the Slate palette with a shared set of cool accent colours.
- **Data-driven sections.** Experience, projects and skills are generated from JSON files in `data/`.
- **Interactive sections:**
  - **Hero:** the name, greeting and tagline shuffle through symbols when hovered.
  - **About:** animated aurora background, a cursor-following light and spotlight stat cards.
  - **Experience:** a "railway" timeline, with each role branching off a central track.
  - **Projects:** a unique animated SVG cover for each project.
  - **Skills:** a top-down tree graph.
  - **Education:** a scroll-driven timeline built with CSS `animation-timeline`.
  - **Certifications:** expanding panels showing the real certificate images, each linking to its Coursera verification page.
  - **Interests:** cards with a mirror reflection.
  - **Contact:** a form with an animated paper-plane send button.
  - **Footer:** the full name drawn as an interactive ASCII grid.
- **Accessibility.** Semantic HTML, keyboard support, visible focus states, ARIA labels, and support for `prefers-reduced-motion` across all animations.
- **SEO.** Meta tags, Open Graph, JSON-LD structured data, `sitemap.xml` and `robots.txt`.

## Tech stack

| Area | Technology |
|---|---|
| Markup and styles | HTML5, modern CSS (custom properties, `color-mix()`, `:has()`, scroll-driven animations) |
| Scripting | Vanilla JavaScript (ES modules) |
| Icons | Inline SVG sprite and [Font Awesome 6](https://fontawesome.com/) |
| Animation | CSS and the [GSAP](https://gsap.com/) plugins MorphSVG, DrawSVG and MotionPath (contact button only) |
| Fonts | Inter, Space Grotesk, IBM Plex Sans Arabic and Carter One (Google Fonts) |
| Hosting | GitHub Pages |

## Project structure

```
.
├── index.html            Single page (markup + SVG icon sprite)
├── 404.html              Error page
├── i18n/                 Translations: en.json, fr.json, ar.json (identical keys)
├── data/                 Structured content
│   ├── profile.json      Contact details, CV paths, form endpoint
│   ├── experiences.json  Roles (logo, tags)
│   ├── projects.json     Projects (category, stack, links)
│   └── skills.json       Skill categories
├── assets/
│   ├── css/              tokens · base · layout · components · animations
│   ├── js/               main · i18n · theme · render · animations
│   │                     shuffle · footer-ascii · send-plane
│   ├── img/              certs/ · logos/ · projects/
│   └── cv/               Résumé PDFs (EN / FR)
├── sitemap.xml
└── robots.txt
```

## Getting started

The JSON content is loaded with `fetch()`, so the site has to be served over HTTP. Opening `index.html` directly from the file system will not work.

```bash
git clone https://github.com/elgaouz/elgaouz.github.io.git
cd elgaouz.github.io
python3 -m http.server 8000
```

Then open http://localhost:8000. To preview a specific language, go to http://localhost:8000/?lang=ar.

## Customisation

### Text and translations

All visible text is stored in `i18n/*.json`. The HTML only references keys:

```html
<h2 data-i18n="about.title"></h2>
<button data-i18n-attr="aria-label:a11y.menu"></button>
<ul data-i18n-list="experience.items.adii.bullets"></ul>
```

> The three translation files must always contain **exactly the same keys**.

### Adding a project

1. Add an entry to `data/projects.json`:

   ```json
   {
     "id": "myproject",
     "category": "ai",
     "icon": "brain",
     "image": "",
     "stack": ["Python", "PyTorch"],
     "github": "https://github.com/elgaouz/myproject",
     "demo": ""
   }
   ```

   - `category` is one of `ai`, `de` or `bi`.
   - `icon` must exist in the SVG sprite in `index.html` (`code`, `brain`, `chart`, `trend`, `database`, …).
   - If `image` is set, that image replaces the animated cover.

2. Add `projects.items.myproject.title` and `projects.items.myproject.desc` to **all three** translation files.

The same pattern applies to `experiences.json` (keys under `experience.items.<id>.*`) and `skills.json`. In `skills.json`, an item that starts with `@` is translated through `skills.t.<name>`.

### Company logos

In `data/experiences.json`, the `logo` field can hold either short initials (for example `"MC"`) or the path to an image (`.svg`, `.png`, `.jpg`, `.webp`). Images are shown inside the round timeline node. Use `logoAlt` for the alternative text.

### Colours

All design tokens live in `assets/css/tokens.css`:

- `:root` holds the light theme and the shared accent palette `--cat-1` to `--cat-5`.
- `[data-theme="dark"]` holds the dark theme, which is based on the Slate scale `--color-slate-50` to `--color-slate-950`.

### Contact form

By default, the form falls back to the visitor's email client through `mailto:`. To receive messages directly by email:

1. Create a free form on [Formspree](https://formspree.io) with the address that should receive the messages.
2. Replace `YOUR_FORM_ID` in `data/profile.json` with your form ID. Only an `https://formspree.io/f/<id>` URL is accepted; anything else falls back to `mailto:`.
3. In the Formspree dashboard (**Settings**):
   - **Restrict to domain:** `elgaouz.github.io`, so the form ID cannot be reused from another site.
   - Keep **spam filtering** on (and enable reCAPTCHA or Turnstile if spam still gets through).
   - Leave the **`_gotcha` honeypot** handling on (it is on by default).

Your email address is never sent to the browser in the request; Formspree forwards the message to you. The form's protections:

| Layer | What it does |
|---|---|
| Honeypot (`_gotcha`) | A hidden field that only bots fill in. The submission is silently dropped. |
| Time trap | Submissions made less than 3 seconds after the page loads are treated as bots. |
| Validation | Trimmed fields, control characters removed, line breaks removed from name and email, length limits (name 2–80, email ≤ 254, message 10–4000), email format check. |
| Cooldown | One message per minute per browser. |
| Safe request | JSON over HTTPS, no cookies (`credentials: 'omit'`), 15 s timeout, double-submit blocked. |
| Content-Security-Policy | Set in `index.html`. Data may only be sent to `formspree.io`; scripts only from the site and jsDelivr. |
| Subresource Integrity | GSAP and Font Awesome are pinned by hash, so a tampered CDN file is refused. |

The client-side checks stop casual bots and mistakes; Formspree's domain restriction and spam filtering are what protect the inbox on the server side.

> If you edit the small inline `<script>` in the `<head>` of `index.html`, its two `sha256` hashes in the Content-Security-Policy (one for LF, one for CRLF line endings) must be updated, otherwise the browser will block it.

## Deployment (GitHub Pages)

1. Create a public repository named **exactly** `<username>.github.io`.
2. Push the project:

   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<username>/<username>.github.io.git
   git push -u origin main
   ```

3. On GitHub, go to **Settings → Pages → Build and deployment → Deploy from a branch** and select `main` / `(root)`.
4. The site goes live at `https://<username>.github.io` within a minute or two.

The `.nojekyll` file makes GitHub Pages serve every file as-is.

## Browser support

The site targets current versions of Chrome, Edge, Safari and Firefox. Some effects are progressive enhancements: the content stays fully readable without them.

- **Scroll-driven education timeline.** Needs CSS `animation-timeline` (Chrome/Edge 115+, Safari 26+, Firefox 159+). Older browsers show a static timeline.
- **Mirror reflection on the interest cards.** Uses `-webkit-box-reflect`, which Firefox does not support. Firefox shows the cards without the reflection.

## Credits

- Animation: [GSAP](https://gsap.com/) by GreenSock
- Icons: [Font Awesome](https://fontawesome.com/)
- Certificate images: [Coursera](https://www.coursera.org/)
- Several effects are adapted from open CodePen demos and rebuilt to match the site's design system.

## Contact

- **Email:** [elgaouzimane@gmail.com](mailto:elgaouzimane@gmail.com)
- **LinkedIn:** [linkedin.com/in/imane-elgaouz](https://www.linkedin.com/in/imane-elgaouz)
- **GitHub:** [github.com/elgaouz](https://github.com/elgaouz)

---

© 2026 Imane El Gaouz. All rights reserved.
