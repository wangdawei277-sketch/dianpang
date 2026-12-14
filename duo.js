(() => {
  'use strict';

  const get = id => document.getElementById(id);
  const dialog = get('comboDialog');
  const input = get('photoFile');
  const zoom = get('photoZoom');
  const canvas = get('duo');
  const ctx = canvas.getContext('2d');
  const status = get('comboStatus');
  const save = get('saveCombo');
  const frame = { left: 42, top: 42, width: 710, height: 816 };
  const clamp = (x, bound) => Math.max(-bound, Math.min(bound, x));
  let stock;
  let photo;
  let selection = 0;
  let x = 0;
  let y = 0;
  let drag;
  let stamp;

  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '合影预览，拖动左侧照片或使用方向键调整位置');
  zoom.setAttribute('aria-label', '照片缩放');
  const boothNotice = document.createElement('span');
  boothNotice.setAttribute('role', 'status');
  boothNotice.id = 'duoNotice';
  get('fromBooth').after(boothNotice);

  async function readStock() {
    if (stock) return stock;
    const image = new Image();
    if (location.protocol === 'file:') {
      if (!window.DIANPANG_DUO_IMAGE) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'assets/stickers/duo-local.js';
          script.onload = () => { script.remove(); resolve(); };
          script.onerror = () => { script.remove(); reject(new Error('素材加载失败')); };
          document.head.append(script);
        });
      }
      image.src = window.DIANPANG_DUO_IMAGE;
    } else {
      image.src = 'assets/hero/pop.webp';
    }
    await image.decode();
    stock = image;
    return image;
  }

  function caption() {
    ctx.save();
    ctx.fillStyle = '#2346ec';
    ctx.font = 'italic 900 54px Arial, sans-serif';
    ctx.fillText('DIANPANG', 44, 962);
    ctx.fillStyle = '#151515';
    ctx.font = '900 52px "Microsoft YaHei", sans-serif';
    ctx.fillText('合拍馆', 400, 961);
    ctx.font = 'bold 44px "Courier New", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(stamp, 1476, 959);
    ctx.translate(760, 825);
    ctx.rotate(-0.15);
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      const radius = i % 2 ? 67 : 88;
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffe13b';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#141416';
    ctx.lineWidth = 5;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#141416';
    for (const z of [-17, 17]) {
      ctx.beginPath();
      ctx.ellipse(z, -12, 5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 36, .24, Math.PI - .24);
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();
  }

  function paint() {
    if (!photo) return;
    const { left, top, width, height } = frame;
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight) * Number(zoom.value);
    x = clamp(x, (photo.naturalWidth * scale - width) / 2);
    y = clamp(y, (photo.naturalHeight * scale - height) / 2);
    ctx.fillStyle = '#fffef9';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    const cropX = (photo.naturalWidth - width / scale) / 2 - x / scale;
    const cropY = (photo.naturalHeight - height / scale) / 2 - y / scale;
    ctx.drawImage(photo, cropX, cropY, width / scale, height / scale, left, top, width, height);
    const sourceWidth = stock.naturalHeight * width / height;
    ctx.drawImage(stock, stock.naturalWidth * .648 - sourceWidth / 2, 0,
      sourceWidth, stock.naturalHeight, 768, top, width, height);
    caption();
  }

  function choose() {
    input.value = '';
    input.click();
  }
  for (const id of ['choosePhoto', 'fromBooth', 'repick']) get(id).addEventListener('click', choose);

  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    const request = ++selection;
    const booth = get('photoDialog');
    const source = dialog.open ? dialog : booth.open ? booth : null;
    const message = dialog.open ? status : booth.open ? boothNotice : get('photoError');
    if (!/^image\/(jpeg|webp|png)$/.test(file.type)) {
      message.textContent = '请选择 JPG、PNG 或 WebP 照片';
      return;
    }
    const portrait = new Image();
    const url = URL.createObjectURL(file);
    portrait.src = url;
    message.textContent = '正在载入照片…';
    save.disabled = true;
    try {
      await Promise.all([portrait.decode(), readStock()]);
      if (request !== selection || (source && !source.open)) return;
      if (booth.open) booth.close();
      photo = portrait;
      stamp = new Date().toLocaleDateString('sv-SE').replaceAll('-', '.');
      x = y = 0;
      zoom.value = '1';
      paint();
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      message.textContent = '';
      status.textContent = '';
    } catch {
      if (request === selection) message.textContent = '照片加载失败，请换一张照片重试';
    } finally {
      URL.revokeObjectURL(url);
      if (request === selection) save.disabled = !photo;
      if (source && !source.open) message.textContent = '';
    }
  });

  zoom.addEventListener('input', paint);
  canvas.addEventListener('pointerdown', event => {
    if (!photo || drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, left: event.clientX, top: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const ratio = canvas.width / canvas.getBoundingClientRect().width;
    x += (event.clientX - drag.left) * ratio;
    y += (event.clientY - drag.top) * ratio;
    drag.left = event.clientX;
    drag.top = event.clientY;
    paint();
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', event => {
    const delta = event.shiftKey ? 50 : 12;
    if (event.key === 'ArrowLeft') x -= delta;
    else if (event.key === 'ArrowRight') x += delta;
    else if (event.key === 'ArrowUp') y -= delta;
    else if (event.key === 'ArrowDown') y += delta;
    else return;
    event.preventDefault();
    paint();
  });

  save.addEventListener('click', () => {
    if (!photo) return;
    const filename = '点胖合影_' + stamp + '.png';
    canvas.toBlob(blob => {
      if (!blob) { status.textContent = '保存失败，请重试'; return; }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }, 'image/png');
  });
  get('closeCombo').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    selection++;
    drag = photo = null;
    input.value = '';
    x = y = 0;
    zoom.value = '1';
    status.textContent = '';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
})();

