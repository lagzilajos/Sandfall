// The end screen (designer change 2026-12-26): shown after the spaceship has flown away. "You made it home", the run's numbers
// (game/stats.js endingRows), Keep playing (back to the world, the ship gone) and New game (asks first; main wipes the save).
export function createEndingScreen({ onClose, onNewGame }) {
  const el = document.createElement('div');
  el.id = 'ending';
  el.innerHTML = `<style>
    #ending { position: fixed; inset: 0; display: none; place-items: center; z-index: 9; background: radial-gradient(ellipse at center, rgba(20,30,70,.45), rgba(5,8,24,.88));
      font-family: "Trebuchet MS", system-ui, sans-serif; color: #fff; padding: 16px; box-sizing: border-box; }
    #ending.show { display: grid; animation: en-in .8s ease-out; }
    @keyframes en-in { from { opacity: 0; } to { opacity: 1; } }
    #ending .board { background: linear-gradient(180deg, #a8774a, #8a5d34); border: 4px solid #5e3c1e; border-radius: 16px; padding: 0 26px 20px;
      box-shadow: 0 14px 50px rgba(0,0,0,.4); width: min(440px, 100%); max-height: 94vh; overflow: auto; box-sizing: border-box; text-align: center; }
    #ending .awning { height: 22px; margin: 0 -26px 16px; background: repeating-linear-gradient(90deg, #e9c46a 0 34px, #f4ead2 34px 68px);
      border-radius: 10px 10px 0 0; box-shadow: 0 4px 0 rgba(0,0,0,.18); }
    #ending h2 { margin: 0 0 4px; font-size: 32px; letter-spacing: .5px; text-shadow: 0 2px 3px rgba(0,0,0,.35); }
    #ending .sub { margin: 0 0 16px; font-size: 15px; color: #ffe8b8; }
    #ending dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 14px; margin: 0 0 18px; background: rgba(0,0,0,.2); border-radius: 12px; padding: 12px 16px; text-align: left; }
    #ending dt { font-size: 15px; color: #f4e6c8; }
    #ending dd { margin: 0; font-size: 16px; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
    #ending button { font-family: inherit; font-weight: 700; font-size: 17px; color: #3a2a10; background: #ffe08a; border: none; border-radius: 10px; padding: 10px 22px; margin: 0 6px; cursor: pointer; box-shadow: 0 3px 0 #b8892a; }
    #ending button:hover { background: #ffd052; }
    #ending .again { background: #f4ead2; }
    #space { position: fixed; inset: 0; z-index: 8; pointer-events: none; opacity: 0; background:
      radial-gradient(1.5px 1.5px at 13% 22%, #fff 60%, transparent), radial-gradient(1px 1px at 71% 12%, #fff 60%, transparent), radial-gradient(1.5px 1.5px at 86% 63%, #cfe6ff 60%, transparent),
      radial-gradient(1px 1px at 28% 77%, #fff 60%, transparent), radial-gradient(1.5px 1.5px at 52% 36%, #ffe9b0 60%, transparent), radial-gradient(1px 1px at 93% 31%, #fff 60%, transparent),
      radial-gradient(1px 1px at 41% 8%, #fff 60%, transparent), radial-gradient(1.5px 1.5px at 8% 58%, #fff 60%, transparent), linear-gradient(180deg, #050a22, rgba(20,30,70,.6)); }
  </style>
  <div class="board"><div class="awning"></div>
    <h2>You made it home</h2>
    <p class="sub">The giant crab is gone and your ship flies again.</p>
    <dl></dl>
    <button class="keep">Keep playing</button><button class="again">New game</button>
  </div>`;
  const space = document.createElement('div');
  space.id = 'space';
  document.body.append(el, space);
  const dl = el.querySelector('dl');
  el.querySelector('.keep').onclick = () => onClose();
  el.querySelector('.again').onclick = () => { if (confirm('Start a new game? Your saved planet will be lost.')) onNewGame(); };
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  return {
    /** rows: [[label, value], ...] (game/stats.js endingRows). */
    show(rows) { dl.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join(''); el.classList.add('show'); space.style.opacity = 0; },
    hide() { el.classList.remove('show'); },
    /** The sky turning into space at the end of the lift-off, 0..1. */
    setSpace(k) { space.style.opacity = String(Math.max(0, Math.min(1, k)) * 0.8); },
    get open() { return el.classList.contains('show'); },
  };
}
