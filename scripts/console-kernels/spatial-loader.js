(function(root) {
  'use strict';
  if (typeof WebAssembly === 'undefined' || typeof atob !== 'function') return;
  function prepare() {
    if (root.prepareSpatialKernel !== prepare) return;
    delete root.prepareSpatialKernel;
__CONSOLE_LOADER__
  }
  root.addEventListener('load', function () {
    // A valid spatial screen can arrive before the idle callback. Let that
    // calculation use the same one-shot setup without a getter on every read.
    root.prepareSpatialKernel = prepare;
    root.requestAnimationFrame(function () {
      __SPATIAL_SCHEDULE__
    });
  }, {once: true});
})(globalThis);
