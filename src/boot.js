// Boot: let the loading screen (in index.html) paint, then build the world by importing main.js,
// which is heavy and blocks the main thread for a moment.
const loader = document.getElementById('loading');
const hold = new URLSearchParams(location.search).has('holdLoading'); // debug: keep the loader up for screenshots
const test = new URLSearchParams(location.search).has('autoplay'); // test scripts: no fade, no minimum time
const MIN_MS = 700; // long enough to take in the space scene

let ready = false;
window.__sandfallReady = () => {
  if (ready || hold) return;
  ready = true;
  if (test) { loader.style.display = 'none'; return; }
  const wait = Math.max(0, MIN_MS - performance.now());
  setTimeout(() => {
    loader.classList.add('done');
    setTimeout(() => { loader.style.display = 'none'; }, 450);
  }, wait);
};

// Two frames: the first schedules a paint, the second runs after it.
requestAnimationFrame(() => requestAnimationFrame(() => {
  import('./main.js').catch((err) => {
    console.error(err);
    const p = loader.querySelector('p');
    p.textContent = 'Could not start: ' + (err && err.message ? err.message : err);
  });
}));
