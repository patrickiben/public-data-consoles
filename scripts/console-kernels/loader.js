// Browser boundary for the self-contained Rust module. No external requests.
(function(root) {
  'use strict';
  if (typeof WebAssembly === 'undefined' || typeof atob !== 'function') return;
  try {
    const encoded = '__CONSOLE_WASM__';
    const bytes = typeof Uint8Array.fromBase64 === 'function'
      ? Uint8Array.fromBase64(encoded)
      : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
    const api = new WebAssembly.Instance(new WebAssembly.Module(bytes),
      {env: {log: Math.log, sqrt: Math.sqrt}}).exports;
    const data = new Float64Array(api.memory.buffer, api.offset(), api.capacity());
    root.ConsoleKernels = {
      api, data,
      distance(a, b) {
        if (a.length + b.length > data.length) return undefined;
        data.set(a);
        data.set(b, a.length);
        const result = api.w1(a.length, b.length);
        return Number.isFinite(result) ? result : null;
      }
    };
  } catch {
    // Offline readers and browsers that restrict Wasm use the existing path.
  }
})(globalThis);
