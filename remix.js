(() => {
  'use strict';

  // The crop for each source ends just above the baked-in caption.
  const poses = [
    { id: 'surprise', label: '震惊', line: '啊？还有这事！', crop: [0, 16, 512, 393] },
    { id: 'shrug', label: '摊手', line: '你说得都对', crop: [0, 10, 512, 408] },
    { id: 'hello', label: '打招呼', line: '在吗？出来玩！', crop: [0, 33, 512, 345] },
    { id: 'happy', label: '开心', line: '这把稳了！', crop: [80, 64, 348, 336] },
    { id: 'clockout', label: '下班', line: '下班！明天再说', crop: [74, 43, 370, 356] }
  ];
  const backgrounds = [
    ['透明', 'transparent'], ['白色', '#ffffff'], ['柠檬黄', '#ffe13b'],
    ['钴蓝', '#2346ec'], ['蜜桃粉', '#ff95bd'], ['薄荷绿', '#65e2bd']
  ];
  const dialog = document.createElement('dialog');
  dialog.className = 'remix';
  dialog.id = 'remixDialog';
  dialog.setAttribute('aria-labelledby', 'remixTitle');
  dialog.innerHTML = `
    <header class="remix-header">
      <h2 id="remixTitle">自制表情</h2>
      <button type="button" class="remix-close" aria-label="关闭表情制作">×</button>
    </header>
    <div class="remix-body">
      <div class="remix-board">
        <canvas width="768" height="768" aria-label="自制表情预览" role="img"></canvas>
        <span class="remix-notice" role="status"></span>
      </div>
      <div class="remix-tools">
        <div>
          <div class="remix-label" id="poseLabel">挑个表情</div>
          <div class="remix-poses" role="group" aria-labelledby="poseLabel"></div>
        </div>
        <div>
          <div class="remix-row">
            <label class="remix-label" for="remixLine">换句台词</label>
            <span class="remix-counter"></span>
          </div>
          <input id="remixLine" type="text" placeholder="输入你的台词" autocomplete="off" maxlength="16">
        </div>
        <div>
          <div class="remix-row">
            <div class="remix-label" id="colorLabel">选个背景</div>
            <span class="remix-color-name"></span>
          </div>
          <div class="remix-colors" role="group" aria-labelledby="colorLabel"></div>
        </div>
        <button type="button" class="remix-save">
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/></svg>
          保存表情
        </button>
      </div>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const canvas = find('canvas');
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const line = find('#remixLine');
  const save = find('.remix-save');
  const notice = find('.remix-notice');
  const images = new Map();
  let localPayload;
  let pose;
  let custom = false;
  let background;
  let sequence = 0;
  let frame;

  function offlineImages() {
    if (window.DIANPANG_STICKER_IMAGES) return Promise.resolve(window.DIANPANG_STICKER_IMAGES);
    if (!localPayload) {
      localPayload = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'assets/stickers/local.js';
        script.onload = script.onerror = () => {
          script.remove();
          if (window.DIANPANG_STICKER_IMAGES) resolve(window.DIANPANG_STICKER_IMAGES);
          else reject(new Error('缺少离线素材'));
        };
        document.head.append(script);
      }).catch(error => { localPayload = null; throw error; });
    }
    return localPayload;
  }

  async function loadImage(item) {
    if (images.has(item.id)) return images.get(item.id);
    const image = new Image();
    const file = ['happy', 'clockout'].includes(item.id) ? item.id + '-thumb.webp' : item.id + '.png';
    image.src = location.protocol === 'file:' ? (await offlineImages())[item.id] : 'assets/gallery/' + file;
    await image.decode();
    images.set(item.id, image);
    return image;
  }

  function buildCutout(image, crop) {
    const cutout = document.createElement('canvas');
    cutout.width = cutout.height = size;
    const brush = cutout.getContext('2d');
    const scale = Math.min(720 / crop[2], 614 / crop[3]);
    const width = crop[2] * scale;
    const height = crop[3] * scale;
    const target = [(size - width) / 2, 624 - height, width, height];
    brush.imageSmoothingQuality = 'high';
    brush.drawImage(image, ...crop, ...target);
    brush.globalCompositeOperation = 'source-in';
    brush.fillStyle = '#fff';
    brush.fillRect(0, 0, size, size);
    const bordered = document.createElement('canvas');
    bordered.width = bordered.height = size;
    const paint = bordered.getContext('2d');
    paint.imageSmoothingQuality = 'high';
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16;
      paint.drawImage(cutout, Math.cos(angle) * 10, Math.sin(angle) * 10);
    }
    paint.drawImage(image, ...crop, ...target);
    return bordered;
  }

  function render() {
    find('.remix-counter').textContent = line.value.length + ' / 16';
    if (!frame) return;
    ctx.clearRect(0, 0, size, size);
    if (background !== 'transparent') {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, size, size);
    }
    const text = line.value.trim();
    const chars = Array.from(text);
    const midpoint = Math.ceil(chars.length / 2);
    const lines = chars.length > 8 ? [chars.slice(0, midpoint).join(''), chars.slice(midpoint).join('')] : [text];
    ctx.drawImage(frame, 0, !text ? 58 : lines.length === 1 ? 9 : 0);
    canvas.setAttribute('aria-label', '表情预览，' + pose.label + '，' + text);
    if (!text) return;

    let fontSize = lines.length === 2 ? 80 : 123;
    const font = () => '900 ' + fontSize + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.font = font();
    const widest = Math.max(...lines.map(value => ctx.measureText(value).width));
    if (widest > 690) fontSize = Math.floor(fontSize * 690 / widest);
    ctx.font = font();
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((value, index) => {
      const y = lines.length === 2 ? 605 + 93 * index : 661;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = fontSize * 0.29;
      ctx.strokeText(value, 384, y);
      ctx.strokeStyle = '#121318';
      ctx.lineWidth = fontSize * 0.17;
      ctx.strokeText(value, 384, y);
      ctx.fillStyle = '#ffe13b';
      ctx.fillText(value, 384, y);
    });
  }

  function setChoice(list, index) {
    [...list.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  }

  async function selectPose(item) {
    const request = ++sequence;
    pose = item;
    if (!custom) line.value = item.line;
    save.disabled = true;
    notice.textContent = '';
    frame = null;
    ctx.clearRect(0, 0, size, size);
    setChoice(find('.remix-poses'), poses.indexOf(item));
    try {
      const image = await loadImage(item);
      if (sequence !== request) return;
      frame = buildCutout(image, item.crop);
      render();
      save.disabled = false;
    } catch {
      if (sequence === request) notice.textContent = '图片加载失败，请重新选择表情';
    }
  }

  function setBackground(index) {
    background = backgrounds[index][1];
    find('.remix-color-name').textContent = backgrounds[index][0];
    setChoice(find('.remix-colors'), index);
    render();
  }

  function option(list, name, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', name);
    button.title = name;
    button.addEventListener('click', onClick);
    list.append(button);
    return button;
  }

  function createOptions() {
    for (const item of poses) {
      const button = option(find('.remix-poses'), item.label, () => selectPose(item));
      const picture = document.createElement('img');
      picture.alt = '';
      picture.src = 'assets/gallery/' + item.id + '-thumb.webp';
      button.append(picture);
    }
    backgrounds.forEach(([name, color], index) => {
      const button = option(find('.remix-colors'), name, () => setBackground(index));
      button.style.setProperty('--swatch', color);
    });
  }

  line.addEventListener('input', () => { custom = true; render(); });
  find('.remix-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) sequence++;
  });
  save.addEventListener('click', () => {
    if (!frame) return;
    const filename = '点胖_' + pose.label + '.png';
    canvas.toBlob(blob => {
      if (!blob) { notice.textContent = '生成图片失败，请重试'; return; }
      const link = document.createElement('a');
      link.download = filename;
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }, 'image/png');
  });

  window.openRemix = id => {
    if (!find('.remix-poses').childElementCount) createOptions();
    custom = false;
    frame = null;
    setBackground(0);
    selectPose(poses.find(item => item.id === id) || poses[0]);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  };
})();

