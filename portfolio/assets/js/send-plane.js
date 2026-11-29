/**
 * Contact "Send" button: paper plane flies a loop, the button morphs into
 * a circle, then reveals "Sent!" with a tick. Requires GSAP + MorphSVG,
 * DrawSVG and MotionPath plugins (loaded from the CDN in index.html).
 */
let tl = null;

export function initSendPlane() {
  const g = window.gsap;
  const btn = document.querySelector('.send-plane');
  if (!btn || !g || !window.MorphSVGPlugin || !window.DrawSVGPlugin || !window.MotionPathPlugin) return;
  g.registerPlugin(window.MotionPathPlugin, window.MorphSVGPlugin, window.DrawSVGPlugin);
  window.MorphSVGPlugin.convertToPath('#sb-btnBase, #sb-cBottom, #sb-cTop, #sb-cCenter, #sb-cEnd');

  g.set('#sb-route', { drawSVG: '0% 0%' });
  g.set('#sb-sentItems', { x: -240 });

  tl = g.timeline({ paused: true });
  tl.to('#sb-base', { duration: 0.2, scale: 1, transformOrigin: '50% 50%' })
    .addLabel('start')
    .to('#sb-btnBase', { duration: 0.77, morphSVG: '#sb-cBottom', ease: 'power1.inOut' }, 'start')
    .to('#sb-btnBase', { duration: 0.23, morphSVG: '#sb-cTop', ease: 'power1.inOut' })
    .to('#sb-btnBase', { duration: 0.2, morphSVG: '#sb-cCenter', ease: 'power1.inOut' })
    .addLabel('reveal')
    .to('#sb-btnBase', { duration: 0.5, morphSVG: '#sb-cEnd', ease: 'power1.inOut' }, 'reveal')
    .to('#sb-sentItems', { x: 0, duration: 0.5 }, 'reveal')
    .to('#sb-mask', { x: -260, duration: 0.5, ease: 'power1.inOut' }, 'reveal')
    .to('#sb-plane', { x: '-=205', duration: 0.5, ease: 'power1.inOut' }, 'reveal')
    .to('#sb-planePath', { duration: 0.43, morphSVG: '#sb-tick' }, 'start+=0.77')
    .to('#sb-txtSend', { duration: 0.6, scale: 0, transformOrigin: '50% 50%' }, 'start')
    .to('#sb-route', { drawSVG: '80% 100%', duration: 0.7, ease: 'power1.inOut' }, 'start+=0.3')
    .to('#sb-route', { drawSVG: '100% 100%', duration: 0.2, ease: 'power1.inOut' }, 'start+=1')
    .to('#sb-plane', {
      duration: 1,
      ease: 'power1.inOut',
      immediateRender: false,
      motionPath: { path: '#sb-route', align: '#sb-route', alignOrigin: [0.5, 0.5], autoRotate: 90 },
    }, 'start')
    .to('#sb-planePath', { duration: 0.15, attr: { class: 'sb-plane-path is-flying' } }, 'start')
    .to('#sb-planePath', { duration: 0.15, attr: { class: 'sb-plane-path is-tick' } }, 'start+=0.77');

  const press = () => g.to('#sb-base', { duration: 0.1, scale: 0.92, transformOrigin: '50% 50%' });
  const release = () => g.to('#sb-base', { duration: 0.15, scale: 1, transformOrigin: '50% 50%' });
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointerleave', release);
}

/** Plays the animation; resolves when it has finished. */
export function playSendPlane() {
  if (!tl || matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  return new Promise((resolve) => { tl.eventCallback('onComplete', resolve); tl.restart(); });
}

/** Back to the initial "Send" state. */
export function resetSendPlane() { tl?.pause(0); }
