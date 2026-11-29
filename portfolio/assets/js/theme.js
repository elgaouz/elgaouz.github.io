/**
 * Theme — light / dark.
 * The initial theme is set by an inline script in <head> (no flash).
 * Follows the OS preference until the user picks a theme explicitly.
 */

const KEY = 'theme';
const media = matchMedia('(prefers-color-scheme: dark)');

const stored = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = document.querySelectorAll('meta[name="theme-color"]');
  const color = theme === 'dark' ? '#0B1120' : '#F8FAFC';
  meta.forEach((m) => m.setAttribute('content', color));
  document.getElementById('theme-toggle')?.setAttribute('aria-pressed', String(theme === 'dark'));
  document.dispatchEvent(new CustomEvent('themechange', { detail: { theme } }));
}

export function initTheme() {
  const current = document.documentElement.getAttribute('data-theme') || (media.matches ? 'dark' : 'light');
  applyTheme(current);

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
    applyTheme(next);
  });

  media.addEventListener('change', (e) => {
    if (!stored()) applyTheme(e.matches ? 'dark' : 'light');
  });
}
