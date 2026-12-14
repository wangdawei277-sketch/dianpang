(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const nav = get('mainNav');
  const menu = get('menuToggle');
  const playRooms = ['cards','quiz','run','hunt','eggs'];
  const titles = {
    cards:'点胖抽卡机', quiz:'点胖人格测试', run:'点胖快跑', hunt:'寻找点胖', eggs:'隐藏彩蛋',
    home: '点胖贴纸社', works: '贴纸墙', booth: '合拍馆', salon: '发型馆',
    simulator: '角色模拟器', favorites: '我的收藏'
  };
  const theme = { cards:'#070d16',run:'#070d16',quiz:'#d4ff3d',hunt:'#2046ed',eggs:'#090817',home: '#060d17', works: '#103fed', favorites: '#faf5e7' };
  function menuOpen(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '收起菜单' : '展开菜单');
  }
  menu.addEventListener('click', () => menuOpen(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) menuOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      menuOpen(false);
      menu.focus();
    }
  });
  document.querySelector('.to-top').onclick = () => window.scrollTo({top:0, behavior:'instant'});
  function mountSimulator() {
    const host = get('simulatorHost');
    if (host.firstElementChild) return;
    const frame = document.createElement('iframe');
    frame.id = 'simulatorFrame';
    frame.title = '魔兽世界无限服角色模拟器';
    frame.src = 'assets/simulator/character.html';
    host.append(frame);
  }
  const rooms = ['home','works','booth','salon','simulator',...playRooms];
  function route() {
    const key = location.hash.slice(1);
    const routeName = Object.hasOwn(titles,key) ? key : 'home';
    const room = routeName === 'favorites' ? 'works' : routeName;
    for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    menuOpen(false);
    for (const name of rooms) get(name).hidden = room !== name;
    document.body.dataset.room = routeName;
    const playing = playRooms.includes(room);
    get('playNav').hidden = !playing;
    document.body.classList.toggle('in-play',playing);
    for (const a of get('playNav').querySelectorAll('a')) {
      if(a.hash === '#' + room) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    document.body.classList.toggle('simulator-open', room === 'simulator');
    document.title = '点胖之家 · ' + titles[routeName];
    document.querySelector('meta[name="theme-color"]').content = theme[routeName] || '#ffffff';
    document.querySelector('.skip-link').href = '#' + room;
    for (const link of document.querySelectorAll('.masthead a')) {
      if (link.hash === '#' + routeName || (playing && link.hash === '#cards')) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    if (room === 'simulator') mountSimulator();
    if (room === 'salon') window.dispatchEvent(new Event('dianpang:salon'));
    if (room === 'works') {
      get('streetHero').hidden = routeName === 'favorites';
      get('galleryTitle').textContent = titles[routeName];
      window.dispatchEvent(new CustomEvent('dianpang:gallery', {detail:routeName}));
    }
    window.dispatchEvent(new Event('dianpang:room'));
    window.scrollTo({top:0,behavior:'instant'});
  }
  document.querySelector('.skip-link').addEventListener('click', e => {
    e.preventDefault();
    const section = document.querySelector('main > section:not([hidden])');
    if (!section.hasAttribute('tabindex')) section.tabIndex = -1;
    section.focus({ preventScroll:true });
    section.scrollIntoView({block:'start'});
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('hashchange',route);
  route();
})();
