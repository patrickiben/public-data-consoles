(function(root) {
  'use strict';
  if (typeof WebAssembly === 'undefined' || typeof atob !== 'function') return;
  async function prepare() {
__CONSOLE_LOADER__
  }
  function schedule() {
    // A frame first, then a separate task. Inputs never wait for the module.
    root.requestAnimationFrame(function () {
      if (root.requestIdleCallback) root.requestIdleCallback(prepare, {timeout: 1500});
      else root.setTimeout(prepare, 0);
    });
  }
  root.addEventListener('load', function () {
    if (!__ON_INTENT__) return schedule();
    // Static references and place-dependent tools need no work for a passive visit.
    const triggers = ['pointerdown', 'keydown', 'focusin', 'click', 'change'];
    function intent() {
      for (const type of triggers) root.removeEventListener(type, intent, true);
      schedule();
    }
    for (const type of triggers) root.addEventListener(type, intent, true);
  }, {once: true});
})(globalThis);
