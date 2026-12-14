(function arcade(){
  'use strict';
  const $=id=>document.getElementById(id);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const icon=n=>`<i class="dp-i dp-${n}" aria-hidden="true"></i>`;
  const prefix="dianpang:arcade:1:";
  const fallback=new Map();
  let permanent=true;
  try {localStorage.setItem(prefix+'test','1');localStorage.removeItem(prefix+'test')} catch {permanent=false}
  $('dpNoStore').hidden=permanent;
  function get(k,def){
    try{
      const raw=fallback.has(k)?fallback.get(k):localStorage.getItem(prefix+k);
      return raw==null?def:JSON.parse(raw)??def;
    } catch {return def}
  }
  function set(k,value){
    const raw=JSON.stringify(value);
    try {localStorage.setItem(prefix+k,raw);fallback.delete(k)}
    catch {fallback.set(k,raw);$('dpNoStore').hidden=false}
  }
  let audio,sounds=get('audio',false);
  function sound(effect){
    if(!sounds)return;
    try {
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      const sequence=({tap:[670],jump:[290,445],coin:[880,1319],over:[329,246,164],win:[523,659,784,1046],roll:[180,250,370,500,740],flip:[380,530]})[effect]||[660];
      sequence.forEach((hz,i)=>{
        const at=audio.currentTime+i*(effect==='win'?.088:.047);
        const osc=audio.createOscillator(),amp=audio.createGain();
        osc.type=effect==='jump'?'triangle':'sine';
        osc.frequency.setValueAtTime(hz,at);
        osc.frequency.exponentialRampToValueAtTime(hz*(effect==='jump'?1.6:.98),at+.095);
        amp.gain.setValueAtTime(.0001,at);
        amp.gain.exponentialRampToValueAtTime(.087,at+.007);
        amp.gain.exponentialRampToValueAtTime(.0001,at+(effect==='win'?.36:.15));
        osc.connect(amp);amp.connect(audio.destination);osc.start(at);osc.stop(at+.4);
      });
    }catch{}
  }
  function soundLabel(){
    const btn=$('dpSound');
    btn.title=(sounds?'关闭':'开启')+'游戏音效';
    btn.setAttribute('aria-label',btn.title);
    btn.setAttribute('aria-pressed',String(sounds));
    btn.innerHTML=icon(sounds?'volume':'volume-off');
  }
  soundLabel();
  $('dpSound').onclick=()=>{sounds=!sounds;set('audio',sounds);soundLabel();sound('coin')};
  const deck=[
    ['N','赖床大师','再睡五分钟，天塌了算我的。','回笼觉','#9bc6ff'],
    ['N','下班闪现','打卡声还没停，人已到地铁。','光速打卡','#ffb479'],
    ['R','奶茶猎手','三分甜，七分靠续命。','珍珠加倍','#fff084'],
    ['R','午夜主理人','耳机一戴，群聊全静音。','派对开场','#eda2ff'],
    ['SR','极速车神','不赶早八，只赶末班车。','弯道超车','#ff8079'],
    ['SR','风暴术士','我数到三，全场安静。','翡翠风暴','#78ffca'],
    ['SSR','黄金帝王','今天，全场的奶茶我请了。','黄金加冕','#ffdc76'],
    ['UR','赛博机甲','连上电源，我还能再战三局。','霓虹过载','#55ffff'],
    ['SP','宇宙终极体','六个彩蛋集齐，宇宙终于下班。','星河折跃','#fcc6ff']
  ];
  const clues=[
    ['home','别戳了！','首页那张酷脸，连戳五下会怎样？','去首页','home','bolt'],
    ['flip','卡背来信','抽卡机正中间的展示卡，背后藏着东西。','去翻卡','cards','cards'],
    ['quiz','本性暴露','答完十道题，看看你是哪种点胖。','去测试','quiz','mood-crazy-happy'],
    ['run','奶茶续命','在下班路上，接住一杯奶茶。','去跑酷','run','run'],
    ['hunt','火眼金睛','在同一局里，找对三次点胖。','去找人','hunt','zoom-scan'],
    ['code','下班密令','输入卡背上的四位数字。','输入密令','eggs','key']
  ];
  const unlocked=()=>clues.filter(c=>get('egg-'+c[0],false)).length;
  const cardCounts=()=>{
    const data=get('deck',[]);
    return deck.map((_,i)=>i===8?Number(unlocked()===clues.length):Math.min(999999,Math.max(0,parseInt(data[i],10)||0)));
  };
  const today=()=>new Date().toLocaleDateString('sv-SE');
  let noticeTime;
  function notify(message){
    const toast=$('dpNotice');
    toast.textContent=message;
    toast.hidden=false;clearTimeout(noticeTime);
    noticeTime=setTimeout(()=>toast.hidden=true,3000);
  }
  function sync(){
    const cards=cardCounts(),regular=cards.slice(0,8).filter(Boolean).length;
    $('dpEggCount').textContent=unlocked()+' / 6';
    $('dpBookCount').textContent=cards.filter(Boolean).length+' / 9';
    const first=regular<8&&get('daily','')!==today();
    $('dpDaily').innerHTML=first?'<b>今日首抽必出新卡</b><span>五连必得 SR 或以上</span>':regular===8?'<b>常规卡已集齐</b><span>'+(cards[8]?'隐藏款已解锁':'集齐彩蛋再领隐藏款')+'</span>':'<b>无限次免费抽取</b><span>五连必得 SR 或以上</span>';
  }
  function egg(id){
    const clue=clues.find(c=>c[0]===id);
    if(!clue||get('egg-'+id,false))return false;
    set('egg-'+id,true);sync();
    const all=unlocked()===clues.length;
    sound('win');
    if(id!=='home')notify(all?'彩蛋全收集！隐藏卡和金色头像已解锁':'发现彩蛋 · '+clue[1]+'   '+unlocked()+' / 6');
    return true;
  }
  window.DP={get,set,sound,egg};
  const modal=$('dpModal');
  const format=i=>String(i+1).padStart(2,'0');
  function cover(i){
    const [rank,name,quote,skill,color]=deck[i];
    return `<span class="dp-print" style="--tint:${color};--cx:${i%3*50}%;--cy:${Math.floor(i/3)*50}%">
      <span class="dp-photo"></span><span class="dp-foil"></span>
      <span class="dp-rank">${rank}</span><span class="dp-no">DP · ${format(i)}</span>
      <span class="dp-name"><small>DIANPANG</small><b>${name}</b></span>
    </span>`;
  }
  function reverse(i){
    return `<span class="dp-back" aria-hidden="true"><span>DIANPANG</span><b>DP</b><span>${i===7?'17:59':'VOL. 01'}</span></span>`;
  }
  const hero=$('dpFlip');
  hero.innerHTML=`<span class="dp-turn">${cover(7)}${reverse(7)}</span>`;
  document.querySelector('.dp-left').innerHTML=cover(6);
  document.querySelector('.dp-right').innerHTML=cover(3);
  hero.setAttribute('aria-pressed','false');
  hero.onclick=()=>{
    const turned=hero.classList.toggle('turned');
    hero.setAttribute('aria-pressed',String(turned));
    hero.setAttribute('aria-label',turned?'翻回展示卡正面':'翻转展示卡');
    document.querySelector('.dp-fan-tag').innerHTML=turned?'<i></i>记住时间，去彩蛋页输入密令<i></i>':'<i></i>轻触卡面翻转<i></i>';
    if(!turned||!egg('flip'))sound('flip');
  };
  const particles=document.querySelector('.dp-sparks');
  for(let i=0;i<38;i++){
    const p=document.createElement('i');
    p.style.cssText=`left:${Math.random()*100}%;top:${Math.random()*80+15}%;animation-delay:-${Math.random()*8}s;animation-duration:${4+Math.random()*4}s`;
    particles.append(p);
  }
  const fan=$('dpFan');
  fan.addEventListener('pointermove',e=>{
    if(motion.matches||e.pointerType!=='mouse')return;
    const r=fan.getBoundingClientRect();
    const x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    hero.style.setProperty('--glint',x*85+'%');
    hero.style.transform=`rotateX(${(y-.5)*-10}deg) rotateY(${(x-.5)*15}deg)`;
  });
  fan.onpointerleave=()=>{hero.style.transform='';hero.style.removeProperty('--glint')};
  function showPanel(title,content,mode){
    modal.className='dp-'+mode;
    modal.innerHTML=`<div class="dp-modal-pad"><div class="dp-modal-top"><h2 id="dpModalTitle">${title}</h2><button aria-label="关闭" type="button" data-dp="close" autofocus>${icon('x')}</button></div>${content}</div>`;
    if(!modal.open)modal.showModal();
    else modal.querySelector('[autofocus]').focus({preventScroll:true});
    modal.scrollTop=0;
  }
  function showBook(){
    const cards=cardCounts();
    const items=deck.map(([rank,name],i)=>{
      const have=cards[i]>0;
      return `<button type="button" class="dp-slot" ${have?'data-dp="view" data-n="'+i+'" aria-label="查看'+name+'"':'disabled'}>${have?cover(i):`<span class="dp-empty">${icon('lock')}<small>${rank} &nbsp; ${format(i)}</small></span>`}<span>${have?'已获得 × '+cards[i]:i===8?'隐藏款':'尚未获得'}</span></button>`;
    }).join('');
    showPanel('我的图鉴 <em>'+cards.filter(Boolean).length+' / 9</em>',`<div class="dp-grid">${items}</div><div class="dp-book-foot"><a href="#eggs">找齐 6 枚彩蛋，解锁隐藏款 ${icon('arrow-up-right')}</a></div>`,'book');
  }
  $('dpBook').onclick=showBook;
  $('dpRules').onclick=()=>showPanel('抽卡规则',`<ol class="dp-info">
    <li>免费无限抽，每天第一次抽到的是未收集的常规卡，直到集齐 8 款。</li>
    <li>常规抽取分布为 N 40%、R 30%、SR 20%、SSR 7%、UR 3%。首抽新卡在未收集的卡中按原权重抽出。</li>
    <li>五连抽前四张如果都低于 SR，第五张从 SR、SSR、UR 中按原权重抽取。</li>
    <li>重复卡累加数量。最后的 SP 隐藏卡需要集齐 6 枚彩蛋。</li>
    <li>图鉴与进度保存在当前浏览器中，清除网站数据后会重置。</li></ol><div class="dp-modal-actions"><button class="dp-btn dp-hot" data-dp="close">知道了</button></div>`,'rules');
  function choose(candidates){
    const weights=[20,20,15,15,10,10,7,3];
    let n=Math.random()*candidates.reduce((a,i)=>a+weights[i],0);
    for(const i of candidates){n-=weights[i];if(n<0)return i}
    return candidates.at(-1);
  }
  let repeat=null,showTimer,prior;
  function draw(amount){
    const counts=cardCounts(),all=[0,1,2,3,4,5,6,7],fresh=all.filter(i=>!counts[i]);
    const result=[];
    for(let n=0;n<amount;n++){
      let candidates=all;
      if(n===0&&fresh.length&&get('daily','')!==today())candidates=fresh;
      else if(n===4&&result.every(x=>x.i<4))candidates=all.slice(4);
      const i=choose(candidates);
      result.push({i,newCard:counts[i]===0});
      counts[i]++;
    }
    set('daily',today());set('deck',counts.slice(0,8));sync();
    repeat=result;sound('roll');
    showResults(true);
  }
  function stardust(where,color,delay,more){
    if(motion.matches)return;
    const splash=document.createElement('span');
    splash.className='dp-stardust';
    splash.setAttribute('aria-hidden','true');
    where.append(splash);
    for(let k=0;k<(more?37:17);k++){
      const piece=document.createElement('i');
      const a=Math.random()*2*Math.PI;
      const distance=24+Math.random()*48;
      piece.style.cssText=`left:${50+Math.cos(a)*26}%;top:${50+Math.sin(a)*31}%;color:${k%4?color:'#fff'};--sx:${Math.round(Math.cos(a)*distance)}px;--sy:${Math.round(Math.sin(a)*distance)}px;animation-delay:${Math.round(delay+Math.random()*180)}ms`;
      splash.append(piece);
    }
    setTimeout(()=>splash.remove(),delay+1390);
  }
  function showResults(animate){
    prior='result';
    const one=repeat.length===1, newCount=repeat.filter(r=>r.newCard).length;
    const items=repeat.map(({i,newCard},index)=>`<button type="button" class="dp-pull" style="--n:${index}" data-dp="view" data-n="${i}" aria-label="查看${deck[i][1]}详情">
        <span class="dp-dealt">${reverse(i)}${cover(i)}</span>
        <small>${newCard?'<b>新卡</b>':'已收集 × '+cardCounts()[i]}</small></button>`).join('');
    showPanel(one?(newCount?'发现新卡':'抽卡结果'):('五连抽 <em>'+(newCount?'新卡 × '+newCount:'已收入图鉴')+'</em>'),
      `<div class="dp-returns ${one?'single':''} ${animate?'dp-deal':''}">${items}</div>
       <div class="dp-caption">${one?deck[repeat[0].i][2]:'点一张卡，查看技能或保存卡面'}</div>
       <div class="dp-modal-actions"><button class="dp-btn" data-dp="${one?'save':'book'}" data-n="${repeat[0].i}">${one?icon('download')+'保存卡面':'查看图鉴'}</button>
       <button class="dp-btn dp-hot" data-dp="again">${one?'再抽一张':'再抽五张'}</button></div>`,'result');
    clearTimeout(showTimer);
    if(animate){
      modal.querySelectorAll('.dp-pull').forEach((p,k)=>{
        const n=repeat[k].i;
        if(repeat[k].newCard||n>=4)stardust(p,deck[n][4],360+100*k,n>=6);
      });
      const next=modal.querySelector('[data-dp="again"]');next.disabled=true;
      showTimer=setTimeout(()=>{next.disabled=false;if(modal.open&&modal.contains(next))sound(repeat.some(r=>r.i>=6)?'win':'coin')},motion.matches?60:one?520:880);
    }
  }
  $('dpDraw').onclick=()=>draw(1);
  $('dpFive').onclick=()=>draw(5);
  function detail(n){
    const [rank,name,line,skill]=deck[n];
    showPanel(name,`<div class="dp-focus">${cover(n)}</div><p class="dp-caption"><strong>${rank} · ${skill}</strong>　${line}</p>
      <div class="dp-modal-actions"><button class="dp-btn" data-dp="back">返回${prior==='result'?'结果':'图鉴'}</button><button class="dp-btn dp-hot" data-dp="save" data-n="${n}">${icon('download')}保存卡面</button></div>`,'detail');
  }
  modal.onclick=e=>{
    const b=e.target.closest('[data-dp]');
    if(!b){
      if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)modal.close()}
      return;
    }
    const cmd=b.dataset.dp;
    if(cmd==='close')modal.close();
    if(cmd==='book')showBook();
    if(cmd==='view'){
      prior=modal.classList.contains('dp-book')?'book':'result';detail(+b.dataset.n);
    }
    if(cmd==='back')prior==='book'?showBook():showResults(false);
    if(cmd==='save')saveCard(+b.dataset.n,b);
    if(cmd==='again')draw(repeat.length);
  };

  async function artwork(){
    if(location.protocol==='file:'&&!window.DP_LOCAL_ART){
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.onload=resolve;script.onerror=reject;script.src='assets/arcade/deck-local.js';document.head.append(script);
      });
    }
    const image=new Image();
    image.src=window.DP_LOCAL_ART||'assets/arcade/deck.webp';
    await image.decode();return image;
  }
  async function saveCard(i,button,avatar=false){
    const original=button.innerHTML;button.disabled=true;
    try {
      const img=await artwork(),c=document.createElement('canvas');
      const [rank,name,line,skill,tone]=deck[i];
      c.width=840;c.height=avatar?840:1120;
      const ctx=c.getContext('2d');
      const iw=img.width/3,ih=img.height/3,x=iw*(i%3),y=ih*Math.floor(i/3);
      ctx.drawImage(img,x+2,y+2,iw-4,avatar?iw-4:ih-4,0,0,840,avatar?840:1050);
      const gradient=ctx.createLinearGradient(0,avatar?565:630,0,c.height);
      gradient.addColorStop(0,'#02071400');gradient.addColorStop(1,'#030714');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,840,c.height);
      const border=ctx.createLinearGradient(0,0,840,c.height);
      ['#fff',avatar?'#ffbe29':tone,'#fffed7',avatar?'#aa6207':tone,'white'].forEach((v,j)=>border.addColorStop(j/4,v));
      ctx.strokeStyle=border;ctx.lineWidth=avatar?40:16;ctx.strokeRect(0,0,840,c.height);
      ctx.lineWidth=4;ctx.strokeRect(23,23,794,c.height-46);
      ctx.shadowColor='#02040f';ctx.shadowBlur=16;ctx.fillStyle=border;
      ctx.font='italic 1000 88px Arial';ctx.fillText(rank,54,130);
      if(avatar) {
        ctx.font='900 44px "Microsoft YaHei",sans-serif';ctx.textAlign='center';
        ctx.fillStyle='#ffec9a';ctx.fillText('点胖之家  ·  全彩蛋达成',420,770);
      }else{
        ctx.font='bold 30px Arial';ctx.textAlign='right';ctx.fillStyle='white';ctx.fillText('DP  /  '+format(i),780,90);
        ctx.textAlign='left';ctx.font='bold 32px Arial';ctx.fillStyle=tone;ctx.fillText('D I A N P A N G    /    0 1',56,820);
        ctx.font='italic 900 91px "Microsoft YaHei",sans-serif';ctx.fillStyle='white';ctx.fillText(name,50,933);
        ctx.font='bold 31px "Microsoft YaHei",sans-serif';ctx.fillStyle=tone;ctx.fillText(skill+'   /   '+line,56,1030,732);
      }
      const data=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
      const link=document.createElement('a');
      link.download=avatar?'点胖_限定金色头像.png':`点胖_${rank}_${name}.png`;
      link.href=URL.createObjectURL(data);document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      button.textContent='已生成';sound('coin');
    }catch{button.textContent='保存失败，请重试'}
    finally{setTimeout(()=>{button.disabled=false;button.innerHTML=original},1500)}
  }
  const face=$('dpFace');
  let count=0,wait;
  face.onclick=()=>{
    clearTimeout(wait);count++;
    face.dataset.taps=String(count);
    sound('tap');
    if(count>=5){
      count=0;delete face.dataset.taps;
      egg('home');
      showPanel(unlocked()===6?'六枚彩蛋集齐！':'别戳了！',`<img src="assets/gallery/${motion.matches?'breakout-thumb.webp':'breakout.gif'}" alt="点胖的绿火破屏变身"><div class="dp-modal-actions"><a href="#eggs" class="dp-btn dp-hot">查看彩蛋 ${icon('arrow-right')}</a></div>`,'rage');
    }else wait=setTimeout(()=>{count=0;delete face.dataset.taps},1800);
  };
  function secrets(){
    const all=unlocked()===6;
    const list=clues.map(([id,title,hint,action,room,glyph],i)=>{
      const done=get('egg-'+id,false);
      const words=done?title:hint;
      const alt=done?'已发现':action;
      return `<a href="#${room}" class="dp-clue ${done?'dp-found':''}" ${id==='code'?'id="dpGoPin"':''}>
        <span class="dp-symbol">${icon(done?'check':glyph)}</span>
        <span><small>NO. ${format(i)}</small><strong>${words}</strong></span>
        <span class="dp-clue-action">${alt}${done?'':icon('chevron-right')}</span></a>`;
    }).join('');
    $('eggs').innerHTML=`<div class="dp-secret-room">
      <div class="dp-secret-lead">
        <div class="dp-edition"><i></i>DIANPANG <b>/</b> SECRET</div>
        <h1>隐藏彩蛋 <em>${unlocked()}<span> / 6</span></em></h1>
        <p>${all?'全收集达成！领取你的宇宙终极体。':'找到六枚彩蛋，解锁 SP 卡和限定金色头像。'}</p>
        <div class="dp-secret-art ${all?'found':''}">${all?cover(8):`<div class="dp-mystery">${icon('lock')}<b>SP</b></div>`}</div>
        ${all?`<div class="dp-modal-actions"><button id="dpGetRare" class="dp-btn">${icon('download')}保存 SP 卡</button><button id="dpGetGold" class="dp-btn dp-hot">领取金色头像</button></div>`:''}
      </div>
      <div class="dp-clues">${list}
      ${get('egg-code',false)?'':`<form id="dpPin"><input aria-label="输入四位密令" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="四位密令" id="dpKey"><button type="submit" class="dp-btn dp-hot">解锁密令</button></form><span role="status" id="dpWrong"></span>`}
      </div></div>`;
    if(all){
      stardust(document.querySelector('.dp-secret-art'),'#ffe584',120,true);
      $('dpGetGold').onclick=()=>saveCard(8,$('dpGetGold'),true);
      $('dpGetRare').onclick=()=>saveCard(8,$('dpGetRare'));
    }
    $('dpGoPin').onclick=e=>{e.preventDefault();if($('dpKey'))$('dpKey').focus();else notify('17:59 · 下班密令已解锁')};
    if($('dpPin'))$('dpPin').onsubmit=e=>{
      e.preventDefault();
      if($('dpKey').value.trim()==='1759'){
        egg('code');secrets();
        if(unlocked()===6)$('dpGetGold').focus();
        else $('dpGoPin').focus();
      }else { $('dpWrong').textContent='时间不对，再看看抽卡机的卡背。';$('dpKey').select() }
    };
  }
  function update(){
    $('dpNotice').hidden=true;
    count=0;delete face.dataset.taps;clearTimeout(wait);
    sync();
    if(!$('eggs').hidden)secrets();
    if(!$('cards').hidden&&hero.classList.contains('turned')) {
      hero.classList.remove('turned');
      hero.setAttribute('aria-pressed','false');hero.setAttribute('aria-label','翻转展示卡');
      document.querySelector('.dp-fan-tag').innerHTML='<i></i>轻触卡面翻转<i></i>';
    }
  }
  window.addEventListener('dianpang:room',update);
  window.addEventListener('storage',e=>{if(e.key?.startsWith(prefix)){sync();if(!$('eggs').hidden)secrets()}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  $('playNav').addEventListener('click',e=>{if(e.target.closest('a'))sound('tap')});
  sync();
})();

