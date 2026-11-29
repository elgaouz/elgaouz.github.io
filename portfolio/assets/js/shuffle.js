/**
 * Shuffle — hover a word: its letters spin through symbols and lock one by one
 * (left to right), each in its own colour, then fade back to the text colour.
 * Words are re-split automatically when i18n replaces the text.
 */

const SYMBOLS = 'λΨΣ≠∂→◆Δ√↑∞⌐Ω≈←▲∑○↓¥πε∀⊗δκσ⊆ψ⊕⇄∈∩∪⊂≤≥±×÷∫∇∃∅≡★◇□■●◐↗↘↖↙μθφη⊥';
const rand = (n) => Math.floor(Math.random() * n);

function wrap(el) {
  const text = el.textContent;
  el.dataset.shText = text;
  el.textContent = '';
  text.split(/(\s+)/).forEach((part) => {
    if (!part) return;
    if (/^\s+$/.test(part)) { el.append(part); return; }
    const word = document.createElement('span');
    word.className = 'sh-word';
    for (const c of part) {
      const ch = document.createElement('span');
      ch.className = 'sh-ch';
      ch.dataset.c = c;
      ch.textContent = c;
      word.append(ch);
    }
    el.append(word);
  });
}

function spin(word) {
  if (word.dataset.busy) return;
  word.dataset.busy = '1';
  const letters = [...word.querySelectorAll('.sh-ch')];
  const hue0 = rand(360);
  let left = letters.length;

  letters.forEach((ch, i) => {
    const color = `oklch(78% 0.16 ${(hue0 + i * 16) % 360})`;
    ch.style.setProperty('--sh-c', color);
    ch.classList.add('is-spinning');
    let steps = 6 + i * 3 + rand(4);
    const timer = setInterval(() => {
      if (--steps <= 0) {
        clearInterval(timer);
        ch.textContent = ch.dataset.c;
        ch.classList.remove('is-spinning');
        ch.classList.add('is-landing');
        setTimeout(() => {
          ch.classList.remove('is-landing');
          if (--left === 0) delete word.dataset.busy;
        }, 900);
        return;
      }
      ch.textContent = SYMBOLS[rand(SYMBOLS.length)];
    }, 40);
  });
}

export function initShuffle(selector = '.hero-greeting, .hero-name, .hero-tagline') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll(selector).forEach((el) => {
    el.classList.add('sh-text');
    if (el.textContent.trim()) wrap(el);
    // Re-split when the text is replaced (language switch)
    new MutationObserver(() => {
      if (el.querySelector('.sh-word')) return;
      if (el.textContent.trim()) wrap(el);
    }).observe(el, { childList: true });
    el.addEventListener('pointerover', (e) => {
      const word = e.target.closest('.sh-word');
      if (word && el.contains(word)) spin(word);
    });
  });
}
