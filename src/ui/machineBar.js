// The big machine's little bar (shown instead of the hotbar while you sit in the cab): bed load, grab size (`12 / 20` while the jaws hold sand; `PIPE 30 / s` with the pour pipe), water (only with the water tank), fuel.
export function createMachineBar() {
  const el = document.createElement('div');
  el.id = 'machinebar';
  el.style.display = 'none';
  el.innerHTML = `<style>
    #machinebar { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); display: flex; gap: 8px; z-index: 5; pointer-events: none;
      font-family: "Trebuchet MS", system-ui, sans-serif; }
    #machinebar .cell { position: relative; min-width: 128px; padding: 6px 12px 9px; border-radius: 10px; background: rgba(30,45,50,.62); border: 2px solid rgba(255,255,255,.18);
      color: #fff; text-shadow: 0 1px 2px #000; }
    #machinebar .lbl { font-size: 11px; color: rgba(255,255,255,.75); letter-spacing: .04em; text-transform: uppercase; }
    #machinebar .val { font-size: 17px; font-weight: 700; white-space: nowrap; }
    #machinebar .val small { font-size: 12px; font-weight: 600; opacity: .75; }
    #machinebar .meter { position: absolute; left: 10px; right: 10px; bottom: 4px; height: 4px; border-radius: 2px; background: rgba(255,255,255,.22); overflow: hidden; }
    #machinebar .meter i { display: block; height: 100%; width: 0; }
    #machinebar .bed i { background: #e2c47d; } #machinebar .fuel i { background: #f0a020; } #machinebar .water i { background: #4aa8ff; }
    #machinebar .fuel.low .val { color: #ff8a70; }
    #machinebar.shake .cell { animation: mb-shake .3s; }
    @keyframes mb-shake { 25% { transform: translate(-3px,-4px); } 75% { transform: translate(3px,-4px); } }
  </style>
  <div class="cell bed"><div class="lbl">Bed</div><div class="val"><span class="n">0</span> <small>/ 0</small></div><div class="meter"><i></i></div></div>
  <div class="cell grab"><div class="lbl">Grab</div><div class="val"><span class="n">0</span> <small></small></div></div>
  <div class="cell water" style="display:none"><div class="lbl">Water</div><div class="val"><span class="n">0</span> <small>/ 0</small></div><div class="meter"><i></i></div></div>
  <div class="cell fuel"><div class="lbl">Fuel</div><div class="val"><span class="n">0</span> <small>/ 0</small></div><div class="meter"><i></i></div></div>`;
  document.body.append(el);
  const q = (s) => el.querySelector(s);
  const bed = q('.bed'), fuel = q('.fuel'), water = q('.water');
  const waterN = water.querySelector('.n'), waterMaxEl = water.querySelector('small'), waterI = water.querySelector('i');
  const bedN = bed.querySelector('.n'), bedMax = bed.querySelector('small'), bedI = bed.querySelector('i');
  const grabN = q('.grab .n'), grabS = q('.grab small');
  const fuelN = fuel.querySelector('.n'), fuelMaxEl = fuel.querySelector('small'), fuelI = fuel.querySelector('i');
  const prev = { bed: -1, bedMax: -1, grab: -1, load: -1, pour: -1, fuel: -1, fuelMax: -1, water: -1, waterMax: -1 };
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  let shakeTimer = 0;
  return {
    el,
    /** Little shake when a grab or a suck is refused (like the hotbar's). */
    shake() { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); clearTimeout(shakeTimer); shakeTimer = setTimeout(() => el.classList.remove('shake'), 320); },
    setVisible(on) { el.style.display = on ? 'flex' : 'none'; },
    /** Only touches the page when a shown number changes (called every frame in the cab). */
    update({ bed: b, bedMax: bm, grab, load = 0, pour = 0, fuel: f, fuelMax: fm, water: w = 0, waterMax: wm = 0 }) {
      const bi = Math.round(b), fi = Math.ceil(f - 1e-6);
      if (bi !== prev.bed || bm !== prev.bedMax) { prev.bed = bi; prev.bedMax = bm; bedN.textContent = String(bi); bedMax.textContent = `/ ${bm}`; bedI.style.width = `${clamp01(b / bm) * 100}%`; }
      const li = Math.round(load); // holding sand: `12 / 20`, else the grab's size
      const pr = Math.round(pour); // with the pour pipe: `PIPE  30 / s`
      if (grab !== prev.grab || li !== prev.load || pr !== prev.pour) { prev.grab = grab; prev.load = li; prev.pour = pr; if (pr > 0) { grabN.textContent = 'PIPE'; grabS.textContent = `${pr} / s`; } else { grabN.textContent = String(li > 0 ? li : grab); grabS.textContent = li > 0 ? `/ ${grab}` : ''; } }
      const wi = Math.round(w); // the WATER tile only shows with a water tank
      if (wi !== prev.water || wm !== prev.waterMax) { prev.water = wi; if (wm !== prev.waterMax) water.style.display = wm > 0 ? '' : 'none'; prev.waterMax = wm; waterN.textContent = String(wi); waterMaxEl.textContent = `/ ${wm}`; waterI.style.width = `${wm > 0 ? clamp01(w / wm) * 100 : 0}%`; }
      if (fi !== prev.fuel || fm !== prev.fuelMax) { prev.fuel = fi; prev.fuelMax = fm; fuelN.textContent = String(Math.max(0, fi)); fuelMaxEl.textContent = `/ ${fm}`; fuelI.style.width = `${clamp01(f / fm) * 100}%`; fuel.classList.toggle('low', f / fm < 0.15); }
    },
  };
}
