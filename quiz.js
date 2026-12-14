(() => {
  'use strict';
  const room = document.getElementById('quiz');
  if (!room) return;
  // Each choice contributes to one of the four visible scores.
  const rounds = [
    ['周五 17:59，老板说开个短会。你会？', 'surprise',
      ['已进电梯，信号只够说一个“喂”', '先问一句，宵夜算哪位的？', '把头像换成“正在发言”', '你们这是自寻死路！'], [0,1,2,3]],
    ['朋友发来一条 60 秒的语音。你会？', 'shrug',
      ['回一条 59 秒的掌声', '转文字，直接看最后一行', '等他自己补一句“算了”', '请这位歌手把歌词发一下'], [1,0,2,3]],
    ['开黑五分钟，队友问你人呢？', 'clockout',
      ['在泉水，研究本地房价', '上把的仇，我现在就去报', '在外卖柜，给全队补给', '发个定位，已经到下个副本了'], [2,3,1,0]],
    ['群里只剩最后一份红包。你点开一看……', 'happy',
      ['一分钱。截图，找群主对质', '我抢到了！具体金额就不公开了', '手比脑子快，钱已经花完了', '“已领完”，正好不用回谢谢'], [3,1,0,2]],
    ['健身卡还剩最后一天，你的计划是？', 'hello',
      ['在跑步机上拍张照，文案“坚持一年”', '去洗个澡，水费能回一点是一点', '把教练朋友圈里的我都点赞', '冲进店里，对着体重秤申请复议'], [0,2,1,3]],
    ['朋友约你六点见，六点才说“刚出门”。', 'surprise',
      ['我也刚出门，刚出卧室门', '问他出的是哪一年的门', '叫服务员，我先把菜吃上', '在群里直播等他的第一个春夏秋冬'], [2,3,0,1]],
    ['你在理发店说“稍微修一下”，结果……', 'shrug',
      ['拍张照，问群友认不认识这个人', '没事，等下个版本长回来', '当场解锁“我要见店长”形态', '扫码、戴帽、撤退，一气呵成'], [1,2,3,0]],
    ['凌晨两点，队友喊“最后一把”。', 'clockout',
      ['晚安发出去，手机塞枕头底下', '甩出前五次“最后一把”的截图', '我观战，顺便把眼睛闭上', '马上来！我换个解说腔'], [0,3,2,1]],
    ['奶茶店把你的名字写成了“电饭煲”。', 'happy',
      ['端走就跑，怕旁边的电磁炉认出我', '大声答到，再问有没有人叫高压锅', '要求加饭，毕竟名字都写好了', '随缘，反正吸管能插进去'], [0,1,3,2]],
    ['如果只许留一张点胖表情，你选？', 'hello',
      ['下班啦。我的人生快捷键', '开心。没梗的时候我就是梗', '不过如此。情绪稳定，全靠这张', '你们这是自寻死路。大招就得留到最后'], [0,1,2,3]]
  ];
  const traits = ['闪现速度', '接梗能力', '松弛程度', '邪火浓度'];
  const types = [
    ['下班闪现王', 'clockout', '你把准时练成了瞬移。别人还在找鼠标，你已经在地铁上替大家占座了。'],
    ['群聊气氛组', 'happy', '别人负责起个头，你负责把群聊顶到 99+。就算没人接梗，你还能自己演完下半场。'],
    ['佛系摊手侠', 'shrug', '你一摊手，连烦恼都不好意思继续打扰。天塌下来，你先挑个舒服的姿势。'],
    ['邪火大魔王', 'breakout', '平时惜字如金，开大自带字幕。听完你那句“你们这是自寻死路”，连老板都想提前散会。'],
    ['全能显眼包', 'surprise', '上一秒替大家催下班，下一秒又在群里加演。你有好几个分身，哪一张都能镇住场子。']
  ];
  const letters = 'ABCD';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const find = selector => room.querySelector(selector);
  let state;
  let reactionTimer;
  let edition;

  function load() {
    const saved = window.DP.get('quiz', null);
    const valid = Array.isArray(saved?.answers) && saved.answers.length <= rounds.length &&
      saved.answers.every(v => Number.isInteger(v) && v >= 0 && v < 4);
    state = { answers: valid ? saved.answers : [], completed: Boolean(saved?.completed) };
  }

  function portrait(id, play = false) {
    const src = id === 'breakout' && play && !reduced.matches ? 'breakout.gif' : id + '-thumb.webp';
    return '<img class="quiz-image" data-face="' + id + '" src="assets/gallery/' + src + '" alt="">';
  }

  function stage(id, done, reaction) {
    const title = done ? '你的点胖<br>人格报告' : '你是<span>哪种</span><br>点胖<span>？</span>';
    return `<div class="quiz-art" aria-hidden="true">
      <div class="quiz-type">` + title + `</div>
      <div class="quiz-picture">
        <div class="quiz-impact"></div><div class="quiz-spark"></div>
        <div class="quiz-pose">` + portrait(reaction ? 'breakout' : id, reaction) + `</div>
      </div>
    </div>`;
  }

  function renderQuestion(step, reaction) {
    const [question, image, choices] = rounds[step];
    const number = String(step + 1).padStart(2, '0');
    const progress = rounds.map((_, i) => '<i class="' + (i < step ? 'done' : i === step ? 'current' : '') + '"></i>').join('');
    const rows = choices.map((text, i) =>
      '<button class="quiz-answer" type="button" data-choice="' + letters[i] + '"><b>' + letters[i] +
      '</b><span>' + text + '</span><i class="icon arrow" aria-hidden="true"></i></button>').join('');
    room.innerHTML = '<div class="quiz-spread">' + stage(image, false, reaction) +
      '<div class="quiz-sheet" data-step="' + (step+1) + '">' +
      '<div class="quiz-status"><div class="quiz-count"><strong>' + number + '</strong> / 10</div>' +
      '<div class="quiz-progress" aria-hidden="true">' + progress + '</div>' +
      (step ? '<button id="quizBack" type="button">上一题</button>' : '') + '</div>' +
      '<h1 id="quizQuestion" tabindex="-1"><span class="sr-only">第' + (step+1) + '题，共十题。</span>' + question + '</h1>' +
      '<div class="quiz-answers">' + rows + '</div></div></div>';
    if (reaction) {
      reactionTimer = setTimeout(() => {
        if (find('.quiz-pose')) find('.quiz-pose').innerHTML = portrait(image);
      }, 4540);
    }
  }

  function tally() {
    const scores = [0,0,0,0];
    state.answers.forEach((answer,i) => scores[rounds[i][3][answer]]++);
    const peak = Math.max(...scores);
    const tied = scores.indexOf(peak) !== scores.lastIndexOf(peak);
    return { scores, type: types[tied ? 4 : scores.indexOf(peak)] };
  }

  function renderResult() {
    const { scores, type } = tally();
    const bars = scores.map((value,i) => '<div><span>' + traits[i] + '</span><div class="quiz-meter"><i style="width:' +
      value * 10 + '%"></i></div><b>' + value * 10 + '%</b></div>').join('');
    room.innerHTML = '<div class="quiz-spread quiz-finished">' + stage(type[1], true, false) +
      '<div class="quiz-sheet" id="quizResult"><h1 tabindex="-1">' + type[0] + '</h1><p>' + type[2] +
      '</p><div class="quiz-scores">' + bars + '</div>' +
      '<div class="quiz-result-actions"><button id="quizSave" type="button"><i class="icon download" aria-hidden="true"></i>保存人格卡</button>' +
      '<button id="quizReset" type="button">重新测试</button></div><div role="status" id="quizNote"></div></div></div>';
  }

  function render(reaction = false, focus = false) {
    clearTimeout(reactionTimer);
    edition = {};
    if (state.answers.length === rounds.length) renderResult();
    else renderQuestion(state.answers.length, reaction);
    if (focus) {
      find('h1').focus({preventScroll:true});
      if (window.scrollY > 0) window.scrollTo({top:0, behavior:'instant'});
    }
  }

  function answer(choice) {
    const step = state.answers.length;
    if (step >= rounds.length || choice < 0 || choice > 3) return;
    state.answers.push(choice);
    const done = state.answers.length === rounds.length;
    const first = done && !state.completed;
    if (done) state.completed = true;
    window.DP.set('quiz', state);
    render(step === 0 && choice === 3, true);
    window.DP.sound(done ? 'win' : 'tap');
    if (first) window.DP.egg('quiz');
  }

  function localBytes(id) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'assets/offline/' + id + '.js';
      script.onload = script.onerror = () => {
        const data = script.originalBytes;
        script.remove();
        if (data) resolve(data);
        else reject(new Error('离线素材读取失败'));
      };
      document.head.append(script);
    });
  }

  async function posterImage(id) {
    const image = new Image();
    if (location.protocol === 'file:') {
      const mime = ['happy','clockout','breakout'].includes(id) ? 'gif' : 'png';
      image.src = 'data:image/' + mime + ';base64,' + await localBytes(id);
    } else {
      image.src = 'assets/gallery/' + id + '-thumb.webp';
    }
    await image.decode();
    return image;
  }

  function makePoster(image, type, scores) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1440;
    const ctx = canvas.getContext('2d');
    const ink = '#121313';
    const lime = '#d4ff3d';
    ctx.fillStyle = lime;
    ctx.fillRect(0,0,1080,1440);
    ctx.fillStyle = ink;
    ctx.fillRect(42,42,996,96);
    ctx.textBaseline = 'middle';
    ctx.font = '900 42px "Microsoft YaHei",sans-serif';
    ctx.fillStyle = lime;
    ctx.fillText('点胖之家',72,93);
    ctx.textAlign = 'right';
    ctx.fillText('人格测试',1008,93);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff621e';
    ctx.beginPath();
    for (let i=0; i<36; i++) {
      const angle = Math.PI * i / 18;
      const len = i%2 ? 264 : 355;
      ctx.lineTo(540+1.38*len*Math.cos(angle),451+.85*len*Math.sin(angle));
    }
    ctx.closePath();
    ctx.fill();
    const scale = Math.min(655/image.naturalWidth,556/image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.save();
    ctx.translate(540,451);
    ctx.rotate(-.062);
    ctx.drawImage(image,-w/2,-h/2,w,h);
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.font = '900 124px "Microsoft YaHei",sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeText(type[0],540,830);
    ctx.fillText(type[0],540,830);
    ctx.textAlign = 'left';
    ctx.font = 'bold 37px "Microsoft YaHei",sans-serif';
    let current = '';
    let top = 946;
    for (const ch of type[2]) {
      if (ctx.measureText(current + ch).width > 918) {
        ctx.fillText(current,79,top);
        current = '';
        top += 55;
      }
      current += ch;
    }
    ctx.fillText(current,79,top);
    scores.forEach((score, i) => {
      const y = 1112 + 75*i;
      ctx.fillStyle = ink;
      ctx.textAlign = 'left';
      ctx.fillText(traits[i],79,y);
      ctx.textAlign = 'right';
      ctx.fillText(score * 10 + '%',1001,y);
      ctx.fillStyle = '#b4d539';
      ctx.fillRect(285,y-13,558,25);
      ctx.fillStyle = ink;
      ctx.fillRect(285,y-13,558*score/10,25);
    });
    return canvas;
  }

  async function savePoster(button) {
    const current = edition;
    const { type, scores } = tally();
    button.disabled = true;
    const note = find('#quizNote');
    note.textContent = '正在制作人格卡…';
    try {
      const image = await posterImage(type[1]);
      const poster = makePoster(image, type, scores);
      const blob = await new Promise(resolve => poster.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('生成失败');
      if (current !== edition) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = '点胖人格卡_' + type[0] + '.png';
      document.body.append(link);
      link.click();
      link.remove();
      const objectUrl = link.href;
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      note.textContent = '';
    } catch {
      note.textContent = '保存失败，请重新试一次。';
    } finally {
      button.disabled = false;
    }
  }

  room.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.matches('.quiz-answer')) {
      answer(letters.indexOf(button.dataset.choice));
    } else if (button.id === 'quizBack' || button.id === 'quizReset') {
      if (button.id === 'quizBack') state.answers.pop();
      else state.answers = [];
      window.DP.set('quiz', state);
      render(false, true);
      window.DP.sound('tap');
    } else if (button.id === 'quizSave') {
      savePoster(button);
    }
  });

  function visit() {
    if (document.body.dataset.room === 'quiz') {
      if (!state) load();
      render();
    } else {
      clearTimeout(reactionTimer);
      edition = null;
      room.replaceChildren();
    }
  }
  window.addEventListener('dianpang:room', visit);
  if (document.body.dataset.room === 'quiz' && window.DP) visit();
})();

