(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const stage = get('filmStage');
  const salon = get('salon');
  if (!stage || !salon || !window.PointSalon) return;
  const series = get('hairSeries');
  const selection = get('hairStyle');
  const styles = [...PointSalon.styles].sort((a, b) => Number(!a.english) - Number(!b.english));
  const count = styles.length;
  const wrap = index => ((index % count) + count) % count;
  const pad = number => String(number).padStart(2, '0');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stacked = matchMedia('(max-aspect-ratio: 6/5)');

  stage.innerHTML = `
    <div class="film-heading" aria-hidden="true"><span><b>点胖</b></span><span><b>发型馆</b></span></div>
    <div class="film-ribbon" role="slider" tabindex="0" aria-label="发型胶片，按左右键换款，回车试发"
         aria-valuemin="1" aria-valuemax="${count}" aria-orientation="horizontal">
      <canvas class="film-reflection" aria-hidden="true"></canvas>
      <canvas class="film-strip" aria-hidden="true"></canvas>
      <div class="film-drag" aria-hidden="true">
        <svg viewBox="0 0 60 28" fill="none" stroke="currentColor" stroke-width="3.6">
          <path d="M15 2 3 14l12 12M4 14h23M45 2l12 12-12 12M56 14H33"/>
        </svg>拖动
      </div>
    </div>
    <div class="film-actions">
      <button type="button" class="film-try">试试这款
        <svg viewBox="0 0 40 32" fill="none" stroke="currentColor" stroke-width="4" aria-hidden="true">
          <path d="M1 16h36M23 2l14 14-14 14"/>
        </svg>
      </button>
      <button type="button" class="film-all">全部发型</button>
      <div class="film-pager">
        <button type="button" aria-label="上一款发型"><svg viewBox="0 0 18 30" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="M16 2 3 15l13 13"/></svg></button>
        <span aria-live="polite" aria-atomic="true"><strong></strong> / ${pad(count)}<i class="sr-only"></i></span>
        <button type="button" aria-label="下一款发型"><svg viewBox="0 0 18 30" fill="none" stroke="currentColor" stroke-width="3.5" aria-hidden="true"><path d="m2 2 13 13L2 28"/></svg></button>
      </div>
    </div>`;
  const ribbon = stage.querySelector('.film-ribbon');
  const badge = stage.querySelector('.film-drag');
  const canvas = ribbon.querySelector('.film-strip');
  const reflection = ribbon.querySelector('.film-reflection');
  const mirror = reflection.getContext('2d', {willReadFrequently:true});
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const tryStyle = stage.querySelector('.film-try');
  const [previous, next] = stage.querySelectorAll('.film-pager button');
  const current = stage.querySelector('strong');
  const styleName = stage.querySelector('.film-pager i');
  const textures = new Map();
  let index = 0;
  let position = 0;
  let target = 0;
  let drag = null;
  let repaint = 0;
  let motion = 0;
  let initialized = false;

  // Each column follows the top and bottom rails of the same continuous strip.
  // The front portrait occupies station 3 to 4. The far rail turns back at 8.
  const desktopRails = [
    [26, 408, 26, 421], [106, 220, 53, 436], [258, 141, 161, 460],
    [480, 99, 380, 497], [928, 135, 885, 517], [1187, 194, 1223, 476],
    [1422, 218, 1452, 406], [1571, 177, 1576, 320], [1597, 130, 1591, 267],
    [1568, 99, 1543, 217], [1478, 66, 1454, 179], [1339, 33, 1325, 141],
    [1237, 20, 1217, 114], [1190, 19, 1177, 95]
  ];
  const mobileRails = [
    [-165, 366, -199, 391], [-47, 257, -119, 425], [22, 194, -52, 459],
    [345, 119, 274, 485], [1270, 152, 1262, 515], [1462, 206, 1512, 439],
    [1574, 192, 1600, 371], [1634, 173, 1638, 309], [1640, 117, 1621, 230],
    [1594, 86, 1542, 185], [1417, 56, 1371, 144], [1213, 39, 1175, 117],
    [1030, 25, 992, 95], [946, 20, 919, 85]
  ];

  // Smooth interpolation keeps the seams continuous as a frame passes the bend.
  function railPoint(rails, station) {
    const i = Math.floor(station);
    const t = station - i;
    const before = rails[Math.max(i - 1, 0)];
    const here = rails[i];
    const after = rails[Math.min(i + 1, rails.length - 1)];
    const last = rails[Math.min(i + 2, rails.length - 1)];
    return here.map((b, k) => {
      const a = before[k], c = after[k], d = last[k];
      return b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
    });
  }

  function makeSurface(rails, from, to) {
    const columns = [];
    const outline = new Path2D();
    const lower = [];
    for (let i = from; i < to; i++) {
      const steps = Math.ceil(Math.max(24, Math.abs(rails[i+1][0] - rails[i][0]) / 3,
        Math.abs(rails[i+1][2] - rails[i][2]) / 3));
      for (let j = 0; j < steps; j++) {
        const u = i + (j + .5) / steps;
        const [x, y, bx, by] = railPoint(rails, u);
        const a = railPoint(rails, u - .5 / steps);
        const b = railPoint(rails, u + .5 / steps);
        outline.lineTo(a[0], a[1]);
        lower.push([a[2], a[3]]);
        columns.push({ u, x, y, bx, by, steps, dx: (b[0]-a[0]+b[2]-a[2])/2, dy: (b[1]-a[1]+b[3]-a[3])/2 });
      }
    }
    outline.lineTo(rails[to][0], rails[to][1]);
    outline.lineTo(rails[to][2], rails[to][3]);
    for (const [x, y] of lower.reverse()) outline.lineTo(x, y);
    outline.closePath();
    return { columns, outline };
  }
  const surfaces = [desktopRails, mobileRails].map(rails => [makeSurface(rails, 8, 13), makeSurface(rails, 0, 8)]);
  const view = () => surfaces[Number(stacked.matches)];

  // The portraits have neutral studio walls. Tint only the wall connected to
  // each side, preserving skin, hair, highlights and the original shirt.
  function print(image, styleIndex) {
    const photo = document.createElement('canvas');
    photo.width = photo.height = 512;
    const c = photo.getContext('2d', {willReadFrequently:true});
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 512, 512);
    const ink = [0, 1, 0, 2, 1, 0, 2, 1, 2, 1][styleIndex % 10];
    const mono = ink === 2;
    if (mono) c.filter = 'grayscale(1) contrast(1.14)';
    c.drawImage(image, 7, 11, 498, 490);
    if (mono) return photo;
    const base = ink === 0 ? [165, 44, 42] : [75, 101, 133];
    const frame = c.getImageData(7, 11, 498, 490);
    const pixels = frame.data;
    const wall = [pixels[1], pixels[4 * (frame.width-1) + 1]];
    for (let row = 0; row < frame.height * .946; row++) {
      for (const direction of [1, -1]) {
        const start = 4 * (row * frame.width + (direction === 1 ? 0 : frame.width - 1));
        const neutral = wall[direction === 1 ? 0 : 1];
        for (let n = 0; n < frame.width / 2; n++) {
          const p = start + 4 * n * direction;
          const r = pixels[p], g = pixels[p+1], b = pixels[p+2];
          const distance = Math.abs(g - neutral) + Math.abs(r-g-10) * 2 + Math.abs(g-b-5);
          const shirt = row > frame.height * .73 ? (neutral + 15 - g) / 7 : 1;
          const amount = Math.min(1, (51 - distance) / 25, shirt);
          if (amount <= 0) break;
          const light = .98 + (g - neutral) / 120;
          for (let k = 0; k < 3; k++) pixels[p+k] += (base[k] * light - pixels[p+k]) * amount;
        }
      }
    }
    c.putImageData(frame, 7, 11);
    return photo;
  }

  function loadTexture(i) {
    if (textures.has(i)) return;
    const style = styles[i];
    const image = new Image();
    textures.set(i, image);
    image.onload = () => {
      if (textures.get(i) !== image) return;
      try { textures.set(i, print(image, i)); }
      catch { textures.set(i, image); }
      schedulePaint();
    };
    image.onerror = () => { textures.delete(i); };
    const local = window.DIANPANG_SALON_LOCAL?.[style.id]?.[0];
    image.src = local ? (local.startsWith('data:') ? local : 'data:image/webp;base64,' + local) : style.src;
  }

  function paint() {
    repaint = 0;
    if (salon.hidden || !canvas.width) return;
    mirror.resetTransform();
    mirror.clearRect(0, 0, reflection.width, reflection.height);
    const rx = reflection.width / 1672, ry = reflection.height / 645;
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sx = canvas.width / 1672, sy = canvas.height / 645;
    const origin = position - 3;
    for (let i = -1; i <= 14; i++) loadTexture(wrap(Math.floor(origin) + i));
    for (const surface of view()) {
      ctx.setTransform(sx, 0, 0, sy, 0, 0);
      ctx.save();
      ctx.shadowColor = '#25172d50';
      ctx.shadowBlur = 22 * sy;
      ctx.shadowOffsetY = 16 * sy;
      ctx.fillStyle = '#eeeae9';
      ctx.fill(surface.outline);
      ctx.restore();
      ctx.save();
      ctx.clip(surface.outline);
      for (const col of surface.columns) {
        const { u, x, y, bx, by, steps, dx, dy } = col;
        const tile = Math.floor(u + origin);
        const photo = textures.get(wrap(tile));
        if (!photo || (photo instanceof Image && !photo.naturalWidth)) continue;
        const start = Math.min(512 - 512 / steps, Math.max(0, (u + origin - tile - .5 / steps) * 512));
        mirror.setTransform(rx * dx, ry * dy, 0, (y-by) * ry * .66, rx * bx, ry * by);
        mirror.drawImage(photo, start, 0, 512 / steps, 512, -1, -1, 2, 1);
        ctx.setTransform(sx * dx, sy * dy, sx * (bx-x), sy * (by-y), sx * x, sy * y);
        ctx.drawImage(photo, start, 0, 512 / steps, 512, -.83, -.004, 1.66, 1.008);
      }
      ctx.restore();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#d7d4d3';
      ctx.stroke(surface.outline);
      ctx.save();
      ctx.clip(surface.outline);
      const shade = ctx.createLinearGradient(0, 0, 1672, 0);
      shade.addColorStop(0, '#282b355c');
      shade.addColorStop(.08, '#fff1');
      shade.addColorStop(.35, '#fff0');
      shade.addColorStop(.81, '#10132309');
      shade.addColorStop(.929, '#121b2c39');
      shade.addColorStop(.96, '#ffffff78');
      shade.addColorStop(1, '#07070b55');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, 1672, 645);
      ctx.restore();
    }
  }
  function schedulePaint() {
    if (!repaint && !salon.hidden) repaint = requestAnimationFrame(paint);
  }

  function size() {
    if (salon.hidden || !ribbon.clientWidth) return;
    const ratio = Math.min(2650 / ribbon.clientWidth, Math.max(Math.min(2, devicePixelRatio), 1280 / ribbon.clientWidth));
    reflection.width = Math.round(ribbon.clientWidth / 2);
    reflection.height = Math.round(ribbon.clientHeight / 2);
    canvas.width = Math.round(ribbon.clientWidth * ratio);
    canvas.height = Math.round(ribbon.clientHeight * ratio);
    for (const label of stage.querySelectorAll('.film-heading b')) {
      const box = label.parentElement;
      if (!stacked.matches) box.style.flexGrow = label.textContent.length;
      else box.style.flexGrow = 1;
    }
    for (const label of stage.querySelectorAll('.film-heading b')) {
      const box = label.parentElement;
      ctx.font = '900 100px ' + getComputedStyle(label).fontFamily;
      const metrics = ctx.measureText(label.textContent);
      const height = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      label.style.setProperty('--title-x', box.clientWidth / label.offsetWidth);
      label.style.setProperty('--title-y', box.clientHeight * .97 / height);
    }
    schedulePaint();
  }

  function announce() {
    const style = styles[index];
    ribbon.setAttribute('aria-valuenow', index + 1);
    ribbon.setAttribute('aria-valuetext', style.title);
    tryStyle.setAttribute('aria-label', '试试这款，' + style.title);
    current.textContent = pad(index + 1);
    styleName.textContent = '，' + style.title;
  }

  function align(destination, animate = true) {
    target = destination;
    cancelAnimationFrame(motion);
    const from = position;
    const begin = performance.now();
    function step(now) {
      const t = animate && !reduced.matches ? Math.max(0, Math.min(1, (now - begin) / 300)) : 1;
      position = target + (from - target) * (1 - t) ** 3;
      schedulePaint();
      if (t < 1) motion = requestAnimationFrame(step);
    }
    step(begin);
  }

  function followEditor() {
    if (drag) return;
    const selected = styles.findIndex(style => style.id === selection.value);
    if (selected < 0 || selected === index) return;
    index = selected;
    align(index, false);
    announce();
  }

  function jump(element) {
    if (!element) return;
    element.tabIndex = -1;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: 'start', behavior: reduced.matches ? 'instant' : 'smooth' });
  }

  function select(destination, tryOn = false) {
    index = wrap(destination);
    const style = styles[index];
    const desiredSeries = style.english ? 'hairclip' : 'original';
    if (series.value !== desiredSeries) {
      series.value = desiredSeries;
      series.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (selection.value !== style.id || tryOn) {
      selection.value = style.id;
      selection.dispatchEvent(new Event('change', { bubbles: true }));
    }
    announce();
    align(destination, !tryOn);
    if (tryOn) jump(get('tryOn'));
  }

  function hitAt(x, y) {
    let nearest = Infinity;
    let station;
    for (const surface of view()) {
      for (const col of surface.columns) {
        const v = (y - col.y) / (col.by - col.y);
        if (v < 0 || v > 1) continue;
        const distance = Math.abs(x - (col.x + (col.bx-col.x) * v));
        if (distance < nearest) { nearest = distance; station = col.u; }
      }
    }
    return nearest < 16 ? Math.floor(station + position - 3) : null;
  }

  ribbon.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const rect = ribbon.getBoundingClientRect();
    const hit = hitAt((event.clientX - rect.left) * 1672 / rect.width, (event.clientY - rect.top) * 645 / rect.height);
    drag = { pointer: event.pointerId, start: event.clientX, offset: position, moved: false, hit };
    ribbon.setPointerCapture(event.pointerId);
  });
  ribbon.addEventListener('pointermove', event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const distance = event.clientX - drag.start;
    if (!drag.moved && Math.abs(distance) < 5) return;
    drag.moved = true;
    cancelAnimationFrame(motion);
    ribbon.classList.add('is-dragging');
    badge.style.left = Math.max(8, Math.min(92, (event.clientX - ribbon.getBoundingClientRect().left) / ribbon.clientWidth * 100)) + '%';
    position = drag.offset - distance / (ribbon.clientWidth * (stacked.matches ? .36 : .23));
    schedulePaint();
  });
  function release(event) {
    if (!drag || drag.pointer !== event.pointerId) return;
    const { moved, hit } = drag;
    drag = null;
    ribbon.classList.remove('is-dragging');
    badge.style.removeProperty('left');
    if (moved) select(Math.round(position));
    else if (event.type === 'pointerup' && hit !== null) select(hit, true);
  }
  ribbon.addEventListener('pointerup', release);
  ribbon.addEventListener('pointercancel', release);
  ribbon.addEventListener('lostpointercapture', release);
  ribbon.addEventListener('keydown', event => {
    const destinations = { ArrowRight: target+1, ArrowUp: target+1, ArrowLeft: target-1, ArrowDown: target-1, Home: 0, End: count-1 };
    if (event.key === 'Enter' || event.key === ' ') select(target, true);
    else if (Object.hasOwn(destinations, event.key)) select(destinations[event.key]);
    else return;
    event.preventDefault();
  });
  previous.addEventListener('click', () => select(target-1));
  next.addEventListener('click', () => select(target+1));
  tryStyle.addEventListener('click', () => select(target, true));
  stage.querySelector('.film-all').addEventListener('click', () => jump(get('lookbookTitle')));

  function activate() {
    if (!initialized) {
      initialized = true;
      new ResizeObserver(size).observe(ribbon);
      new MutationObserver(followEditor).observe(get('hairCanvas'), { attributes: true, attributeFilter: ['aria-busy'] });
      document.fonts.ready.then(size);
      if (location.protocol === 'file:' && !window.DIANPANG_SALON_LOCAL) {
        // Reuse the editor's same-origin base64 data after its deferred local load.
        const onLoad = event => {
          if (!event.target.src?.endsWith('/salon/local-data.js')) return;
          document.removeEventListener('load', onLoad, true);
          textures.clear();
          schedulePaint();
        };
        document.addEventListener('load', onLoad, true);
      }
      announce();
    }
    followEditor();
    size();
  }
  window.addEventListener('dianpang:salon', activate);
  if (!salon.hidden) activate();
})();

