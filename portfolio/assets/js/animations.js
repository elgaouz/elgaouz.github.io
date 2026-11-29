/**
 * Animations — scroll reveal, typing effect, counters, header state,
 * reading progress, timeline drawing, card tilt and the hero halftone canvas.
 * Everything degrades gracefully with prefers-reduced-motion.
 */

import { t } from './i18n.js';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Scroll reveal + counters ---------- */
function animateCount(el) {
  const target = Number(el.dataset.count);
  if (reduceMotion()) { el.textContent = target; return; }
  const start = performance.now();
  const dur = 1400;
  const step = (now) => {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function initReveal() {
  const els = document.querySelectorAll('.reveal:not(.is-visible)');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      entry.target.querySelectorAll('[data-count]').forEach(animateCount);
      io.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  // Auto-stagger siblings that have no explicit delay
  els.forEach((el) => {
    if (el.style.getPropertyValue('--delay')) return;
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
    const i = sibs.indexOf(el);
    if (i > 0) el.style.setProperty('--delay', `${(i % 6) * 0.08}s`);
  });
  els.forEach((el) => io.observe(el));
}

/* ---------- Typing effect ---------- */
let typingRun = 0;
export function initTyping() {
  const el = document.getElementById('typed');
  if (!el) return;
  const run = ++typingRun; // cancels any previous loop (e.g. after language change)
  const roles = t('hero.roles') || [];
  if (!roles.length) return;
  if (reduceMotion()) { el.textContent = roles[0]; return; }

  let i = 0;
  let len = 0;
  let deleting = false;
  const tick = () => {
    if (run !== typingRun) return;
    const word = roles[i % roles.length];
    len += deleting ? -1 : 1;
    el.textContent = word.slice(0, len);
    let wait = deleting ? 45 : 90;
    if (!deleting && len === word.length) { deleting = true; wait = 1800; }
    else if (deleting && len === 0) { deleting = false; i += 1; wait = 350; }
    setTimeout(tick, wait);
  };
  el.textContent = '';
  tick();
}

/* ---------- Header, progress bar, back-to-top, timelines ---------- */
export function initScrollEffects() {
  const header = document.getElementById('header');
  const progress = document.getElementById('progress');
  const toTop = document.getElementById('to-top');
  const timelines = document.querySelectorAll('.timeline');
  let ticking = false;

  const update = () => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - innerHeight;
    header?.classList.toggle('is-scrolled', y > 20);
    progress?.style.setProperty('--progress', max > 0 ? (y / max).toFixed(4) : 0);
    toTop?.classList.toggle('is-visible', y > innerHeight * 0.8);

    timelines.forEach((tl) => {
      const r = tl.getBoundingClientRect();
      const ratio = (innerHeight * 0.7 - r.top) / r.height;
      tl.style.setProperty('--line', Math.max(0, Math.min(1, ratio)).toFixed(3));
    });
    ticking = false;
  };

  addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(update); ticking = true; }
  }, { passive: true });
  addEventListener('resize', update, { passive: true });
  update();
}

/* ---------- Active section in the nav ---------- */
export function initScrollSpy() {
  const links = [...document.querySelectorAll('.nav-list a[href^="#"]')];
  const map = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.removeAttribute('aria-current'));
      map.get(entry.target.id)?.setAttribute('aria-current', 'true');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  map.forEach((_, id) => {
    const section = document.getElementById(id);
    if (section) io.observe(section);
  });
}

/* ---------- Card tilt + glow ---------- */
export function initTilt() {
  if (reduceMotion() || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.tilt');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    card.style.setProperty('--mx', `${x * 100}%`);
    card.style.setProperty('--my', `${y * 100}%`);
    card.style.setProperty('--rx', `${(0.5 - y) * 4}deg`);
    card.style.setProperty('--ry', `${(x - 0.5) * 4}deg`);
  });
  document.addEventListener('pointerout', (e) => {
    const card = e.target.closest?.('.tilt');
    if (card && !card.contains(e.relatedTarget)) {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    }
  });
}

/* ---------- Hero halftone canvas ----------
 * A grid of dots whose size follows a set of moving interference waves,
 * like a printed halftone. `AMPLITUDE` controls the wave contrast.
 */
export function initHeroCanvas() {
  const canvas = document.getElementById('hero-canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  const AMPLITUDE = 1.8;   // wave strength (1 = soft, 2+ = punchy)
  const SPACING = 16;      // grid step in px
  const MAX_R = SPACING * 0.46;
  const SPEED = 0.00045;

  let w = 0; let h = 0; let cols = 0; let rows = 0;
  let c1 = '#1D4ED8'; let c2 = '#06B6D4'; let fill = c1; let glow = '';
  let running = false; let visible = true; let raf = 0; let t = 0; let last = 0;
  const pointer = { x: -9999, y: -9999, k: 0 };

  const readColor = () => {
    const cs = getComputedStyle(document.documentElement);
    c1 = (cs.getPropertyValue('--hero-c1').trim() || cs.getPropertyValue('--color-primary').trim()) || c1;
    c2 = (cs.getPropertyValue('--hero-c2').trim() || cs.getPropertyValue('--color-accent').trim()) || c2;
    glow = cs.getPropertyValue('--hero-glow').trim();
    makeFill();
  };
  const makeFill = () => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    fill = g;
  };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / SPACING) + 1;
    rows = Math.ceil(h / SPACING) + 1;
    makeFill();
  };

  const smooth = (e0, e1, x) => { const k = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return k * k * (3 - 2 * k); };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = fill;
    ctx.globalAlpha = document.documentElement.dataset.theme === 'dark' ? 0.32 : (glow ? 0.38 : 0.2);
    // shine: soft coloured halo around the dots (light theme)
    ctx.shadowColor = glow || 'transparent';
    ctx.shadowBlur = glow ? 10 : 0;
    ctx.beginPath();
    const cx = w * 0.5; const cy = h * 0.5; // centered behind the hero text
    const reach = Math.max(w, h) * 0.75;
    for (let j = 0; j < rows; j++) {
      const y = j * SPACING;
      const off = (j & 1) * SPACING * 0.5; // staggered rows read as a print screen
      for (let i = 0; i < cols; i++) {
        const x = i * SPACING + off;
        // interference of travelling waves, -1..1
        const v = (
          Math.sin(x * 0.0075 + t * 1.1) +
          Math.sin(y * 0.0105 - t * 0.9) +
          Math.sin((x + y) * 0.0055 + t * 0.7) +
          Math.sin(Math.hypot(x - cx, y - cy) * 0.018 - t * 1.6)
        ) / 4;
        let k = 0.5 + 0.5 * Math.tanh(v * AMPLITUDE * 1.6);
        // fade: strongest around the portrait side, soft toward edges & text
        const d = Math.hypot(x - cx, (y - cy) * 1.2) / reach;
        k *= 1 - smooth(0.15, 1, d);
        k *= smooth(0, h * 0.18, y) * smooth(h, h * 0.7, y);
        // pointer lens
        if (pointer.k > 0) {
          const pd = Math.hypot(x - pointer.x, y - pointer.y);
          if (pd < 170) k = Math.min(1, k + pointer.k * 0.6 * (1 - pd / 170) ** 2);
        }
        const r = MAX_R * k;
        if (r < 0.35) continue;
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  };

  const step = (now) => {
    t += (last ? Math.min(now - last, 50) : 16) * SPEED * 2;
    last = now;
    pointer.k += ((pointer.x > -999 ? 1 : 0) - pointer.k) * 0.08;
    draw();
    raf = requestAnimationFrame(step);
  };

  const sync = () => {
    const should = visible && !document.hidden && !reduceMotion();
    if (should && !running) { running = true; last = 0; raf = requestAnimationFrame(step); }
    if (!should && running) { running = false; cancelAnimationFrame(raf); }
  };

  const hero = canvas.parentElement;
  hero.addEventListener('pointermove', (e) => {
    const b = canvas.getBoundingClientRect();
    pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { pointer.x = pointer.y = -9999; });

  resize(); readColor(); draw();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  document.addEventListener('themechange', () => { readColor(); draw(); });
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); draw(); }, 150); });
  sync();
}
