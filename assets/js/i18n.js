/**
 * i18n — loads translation JSON files and applies them to the DOM.
 *
 * Markup conventions:
 *   data-i18n="a.b.c"                 → textContent
 *   data-i18n-list="a.b.list"         → <li> children from an array
 *   data-i18n-attr="attr:key;attr2:k" → attributes (aria-label, alt, placeholder…)
 */

export const SUPPORTED = ['fr', 'en', 'ar'];
const RTL = ['ar'];
const BASE = new URL('../../i18n/', import.meta.url); // works from any page depth

const cache = new Map();
let dict = {};
let current = 'fr';

/** Resolve a dotted key in the current dictionary. */
export const t = (key) => key.split('.').reduce((obj, k) => (obj == null ? undefined : obj[k]), dict);

export const getLang = () => current;

function detect() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (SUPPORTED.includes(fromUrl)) return fromUrl;
  try {
    const stored = localStorage.getItem('lang');
    if (SUPPORTED.includes(stored)) return stored;
  } catch { /* storage disabled */ }
  const nav = (navigator.language || 'fr').slice(0, 2).toLowerCase();
  return SUPPORTED.includes(nav) ? nav : 'fr';
}

async function load(lang) {
  if (!cache.has(lang)) {
    const res = await fetch(new URL(`${lang}.json`, BASE), { cache: 'no-cache' });
    if (!res.ok) throw new Error(`i18n: cannot load ${lang}.json (${res.status})`);
    cache.set(lang, await res.json());
  }
  return cache.get(lang);
}

/** Apply translations to every annotated element inside `root`. */
export function apply(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const value = t(el.dataset.i18n);
    if (typeof value !== 'string') return;
    if (el.classList.contains('section-title')) {
      // Two-tone title: first half of the words plain, the rest highlighted
      const words = value.trim().split(/\s+/);
      const cut = words.length > 1 ? Math.ceil(words.length / 2) : 0;
      const accent = document.createElement('span');
      accent.className = 'title-accent';
      accent.textContent = words.slice(cut).join(' ');
      el.textContent = cut ? words.slice(0, cut).join(' ') + ' ' : '';
      el.append(accent);
    } else {
      el.textContent = value;
    }
  });

  root.querySelectorAll('[data-i18n-list]').forEach((el) => {
    const value = t(el.dataset.i18nList);
    if (!Array.isArray(value)) return;
    el.replaceChildren(...value.map((text) => {
      const li = document.createElement('li');
      // data-labels: "Label: text" → <strong>Label:</strong> text
      const idx = el.hasAttribute('data-labels') ? text.indexOf(':') : -1;
      if (idx > 0 && idx < 50) {
        const strong = document.createElement('strong');
        strong.textContent = text.slice(0, idx + 1);
        li.append(strong, text.slice(idx + 1));
      } else {
        li.textContent = text;
      }
      return li;
    }));
  });

  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':').map((s) => s.trim());
      const value = t(key);
      if (attr && typeof value === 'string') el.setAttribute(attr, value);
    });
  });
}

function updateDocument(lang) {
  const html = document.documentElement;
  html.lang = lang;
  html.dir = RTL.includes(lang) ? 'rtl' : 'ltr';

  const title = t('meta.title');
  const desc = t('meta.description');
  if (title) document.title = title;
  if (desc) document.querySelector('meta[name="description"]')?.setAttribute('content', desc);

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.lang === lang));
  });

  // Keep ?lang= in the URL in sync only if it was used (shareable links)
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Switch language, with an optional fade transition. */
export async function setLang(lang, { animate = true } = {}) {
  if (!SUPPORTED.includes(lang)) lang = 'fr';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const html = document.documentElement;

  const data = await load(lang);
  if (animate && !reduce) {
    html.classList.add('lang-switching');
    await wait(220);
  }

  dict = data;
  current = lang;
  try { localStorage.setItem('lang', lang); } catch { /* ignore */ }

  updateDocument(lang);
  apply();
  html.classList.remove('i18n-loading', 'lang-switching');
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

/** Detect the language and wire up the switcher buttons. */
export async function initI18n() {
  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.lang !== current) setLang(btn.dataset.lang);
    });
  });
  try {
    await setLang(detect(), { animate: false });
  } catch (err) {
    console.error(err);
    document.documentElement.classList.remove('i18n-loading');
  }
}
