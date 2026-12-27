// F3 admin panel, in the key prompts' style: live numbers, one key cap per admin key (layers show on / off), then the world's readout.
import { ADMIN_LAYERS, ADMIN_GIFTS } from '../game/admin.js';
import { KIND_IDS } from '../game/treasure.js';
import { cap } from './hintView.js';

const EVERY = 250; // ms between refreshes of the numbers

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function createAdminPanel({ onLogout } = {}) {
  const root = el('div'); root.id = 'admin';
  root.setAttribute('aria-label', 'Admin information');
  const grid = el('div', 'stats'), stat = {};
  for (const name of ['fps', 'frame', 'draws', 'triangles', 'chunks', 'graphics', 'detail', 'view', 'scale']) {
    const box = el('div', 'stat'), value = el('b', '', '-');
    box.append(el('small', '', name), value); grid.append(box); stat[name] = value;
  }
  const row = (slot, name) => {
    const r = el('div', 'key'); r.append(cap(String((slot + 1) % 10)), el('span', '', name)); return r; // (the tenth key is 0)
  };
  const layerRows = ADMIN_LAYERS.map((l, i) => { const r = row(i, l.name), pill = el('span', 'pill'); r.append(pill); return { id: l.id, r, pill, on: null }; });
  const view = el('div', 'key'), viewPill = el('span', 'pill'); view.append(cap('V'), el('span', '', 'Culling view'), viewPill);
  let viewOn = null;
  const info = el('pre');
  const out = el('button', 'key logout'); out.type = 'button'; out.append(cap('L'), el('span', '', 'Log out'));
  out.onclick = () => { out.blur(); onLogout?.(); };
  root.append(el('h2', '', 'ADMIN · F3'), grid, ...layerRows.map((l) => l.r), view, ...ADMIN_GIFTS.map((g, i) => row(ADMIN_LAYERS.length + i, g.name)), out, info);
  document.body.append(root);

  const f = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : '-');
  let frameMs = 0, statsAt = 0, infoAt = 0;
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  return {
    setVisible(on) { root.style.display = on ? 'block' : 'none'; frameMs = statsAt = infoAt = 0; },
    /** One frame took `ms` (smoothed). */
    tick(ms) { frameMs = frameMs ? frameMs + (ms - frameMs) * 0.08 : ms; },
    stats(s) {
      const now = performance.now();
      if (now - statsAt < EVERY || !frameMs) return;
      statsAt = now;
      set(stat.fps, f(1000 / frameMs, 0)); set(stat.frame, `${f(frameMs, 1)} ms`);
      set(stat.draws, String(s.drawCalls)); set(stat.triangles, s.triangles >= 1000 ? `${f(s.triangles / 1000, 0)}k` : String(s.triangles));
      set(stat.chunks, String(s.chunks)); set(stat.graphics, { high: 'High', low: 'Low' }[s.graphics] || 'Custom'); set(stat.detail, `${s.detail} m`);
      set(stat.view, `${s.view} m`); set(stat.scale, `${s.scale} %`);
    },
    update(i) {
      if (!!i.cull !== viewOn) { viewOn = !!i.cull; view.classList.toggle('on', viewOn); viewPill.textContent = viewOn ? 'ON' : 'OFF'; }
      for (const l of layerRows) {
        const on = !!i.layers?.[l.id];
        if (on !== l.on) { l.on = on; l.r.classList.toggle('on', on); l.pill.textContent = on ? 'ON' : 'OFF'; }
      }
      const now = performance.now();
      if (now - infoAt < EVERY) return;
      infoAt = now;
      set(info, [
        `pos      ${f(i.pos.x)} ${f(i.pos.y)} ${f(i.pos.z)}`,
        `ground   ${f(i.ground, 3)} m   ${i.grounded ? 'on ground' : 'in air'}`,
        `cell     #${i.cell}  h=${f(i.cellHeight, 3)}  ${i.cls}`,
        `pile     ${f(i.pile, 1)}  (+${f(i.pileRate, 1)}/s)`,
        `carried  ${f(i.carried, 1)}`,
        `water    ${f(i.water, 1)}`,
        `health   ${f(i.health, 1)}   ${i.swimming ? 'swimming' : ''}`,
        `wall     ${i.wall ? `water left ${f(i.wall.water, 1)} / ${i.wall.cap}  (level ${f(i.wallLevel, 2)} m)` : 'none placed'}`,
        `evap     tank ${f(i.evapTank, 1)} / ${i.evapCap}   reserve ${f(i.evapReserve ?? 0, 1)} / ${i.evapReserveCap ?? 0}   money ${i.money}`,
        `treasure ${i.treasure ? `${i.nearFinds ?? 0} on the seabed nearby (+${i.treasure.finds.length} loose) \u00b7 took ${i.treasure.collected.size} \u00b7 bag ${i.treasure.bag.length} \u00b7 shelf ${i.treasure.shelf.length}/${KIND_IDS.length}` : '-'}`,
        'green = walk   blue = wade   yellow = almost   red = water',
      ].join('\n'));
    },
  };
}
