// The ending screen (step 7 task 4, designer 2026-12-20): shown after the fly-around once the monster's hole is full. The shop's warm wooden board:
// a short title, the run's numbers (game/stats.js endingRows) and a Keep playing button that closes it (back to the game). No tutorial text.
export function createEndingScreen({ onClose }) {
  const el = document.createElement('div');
  el.id = 'ending';
  el.innerHTML = `<style>
    #ending { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: radial-gradient(ellipse at center, rgba(40,30,15,.25), rgba(20,15,8,.6));
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; padding: 16px; box-sizing: border-box; }
    #ending.show { display: grid; animation: en-in .8s ease-out; }
    @keyframes en-in { from { opacity: 0; } to { opacity: 1; } }
    #ending .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px; padding: 0 26px 20px;
      box-shadow: 0 14px 50px rgba(0,0,0,.4); width: min(440px, 100%); max-height: 94vh; overflow: auto; box-sizing: border-box; text-align: center; }
    #ending .awning { height: 22px; margin: 0 -26px 18px; background: repeating-linear-gradient(90deg, #e9c46a 0 34px, #f4ead2 34px 68px);
      border-radius: 10px 10px 0 0; box-shadow: 0 4px 0 rgba(0,0,0,.18); }
    #ending .glass { width: 46px; height: 64px; margin: 0 auto 6px; }
    #ending h2 { margin: 0 0 4px; font-size: 32px; letter-spacing: .5px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #ending .sub { margin: 0 0 16px; font-size: 15px; color: #ffe8b8; }
    #ending dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 14px; margin: 0 0 18px; background: rgba(0,0,0,.2); border-radius: 12px; padding: 12px 16px; text-align: left; }
    #ending dt { font-size: 15px; color: #f4e6c8; }
    #ending dd { margin: 0; font-size: 16px; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
    #ending .keep { font-family: inherit; font-weight: 700; font-size: 17px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 10px; padding: 10px 26px; cursor: pointer; box-shadow: 0 3px 0 #b8892a; }
    #ending .keep:hover { background: #ffd052; }
  </style>
  <div class="board"><div class="awning"></div>
    <svg class="glass" viewBox="0 0 46 64"><rect x="4" y="2" width="38" height="6" rx="2" fill="#7a5028"/><rect x="4" y="56" width="38" height="6" rx="2" fill="#7a5028"/>
      <path d="M9 8h28c0 14-10 18-12 24 2 6 12 10 12 24H9c0-14 10-18 12-24C19 26 9 22 9 8z" fill="#e3f5fc" fill-opacity=".55" stroke="#f4ead2" stroke-width="1.6"/>
      <path d="M12 56c1-8 7-11 11-12 4 1 10 4 11 12z" fill="#f1d9a0"/><path d="M23 33v11" stroke="#f1d9a0" stroke-width="1.6"/></svg>
    <h2>The sea is sand.</h2>
    <p class="sub">The sea monster is gone and its hole is filled.</p>
    <dl></dl>
    <button class="keep">Keep playing</button>
  </div>`;
  document.body.appendChild(el);
  const dl = el.querySelector('dl');
  el.querySelector('.keep').onclick = () => onClose();
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  return {
    /** rows: [[label, value], ...] (game/stats.js endingRows). */
    show(rows) { dl.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join(''); el.classList.add('show'); },
    hide() { el.classList.remove('show'); },
    get open() { return el.classList.contains('show'); },
  };
}
