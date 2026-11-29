/**
 * Entry point — wires every module together.
 */

import { initTheme } from './theme.js';
import { initI18n, apply, t, getLang } from './i18n.js';
import { renderAll } from './render.js';
import { initShuffle } from './shuffle.js';
import { initFooterAscii } from './footer-ascii.js';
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
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const endpoint = profile?.formspreeEndpoint || '';

    // No Formspree endpoint configured yet → fall back to the mail client
    if (!endpoint || endpoint.includes('YOUR_FORM_ID')) {
      const subject = encodeURIComponent(`Portfolio — ${data.get('name')}`);
      const body = encodeURIComponent(`${data.get('message')}\n\n— ${data.get('name')} (${data.get('email')})`);
      toast(t('contact.form.fallback'));
      await playSendPlane();
      setTimeout(resetSendPlane, 2500);
      location.href = `mailto:${profile?.email}?subject=${subject}&body=${body}`;
      return;
    }

    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    const anim = playSendPlane();
    try {
      const res = await fetch(endpoint, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(res.statusText);
      await anim;
      form.reset();
      toast(t('contact.form.sent'));
      setTimeout(resetSendPlane, 2500);
    } catch {
      resetSendPlane();
      toast(t('contact.form.error'));
    } finally {
      btn.disabled = false;
    }
  });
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
