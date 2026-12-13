export default function mountPortraitFlow(el, svg, base, trail, cvs) {
  if (!el || !svg || !base || !trail || !cvs) return undefined;
  const ctx = cvs.getContext('2d'),
    still = base.getContext('2d'),
    tail = trail.getContext('2d');
  if (!ctx || !still || !tail) return undefined;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'),
    img = new Image();
  const sample = document.createElement('canvas'),
    sw = 286,
    sh = 386;
  sample.width = sw;
  sample.height = sh;
  let plumeFrame = 0,
    plumeLast = 0,
    inView = false,
    disposed = false,
    resize,
    visibility;
  const ink = [],
    edge = [];
  let w = 0,
    h = 0,
    frame = 0,
    last = 0,
    amount = 0,
    want = 0,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  function setPoint(px, py) {
    tx = px;
    ty = py;
    if (amount < 0.008) {
      x = tx;
      y = ty;
    }
  }
  function seed() {
    const s = sample.getContext('2d', { willReadFrequently: true });
    s.drawImage(img, 0, 0, sw, sh);
    const { data } = s.getImageData(0, 0, sw, sh);
    const lastInk = new Array(sh).fill(-1);
    for (let j = 1; j < sh; j++)
      for (let i = 1; i < sw; i++) {
        const k = (j * sw + i) * 4,
          dark =
            ((1 - (data[k] + data[k + 1] + data[k + 2]) / 765) * data[k + 3]) /
            255;
        if (dark < 0.1) continue;
        lastInk[j] = i;
        const a =
            (((Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1) + 1) % 1,
          b = (((Math.sin(j * 73.9 + i * 27.1) * 32719.1) % 1) + 1) % 1;
        if (a < 0.07) continue;
        ink.push({
          u: (i + 0.25 + 0.5 * a) / sw,
          v: (j + 0.25 + 0.5 * b) / sh,
          a,
          b,
          dark,
        });
      }
    for (let j = Math.round(sh * 0.16); j < sh * 0.82; j += 5) {
      const u = lastInk[j] / sw;
      if (u < 0.6) continue;
      for (let n = 0; n < 3; n++) {
        const a = (((Math.sin(j * 47.13 + n * 83.7) * 43758.5453) % 1) + 1) % 1;
        const b = (((Math.sin(j * 19.4 + n * 15.25) * 31512.7) % 1) + 1) % 1;
        edge.push({
          u,
          v: j / sh,
          a,
          b,
          phase: ((j * 37 + n * 71) % 251) / 251,
        });
      }
    }
  }
  function size() {
    const b = el.getBoundingClientRect();
    w = b.width;
    h = b.height;
    const d = Math.min(devicePixelRatio || 1, 2);
    cvs.width = base.width = trail.width = Math.round(w * d);
    cvs.height = base.height = trail.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    still.setTransform(d, 0, 0, d, 0, 0);
    tail.setTransform(d, 0, 0, d, 0, 0);
    paintStill();
    paintTrail(performance.now());
    if (amount) paint();
  }
  function bounds() {
    const iw = Math.min(w, (h * 400) / 539.6),
      ih = (iw * 539.6) / 400;
    return [iw, ih, (w - iw) / 2, (h - ih) / 2];
  }
  function paintStill() {
    const [iw, ih, l, top] = bounds();
    still.clearRect(0, 0, w, h);
    still.globalAlpha = 0.74;
    still.drawImage(img, l, top, iw, ih);
    still.globalAlpha = 1;
    const dot = Math.max(0.56, Math.min(1.02, w * 0.0022));
    for (let band = 0; band < 3; band++) {
      still.fillStyle = ['#a2a2a2', '#858585', '#707070'][band];
      still.globalAlpha = [0.32, 0.42, 0.45][band];
      still.beginPath();
      for (const p of ink) {
        if ((p.a < 0.42 ? 0 : p.a < 0.79 ? 1 : 2) !== band) continue;
        const sz = dot * (0.7 + p.b * 0.56);
        still.rect(l + p.u * iw, top + p.v * ih, sz, sz * 0.9);
      }
      still.fill();
    }
    still.globalAlpha = 1;
    base.hidden = false;
    el.dataset.grain = 'on';
  }
  function paintTrail(now) {
    const [iw, ih, l, top] = bounds(),
      depth = Math.min(100, w * 0.25);
    tail.clearRect(0, 0, w, h);
    if (reduce.matches || !inView || document.hidden) return;
    tail.fillStyle = '#777';
    for (const p of edge) {
      const t = (now / (3500 + 2200 * p.b) + p.phase) % 1;
      const px = l + p.u * iw + t * depth * (0.53 + 0.47 * p.a);
      const py =
        top +
        p.v * ih +
        t * ((p.b - 0.5) * 25 - 4) +
        Math.sin(t * 8 + p.a * 6.28) * t * 2;
      if (px > w - 4) continue;
      const fadeIn = Math.min(1, t / 0.085),
        fadeOut = Math.pow(1 - t, 1.55);
      tail.globalAlpha = (0.32 + 0.38 * p.b) * fadeIn * fadeOut;
      const dot = 0.6 + 0.86 * p.a;
      tail.fillRect(px, py, dot * 1.16, dot);
    }
    tail.globalAlpha = 1;
  }
  function plume(now) {
    plumeFrame = 0;
    if (!inView || document.hidden || reduce.matches) return;
    if (now - plumeLast >= 31) {
      paintTrail(now);
      plumeLast = now;
    }
    plumeFrame = requestAnimationFrame(plume);
  }
  function syncPlume() {
    if (inView && !document.hidden && !reduce.matches) {
      if (!plumeFrame) plumeFrame = requestAnimationFrame(plume);
    } else {
      cancelAnimationFrame(plumeFrame);
      plumeFrame = 0;
      tail.clearRect(0, 0, w, h);
    }
  }
  function paint() {
    ctx.clearRect(0, 0, w, h);
    if (amount < 0.008) {
      base.style.maskImage = '';
      base.style.webkitMaskImage = '';
      return;
    }
    const r = Math.max(19, Math.min(41, w * 0.091)),
      [iw, ih, l, top] = bounds();
    const bias = Math.max(-1, Math.min(1, (x / w - 0.5) * 8)),
      side = Math.abs(bias) > 0.12 ? bias : 1;
    const drift = Math.min(1, w / 390);
    // Soften the portrait itself, independently of the page's background colour.
    const stops = Array.from({ length: 13 }, (_, i) => {
      const f = i / 12,
        fall = 1 - f * f * (3 - 2 * f);
      return `rgba(0,0,0,${1 - 0.41 * amount * fall * fall}) ${
        (i * 100) / 12
      }%`;
    });
    const mask = `radial-gradient(circle ${r}px at ${x}px ${y}px,${stops.join(
      ','
    )})`;
    base.style.maskImage = mask;
    base.style.webkitMaskImage = mask;
    const dot = Math.max(0.56, Math.min(1.55, w * 0.0035));
    ctx.fillStyle = '#818181';
    for (const p of ink) {
      const px = l + p.u * iw,
        py = top + p.v * ih,
        dx = px - x,
        dy = py - y;
      if (Math.abs(dx) >= r || Math.abs(dy) >= r) continue;
      const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      const f = d / r,
        fall = 1 - f * f * (3 - 2 * f),
        weight = fall * fall,
        push = amount * weight * drift;
      const trail = side * push * (8 + 34 * p.a * p.a),
        lift = push * ((p.b - 0.5) * 19 - 3);
      ctx.globalAlpha = Math.min(
        0.88,
        amount * weight * (0.25 + 1.65 * p.dark)
      );
      ctx.fillRect(
        px + trail + ((push * dx) / r) * 7,
        py + lift + ((push * dy) / r) * 7,
        dot * (0.75 + p.b * 0.7),
        dot * 0.82
      );
    }
    ctx.globalAlpha = 1;
  }
  function tick(now) {
    const dt = last ? Math.min(34, now - last) : 16;
    last = now;
    const e = 1 - Math.exp(-dt / (want ? 42 : 66)),
      pos = 1 - Math.exp(-dt / 36);
    amount += (want - amount) * e;
    x += (tx - x) * pos;
    y += (ty - y) * pos;
    const moving =
      Math.abs(want - amount) > 0.007 ||
      (want && Math.hypot(tx - x, ty - y) > 0.18);
    if (!moving) {
      amount = want;
      x = tx;
      y = ty;
    }
    paint();
    frame = moving ? requestAnimationFrame(tick) : 0;
    if (!frame) last = 0;
    if (!amount) el.dataset.motion = 'off';
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function aim(e) {
    if (e.pointerType === 'touch' || reduce.matches || !ink.length) return;
    const b = el.getBoundingClientRect();
    setPoint(e.clientX - b.left, e.clientY - b.top);
    want = 1;
    el.dataset.motion = 'on';
    wake();
  }
  function relax() {
    if (want || amount) {
      want = 0;
      wake();
    }
  }
  function syncMotion() {
    if (reduce.matches) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      amount = want = 0;
      paint();
      el.dataset.motion = 'off';
    }
    syncPlume();
  }

  el.addEventListener('pointerenter', aim);
  el.addEventListener('pointermove', aim);
  el.addEventListener('pointerleave', relax);
  el.addEventListener('pointercancel', relax);
  if (reduce.addEventListener) reduce.addEventListener('change', syncMotion);
  else if (reduce.addListener) reduce.addListener(syncMotion);
  document.addEventListener('visibilitychange', syncPlume);
  const copy = svg.cloneNode(true);
  copy.setAttribute('width', '400');
  copy.setAttribute('height', '539.6');
  copy.setAttribute('fill', getComputedStyle(svg).fill);
  img.onload = () => {
    if (disposed) return;
    try {
      seed();
    } catch (_) {
      return;
    }
    if (!ink.length) return;
    size();
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(size);
      resize.observe(el);
    } else window.addEventListener('resize', size);
    if (typeof IntersectionObserver === 'function') {
      visibility = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          syncPlume();
        },
        { threshold: 0.12 }
      );
      visibility.observe(el);
    } else {
      inView = true;
      syncPlume();
    }
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    new XMLSerializer().serializeToString(copy)
  )}`;
  return () => {
    disposed = true;
    img.onload = null;
    inView = false;
    cancelAnimationFrame(frame);
    syncPlume();
    if (resize) resize.disconnect();
    else window.removeEventListener('resize', size);
    if (visibility) visibility.disconnect();
    document.removeEventListener('visibilitychange', syncPlume);
    if (reduce.removeEventListener)
      reduce.removeEventListener('change', syncMotion);
    else if (reduce.removeListener) reduce.removeListener(syncMotion);
    el.removeEventListener('pointerenter', aim);
    el.removeEventListener('pointermove', aim);
    el.removeEventListener('pointerleave', relax);
    el.removeEventListener('pointercancel', relax);
    amount = 0;
    paint();
    base.hidden = true;
    delete el.dataset.motion;
    delete el.dataset.grain;
  };
}
