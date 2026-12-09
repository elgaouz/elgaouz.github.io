/**
 * Entry point — wires every module together.
 */

import { initTheme } from './theme.js';
import { initI18n, apply, t, getLang } from './i18n.js';
import { renderAll } from './render.js';
import { initShuffle } from './shuffle.js';
import { initFooterAscii } from './footer-ascii.js';
import { initTrain } from './train.js';
import { initSendPlane, playSendPlane, resetSendPlane } from './send-plane.js';
import {
  initReveal, initTyping, initScrollEffects, initScrollSpy, initTilt, initHeroCanvas,
} from './animations.js';

let profile = null;

/* ---------- Toast ---------- */
let toastTimer;
function toast(message) {
  const el = document.getElementById('toast');
  if (!el || !message) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
}

/* ---------- Galaxy button: random star parameters ---------- */
function initGalaxyButton() {
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1) + min);
  document.querySelectorAll('.galaxy-btn .star').forEach((star) => {
    star.style.setProperty('--angle', rand(0, 360));
    star.style.setProperty('--duration', rand(6, 20));
    star.style.setProperty('--delay', rand(1, 10));
    star.style.setProperty('--alpha', rand(40, 90) / 100);
    star.style.setProperty('--size', rand(2, 6));
    star.style.setProperty('--distance', rand(40, 200));
  });
}

/* ---------- Mobile menu ---------- */
function initMenu() {
  const header = document.getElementById('header');
  const burger = document.getElementById('burger');
  const setOpen = (open) => {
    header.classList.toggle('nav-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger?.addEventListener('click', () => setOpen(!header.classList.contains('nav-open')));
  document.querySelectorAll('.nav-list a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('nav-open')) { setOpen(false); burger.focus(); }
  });
}

/* ---------- Avatar fallback (initials if the photo is missing) ---------- */
function initAvatar() {
  const img = document.getElementById('avatar-img');
  if (!img) return;
  const hide = () => img.remove();
  if (img.complete && img.naturalWidth === 0) hide();
  else img.addEventListener('error', hide, { once: true });
}

/* ---------- CV link follows the language ---------- */
function updateCvLink() {
  const link = document.getElementById('cv-link');
  if (link && profile?.cv) link.href = profile.cv[getLang()] || profile.cv.fr;
}

/* ---------- Contact: copy email + form ---------- */
function initContact() {
  document.getElementById('copy-email')?.addEventListener('click', async () => {
    const email = profile?.email || document.getElementById('email-link')?.textContent.trim();
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const tmp = Object.assign(document.createElement('textarea'), { value: email });
      document.body.append(tmp); tmp.select(); document.execCommand('copy'); tmp.remove();
    }
    toast(t('contact.copied'));
  });

  const form = document.getElementById('contact-form');
  if (!form) return;
  const shownAt = Date.now();
  let sending = false;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (sending) return;
    if (!form.reportValidity()) return;

    const raw = new FormData(form);
    const btn = form.querySelector('[type="submit"]');

    // Bot traps: honeypot filled, or form sent faster than a person can type.
    // Pretend it worked so the bot learns nothing, but send nothing.
    if (raw.get('_gotcha') || Date.now() - shownAt < FORM_MIN_FILL_MS) {
      await playSendPlane();
      form.reset();
      toast(t('contact.form.sent'));
      setTimeout(resetSendPlane, 2500);
      return;
    }

    const msg = cleanMessage(raw);
    if (!msg) { toast(t('contact.form.invalid')); return; }

    const wait = cooldownLeft();
    if (wait > 0) { toast(t('contact.form.wait').replace('{s}', Math.ceil(wait / 1000))); return; }

    const endpoint = safeEndpoint(profile?.formspreeEndpoint);

    // No valid Formspree endpoint yet → fall back to the visitor's mail client
    if (!endpoint) {
      const subject = encodeURIComponent(`Portfolio — ${msg.name}`);
      const body = encodeURIComponent(`${msg.message}\n\n— ${msg.name} (${msg.email})`);
      toast(t('contact.form.fallback'));
      await playSendPlane();
      setTimeout(resetSendPlane, 2500);
      location.href = `mailto:${encodeURIComponent(profile?.email || '')}?subject=${subject}&body=${body}`;
      return;
    }

    sending = true;
    btn.disabled = true;
    const anim = playSendPlane();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FORM_TIMEOUT_MS);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: msg.name,
          email: msg.email,
          message: msg.message,
          _replyto: msg.email,
          _subject: `Portfolio — ${msg.name}`,
        }),
        credentials: 'omit',
        referrerPolicy: 'strict-origin',
        signal: ctrl.signal,
      });
      if (!res.ok) throw new Error(String(res.status));
      await anim;
      startCooldown();
      form.reset();
      toast(t('contact.form.sent'));
      setTimeout(resetSendPlane, 2500);
    } catch {
      resetSendPlane();
      toast(t('contact.form.error'));
    } finally {
      clearTimeout(timer);
      sending = false;
      btn.disabled = false;
    }
  });
}

/* ---------- Contact form safety helpers ---------- */
const FORM_MIN_FILL_MS = 3000;      // faster than this = almost certainly a bot
const FORM_TIMEOUT_MS = 15000;      // abort the request if the service hangs
const FORM_COOLDOWN_MS = 60000;     // one message per minute per browser
const FORM_LIMITS = { name: [2, 80], email: [6, 254], message: [10, 4000] };
const EMAIL_RE = /^[^\s@<>()[\]\,;:"]+@[^\s@<>()[\]\,;:"]+\.[a-z]{2,}$/i;
// eslint-disable-next-line no-control-regex
const CTRL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/** Only accept an HTTPS Formspree form URL; anything else means "not configured". */
function safeEndpoint(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'formspree.io' && /^\/f\/[A-Za-z0-9]{6,}$/.test(u.pathname)
      ? u.href : '';
  } catch { return ''; }
}

/** Trim, strip control characters, check lengths and email format. Returns null if invalid. */
function cleanMessage(data) {
  const oneLine = (v) => String(v || '').replace(CTRL_RE, '').replace(/[\r\n]+/g, ' ').trim();
  const out = {
    name: oneLine(data.get('name')),
    email: oneLine(data.get('email')).toLowerCase(),
    message: String(data.get('message') || '').replace(CTRL_RE, '').replace(/\r\n?/g, '\n').trim(),
  };
  for (const [k, [min, max]] of Object.entries(FORM_LIMITS)) {
    if (out[k].length < min || out[k].length > max) return null;
  }
  return EMAIL_RE.test(out.email) ? out : null;
}

function cooldownLeft() {
  try { return Math.max(0, Number(localStorage.getItem('contactSentAt') || 0) + FORM_COOLDOWN_MS - Date.now()); }
  catch { return 0; }
}
function startCooldown() {
  try { localStorage.setItem('contactSentAt', String(Date.now())); } catch { /* private mode */ }
}

/* ---------- Boot ---------- */
async function boot() {
  initTheme();
  initMenu();
  initGalaxyButton();
  initAvatar();
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Render data-driven sections and load translations in parallel
  const [rendered] = await Promise.allSettled([renderAll(), initI18n()]);
  if (rendered.status === 'fulfilled') profile = rendered.value;
  else console.error(rendered.reason);

  apply();            // translate freshly rendered nodes
  requestAnimationFrame(() => document.documentElement.classList.add('is-ready')); // hero intro
  updateCvLink();
  initContact();
  initSendPlane();
  initReveal();
  initTyping();
  initShuffle();
  initFooterAscii();
  initCertOptions();
  initStatSpotlight();
  initScrollEffects();
  initScrollSpy();
  initTilt();
  initHeroCanvas();
  initTrain();

  document.addEventListener('langchange', () => {
    updateCvLink();
    initTyping();
  });
}

boot();

/* ---------- Certifications: expanding panels ---------- */
function initCertOptions() {
  const options = [...document.querySelectorAll('.cert-option')];
  const activate = (opt) => options.forEach((o) => {
    const on = o === opt;
    o.classList.toggle('is-active', on);
    o.setAttribute('aria-expanded', String(on));
    o.querySelector('.cert-verify')?.setAttribute('tabindex', on ? '0' : '-1');
  });
  options.forEach((o) => {
    o.addEventListener('click', (e) => {
      if (!o.classList.contains('is-active')) { e.preventDefault(); activate(o); }
    });
    o.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === o) { e.preventDefault(); activate(o); }
    });
  });
  const first = options.find((o) => o.classList.contains('is-active'));
  if (first) activate(first);
}

/* ---------- About stats: cursor spotlight ---------- */
function initStatSpotlight() {
  document.querySelectorAll('#about .stat').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${e.clientX - r.left}px`);
      card.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
  });
}
