/* A high-resolution physical keyboard surface, without touching the animation.
   React only to pose changes, not every animation tick or scroll event. */
(() => {
  'use strict';
  const device = document.getElementById('device-render');
  const detail = document.getElementById('keyboard-detail');
  const pack = window.KEYBOARD_DETAIL;
  if (!device || !detail || !pack?.frames?.length) return;
  const ctx = detail.getContext('2d');
  if (!ctx) return;
  const frames = new Map(pack.frames.map(frame => [frame.pose, frame]));
  const decoded = new Map();
  const last = Math.max(...frames.keys());
  let started = false, displayed = 0;
  function sync() {
    const pose = Number(device.dataset.typingPose || 0);
    const frame = frames.get(pose), img = decoded.get(pose);
    // Until all detail frames are ready, keep movement on the original sequence.
    // An already-loaded final pose can be shown independently.
    if (!frame || !img || (pose !== last && decoded.size !== frames.size)) {
      detail.hidden = true;
      detail.dataset.pose = '';
      displayed = 0;
      return;
    }
    if (displayed === pose) return;
    detail.width = img.naturalWidth;
    detail.height = img.naturalHeight;
    ctx.drawImage(img, 0, 0);
    detail.style.left = (100 * frame.x / pack.width) + '%';
    detail.style.top = (100 * frame.y / pack.height) + '%';
    detail.style.width = (100 * frame.width / pack.width) + '%';
    detail.style.height = (100 * frame.height / pack.height) + '%';
    detail.dataset.pose = String(pose);
    detail.hidden = false;
    displayed = pose;
  }
  async function preload() {
    if (started || device.dataset.typingReady !== 'true') return;
    started = true;
    // The original opener and typing frames always finish loading first.
    // Prioritize the resting tilted camera; limit parallel decode memory.
    const queue = [...pack.frames].reverse();
    async function loadNext() {
      while (queue.length) {
        const frame = queue.shift();
        try {
          const img = new Image();
          img.decoding = 'async';
          img.fetchPriority = 'low';
          img.src = frame.src;
          await img.decode();
          if (img.naturalWidth !== frame.width || img.naturalHeight !== frame.height) continue;
          decoded.set(frame.pose, img);
          sync();
        } catch { /* Original keyboard remains available on failed asset loads. */ }
      }
    }
    await Promise.all([loadNext(), loadNext()]);
    detail.dataset.ready = String(decoded.size === frames.size);
    sync();
  }
  new MutationObserver(() => { preload(); sync(); }).observe(device, {
    attributes: true, attributeFilter: ['data-typing-ready', 'data-typing-pose']
  });
  preload();
  sync();
})();
