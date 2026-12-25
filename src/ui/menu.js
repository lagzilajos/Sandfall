// Main menu (Continue / New game) and pause menu (Resume / Main menu). Pointer lock needs a click,
// so the menu's buttons start or resume play. hasSave() is asked each time the main menu shows.
export function createMenu({ hasSave, onContinue, onNew, onResume, onMainMenu, graphics, onGraphics, detail, onDetail }) {
  const el = document.createElement('div');
  el.id = 'menu';
  el.innerHTML = `
    <style>
      #menu { position: fixed; inset: 0; display: grid; place-items: center; background: linear-gradient(180deg, rgba(60,170,220,.55), rgba(240,200,120,.55)); font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; z-index: 10; }
      #menu .card { background: rgba(20,60,80,.55); padding: 28px 34px; border-radius: 18px; text-align: center; max-width: 420px; box-shadow: 0 10px 40px rgba(0,0,0,.25); }
      #menu h1 { margin: 0 0 4px; font-size: 44px; letter-spacing: 1px; text-shadow: 0 2px 6px rgba(0,0,0,.35); }
      #menu p { margin: 0 0 18px; opacity: .9; }
      #menu button { display: block; width: 100%; margin: 8px 0; padding: 12px; font-family: inherit; font-weight: 600; font-size: 18px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 10px; cursor: pointer; }
      #menu button:hover { background: #fff0b8; }
      #menu button[hidden] { display: none; }
      #menu button[data-a="gfx"], #menu button[data-a="detail"] { font-size: 14px; padding: 7px; background: rgba(255,255,255,.18); color: #fff; }
      #menu button[data-a="gfx"]:hover, #menu button[data-a="detail"]:hover { background: rgba(255,255,255,.3); }
      #menu button[data-a="detail"].dim { opacity: .5; }
      #menu ul { text-align: left; margin: 16px 0 0; padding-left: 18px; font-size: 14px; line-height: 1.6; opacity: .9; }
      #menu .bg { display: none; position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; }
      #menu.title { background: #3fa9e8; }
      #menu.title .bg { display: block; }
      #menu .card { position: relative; }
      /* Wide screens: card on the left, hourglass on the right so neither hides the other. Tall screens: hourglass
         stays centred (the picture is cropped at the sides) and the card sits low. */
      #menu.title { justify-items: start; padding-left: 6vw; }
      #menu .hgpos { transform: translateX(200px); }
      @media (max-aspect-ratio: 1/1) {
        #menu.title { justify-items: center; align-items: end; padding: 0 0 3vh; }
        #menu .hgpos { transform: none; }
      }
      #menu .waves { animation: mn-bob 3.2s ease-in-out infinite; }
      #menu .waves.w2 { animation-duration: 4.1s; animation-delay: -1.5s; }
      #menu .stream { animation: mn-flicker 1.1s ease-in-out infinite; }
      #menu .halo { animation: mn-flicker 6s ease-in-out infinite; }
      @keyframes mn-bob { 50% { transform: translateY(9px); } }
      @keyframes mn-flicker { 50% { opacity: .65; } }
    </style>
    <svg class="bg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="mn-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#3fa9e8"/><stop offset=".6" stop-color="#9adbf5"/><stop offset="1" stop-color="#ffe9b0"/>
        </linearGradient>
        <linearGradient id="mn-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#2fc4d6"/><stop offset="1" stop-color="#1678b8"/>
        </linearGradient>
        <clipPath id="mn-bulb"><path d="M690 170 H910 C910 270 840 330 814 400 H786 C760 330 690 270 690 170 Z"/></clipPath>
        <g id="mn-palm">
          <path d="M-12 0 Q-40 -120 8 -250 L26 -246 Q-8 -120 14 0 Z" fill="#a9743a"/>
          <path d="M-8 -60 L18 -64 M-22 -120 L8 -122 M-14 -180 L16 -182" stroke="#7d5224" stroke-width="5"/>
          <g transform="translate(17 -248)">
            <path id="mn-leaf" d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#2fa84f"/>
            <path d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#1f8a3e" transform="rotate(38)"/>
            <path d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#3cc060" transform="rotate(-38)"/>
            <path d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#2fa84f" transform="scale(-1 1)"/>
            <path d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#1f8a3e" transform="scale(-1 1) rotate(38)"/>
            <path d="M0 0 Q70 -70 170 -20 Q90 -34 0 0 Z" fill="#3cc060" transform="scale(-1 1) rotate(-38)"/>
            <circle cx="-8" cy="14" r="12" fill="#6b4220"/><circle cx="12" cy="18" r="12" fill="#7d5224"/>
          </g>
        </g>
      </defs>
      <rect width="1600" height="900" fill="url(#mn-sky)"/>
      <g class="sun">
        <circle class="halo" cx="1230" cy="170" r="130" fill="#fff3b0" opacity=".35"/>
        <circle cx="1230" cy="170" r="84" fill="#ffd84a"/>
      </g>
      <polygon points="150,150 300,110 420,150 300,170" fill="#fff" opacity=".85"/>
      <polygon points="1000,90 1120,60 1210,95 1110,115" fill="#fff" opacity=".7"/>
      <rect y="560" width="1600" height="340" fill="url(#mn-sea)"/>
      <polygon points="0,560 120,545 260,560 420,548 600,560 760,550 960,560 1180,548 1380,560 1600,548 1600,566 0,566" fill="#7fe3ee" opacity=".6"/>
      <g class="waves w1" fill="none" stroke="#c8f6fa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="60,640 100,626 140,640 180,626 220,640"/>
        <polyline points="1250,610 1290,596 1330,610 1370,596 1410,610"/>
        <polyline points="560,830 600,816 640,830 680,816 720,830"/>
      </g>
      <g class="waves w2" fill="none" stroke="#c8f6fa" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="130,760 170,746 210,760 250,746 290,760"/>
        <polyline points="1280,740 1320,726 1360,740 1400,726 1440,740"/>
        <polyline points="900,800 940,786 980,800 1020,786 1060,800"/>
        <polyline points="420,600 460,586 500,600 540,586 580,600"/>
      </g>
      <polygon points="200,735 300,690 520,672 1080,672 1300,690 1400,735 1250,790 900,805 560,805 330,790" fill="#e8c46a" opacity=".5"/>
      <path d="M230 720 Q330 650 520 640 L1080 640 Q1270 650 1370 720 Q1300 770 1100 775 L500 775 Q300 770 230 720 Z" fill="#f2d27a"/>
      <path d="M230 720 Q300 770 500 775 L1100 775 Q1300 770 1370 720 Q1300 745 1100 748 L500 748 Q300 745 230 720 Z" fill="#d9a94c"/>
      <path d="M320 692 Q420 645 560 638 L1040 638 Q1180 645 1280 692 Q1150 672 800 672 Q450 672 320 692 Z" fill="#4cc15a"/>
      <path d="M560 638 L1040 638 Q1120 640 1180 650 Q1000 660 800 660 Q600 660 420 650 Q480 640 560 638 Z" fill="#6bdb6e"/>
      <use href="#mn-palm" transform="translate(330 662)"/>
      <use href="#mn-palm" transform="translate(1260 664) scale(-1.1 1.1)"/>
      <use href="#mn-palm" transform="translate(1370 690) scale(.75)"/>
      <g class="hgpos"><g class="hourglass">
        <path d="M690 170 H910 C910 270 840 330 814 400 H786 C760 330 690 270 690 170 Z" fill="#dff4fb" opacity=".55"/>
        <g clip-path="url(#mn-bulb)"><rect x="680" y="250" width="240" height="160" fill="#f2c64e"/></g>
        <path d="M690 170 H910 C910 270 840 330 814 400 H786 C760 330 690 270 690 170 Z" fill="none" stroke="#b8dcea" stroke-width="5" stroke-linejoin="round"/>
        <polygon points="786,400 774,414 790,408 800,424 810,408 826,414 814,400" fill="#dff4fb" opacity=".8"/>
        <rect class="stream" x="798" y="410" width="5" height="212" fill="#f2c64e"/>
        <path d="M752 626 Q800 576 848 626 Z" fill="#f2c64e"/>
        <path d="M776 626 Q800 600 824 626 Z" fill="#ffe08a" opacity=".7"/>
        <rect x="660" y="136" width="280" height="34" rx="6" fill="#a9772f"/>
        <rect x="660" y="136" width="280" height="9" rx="4" fill="#c99342"/>
        <rect x="668" y="170" width="20" height="456" fill="#8a5f22"/>
        <rect x="912" y="170" width="20" height="456" fill="#8a5f22"/>
        <rect x="660" y="626" width="280" height="28" rx="6" fill="#a9772f"/>
        <rect x="660" y="626" width="280" height="8" rx="4" fill="#c99342"/>
      </g></g>
    </svg>
    <div class="card">
      <h1>Sandfall</h1>
      <p class="sub">Turn an ocean world into land.</p>
      <button data-a="resume" hidden>Resume</button>
      <button data-a="main" hidden>Main menu</button>
      <button data-a="continue" hidden>Continue</button>
      <button data-a="new">New game</button>
      <button data-a="gfx"></button>
      <button data-a="detail"></button>
      <ul>
        <li><b>WASD</b> move · <b>Shift</b> run · <b>Mouse</b> look</li>
        <li><b>E</b> scoop sand at the hourglass (hands) / fill your mug at the pond (mug) / open the workbench · <b>F</b> put sand in the workbench</li>
        <li><b>1 / 2 / 3</b> or <b>wheel</b> hands / mug / tool · <b>Click</b> throw sand · <b>hold click</b> drink</li>
        <li><b>Space</b> jump</li>
        <li><b>F3</b> admin view · <b>Esc</b> pause · <b>click</b> or <b>Enter</b> continue</li>
      </ul>
    </div>`;
  document.body.append(el);
  const btn = (a) => el.querySelector(`[data-a="${a}"]`);
  let started = false; // false = main menu, true = paused in a running game
  function render() {
    const save = hasSave();
    el.classList.toggle('title', !started); // title: opaque picture; pause: see-through over the game
    el.querySelector('.sub').textContent = started ? 'Paused — click anywhere or press Enter to continue' : 'Turn an ocean world into land.';
    btn('resume').hidden = !started;
    btn('main').hidden = !started;
    btn('continue').hidden = started || !save;
    btn('new').hidden = started;
    btn('new').textContent = save ? 'New game' : 'Start';
  }
  btn('continue').onclick = () => { started = true; onContinue(); };
  // Paused: a click anywhere (not just on Resume), Enter or Space continues. These can grab the mouse again;
  // browsers never let the Esc key do that (Esc always frees the mouse), so after Esc you'd still need a click.
  const isPaused = () => started && el.style.display !== 'none';
  el.addEventListener('click', (e) => { if (isPaused() && !e.target.closest('button')) onResume(); });
  addEventListener('keydown', (e) => {
    if (isPaused() && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); onResume(); }
  });
  btn('resume').onclick = () => onResume();
  btn('main').onclick = () => { onMainMenu(); started = false; render(); };
  btn('new').onclick = () => {
    if (hasSave() && !confirm('Start over? Your saved planet will be lost.')) return;
    started = true; onNew();
  };
  let level = graphics;
  let far = detail;
  const showLevel = () => {
    btn('gfx').textContent = `Graphics: ${level === 'low' ? 'Low' : 'High'}`;
    btn('detail').textContent = `Detail: ${far} m`;
    btn('detail').classList.toggle('dim', level === 'low'); // (it only matters on High, but can still be set)
    btn('detail').title = level === 'low' ? 'Used on High graphics' : 'How far the little details are drawn';
  };
  btn('gfx').onclick = () => { level = onGraphics(); showLevel(); };
  btn('detail').onclick = () => { far = onDetail(); showLevel(); };
  showLevel();
  render();
  return {
    show() { el.style.display = ''; render(); },
    hide() { el.style.display = 'none'; },
    /** The pause menu (not the main menu) is showing. */
    get paused() { return started && el.style.display !== 'none'; },
    /** The title menu (not the pause menu) is showing: it fully covers the canvas. */
    get title() { return !started && el.style.display !== 'none'; },
  };
}
