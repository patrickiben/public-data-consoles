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
    const playingCard = active?.clip.closest('article');
    if (focus || (single && playingCard && playingCard !== cards[index])) stopReading();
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
  // Create one short player on demand. A new selection retires the old
  // player, including any delayed network responses or rejected play calls.
  let active = null;
  function labelClip(clip, verb) {
    const play = clip.querySelector('.playClip');
    play.textContent = verb + ' ' + clip.dataset.what;
    play.setAttribute('aria-label', play.textContent + '. ' + clip.dataset.context);
  }
  function releaseClip(verb = 'Play', message = '') {
    if (!active) return;
    const { audio, clip, timer, deadline } = active;
    active = null;
    clearTimeout(timer);
    clearTimeout(deadline);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audio.remove();
    labelClip(clip, verb);
    const restart = clip.querySelector('.restart');
    if (document.activeElement === restart) clip.querySelector('.playClip').focus({preventScroll:true});
    restart.hidden = true;
    clip.querySelector('.clipStatus').textContent = message;
  }
  function pauseFull(topic) {
    const player = topic.querySelector('.listen audio');
    player.onloadedmetadata = null;
    player.pause();
  }
  function stopReading() {
    releaseClip();
    if (current) pauseFull(current);
  }
  function playClip(clip, restart) {
    const topic = clip.closest('.topic');
    if (topic !== current) return;
    pauseFull(topic);
    if (active && active.clip !== clip) releaseClip();
    if (!active) {
      const audio = document.createElement('audio');
      audio.preload = 'none';
      audio.hidden = true;
      clip.append(audio);
      const state = { clip, audio, timer: null };
      active = state;
      const update = verb => {
        if (active !== state) return;
        clearTimeout(state.timer);
        clearTimeout(state.deadline);
        clip.querySelector('.clipStatus').textContent = '';
        labelClip(clip, verb);
      };
      state.fail = () => {
        if (active !== state) return;
        const where = clip.closest('article') ? 'The answer is below.' : 'The safety steps are above.';
        releaseClip('Retry', 'Audio unavailable. ' + where);
      };
      audio.addEventListener('playing', () => {
        if (!audio.paused) update('Pause');
      });
      audio.addEventListener('pause', () => {
        if (audio.paused && !audio.ended) update('Resume');
      });
      audio.addEventListener('ended', () => {
        if (active === state && audio.ended) releaseClip('Replay');
      });
      audio.addEventListener('error', state.fail);
      audio.src = clip.querySelector('.openClip').href;
    }
    const state = active;
    const { audio } = state;
    if (!restart && !audio.paused) {
      audio.pause();
      return;
    }
    if (restart) audio.currentTime = 0;
    audio.defaultPlaybackRate = audio.playbackRate = Number(topic.querySelector('.rate').value);
    clip.querySelector('.restart').hidden = false;
    clip.querySelector('.clipStatus').textContent = '';
    labelClip(clip, 'Pause');
    clearTimeout(state.timer);
    clearTimeout(state.deadline);
    state.deadline = setTimeout(() => {
      if (active === state && !audio.paused && audio.readyState < 3) state.fail();
    }, 10000);
    state.timer = setTimeout(() => {
      if (active === state && !audio.paused && audio.readyState < 3)
        clip.querySelector('.clipStatus').textContent = 'Audio is loading. The written steps are on this page.';
    }, 1800);
    audio.play().catch(error => {
      if (error.name !== 'AbortError') state.fail();
    });
  }
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.hidden) stopReading();
  });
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
    const full = t.querySelector('.continuous');
    t.querySelector('.goFormats')?.addEventListener('click', () => {
      stopReading();
      move(t.querySelector('.formats'));
    });
    full?.addEventListener('toggle', () => {
      if (!full.open) pauseFull(t);
    });
    player.addEventListener('play', () => {
      if (current !== t || (full && !full.open)) pauseFull(t);
      else if (!player.paused) releaseClip();
    });
    for (const clip of t.querySelectorAll('.clip')) {
      const play = clip.querySelector('.playClip');
      play.addEventListener('click', () => playClip(clip, false));
      clip.querySelector('.restart').addEventListener('click', () => playClip(clip, true));
      clip.querySelector('.openClip').hidden = true;
      play.hidden = false;
    }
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
      if (active && t.contains(active.clip))
        active.audio.defaultPlaybackRate = active.audio.playbackRate = Number(speed.value);
    });
    start.addEventListener('click', async () => {
      releaseClip();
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
        if (current !== t || player.paused) { player.pause(); return; }
        player.focus({preventScroll:true});
      } catch (error) {
        if (current === t && error.name !== 'AbortError') failed();
      }
    });
    t.querySelector('.chooser').addEventListener('toggle', event => {
      if (event.target.open && current === t) stopReading();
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
      stopReading();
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
