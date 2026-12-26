// The story (designer change 2026-12-26): an open picture book that turns its pages, shown when a new game starts and from the pause menu's
// Story button. Click / Space / → next, ← back, Esc or Skip leaves it; the last page's Begin starts. Flat low-poly pictures as inline SVG.
export const PAGES = [
  { art: 'land', title: 'Splashdown', text: 'You are an astronaut. Your little ship came down on an ocean planet, beside one tiny island of sand.' },
  { art: 'thief', title: 'The thief', text: 'A giant crab rose from the sea. It grabbed your spaceship and dragged it down into its lair, far across the water.' },
  { art: 'build', title: 'Sand into land', text: 'Scoop the sand, throw it into the sea and build land. Somewhere, a hidden ferry leads to the crab\u2019s lair.' },
  { art: 'fight', title: 'The fight', text: 'Fill its whirlpool to wake it, wall it in, and defeat the giant crab.' },
  { art: 'home', title: 'The way home', text: 'Then drain its lair \u2014 your ship is down there. Fly home.' },
];
/** The book shows for a new game only, never when a save is loaded. */
export const storyOnStart = (loaded) => !loaded;
/** Where a key takes you: the new page index, or -1 = leave the book; null = not the book's key. */
export function bookStep(page, code, count = PAGES.length) {
  if (code === 'Escape') return -1;
  if (code === 'ArrowLeft') return Math.max(0, page - 1);
  if (code === 'Space' || code === 'ArrowRight' || code === 'Enter') return page + 1 >= count ? -1 : page + 1;
  return null;
}

// ---- the pictures (320 x 300) ----
const sky = (a, b) => `<rect width="320" height="300" fill="${a}"/><rect y="150" width="320" height="45" fill="${b}"/>`;
const sea = '<rect y="190" width="320" height="110" fill="#2496c6"/><path d="M0 190 40 184 90 192 150 185 210 193 260 186 320 191V205H0Z" fill="#38bde6"/><path d="M20 240h38l-19 6zM210 262h44l-22 6zM150 225h30l-15 5z" fill="#8fe0f4"/>';
const island = (x, y, w) => `<path d="M${x - w} ${y} ${x - w * 0.55} ${y - 22} ${x + w * 0.3} ${y - 26} ${x + w} ${y}Z" fill="#f1d9a0"/><path d="M${x - w} ${y}H${x + w}L${x + w * 0.6} ${y + 9}H${x - w * 0.7}Z" fill="#d9b56a"/>`;
const palm = (x, y) => `<path d="M${x} ${y}l6 -44 7 1 -5 43z" fill="#a9743a"/><path d="M${x + 9} ${y - 44}l-34 -2 18 -13zM${x + 9} ${y - 44}l32 -6 -15 -12zM${x + 9} ${y - 44}l-6 -27 17 12zM${x + 9} ${y - 44}l24 14 4 -16z" fill="#2fa84f"/>`;
const ship = (x, y, s = 1, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M-22 14 -34 40h8L-12 22zM22 14 34 40h-8L12 22z" fill="#f07a26"/><path d="M-17 26-22-6-12-32H12L22-6 17 26Z" fill="#f4f2ea"/><path d="M-12-32 0-50 12-32Z" fill="#f07a26"/><path d="M-20 10h40v7h-40z" fill="#f07a26"/><circle cy="-10" r="10" fill="#f07a26"/><circle cy="-10" r="6.5" fill="#2a6f9c"/><path d="M-9 26h18l-4 9h-10z" fill="#3a3f46"/></g>`;
const man = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-9 0-6-18H6L9 0H3L0-10-3 0Z" fill="#e6e2d8"/><path d="M-9-18-7-34H7L9-18Z" fill="#f4f2ea"/><circle cy="-43" r="11" fill="#f4f2ea"/><path d="M-6-47h13l-2 9h-9z" fill="#2a6f9c"/><path d="M-9-32h-6v12h6z" fill="#f07a26"/></g>`;
const crab = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-52 8-78-8-92 10M52 8 78-8 92 10M-46 22-70 18-80 40M46 22 70 18 80 40" stroke="#a8321f" stroke-width="8" fill="none" stroke-linejoin="round"/><path d="M-60 6-40-30 0-40 40-30 60 6 36 30H-36Z" fill="#d6452c"/><path d="M-40-30 0-40 40-30 20-14H-20Z" fill="#ec6a45"/><path d="M-22-32-28-60M22-32 28-60" stroke="#d6452c" stroke-width="7"/><circle cx="-28" cy="-62" r="9" fill="#ffd84a"/><circle cx="28" cy="-62" r="9" fill="#ffd84a"/><circle cx="-28" cy="-61" r="3.5" fill="#222"/><circle cx="28" cy="-61" r="3.5" fill="#222"/><path d="M-62-2-96-34-84-58-70-40-60-52-48-30ZM62-2 96-34 84-58 70-40 60-52 48-30Z" fill="#c23a26"/><path d="M-18 8 0 16 18 8 12 2H-12Z" fill="#7c1f14"/></g>`;
const svg = (body) => `<svg viewBox="0 0 320 300" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
const ART = {
  land: () => svg(`${sky('#8fd3f4', '#c9ecfa')}<circle cx="262" cy="52" r="28" fill="#ffd84a"/>${sea}<path d="M30 20 118 92M48 14 126 80M16 40 100 104" stroke="#fff" stroke-width="5" opacity=".7"/>${ship(148, 116, 1.1, 128)}${island(190, 232, 92)}${palm(236, 208)}${man(166, 214)}`),
  thief: () => svg(`${sky('#3d4f7c', '#d9826a')}<circle cx="60" cy="70" r="24" fill="#ffcf7a"/>${sea}${ship(212, 84, 0.9, -32)}${crab(150, 186, 1.15)}<path d="M76 214 110 202 140 214 180 204 224 216 250 208V230H70Z" fill="#38bde6"/>${island(52, 268, 56)}${man(50, 247)}`),
  build: () => svg(`${sky('#8fd3f4', '#ffe9b0')}${sea}${island(70, 240, 110)}${palm(34, 214)}${man(116, 219)}<path d="M128 182Q176 128 220 204" stroke="#f1d9a0" stroke-width="9" stroke-dasharray="3 12" stroke-linecap="round" fill="none"/>${island(226, 220, 34)}<path d="M262 176h44l-9 14h-28z" fill="#a9772f"/><path d="M282 176v-30l20 24z" fill="#f4f2ea"/>`),
  fight: () => svg(`${sky('#2a2f55', '#5a4a78')}<circle cx="262" cy="50" r="20" fill="#e8ecff"/>${sea}${crab(160, 168, 1.3)}<path d="M20 232h62v-26H20zM88 240h66v-28H88zM160 240h66v-28h-66zM232 232h62v-26h-62z" fill="#b89058"/><path d="M26 212h50M96 219h50M168 219h50M238 212h50" stroke="#8a6a3c" stroke-width="3"/>${man(160, 298)}<circle cx="190" cy="252" r="7" fill="#ffe08a"/><circle cx="212" cy="228" r="5" fill="#ffe08a"/>`),
  home: () => svg(`<rect width="320" height="300" fill="#0d1436"/><path d="M28 40h4v4h-4zM90 96h3v3h-3zM250 36h4v4h-4zM286 120h3v3h-3zM60 160h3v3h-3zM210 90h3v3h-3zM140 30h3v3h-3z" fill="#fff"/><circle cx="160" cy="470" r="250" fill="#2496c6"/><path d="M96 236 130 226 160 234 150 252 108 254ZM196 244 222 232 240 250 214 262Z" fill="#f1d9a0"/><path d="M160 214 146 172 160 184 174 172Z" fill="#ff8a1e"/><path d="M160 196 153 172h14Z" fill="#fff0b0"/>${ship(160, 128, 1.35, 0)}`),
};

export function createStorybook() {
  const el = document.createElement('div');
  el.id = 'story';
  el.innerHTML = `<style>
    #story { position: fixed; inset: 0; z-index: 20; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 16px; background: radial-gradient(ellipse at center, #2b2140, #0c0a18);
      font-family: Georgia, "Times New Roman", serif; color: #3a2a18; user-select: none; cursor: pointer; }
    #story.show { display: flex; }
    #story .book { position: relative; width: min(840px, 94vw); aspect-ratio: 840 / 470; perspective: 1800px; padding: 12px; box-sizing: border-box; background: #7a3f22; border-radius: 12px; box-shadow: 0 24px 70px rgba(0,0,0,.6); }
    #story .spread { position: relative; width: 100%; height: 100%; }
    #story .half { position: absolute; top: 0; bottom: 0; width: 50%; overflow: hidden; background: #f6ecd2; box-sizing: border-box; backface-visibility: hidden; }
    #story .l { left: 0; border-radius: 6px 0 0 6px; box-shadow: inset -26px 0 30px -18px rgba(90,60,20,.45); }
    #story .r { left: 50%; border-radius: 0 6px 6px 0; box-shadow: inset 26px 0 30px -18px rgba(90,60,20,.45); }
    #story .pic { position: absolute; inset: 20px; border: 3px solid #5e3c1e; border-radius: 6px; overflow: hidden; }
    #story .pic svg { display: block; width: 100%; height: 100%; }
    #story .txt { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 8% 10%; text-align: center; }
    #story h3 { margin: 0 0 14px; font-size: clamp(18px, 3vw, 30px); color: #8a3b1c; }
    #story p { margin: 0; font-size: clamp(13px, 2vw, 20px); line-height: 1.55; }
    #story .no { position: absolute; bottom: 14px; left: 0; right: 0; font-size: 13px; opacity: .6; }
    #story .leaf { position: absolute; top: 0; bottom: 0; left: 50%; width: 50%; transform-style: preserve-3d; transform-origin: left center; transition: transform .7s ease-in-out; z-index: 2; }
    #story .leaf .half { left: 0; width: 100%; }
    #story .leaf .back { transform: rotateY(180deg); }
    #story .bar { display: flex; gap: 12px; align-items: center; color: #e9dcc0; font-family: "Trebuchet MS", system-ui, sans-serif; font-size: 13px; }
    #story button { font-family: "Trebuchet MS", system-ui, sans-serif; font-weight: 700; font-size: 16px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 10px; padding: 9px 22px; cursor: pointer; }
    #story button.skip { background: #d8ccb0; font-size: 14px; }
    #story button[hidden] { display: none; }
  </style>
  <div class="book"><div class="spread"></div></div>
  <div class="bar"><button class="skip">Skip</button><span>Click / Space / \u2192 next \u00b7 \u2190 back</span><button class="next"></button></div>`;
  document.body.append(el);
  const spread = el.querySelector('.spread'), next = el.querySelector('.next');
  let page = 0, onClose = null, turning = 0;
  const left = (i, cls = 'l') => `<div class="half ${cls}"><div class="pic">${ART[PAGES[i].art]()}</div></div>`;
  const right = (i, cls = 'r') => `<div class="half ${cls}"><div class="txt"><h3>${PAGES[i].title}</h3><p>${PAGES[i].text}</p><div class="no">${i + 1} / ${PAGES.length}</div></div></div>`;
  function still() { clearTimeout(turning); turning = 0; spread.innerHTML = left(page) + right(page); next.textContent = page === PAGES.length - 1 ? 'Begin' : 'Next'; }
  /** Turn from the current page to `to`: a leaf swings over the spine. */
  function go(to) {
    if (to === -1) { close(); return; }
    if (to === page) return;
    if (turning) still();
    const from = page, fwd = to > from;
    page = to;
    spread.innerHTML = (fwd ? left(from) + right(to) : left(to) + right(from)) +
      `<div class="leaf">${right(fwd ? from : to, 'front')}${left(fwd ? to : from, 'back')}</div>`;
    const leaf = spread.querySelector('.leaf');
    leaf.style.transition = 'none'; leaf.style.transform = `rotateY(${fwd ? 0 : -180}deg)`;
    void leaf.offsetWidth; // (the start position is applied before the turn begins)
    leaf.style.transition = ''; leaf.style.transform = `rotateY(${fwd ? -180 : 0}deg)`;
    next.textContent = page === PAGES.length - 1 ? 'Begin' : 'Next';
    turning = setTimeout(still, 750);
  }
  function close() { if (!el.classList.contains('show')) return; el.classList.remove('show'); clearTimeout(turning); turning = 0; const done = onClose; onClose = null; done?.(); }
  el.addEventListener('click', (e) => { e.stopPropagation(); go(e.target.closest('.skip') ? -1 : bookStep(page, 'Space')); });
  addEventListener('keydown', (e) => { // (capture: while the book is open its keys reach nothing else)
    if (!el.classList.contains('show')) return;
    e.stopImmediatePropagation(); e.preventDefault();
    const to = e.repeat ? null : bookStep(page, e.code);
    if (to !== null) go(to);
  }, true);
  return {
    /** Open at the first page; `done` runs when it closes (Begin, Skip or Esc). */
    show(done = null) { page = 0; onClose = done; el.classList.add('show'); document.activeElement?.blur?.(); still(); },
    close,
    get open() { return el.classList.contains('show'); },
    get page() { return page; },
  };
}
