# The big machine (phase 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buy the big machine in the hangar, get in and out, drive it, suck sand from the hourglass pile onto its bed, drop that sand with the crane grab, refuel it from the cauldron or the jerrycan, upgrade its bed / grab / fuel tank, and see it grow through three looks.

**Architecture:** Pure rules in `src/game/machine.js` (state, save, suck, fuel, grab, driving step) on top of the existing heightfield, collision and `throwSand` code; one render module `src/render/machine.js` (three low-poly looks, crane, side hose with the phase-1 swirl); a small HUD bar `src/ui/machineBar.js`; `src/main.js` switches between on-foot and in-cab modes. The machine is a moving circle obstacle in `OBSTACLES`.

**Tech Stack:** Vite 5, Three.js 0.160, plain ES modules, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-hangar-machine-design.md` (Phase 3), building on `docs/superpowers/specs/2026-12-03-sand-planet-design.md`.

## Global Constraints

- No new runtime dependencies. Pure rules in `src/game/*` with tests; rendering in `src/render/*`; tuning numbers in `src/config.js` / `src/game/upgrades.js`.
- `node scripts/perf-check.mjs` must PASS: one model per look, reused meshes, no per-frame geometry rebuilds, nothing allocated per frame.
- No tutorial text: only short key prompts and labels (`E — get in`, `E — get out`, `Hold E — suck sand`, `Hold E — suck fuel`, `F — pour fuel`, `No fuel`, `Bed full`).
- Saves stay backward compatible: old saves load with no machine.
- Machine price **15000 coins**. Bed **300 → 600 → 1200 → 2400**, grab **20 → 35 → 60 → 100**, fuel tank **100 → 200 → 400 → 800**. Coins only, bought in the hangar menu.
- Fuel: **1 fuel per 30 s** of driving or sucking sand, **0.1 fuel per grab**, nothing while idle; a grab, driving and sucking are refused with an empty tank.
- Sucking sand **about 15 sand/s**; sucking fuel **about 5 fuel/s**; one grab **about 1 s**.
- Driving: W/S forward/back, A/D turn on the spot; top speed a bit faster than sprinting (SPRINT_SPEED is 10). **Designer's change (2026-12-13): the machine never drives into the water** — a move whose target (or any point of its circle's front edge) is below sea level stops it, so it can't leave the hangar until there is land in front of it. This replaces the spec's "shallow water up to 1.5 m".
- Looks: collision radius **1.5 / 2.2 / 3.2 m**, reach **6 / 9 / 13 m**, cab eye height **about 2.5 m** in the small look and higher in the bigger ones.
- Grab drop radius: **about 3 m at 20, 5 m at 100**; drop follows `canBuildAt` (all or nothing), like hand throwing.
- Pile cap once the machine is owned: **max(300, bed size)**.
- Bed sand only leaves through the grab (never banked at the workbench); passing out or drowning doesn't empty the bed; quitting in the cab resumes standing next to the machine.
- Update the main spec, README (controls) and `docs/PROJECT.md` in the task that changes behaviour.
- Implementers do not commit; the controller commits after review (CLAUDE.md).

## Review Focus

- Getting out next to the door when the door spot is blocked (water, hut wall, hangar wall): the player must land on a walkable, unblocked spot (try the other side, then behind), never inside a wall or in deep water. → Task 5 test `exitSpot`.
- The machine at the shore: it must stop with its whole circle on land, never with its front in the sea, and reversing away still works.
- Driving into the hangar and out again with the giant look: the 8.4 m door must let the 3.2 m circle through, and the hangar's walls must still stop it. → Task 3 test.
- Old saves and odd saves: no `machine` key, a machine with NaN position or fuel above the tank, bed above the bed size after a sanitize. → Task 2 tests.
- The pile cap with the machine: a 2400 bed and the pile above 300 must still render (full look, no overflow) and `putBack`/`scoop` keep working. → Task 1 test on `pileMax` and `tickPile`.
- Passing out (heat) while in the cab: you leave the cab, respawn as usual, the bed and fuel stay, the machine stays where it was, and its obstacle stays solid. → Task 5 step.

---

### Task 1: Machine tuning, upgrade ladders and the pile cap

**Files:**
- Modify: `src/config.js`, `src/game/upgrades.js`, `src/game/sand.js`, `src/main.js` (the `tickPile` call only)
- Test: `tests/machine_upgrades.test.js`, `tests/sand.test.js` (add)

**Interfaces:**
- Produces:
  - `MACHINE` in `src/config.js`: `{ price: 15000, bed: [300, 600, 1200, 2400], grab: [20, 35, 60, 100], tank: [100, 200, 400, 800], costs: { bed: [2000, 6000, 15000], grab: [2000, 6000, 15000], tank: [1500, 5000, 12000] }, looks: [{ radius: 1.5, reach: 6, eye: 2.5 }, { radius: 2.2, reach: 9, eye: 3.4 }, { radius: 3.2, reach: 13, eye: 4.6 }], lookAt: [3, 7], speed: 11, reverse: 5, turn: 1.4, burn: 1 / 30, grabFuel: 0.1, grabTime: 1, suckRate: 15, fuelRate: 5, maxDepth: 0, range: 6 }` (`lookAt`: the sum of the three ladder steps at which the medium and giant looks start; `range`: metres from the hourglass / cauldron where hold-E works, measured from the machine's centre minus its radius).
  - Branches in `BRANCHES`: `machine` (levels `No machine`, `Big machine`; cost `[15000]`), `mbed`, `mgrab`, `mtank` (4 levels each: the start step that comes with the machine, then three bought steps). All `station: 'hangar'`, `currency: 'coins'`. `mbed` / `mgrab` / `mtank` are `locked` until `levels.machine >= 1`. `STATIONS.hangar.columns = ['barrow', 'machine', 'mbed', 'mgrab', 'mtank']`.
  - `machineStats(up)` in `src/game/upgrades.js` → `{ owned: bool, look: 0|1|2, bedMax, grab, fuelMax, radius, reach, eye, dropRadius }`; `dropRadius = 3 + 2 * (grab - 20) / 80`; `look` = 0 below `lookAt[0]`, 1 below `lookAt[1]`, else 2, from `levels.mbed + levels.mgrab + levels.mtank`.
  - `statsFor(up)` also returns `machine: machineStats(up)` and `pileMax`.
  - `pileMax(up)` → `owned ? Math.max(PILE_MAX, bedMax) : PILE_MAX`.
  - `tickPile(sand, dt, rate = PILE_RATE, max = PILE_MAX)`.

- [ ] **Step 1: Write the failing tests** — `machineStats(newUpgrades())` is `{ owned: false, look: 0, bedMax: 300, grab: 20, fuelMax: 100, ... }`; after `levels.machine = 1, mbed = 3, mgrab = 3, mtank = 3` it is `{ owned: true, look: 2, bedMax: 2400, grab: 100, fuelMax: 800, radius: 3.2, reach: 13, dropRadius: 5 }`; sum 3 → look 1; `buy(up, 'mbed', 'hangar', wallet)` is `{ ok: false, reason: 'locked' }` without the machine; buying `machine` with 15000 coins works and takes the coins; `pileMax` is 300 without the machine and 2400 with bed step 3; `tickPile({ pile: 500 }, 10, 1, 2400)` grows to 510 and `tickPile({ pile: 300 }, 10, 1)` stays 300; `sanitizeUpgrades` drops `mbed`/`mgrab`/`mtank` to 0 when `machine` is 0 and clamps them to 0..3.
- [ ] **Step 2: Run** `npx vitest run tests/machine_upgrades.test.js tests/sand.test.js` — expect FAIL (missing exports).
- [ ] **Step 3: Implement** the config, branches, `machineStats`, `pileMax`, `tickPile`'s `max` parameter, the sanitize rule; in `main.js` pass `stats.pileMax` to `tickPile`. The hourglass render keeps clamping at the full look (`f ≤ 1`). The hangar menu must render the four new columns (locked cards show as locked) — check `src/ui/skillTree.js` handles five columns (widen if needed).
- [ ] **Step 4: Run** `npx vitest run` — all PASS.
- [ ] **Step 5:** Screenshot the hangar menu with and without the machine (`scratch/machine_menu.png`).

### Task 2: Machine state, save, sucking, fuel and the grab rules

**Files:**
- Create: `src/game/machine.js`
- Modify: `src/game/save.js`, `src/main.js` (create, save, load only)
- Test: `tests/machine.test.js`, `tests/save.test.js` (add)

**Interfaces:**
- Consumes: `machineStats(up)` (Task 1), `throwSand(sand, targetDir, heightfield, amount, radius, wall, key)` and `canBuildAt(hf, dir, wall, radius)` from `src/game/sand.js`.
- Produces (all in `src/game/machine.js`):
  - `newMachine()` → `{ placed: false, pos: Vector3 (unit dir), heading: Vector3 (tangent), bed: 0, fuel: 0, grabT: 0 }`.
  - `parkMachine(m, dir, heading, fuelMax)` — places it (`placed = true`) and fills the tank on the first purchase.
  - `machineToSave(m)` / `machineFromSave(d, ms)` — `{ placed, pos: [x,y,z], heading: [x,y,z], bed, fuel }`; anything invalid → `newMachine()`; `bed` clamped to `0..ms.bedMax`, `fuel` to `0..ms.fuelMax`.
  - `suckSand(m, sand, dt, ms)` → `{ ok, taken, reason?: 'full'|'empty'|'nofuel' }`: moves `min(MACHINE.suckRate * dt, sand.pile, ms.bedMax - m.bed)` and burns `MACHINE.burn * dt` fuel.
  - `suckFuel(m, cauldron, dt, ms)` → `{ ok, taken, reason?: 'full'|'empty' }`: moves pot fuel (`cauldron.fuel`) at `MACHINE.fuelRate`, up to `ms.fuelMax`. Burns nothing.
  - `pourCan(m, cauldron, ms)` → `{ ok, added }`: moves `cauldron.can` into the tank, up to `ms.fuelMax`.
  - `burn(m, seconds)` — `m.fuel = max(0, m.fuel - MACHINE.burn * seconds)`.
  - `grabBlock(m, hf, targetDir, ms, wall)` → `null` or `'empty'|'nofuel'|'reach'|'build'|'busy'`. `'reach'` when `groundDistance(m.pos, targetDir) > ms.reach`; `'build'` when `!canBuildAt(hf, targetDir, wall, ms.dropRadius)`; `'busy'` while `m.grabT > 0`.
  - `startGrab(m, ms)` — sets `m.grabT = MACHINE.grabTime`, takes `MACHINE.grabFuel`.
  - `finishGrab(m, hf, targetDir, ms, wall)` → `{ used }` — `throwSand(m, targetDir, hf, ms.grab, ms.dropRadius, wall, 'bed')`.
- Save: `serialize({..., machine})` writes `machine: machineToSave(machine)`; `deserialize` returns `machine: machineFromSave(d.machine, machineStats(up))`.

- [ ] **Step 1: Write the failing tests** — sucking 1 s with pile 100, bed 0, bedMax 300 takes 15 and burns 1/30 fuel; with bed 295 takes 5 and reports `'full'` next call; with no fuel reports `'nofuel'` and takes nothing; `suckFuel` 1 s with pot fuel 3 takes 3 then `'empty'`; `pourCan` stops at the tank size and leaves the rest in the can; `grabBlock` with bed 0 → `'empty'`, fuel 0.05 → `'nofuel'`, target 7 m away with reach 6 → `'reach'`; `startGrab` takes 0.1 fuel; `finishGrab` on flat land drops `min(grab, bed)` and reduces `bed`; `machineFromSave(undefined)` is unplaced; `machineFromSave({ pos: [NaN,1,0] })` is unplaced; bed 5000 with bedMax 300 loads as 300; a save round trip keeps `pos`, `heading`, `bed`, `fuel`; an old save without `machine` loads with an unplaced machine.
- [ ] **Step 2: Run** `npx vitest run tests/machine.test.js tests/save.test.js` — expect FAIL.
- [ ] **Step 3: Implement** `src/game/machine.js` and the save wiring; in `main.js` add `const machine = newMachine()`, put it in `game`, `Object.assign(machine, l.machine)` on load.
- [ ] **Step 4: Run** `npx vitest run` — all PASS.

### Task 3: Driving and the machine's collision

**Files:**
- Modify: `src/game/machine.js`, `src/world/collision.js`
- Test: `tests/machine_drive.test.js`, `tests/collision.test.js` (add)

**Interfaces:**
- Consumes: Task 2's machine state; `moveBlocked`, `OBSTACLES`; `hf.groundHeight(dir)` (sea is negative).
- Produces:
  - `moveBlocked(from, to, feetAboveGround, obstacles = OBSTACLES, radius = PLAYER_RADIUS)` and `blocked(dir, feet, obstacles, radius = PLAYER_RADIUS)` — the mover's radius replaces `PLAYER_RADIUS` in `penetration` (default behaviour unchanged).
  - `MACHINE_ID = 'machine'` and `machineObstacle` — one circle entry `{ kind: 'circle', id: MACHINE_ID, dir: Vector3, radius, top: -Infinity }` in `OBSTACLES`; `setMachineObstacle(dir, radius, on)` copies `dir` into it and sets `top` (Infinity when on).
  - `driveMachine(m, input, dt, hf, ms, obstacles = OBSTACLES)` → `{ moved: bool, reason?: 'nofuel'|'deep'|'blocked' }`: `input.moveX` turns the heading about the local up at `MACHINE.turn` rad/s (A/D, on the spot), `input.moveZ` moves along the heading at `MACHINE.speed` (forward) or `MACHINE.reverse` (back); the move is refused when the ground at the target centre, or at the front edge (`ms.radius` ahead along the move), is below sea level (`hf.groundHeight(dir) < -MACHINE.maxDepth`, with `maxDepth` 0) or `moveBlocked(..., ms.radius)` against `obstacles` without the machine's own entry; driving or turning burns `MACHINE.burn * dt`; nothing moves with `m.fuel <= 0`.

- [ ] **Step 1: Write the failing tests** (flat test heightfield like the existing controller tests) — 1 s of W moves about 11 m along the heading and burns 1/30 fuel; S moves about 5 m back; A for 1 s turns the heading by 1.4 rad and doesn't move the position; no fuel → `'nofuel'`, nothing moves; a target 0.2 m under water → `'deep'`; land whose front edge (radius ahead) is sea → `'deep'`; a circle obstacle 3 m ahead stops a radius-1.5 machine before its edge (`'blocked'`); `blocked(dir, 0, obs, 3.2)` is true where `blocked(dir, 0, obs)` is false; the giant look (radius 3.2) driving straight through the hangar door from outside reaches the inside, and driving sideways into a hangar side wall is blocked; the hut stops it.
- [ ] **Step 2: Run** `npx vitest run tests/machine_drive.test.js tests/collision.test.js` — expect FAIL.
- [ ] **Step 3: Implement** the radius parameter, the machine obstacle and `driveMachine` (position kept on the unit sphere as a direction; heading re-projected onto the tangent plane after each move).
- [ ] **Step 4: Run** `npx vitest run` — all PASS.

### Task 4: The machine's model (three looks, crane, hose, swirls)

**Files:**
- Create: `src/render/machine.js`
- Test: `tests/machine_render.test.js` (pure helpers only)

**Interfaces:**
- Consumes: `createSwirl(parent, { kind })` → `{ setAt, setStrength, update, dispose }` (`kind: 'sand'` on the pile, `'oil'` in the cauldron); `MACHINE.looks`.
- Produces: `createMachineView(scene, heightfield)` → `{ group, setLook(look), setPose(dir, heading), update(dt, { bedFill, grab: { t, from, to } | null, hose: { at: Vector3, kind: 'sand'|'oil' } | null, driving }), cabWorld(out), doorWorld(out), dispose() }`.
  - `setLook(0|1|2)`: shows one of three prebuilt groups — 0 Unimog-like (cab, short bed, small red crane behind the cab, four wheels), 1 medium (bigger bed, longer crane, first tracks), 2 giant crawler (high cab with a railing, long crane, wide tracks). Original low-poly style, no brand marks. Sizes match `MACHINE.looks[i].radius`.
  - The bed shows a sand heap scaled by `bedFill` (0..1).
  - The crane: when `grab` is set, `t` 0..1 animates swing to the bed, close, swing to `to` (world point), open; idle it rests folded over the bed. Rotation of existing meshes only.
  - The side hose: when `hose` is set it swings out toward `hose.at` (rotation + a scaled hose segment), and the swirl of `hose.kind` shows at `hose.at`; otherwise folded and the swirl fades.
  - Tracks/wheels turn while `driving`.
  - `cabWorld(out)` writes the cab eye position for the camera (eye height `MACHINE.looks[look].eye`); `doorWorld(out)` the point just outside the cab door (world).
- Pure helper (tested): `grabPhase(t)` → `{ swing: 0..1, open: 0..1, toTarget: bool }` for t in 0..1.

- [ ] **Step 1: Write the failing test** for `grabPhase`: t 0 → at the bed, open; 0.3 → closed over the bed; 0.7 → on the way to the target, closed; 1 → over the target, open.
- [ ] **Step 2: Run** it — expect FAIL.
- [ ] **Step 3: Implement** the three looks and the animation (build all meshes once, `setLook` toggles visibility).
- [ ] **Step 4: Run** `npx vitest run` — all PASS. Screenshot all three looks parked in front of the hangar via a temporary debug hook (`scratch/machine_looks.png`), and look at them.

### Task 5: Buying, getting in and out, driving, the cab view and the machine bar

**Files:**
- Create: `src/ui/machineBar.js`
- Modify: `src/main.js`, `src/player/input.js`, `README.md`, `docs/PROJECT.md`, main spec
- Test: `tests/machine.test.js` (add `exitSpot`), `tests/input.test.js` if one exists (add `interactHeld`)

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `input.sample()` also returns `interactHeld` (E is down right now).
  - `exitSpot(m, hf, ms, obstacles)` in `src/game/machine.js` → a unit dir: the first of door side, other side, behind (each `ms.radius + 1` m from the centre) that is `hf.walkable(dir)` and not `blocked(dir, 0, obstacles)` (the machine's own entry included); falls back to the door side.
  - `createMachineBar()` → `{ setVisible(on), update({ bed, bedMax, grab, fuel, fuelMax }) }` — a small bottom bar with three readouts (bed load, grab size, fuel), shown instead of the hotbar while in the cab.
- Behaviour in `main.js`:
  - Buying `machine` in the hangar menu calls `parkMachine(machine, hangarPoint(0, 0), <heading toward the door>, fuelMax)` (it stands inside the hangar, facing out) and turns the obstacle on.
  - Near the door on foot (`groundDistance(player.pos, doorWorld) <= 2`): `E — get in`. In the cab: `E — get out` puts the player at `exitSpot`. While in: `hotbar.setVisible(false)`, `machineBar.setVisible(true)`, hands hidden, no throw/scoop/items, thirst still ticks, the player's position follows the cab, mouse looks around from `cabWorld` (pitch and yaw relative to the heading), W/S/A/D go to `driveMachine` (sprint ignored), and the machine's obstacle is off while you drive and on when parked.
  - Hint text when driving is refused: `No fuel`; nothing for `'deep'` / `'blocked'` (it just stops).
  - Passing out in the cab: leave the cab first (obstacle on), then the usual respawn; bed and fuel unchanged.
  - Saving while in the cab writes the player's position as `exitSpot(...)`, so a reload resumes standing next to the machine.
  - Each frame: `machineView.setLook(ms.look)`, `setPose(machine.pos, machine.heading)`, `update(...)`.
  - README controls and docs updated (get in/out, drive).

- [ ] **Step 1: Write the failing tests** for `exitSpot` (door side free → door side; door side in deep water → other side; both sides blocked by a wall segment → behind) and `interactHeld`.
- [ ] **Step 2: Run** them — expect FAIL.
- [ ] **Step 3: Implement** the bar, `interactHeld`, `exitSpot` and the `main.js` mode switch.
- [ ] **Step 4: Run** `npx vitest run`, `npx vite build`, `pkill -f chromium; node scripts/perf-check.mjs` → PASS.
- [ ] **Step 5:** Playwright: buy the machine (`__debug` coins), get in, drive out of the hangar 5 s, drive toward the sea until it stops at the waterline, get out; screenshots `scratch/machine_cab.png`, `scratch/machine_parked.png`; check the player can't walk through the parked machine.

### Task 6: Sucking sand, the crane grab and refuelling in the game

**Files:**
- Modify: `src/main.js`, `README.md`, `docs/PROJECT.md`, main spec

**Interfaces:**
- Consumes: Task 2's `suckSand`, `suckFuel`, `pourCan`, `grabBlock`, `startGrab`, `finishGrab`; Task 4's `update({ grab, hose })`; Task 5's in-cab mode and `interactHeld`; the existing throw ring (`marker`) and `refuse()`.
- Behaviour:
  - In the cab within `MACHINE.range` of the hourglass (`groundDistance(machine.pos, HOURGLASS_DIR) - ms.radius`): hint `Hold E — suck sand`; while `interactHeld`, `suckSand` each frame and the hose shows `{ at: <pile top>, kind: 'sand' }`; hints `Bed full` / `No fuel` when refused.
  - In the cab within range of the cauldron: `Hold E — suck fuel`; while held, `suckFuel` and the hose shows `{ at: <cauldron pot>, kind: 'oil' }`.
  - On foot within 3 m of the parked machine with fuel in the jerrycan: `F — pour fuel` → `pourCan`.
  - In the cab: the throw ring shows at the aim point (`throwTarget` from the cab eye, capped at `ms.reach`) with radius `ms.dropRadius`, red when `grabBlock` says `'build'` or `'reach'`; click with `grabBlock(...) === null` → `startGrab`, the crane animates over `MACHINE.grabTime`, and at the end `finishGrab` at the target taken at click time; a refused click calls `refuse()` (the machine bar shakes, like the hotbar); `'empty'` and `'nofuel'` also refuse.
  - The bed never pays in at the workbench (F at the bench does nothing with bed sand).
  - Docs: controls (hold E, click to grab, F to pour fuel), the pile-cap rule, fuel use.

- [ ] **Step 1:** Implement the wiring.
- [ ] **Step 2: Run** `npx vitest run`, `npx vite build`, `pkill -f chromium; node scripts/perf-check.mjs` → PASS.
- [ ] **Step 3:** Playwright: park at the hourglass with pile 200, hold E 5 s (bed about 75, pile about 125), aim at the beach and click (sand lands, bed −20), aim at deep sea (red ring, refusal), drive to the cauldron with pot fuel and hold E (fuel rises), screenshots `scratch/machine_suck.png`, `scratch/machine_grab.png`, `scratch/machine_refuel.png`; look at them.
