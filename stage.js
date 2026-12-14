(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const track = get('track'), player = get('soundToggle'), seek = get('seek');
  const wave = get('wave'), rain = get('rain');
  const ctx = wave.getContext('2d'), drops = rain.getContext('2d');
  const peaks = window.nightPeaks;
  const home = get('home');
  const motion = get('motionToggle');
  const prefName='dianpang:portrait-motion';
  let optIn=null;
  try { if (localStorage.getItem(prefName)==='off') optIn=false; } catch {}
  const moving=()=>optIn ?? !reduced.matches;
  motion.onclick=()=>{
    optIn=!moving();
    try {
      if(optIn)localStorage.removeItem(prefName);
      else localStorage.setItem(prefName,'off');
    }catch{}
    resetView();
  };
  const streaks = Array.from({ length:130 }, () => ({
    x:Math.random(), y:Math.random(), size:.32 + Math.random() * .68
  }));
  let frame, lastDraw = 0;
  function paintWave() {
    const width = wave.width, height = wave.height, middle = height / 2;
    const progress = Number(seek.value) / Number(seek.max);
    const value = Math.max(0, Math.min(1,progress));
    ctx.clearRect(0,0,width,height);
    const n = Math.min(peaks.length,Math.floor(wave.clientWidth / 6));
    const spacing = width / n;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2,spacing * .47);
    for (let i=0;i<n;i++) {
      const phase = (i+.5)/n;
      const amplitude = (peaks[Math.floor(phase*peaks.length)]/255)**1.55;
      const pulse = track.paused || reduced.matches ? 1 : .79 + .21*Math.cos(i*.45+track.currentTime*9);
      const half = Math.max(.5,amplitude*height*.40*pulse);
      const x = (i+.5)*spacing;
      ctx.beginPath();
      ctx.strokeStyle = phase <= value || track.paused && !value ? '#23f6eb' : '#eafcffa1';
      ctx.moveTo(x,middle-half);
      ctx.lineTo(x,middle+half);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(10+(width-20)*value,middle,Math.min(11,height*.125),0,Math.PI*2);
    ctx.fill();
  }
  function updateTime(){
    seek.value = track.currentTime;
    seek.setAttribute('aria-valuetext', Math.floor(track.currentTime)+' 秒');
    paintWave();
  }
  function paintScene(t) {
    if (home.hidden || document.hidden) return;
    if (t-lastDraw>32) {
      const delta = Math.min(50,t-lastDraw);
      lastDraw=t;
      if (!track.paused) updateTime();
      if (moving()) {
        window.DPNight?.advance(delta);
        drops.clearRect(0,0,rain.width,rain.height);
        for (const line of streaks) {
          line.y=(line.y+delta*.00076*line.size)%1.12;
          const x=line.x*rain.width, y=line.y*rain.height, length=52*line.size;
          drops.beginPath();
          drops.strokeStyle='rgba(179,232,255,'+(.16*line.size)+')';
          drops.lineWidth=.7*line.size;
          drops.moveTo(x,y-length);
          drops.lineTo(x-2*line.size,y);
          drops.stroke();
        }
      }
    }
    if (moving() || !track.paused) frame=requestAnimationFrame(paintScene);
  }
  function resetView(){
    cancelAnimationFrame(frame);
    if (home.hidden || document.hidden) {
      track.pause();
      return;
    }
    motion.setAttribute('aria-pressed',String(moving()));
    motion.title=moving()?'暂停呼吸和雨丝':'开启呼吸和雨丝';
    window.DPNight?.sync(moving());
    lastDraw=performance.now()-34;
    rain.width=home.clientWidth;
    rain.height=home.clientHeight;
    wave.width=wave.clientWidth*2;
    wave.height=wave.clientHeight*2;
    paintWave();
    frame=requestAnimationFrame(paintScene);
  }
  window.addEventListener('dianpang:room',resetView);
  window.addEventListener('resize',resetView);
  document.addEventListener('visibilitychange',resetView);
  reduced.addEventListener('change',()=>{if(reduced.matches)optIn=null;resetView()});
  player.addEventListener('click',async () => {
    if (!track.paused) { track.pause(); return; }
    try {
      track.volume=.5;
      await track.play();
    } catch {
      get('soundStatus').textContent='音乐加载失败，请重试。';
    }
  });
  function playerState(){
    const label=track.paused?'播放配乐':'暂停配乐';
    player.setAttribute('aria-label',label);
    player.title=label+'《霓虹雨夜》';
    player.classList.toggle('playing',!track.paused);
    resetView();
  }
  track.addEventListener('play',playerState);
  track.addEventListener('pause',playerState);
  track.addEventListener('loadedmetadata',() => {seek.max=track.duration;});
  seek.addEventListener('input',() => {track.currentTime=Number(seek.value);paintWave();});
  const street=get('streetArt');
  const scenes=[
    ['surprise','street','吃惊地举起双手'],
    ['shrug','street-shrug','摊开双手'],
    ['hello','street-hello','笑着挥手']
  ];
  let current=0;
  get('shuffle').addEventListener('click',()=>{
    current=(current+1)%scenes.length;
    const [,asset,pose]=scenes[current];
    street.classList.remove('swapping');
    street.alt='点胖'+pose;
    street.onload=()=>street.classList.add('swapping');
    street.src='assets/hero/'+asset+'.webp';
    get('reaction').textContent=street.alt;
  });
  get('makeCurrent').onclick=()=>window.openRemix(scenes[current][0]);
  for(const button of document.querySelectorAll('[data-remix]')){
    button.onclick=()=>window.openRemix(button.dataset.remix);
  }
  get('showWall').onclick=()=>{
    get('galleryTitle').focus({preventScroll:true});
    get('album').scrollIntoView({block:'start',behavior:reduced.matches?'instant':'smooth'});
  };
  const studio=document.querySelector('.studio-scene');
  const portal=studio.querySelector('.portal');
  studio.addEventListener('pointermove',e=>{
    if(reduced.matches || e.pointerType!=='mouse')return;
    const rect=studio.getBoundingClientRect();
    const dx=(e.clientX-rect.left)/rect.width-.5;
    const dy=(e.clientY-rect.top)/rect.height-.5;
    portal.style.transform='perspective(1400px) scale(1.042) rotateY('+dx*3+'deg) rotateX('+(-dy*3)+'deg)';
  });
  studio.addEventListener('pointerleave',()=>portal.style.removeProperty('transform'));
})();
