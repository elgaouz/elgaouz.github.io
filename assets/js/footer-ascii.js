/**
 * Footer background: the full name drawn as a scrambling ASCII grid
 * that the pointer pushes away (springs back into place).
 */
import { t, getLang } from './i18n.js';

const FALLBACK_NAME = 'EL GAOUZ Imane';
// Arial covers Latin and Arabic on most systems; IBM Plex Sans Arabic is loaded by the page
const FONTS = { ar: '"IBM Plex Sans Arabic", Arial, sans-serif', other: 'Arial, Helvetica, sans-serif' };
const ASCII = '.:+*#%@0369';
const THRESHOLD = 0.5;
const PUSH_RADIUS = 5, PUSH_FORCE = 30, SPRING = 0.025, DAMPING = 0.5;

export function initFooterAscii() {
  const canvas = document.getElementById('footer-ascii');
  if (!canvas) return;
  const host = canvas;
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dpr, W, H, size, step, cols, rows, cells = [], grid = '', ink = '';
  const mouse = { col: -999, row: -999, moving: false };
  let idle, visible = false, raf = 0, scramble = 0;

  const colors = () => {
    const cs = getComputedStyle(document.documentElement);
    grid = cs.getPropertyValue('--color-border').trim() || '#222';
    ink = cs.getPropertyValue('--color-text-muted').trim() || '#aaa';
  };

  function setup() {
    dpr = window.devicePixelRatio || 1;
    W = host.clientWidth; H = host.clientHeight;
    size = W < 768 ? 3 : 6;
    step = size + (W < 768 ? 1 : 2);
    cols = Math.floor(W / step); rows = Math.floor(H / step);
    if (!cols || !rows) return; // not laid out yet
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    colors();

    // Sample the name into a low-res mask (one pixel per cell)
    const s = document.createElement('canvas');
    s.width = cols; s.height = rows;
    const sc = s.getContext('2d');
    sc.fillStyle = '#000'; sc.fillRect(0, 0, cols, rows);
    sc.fillStyle = '#fff';
    sc.textAlign = 'center'; sc.textBaseline = 'middle';
    const ar = getLang() === 'ar';
    const name = t('footer.asciiName') || FALLBACK_NAME;
    const family = ar ? FONTS.ar : FONTS.other;
    const weight = ar ? 700 : 900;
    sc.direction = ar ? 'rtl' : 'ltr';
    let fs = rows;
    sc.font = `${weight} ${fs}px ${family}`;
    const maxW = cols * 0.92;
    fs = Math.min(rows * 0.95, fs * maxW / sc.measureText(name).width);
    sc.font = `${weight} ${fs}px ${family}`;
    sc.fillText(name, cols / 2, rows * (ar ? 0.5 : 0.52));
    if (ar) {
      // Arabic strokes are thinner than Latin capitals: thicken them so they survive the low-res sampling
      sc.strokeStyle = '#fff';
      sc.lineJoin = 'round';
      sc.lineWidth = Math.max(1, fs * 0.07);
      sc.strokeText(name, cols / 2, rows * 0.5);
    }
    const { data } = sc.getImageData(0, 0, cols, rows);

    cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 4;
      const b = data[i] / 255;
      const lit = b > THRESHOLD;
      cells.push({ c, r, lit, ch: lit ? ASCII[Math.min(ASCII.length - 1, Math.floor(b * ASCII.length))] : '', ox: 0, oy: 0, vx: 0, vy: 0 });
    }
    render();
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = ink;
    ctx.font = `${size + 2}px monospace`;
    ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    for (const { c, r, ch, lit, ox, oy } of cells) {
      if (!lit) continue;
      ctx.fillText(ch, (c + Math.round(ox)) * step + size / 2, (r + Math.round(oy)) * step);
    }
  }

  function physics() {
    for (const k of cells) {
      if (!k.lit) continue;
      if (mouse.moving) {
        const dx = k.c + k.ox - mouse.col, dy = k.r + k.oy - mouse.row;
        const d = Math.hypot(dx, dy);
        if (d < PUSH_RADIUS && d > 0) {
          const f = (1 - d / PUSH_RADIUS) ** 2 * PUSH_FORCE;
          k.vx += dx / d * f; k.vy += dy / d * f;
        }
      }
      k.vx = (k.vx - k.ox * SPRING) * DAMPING;
      k.vy = (k.vy - k.oy * SPRING) * DAMPING;
      k.ox += k.vx; k.oy += k.vy;
      if (Math.abs(k.ox) < 0.01 && Math.abs(k.vx) < 0.01) k.ox = k.vx = 0;
      if (Math.abs(k.oy) < 0.01 && Math.abs(k.vy) < 0.01) k.oy = k.vy = 0;
    }
  }

  function loop(t) {
    if (!visible) { raf = 0; return; }
    if (t - scramble > 50) {
      scramble = t;
      for (const k of cells) if (k.lit) k.ch = ASCII[(Math.random() * ASCII.length) | 0];
    }
    physics();
    render();
    raf = requestAnimationFrame(loop);
  }

  host.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.col = (e.clientX - rect.left) / step;
    mouse.row = (e.clientY - rect.top) / step;
    mouse.moving = true;
    clearTimeout(idle);
    idle = setTimeout(() => { mouse.moving = false; }, 50);
  });
  host.addEventListener('pointerleave', () => { mouse.col = mouse.row = -999; mouse.moving = false; });

  if (!reduce) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    }).observe(host);
  }
  new ResizeObserver(setup).observe(host);
  // Redraw the name in the new language (and once the Arabic web font is ready)
  document.addEventListener('langchange', setup);
  document.fonts?.ready.then(setup);
  // Re-read colours when the theme changes
  new MutationObserver(() => { colors(); render(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
}
