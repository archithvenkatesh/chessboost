/** A short burst of confetti in the app's colours. Skipped when the system asks for less motion. */
export function confetti(from, { count = 70, ms = 1500 } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.className = 'confetti'; cv.setAttribute('aria-hidden', 'true'); cv.width = W * dpr; cv.height = H * dpr;
  document.body.appendChild(cv);
  const g = cv.getContext('2d'), r = from?.getBoundingClientRect(), css = getComputedStyle(document.documentElement);
  g.scale(dpr, dpr);
  const x0 = r ? r.left + r.width / 2 : W / 2, y0 = r ? r.top + r.height * .3 : H * .35;
  const colors = ['--accent', '--good', '--warn', '--bad', '--arrow-hint'].map(v => css.getPropertyValue(v).trim());
  const bits = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = 260 + Math.random() * 420;
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 5 + Math.random() * 5, h: 8 + Math.random() * 6, spin: (Math.random() - .5) * 14, c: colors[i % colors.length] };
  });
  let t0 = 0;
  const frame = now => {
    t0 ||= now;
    const t = (now - t0) / 1000, left = 1 - (now - t0) / ms;
    if (left <= 0 || !cv.isConnected) return cv.remove();
    g.clearRect(0, 0, W, H); g.globalAlpha = Math.min(1, left * 2.5);
    for (const b of bits) {
      g.save(); g.translate(x0 + b.vx * t * .8, y0 + b.vy * t * .8 + 620 * t * t); g.rotate(b.spin * t);
      g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2 * Math.cos(b.spin * t), b.w, b.h * Math.cos(b.spin * t)); g.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  setTimeout(() => cv.remove(), ms + 500);
}
