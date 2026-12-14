(() => {
  'use strict';

  const run = document.getElementById('run');
  if (!run) return;
  const get = id => document.getElementById(id);
  run.innerHTML = `
    <canvas id="runCanvas" tabindex="0" aria-label="点胖快跑，按空格或点击跳跃，空中可以再跳一次" aria-describedby="runGuide"></canvas>
    <div class="run-hud">
      <canvas id="runLives" width="37" height="9" role="img" aria-label="剩余 3 颗心"></canvas>
      <div class="run-cups"><canvas id="runTea" width="15" height="20" aria-hidden="true"></canvas><b id="runCups" aria-label="奶茶数量">0</b></div>
      <div class="run-score"><span>得分</span><strong id="runScore">00000</strong></div>
      <div class="run-best"><span>最高分</span><strong id="runBest">00000</strong></div>
      <button type="button" id="runPause" aria-label="暂停游戏" title="暂停游戏 (P)" hidden><i></i></button>
    </div>
    <div class="run-intro">
      <h1><span class="sr-only">点胖快跑</span><canvas id="runLogo" width="92" height="24" aria-hidden="true"></canvas></h1>
      <div class="run-subtitle">下班大逃亡</div>
    </div>
    <div class="run-curtain" hidden></div>
    <div class="run-prompt">
      <div class="run-results" hidden>
        <h2 id="runHeading"></h2>
        <p>得分 <b id="runTotal"></b>　奶茶 <b id="runCount"></b> 杯</p>
        <small id="runRecord"></small>
      </div>
      <button class="run-action" type="button" id="runStart">开始游戏</button>
      <button class="run-action" type="button" id="runResume" hidden>继续游戏</button>
      <button class="run-action" type="button" id="runReplay" hidden>再跑一次</button>
    </div>
    <p class="run-instructions" id="runGuide">
      <span><span class="run-key">点击或按空格</span><span class="run-tap">轻点屏幕</span>跳跃，空中可再跳一次</span>
      <span>躲开加班通知，收集奶茶</span>
    </p>
    <span class="sr-only" role="status" id="runMessage"></span>`;

  const canvas = get('runCanvas');
  const c = canvas.getContext('2d', { alpha: false });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#140e34';
  const pink = '#ff4e9d';
  const mint = '#74fff1';
  const gold = '#ffe887';
  const fill = (ctx, color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const rect = (color, x, y, w, h) => fill(c, color, x, y, w, h);
  const drawBitmap = (ctx, rows, paint, x, y) => {
    rows.forEach((line, row) => {
      for (let i = 0; i < line.length; i++) {
        const color = paint[line[i]];
        if (color) fill(ctx, color, x+i, y+row, 1, 1);
      }
    });
  };
  function sheet(width, height, paint) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    paint(image.getContext('2d'));
    return image;
  }
  function gradient(ctx, top, bottom, stops) {
    const brush = ctx.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([point, color]) => brush.addColorStop(point, color));
    return brush;
  }

  // Four lettering masks for the arcade marquee, with a stepped forward slant.
  const letters = [
    ['.......##.......','.......##.......','.......########.','.......########.','.......##.......','..############..','..############..','..##........##..','..##........##..','..############..','..############..','................','..##.##..##..##.','.##..##..##..##.','##....##..##..##','##....##..##..##'],
    ['........##......','.#####..##...##.','.##.##..##..##..','.##.##..##..##..','.#####..##......','.#####.#########','.##.##.#########','.##.##....##....','.#####....##....','.#####.#########','.##.##.#########','.##.##....##....','.##.##....##....','##..##....##....','##.###....##....','##.###....##....'],
    ['..##.....##.....','..##.....##.....','..##..########..','..##..########..','####.#...##.##..','####.#...##.##..','####.....##.##..','####.###########','..##.###########','..##....####....','..##....####....','..##...##..##...','..##...##..##...','..##..##....##..','..##.##......###','..##.##.......##'],
    ['.........##.....','######...##.....','######..########','##..##..########','##..##.##.....##','######.######.##','######..#####.##','..##....##.##.##','..####..#####.##','#######.#####.##','####....##...###','####....##...###','####.##.##......','#######.##....##','######..########','##......########']
  ];
  function marquee() {
    const ctx = get('runLogo').getContext('2d');
    const pixels = [];
    letters.forEach((mask, n) => mask.forEach((line, row) => {
      for (let i = 0; i < 16; i++) if (line[i] === '#') pixels.push([8+n*19+i+Math.floor((16-row)/5), 2+row]);
    }));
    for (const [dy, spread, color] of [[3, 2, '#100924'], [3, 1, '#fb2465'], [1, 1, '#ff9516'], [0, 1, '#291041']]) {
      for (const [x,y] of pixels) fill(ctx, color, x-spread, y-spread+dy, 2*spread+1, 2*spread+1);
    }
    for (const [x,y] of pixels) fill(ctx, y<6?'#fffde1':y<10?'#fff7a4':y<14?'#ffe744':'#ffbf22', x, y, 1, 1);
    for (const [x,y,w] of [[2,7,6],[0,10,7],[3,13,3],[85,7,7],[86,10,4],[85,13,3]]) fill(ctx,mint,x,y,w,1);
  }
  marquee();

  const cup = sheet(15, 20, ctx => drawBitmap(ctx, [
    '.........kkk...','.........kgk...','........kgkk...','........kgk....','..kkkkkkkkkkk..',
    '.kwwwwwwwwwwkk.','kwwppppppppppwk','kpppppppppppppk','.kkkkkkkkkkkkk.',
    '..kwwyyyyyyok..','..kwyyyyyyyok..','..kwyyyyyyyok..','..kwooooooook..',
    '...kwooooooK...','...kokookook...','...kookooook...','...kokookook...','...kwwwwwwwk...','....kkkkkkk....'
  ], {k:ink,K:ink,g:mint,w:'#fff6cf',p:'#fa62b0',y:'#ffcf5f',o:'#e28a48'}, 0, 0));
  get('runTea').getContext('2d').drawImage(cup, 0, 0);
  const heart = ['.###..###.', '##########', '##########', '##########', '.########.', '..######..', '...####...', '....##....'];
  function livesMeter() {
    const panel = get('runLives');
    const ctx = panel.getContext('2d');
    ctx.clearRect(0,0,panel.width,panel.height);
    for (let i=0;i<3;i++) {
      drawBitmap(ctx,heart,{'#':i<lives?'#ff4787':'#583666'},i*13,0);
      if (i<lives) fill(ctx,'#ffb6c6',i*13+1,1,2,1);
    }
    panel.setAttribute('aria-label','剩余 '+lives+' 颗心');
  }

  const face = sheet(29, 25, ctx => drawBitmap(ctx, [
    '.........kkk.....kk..........',
    '......kkknnnkkkkknnkkk.......',
    '....kknnnnnnnnnnnnnnnnkk.....',
    '..kkntsnnnnnnnnnnnnnnnnnk....',
    '...kntsssnnnnnnnnnnnnnnnnk...',
    '..kntsnnsnnnnnnnnnnnnnnnnnk..',
    '.kknsnnnnnnnnnnnknnnnnnnnnk..',
    '..knnnnnnnnnnnkkppkkknnnnnnk.',
    '.knnnnnnnnkkkpppaaaaakknnnnk.',
    '.knnnnnnkkppaaaaaaaaaaakkkk..',
    '.knnnnnkppaaaaaaaaaaawwaak...',
    '.knnnnkpaaakkkkaaaaakkkaak...',
    '..knnkppaaaaaakkaaakaawaaak..',
    '..knnkppaaaakkkkaaaaakkkaak..',
    '..kpppppaaawkwwkaaaawkwkaak..',
    '.kpapppaaaawkbbkaaaawkbkaak..',
    '.kpappaaaaaakkkaaaaaakkkaaak.',
    '..kppppaarrrraaaaappaaaaaaak.',
    '...kkpppaarrraaaaaaaaarrrrak.',
    '.....kpppaaaaaaakkkkkaaaapk..',
    '......kpppaaaaaaawwaaaaapk...',
    '.......kkpppaaaaaaaaaaapk....',
    '.........kkkppppppppppkk.....',
    '............kkkkkkkkkk.......'
  ],{k:'#100c29',n:'#211831',s:'#46426b',t:'#6580af',p:'#e98c64',a:'#ffc493',w:'#fff9db',r:'#fd8c77',b:'#472c43'},0,0));
  const hoodie = sheet(27, 17, ctx => drawBitmap(ctx, [
    '...kkkkkkkkkkkkkkkkk......',
    '..kmyyyyyyooorrrroook.....',
    '.kmyyooooorrkkkroooook....',
    'kmoyooorrrkkyooyroooyk....',
    'kmorrrrkkkooyoooyoooyyk...',
    '.krrrkkroooowooowooooyk...',
    '..kkkroooooowooowooooyyk..',
    '...krooooooowooowooooyyk..',
    '..kroooooooooooooooooyyk..',
    '..kroooooooorrrrrrroooyk..',
    '..krooooooorkoooooroooyk..',
    '..krooooooroooooooroooyk..',
    '..krrroooooorrrrrrrooork..',
    '...krrrrrrrrrrrrrrrrrrk...',
    '....kkkkkkkkkkkkkkkkkk....'
  ],{k:ink,r:'#d64532',m:'#78fff2',y:'#ffcf45',o:'#ff7923',w:'#fff3b0'},0,0));

  function runner(x, floor, time, air, hurt) {
    c.save();
    c.translate(Math.round(x),Math.round(floor));
    const stride = air ? .92 : Math.sin(time*15);
    const lift = air ? 0 : Math.round(Math.abs(Math.cos(time*15))*2);
    const leg = (dir, far) => {
      const foot = Math.round(dir*stride*9);
      const knee = Math.round(dir*stride*5);
      const up = air ? (far?3:5) : Math.round(Math.max(0,-dir*stride)*5);
      rect(ink,knee-5,-12-lift,9,8);
      rect(far?'#30235c':'#464584',knee-4,-11-lift,7,5);
      rect(ink,foot-5,-8-up,9,7);
      rect(far?'#261e51':'#455990',foot-4,-8-up,6,5);
      rect(ink,foot-5,-5-up,12,5);
      rect('#f1f0ed',foot-4,-4-up,7,3);
      rect('#73e3df',foot-4,-2-up,10,1);
    };
    leg(-1,true);
    leg(1,false);
    c.translate(0,-lift);
    const arm = Math.round(stride*6);
    rect(ink,4,-21,13-arm,7);
    rect('#ed5b26',5,-20,11-arm,5);
    rect(ink,13-arm,-23,6,7);
    rect('#ffbb8b',14-arm,-22,4,5);
    c.drawImage(hoodie,-15,-24);
    rect(ink,-12+arm,-19,Math.max(11,13-arm),7);
    rect('#fa7926',-11+arm,-18,Math.max(9,11-arm),5);
    rect('#ffc347',-11+arm,-18,7,1);
    rect(ink,-5+arm,-21,7,7);
    rect('#ffb484',-4+arm,-20,5,5);
    c.drawImage(face,-13,-43);
    if (hurt) {
      rect('#ffc493',-2,-30,15,4);
      rect(ink,-1,-29,5,1); rect(ink,8,-29,4,1);
      rect(ink,3,-24,5,2);
    }
    c.restore();
  }

  let width=520, height=294, floor=238, heroX=96;
  let backdrop, farCity, city, rail;
  let seed=42;
  function random(max) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296 * max);
  }

  function sky(ctx) {
    const horizon = floor * .82;
    fill(ctx,gradient(ctx,0,horizon,[[0,'#090b32'],[.27,'#202060'],[.59,'#5d3499'],[.82,'#e254a0'],[1,'#fd9674']]),0,0,width,height);
    for(let i=0;i<width*.5;i++) {
      const x=random(width), y=random(horizon*.85);
      fill(ctx,i%3?'#a5a6eb':'#ffecbf',x,y,1,1);
      if(i%17===0) {
        fill(ctx,'#ffdfd8',x-1,y,3,1);
        fill(ctx,'#ffdfd8',x,y-1,1,3);
      }
    }
    const moonX=Math.round(width*.806), moonY=Math.round(horizon*(width<345?.28:.417));
    const radius=Math.min(Math.floor(width*.081), Math.round(horizon*.185));
    const glow=ctx.createRadialGradient(moonX,moonY,0,moonX,moonY,radius*2.1);
    glow.addColorStop(0,'#ffaccad0'); glow.addColorStop(1,'#ff6aa900');
    fill(ctx,glow,0,0,width,height);
    const sunset=gradient(ctx,moonY-radius,moonY+radius,[[0,'#fff4c2'],[.5,'#ffc19c'],[1,'#fb649e']]);
    for(let dy=-radius;dy<radius;dy++) {
      const half=Math.round(Math.sqrt(radius*radius-dy*dy));
      if(dy>radius*.16 && dy%5===0)continue;
      fill(ctx,sunset,moonX-half,moonY+dy,half*2,1);
    }
    for(let i=0;i<34;i++) {
      const x=random(width),y=random(horizon*.45)+Math.round(horizon*.34);
      const w=random(52)+11;
      fill(ctx,'#cc76d228',x,y,w,2);
      fill(ctx,'#ffc0dd38',x+6,y+2,w+10,1);
      if(i%2)fill(ctx,'#cc76d242',x+9,y-3,w*.6,3);
    }
  }

  function skyline(ctx, distant) {
    const base=floor;
    const lightPalette=distant?['#a680cc','#c191ca','#ee7fa9']:['#558af7','#8e53d7','#ff7ca8','#50e1f4','#ffc28a'];
    const colors=distant?['#67449d','#584098','#744694']:['#271a53','#1d194e','#352465','#201c57'];
    for (let x=0;x<ctx.canvas.width;) {
      const w=Math.min(ctx.canvas.width-x, distant?10+random(23):23+random(38));
      const tall=random(5)===0;
      const h=distant?Math.round(base*(.25+random(23)/100))+(tall?29:0):Math.round(base*.16)+random(40)+(tall?32:0);
      const y=base-h;
      const tint=colors[random(colors.length)];
      const trim=lightPalette[random(lightPalette.length)];
      fill(ctx,tint,x,y,w,h);
      fill(ctx,'#1b14464a',x,y,Math.min(7,w),h);
      fill(ctx,trim,x+1,y,w-2,1);
      if(tall && w>13) {
        fill(ctx,tint,x+4,y-6,w-8,6);
        fill(ctx,tint,x+9,y-18,2,13);
        fill(ctx,'#ff8eaa',x+9,y-19,2,2);
        fill(ctx,trim,x+4,y-6,w-8,1);
        if(!distant)fill(ctx,trim,x+w-3,y+2,1,h-2);
      }
      const colWidth=distant?4:7;
      const windowWidth=distant?2:4;
      for(let yy=y+4;yy<base-4;yy+=distant?5:7){
        for(let xx=x+3;xx<x+w-4;xx+=colWidth) {
          if(random(5)<2)continue;
          const shade=random(4)===0?lightPalette[random(lightPalette.length)]:trim;
          ctx.globalAlpha=(random(6)+2)/9;
          fill(ctx,shade,xx,yy,windowWidth,2);
        }
        if(!distant&&random(6)===1)fill(ctx,'#1a1647',x,yy+3,w,2);
      }
      ctx.globalAlpha=1;
      x+=w;
    }
  }
  function foreground(ctx) {
    const ground=floor-3;
    for (let x=0;x<ctx.canvas.width;x+=142) {
      const signTop=ground-64-random(24);
      fill(ctx,'#191438',x+16,signTop+3,2,ground-signTop);
      fill(ctx,'#624574',x+18,signTop+3,1,ground-signTop);
      fill(ctx,'#191438',x+14,signTop,27,4);
      fill(ctx,'#76e9f7',x+15,signTop,23,1);
      fill(ctx,'#ffe1aa',x+29,signTop+3,11,2);
      const glow=ctx.createLinearGradient(0,signTop,0,ground);
      glow.addColorStop(0,'#ffe6b954'); glow.addColorStop(1,'#ffe6b900');
      for(let i=0;i<50;i++)fill(ctx,glow,x+30-i*.32,signTop+5+i,10+Math.round(i*.66),1);
      if(x%284===0){
        const label=x%568===0?'24H':'OPEN';
        fill(ctx,'#140f3c',x+75,ground-61,35,21);
        fill(ctx,'#402052',x+76,ground-60,33,19);
        ctx.strokeStyle=pink;
        ctx.lineWidth=1;
        ctx.strokeRect(x+77.5,ground-58.5,30,16);
        ctx.fillStyle='#ff9fca';ctx.textAlign='center';
        ctx.font='900 11px monospace';ctx.fillText(label,x+92,ground-47);
        fill(ctx,'#261738',x+81,ground-40,2,20);
        fill(ctx,'#261738',x+104,ground-40,2,20);
      }
    }
    fill(ctx,'#18123f',0,ground-24,ctx.canvas.width,25);
    fill(ctx,'#6765bb',0,ground-25,ctx.canvas.width,2);
    fill(ctx,'#81dee9',0,ground-25,ctx.canvas.width,1);
    for(let x=0;x<ctx.canvas.width;x+=26) {
      fill(ctx,'#31295c',x,ground-22,23,17);
      fill(ctx,'#473379',x,ground-22,1,15);
      fill(ctx,'#1a1744',x,ground-11,23,5);
      fill(ctx,x%52?'#6355b1':'#784895',x+3,ground-20,16,1);
      fill(ctx,'#332154',x+5,ground-29,4,5);
    }
  }
  function resize(){
    if(run.hidden || !run.clientHeight)return;
    const aspect=run.clientWidth/run.clientHeight;
    height=Math.max(282,Math.round(228/aspect));
    width=Math.round(height*aspect);
    floor=Math.round(height*.797);
    heroX=Math.max(38,Math.round(width*.174));
    canvas.width=width;canvas.height=height;
    c.imageSmoothingEnabled=false;
    seed=75;
    backdrop=sheet(width,height,sky);
    farCity=sheet(650,height,ctx=>skyline(ctx,true));
    city=sheet(692,height,ctx=>skyline(ctx,false));
    rail=sheet(568,height,foreground);
    draw();
  }
  function tiled(layer,x) {
    for(let at=-Math.floor(x%layer.width);at<width;at+=layer.width)c.drawImage(layer,at,0);
  }
  function street() {
    c.drawImage(backdrop,0,0);
    tiled(farCity,scroll*.11);
    tiled(city,scroll*.25);
    tiled(rail,scroll*.52);
    rect('#120f31',0,floor-5,width,5);
    rect('#4488bc',0,floor-4,width,2);
    rect('#74f8ff',0,floor,width,2);
    rect('#df5ca6',0,floor+2,width,2);
    rect(gradient(c,floor+4,height,[[0,'#453475'],[.25,'#252059'],[1,'#0e0c2e']]),0,floor+4,width,height-floor);
    for(let i=0;i<64;i++) {
      const x=((i*83-scroll*.93)%(width+45)+(width+45))%(width+45)-40;
      const y=floor+6+(i*13)%Math.round((height-floor)*.87);
      rect(i%2?'#e26aff32':'#32faf72c',x,y,7+(i%26),1);
    }
    for(let i=0;i<width+86;i+=43) {
      const x=i-scroll%43;
      rect('#5f4f96',x,floor+4,39,2);
      rect('#f5799f',x+2,floor+7,18,1);
      rect('#6865ba',x+1,floor+13,33,1);
      rect('#2f225c',x-1,floor+5,2,8);
    }
    for(let i=0;i<width+75;i+=75) rect('#655583',i-scroll%75,height-5,50,2);
  }

  const notice=sheet(31,26,ctx=>{
    fill(ctx,ink,0,4,29,21);
    fill(ctx,'#f92565',1,5,27,18);
    fill(ctx,'#ffb2ac',2,6,25,2);
    fill(ctx,'#aa184d',2,21,25,2);
    fill(ctx,'#ffeedd',4,10,20,9);
    fill(ctx,'#e34972',4,10,20,1);
    for(let i=0;i<5;i++){
      fill(ctx,'#d82353',4+i*2,11+i,2,1);
      fill(ctx,'#d82353',22-i*2,11+i,2,1);
    }
    fill(ctx,ink,20,0,10,13);
    fill(ctx,'#ff4854',21,1,8,11);
    fill(ctx,'#fffdd5',24,2,2,5);
    fill(ctx,'#fffdd5',24,9,2,2);
  });
  const scoreText = n => String(Math.floor(n)).padStart(5,'0');
  const sound = name => window.DP?.sound(name);
  let state='ready', best=0, previousBest=0, lives=3, cups=0;
  let scroll=0, age=0, sceneTime=0, meters=0, bonus=0, altitude=0, velocity=0, jumps=0;
  let invulnerable=0, flash=0, jumpBuffer=0, sequence=0, lastObstacle=0;
  let active=false, lastTime=0, raf=0, loadedBest=false;
  let items=[], sparks=[];
  const score = () => Math.floor(meters/6)+bonus;
  function showStats() {
    get('runScore').textContent=scoreText(score());
    get('runBest').textContent=scoreText(Math.max(score(),best));
    get('runCups').textContent=String(cups);
  }
  function saveBest(){
    if(score()<=best)return;
    best=score();
    window.DP?.set('runner',{best});
  }
  function setState(value) {
    state=value;
    run.dataset.state=value;
    const over=state==='over';
    const paused=state==='paused';
    run.querySelector('.run-intro').hidden=state!=='ready';
    run.querySelector('.run-curtain').hidden=!over&&!paused;
    run.querySelector('.run-results').hidden=!over&&!paused;
    get('runStart').hidden=state!=='ready';
    get('runResume').hidden=!paused;
    get('runReplay').hidden=!over;
    get('runPause').hidden=state!=='playing';
    if(paused||over) {
      saveBest();
      get('runHeading').textContent=paused?'游戏暂停':'被抓去加班了！';
      get('runTotal').textContent=String(score());
      get('runCount').textContent=String(cups);
      get('runRecord').textContent=paused?'进度已保留':(score()>previousBest?'刷新最高分！':'最高分 '+best);
      get('runMessage').textContent=get('runHeading').textContent+'，得分 '+score()+'，奶茶 '+cups+' 杯。';
    }
    showStats();
    draw();
  }
  function cueFrame() {
    if (!raf && active && !document.hidden && (state==='playing'||(state==='ready'&&!reduced.matches))) raf=requestAnimationFrame(frame);
  }
  function start(){
    age=meters=scroll=bonus=altitude=velocity=jumps=cups=invulnerable=flash=jumpBuffer=sequence=0;
    previousBest=best;
    lives=3;
    sparks=[];
    items=[{x:90,y:17,cup:true},{x:150,y:20,cup:true},{x:262,y:0,cup:false},{x:262,y:76,cup:true}];
    lastObstacle=262;
    lastTime=0;
    livesMeter();
    setState('playing');
    get('runMessage').textContent='开始奔跑，按空格或点击跳跃。';
    canvas.focus({preventScroll:true});
    sound('tap');
    cueFrame();
  }
  function pause(){
    if (state!=='playing')return;
    setState('paused');
    if(!run.hidden)get('runResume').focus({preventScroll:true});
  }
  function resume(){
    if(state!=='paused')return;
    lastTime=0;
    setState('playing');
    canvas.focus({preventScroll:true});
    sound('tap');
    cueFrame();
  }
  function burst(x,y,color,text) {
    if(!reduced.matches)for(let i=0;i<11;i++){
      sparks.push({x,y,dx:Math.random()*94-50,dy:-Math.random()*88,life:.34+Math.random()*.19,color:i%2?color:'#fffbd4'});
    }
    if(text)sparks.push({x,y,dx:0,dy:-33,life:.62,color,text});
  }
  function jump(){
    if(state!=='playing')return;
    if(jumps>=2) {
      if(altitude<19 && velocity<0)jumpBuffer=.11;
      return;
    }
    jumps++;
    velocity=jumps===1 ? 248 : 222;
    if(!reduced.matches)burst(heroX-6,floor-altitude-4,jumps===1?mint:gold);
    sound('jump');
  }
  function input() {
    if(state==='playing')jump();
    else if(state==='paused')resume();
    else start();
  }
  function addCourse(speed) {
    // Keep reaction time and the minimum landing gap stable as the speed rises.
    while(lastObstacle<meters+width+80) {
      sequence++;
      const gap=speed*(1.45+Math.random()*.63)+(sequence%4===0?56:0);
      const x=lastObstacle+gap;
      items.push({x,y:0,cup:false});
      if(sequence%4===0)items.push({x:x+33,y:0,cup:false});
      if(sequence%3===0) {
        items.push({x:x-24,y:57,cup:true},{x,y:90,cup:true},{x:x+24,y:60,cup:true});
      } else {
        items.push({x:lastObstacle+gap*.49,y:19,cup:true},{x,y:69,cup:true});
      }
      lastObstacle=x+(sequence%4===0?33:0);
    }
  }
  function step(dt) {
    age+=dt;
    const speed=Math.min(178,94+age*1.4);
    meters+=dt*speed;
    scroll=meters;
    addCourse(speed);
    invulnerable=Math.max(0,invulnerable-dt);
    flash=Math.max(0,flash-dt);
    if (jumps) {
      velocity-=555*dt;
      altitude+=velocity*dt;
      jumpBuffer=Math.max(0,jumpBuffer-dt);
      if(altitude<=0) {
        altitude=velocity=jumps=0;
        if(jumpBuffer>0) {jumpBuffer=0;jump();}
      }
    }
    for(const item of items) {
      const dx=item.x-meters;
      if(item.used || Math.abs(dx)>25)continue;
      if(item.cup && Math.abs(dx)<17 && item.y>altitude-5 && item.y<altitude+46) {
        item.used=true;
        cups++;
        bonus+=25;
        sound('coin');
        burst(heroX+dx,floor-item.y-7,gold,'+25');
        if(cups===1)window.DP?.egg('run');
      } else if(!item.cup&&Math.abs(dx)<18&&altitude<19&&invulnerable<=0) {
        item.used=true;
        lives--;
        livesMeter();
        invulnerable=1.22;
        flash=.14;
        burst(heroX,floor-altitude-36,'#ff75ac','-1');
        get('runMessage').textContent='碰到加班通知，还剩 '+lives+' 颗心。';
        if(!lives){
          sound('over');
          setState('over');
          get('runReplay').focus({preventScroll:true});
          return;
        }
        sound('tap');
      }
    }
    items=items.filter(item=>!item.used&&item.x>meters-heroX-40);
    for(const speck of sparks){
      speck.x+=speck.dx*dt;
      speck.y+=speck.dy*dt;
      if(!speck.text)speck.dy+=190*dt;
      speck.life-=dt;
    }
    sparks=sparks.filter(p=>p.life>0);
  }

  function tea(x,y) {
    const bob=Math.round(Math.sin(sceneTime*4+x*.027)*1.7);
    c.drawImage(cup,Math.round(x)-7,Math.round(y)+bob-10);
    const d=Math.round(Math.sin(sceneTime*5+x)*2);
    rect(gold,x+8,y-9+d,1,5);
    rect('#fff8d7',x+6,y-7+d,5,1);
  }
  const labelImage = sheet(26, 13, ctx => {
    fill(ctx, ink, 0, 0, 26, 13);
    const strokes = [
      '...##...........#...#.',
      '...##.......###.#...#.',
      '######.####..#..#..###',
      '...#.#.#..#..#..##..#.',
      '...#.#.#..#.###.#.#.#.',
      '..#..#.#..#..#..#.#.#.',
      '..#..#.#..#..#..#...#.',
      '..#..#.#..#..#.##...#.',
      '.#.#.#.####.###.#..###',
      '#...##.#..#....#......'
    ];
    drawBitmap(ctx, strokes, {'#':'#fff1c9'}, 2, 1);
  });
  function envelope(x) {
    c.drawImage(notice,Math.round(x)-15,floor-25);
    c.drawImage(labelImage,Math.round(x)-13,floor-40);
  }
  function draw() {
    if(!backdrop || run.hidden)return;
    c.save();
    if(flash>0 && !reduced.matches && state==='playing')c.translate(Math.round(2*Math.sin(age*124)),0);
    street();
    if(state==='ready'){
      for(let i=0;i<3;i++)tea(width*(.4+.09*i),floor-25-[0,12,0][i]);
      envelope(Math.round(width*.8));
    } else {
      for(const item of items) {
        const x=Math.round(heroX+item.x-meters);
        if(item.used||x>width+18||x<-18)continue;
        if(item.cup)tea(x,floor-item.y);
        else envelope(x);
      }
    }
    rect('#090a2f88',heroX-15,floor-1,30,3);
    if(invulnerable>0 && state==='playing' && !reduced.matches && Math.floor(invulnerable*10)%2)c.globalAlpha=.45;
    runner(heroX,floor-altitude,sceneTime,invulnerable>.9);
    c.globalAlpha=1;
    for(const p of sparks) {
      c.globalAlpha=Math.min(1,p.life*6);
      if(p.text) {
        c.font='bold 12px monospace';c.textAlign='center';c.lineWidth=3;c.strokeStyle=ink;
        c.strokeText(p.text,p.x,p.y);c.fillStyle=p.color;c.fillText(p.text,p.x,p.y);
      } else rect(p.color,p.x,p.y,2,2);
    }
    c.restore();
  }
  function frame(time) {
    raf=0;
    if(!active||document.hidden)return;
    let dt=lastTime?Math.min(.08,(time-lastTime)/1000):0;
    lastTime=time;
    if(state==='playing'){
      sceneTime+=dt;
      while(dt>0 && state==='playing') {
        const tick=Math.min(dt,1/120);
        step(tick);
        dt-=tick;
      }
      if(get('runScore').textContent!==scoreText(score()))showStats();
    } else if(state==='ready'&&!reduced.matches) {
      sceneTime+=dt*.69;
      scroll+=dt*24;
    }
    draw();
    cueFrame();
  }
  function route() {
    active=!run.hidden&&document.body.dataset.room==='run';
    if(!active) {
      cancelAnimationFrame(raf);
      raf=0;
      pause();
      return;
    }
    if(!loadedBest) {
      const stored=window.DP?.get('runner',{best:0});
      best=Math.max(0,Number(stored?.best??stored)||0);
      loadedBest=true;
    }
    resize();
    showStats();
    lastTime=0;
    cueFrame();
  }
  get('runStart').addEventListener('click',start);
  get('runReplay').addEventListener('click',start);
  get('runResume').addEventListener('click',resume);
  get('runPause').addEventListener('click',pause);
  canvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!event.isPrimary)return;
    event.preventDefault();
    input();
  });
  window.addEventListener('keydown',event=>{
    if(!active||event.ctrlKey||event.altKey||event.metaKey||event.defaultPrevented||document.querySelector('dialog[open]'))return;
    if(event.target.closest('input,textarea,select,[contenteditable="true"]'))return;
    if(document.getElementById('menuToggle')?.getAttribute('aria-expanded')==='true')return;
    if(event.code==='Space' && event.target.closest('a,button'))return;
    if(!['ArrowUp','Space','KeyW','Escape','KeyP'].includes(event.code))return;
    event.preventDefault();
    if(event.repeat)return;
    if(event.code==='Escape'||event.code==='KeyP') {
      if(state==='playing')pause();
      else if(state==='paused')resume();
    } else input();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else cueFrame();});
  window.addEventListener('blur',pause);
  window.addEventListener('pagehide',pause);
  window.addEventListener('dianpang:room',route);
  reduced.addEventListener('change',cueFrame);
  new ResizeObserver(resize).observe(run);
  livesMeter();
  setState('ready');
  route();
})();
