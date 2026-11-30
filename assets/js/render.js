/**
 * Render — builds the data-driven sections (experience, projects, skills)
 * from /data/*.json. Elements only carry i18n keys; text is injected by i18n.js.
 */

const DATA = new URL('../../data/', import.meta.url);

async function getJSON(name) {
  const res = await fetch(new URL(`${name}.json`, DATA), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`render: cannot load ${name}.json`);
  return res.json();
}

/** Tiny hyperscript helper. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter(Boolean));
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function icon(name, cls = 'icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

const tags = (list) => h('ul', { class: 'tags', role: 'list' }, list.map((x) => h('li', { class: 'tag' }, x)));
const delay = (i) => `--delay:${(i % 4) * 0.08}s`;

function renderExperiences(items) {
  const root = document.getElementById('experience-list');
  if (!root) return;
  root.replaceChildren(...items.map((item, i) => {
    const k = `experience.items.${item.id}`;
    return h('li', { class: 'xp-item reveal', style: delay(i) },
      h('div', { class: 'xp-meta' },
        h('span', { class: 'pill' }, icon('calendar'), h('span', { 'data-i18n': `${k}.period` })),
        h('span', { class: 'tl-place' }, icon('pin'), h('span', { 'data-i18n': `${k}.place` }))),
      h('article', { class: 'card xp-card' },
        h('header', { class: 'xp-head' },
          h('h3', { class: 'tl-role', 'data-i18n': `${k}.role` }),
          h('p', { class: 'tl-org', 'data-i18n': `${k}.org` })),
        h('ul', { class: 'bullets', 'data-i18n-list': `${k}.bullets`, 'data-labels': '' }),
        item.tags.length ? tags(item.tags) : null),
      h('div', { class: 'xp-node', 'aria-hidden': 'true' },
        /\.(svg|png|jpe?g|webp)$/i.test(item.logo || '')
          ? h('span', { class: 'xp-logo xp-logo--img' }, h('img', { src: item.logo, alt: item.logoAlt || '', loading: 'lazy', decoding: 'async' }))
          : h('span', { class: 'xp-logo' }, item.logo || '')));
  }));
  drawXpGraph(root);
}

/** Draws the main rail and the curved branches leading to each station. */
function drawXpGraph(root) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'xp-graph-lines');
  svg.setAttribute('aria-hidden', 'true');
  root.prepend(svg);

  // Position relative to the list, ignoring CSS transforms (reveal animation).
  const pos = (el) => {
    let x = 0, y = 0, n = el;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  const path = (d, cls, stroke) => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', cls);
    if (stroke) p.setAttribute('stroke', stroke);
    return p;
  };

  const draw = () => {
    const items = [...root.querySelectorAll('.xp-item')];
    if (!items.length) return;
    const mobile = matchMedia('(max-width: 899px)').matches;
    const rx = mobile ? 14 : root.clientWidth / 2;        // main rail x
    const top = 0, bottom = root.clientHeight;

    const branches = items.map((item) => {
      const n = pos(item.querySelector('.xp-logo'));
      const ny = n.y + n.h / 2;
      const nx = n.x + n.w / 2 < rx ? n.x + n.w : n.x;     // side of the node facing the rail
      const dir = Math.sign(nx - rx);
      const r = Math.min(32, Math.abs(nx - rx));
      const sy = ny - r - 24;                               // where the branch leaves the rail
      return `M${rx},${sy} V${ny - r} Q${rx},${ny} ${rx + dir * r},${ny} H${nx}`;
    });

    // Every track (main + branches) = sleepers, then a wide steel stroke with a
    // narrower background-coloured stroke on top, which leaves two parallel rails.
    const tracks = [`M${rx},${top} V${bottom}`, ...branches];
    const section = root.closest('section') || document.body;
    const bg = getComputedStyle(section).backgroundColor;
    const gap = bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : getComputedStyle(document.body).backgroundColor;
    svg.replaceChildren(
      ...tracks.map((d) => path(d, 'rail-steel')),
      ...tracks.map((d) => path(d, 'rail-gap', gap)),
      ...tracks.map((d) => path(d, 'rail-ties')),
    );
  };

  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  const ro = new ResizeObserver(schedule);
  ro.observe(root);
  root.querySelectorAll('.xp-item').forEach((el) => ro.observe(el));
  schedule();
}

/** Unique animated cover per project (inline SVG, decorative). */
const COVERS = {
  // BI: bar chart rising + KPI trend line
  maroclear: `<svg viewBox="0 0 320 180" class="cv-svg">
      <g class="cv-gridlines">${[40, 75, 110, 145].map((y) => `<line x1="30" x2="290" y1="${y}" y2="${y}"/>`).join('')}</g>
      <g class="cv-bars">${[60, 95, 75, 120, 100, 140, 125].map((v, i) =>
        `<rect x="${42 + i * 36}" y="${150 - v}" width="20" height="${v}" rx="4" style="--i:${i}"/>`).join('')}</g>
      <polyline class="cv-line" points="52,105 88,80 124,92 160,55 196,68 232,35 268,45"/>
      <g class="cv-dots">${[[52,105],[88,80],[124,92],[160,55],[196,68],[232,35],[268,45]].map(([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="4" style="--i:${i}"/>`).join('')}</g>
    </svg>`,
  // RAG: documents → embeddings network → answer
  rag: `<svg viewBox="0 0 320 180" class="cv-svg">
      <g class="cv-docs">${[0, 1, 2].map((i) => `<rect x="${30 + i * 6}" y="${50 + i * 8}" width="52" height="66" rx="6" style="--i:${i}"/>`).join('')}
        <g class="cv-doc-lines">${[72, 82, 92, 102].map((y) => `<line x1="52" x2="${y === 102 ? 76 : 88}" y1="${y}" y2="${y}"/>`).join('')}</g></g>
      <g class="cv-links">${(() => { const n = [[140,50],[175,90],[140,130],[210,55],[210,125],[245,90]]; const e = [[0,1],[1,2],[0,3],[1,3],[1,4],[2,4],[3,5],[4,5],[1,5]];
        return e.map(([a, b], i) => `<line x1="${n[a][0]}" y1="${n[a][1]}" x2="${n[b][0]}" y2="${n[b][1]}" style="--i:${i}"/>`).join('')
          + n.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 5 ? 9 : 6}" style="--i:${i}"/>`).join(''); })()}</g>
      <path class="cv-flow" d="M95 90 C 115 90, 120 90, 140 90"/>
    </svg>`,
  // ML: scatter + regression line drawing itself
  ml: `<svg viewBox="0 0 320 180" class="cv-svg">
      <line class="cv-axis" x1="40" y1="150" x2="290" y2="150"/><line class="cv-axis" x1="40" y1="25" x2="40" y2="150"/>
      <g class="cv-points">${[[60,130],[78,122],[95,128],[110,108],[128,112],[145,96],[160,100],[178,82],[195,88],[210,70],[228,74],[245,56],[262,60],[275,44]].map(([x, y], i) =>
        `<circle cx="${x}" cy="${y}" r="4.5" style="--i:${i}"/>`).join('')}</g>
      <line class="cv-reg" x1="50" y1="138" x2="285" y2="42"/>
      <path class="cv-band" d="M50 124 L285 28 L285 56 L50 152 Z"/>
    </svg>`,
  // Project Euler: math / code lines typing in, with Σ
  euler: `<svg viewBox="0 0 320 180" class="cv-svg">
      <text class="cv-sigma" x="235" y="120">Σ</text>
      <g class="cv-code">${[[40,50,'def solve(n):'],[56,72,'return sum('],[72,94,'k for k in range(n)'],[72,116,'if k % 3 == 0)'],[40,142,'# → 233168']].map(([x, y, t], i) =>
        `<text x="${x}" y="${y}" style="--i:${i}">${t}</text>`).join('')}</g>
      <rect class="cv-caret" x="40" y="148" width="8" height="3" rx="1"/>
    </svg>`,
};

function projectCover(p) {
  const wrap = h('div', { class: 'cv', 'aria-hidden': 'true' });
  wrap.innerHTML = COVERS[p.id] || '';
  wrap.append(h('span', { class: 'cv-badge' }, icon(p.icon || 'code')));
  return wrap;
}

function renderProjects(items) {
  const root = document.getElementById('projects-grid');
  if (!root) return;
  root.replaceChildren(...items.map((p, i) => {
    const k = `projects.items.${p.id}`;
    const media = p.image
      ? h('img', { src: p.image, alt: '', loading: 'lazy', decoding: 'async', width: 640, height: 360 })
      : projectCover(p);
    const links = [];
    if (p.github) links.push(h('a', { href: p.github, target: '_blank', rel: 'noopener' }, h('i', { class: 'fa-brands fa-github', 'aria-hidden': 'true' }), h('span', { 'data-i18n': 'projects.code' })));
    if (p.demo) links.push(h('a', { href: p.demo, target: '_blank', rel: 'noopener' }, icon('external'), h('span', { 'data-i18n': 'projects.demo' })));

    return h('article', { class: 'card project tilt reveal', style: delay(i), dataset: { category: p.category } },
      h('div', { class: `project-media cover--${p.id}` }, media),
      h('div', { class: 'project-body' },
        h('span', { class: 'project-cat', 'data-i18n': `projects.filters.${p.category}` }),
        h('h3', { 'data-i18n': `${k}.title` }),
        h('p', { 'data-i18n': `${k}.desc` }),
        tags(p.stack),
        links.length ? h('div', { class: 'project-links' }, links) : null));
  }));

  // Category filters
  const buttons = document.querySelectorAll('[data-filter]');
  buttons.forEach((btn) => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    root.querySelectorAll('.project').forEach((card) => {
      card.hidden = f !== 'all' && card.dataset.category !== f;
    });
  }));
}

function renderSkills(groups) {
  const root = document.getElementById('skills-grid');
  if (!root) return;
  const top = h('div', { class: 'sk-root', 'aria-hidden': 'true' });
  const clusters = groups.map((g, i) =>
    h('div', { class: 'sk-cluster reveal', style: delay(i), dataset: { g: g.id } },
      h('div', { class: 'sk-node' },
        h('span', { class: 'sk-node-dot' }),
        h('h3', { class: 'sk-node-label', 'data-i18n': `skills.cats.${g.id}` })),
      h('ul', { class: 'sk-leaves', role: 'list' }, g.items.map((item) =>
        item.startsWith('@')
          ? h('li', { class: 'sk-leaf', 'data-i18n': `skills.t.${item.slice(1)}` })
          : h('li', { class: 'sk-leaf' }, item)))));
  root.replaceChildren(top, h('div', { class: 'sk-row' }, clusters));
  drawSkillGraph(root);
}

/** Top-down tree: title → categories (elbow lines) → skills (vertical trunk + ticks). */
function drawSkillGraph(root) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'sk-edges');
  svg.setAttribute('aria-hidden', 'true');
  root.prepend(svg);

  const pos = (el) => {
    let x = 0, y = 0, n = el;
    while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  const line = (d, cls, g) => {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', cls);
    if (g) p.dataset.g = g;
    return p;
  };

  const draw = () => {
    const r = pos(root.querySelector('.sk-root'));
    const rx = r.x + r.w / 2, ry = r.y + r.h;
    const paths = [];
    const clusters = [...root.querySelectorAll('.sk-cluster')];
    const dots = clusters.map((c) => pos(c.querySelector('.sk-node-dot')));
    const firstRowY = Math.min(...dots.map((d) => d.y));
    const busY = (ry + firstRowY) / 2;
    const R = 14;
    const stacked = matchMedia('(max-width: 899px)').matches;

    clusters.forEach((c, i) => {
      const g = c.dataset.g;
      const d = dots[i];
      const cx = d.x + d.w / 2;
      let path;
      if (stacked) {
        path = i === 0 ? `M${rx},${ry} V${d.y}` : `M${cx},${d.y - 28} V${d.y}`;
      } else if (Math.abs(cx - rx) < 1) {
        path = `M${rx},${ry} V${d.y}`;
      } else {
        // Root → category: down, rounded turn, across the bus, rounded turn, down
        // (second-row categories drop through the gaps between first-row ones)
        const dir = Math.sign(cx - rx);
        const k = Math.min(R, Math.abs(cx - rx) / 2);
        path = `M${rx},${ry} V${busY - k} Q${rx},${busY} ${rx + dir * k},${busY} H${cx - dir * k} Q${cx},${busY} ${cx},${busY + k} V${d.y}`;
      }
      paths.push(line(path, 'sk-edge-main', g));

      // Category → its cluster of skills
      const ul = pos(c.querySelector('.sk-leaves'));
      const lab = pos(c.querySelector('.sk-node-label'));
      paths.push(line(`M${cx},${lab.y + lab.h + 6} V${ul.y - 6}`, 'sk-edge-leaf', g));
    });
    svg.replaceChildren(...paths);
  };

  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  const ro = new ResizeObserver(schedule);
  ro.observe(root);
  root.querySelectorAll('.sk-cluster').forEach((el) => ro.observe(el));
  schedule();
}

function applyProfile(profile) {
  document.querySelectorAll('[data-link="github"]').forEach((a) => { a.href = profile.github; });
  document.querySelectorAll('[data-link="linkedin"]').forEach((a) => { a.href = profile.linkedin; });
  document.querySelectorAll('[data-link="email"]').forEach((a) => { a.href = `mailto:${profile.email}`; });
}

/** Render every data-driven section. Returns the profile for other modules. */
export async function renderAll() {
  const [profile, experiences, projects, skills] = await Promise.all(
    ['profile', 'experiences', 'projects', 'skills'].map(getJSON),
  );
  applyProfile(profile);
  renderExperiences(experiences);
  renderProjects(projects);
  renderSkills(skills);
  return profile;
}
