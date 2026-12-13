export default function mountPortraitFlow(el, svg, trail, cvs) {
  if (!el || !svg || !trail || !cvs) return undefined;
  const ctx = cvs.getContext('2d'),
    tail = trail.getContext('2d');
  if (!ctx || !tail) return undefined;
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
  const inkRows = Array.from({ length: sh }, () => []),
    edge = [];
  let inkCount = 0;
  let w = 0,
    h = 0;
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
        inkCount++;
        inkRows[j].push({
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
      const count = 3 + (Math.floor(j / 5) % 2 === 0 ? 1 : 0);
      for (let n = 0; n < count; n++) {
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
    cvs.width = trail.width = Math.round(w * d);
    cvs.height = trail.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    tail.setTransform(d, 0, 0, d, 0, 0);
    paintTrail(performance.now());
    resetBurst();
  }
  function bounds() {
    const iw = Math.min(w, (h * 400) / 539.6),
      ih = (iw * 539.6) / 400;
    return [iw, ih, (w - iw) / 2, (h - ih) / 2];
  }
  function grainSize(p) {
    return 0.6 + 0.86 * p.a;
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
      const dot = grainSize(p);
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
  // Tweak these four values to change the feel of the demo.
  const settings = { radius: 88, entrance: 960, sweep: 205, returnAfter: 0.19 };
  const sprites = [],
    cells = new Set();
  const atlas = document.createElement('canvas'),
    atlasGrid = 36,
    atlasTile = 8;
  atlas.width = atlas.height = atlasGrid * atlasTile;
  const atlasCtx = atlas.getContext('2d');
  if (!atlasCtx) return undefined;
  const slots = Array.from({ length: 1080 }, (_, i) => i);
  const ns = 'http://www.w3.org/2000/svg';
  function svgNode(name, attrs = {}) {
    const n = document.createElementNS(ns, name);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }
  const maskId = 'portrait-cutouts';
  const picture = svgNode('g');
  const kids = Array.from(svg.children);
  for (const child of kids) picture.appendChild(child);
  const defs = svgNode('defs');
  const cutouts = svgNode('mask', {
    id: maskId,
    x: 0,
    y: 0,
    width: 400,
    height: 539.6,
    maskUnits: 'userSpaceOnUse',
    'mask-type': 'luminance',
  });
  cutouts.appendChild(
    svgNode('rect', { x: 0, y: 0, width: 400, height: 539.6, fill: 'white' })
  );
  defs.appendChild(cutouts);
  svg.appendChild(defs);
  svg.appendChild(picture);
  function closeHole(p) {
    p.hole.remove();
    cells.delete(p.cell);
    slots.push(p.slot);
  }
  let hoverFrame = 0,
    lastStep = 0,
    nextDraw = 0;
  let lastX = null,
    lastY = null,
    lastBurst = -Infinity,
    hoverX = null,
    hoverY = null;
  function launch(x, y, dx, dy, entering, now) {
    const [iw, ih, left, top] = bounds();
    if (!iw || !ih) return;
    const r = Math.min(settings.radius, w / 3),
      pool = [];
    const tile = 1.35;
    const angle = entering ? -0.39 : Math.atan2(dy, dx);
    const ux = Math.cos(angle),
      uy = Math.sin(angle);
    const j0 = Math.max(0, Math.floor(((y - r - top) / ih) * sh));
    const j1 = Math.min(sh - 1, Math.ceil(((y + r - top) / ih) * sh));
    for (let j = j0; j <= j1; j++) {
      for (let i = 0; i < inkRows[j].length; i++) {
        const p = inkRows[j][i],
          px = left + p.u * iw,
          py = top + p.v * ih;
        const sx = px - x,
          sy = py - y;
        const along = sx * ux + sy * uy,
          across = sy * ux - sx * uy;
        const field = Math.hypot(
          along / r,
          across / (r * (entering ? 0.82 : 0.56))
        );
        const ridges =
          0.15 * Math.sin(px * 0.089 + py * 0.057) +
          0.11 * Math.sin(py * 0.167 - px * 0.037);
        const edgeWeight = Math.max(0, 1 - field + ridges);
        if (edgeWeight > 0.13 && (edgeWeight > 0.63 || p.a < edgeWeight * 1.45))
          pool.push([p, px, py, edgeWeight]);
      }
    }
    const count = Math.min(
      entering ? settings.entrance : settings.sweep,
      1080 - sprites.length,
      pool.length
    );
    if (!count) return;
    const direction = Math.hypot(dx, dy) || 1;
    let emitted = 0;
    while (emitted < count && pool.length) {
      const k = Math.floor(Math.random() * pool.length),
        [p, px, py, edgeWeight] = pool[k];
      pool[k] = pool[pool.length - 1];
      pool.pop();
      const hx = Math.floor((px - left) / tile) * tile;
      const hy = Math.floor((py - top) / tile) * tile;
      const cell = hx + ':' + hy;
      if (cells.has(cell)) continue;
      const size = Math.min(grainSize(p) * 1.16, iw - hx, ih - hy);
      if (size <= 0) continue;
      const ox = left + hx,
        oy = top + hy;
      const a = Math.atan2(py - y, px - x) + (p.a - 0.5) * 1.15;
      const speed = (182 + p.b * 267) * (entering ? 1 : 0.83);
      const aspect = 1 / 1.16;
      const tilt = (p.b - 0.5) * 0.8;
      const cx = ((hx + size / 2) / iw) * 400,
        cy = ((hy + size / 2) / ih) * 539.6;
      // Only departing grains cut the image. Overlapping cuts tear the
      // center; sparse, uneven cuts give the boundary the same texture.
      const tear = 1 + Math.min(1, edgeWeight) ** 1.3 * (1.7 + 1.04 * p.a);
      const tearAngle = angle + (p.b - 0.5) * 2.1;
      const rx = (size / iw) * 200 * tear,
        ry = (size / ih) * 269.8 * (0.72 + tear * 0.47);
      const hole = svgNode('ellipse', {
        cx,
        cy,
        rx,
        ry,
        fill: 'black',
        transform:
          'rotate(' + (tearAngle * 180) / Math.PI + ' ' + cx + ' ' + cy + ')',
      });
      const slot = slots.pop();
      const ax = (slot % atlasGrid) * atlasTile,
        ay = Math.floor(slot / atlasGrid) * atlasTile;
      atlasCtx.clearRect(ax, ay, atlasTile, atlasTile);
      atlasCtx.save();
      atlasCtx.beginPath();
      atlasCtx.ellipse(ax + 4, ay + 4, 4, 4 * aspect, tilt, 0, 2 * Math.PI);
      atlasCtx.clip();
      atlasCtx.drawImage(
        sample,
        (hx / iw) * sw,
        (hy / ih) * sh,
        (size / iw) * sw,
        (size / ih) * sh,
        ax,
        ay,
        atlasTile,
        atlasTile
      );
      atlasCtx.restore();
      cells.add(cell);
      cutouts.appendChild(hole);
      sprites.push({
        x: ox,
        y: oy,
        ox,
        oy,
        vx: Math.cos(a) * speed + (dx / direction) * 59,
        vy: Math.sin(a) * speed + (dy / direction) * 59,
        size,
        age: 0,
        settleAt: 0.45 + 0.17 * p.b,
        holdR:
          39 +
          5.8 * Math.sin(ox * 0.25 + oy * 0.19) +
          4.1 * Math.sin(oy * 0.27 - ox * 0.31),
        phase: p.a * 6.28,
        hole,
        rx,
        ry,
        opened: 1,
        cell,
        slot,
        ax,
        ay,
      });
      emitted++;
    }
    if (!emitted) return;
    if (!picture.hasAttribute('mask'))
      picture.setAttribute('mask', 'url(#' + maskId + ')');
    lastBurst = now;
    if (!hoverFrame) {
      nextDraw = 0;
      hoverFrame = requestAnimationFrame(animate);
    }
  }
  function bounce() {
    const grid = new Map(),
      cellSize = 12;
    for (const p of sprites) {
      if (p.age > 0.31) continue;
      const gx = Math.floor(p.x / cellSize),
        gy = Math.floor(p.y / cellSize);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const bucket = grid.get((gy + j) * 65536 + gx + i);
          if (!bucket) continue;
          for (const q of bucket) {
            const dx = p.x - q.x,
              dy = p.y - q.y,
              d2 = dx * dx + dy * dy;
            if (d2 < 0.001 || d2 > 18) continue;
            const d = Math.sqrt(d2),
              nx = dx / d,
              ny = dy / d;
            const closing = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
            if (closing <= 0) continue;
            const impulse = closing * 0.68;
            p.vx += impulse * nx;
            p.vy += impulse * ny;
            q.vx -= impulse * nx;
            q.vy -= impulse * ny;
          }
        }
      const key = gy * 65536 + gx;
      if (!grid.has(key)) grid.set(key, []);
      const group = grid.get(key);
      if (group.length < 10) group.push(p);
    }
  }
  function animate(now) {
    hoverFrame = 0;
    if (reduce.matches || document.hidden || !inView) {
      resetBurst();
      return;
    }
    const dt = lastStep ? Math.min(0.032, (now - lastStep) / 1000) : 0.016;
    lastStep = now;
    for (let i = sprites.length - 1; i >= 0; i--) {
      const p = sprites[i];
      const dx = hoverX === null ? 0 : p.ox - hoverX;
      const dy = hoverY === null ? 0 : p.oy - hoverY;
      const dist = Math.hypot(dx, dy);
      const held = hoverX !== null && dist < p.holdR;
      // The holes from the retained grains overlap near the cursor,
      // but retain the irregular shape of the individual cuts.
      const level = held ? Math.min(1, (p.holdR - dist) / 17) : 0;
      const spread = 1 + (Math.round(level * 12) / 12) * 1.3;
      if (spread !== p.opened) {
        p.hole.setAttribute('rx', p.rx * spread);
        p.hole.setAttribute('ry', p.ry * spread);
        p.opened = spread;
      }
      p.age = held ? Math.min(p.age + dt, p.settleAt - 0.035) : p.age + dt;
      if (p.age >= p.settleAt + 0.25) {
        closeHole(p);
        sprites.splice(i, 1);
        continue;
      }
      if (p.age > settings.returnAfter) {
        const a = dist > 0.1 ? Math.atan2(dy, dx) : p.phase;
        const turn = held ? a + 0.13 * Math.sin(now * 0.002 + p.phase) : a;
        const reach = p.holdR + 9 + 5 * Math.sin(p.phase);
        const tx = held ? hoverX + Math.cos(turn) * reach : p.ox;
        const ty = held ? hoverY + Math.sin(turn) * reach : p.oy;
        p.vx += (tx - p.x) * 68 * dt;
        p.vy += (ty - p.y) * 68 * dt;
      }
      const drag = Math.exp(-(p.age > settings.returnAfter ? 10 : 2.5) * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    bounce();
    if (now >= nextDraw || !sprites.length) {
      nextDraw = now + 31;
      ctx.clearRect(0, 0, w, h);
      for (const p of sprites) {
        const settle = Math.max(0, Math.min(1, (p.age - p.settleAt) / 0.25));
        p.hole.setAttribute(
          'opacity',
          settle > 0 ? (1 - settle ** 3).toFixed(2) : '1'
        );
        if (settle === 1) continue;
        const x = p.x + (p.ox - p.x) * settle,
          y = p.y + (p.oy - p.y) * settle;
        ctx.drawImage(
          atlas,
          p.ax,
          p.ay,
          atlasTile,
          atlasTile,
          x,
          y,
          p.size,
          p.size
        );
      }
    }
    if (sprites.length) hoverFrame = requestAnimationFrame(animate);
    else resetBurst(false);
  }
  function resetBurst(resetPointer = true) {
    cancelAnimationFrame(hoverFrame);
    hoverFrame = 0;
    lastStep = 0;
    for (const p of sprites) closeHole(p);
    sprites.length = 0;
    cells.clear();
    if (resetPointer) lastX = lastY = hoverX = hoverY = null;
    ctx.clearRect(0, 0, w, h);
    picture.removeAttribute('mask');
  }
  function aim(e) {
    if (e.pointerType === 'touch' || reduce.matches || !inView || !inkCount)
      return;
    const b = el.getBoundingClientRect(),
      x = e.clientX - b.left,
      y = e.clientY - b.top;
    hoverX = x;
    hoverY = y;
    const entering = lastX === null;
    const dx = entering ? x - w / 2 : x - lastX,
      dy = entering ? 0 : y - lastY;
    const now = performance.now();
    if (!entering && (Math.hypot(dx, dy) < 11 || now - lastBurst < 34)) return;
    launch(x, y, dx, dy, entering, now);
    lastX = x;
    lastY = y;
  }
  function relax() {
    lastX = lastY = hoverX = hoverY = null;
  }
  function syncMotion() {
    if (reduce.matches || !inView || document.hidden) resetBurst();
    syncPlume();
  }

  el.addEventListener('pointerenter', aim);
  el.addEventListener('pointermove', aim);
  el.addEventListener('pointerleave', relax);
  el.addEventListener('pointercancel', relax);
  if (reduce.addEventListener) reduce.addEventListener('change', syncMotion);
  else if (reduce.addListener) reduce.addListener(syncMotion);
  document.addEventListener('visibilitychange', syncMotion);
  const copy = svg.cloneNode(false);
  for (const child of kids) copy.appendChild(child.cloneNode(true));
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
    if (!inkCount) return;
    size();
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(size);
      resize.observe(el);
    } else window.addEventListener('resize', size);
    if (typeof IntersectionObserver === 'function') {
      visibility = new IntersectionObserver(
        ([entry]) => {
          inView = entry.isIntersecting;
          syncMotion();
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
    resetBurst();
    syncPlume();
    if (resize) resize.disconnect();
    else window.removeEventListener('resize', size);
    if (visibility) visibility.disconnect();
    document.removeEventListener('visibilitychange', syncMotion);
    if (reduce.removeEventListener)
      reduce.removeEventListener('change', syncMotion);
    else if (reduce.removeListener) reduce.removeListener(syncMotion);
    el.removeEventListener('pointerenter', aim);
    el.removeEventListener('pointermove', aim);
    el.removeEventListener('pointerleave', relax);
    el.removeEventListener('pointercancel', relax);
    for (const child of kids) svg.appendChild(child);
    picture.remove();
    defs.remove();
  };
}
