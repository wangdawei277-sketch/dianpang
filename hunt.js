(() => {
  'use strict';

  const room = document.getElementById('hunt');
  if (!room) return;

  const seconds = 30;
  const styles = [26, 1, 2, 9, 12, 23, 22, 28, 35, 15, 3, 7, 24, 32, 44, 4, 38, 18, 40, 31, 25, 13, 33, 29];
  const pictures = new Map();
  const preview = [1, 9, 2, 28, 26, 12, 3, 35, 23];
  const get = id => room.querySelector('#hunt' + id);
  const path = id => 'assets/salon/hc' + String(id).padStart(2, '0') + '.webp';
  const isActive = () => document.body.dataset.room === 'hunt' && !room.hidden;
  const phase = () => room.dataset.phase;
  let best = 0;
  let score = 0;
  let lastTarget = 0;
  let remaining = seconds * 1000;
  let deadline = 0;
  let frameId;
  let delay;
  let request = 0;
  let locked = false;
  let entered = false;

  room.innerHTML = `
    <div class="hunt-layout">
      <div class="hunt-info">
        <div class="hunt-lead">
          <h1><span>寻找</span><span>点胖</span></h1>
          <p id="huntHint">30 秒，找出跟目标发型一样的点胖。<br>每找对一位得 1 分，点错扣 2 秒。</p>
        </div>
        <div class="hunt-stats">
          <span class="hunt-record">个人最佳 <strong id="huntBest">0</strong> 分</span>
          <span class="hunt-score">得分 <strong id="huntScore">0</strong></span>
        </div>
        <div class="hunt-result" id="huntResult" hidden></div>
        <button class="hunt-go" id="huntStart" type="button">开始挑战</button>
        <div class="hunt-play">
          <div class="hunt-target">
            <img id="huntTarget" alt="本轮要找的点胖" draggable="false">
            <strong>找这个！</strong>
          </div>
          <div class="hunt-clock">
            <div class="hunt-time-row">
              <span><strong id="huntTime">30</strong> 秒</span>
              <button type="button" id="huntPause">暂停</button>
            </div>
            <div class="hunt-meter"><div id="huntBar"></div></div>
            <p id="huntNotice" role="status">找出相同的发型</p>
          </div>
        </div>
      </div>
      <div class="hunt-stage">
        <div id="huntGrid" class="hunt-grid" role="group" aria-label="点胖发型阵列"></div>
        <div class="hunt-pause-panel" id="huntPausePanel" hidden>
          <strong>暂停中</strong>
          <button class="hunt-go" id="huntResume" type="button">继续挑战</button>
        </div>
      </div>
    </div>
    <div class="hunt-error" id="huntError" role="alert" hidden></div>`;

  const grid = get('Grid');
  const target = get('Target');
  const start = get('Start');

  function setPhase(value) {
    room.dataset.phase = value;
    const paused = value === 'paused';
    get('PausePanel').hidden = !paused;
    grid.inert = value !== 'playing';
    get('Pause').disabled = value !== 'playing';
    start.disabled = value === 'loading';
  }

  function load(id) {
    if (!pictures.has(id)) {
      const image = new Image();
      image.src = path(id);
      const job = image.decode().then(() => image).catch(() => {
        pictures.delete(id);
        return null;
      });
      pictures.set(id, job);
    }
    return pictures.get(id);
  }

  function makeGrid(ids, interactive) {
    const fragment = document.createDocumentFragment();
    grid.style.setProperty('--columns', Math.sqrt(ids.length));
    for (const [index, id] of ids.entries()) {
      const tile = document.createElement(interactive ? 'button' : 'div');
      tile.className = 'hunt-tile';
      tile.dataset.id = id;
      const photo = new Image();
      photo.alt = '';
      photo.draggable = false;
      photo.src = path(id);
      tile.append(photo);
      if (interactive) {
        tile.type = 'button';
        tile.setAttribute('aria-label', '第 ' + (index + 1) + ' 张发型照');
        tile.tabIndex = index ? -1 : 0;
        tile.addEventListener('click', () => select(tile, id));
      } else if (index === 4) {
        tile.classList.add('hunt-magnified');
      }
      fragment.append(tile);
    }
    grid.replaceChildren(fragment);
  }

  let available = [];
  function enter() {
    if (!isActive()) {
      if (phase() === 'loading') {
        request++;
        reset();
      } else {
        pause(false);
      }
      return;
    }
    if (!entered) {
      entered = true;
      best = Number(window.DP.get('hunt', 0)) || 0;
      get('Best').textContent = best;
      reset();
    }
  }

  function reset() {
    makeGrid(preview, false);
    start.textContent = '开始挑战';
    setPhase('ready');
  }

  async function begin() {
    if (!['ready', 'over'].includes(phase())) return;
    const current = ++request;
    setPhase('loading');
    get('Error').hidden = true;
    get('Result').hidden = true;
    start.textContent = '准备照片…';
    const decoded = await Promise.all(styles.map(load));
    if (current !== request) return;
    available = styles.filter((id, index) => decoded[index]);
    if (available.length < 16) {
      reset();
      get('Error').hidden = false;
      get('Error').textContent = '照片加载不完整，请检查网络后再试。';
      return;
    }
    if (!isActive()) { reset(); return; }
    score = 0;
    get('Score').textContent = '0';
    lastTarget = 0;
    remaining = seconds * 1000;
    nextRound();
    if (document.hidden) pause(false);
  }

  function nextRound() {
    const size = score < 2 ? 2 : score < 5 ? 3 : 4;
    const pool = [...available];
    for (let n = pool.length - 1; n > 0; n--) {
      const j = Math.floor(Math.random() * (n + 1));
      [pool[n], pool[j]] = [pool[j], pool[n]];
    }
    const choices = pool.slice(0, size * size);
    const candidates = choices.filter(id => id !== lastTarget);
    lastTarget = candidates[Math.floor(Math.random() * candidates.length)];
    target.dataset.id = lastTarget;
    target.src = path(lastTarget);
    makeGrid(choices, true);
    get('Notice').textContent = score === 2 || score === 5 ? '升级！挑战 ' + size + ' × ' + size : '找出相同的发型';
    locked = false;
    resume();
  }

  function renderClock() {
    const percent = Math.max(0, remaining / (seconds * 1000));
    get('Bar').style.transform = 'scaleX(' + percent + ')';
    get('Time').textContent = Math.max(0, Math.ceil(remaining / 1000));
    room.classList.toggle('hunt-urgent', remaining <= 5000);
  }

  function tick() {
    if (phase() !== 'playing') return;
    remaining = deadline - performance.now();
    renderClock();
    if (remaining <= 0) finish();
    else frameId = requestAnimationFrame(tick);
  }

  function pause(focus = true) {
    if (phase() !== 'playing' && phase() !== 'hit') return;
    if (phase() === 'playing') remaining = deadline - performance.now();
    if (remaining <= 0) { finish(); return; }
    cancelAnimationFrame(frameId);
    clearTimeout(delay);
    setPhase('paused');
    if (focus) get('Resume').focus({ preventScroll: true });
  }

  function resume() {
    if (!isActive()) return;
    if (phase() === 'paused' && locked) { nextRound(); return; }
    deadline = performance.now() + remaining;
    setPhase('playing');
    const tile = grid.querySelector('button[tabindex="0"]');
    tile.focus({ preventScroll: true });
    tick();
  }

  function select(tile, id) {
    if (phase() !== 'playing' || !isActive()) return;
    remaining = deadline - performance.now();
    if (remaining <= 0) { finish(); return; }
    if (id !== lastTarget) {
      if (tile.classList.contains('hunt-miss')) return;
      remaining -= 2000;
      deadline -= 2000;
      tile.classList.add('hunt-miss');
      tile.setAttribute('aria-disabled', 'true');
      get('Notice').textContent = '发型不对，扣 2 秒';
      window.DP.sound('tap');
      renderClock();
      if (remaining <= 0) finish();
      return;
    }
    locked = true;
    cancelAnimationFrame(frameId);
    score++;
    get('Score').textContent = score;
    tile.classList.add('hunt-correct');
    get('Notice').textContent = '找到了！+1 分';
    setPhase('hit');
    delay = setTimeout(nextRound, 380);
    window.DP.sound('coin');
    if (score === 3) window.DP.egg('hunt');
  }

  function finish() {
    cancelAnimationFrame(frameId);
    clearTimeout(delay);
    const record = score > best;
    best = Math.max(score, best);
    if (record) window.DP.set('hunt', best);
    get('Best').textContent = best;
    get('Result').hidden = false;
    get('Result').textContent = (record ? '刷新纪录！' : '时间到！') + '本局找到 ' + score + ' 位点胖';
    start.textContent = '再来一局';
    setPhase('over');
    grid.querySelector('[data-id="' + lastTarget + '"]')?.classList.add('hunt-answer');
    start.focus({ preventScroll: true });
    window.DP.sound(record ? 'win' : 'over');
  }

  grid.addEventListener('keydown', event => {
    if (phase() !== 'playing') return;
    const columns = Math.sqrt(grid.children.length);
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[event.key];
    if (!step) return;
    event.preventDefault();
    const current = event.target.closest('button');
    const index = Array.from(grid.children).indexOf(current);
    const count = grid.children.length;
    const next = grid.children[(index + step + count) % count];
    grid.querySelector('button[tabindex="0"]').tabIndex = -1;
    next.tabIndex = 0;
    next.focus({ preventScroll: true });
  });
  room.addEventListener('keydown', event => {
    if (event.key === 'Escape' && phase() === 'playing') pause();
  });
  start.addEventListener('click', begin);
  get('Pause').addEventListener('click', () => pause());
  get('Resume').addEventListener('click', resume);
  window.addEventListener('dianpang:room', enter);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(false); });
  window.addEventListener('pagehide', () => pause(false));
  enter();
})();

