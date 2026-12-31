// Keep reading choices and the search on this page. No location or account is needed.
(() => {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const menu = byId('options'), toggle = byId('toggle');
  const topics = Array.from(document.querySelectorAll('.topic'));
  const search = byId('term'), directory = byId('topics');
  let current = null, index = 0;
  const move = element => {
    element.focus({preventScroll:true});
    element.scrollIntoView({block:'start'});
  };
  function updateQuestion(focus) {
    if (!current) return;
    const single = byId('single').checked;
    const cards = current.querySelectorAll('article');
    cards.forEach((card,i) => { card.hidden = single && index !== i; });
    current.querySelectorAll('.chooser button').forEach((button,i) => {
      if (single && i===index) button.setAttribute('aria-current','step');
      else button.removeAttribute('aria-current');
    });
    current.querySelector('.pager').hidden = !single;
    current.querySelector('.previous').disabled = index === 0;
    current.querySelector('.next').disabled = index === cards.length-1;
    if (focus) move(cards[index].querySelector('h2'));
  }
  function stopReading() {
    if (!current) return;
    const player = current.querySelector('audio');
    player.onloadedmetadata = null;
    player.pause();
  }
  window.addEventListener('pagehide', stopReading);
  function showTopic(jump) {
    stopReading();
    current = topics.find(t => t.id === location.hash.slice(1)) || null;
    directory.hidden = Boolean(current);
    for (const t of topics) t.hidden = current !== t;
    index = 0;
    document.title = (current ? current.querySelector('h1').textContent + ' | ' : '') + 'Resident guide | Public Data Consoles';
    updateQuestion(false);
    if (jump) {
      menu.hidden = true;
      toggle.setAttribute('aria-expanded','false');
      (current || directory).focus({preventScroll:true});
      scrollTo(0,0);
    }
  }
  function applyOptions() {
    root.style.fontSize = byId('size').value + '%';
    for (const key of ['space','face','colors']) root.dataset[key] = byId(key).value;
    root.toggleAttribute('data-narrow',byId('narrow').checked);
    updateQuestion(false);
  }
  function closeOptions() {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded','false');
    toggle.focus();
  }
  toggle.addEventListener('click', () => {
    menu.hidden = !menu.hidden;
    toggle.setAttribute('aria-expanded', String(!menu.hidden));
  });
  byId('done').addEventListener('click',closeOptions);
  menu.addEventListener('keydown',event => { if (event.key === 'Escape') closeOptions(); });
  menu.addEventListener('submit',event => { event.preventDefault(); closeOptions(); });
  menu.addEventListener('change',applyOptions);
  byId('reset').addEventListener('click',() => { HTMLFormElement.prototype.reset.call(menu); applyOptions(); });
  document.querySelector('.skip').addEventListener('click',e => {
    e.preventDefault();
    move(current || directory);
  });
  function filter() {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for (const group of document.querySelectorAll('.groups > div')) {
      for (const link of group.querySelectorAll('a')) {
        const topic = byId(link.hash.slice(1));
        const words = (group.querySelector('h2').textContent + ' ' + topic.textContent + ' ' + topic.id.replaceAll('-',' ')).toLowerCase();
        link.hidden = !terms.every(part => words.includes(part));
        if (!link.hidden) count++;
      }
      group.hidden = !group.querySelector('a:not([hidden])');
    }
    byId('match').textContent = count ? count + (count === 1 ? ' topic' : ' topics') : 'No topics found. Try one word or clear your search.';
  }
  search.addEventListener('input',filter);
  byId('clear').addEventListener('click',() => { search.value=''; filter(); search.focus(); });
  for (const t of topics) {
    const player = t.querySelector('audio');
    const from = t.querySelector('.from');
    t.querySelectorAll('article h2').forEach((heading, i) => {
      from.options[i + 1].setAttribute('aria-label', heading.textContent);
    });
    const speed = t.querySelector('.rate');
    const status = t.querySelector('.audioStatus');
    const start = t.querySelector('.playFrom');
    const failed = () => {
      status.textContent = 'Audio could not play. Try Download MP3 or use the written guide below.';
    };
    player.addEventListener('error', failed);
    player.addEventListener('playing', () => { status.textContent = ''; });
    player.addEventListener('ratechange', () => {
      if (Array.from(speed.options).some(o => Number(o.value) === player.playbackRate))
        speed.value = String(player.playbackRate);
    });
    speed.addEventListener('change', () => {
      player.defaultPlaybackRate = player.playbackRate = Number(speed.value);
    });
    start.addEventListener('click', async () => {
      const seconds = Number(from.value);
      const seek = () => {
        if (current !== t) return;
        player.currentTime = seconds;
        player.playbackRate = Number(speed.value);
      };
      player.onloadedmetadata = null;
      if (player.readyState) seek();
      else player.onloadedmetadata = seek;
      try {
        await player.play();
        if (current !== t) { player.pause(); return; }
        player.focus({preventScroll:true});
      } catch (error) {
        if (current === t && error.name !== 'AbortError') failed();
      }
    });
    t.querySelectorAll('.chooser button').forEach((button,i) => button.addEventListener('click',() => {
      t.querySelector('.chooser').open=false;
      index=i;
      updateQuestion(true);
    }));
    for (const [selector,step] of [['.previous',-1],['.next',1]]) {
      t.querySelector(selector).addEventListener('click',() => {
        index+=step;
        updateQuestion(true);
      });
    }
    t.querySelector('.showAll').addEventListener('click',() => {
      byId('single').checked=false;
      updateQuestion(true);
    });
    t.querySelector('.large').addEventListener('click',() => {
      root.toggleAttribute('data-print',true);
      try { window.print(); } finally { root.removeAttribute('data-print'); }
    });
    t.querySelector('.back').addEventListener('click',() => {
      scrollTo(0,0);
      toggle.focus({preventScroll:true});
    });
  }
  window.addEventListener('hashchange',() => showTopic(true));
  window.addEventListener('pageshow',event => {
    if (event.persisted) { applyOptions(); filter(); }
  });
  showTopic(false);
  applyOptions();
  filter();
  for (const element of document.querySelectorAll('.enhance, .search, #toggle')) element.hidden=false;
})();
