/**
 * LGV Al Boraq — the train crosses its band as the page scrolls.
 * Scroll progress through the band (0 when it enters the viewport at the bottom,
 * 1 when it leaves at the top) maps to the train going from fully off-screen
 * on one side to fully off-screen on the other. A little easing gives it inertia.
 * With prefers-reduced-motion the train simply stays parked in the middle.
 */

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initTrain() {
  const band = document.getElementById('train-band');
  const train = document.getElementById('train');
  if (!band || !train) return;

  let x = null;        // current position (px)
  let target = 0;      // position the scroll asks for (px)
  let raf = 0;
  let visible = false;

  const compute = () => {
    const bandW = band.clientWidth;
    const trainW = train.getBoundingClientRect().width;
    if (reduceMotion()) return (bandW - trainW) / 2;
    const r = band.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    return -trainW + p * (bandW + trainW);
  };

  const render = (v) => {
    train.style.setProperty('--train-x', `${v.toFixed(1)}px`);
  };

  const step = () => {
    const dx = target - x;
    const settled = Math.abs(dx) < 0.5 || reduceMotion();
    const move = settled ? dx : dx * 0.12;
    x += move;
    render(x);
    // velocity drives the speed streaks
    train.style.setProperty('--train-v', Math.min(1, Math.abs(move) / 25).toFixed(2));
    raf = settled ? 0 : requestAnimationFrame(step);
  };

  const update = () => {
    target = compute();
    if (x === null) { x = target; render(x); train.style.setProperty('--train-v', 0); return; }
    if (!raf) raf = requestAnimationFrame(step);
  };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) update();
  }).observe(band);

  addEventListener('scroll', () => { if (visible) update(); }, { passive: true });
  addEventListener('resize', () => { x = null; update(); }, { passive: true });
  update();
}
