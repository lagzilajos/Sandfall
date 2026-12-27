# Sand Planet — Game Design

*Designer change 2026-12-27: the game is called **Sandbound** (formerly Sandfall); storage keys keep the `sandfall.` prefix.*

Status: awaiting final approval · 2026-12-03

## 1. Intent

A first-person game set on a small planet that is almost entirely ocean. The
player starts on a tropical island next to a giant hourglass whose bottom is
broken; sand pours out of it endlessly. The player's job is to turn the whole
planet into land by carrying sand and dumping it into the water.

The designer wants it to feel **relaxing but fun**: calm, satisfying building
by day, a bit of action at night, a clear long-term goal, and steady upgrades.
The game should be **long (several hours)**, not a 30-minute toy, and should
end with a boss fight and the last patch of ocean being filled.

## 2. Goals, non-goals, anti-goals

**Goals**
- Satisfying core loop: grab sand → throw into water → watch land rise → walk on it.
- Long upgrade ladders so progress keeps coming for hours.
- Survival pressure from heat/thirst that pulls you back home, softened over
  time by upgrades and water stations.
- Day/night rhythm: build by day, defend at night.
- Runs smoothly in a desktop browser (performance is an explicit requirement).
- Save/load so a multi-hour game can be played across sessions.

**Non-goals**
- Realistic graphics. Style is bright, colourful, simple low-poly 3D.
- Mobile/touch support, multiplayer, gamepad (can come later).
- Procedural infinite worlds. One handcrafted-ish planet.

**Anti-goals (would make it a failure even if it "works")**
- Night monsters that wipe out big areas of work — that kills the relaxing feel.
  Monsters only ever destroy a **small patch**.
- Lag / stuttering as the land grows.
- Grindy dead time where no upgrade is within reach.
- Getting the car early — the tool ladder must be long.

## 3. Constraints

- Plays in a desktop web browser with keyboard + mouse (pointer lock, WASD,
  mouse look). Nothing to install for the player.
- Built in stages; each stage must be playable on its own so the designer can
  try it and steer.
- Must stay performant as the amount of land grows (see §6).

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Browser 3D game (Three.js), built in playable stages** | Instant to play, easy to test & iterate; simpler visuals | **Chosen** — playing early and steering matters most |
| B. Godot engine | More polished potential, editor the designer can open; must install, harder for us to test remotely | Rejected |
| Build everything at once | — | Rejected: no feedback until the end, too risky for a game this size |

## 5. The world

### 5.1 The planet
- A sphere. The horizon visibly **curves**; walking far enough eventually
  circles the globe. Gravity points to the planet's centre; the player's "up"
  is away from the centre.
- A water sphere at sea level covers a seabed of varying depth.
- The **home island** sits at one pole. On it: the **broken hourglass** (sand
  source + shade), a **fresh-water pond**, the **shop**, the **evaporator**,
  palm trees, and a **trophy shelf**.

### 5.2 Rings (progression regions)
The ocean is divided into concentric **rings** around the home island,
measured by distance from home:

1. **Shallows** — needs little sand per spot, weak monsters, basic treasure.
2. **Deep water** — more sand per spot, tougher monsters, better treasure.
3. **Very deep water** — lots of sand, dangerous monsters, rare treasure.
4. **The Abyss / Boss lair** — far side of the planet; home of the giant sea monster.

Rings unlock as the **planet meter** fills (see §7.4). When a ring unlocks,
glowing outlines appear where water stations can be built there.

**Built (designer change 2026-12-16):** ring 0 is always open; rings 1–3 open at the goals in §7.4 and never close again.
A locked ring stops only one thing: you cannot place a wall whose centre is in it (the ghost is red, label and hint `Ring locked`).
Swimming and driving there are allowed. `RING_ANGLES` in `config.js` give the borders (0.70 / 1.57 / 2.44 rad from the pole).

### 5.3 Filling water with sand
- Every spot of ocean has a depth. Dumping sand raises the seabed there.
- When a spot's seabed rises above sea level it becomes **land** you can walk
  on. Shallow spots need a little sand; deep spots need a lot.
- You **cannot walk on water** — you must throw sand ahead of you to extend land.
- Sand thrown spreads a little around where it lands so land grows in a
  natural blob, not single pixels.
- **Land stops rising at a low beach height** just above sea level — no hills.
  Sand thrown onto finished land rolls/spreads to the nearest water instead
  (or is not accepted), so every grain goes toward filling the ocean.
- **Deep water needs the wall (round 2).** Thrown sand only builds where the water is shallower than `DEEP_SAND_LIMIT` (1.5 m).
  Aim at deeper water and the throw ring turns red; click does nothing (the hotbar shakes, the sand stays in the bag) —
  EXCEPT inside your placed wall once it is drained: there you can always throw (§7.16). The rule is `canBuildAt(hf, dir, wall)`
  in `game/sand.js` (inside the wall the depth is counted from the water left in there).
- **The hourglass is the only sand source.** The player can never dig sand back
  up from land or beaches. (The big machine only scoops from its own sand bed.)

## 6. Performance requirements (designer's explicit ask)

- **Not drawn when behind you / off-screen** (frustum culling).
- **Not drawn when past the horizon** — on a sphere, terrain beyond the
  horizon is skipped entirely.
- **Hidden things are deferred**: objects blocked from view (e.g. behind the
  island's trees or the hourglass) shouldn't cost rendering. A full occlusion
  system is expensive; builder may use a simpler approximation (e.g. coarse
  occluders, or simply distance-based detail levels) as long as the game stays
  smooth.
- Terrain split into **chunks**; only chunks near the player get full detail,
  distant ones get low detail.
- Target: smooth play (~60 fps) on an ordinary laptop, even late game.

## 7. Systems

### 7.1 Survival: heat and thirst
- The player has a **water meter**. It drains while outside shade; faster on
  sand/desert, and faster the further from home.
- On the home island's green grass the drain is halved (designer request).
- Shade (under the hourglass, inside the shop hut and the hangar, at stations with shade) stops the drain but does **not** refill it;
  only drinking (pond, mug) refills.
- You drink from your **mug** (carried water). Fill the mug at the pond or at
  water stations.
- Running out of water → you pass out and wake at home (relaxing-friendly
  penalty: lose carried sand and **25 % of your coins** (`DEATH_MONEY_LOSS`, rounded down), never upgrades).
  The faint overlay shows the loss under the message, e.g. "−12 coins" (`loseCoins` in `game/survival.js`, charged once when you
  pass out). Drowning (health at 0) costs the same.

### 7.2 Sand source: the hourglass
Sand falls continuously from the broken bottom into a pile the player scoops
from. Upgrades make it fall faster and the pile bigger:
1. Small crack → 2. Bigger crack → 3. Second crack → 4. Bottom fully broken open.
Only the top bulb is left (no lower bulb, no shards on the ground); its hole and the sand stream get bigger with each
crack upgrade. The pile is not drawn when empty.

### 7.3 Sand tools (how much you carry/throw per action)
1. Bare hands — 1–2 grains
2. Glove — a full handful
3. Spoon
4. Toy shovel
5. Real shovel
6. Bucket
7. Wheelbarrow — built: sold for 1500 coins at the hangar's work counter, only after the shop's Big sack. Carries 60, tips all 60 in one click in a 4 m circle (same `canBuildAt` rule), you walk at 80% speed while it is out on land (not in water). Replaces the bucket in slot 3; E at the hourglass fills it, F at the workbench banks its load. See §7.22
8. ~~Sand cannon~~ — dropped (designer change 2026-12-16)
9. Sand truck (the car) — this is the big machine below (designer change 2026-12-16)
10. **The big machine** — drivable; a digging arm at the front and a sand bed
    behind it. You load sand into the bed; the arm scoops from the bed and
    dumps it into the water. Late-game; biggest throughput.

### 7.4 Planet meter
- **Finish the ring (designer change 2026-12-26):** a row at the top of the workbench menu, `Finish <next ring>`, with the m² left and the sand cost, hidden once all rings are open. The plan (`game/autofill.js`) grows from the home island's coast layer by layer, shallowest cells first, up to the goal + 1 cell; only next to land, in an open ring, shallower than the thrown-sand limit, never in or on the wall, on a water-station spot, a jetty or the lair atoll. Cost = beach height − cell height, summed. Paid from the truck's bed, then the hourglass pile, then the bank; nothing is spent without room or sand. The show (`render/autofillShow.js`, `AUTOFILL` in `config.js`): camera up to 150–200 m, a comet with a trail raises the cells in passes round the island, camera back; about 10.4 s; Space / Esc skip; input off, HUD hidden but a "Filling…" bar, time and thirst paused, crabs hidden, saved at the end.
- **Player-reported fixes (designer change 2026-12-26):** the sand vacuum's aim is `vacAim` (`game/hose.js`): the view ray against the visible pile cone (`pileShape`, `game/sand.js`) or a 0.6 m column round the falling stream, within `MACHINE.vacuumReach` of the eye; in the stream `suckSand` takes at least the pile's rate. The parked truck's obstacle is an oriented box (`machineBox`: looks[i].body front / side [wheels, tracks] / -tail), not a circle; `exitSpot` stands you clear of it. Both hoses are one smooth round tube; tube B and the suction pipe show only while aiming at a target. Narrower than 16:9 the hands picture is scaled by (aspect / (16/9))^0.6, anchored at the bottom. The scope view has only a thin shade at the lens's edge.
- **Held hoses (designer change 2026-12-26):** the water nozzle and the sand vacuum are held low in the lower right, pointing forward, clear of the crosshair; the sack or pouch in the left hand is put away while a hose is out (`HOSE_RIG` in `render/hands.js`).
Shows % of the planet turned into land. Filling it unlocks rings and reveals
new things (islands, wrecks, ruins to explore/loot).

**Built (designer change 2026-12-16):** the meter counts **ring goals**, not the real percent (the planet is huge, R = 1000 m).
Land made = player-sand cells (originally sea, now height ≥ 0) × `CELL_SIZE²` in m², over the whole planet. It is counted once on load
and then updated from the heightfield's change events (`game/planet.js`). `PLANET.goals = [1500, 6000, 20000]` m² open ring 1, 2, 3
(`PLANET.names`). The open count never goes down (saved as `planet: { open }`; old saves work it out from their land). HUD: a bar at the
top centre with the next ring's name and `land / goal m²` (`All rings open · N m²` at the end) and a ~3 s toast `<Ring> is open!`.

### 7.5 The money loop: wall → pump → evaporator
(Slice A — wall, placing, scooping with the mug, walking on the drained seabed — is built: see §7.16. Slice B — evaporator and money — is built: see §7.17. Treasure and the trophy shelf (point 4) are built: see §7.19.)
1. **Wall**: an **octagonal (8-sided)** wall placed in the water touching your
   land. It traps the water inside.
   Stages: sandbags → stone → metal → giant octagon. Better walls can be placed
   in deeper water (deeper = better treasure).
2. **Pump** water out of the enclosure (7 types, faster each):
   1. Your mug  2. Bucket  3. Hand pump  4. Foot pump
   5. Motor pump — **burns fuel from the cauldron (§7.21)**  6. Double motor pump  7. Giant pump
   Pump capacity/storage also grows.
3. Pumped water goes to the **evaporator** (furnace with chimney) on the home
   island. It boils water into **steam**; steam is sold for **money**.
   The evaporator is upgradeable (boils faster).
4. As the enclosure drains, the seabed is exposed: **treasure** may be found.
   Treasure can be **sold** or **kept and displayed on the shelf** at home.
5. Fill the now-empty hole with sand → it becomes land (counts toward the meter).
   Wall can then be picked up and reused.

### 7.6 Suit (how long you survive the heat)
1. T-shirt + cap → 2. Sun hat + light clothes → 3. Cooling vest →
4. Desert suit → 5. Desert suit with canteen belt →
6. **Water tank on your back** (final; lets you go much further).

**Boots (designer addition, playtest 4):** an upgrade line that lets you wade further out from
the shore (starts at 0.6 m past dry land; each boots level adds more).

### 7.7 Mug (water carried)
Small mug → big mug → water bottle → canteen. After that the suit's back tank
takes over.

### 7.8 Water stations
- When a ring unlocks, **outlines** appear at fixed spots.
- **Build** a station with **sand**; **upgrade** it with **money**:
  small water barrel → water station → big station with shade.
- Stations refill your mug and let you push further from home.
- Many spread across the planet.
- **Built (designer change 2026-12-16):** a station's only job is to **refill your mug** (no shade, no respawn, no machine
  tank filling). Fixed spots per ring (`WATER_STATIONS.spots`): 6 in the Shallows (70–300 m from the pole), 4 / 3 / 2 in
  the outer rings; they show (cyan dashed ring on the water + light pillar) only while their ring is open. `E` within 4 m
  builds the barrel for 60 / 150 / 300 / 600 sand (by ring) from the workbench bank and turns a 2.6 m disc into beach land
  (counts toward the planet meter); `E` fills the mug (`E — fill mug (12 left)`, `Station empty`); `F` upgrades with coins:
  Water barrel (6 sips, 1 / 20 s) → Water station (300 coins, 20 sips, 1 / 8 s) → Big station (1200 coins, 60 sips, 1 / 3 s).
  They refill offline (max 12 h, save timestamp like the evaporator). Save key `stations`. Code: `game/stations.js`, `render/stations.js`.

### 7.9 Day / night and monsters
**Designer change 2026-12-17 — no thirst at night:** the thirst drain is multiplied by `1 - nightFactor(clock)` (in `main.js`, on top of the suit's `thirstMult`), so it fades out over the dusk blend, is zero all night and fades back in at dawn.


> **Designer change 2026-12-17:** the sand gun is sold at the **gun shop**, a 4 x 3 m wooden kiosk beside the hut (`GUNSHOP_SPOT` [23 m, 1.08 rad], front toward the hourglass, solid walls and counter, E within 1.4 m of its counter, open from the start); the shop counter no longer sells it. Slot 1 with empty hands **punches** crabs (`PUNCH`: 1.8 m, 45°, 1 damage, 2.5 m push, 0.5 s). The gun is held like a rifle at the shoulder.
>
> **Designer change 2026-12-17:** the gun shop is **locked** (`game/gunlock.js`, same lock as the hut and hangar: `{ key, unlocked }`, saved as `gunshop`): a wooden roll-down shutter with a chain and padlock closes its front; the **Gun shop key** (`GUN_KEY_PRICE` 600 coins, shop group `key`, `up.shop.gunKey`) is sold at the shop counter; E at the shutter within 2.5 m unlocks it with the hut's key/chain animation, then the shutter rolls up; until then the counter's *E — gun shop* does not show. Old saves: locked with no key, except a save that already owns the sand gun starts unlocked. No collision change.
**Day / night cycle (built; designer choices 2026-12-16).** One cycle is **10 min of day + 3 min of night** (`DAYNIGHT` in `config.js`: `day 600, night 180, fade 25` seconds).
Dusk is the first 25 s of the night and dawn the last 25 s (smoothstep blends); a new game starts in the morning (clock 0). Pure logic in `game/daynight.js`: the clock
is `{ t }` (seconds into the 780 s cycle), `isNight(clock)` is true from the start of dusk to the end of dawn, `nightFactor(clock)` is 0 by day .. 1 in the deep night
(this is the API crabs and the sand gun use). The clock advances only while the game runs (not on the title menu or while paused; the workbench and shop screens keep it
running, like the hourglass pile), is saved as `clock: { t }` (older saves: morning) and does not run while the game is closed. Admin (F3) key **5** jumps to dusk by day and back
to the morning at night.
- *Sky* (`render/scenery.js`, `update(clock, camPos, camQuat, seconds)` every frame): the sun (a disc plus the one directional light) climbs from low in the morning, is high at noon and sets
  half way through the dusk; at night the same light becomes bluish, weak moonlight from the moon (a pale disc opposite the sun); ONE `THREE.Points` star field (3000 points on the
  upper hemisphere round the eye, fading in with the night); sky and fog blend to dark navy `#0d1a33` (fog closes in from 160/620 to 30/380 m), the hemisphere light drops to
  about 40% with a blue tint, dusk and dawn mix in warm orange, the ocean (and the water inside a wall) darkens and loses its shine. It stays playable: ground and sea read ~40 m round you.
- **The sky's look (designer change 2026-12-24, graphics pass 2/4):** a gradient dome, deeper blue overhead and pale at the horizon (the fog takes the horizon's colour); a round soft-edged sun and moon with a gentle halo; at dusk and dawn warm orange, pink and purple bands on the sun's side and cooler colours opposite; at night deep navy, a little lighter near the horizon, the stars coming out once the sunset fades; soft stylised clouds drifting slowly, white by day, orange-pink at dusk / dawn, faint grey-blue at night. The water stations' pillars are painted by day and glow at night so they show against it. (Replaces the single sky colour and `#0d1a33` navy above.)
- **The sea's look (designer change 2026-12-24, graphics pass 1/4):** gentle moving ripples (only the lighting; the surface stays put), clear turquoise over shallow seabed turning deep blue with depth, a soft breathing foam line on every shore (only a hint inside a wall), a glittering path toward the sun (fainter toward the moon) and the sky's colour showing in the water toward the horizon. The day / night tint applies to all of it.
- **Light and shadows (designer change 2026-12-24, graphics pass 3/4):** white light at noon, warm gold in the late afternoon, orange and long soft shadows at dusk and dawn, blue moonlight with faint shadows at night; shaded sides tinted by the sky and the sand. Shadows are drawn round the player (about 35 m each way). A **Graphics preset High / Low** in Settings (default High); Low has no shadows, clouds, sky gradient, sun / moon glow, sea ripples, glitter or grass tufts.
- **Detail distance (designer change 2026-12-25, a slider since 2026-12-26):** 10–100 m, default 50. It limits, from the camera: grass tufts (cap 40 m), sea ripples / glitter / foam, shadow reach (half-size 12–50 m), palm sway, steam / smoke / swirls; clouds are none up to 25 m, all at 100 m, linear between. Gameplay objects, buildings, crabs, the boss and prompts are not affected.
- **Settings screen (designer change 2026-12-26):** one **Settings** button in the title and pause menu replaces the two cycling buttons; a warm rounded panel with a row per setting, **Back** (and Esc) and **Reset to default**. Applies at once; saved as JSON in `sandfall.settings` (migrated from `sandfall.graphics` / `sandfall.detail`). View distance 300–1500 m (default 620: the day fog's far end and the camera's far plane; fog near and night fog scale with it; terrain LOD range 120 m × scale, within 80–240 m; the ending keeps `ENDING.far` / `ENDING.fog`), Detail distance, Render scale 50–100 % of the pixel ratio, Field of view 60–100° (70; the scope zooms from it), Mouse sensitivity 0.2–3×, Invert mouse Y, Show FPS (corner readout), Graphics preset High / Low with the switches Shadows, Clouds, Grass tufts, Sea ripples & glitter, Palm & grass sway (changing one shows Custom; the sky's gradient, sun / moon glow and the steam's range follow the last preset matched). `game/settings.js`, `ui/settingsPanel.js`.
- **Admin panel (designer change 2026-12-25):** the F3 panel has the key prompts' look: live stats (smoothed fps, frame ms, draw calls, triangles, chunks, Graphics, Detail, View, Render scale; 4 times a second), a key cap per admin key (lit, with ON / OFF, for layers), then the earlier readout in a smaller muted font.
- **Culling view (designer change 2026-12-26):** in admin mode **V** (its own row in the panel, ON / OFF; off when admin mode is left) shows the world from a debug camera 25 m behind and 30 m above the player (mouse wheel 12–120 m) while culling by the player's camera: what three would not draw for it is not drawn (nor casts a shadow), and grass, sea detail and sway still follow the player's eye. Overlays: a green wireframe capsule with a facing line, yellow view lines to the Detail distance, a fainter set to the horizon, a faint circle on the ground at the Detail distance. No hands; no haze; not during the ferry ride or the ending. The panel's draws / triangles leave the overlays out. Objects built as one mesh (palms, tufts, crabs, wall, hose) show whole. `game/cullview.js`, `render/cullView.js`.
- **Admin login (designer change 2026-12-27):** the admin view needs a login. F3 first opens a username / password dialog (mouse freed, the game frozen, no key reaches it; Esc cancels); wrong: shake + message, and from the third wrong try a growing wait (1, 2, 4 … 30 s). Right: the view opens and stays unlocked for this browser tab (`sessionStorage`); **L** or the panel's Log out row locks it again. Only a PBKDF2-SHA256 verifier is in the code (`game/adminAuth.js`); a client-side check can be bypassed by editing the JS, it only keeps the password unreadable. `window.__debug` exists on the dev server always, in the built game only after the login; the performance check uses `window.__test.autoWalk` (with `?autoplay`).
- **Off-screen effects and truck parts (designer change 2026-12-26):** every separate truck mesh (bed sand, pour stream, hose, suction swirl, headlamp glow and beams) has real bounds, so it is culled with the truck. The hourglass's falling sand is neither moved nor drawn while the player's camera can't see it (frustum incl. the View distance); `tickPile` is untouched, so the pile grows the same.
- **Truck lamps and mirrors (designer change 2026-12-26):** the faked headlamps reach 33 m, 16 m wide at the far end with soft edges, with a warm core near the truck and two faint 6 m beams (still no real light). The side mirrors (strut forward from the front pillar, raised rim) show a live rear view in the driver's seat: 128×192 per glass, each redrawn every 3rd frame and only while on screen, no hands or HUD, shadow map reused, 180 m far. The view is drawn into a canvas corner and copied to the glass before the frame. Graphics Low: plain sky-tinted glass. `render/mirrors.js`.
- **Palms and grass (designer change 2026-12-25):** palms have a curved ringed trunk, arching feathery fronds (older lower ones yellowish), coconuts on some, and sway in the wind; each has its own height and lean, the same on every load (positions and solidity unchanged). The grass has soft patches of several greens, is yellower near the beach and blends into the sand. On High, small swaying grass tufts grow round you (not on sand, buildings, stations, the pond or the hourglass platform); Low has the colours only.
- **Buildings and props (designer change 2026-12-25, graphics pass 4/4):** warm stylised low-poly with chamfered edges, trim and small details. The hourglass has turned posts with carved rings, a moulded top cap with brass corner fittings, a rounded glass bulb with reflections, a ragged hole and cracks that grow with the crack upgrades. The shop hut has grooved planks, a shingle roof with ridge cap and barge boards, lintels, a plank porch, a scalloped awning and a studded coin sign; the workbench has a thick plank top, braces, a vice and tools; the hangar has corrugated walls, door rails, roof trim, gutters, a little rust and a lamp over the door; the evaporator, fuel cauldron, gun shop and water stations got rounder pots, rivets, better stones and logs, shingles, barrel staves and deck piles. Footprints, collision, interaction spots, animations and upgrade stages are unchanged.
- *Night lights* (all emissive / unlit materials, no extra real lights): the evaporator's fire throws a soft additive glow while it boils, the hut's and hangar's window panes glow
  warm, the water stations' outline pillars get brighter and ignore the night fog, the big machine's headlight lenses (one extra tiny mesh per look) light up.
- *HUD:* a pill next to the planet meter with a sun / moon icon and `Night in 3:20` (day) or `Dawn in 1:05` (night).

**Night crabs (built; designer choices 2026-12-16).** Pure logic `game/crabs.js` (numbers in `CRABS`, `config.js`), pictures `render/crabs.js`.
- *Spawning:* only while it is night and not yet dawn; one crab every 15 s (the first 4 s into the night), in the sea 60–110 m from the player (a seabed cell that is water, not land,
  not in / on a placed wall). Tier = the ring of the spawn point: small hp 3 · 1.6 m/s, medium 6 · 2.0, big (spiky) 12 · 2.2, huge 20 · 2.4. At most 4 / 5 / 6 / 7 alive by the ring
  the PLAYER is in. Crabs farther than 260 m from the player are removed. Crabs are not saved (a load starts with none).
- *Walking:* straight along the sphere toward the nearest player-made land cell (`hf.isPlayerSand`) within 120 m, searched in rings outward; sliding round `OBSTACLES` / `moveBlocked`
  and never through a placed wall's band; no path-finding (a crab stuck for 8 s gives up and leaves). With no player land it heads for the home island's shore (44 m from the pole)
  and roams along it; it never washes natural land.
- *Washing (monsters only ever destroy a SMALL patch):* within 1.4 m of the target the crab stops for 4 s (claws up, splash), then `washPatch` turns the **player sand** inside a 2 m
  circle back to its seabed height (one `heightfield.emit`, so the terrain and the planet meter follow; open rings never close) and the crab leaves, despawning once it is under water
  and 20 m from land. **Each crab washes once.** Never washed: cells inside a placed wall's enclosure and cells within 3.6 m of a built water station (its sand disc is 2.6 m).
- *Bubbles (designer change 2026-12-16):* within 8 m of the player (not in the machine's cab / crane seat, not inside the hut / hangar) a crab stops everything and shoots a bubble at
  the player every 2 s: a slow projectile (6 m/s, straight, lives 2.5 s, pops on hitting a palm / hut wall, the player or at the end of its life). A hit takes 12 `surv.health`,
  pauses health regen on land for 3 s (`surv.regenPause`, counted down in `tickHealth`) and shows a red edge flash; at 0 you pass out (`faintCause 'crab'`, "The crabs got you", same penalty
  as drowning). At most 12 bubbles fly at once (a fixed pool).
- *Dawn:* every crab walks back to the sea and despawns (a leaving crab that is stuck is removed after 70 s).
- *Sand gun API:* `hitCrab(crabs, crab, dmg, push, from)` takes hp off, flashes the crab white (`crab.flash`), pushes it `push` m away from `from`, and at hp 0 the crab tips over and is
  removed after 0.6 s (returns true when it died); `nearestCrab(crabs, dir, range)` finds a target.
**The sand gun (built; designer choices 2026-12-16).** Pure logic `game/gun.js` (numbers in `GUN`, `config.js`), balls drawn by `render/gunBalls.js`, the model in `render/hands.js`.
- *Buy:* the shop counter's **Sand gun** row: the gun (200 coins, designer change 2026-12-17: was 400; needs nothing), then five mods, each a ladder bought in order with coins and each needing the gun:
  Magazine 6 → 10 → 16 → 24 balls (250 / 700 / 1800) · Scope none → 1.5x → 2.5x (300 / 900) · Accuracy spread 4° → 2° → 0.8° → 0.3° (250 / 800 / 2000; the 0.3° step is designer 2026-12-17) · Fire rate 0.6 s → 0.4 s → 0.3 s → 0.25 s
  between shots (300 / 900 / 2000; the brief listed three prices but only three values, so 0.3 s is the step added in between). **Burst was removed** (designer 2026-12-17: a shot is always one ball, no splash; an old save's `burst` is dropped on load and its price, 800 for step 1 or 3300 for both, is added to the coins once). Saved as `up.shop.gun = { owned, mag, scope, acc, rate, power }` (older saves: nothing owned; mods only count with the gun) and the
  Designer change 2026-12-17: a sixth ladder **Power** (400 / 1200 / 3000): damage per ball 1/2/3/4 and speed 50/65/85/110 m/s (designer 2026-12-17: speeds raised and gravity on the balls halved to 4.9 m/s², so they fly much straighter); saved as `power` (old saves 0). The **scope view**: at full zoom with right mouse held a full-screen rifle-scope overlay (black outside a circle of 78 % of the screen height, knurled adjustment ring, duplex reticle with a small centre circle, vignette; faded in 0.12 s) replaces the first-person gun and hands, and the shot leaves from the eye so it goes exactly through the reticle centre.
  magazine's ammo as the top-level save key `gun: { ammo }` (capped to the magazine you own; the balls in flight are not saved).
- *Slot 7* (key **7** and the wheel) unlocks with the gun; `held` reads `'gun'`; the badge on its hotbar cell shows `ammo/magazine` (red at 0).
- *Ammo:* a ball is one sand. **R** reloads: the magazine fills from the sand you carry (the sack, then the tool / hands pool, whole sand only), then from the hourglass pile when you stand within
  the scoop range of it (7.5 m). A click on an empty magazine shakes the hotbar and the hint reads `R — reload`.
- *Shooting:* a click fires (holding the button auto-fires at the fire rate; `fireBlock` says `rate` while waiting). The ball leaves the muzzle (about 0.7 m ahead, a little right and below the eye)
  along the view turned by a random spot inside the spread cone, at 50 m/s (the start step), falling with gravity 4.9 m/s² toward the planet's centre and living 3 s. It hits a crab when its path comes within
  `0.55 x crab scale + 0.08` m of the crab's centre (tested in 0.4 m pieces, so a fast frame never skips a crab; a crab wading deep is still hit as if its centre were 0.25 x scale above the sea):
  `hitCrab` 1 damage and a 1.5 m push away from you. It stops in the ground or sea with a small puff (sand grains falling on land, a splash on water; `throwFx`) and never changes the terrain.
  Only on foot, never in the cab or crane seat and not while swimming (a click then just shakes the hotbar); fine by day too. At most 48 balls fly at once (a fixed pool, one InstancedMesh).
- *Scope:* holding the **right mouse button** with the scope bought lerps the camera's field of view to the zoom (1.5x / 2.5x), slows the look speed by the zoom, lowers the gun and hides the crosshair circle.
- *Looks:* (designer 2026-12-17) a sand / khaki modern rifle (AR style) in both hands: pistol grip in the right fist, the left palm under a ribbed octagonal handguard, a flat top rail, an ejection
  port on the right, a long thin barrel with an A-frame front sight and a flash hider, a collapsible stock on a buffer tube, a few brass accents; a curved box magazine of clear plastic under the
  receiver whose sand level is ammo / magazine; once bought, a tube scope with bell ends on two rings on the rail (the iron sights go). Every shot kicks it back and up; a reload tips it so the
  underside faces you while the magazine drops out of its well and the sand level rises. A small crosshair circle shows the spread
  (its radius is the spread cone seen at the field of view).
- *Looks:* a wide shell, two claws (the right one bigger), six stepping legs, eye stalks; colours by tier (orange-red, deep red, dark purple with bone spikes, near-black with glowing
  orange eyes); one shared InstancedMesh per part kind (~8 draw calls for all crabs); bubbles are translucent pale-blue spheres with a highlight that pop into droplets.

- Day: build, dig, treasure-hunt.
- Night: monsters climb out of the water and try to wash away land. Each
  monster can only turn a **small patch** back into water.
- Monsters get more dangerous the further out the ring.
- Weapon: **sand gun**, reloaded with sand. Upgrade mods:
  bigger magazine, scope, accuracy, faster fire, burst (hit several monsters).
  More mods may be added.

**Designer addition (playtest 2):** the player can fall into the water, but has only a short time
to get out before a monster grabs them and pulls them under. Build this with this stage.

**Built (designer change 2026-12-24).** Numbers in `SEAGRAB` (`config.js`), rules `game/seagrab.js`, pictures `render/seagrab.js`.
After 3 s of unbroken swimming (deep water) a soft dark shadow circles under you and `Something is circling below…` shows. Land,
the jetty or water you can stand in resets the timer at once and the shadow sinks away. 3 s after the warning (designer 2026-12-24: 6 s in all, well before drowning at 10 s) a tentacle rises beside
you, curls over and pulls you under (1.2 s, input off, the camera dips and the screen darkens), then you pass out
(`faintCause 'seagrab'`, "Something pulled you under", same penalty and waking place as drowning). Never in the truck, on the ferry or
during the ending. Day and night. Whatever makes you pass out first wins; note that deep water's health drain (a full bar lasts 10 s)
currently comes before the 15 s warning.

### 7.10 Ending
- The giant sea monster lives in the Abyss.
- Defeat it, then drain its walled lair; your spaceship is at the bottom → fly home (designer change 2026-12-26).

**Designer change 2026-12-18 (step 7):** the monster lives in a big **vortex (whirlpool) on the far side of the planet**, in the middle of a
natural **atoll** (`LAIR` in `config.js`: centred 2.95 rad from the pole toward compass 3.5 (not the exact antipode); the pit is 14 m in radius
and ~40 m deep, a sand beach ring 18–45 m from the centre at 0.3–0.44 m, gentle slopes into the pit and down to the sea). The planet keeps
R = 1000 (shrinking it was ruled out). You get there by a **ferry**: a jetty on the home island's beach (about 38 m from the pole, compass 5.2)
with a moored boat and a 6 m truck pad, and the same jetty on the atoll's outer edge facing out. E within 3 m of the boarding spot: before
The Abyss is open (`planet.open < 4`) `Opens with The Abyss`; then an 8 s ride (fade, the boat on the open sea, fade) puts you at the other
dock facing the land (`E — take the ferry` / `E — ferry home`); the truck parked on the pad (within 6 m, nobody in it) goes along to the other
pad with its load. No input, thirst or damage during the ride; the game saves on arrival. The deck is walkable but you can't step off its sides;
the truck can't drive onto it. Later tasks: pour 3000 sand into the vortex → the boss crawls out; build walls round the vortex (and upgrade
them) to trap it and shoot it; then drain its lair and fly home (see the designer change 2026-12-26 below).

**Designer change 2026-12-20 (the hidden dock):** the ferry's home-side dock is not on the home island any more. It stands on a small **rock islet**
out at sea (`FERRY.islet`: 450 m from the pole toward compass 3.0, 9 m radius of flat land at 0.4 m, a beach sloping into the shallow ring-0 sea,
a few scenery boulders) with the same jetty (pointing away from home), moored boat, FERRY sign and truck pad. **Nothing marks it**: no pillar, HUD
marker or radar dot, and its dock, boat, sign and boulders are only drawn within `FERRY.hideDist` (150 m) of the camera; you find it by looking,
and reach it by building land or walls out from home (the truck may drive there over player land and use the pad). Rules are unchanged: opens with
The Abyss, 8 s ride, the truck on the pad goes along, the lair side as before; `E — ferry home` at the lair lands you at the islet dock. Passing
out still wakes you at home (or at the lair dock on the atoll). F3 key 6 cycles islet dock → lair dock → home. No save migration.

**Designer change 2026-12-18 (step 7, task 2: the vortex):** the pit holds a whirlpool (spinning water, a funnel into the middle, foam spirals and a
foam ring, faint glow at night). Sand that lands within `LAIR.vortexR` (14 m) of its centre — thrown from hands or a tool, poured by the truck's pour
pipe or dropped by the grab — goes into `lair.fill` instead of the ground (the pit is too deep to fill cell by cell); what it can't take stays with
the thrower. It spins faster and its funnel sinks deeper as it fills. Within 120 m a `Vortex n / 3000` bar replaces the planet meter. At
`LAIR.wakeFill` (3000) the stage becomes `boss`: a rumble (camera shake), `Something is waking up…`, the whirlpool goes still and the game saves
(saved as `lair: { fill, stage }`; older saves start with an empty vortex). Passing out within `LAIR.rimOut + 30` m of the atoll's centre wakes you
at the lair dock instead of at home. An always-full water barrel stands beside the lair jetty's land end (E fills the mug). Admin key 7 adds 500.

**Designer change 2026-12-18 (step 7, task 3: the sea monster and the barricade):** 8 barricade slots form an octagon on the beach round the pit
(corners 19.7 m from the centre, middles ~18.2 m; nearer is still sea). E within 3 m builds a sandbag barricade (40 sand: carried first, then the
truck's bed if it is parked within 8 m; HP 60), upgrades it to stone (150 coins, HP 150) and metal (500 coins, HP 400), or repairs a damaged one for
half its tier's price. Standing segments are solid; a missing or broken (0 HP) one is a gap. At stage `boss` the monster waits under the water
until all 8 stand or 60 s pass (hint `Build the barricade around the vortex`), rises, and fights from the pit day and night: HP 900, 3 phases of 300
(`Sea monster — phase n` bar in the vortex bar's place), eyes ×3, a punch 1; between phases it dives for 3 s (untouchable, the barricade shakes).
Phase 1: a ring of 12 slow big bubbles every 6 s (15 health; a standing barricade segment stops them, designer change 2026-12-26), 2 big hunting crabs every 20 s (they appear just outside the
ring and go for you day or night), a claw slam on the segment it faces every 8 s (15 HP). Phase 2: two rings every 4.5 s, shifting eyes, 3 crabs every
15 s, slams every 4 s. Phase 3: a spiral stream of 14 every 3 s, a ground slam every 9 s (1 s glow, then 25 health within 6 m outside the pit
edge), 4 crabs every 12 s. While any gap is open it heals 2 HP/s (capped at its phase's start) and swipes a claw out through a gap every 3.5 s (20
health within 8 m of the gap's outside). Passing out mid-fight: you wake at the lair dock; it keeps its phase and heals to that phase's start. At 0
it sinks over 4.5 s, the pit drains to a dry sand bowl (task 4's hole), `The sea monster is beaten!`, its crabs stop hunting, stage →
`hole` (fill 0), save. Saved as `lair.boss: { hp, phase }` and `lair.barricade: { tier, hp }` (old saves: full HP, no barricade); a loaded monster
waits under the water again. Admin keys 8 (-100 HP) and 9 (build the barricade).

**Designer change 2026-12-26 (the lair's look, the barge, the cab).** The sea monster looks ancient and overgrown (`render/bossDeco.js`): chamfered shell plates in mossy tones, barnacle clusters, pink and orange coral, anemones, moss, and seaweed swaying from its shell and claws (same size, hit spheres and eyes). Its bubbles can **not pass a standing barricade segment**: they burst on the wall and take `BOSS.bubbleWallDmg` (2) HP off it; through a missing or broken segment they reach you (`wallHit`, `game/barricade.js`). The ferry **tows a barge** on two ropes; a truck that stood on the pad rides on its deck and at the other dock rolls off onto the beach beside the jetty (`FERRY.roll` 3.4 s more). The night light round the evaporator's fire is a soft round pool on the ground plus a small glow round the flames (it was one big billboard that showed as a pale slab). In the truck everything stays current: the fuel pot's picture empties while you suck it dry, and the aiming ring shows only in crane mode (never while driving).

**Designer change 2026-12-26 (story, draining the lair, the way home; replaces the monster's hole and the fly-around):**
- **Story:** a new game (never a loaded save) opens a storybook of 5 pages (`ui/storybook.js`: CSS 3D page turns, inline SVG pictures); click / Space / → next, ← back, Esc / Skip leaves, the last page's Begin starts. The pause menu's **Story** button reopens it.
- **Drain:** after the win (stage `drain`; an old `hole` save becomes this at 0 %) the barricade ring is made complete, keeps the sea out, settles to half height, and the water inside it is pumped out: the truck's water hose aimed at it (over the ring, up to `LAIR_DRAIN.reach` 24 m; burns fuel, does not fill the tank) or a pump held in your hand (its own rate). `LAIR_DRAIN.total` = 3600 sips. HUD `Drain the lair · N %`; the inner water sits 0.1 m above the sea at 0 % and falls to -6.1 m just before the end, then runs out. The pit's floor is a ~12 m deep bowl (`game/drain.js pitFloor`, drawn by `render/lairDrain.js`). No sand can be put inside the ring.
- **The ship:** at 100 % the spaceship (`render/spaceship.js`) is there, the bowl and lip become walkable ground (`heightfield.pit`), the ring's segment facing the ferry dock opens as a gate, and **E — board your ship** within 4.5 m of the centre. Stage → `done` (the ship is gone, the pit stays dry).
- **Lift-off:** ~7.5 s (`ENDING` in `config.js`, path `render/liftoff.js`): the hatch shuts, the engines glow, the ship climbs out of the planet, the camera follows, the sky darkens to stars; Space / Esc skip it.
- **End screen:** "You made it home": crabs defeated (normal and the giant one), times fainted, sand placed (all sand put into the world: thrown, poured, dropped, gun balls, auto-fill, the vortex), land built, play time, coins earned; **Keep playing** / **New game** (confirm, wipe, storybook). Saved as `stats` (new fields `faints`, `sand`, 0 in old saves).
- Saves where the old ending had already filled the pit keep it as land (no ring, no pit).
- Admin key 7 pumps 25 % once the monster is beaten; admin key 0 replays the lift-off and the end screen.

### 7.11 Shop
On the home island. Sells all upgrades for money. (Some things — stations —
cost sand instead.) The first slice (sand tools after the toy shovel, and the hand pump) is built: see §7.18.

### 7.12 Hands and hotbar (part 2)
- First-person gloved right hand. One thing in hand at a time; hotbar slots: 1 hands (sand), 2 mug,
  3 sand tool (locked until you make one), 4 wall (locked until you buy the sandbag wall; a padlock until then, then a
  sandbag-wall icon; dimmed while the wall stands in the water), 5 the bailing scoop (§7.12; unlocked together with the wall, a big grey tin jug) until you own the hand pump (§7.18), then the hand pump while you carry it and your free hand once it stands on the wall (the sack-fill bar sits on this slot). Switch with 1/2/3/4/5 or the mouse wheel. Can't take the mug out with sand in hand; the sand tool is refused while you hold more sand than it can carry.
- Hands: E scoops at the hourglass, click throws. Mug: E fills at the pond, click drinks (F removed).
- Hand poses: relaxed, pinching a heap of grains (size grows with carried sand, grains trickle), mug grip.
  Animations: walk bob, switch (drop and raise), throw flick with a spray of grains, drink (lift and tilt).

### 7.15 Falling in and swimming (part 4)
- **Walking is unchanged:** you slide along the edge of deep water and never fall in by walking. Only a jump that
  comes down over deep water (not walkable) drops you in: `swimming = true`, body at sea level, a small splash of
  white/blue droplets just ahead of you.
- **Swimming:** free movement over water (solid things still block), `SWIM_SPEED` 2.0 m/s, Shift `SWIM_SPRINT` 2.8 m/s.
  No jumping. The camera eye drops to `SWIM_EYE_HEIGHT` 0.25 m and bobs 0.05 m at 0.5 Hz. A light blue-green tint
  covers the screen edges. Thirst drains at the normal rate.
- **Shallow water (round 2):** a jump that comes down over water that is not walkable but SHALLOW (the sea floor is deeper
  than `WADE_DEPTH` and shallower than `SHALLOW_DEPTH` 1.2 m) does not make you swim. `player.inWater = 'shallow'`: you stand on
  the sea floor (you sink to it from the surface at 4 m/s), the camera stays at normal `EYE_HEIGHT` above the floor (waist/chest
  deep), and you walk at `SHALLOW_SPEED` 2.2 m/s (no sprint, no jumping). Your hands stay usable (you can throw sand), and the
  health bar drains at `SHALLOW_DAMAGE` (a third of `SWIM_DAMAGE`, a full bar lasts 30 s). Walking from land into the shallows
  stays blocked (the edge slide): you only get in by jumping. From the shallows a step onto walkable ground walks you out; a step
  into water deeper than 1.2 m starts a swim; swimming into water shallower than 1.05 m (a little hysteresis) stands you up.
  The splash plays when you land in either. `player.inWater` is `'shallow' | 'swim' | null`; `swimming` stays the deep case.
- **Climbing out:** a swim step onto a walkable cell (including wading cells) puts you on the ground there
  (`swimming = false`, `lastSafe` updated).
- **Hands:** lowered out of view while swimming; scooping, throwing (the hotbar shakes), drinking, filling the mug
  and depositing do nothing. The throw ring is hidden.
- **Health:** `health` 0..`HEALTH_MAX` (100) in the survival state, saved with the game (old saves load at full).
  Swimming drains `SWIM_DAMAGE` 10/s (a full bar lasts 10 s), shallow water `SHALLOW_DAMAGE` (10/3 per s); on land it refills at `HEALTH_REGEN` 15/s. The red bar
  (heart icon) shows above the water bar only when health is below max; a red vignette grows as it drops. Thirst: below 25% water a thin soft red rim appears around the screen edges (stronger toward 0, gently pulsing under 10%, and the water bar turns red); it is its own layer, so it combines with the hurt vignette. The carry counter left of the hotbar shows only the sand sack (sack sand / sack max) once you own it, whatever is in your hand; the tool's load is the badge on slot 3.
  At 0 you pass out ("You were dragged under…", blue overlay), wake at home losing carried sand and 25 % of your coins, with full health.
  The rules are pure functions in `game/survival.js` (`tickHealth`).
- **Saving:** the save keeps `lastSafe`. If the saved position isn't walkable (saved mid-swim) the game loads at
  `lastSafe`, or at home if that is gone too: it never loads into the water.
- Still to come with the monsters: a monster grabs and pulls you under if you stay in too long.

### 7.13 Saving
Auto-save to the browser regularly; continue from the main menu. Upgrades and banked sand are saved too. Passing out (the
coin loss, §7.1) is saved when you wake up.

### 7.14 Workbench and skill tree (part 5, designer request)
A workbench stands in the work yard on the home island (see Station layout below), a short walk ahead and to the left of where you wake up. Walk up:
F puts the sand in your hand into the bench (the "bank"), E opens the skill tree.
While you're close enough to use it, a small counter floats above the table showing how much sand is in it.
The only on-screen text prompts in the game are these key prompts (E / F at the workbench, E at the hourglass
and at the pond with the mug out); there are no tutorial hints (designer request). You pay for
upgrades with banked sand for now; money from the steam loop (7.5) replaces this later.
While the screen is open you don't move or get thirsty, but the hourglass keeps dripping.
Five branches, each a ladder (first step cheap, then steadily more expensive):
- **Hourglass crack:** sand per minute 8 → 24 → 48 → 90 → 150 → 240 → 360 → 600 (costs 4, 12, 30, 70, 150, 300, 600; designer change 2026-12-18: was 8 → 15 → 27 → 45 → 72 → 120 with five steps — the boss vortex needs a lot of sand)
- **Sand tools** (the §7.3 ladder with carrying merged in, designer request): each step carries more and throws more.
  On the workbench (paid with sand): One hand (carry 2, throw 1) → Both hands (4, 2) → Work gloves (5, 3) →
  Spoon (6, 4) → Toy shovel (8, 5); costs 3, 6, 12, 25. Then in the shop, paid with money (designer request):
  Shovel (10, 8) → Sand sack (20, shovel 8) → Bucket (24, 12) → Big sack (30 in the sack, the bucket stays the tool), then the wheelbarrow (sold at the hangar, see §7.22), cannon, truck, big machine. From the spoon on,
  the tool sits in hotbar slot 3 and is drawn in your hand with its own scoop and throw swing. **The carry limit follows what you hold** (`carryLimit(stats, held)`): with the sand tool out you carry only the tool's own
  capacity (`toolCarry`: spoon 6, toy shovel 8, shovel 10, sand sack's shovel 10, bucket 24, since the bucket is a container); with your hands
  out it is `carryMax`: bare hands top out at 5 (work gloves; the spoon, toy shovel and shovel steps keep it at 5), the sack's 20 once you own it. So a sack doesn't make the shovel carry more. **Without the sand sack sand is one pool** (`sand.carried`): if you hold more than the
  tool's `toolCarry`, slot 3 is refused (hotbar shake); scooping fills only up to the held item's limit; the carry counter "x / max" shows
  that limit. **With the sand sack (shop tool step 2+, `carryLook` 'sack') it is its own store:** two pools, the sack (`sand.sack`, up to `carryMax` 20; slot 1 scoops into it and throws from it) and the right-hand tool's load (`sand.carried`, up to `toolCarry`; slot 3). With sand in the sack you may switch to any other slot (mug, tool, wall, pump): the sack keeps its sand and keeps hanging in the left fist (hidden only while the two-handed shovel is out, since that uses the left hand; the sand stays in it). Sand on the tool still blocks switching away ('handFull'). Scoop at the hourglass with slot 1 fills the sack, with slot 3 the tool; a throw uses the held pool; F at the workbench banks the held pool (the sack when something else is out); passing out empties both; saves store both (`sand.sack`, old saves load it as 0; buying the sack mid-carry moves loose sand into it). The HUD counter shows the held pool ('x / max'; for slots other than 1 and 3 the sack's), slot 1's number badge the sack's sand, slot 3's the tool's load. Old saves: the tool moves to its new step and Carry upgrades are refunded as banked sand.
- **Boots** (sold at the closet in the shop hut, §7.22): wade 0.6 → 1.2 → 2 → 3 m out from land (5, 18, 45); each level also adds walking/sprint speed (`speedMult` 1 → 1.08 → 1.16 → 1.24; wading gets half the bonus; swimming has its own smaller `swimMult` 1 → 1.06 → 1.12 → 1.18 that scales both the swim and the swim-sprint speed; the card reads `· +N% speed · +N% swim`). Each level has a `bootsLook` ('bare' | 'sandals' | 'rubber' | 'waders'), drawn on your legs (`render/legs.js`):
  bare feet (smooth rounded shoes-shaped feet, no separate toe bumps), sandals (brown straps and sole), yellow rubber boots to mid-shin, tall dark-green waders up to the hip. When you look down
  past about 35-40 degrees you see your body: a broad blue shirt whose hem runs across the view when you look steeply down (the shirt fills the
  bottom of the screen, never showing its top), long charcoal pants (tucked into the rubber boots; green wader bib with the waders), almost upright legs and
  the feet just ahead. The legs swing a little as you walk (more when you run), the torso only bobs a hair, and the whole body is hidden while swimming or passed out.
- **Station layout (work yard):** the shop hut, the evaporator and the workbench stand together left of the straight way out from the spawn spot:
  hut centre [21.15 m, 0.5547 rad], evaporator [24.95, 0.3181] (metres from the pole, compass angle); the workbench stands against the hut's front wall
  beside its door (§7.22), so it is about 8 m from the spawn spot, and the cauldron keeps its place (the trophy shelf now stands inside the hut). Everything is 7 to 15 m from where you wake up.
  Use circles never overlap (the shop counter, wall bench, closet and trophy shelf are inside the hut and only work from inside it), and each is 4 m or more from palms, pond and pillars.
  The workbench skill tree shows only what the bench sells (columns: Hourglass crack, Sand tools, Mug, Wall (only the Sandbag wall step); the Hut key is a small buy row under the columns, see §7.22; a finished branch shows a tick and "Fully upgraded"); shop steps are not mentioned there.
  **Boots now live in the closet** and the later walls in the wall bench, both inside the shop hut (§7.22); the closet pays from the one sand bank, the wall bench takes coins.
- **Mug:** 3 → 4 → 6 → 8 sips (5, 16, 40); each sip gives 15.9 of the 100 water points (`SIP_RESTORE`), so the 8-sip canteen fills the bar
What you buy shows on you (designer request): bare skin and a shirt sleeve until the work gloves; Both hands adds a
mirrored left hand that carries, scoops and throws with the right; the big sack is a tall olive canvas duffel (leather handle in the fist, strap with a brass buckle) hanging the same way; the sand sack is a burlap money-bag hanging from the left fist (gathered ruffled neck above the fist, rope tie under it, body widest at
the bottom) that swings with your walk and swells as it fills; a carry counter next to the hotbar shows what you carry in and how full it is (e.g. "5 / 8"); the big mug is bigger blue enamel, the bottle is see-through (water level visible), the canteen a round
cloth-covered flask. Hotbar icons change to match.
All numbers live in `src/game/upgrades.js`.

### 7.16 Wall and draining (money loop, slice A)
(The better walls, the depth rule and the seabed colour are designed in `2026-12-10-better-walls-design.md`; summarised below.)
First half of the §7.5 loop: place the wall, pump (scoop) the water out with the mug, walk on the drained seabed. The
evaporator that turns the seawater into money comes next (slice B). No tutorial text: only short key prompts.
- **Buying:** the branch `wall`: level 0 "No wall", level 1 **Sandbag wall**, 20 sand (`upgrades.js`), sold at the outside workbench so you can have a wall before the hut key. Gives
  `wall: 'sandbag'`, `wallRadius` 3.2 m (octagon circumradius), `wallWater` 40. The better walls are sold for **coins** at the **wall bench inside the hut** (§7.22; `levelCurrency`, `buy(up, id, station, wallet)`).
  Old saves have no wall level (load as 0). The whole ladder (radius = octagon circumradius; sips = base water at 0.5 m or less; depth = the deepest point inside it may have):

  | wall | price | radius | sips | max depth | look |
  |---|---|---|---|---|---|
  | Sandbag | 20 sand (workbench) | 3.2 m | 40 | 1.5 m | burlap bags |
  | Stone | 150 coins | 4 m | 62 | 3 m | rough grey stone blocks |
  | Metal | 500 coins | 5 m | 98 | 5 m | dark corrugated sheets with rust |
  | Giant octagon | 1500 coins | 7 m | 191 | 8 m | tall concrete blocks with a steel band |

  A placed wall keeps its own kind, radius and water; buying a better one only affects the next placement. The kind is saved (`wall.kind`); old saves load as sandbag. Each kind has its own slot 4 icon and held piece. The design is in `docs/superpowers/specs/2026-12-10-better-walls-design.md`.
- **Ladder (the way out of the pit):** every placed wall has one wooden (sandbag, stone) or steel (metal, giant) ladder on the **inner face** of the
  side whose outward direction points most toward the island (+Y); a side that is island over the ladder's width (no bags there, from the frozen
  `cols`) is skipped for the next best, so it always stands on a real wall. Nothing is stored: `ladderEdge(w)` works it out from the wall data (so
  it is the same after a save and load); `ladderSpot(w, hf)` gives its base (the lowest `baseGroundHeight` across its width), top (`WALL_TOP`) and
  the inward normal. Two rails (0.5 m apart, standing `LADDER_RAIL_TOP` 0.3 m above the wall top as handrails, 0.1 m off the face so it never z-fights
  with the bags) and a rung every 0.3 m, one instanced mesh per wall rebuilt in `wallView.sync` (so it is there only while the wall stands). Tuning is in
  `config.js` (`LADDER_*`). **Climbing** (`climbStep` in `player/controller.js`, a few dot products per frame while a wall exists): in the pit within
  0.6 m of the ladder and facing the wall within 60 degrees, **W** grabs it and climbs straight up at 2 m/s with gravity off (you hang 0.3 m
  from the face); letting go of W holds you; at the top you step onto the wall top (grounded). **S** on the ladder climbs down and steps off at the
  bottom; Space, or looking away and moving, lets go. From the wall top at the ladder, facing outward, **S** climbs down it instead of falling.
  Water inside does not matter: you climb out of it (and the bottom stops at the water). No tutorial text.
- **Slot 4:** locked until bought. Held, it is your best wall's piece (a burlap sandbag, a stone, a metal plate or a concrete block, per kind; see above) hanging from your fist. While the wall stands in
  the water the slot is dimmed and holding it shows the empty hand.
- **Placing:** with slot 4 out and no wall placed, a see-through octagon ghost shows on the water, a corner 0.6 m in front
  of you (centre `radius + 0.6` m ahead). It is green when **valid**: the centre is wet (its ground is below sea level; wadeable shallows count); part of the
  outline touches your land (a sample is walkable, or dry land is within 1.5 m); and at least 30 % (`WET_MIN`) of the inside is sea (a small bay with land around it is allowed; the wall view hides the sections over land, and with no bag column over water at all it just draws no bags)
  (checked every 0.1 s); and **the deepest point inside is no deeper than the kind's max depth** (`checkPlacement(..., maxDepth, kind)` gives reason `'deep'` and `deepest`; the ghost shows a small label above it, `1.2 m`, or `2.4 m — too deep` in red). Otherwise red, with a short red label saying why: `on land`, `too far from shore`, `not enough water`. Click places it (invalid: the hotbar shakes). One wall exists for now. An old wall deeper than the new limit stays.
- **The wall:** eight straight sides of stacked low-poly sandbags (0.55 × 0.2 × 0.7 m burlap pillows, one InstancedMesh),
  from the sea floor up to **+0.6 m**. Its **top is ground** you can walk on (a 0.7 m wide band on the outline, ground
  height 0.6 m), reached from the beach, and solid to swimming. A drop bigger than 0.8 m off a bag edge is a fall, a
  smaller one just follows the ground.
- **Seabed colour:** `render/seabedColor.js` `seabedColor(depth, out)` colours the sea floor by depth with a ramp: 0 m `#d9c48d`, 1 m `#9cc7b0`, 2.5 m `#3f9a9a`, 5 m `#1e6178`, 8 m and deeper `#0b3c66` (it replaced the old 12 m lerp in `terrainChunks.js`); the drained pit shows the same colours.
- **Water inside:** the enclosure holds `water` units ("sips"): **40** for the sandbag wall (`WALL_WATER`) where the inside averages 0.5 m deep or less; **deeper water holds more, in proportion to the mean depth inside** (`waterFor(base, depth)`, `WALL_DEPTH_REF` 0.5 m: 1 m → 80, 3 m → 240, 10 m → 800), so walls further out need bigger pumps. `checkPlacement` records the mean depth (`w.depth`, dry spots count as 0); the amount is fixed when the wall goes down. The water
  **Designer change 2026-12-17:** the water is in proportion to the mean depth all the way down (`waterFor`: base × depth / `WALL_DEPTH_REF`, at least `WALL_MIN_WATER` 3 sips), so a shallow or half-dry wall holds less and takes fewer pumps; the floating tank label over the evaporator is gone; with sand in your hands (slot 1) a click with a crab in punch reach punches it and keeps the sand.
  surface inside sits between sea level (full) and the lowest sea floor inside (`floor`, empty): level = floor × (1 − water/40).
  **Water you cannot see counts as gone:** `settleDry(hf, w)` (`game/wall.js`) sets `water = 0` as soon as the drawn surface (`visualLevel`) is at or below the lowest ground inside (`lowestGround`: the heightfield's ground height over the interior samples, not the band under the bags) plus `WALL_DRY_MARGIN` = 0.02 m. `floor` is only the lowest floor at placement (and at least 0.05 m deep), so otherwise the last pumps would lower a surface already below all the ground. `main.js` checks it every `WALL_DRY_CHECK` = 0.2 s while the wall holds water (pump, motor pump and scoops all feed it); it then behaves like a normal full drain (gauge hidden, pickup allowed, pump stops, saved). Sand can only go in once the wall is empty, so that is the only time the ground changes.
  A full enclosure is sea you cannot enter. Drained, every cell whose ground is above the level is dry and walkable
  (the seabed itself, below sea level). Sand thrown in works as normal. Picking the wall up puts the sea back (you
  end up swimming, or standing in the shallows, if you stood on it or inside).
  **Deep water needs the wall (§5.3):** inside a drained wall you can throw sand anywhere (the ring stays normal); outside, and
  on the wall top, only where the water is shallower than 1.5 m. **While any seawater is still inside, no sand goes in or on the
  wall at all** (ring red): not inside, not on the wall top, and not just outside where the throw's spread would reach over it —
  pump it dry first (`canBuildAt(hf, dir, wall, radius)`).
- **Scooping (the bailing scoop):** the wall comes with a **bailing scoop** (free, no purchase). It lives in slot 5 from the moment you own the wall
  (until you own the hand pump, §7.18: then the scoop is gone for good and slot 5 is the pump). Looking at the water inside (a ray of up to 4.5 m meets the surface inside the octagon),
  E scoops `SCOOP_SIPS` = 4 sips of **seawater** (as much as the wall has left) into the pail (capacity 4; `game/pail.js`). F at the
  evaporator (or its hopper) pours the pail in (§7.17). Hints `E — scoop seawater`, `F — pour seawater in`. The drinking **mug is fresh
  water only**: the pond fills it, hold-click drinks it; it never takes seawater (`surv.mugSalt` is gone; an old save with a salty
  mug loads with an empty mug). The scoop is a hotbar icon with four dots (grey-green when full); in the hand it is a big grey tin jug (taller and wider than the clay mug, which is brown)
  with a pouring lip and a loop handle on the side, grey-green water inside, with dip and pour animations. (The sand-tool Bucket in slot 3 stays a bucket.)
- **Slots 4 and 5** (`game/inventory.js`, `held(inv)`): slot 4 is always `wall` (dimmed icon once placed; E near the wall picks it up). **Slot 5**
  (locked until you own the wall): `pail` (the bailing scoop) until you own the pump, then `pump` while you carry it, `hand`
  (your empty hand) once it stands on the wall. Nothing about slots is saved (it derives from what you own), so old saves load fine; an old save's leftover pail water is dropped once you own the pump.
- **Drawing:** the ocean sphere's shader discards fragments inside the octagon while any water has been taken out, a small
  octagonal water disc is drawn at the current inner level (hidden when empty); the bags hide the seam. The ocean sphere is a
  faceted mesh (160 x 120 segments) whose triangles sag up to about 19 cm below sea level, so the disc's vertices are laid on the
  real mesh (`render/ocean.js`, `oceanPoint`, written the way three.js builds the sphere, checked against a brute-force ray test)
  and moved down along the wall's up axis by `visualLevel(w)` (0 while full, otherwise at least 1.5 cm down), so the very first scoop
  already shows the level drop (the first-scoop bug: the sheet used to sit flush with the sagging ocean).
- **Next to the island:** the island works as part of the wall. A bag column is not drawn when the terrain without the wall
  is at or above sea level (>= 0.05 m) at its centre and both ends (`columnOnLand`); shoreline columns stay so no gap shows
  where water meets land. Decided when the wall is placed or loaded. The walk band only raises ground that is below sea
  level, so on land the ground is unchanged and the wall top starts where the bags start.
- **Water gauge:** while the placed wall still holds water, a camera-facing pie-chart sprite floats 1.2 m above the wall top at its
  centre (`render/wallGauge.js`): a dark ring, a sea-blue wedge of `water / cap` from 12 o'clock clockwise and the rounded percent in the
  middle. About 0.7 m wide, growing with distance (up to 1.8 m) so it reads from 10-15 m. Redrawn only when the percent changes; depth-tested, so
  the hut hides it. When the last water goes it flips to a green check mark for 1.6 s, then hides; it is gone once the wall is picked up.
- **Picking up:** E within 3 m of the outline with **any slot out**; it ranks below every more specific E action (door, bench, shop, finds, shelf, scooping, the placed pump); hint `E — pick up the wall`. Only when **all the water is out
  AND the inside is filled up with sand** (every grid cell inside the octagon is >= 0, i.e. land; `insideCells(hf, w)`, cached on the
  wall) and no pump stands on it (`pickupBlock(w, pump, hf)` is null); otherwise the click is refused with the hotbar
  shake and no text (`'water'` / `'sand'` / `'pump'`, checked in that order). The hint only shows when pick-up is allowed.
  **Pause freezes the world:** while paused (or on the title menu) nothing advances (no boiling or money, no pile growth, no
  hourglass/stall/evaporator animation); the scene is drawn as a frozen picture. Main menu -> Continue in the same page does not
  count the menu time as boiling time (the offline catch-up only runs for a game loaded at page start).
- **The wall leaves its shape (round 2):** on pick-up, `fillBand(hf, w)` (`game/wall.js`) raises every grid cell under the wall's
  band that is still water and borders inside cells that are land (height >= 0) to the average height of those land cells (set
  through `Heightfield.setHeight`, so the terrain chunks update, the cells count as player sand and are saved like thrown sand).
  So a wall whose inside you filled with sand leaves a full octagon of land including the ring where the bags stood. Where the
  inside is still water the band stays as it was.
- **Saving:** the placed wall (centre direction, rotation, water left, floor) and the pail (`pail: {sips}`); old saves load with no wall
  and an empty pail.
- **Admin (F3):** shows the water left in the wall and its current level.

- **Filling a drained wall (octagon marker):** while the wall is drained (`water` 0) and your throw target lands inside it or on
  its top (`wallThrow(hf, dir, wall)` in `game/sand.js`) and you hold sand, the round ring is replaced by an octagon outline
  matching the inside of the wall (`render/wallMarker.js`, draped on the floor, drawn over the bags). The throw then puts ALL its
  sand into the inside cells only (`Heightfield.addSandCells(insideCells(hf, wall), amount)`): lowest cells first, like pouring
  water, so the sand rises evenly in the octagon; nothing outside or on the wall top is touched; same capacity rules as
  `addSand` (BEACH_HEIGHT cap, natural land refuses); leftovers stay in your hand once the inside is full. While water is left
  in the wall nothing changes (red ring, no sand in or on it); outside the wall the round ring and normal spreading stay.

### 7.17 Evaporator and money (money loop, slice B)
Second half of the loop for now: carry the seawater to the evaporator and turn it into coins. The shop that spends the
coins is the next slice; nothing spends them yet. No tutorial text: only a key prompt and small counters.
- **Where:** `EVAPORATOR_SPOT` = 24.95 m from the pole at compass 0.3181 rad (in the work yard, see §7.14; clear of the pond, palms,
  pillars, the workbench and the shop). Solid (circle obstacle, radius 0.95 m), like the workbench. Its front faces the hourglass.
- **Model** (`render/evaporator.js`): a brick furnace (1.3 × 0.8 × 1.0 m) with a stone top, a fire opening at the front,
  a grey metal boiling tank on top (with a lid and a side valve) and a chimney pipe rising behind it. While boiling the coals glow
  orange and a flame flickers; steam is a pool of 8 low-poly white puffs that rise from the chimney, grow and fade over 3.2 s.
  When the tank is empty the fire dies down and the steam stops (puffs finish their rise). Nothing is allocated per frame.
- **Pouring:** F within `EVAP_RANGE` = 2.8 m of the evaporator, or `HOPPER_RANGE` = 2.2 m of its hopper (a funnel on a post beside
  the pot; the splash shows there), with the pail (or the carried pump's sack) out pours **all** of it in, the hands play the throw
  flick. Only what fits goes in (tank size from the furnace ladder, base `EVAP_TANK` = 30 sips); the rest stays in the pail.
  An empty pail or a full tank: nothing, the hotbar shakes. **With a reserve water tank (below) the pot fills first and the overflow goes
  into the reserve tank**; F within `HOPPER_RANGE` of the reserve tank itself (and not of the funnel) pours straight into it (`pourAmount(evap, amount, reserveOnly)`,
  `pourFull`; the pail / pump `*PourBlock` checks say 'full' only when the pot and the reserve tank are both full, or the reserve tank is full when you stand at it).
  The same hint shows (`F — pour seawater in`, `F — empty the sack`), also when the pot is full and only the tank has room.
- **Boiling:** `EVAP_RATE` = 0.5 sips/s, `MONEY_PER_SIP` = 1 coin, so a full 30-sip tank takes 60 s and pays 30 coins. It boils
  while you are at the workbench, in the menus, and **while the game is closed** (on load, the time since the save, capped at
  `EVAP_OFFLINE_MAX` = 12 h, is boiled). Pure rules in `game/evaporator.js`: `newEvaporator()`, `pourAmount(evap, amount)`, `evapStats`, `lookStage`,
  `tickEvaporator(evap, dt)` (returns whole coins; first the reserve tank tops the pot up, see below), `catchUp` (counts the reserve tank too: a long stretch is boiled in pot-fulls, so a full tank keeps boiling while you are away, capped by `EVAP_OFFLINE_MAX` as before). **Coins are paid per whole boiled sip:** the part-sip boiling now is `evap.sipFrac`; each time a sip has boiled whole, its coins (`money` per sip) go into `coinFrac` and `floor(coinFrac)` is paid, so with 2 coins a sip the HUD shows "+2" per sip (1.5 alternates +1 / +2; the total is unchanged). When the tank empties the leftover part-sip is paid pro rata, so no coins are lost.
- **Money:** a top-level save value `money` (whole coins). The HUD shows a gold coin and the number at the top right once you
  have any money or have used the evaporator; a "+n" floats under it and the counter bounces when coins come in.
  The workbench still uses sand as its currency.
- **Floating label:** near the evaporator (within `EVAP_RANGE`, hidden in menus) a water-drop icon with "12 / 30" floats above
  it. It shares the generic `createFloatLabel` with the workbench's sand counter.
- **Menus update live (workbench, wall bench, closet, shop):** each screen's `sync()` runs every frame while it is open and only changes numbers and classes in place (header counters, a card's `poor` look, the `.missing` colour on the price parts / cost), never rebuilding the buttons under the cursor; only a change of owned levels (or the key row) redraws.
- **F at the hourglass:** within `SCOOP_RANGE` F puts all the sand in the pool you hold (`poolKey`) back onto the pile (`putBack` in `game/sand.js`), all of it, even past the pile's `PILE_MAX` cap (300): the cap only stops `tickPile` growing it, so sand put back is never lost or refused. The workbench, funnel, tank and cauldron keep F where their ranges overlap. Hint `F — put sand back` (with `E — scoop sand · ` in front when you can also scoop).
- **Key prompt:** `F — pour seawater in`, only with the mug out holding seawater, near the evaporator, with room in the tank.
- **Water gauge (`render/evaporator.js`):** every stage has a vertical glass sight tube on a pale board with brass fittings top and bottom, in front of the pot
  (on a small wooden foot for the cauldron stages, against the brick front from stage 2). Its blue water column is one mesh scaled to `evap.tank / capacity`
  (`setFill(pot, reserve)`, called each frame from `tickBoiling`); readable from several metres. The floating label stays as it is.
- **Reserve water tank (4th furnace ladder, `ladder: 'reserve'`, ids `tank1..tank4`):** you start with none (level 0). `FURNACE.reserve` = [0, 100, 200, 400, 800] sips,
  `FURNACE.reservePrices` = [100, 15], [250, 35], [600, 70], [1400, 120] (coins, sand), `FURNACE.feedRate` = 10 sips/s. `evap.reserve` = sips in it (saved, clamped to the size you
  own; old saves load with 0). Each tick the reserve feeds the pot by itself at `feedRate` while the pot has room, then the pot boils as before.
  **Model:** hidden until bought; a riveted metal cylinder on a wooden stand at `EVAP_TANK_LOCAL` = (2.5, -1.1) m in the furnace's frame (behind and beside the hopper, away from the hut),
  piped into the back of the pot, with its own sight gauge facing the front; a little bigger with each step. A solid circle (`EVAP_TANK_DIR`, radius 0.7 m) in `world/collision.js` is
  switched on with `setObstacleEnabled` only when owned. The admin panel's `evap` line shows the reserve too.
- **Furnace ladders (shop, §7.18):** three ladders of 5 steps, `FURNACE` in `config.js`: pot size (tank 30, 45, 60, 90, 120, 160 sips), fire
  speed (0.5, 0.8, 1.2, 1.8, 2.6, 3.5 sips/s) and coins per sip (1, 1.5, 2, 3, 4, 6; paid per whole sip, fractions kept in `coinFrac`). `evap.levels`
  mirrors `upgrades.shop.furnace`. The look follows `lookStage` = floor(average of the three levels), 0 (cauldron on a campfire)
  to 5 (a steam plant with a pressure gauge and a turbine wheel); flames scale with fire speed.
- **Saving:** `money`, and `evap` = `{tank, sipFrac, coinFrac, used, at}` (older saves without `sipFrac` load it as 0; the tank is capped by the owned pot size on load); old saves load with
  0 money and an empty tank.
- **Admin (F3):** shows the tank level and the money.

### 7.18 Shop and hand pump (money loop, slice C)
_Hangar key:_ a one-step card in the shop's Hangar row (`group: 'key'`, 2500 coins + 500 banked sand, `up.shop.hangarKey` = 1, shown Owned afterwards). Buying it puts the key in your pocket (`game/hangar.js`, same lock rules as the hut); you use it at the hangar's padlock. Old saves: no key, hangar locked.

_Hangar building:_ a large metal building (14 x 12 m, 7.8 m walls, barrel-vault roof) opposite the shop hut at 27 m from the pole, its wide roller door (`HANGAR.doorHalf * 2` = 8.4 m wide, `HANGAR.doorH` 6.8 m high: the giant machine's top is 6.3 m) facing the sea. It is solid like the hut (wall segments plus a door blocker `HANGAR_DOOR_ID`, off once unlocked and the door has rolled up). The door is chained and padlocked (`render/hangar.js`, same unlock animation as the hut, then the door rolls up); `E — unlock` within `HANGAR_DOOR_RANGE` (2.5 m) outside it. Inside, at the work counter on the back wall, `E — open the hangar` (`HANGAR_MENU_RANGE` 1.4 m) opens the `hangar` station menu (`STATIONS.hangar`, coins).

_Wheelbarrow:_ branch `barrow` of `game/upgrades.js`, station `hangar`, one coin level (1500) after `No wheelbarrow`. It is locked until the Big sack is owned (`barrowLocked(up)`: `up.shop.tool < SHOP_TOOLS.length`): the hangar menu shows the card as `Locked`, `buy` returns `reason: 'locked'`, and `sanitizeUpgrades` loads a `barrow` level without the Big sack as 0 (old saves have none). Owned, `statsFor` lets its fields override the shop tool's (`tool: 'barrow'`, `toolCarry` 60, `toolAmount` 60, `toolRadius` 4) and adds `carrySlow` 0.8; the sack (`carryMax` 30) is unchanged. It is hotbar slot 3's tool (cart icon, load badge). In first person you push a one-wheel barrow with both hands (`hands.js` `buildTool('barrow')`), its sand heap grows with the load and the barrow tips forward on a throw. `main.js` sets `player.speedMult = stats.speedMult * carrySlow` each frame only while the tool is held and the player is not in water (wading or swimming), so walking on land is 80% speed and swimming/wading is unchanged. Sea cells accept sand only up to the beach height, so a tip into deep shallows may leave part of the load in the barrow.
Spend the coins: a shop **inside a wooden hut** (§7.22) on the island sells the next sand tools and the first pump. No tutorial text: key prompts at
things, the shop cards, and small counters only. (It was an open market stall before the hut; the coin sign and striped awning moved onto the hut.)
- **Counter:** inside the hut against the back wall (`SHOP_DIR`, hut-local (0, -1.65)); goods on it (a small shovel, a sack of sand, a bucket, a bell, a ledger).
  Solid (a thick wall segment, so you stop about 0.85 m from it).
- **Opening it:** E within `SHOP_RANGE` = 2.6 m of the counter **and inside the hut** (`insideHut`: so never through the walls from outside); the key prompt is `E — open the shop`. The screen (`ui/shop.js`) looks
  like the workbench: wooden board with a striped awning strip, a coin counter, two columns (Sand tools, Pump), cards with drawn
  icons, the price next to a coin, a Buy button. A card is greyed with a padlock while the step before it (or the wall) is missing,
  greyed card when you can't afford it, and each part of a two-part price (coins, banked sand) is coloured on its own: the part you are short of turns `#ffb38a` (`.missing`, from `priceParts(up, money, item)` in `game/shop.js`; buying shakes the coin counter), a tick and "Owned" colouring once bought. The last
  workbench step (Toy shovel) and the mug are shown as the base of each ladder. Pointer lock and pause behave exactly like the
  workbench (the cursor is freed; E, Esc or the Close button leave; after Esc the browser won't re-capture the mouse, so the next key press other than E does, no click needed; the world keeps running, you don't move or get thirsty).
  **The shop is live:** after every sell or buy the whole screen redraws at once (purse, Sell rows, card states) and stays in step while the furnace pays out: when only the coins or banked sand change, the purse and the cards' poor / buyable look are updated in place (no rebuild, so a click on a card is never lost); the screen is rebuilt only when the bag or which cards are owned / locked / buttons changes;
  the HUD coin counter and the hotbar keep updating behind the see-through board, `applyStats()` runs on every buy so boots, net, tool and mug looks change immediately.
  **HUD animations:** the toast and coin-pop CSS animations drop their trigger classes on `animationend` (and when the HUD is hidden), because a finished
  animation restarts when its element goes display:none -> shown, which replayed "+ Shell" and the coin bounce after Esc / Continue.
- **Prices (coins, `SHOP_PRICES` in `config.js`):** Shovel 40, Sand sack 90, Bucket 180, Big sack 400, Hand pump 50 (Foot pump 120 and Motor pump 320: the pump ladder, §7.20).
- **Sand tools:** bought in order after the workbench ladder is at its last step (Toy shovel): Shovel (carry 10, throw 8) →
  Sand sack (carry 20, throw 8, the money-bag sack look in your left fist) → Bucket (carry 24, throw 12) → Big sack (the sack holds 30, tool stats of the bucket; `carryLook` 'bigsack': a tall olive canvas duffel with a leather handle, a strap with a brass buckle and a darker flap, in the hand, on the hotbar and on its shop card; it counts as a sack, `hasSack`). They are `SHOP_TOOLS` in
  `game/upgrades.js`; what you own is `upgrades.shop.tool` (0..4) and `statsFor` lets the owned shop step override the tool stats
  (so the hands, hotbar and carry counter follow). The workbench column shows them as dashed "in the shop" nodes, filled once bought.
  The workbench's own `levels.tool` still ends at the toy shovel (old saves keep loading; the old refund of a bench-bought
  shovel/sack/bucket is unchanged).
- **Furnace column:** three ladders (Pot size / Fire speed / Coin rate), each with a "Start" base card and 5 steps. Every step costs
  coins **and** sand (the sand banked at the workbench, `upgrades.bank`), `FURNACE.prices` = [60, 10], [150, 25], [350, 50],
  [800, 90], [1800, 150] (coins, sand), needs the step before it on its own ladder; the header purse shows coins and banked sand.
  `upgrades.shop.furnace` = `{size, speed, money, reserve}` (the first three 0..5, `reserve` 0..4; an old numeric `furnace` is ignored, a save without `reserve` loads it as 0).
  **Water tank ladder:** a 4th ladder (4 steps, "No tank" base card, then holds 100 / 200 / 400 / 800) with its own prices (see §7.17); the Furnace column shows four ladders.
- **Cauldron column:** four ladders (Bigger pot, Better recipe, Bigger can, Self-stirring paddle), coins and banked sand like the furnace, `upgrades.shop.cauldron`; see §7.21.
- **Hand pump** (a real placed device; needs the sandbag wall, `upgrades.shop.pump` 0 or 1):
  - **Slots 4 and 5:** slot 4 = the wall (dimmed once placed). Slot 5 = the bailing scoop from owning the wall (padlock before), until you own the pump (the scoop is gone for good), then the pump while you carry it, your free hand (`hand`, hotbar icon: a hand under a red lever, with the sack bar) once it stands. With no wall placed you can hold the pump but not place it (no ghost; click is refused with the shake). E with slot 4 or 5 out near the wall picks the wall up (same rules, `pickupBlock`).
  - **Placing:** with the pump out a ghost shows on the wall top at the point of the outline nearest to where you look (within
    `PUMP_PLACE_REACH` = 5 m of you; `pumpSpot`, green = valid); click places it exactly there (too far, or no wall top: the hotbar shakes).
    The ghost is only valid where the pump's whole footprint (foot, lever grip `PUMP_BACK` = 0.9 m, spout and sack `PUMP_FWD` = 0.6 m along
    the wall) stands on the wall top: where the wall meets the land the ground is lower than the top, so the ghost slides (up to 1.5 m) to
    the nearest spot that fits, else it is red (`why` = 'land'). (Bug fixed: it used to show green there and the pump sank into the bags.) The foot height is `pumpFootHeight(ground) = max(ground, WALL_TOP)`: once the inside is filled with sand the band cells under the wall are raised to the beach height (0.3), so `groundHeight` there is below the drawn bags; the pump is always drawn standing on the wall top. Better still, the wall's bag columns are **frozen when it is placed or loaded** (`w.cols`: one string per side, '1' bagged / '0' island, `freezeCols` in `game/wall.js`; saved with the wall, older saves compute it from the terrain on load): `groundHeight` over the band is `WALL_TOP` wherever the frozen column is bagged (or the sea floor is below 0) and the plain terrain on island columns, so sand filled in under the bags never lowers the wall top: you walk on it at 0.6 m and the pump can be re-placed on a filled wall. `render/wall.js` `bagLayout` uses the same frozen columns. State
    `pump = {sack, placed: {x, y, n} | null}`, with (x, y) in the wall's local metres and n the outline's outward-normal angle.
  - **Model** (`render/pumpStation.js`): a cast-iron pump with a red lever handle with a wood grip, a spout, and a canvas water sack
    under the spout that bulges and tints as it fills. A hose curves from it down to the middle of the enclosure and dips in at the
    inner water level (rebuilt when the level moves by more than 3 mm).
  - **Pumping:** hold click within `PUMP_RANGE` = 2 m of the placed pump with slot 5 (your free hand) out: the handle moves up and down,
    water gushes into the sack and the level drops by `PUMP_RATE` = 2.5 sips/s, until the sack holds `PUMP_TANK` = 20 sips or the
    enclosure is empty. Hint `Hold click - pump · E - pick up the pump`.
  - **Picking up:** E near the pump takes it with its sack (the pump can be placed again). Carried, the sack shows in your fist, the
    hotbar slot shows a bar for the sack. F at the evaporator or hopper dumps the sack (`F - empty the sack`).
  - `render/pumpView.js` and the nozzle in the hands are gone.
- **More pumps:** the pump ladder (§7.20) continues with the foot pump, the motor pump, the double motor pump and the giant pump.
- **Not yet:** only the first two steps of the §7.6 suit ladder exist (the closet's Light suit and Desert suit, designer change 2026-12-16, see §7.22); the later steps (cooling vest, canteen belt, back tank) do not.

### 7.20 Pump ladder (money loop, slice E)
The pump column of the shop is a ladder; each pump **replaces** the one before it. The numbers are the `PUMPS` table in `config.js`
(plus `PUMP_FUEL`); what you own is `upgrades.shop.pump` = 0..5 (an old save's 1 is still the hand pump; step 5 is the giant pump, so a save is capped at `PUMP_STEPS_FOR_SALE` = 5). Each entry has `kind` (hand / foot / motor: the rules), `look` (which
model and icons: hand / foot / motor / motor2) and, for motors, `fuel`: the size of its fuel tank (motor 10, double 20, giant 40).

| step | pump | price | how it works | sips/s | sack |
|---|---|---|---|---|---|
| 1 | Hand pump | 50 | hold click next to it, a lever | 2.5 | 20 |
| 2 | Foot pump | 120 | hold click: you stomp a pedal, a bellows pumps; the hands stay free | 5 | 40 (a whole wall in one trip) |
| 3 | Motor pump | 320 | runs by itself while it has fuel; **burns cauldron fuel** (§7.21) | 8 | 80 |
| 4 | Double motor pump | 750 | like the motor (same fuel per sip, so **1 fuel/s**), two engines, two hoses; tank 20 fuel = a full 160 sack | 16 | 160 |
| 5 | Giant pump | 1800 | like the double motor, one size up; tank 40 fuel (the biggest walls need it) | 40 | 400 |

- **Buying:** each step needs the one before it (the first needs the wall). The shop's Pump column is Mug (base) -> Hand -> Foot -> Motor -> Double -> Giant (the Giant needs the Double). Cards read `x sips / s · sack y`, motors add
  `· burns fuel · tank N`; each has its own drawn icon. A new pump replaces the old one where it is: if the old one stands on the wall it is swapped in
  place (same spot, `setPumpStep` keeps the sack's water, clamped to the new sack; fuel is kept only by motors), if you carry it the carried
  one becomes the new one. Slot 5 stays: the pump while you carry it; once it stands, your free hand (for every pump; a placed motor needs none). **The fuel can has its own slot 6** (see below and §7.21; the slot icon shows the kind you own).
- **Suction swirl:** while a pump pumps (a motor: while it runs) and the wall holds water, a turning spiral ring with a few hopping droplets sits on the water at each intake hose end (the double pump has two; `render/swirl.js`, `SWIRL` in `config.js`). It fades out over `SWIRL.fade` s when pumping stops and is not drawn on a dry wall.
- **Footprint:** the same rule as the hand pump (the whole footprint on the wall top, `pumpSpot(..., spec)`), with the reach `back` / `fwd`
  of each `PUMPS` entry (hand 0.9 / 0.6, foot 0.9 / 0.65, motor 0.85 / 0.7 m).
- **Foot pump:** hold click within `PUMP_RANGE` with slot 5 out (hint `Hold click - pump · E - pick up the pump`). Model
  (`render/pumpStation.js`): a wooden base with iron straps, a round accordion bellows of dark rubber (six rings), a big hinged wooden foot
  pedal with a rubber tread on top that goes down and up (about 2.1 Hz) while you pump, the bellows squashing with it, a riser pipe with a
  brass spout over the bigger canvas sack. The water pushes on the down stroke. The camera dips a little (3 cm) with the pedal.
  The hand does not ride a handle (only the hand pump's lever moves the fist).
- **Motor pump:** needs no click. `pumpTick` runs every frame the game runs (`tickPump` in `main.js`, also while the shop or the workbench is
  open; a paused game never gets there, and the menu time is not caught up): it pumps `rate` sips/s while it is placed, has fuel, the sack has
  room and the wall holds water, and burns `PUMP_FUEL.sipsPerFuel` = 16 sips per fuel (1 fuel = 16 sips; it only pumps what its fuel lasts for).
  The fuel tank holds `PUMPS[step].fuel` (`fuelMax(pump)` in `pump.js`): 10 fuel for the motor (80 sips = a whole sack), 20 for the double (160 sips = a whole sack). **Only fuel goes in** (made in the cauldron, §7.21; sand no longer
  works): **F** next to the placed motor pours fuel from your fuel can into the tank, up to its size, hint `F - add fuel (x/10) (x/20 for the double) · E - pick up the
  pump` (the F part only while the can has fuel and the tank has room; the `E` part always). E picks it up, the fuel stays in it; a carried
  motor does not run. F at the evaporator or hopper dumps the sack, as for every pump. `pump.running` (not saved) says it pumps now.
  Model: an orange engine block on a dark frame with a red pull-cord starter (the cord is pulled out and back when it starts), a spinning
  flywheel and a small pulley on the pump head, a glass fuel tank on top whose amber level shows the fuel, an exhaust pipe with a muffler
  that puffs 5 reused grey low-poly puffs (rise, grow, fade over 1.5 s; none allocated per frame), a slight vibration while running, a pump
  head with the spout and the biggest sack.
  **Double motor pump** (`look: 'motor2'`, `buildMotor2`): the same parts twice, reused from the motor (`buildEngine`): two orange engines (scaled 0.8)
  side by side across the wall top on one longer, wider steel frame with side rails, a flywheel each on the outer sides, two exhaust pipes that
  each puff smoke (5 puffs per exhaust: 10 sprites in all, the single motor uses 5), one shared bigger amber fuel tank on a saddle over both
  engines, a wide pump head with two intake stubs (**two hoses** run from them into the water, the second shorter and ending a little to the
  side of the first), one spout and a bigger sack. Footprint on the wall top: `back` 0.85 / `fwd` 0.78 along the wall and about 0.62 m across it,
  inside the wall's 0.7 m top (the full size fits, so it is not scaled down). A shallow wall holds only ~40 sips (more out in deep water), so it drains it in about 2.5 s:
  that is the reward. Buying it from the motor swaps it in place (sack kept and clamped to 160, fuel kept and clamped to 20); everything keyed
  to "you own the motor" (the cauldron, slot 6) is `pumpStep >= 3` and keeps working.
- **Hotbar slot 5:** the sack bar (blue, `sackSips / tank`) as before; a carried motor adds a thin amber fuel bar above it. The carried pump has
  its own picture per kind (hand pump; wooden pedal on a bellows; orange engine with a hopper; two engines with one amber tank), and the free-hand icon its own small
  decoration (lever / pedal / engine / two engines). The amber fuel bar is scaled to the pump's own tank.
- **In the hand:** carried (every pump step), you hold **only the pump**, by its handle in the right hand: the hand pump by its barrel, the foot
  and motor pumps by a steel carrying bail over the frame. It is the same model as the placed pump (`buildPumpModel` in `pumpStation.js`, scaled
  to ~0.15, lifted toward the middle of the view so it is readable level and clear of the legs looking down) and its small canvas sack hangs from the
  spout on the pump itself (limp when empty, round and wet-tinted when full; bigger for the bigger pumps). The sack is no longer in the fist.
  The water in it is unchanged (the hotbar sack bar, purely visual here) (`render/hands.js`, `buildCarriedPump`, `setPumpKind`).
- **Slot 6 = the fuel can.** `SLOTS` has six slots; slot 6 (key 6, `slot6` / id `can` in `inventory.js`) is a padlock until you own the motor pump
  (`inv.motor`, pump step >= 3 = `stats.cauldronOn`, the same condition that shows the cauldron), then available whether the pump is carried or placed. Slot 5 is
  the bailing scoop / the carried pump / your free hand once placed, for every pump (a placed motor needs no hand). Keys 1-6 and the wheel cycle over the six slots, with the
  usual rules (locked, no switching with sand on the tool). The can is:
  a small red jerrycan (rectangular body, the X pressing on both faces, a handle on top gripped from above, palm down, the can hanging upright below the fist and growing with the Fuel can upgrade, a spout with a black cap on the left top corner (clear of the fist and sleeve; pouring tips it down that side), and a thin
  amber gauge on the front showing `can / canMax`, `buildFuelCan` in `hands.js`). With it out: **E at the cauldron** (fuel ready) fills it
  (`E — fill the can (x/max) · fuel ready n`, the can dips), **F or click next to the motor** pours it into the tank (`F — add fuel (x/10) · E — pick up
  the pump`, the can tips over for 0.4 s); a click with the can out anywhere else does nothing. **E next to the motor** still picks the pump up (with slot 5 or 6 out); then
  slot 5 is the carried pump again (slot 6 stays) and the can's fuel (`cauldron.can`, max `FUEL.canSteps`, the Fuel can upgrade) stays in your inventory. With the motor carried there is nothing to pour into (no prompt). The can can also be
  filled / poured into with another slot out (E and F work as before).
- **Hotbar slot 6:** a padlock before the motor, then a red jerrycan icon; the amber bar is the **can's** fuel (`can / canMax`) and a small
  amber number `x` sits at the icon's corner (no red corner pill any more). Six slots fit at phone width (checked at 900 px).
- **Saving:** `upgrades.shop.pump` (the step), `pump` = `{ sack, fuel, placed }`; the sack is capped to the step you own, fuel is only kept for
  motors (`pumpFromSave(d, step)`). Old saves (pump 1, no `fuel`) load as a hand pump with no fuel; a motor's old sand fuel is the same `fuel` number and now counts as fuel 1:1.
- **Tests:** `tests/pump.test.js` (ladder, buying order, replacing a pump, foot rate, motor fuel burn and stops, adding fuel from the can, save round trip, old save); the fuel itself: `tests/cauldron.test.js` (§7.21); slot 5 and the cauldron unlock: `tests/cauldron_unlock.test.js`.

### 7.21 Fuel cauldron (work yard, motor pump fuel)
The motor pump no longer burns sand: its fuel is **brewed in a cauldron** in the work yard (`game/cauldron.js` rules, `render/cauldron.js` model,
numbers in `FUEL` in `config.js`, wired in `main.js`).
- **Unlock:** the cauldron **only exists once you own the motor pump** (`upgrades.shop.pump >= 3`, `stats.cauldronOn`): before that its model is hidden, its
  solid circle is switched off (`setObstacleEnabled` in `collision.js`), there is no prompt or interaction (`nearCauldron` is false) and the shop's
  Cauldron section is not drawn (like the Treasure section with an empty bag; `cauldronStands` in `game/shop.js`, and `buyItem` refuses its steps as
  `locked`). Buying the motor pump switches it on live (the shop redraws after the buy, `applyStats` -> `syncCauldronView`); an old save that already
  owns the motor shows it from the start. Its cauldron data (pot, can) in the save is untouched either way.
- **Where:** `CAULDRON_SPOT` = 23 m from the pole at compass 0.1 rad: at the back of the yard, behind the gap between the workbench (5.4 m) and
  (the trophy shelf used to stand here; it is inside the hut now, §7.22), 5.6 m from the evaporator, 4.3 m from its funnel, 10 m from the shop, 12 m or more from palms. A solid circle obstacle
  (radius 0.75 m) in `collision.js`; the use circles (`FUEL.range` = 2.0 m) never overlap another station's (checked in `collision.test.js`).
- **Model:** a small black iron pot (a lathe bowl, 0.5 m radius) on three iron legs over a ring of stones and three crossed logs; the fire is
  five flickering flat-colour cones plus a glow disc on the ground (no light is added); a big wooden paddle leans on the rim. The liquid is a disc
  at the surface: its level rises as you add ingredients, its colour is sand-beige / sea-blue by the mix (clear for water alone), shifts to dark
  oil while you stir, and is a glossy dark amber once the fuel is done (the level then sinks as you take fuel). While you stir the paddle stands
  in the middle and circles and 7 reused bubbles pop on the surface. About 40 meshes, no per-frame allocation.
- **Recipe (`FUEL.recipe`):** 5 sand + 1 drinking water (mug sip) + 5 seawater (sips) = `FUEL.batch` 10 fuel (level 0 of the Recipe ladder; its levels also need less sea and drinking water, see below).
- **F (pour in):** takes only what the batch still lacks, never more than you have, all that applies in one press: sand from the pool you hold
  (the sack or the tool/hands pool, else the other one: `fuelPool` in `main.js`), drinking water from the mug's sips (slot 2 need not be out),
  seawater from the bailing scoop (before you own a pump) or from the sack of the pump you carry (a placed pump's sack is not reachable: pick it
  up first). Nothing is poured into a pot that holds finished fuel or a complete batch (refused).
- **Prompt** (short, what is in it): `F — add sand 2/5 · water 0/1 · sea 0/5` (`Needs …` when F could add nothing now), complete `Hold click — stir`,
  stirred part-way `Hold click — stir (46%)`, stirring `Stirring… 46%`, done `E — fill the can (x/10) · fuel ready 10`.
- **Water in your cupped hands (`game/handwater.js`, `HAND_SEA` = 1 sip):** the pump retires the bailing scoop, and a motor pump needs fuel before it can pump, so the
  cauldron's sea has to come another way. **Slot 1 (bare hands), also while you carry sand (it stays in the bag at your hip; designer change 2026-12-24): E at seawater scoops `HAND_SEA` sip into both hands** (hint `E — scoop water`,
  after the higher-priority hints). Valid water: the inside of the wall (the same test as the pail, `aimedAtInnerWater`; the sip comes out of the enclosure) or the
  open sea when you look down at its surface within 3.2 m (`aimedAtOpenSea`: the view ray reaches sea level within reach over a sea floor below 0; endless).
  Not while swimming. Blocked (refuse shake): hands already full, or a wall with no water left. With water in the hands the cupped pair pose shows (`pairHands` in
  `render/hands.js`, whatever the carry look) with a small round blue-green pool in the cup (not sand grains); the hotbar slot 1 shows one grey-green sip dot.
  Scooping sand with water in the hands is blocked (`handFull`). A click spills it (small splash, `throwFx.splash`); switching slot, swimming or loading a game empties
  the hands: the water is transient and not saved. **F at the cauldron pours it in as `sea`** (`seaFrom: 'hands'` in `cauldronSources()`, preferred while slot 1 is out
  and the hands hold water; `seaAvailable` / `pourIn` in `cauldron.js` read `src.handSea.sips`); pail and pump sources are unchanged. A full batch of sea (5 sips) is five scoops.
- **Stirring:** once all three are in, **hold click** within range (any slot or bare hands; the click does nothing else meanwhile: no sand
  throw, no drinking). `stirTick` adds dt / `FUEL.stirTime` (3 s); progress is kept when you let go. At 100% the ingredients are gone and the pot
  holds 10 fuel.
- **E (take):** fills your **fuel can** (a small red jerrycan you carry, `cauldron.can`, max `FUEL.canMax` = 10) from the pot; what does not fit
  stays in the pot, and an empty pot takes a new batch. From the motor pump on the can is the **slot 6 item** (§7.20: held in the right hand, a red
  jerrycan, its fuel as the amber bar and number on the slot, carried or placed pump alike). No tutorial text.
- **Motor:** F (or a click with the can out) next to a placed motor pours fuel from the can into the tank (§7.20); 1 fuel is burnt per 16 sips. **At the cauldron:** E with a motor pump still in your hands (slot 5, not placed) fills its tank straight from the pot (up to `fuelMax`, `fuelPumpFromCauldron`; the can is untouched); the hint reads `E — fuel the pump (x/max) · fuel ready n`. Without a carried motor E fills the can as before.
- **Saving:** `cauldron` = `{ sand, drink, sea, stir, fuel, can }`, every number clamped to the recipe / can size on load; no `cauldron` in an older
  save loads an empty pot and can; a motor's old sand fuel (`pump.fuel`) becomes fuel 1:1.
- **Cauldron upgrades (shop column "Cauldron", `FUEL.upgrades` in `config.js`):** four ladders, bought with **coins + banked sand** exactly like the
  Furnace (each step needs the step before it on its own ladder, ladders are independent; ids `pot1..3`, `recipe1..3`, `can1..3`, `paddle1`).
  Stored as `upgrades.shop.cauldron = { size, recipe, can, stir }` (0..3, 0..3, 0..3, 0..1; old saves: zeros; clamped on load). The derived numbers
  are `cauldronStats(levels)` in `game/cauldron.js` (also `statsFor(up).cauldron`): `{ batch, recipe: { sand, drink, sea }, canMax, auto, scale }`; every
  rule function takes it as its last argument (default = the start values), so the pot, prompts, can and save clamping all follow it.

  | ladder | effect | steps (coins, sand) |
  |---|---|---|
  | Bigger pot | fuel per batch 10, 20, 40, 80 (the water per 10 fuel scales with it, rounded to whole sips); model x1, 1.15, 1.3, 1.45 | [150, 20], [400, 50], [1000, 100] |
  | Better recipe | per 10 fuel: sand 5, 4, 3, 2 (`sandPer10`), sea 5, 4, 3, 2 (`seaPer10`), drink 1, .75, .5, .5 (`drinkPer10`); batch = per10 x batch/10, the two waters rounded to whole sips, at least 1 (size 3 + recipe 3 = 16 sand, 4 drink, 16 sea for 80 fuel); the card shows the per-10 numbers | [120, 15], [300, 40], [700, 80] |
  | Bigger can | fuel can holds 10, 20, 40, 80 | [80, 10], [200, 30], [500, 60] |
  | Self-stirring paddle | once all ingredients are in, the pot stirs itself (same 3 s) | [250, 40] |

  - A bigger pot while a partial batch is in: everything in the pot stays, the recipe just asks for more (`syncCauldron` forgets stirring progress
    when the pot is no longer complete); finished fuel in the pot is never touched.
  - **Self-stirring:** `autoStirTick` runs every frame the game runs (`tickCauldron` in `main.js`, next to the motor pump), near you or not, only when
    the pot is complete and holds no fuel; a paused game never gets there, so menu time is not caught up (nor the time the page was closed). Holding
    click yourself meanwhile does not stir faster (the hand stirs only when the paddle is not already turning).
  - **Look:** the model grows with Pot size (`render/cauldron.js` `setScale`; the solid circle grows with it, 0.75 m x scale, `setObstacleRadius` in
    `collision.js`; fully grown 1.09 m, `FUEL.range` stays 2.0 m so you can still stand against it in range; `collision.test.js` checks it stays
    clear of every other circle). With the paddle a wooden post with a gear and a crank handle stands beside the pot and turns with the paddle while it stirs.
  - **Prompts / HUD:** the numbers use the pot's recipe (`F — add sand 2/8 · water 0/2 · sea 0/8`, `E — fill the can (0/80) · fuel ready 80`); the can's number on
    slot 6 counts up to the can's size.
  - **Shop UI:** a "Cauldron" section under Furnace: four small ladders (Pot size, Recipe, Fuel can, Paddle), each with a "Start" card and its steps, icons
    drawn as SVG (bigger pot, recipe scroll, red jerrycan, paddle with a circular arrow), cost shows coins + sand.
- **Tests:** `tests/cauldron_upgrades.test.js` (each ladder's numbers, buying order and costs in coins and sand, self-stirring with and without the
  paddle / incomplete, partial batch kept across a size upgrade, prompts, save round trip, clamping and old saves); `tests/cauldron.test.js` (recipe, only what is missing from the right sources, stirring only when complete, batch 10, E fills the can
  up to 10, motor takes only fuel and burn rate, prompt, save round trip and old save), `tests/collision.test.js` (the obstacle count, 5 m spacing).

### 7.22 The shop hut, the chained door and the Hut key
The money shop is inside a small wooden hut that replaces the open stall. The workbench stands against its front wall beside the door. The door starts **locked with chains**; you buy a key at the workbench.
- **Hut** (`render/hut.js`, geometry in `HUT` in `world/landmarks.js`): centre `HUT_SPOT` = 21.15 m from the pole, compass 0.5547; 7.4 m wide, 6.6 m deep (outer), walls 0.2 m thick and 2.7 m high, a gable roof (ridge 4.0 m) with
  an overhang, plank walls in two tones, dark corner posts and trim, a plank floor, a back window above the counter with open shutters, a window in each side wall (left: at the front; right: above the wall bench), tie beams and a hanging lantern,
  a red and cream striped awning over the door (brackets, no posts in the way), and the gold coin medallion on the front gable (it turns slowly). Inside (one big room, 7.0 x 6.2 m): the counter (3 m wide) against the back wall, shelves with sacks and jars left of it, a tool rack on the front wall right of the door, and the three stations below (the wall bench, the closet and the trophy shelf). The door is 1.8 m wide and 2.05 m high. The front (door) faces where you wake up (`HUT_SPIN`). Eye height is 1.7 m, walls and the awning leave 0.3 m of clearance, so the camera never clips into a wall (near plane 0.1).
  All the static wood is **one merged vertex-coloured mesh** (flat shading); the whole hut is a handful of draw calls (the door leaf, the lantern, the medallion, and while locked the chains, padlock and key).
- **Workbench placement:** `WORKBENCH_DIR` = hut-local (±2.05, front wall + 0.4), on the side of the door **away from the evaporator** (`HUT_BENCH_SIDE`); it faces out like the hut, its back to the wall. Its solid circle (r 0.75) stays 0.95 m or more from the door
  centre line, so the doorway (1.8 m, a 0.98 m wide free walkway) is never narrowed. The door hinge is on the other side. The floating sand counter (`benchLabel`) is unchanged. `BENCH_RANGE` 2.6 m; the bench does not work from inside the hut,
  and at the door the door's prompt wins over the bench while the door is locked and nearer than the bench.
- **Collision** (`world/collision.js`): a new obstacle kind **`segment`** (`segmentObstacle(a, b, radius, id)`: a wall line with a thickness; blocks within `radius` + the player radius of the line, rounded ends; `obstacleNormal` slides you along it). The hut is
  five wall segments (the front wall has the door gap), the counter, the closet, the wall bench, the trophy shelf, and the **door blocker** (`HUT_DOOR_ID` = 'hutDoor', a segment across the doorway). `setObstacleEnabled(key, on)` now finds an obstacle by its direction or its id. The blocker is on while
  the door is locked and until the opened door has swung out of the doorway (`hutView.doorBlocked()`).
- **Inside stations** (`HUT_INSIDE` in `world/landmarks.js`; hut-local x right, z toward the front; each has a `stand` spot where you stand and E works; the use circles never overlap, checked in `tests/collision.test.js`):
  | Piece | Where | `stand` and range | E prompt / menu |
  |---|---|---|---|
  | Shop counter | back wall, middle (3 m) | (0, -1.75), `SHOP_RANGE` 1.45 | `E — open the shop` (the money shop) |
  | **Closet** (`render/hutFurniture.js`) | back right corner, 1.4 m wide, 2.1 m tall | (2.5, -1.8), `CLOSET_RANGE` 0.95 | `E — closet`: **Boots** (moved from the workbench) and **Suit** columns |
  | **Wall bench** (`render/hutFurniture.js`) | right wall, a 2 m long table | (2.15, 0.9), `WALLBENCH_RANGE` 1.1 | `E — wall bench`: the better **Wall** steps (Stone, Metal, Giant octagon), paid in coins |
  | Trophy shelf (`render/shelf.js`) | left wall | (-2.15, 0.1), `TREASURE.shelfRange` 1.35 | its own prompts (§7.19) |
  Only inside the hut (`insideHut`) do these work. The nearest wins by construction (no circle overlaps another). **Models:** the wall bench is a sturdy table (thick top, four legs, rails, a lower shelf with two sandbags and a stone block) with sandbags, stone blocks, a stack of metal plates, a plan sheet with a red octagon and a small mallet on top; the closet is a tall wooden wardrobe (plinth, cornice, middle divider; left: shelves with yellow rubber boots, sandals, green wading boots and towels; right: a rail with two suits and a brass diving helmet on the floor) with two plank doors that **swing open while its menu is up** (`hutView.setClosetOpen`, 4.5 rad/s, 1.75 rad). All static furniture is part of the hut's one merged mesh; the two door leaves are two more meshes (about 3 extra draw calls in all).
- **Stations and the shared bank** (`STATIONS`, `levelStation`, `stationLevels`, `buy(up, id, station)` in `game/upgrades.js`; `ui/skillTree.js` shows one menu per station, titled Workbench / Wall bench / Closet): there is **one sand bank** (`upgrades.bank`); F still puts sand in only at the outside workbench; the closet just opens its own menu that shows and spends that bank (its footer says it is paid with the sand in the workbench outside); the wall bench is paid in coins. A menu only sells its own steps (`buy` refuses a step of another station with `station`).
  - **Workbench** columns: Hourglass crack, Sand tools, Mug, Wall (only the Sandbag wall, 20 sand: so you can have a wall before the hut key). Below the columns, just above the footer, a small **Hut key buy row** (see below).
  - **Wall bench**: the Wall column from level 2: Stone wall (150), Metal wall (500), Giant octagon (1500), paid in **coins** (`levelCurrency` is `'coins'`; the bench header shows coins and sand), each with its radius and max depth. The sandbag wall must be owned first (the later cards stay locked until then).
  - **Closet**: **Boots** (Bare feet, Sandals 5, Rubber boots 18, Wading boots 45; unchanged numbers) and **Suit** (No suit, Wetsuit 40, Diving suit 120; **designer change 2026-12-16:** both are now real and renamed **Light suit** / **Desert suit** (first drafted as Wetsuit / Diving suit, then changed: the suits are about the heat, not the sea): `thirstMult` 1 / 0.7 / 0.45 multiplies the thirst drain (`tickSurvival`, via `ctx.thirstMult`), so you dry out 30% / 55% slower; water damage and swim speed are unchanged. `suitLook` is the first-person cuff: blue shirt / pale sand cotton with a thin white band / khaki with a brown leather wrist strap. Old saves: level 0).
  - **Old saves:** `levels.boots` and `levels.wall` carry over as they are (nothing refunded, nothing lost); a save has no `suit` level (0).
- **Rules** (`game/hut.js`, pure): `hut = { key, unlocked }`. `giveKey` (the bench sold you the key), `unlockBlock` ('open' | 'nokey' | null), `unlock` (uses the key up, opens the hut for good), `doorPrompt` ('' open, `E — unlock` with the key, else `Locked`),
  `hasShopPurchase(upgrades)`, `hutToSave`, `hutFromSave(d, upgrades)`.
- **The key** is sold by a small buy row at the bottom of the workbench menu (not a column; styled like the shop's treasure rows: key icon, "Hut key", "opens the shop hut", sand price, yellow **Buy** button, greyed "need 60" when the bank is short; `keyOffer(up, hut)` in `hut.js`; the row vanishes right after buying, or when the hut is already open). Underneath it is still the `key` branch: `Hut key`, **60 sand** (`HUT_KEY_PRICE`), paid from the bench's bank like every bench upgrade (sand spent; upgrades are paid from what is left), available from the start, and it gates nothing else.
  Buying it gives `hut.key = true`; `upgrades.levels.key` stays 1 afterwards so the bench shows it as owned. With slot 1 (hands) out and no sand in your hand, a small brass key (`render/keyModel.js`) rests in your right hand in place of the treasure find (the cupped hand
  pose; it slides in when you get it). Not shown with other slots out or sand in the hand (the find rule).
- **The door:** just outside it (within `HUT_DOOR_RANGE` 1.7 m of the spot 0.5 m in front of the door, and outside the hut) the hint reads `Locked` (no key; E does a hotbar shake) or `E — unlock` (key). E with the key plays a 3.7 s animation: the key flies from your hand to the padlock
  (0.9 s), turns a quarter (0.5 s), the shackle pops open (0.4 s), the padlock and the three chains (two diagonals and a horizontal, ~25 links each) drop and tumble and fade out (about 1.2 s), then the door swings inward 109 degrees (1.2 s). Chains, padlock and the key are removed after. The key is gone from your
  hand at once. `hut.unlocked = true` the moment you press E (saved); the doorway collision only opens when the door has swung out of the way.
- **Saving:** `hut: { key, unlocked }`. **Old saves:** no `hut` field: if the save shows any shop purchase (`up.shop.tool`, `pump`, `net`, any furnace or cauldron step above 0) the hut loads as **already unlocked** (and the bench's key node as owned, no charge) so nobody loses access; else it is locked with no key,
  and a key you paid for at the bench but did not use yet (`levels.key >= 1`) is still in your pocket.
- **Tests:** `tests/hut.test.js` (rules, the 60-sand price, buying from the bank, old-save migration, save round trip); `tests/collision.test.js` (segment obstacle, hut walls/counter/door, walking in only when open, `insideHut`, the bench against the wall, the four inside stations: free stand spots, circles apart, solid pieces); `tests/upgrades.test.js` (which columns belong to which station, the split wall, the suit's soon cards, one shared bank, old-save levels).

### 7.23 Treasure radar (hangar, in the machine, 4 steps)

- **What:** a radar screen that shows where the treasure is and what it is worth. It lives **only in the big machine** (designer: "The radar should only be in the machine, and be bought in the hangar"; first it was a handheld panel bought in the shop, which is gone). Bought in the hangar menu as the **Radar** column (`mradar`, coins, `noStats`, locked until the machine key is owned like `mbed` / `mtrack`, sanitized to 0 without the key): Radar 15 m (800 coins), 30 m (1500), 60 m (4000), 120 m (10000). Numbers in `RADAR` (`config.js`). `stats.radarRange` is the range in metres (0 = none or no key).
- **Old saves:** a save that bought the radar in the shop keeps `up.shop.radar` (0..4, legacy). Once the machine key is owned (at load, or the moment it is bought) the step moves into `levels.mradar` (the higher of the two) and `shop.radar` is emptied (`carryOverShopRadar`); without the key it stays stored and shows up when the key is bought. No refund.
- **Which finds:** the seabed finds around the machine (`field.list`, the generated cells within 150 m, which covers the 120 m range) plus loose finds, minus the ones in `treasure.collected`. Distance is along the ground from the machine's position. Nothing outside the range is shown. Finds under sea or sand are shown all the same: the radar sees through them.
- **Rules** (`game/radar.js`, pure): `radarBlips(lists, collected, pos, forward, range, out, max)` fills the reused array `out` with up to `max` (`RADAR.blips`, 25) blips `{ angle, dist, value }`, the most valuable in range first (the nearer one first on equal value), and returns how many; `angle` is relative to where the machine faces (0 ahead, positive to the right, radians; main passes the machine's position and heading). `out.top` / `out.hasTop` is the most valuable find in range (the first blip). `blipColor` / `blipTier` colour a dot by value: under 15 bronze-grey, 15+ green, 50+ blue, 200+ purple, 500+ gold (`RADAR.colors`).
- **The console** (`render/machine.js`, built into each of the three looks, hidden unless the radar is owned): a grey base box stands on the cab floor at the driver's right (model -x; the machine faces +z), a little ahead of the eye (about 70 degrees to the right), sizes following the cab (sqrt of the look's scale, as the eye height does). A slate panel leans out of the base (its lower edge sunk into it) with an orange hood over its top edge, a dark ring (half sunk) and the round screen a few millimetres proud of the panel's face; the panel is yawed and tilted to face the eye, so it is out of the way looking forward and clearly readable looking right / down-right. Two push buttons sit on the base. Every part overlaps the one it sits on (no shared faces, checked in close-up screenshots). From outside it can be seen through the cab glass.
- **The screen** (`render/radarScreen.js`): a 256 px canvas texture shared by the three cabs, redrawn every `RADAR.redraw` (0.1 s), never per frame and without per-redraw allocation; the rings (a third, two thirds and the full range) and their numbers are drawn once per range on a second canvas and stamped on. The machine is the white arrowhead in the middle, **its heading is up**, a sweep line turns once every 3 s with a fading tail and dots glow a little as it passes them. Dots are big with a dark outline, drawn cheapest first so the valuable ones lie on top; the best find in range gets a ring and its coin value beside it.
- **When it works:** the dots are only worked out and the screen redrawn while you sit in the cab (not in the crane seat, not on foot, not passed out): no cost on foot. There is no hand overlay device at all.
- **Tests:** `tests/radar.test.js` (range filter, collected left out, angle relative to the heading, sort and cap, reuse of the array, the top find, colours, the hangar ladder / lock / prices, save sanitizing and the shop-save carry-over).

## 8. Build stages (each playable)

1. **Core**: planet with curved horizon, home island, hourglass sand pile,
   pond + mug, pick up and throw sand, land rising out of water, walk on new
   land, heat/water meter, chunked terrain + culling, save/load.
   **Test pace:** stage 1 uses a temporary generous throw (no tool ladder yet)
   so the designer can quickly see land grow and walk on it. The real slow
   start (bare hands, 1–2 grains) comes in with stage 2's tool ladder.
2. **Money & upgrades**: wall, pumps, evaporator, steam sales, treasure, shelf,
   shop, tool/suit/mug/hourglass ladders.
3. **Stations & rings**: planet meter, ring unlocks, station outlines/build/upgrade.
4. **Night & combat**: day/night cycle, monsters, sand gun + mods.
5. **Boss & ending**.

The first implementation plan covers **stage 1** only; later stages get their
own plans after the designer plays the previous one.

## 9. Decided by the designer
Everything in §3, §5.2 rings, §7 ladders (tools, pumps ×7, wall octagon &
sandbag start, motor pump burns sand, evaporator → steam → money, suit with back
tank, stations built with sand/upgraded with money, gun mods), small-patch
monsters, harder further out, boss + fill lair ending, long game, curved planet,
culling for performance.

- **Key prompts (designer change 2026-12-25).** Each key in a hint is a sand-cream keyboard cap (click: a mouse cap with the left button lit) with the action beside it on a translucent dark warm panel; several prompts sit in a row. Hold actions have a ring round the cap: it fills over the 0.25 s of "Hold E — suck fuel" and with the cauldron's stir progress, and is a static track where there is no progress value. Text without a key shows alone; clear refusals are lightly tinted. The strings are still "KEY — action" joined by " · " (`ui/hintParse.js`, `ui/hintView.js`).

## 10. Our calls (designer can override)
- Three.js in browser, keyboard + mouse, bright low-poly style.
- Specific suit/mug/hourglass/wall/station steps listed above were proposed by
  us and accepted in conversation; exact names may change.
- Evaporator is upgradeable.
- Death penalty: wake up at home, lose carried sand/cargo only.
- Home island at a pole; rings measured by distance from it.

## 11. Left to the builder
- Engine architecture, terrain data structure on the sphere, chunk sizes, LOD.
- All numbers: prices, drain rates, sand amounts, day length, planet size —
  tuned so the full game takes several hours.
- Exact occlusion approach, as long as performance targets hold.
- Art, sound, UI layout (keep it bright and calm).

### 7.19 Treasure and the trophy shelf (money loop, slice D)
Point 4 of §7.5: the drained seabed holds treasure you can sell or keep. No tutorial text: key prompts, a floating "+ name", the shop list and the shelf only.
- **Where it lies (world treasure):** the treasure is on the whole seabed from the start, generated lazily and deterministically (`generateCell` in `game/treasure.js`). The world is cut into coarse cells of `TREASURE.world.cellCells` = 20 grid cells (about 25 m);
  each cell scatters its finds from a seeded generator (`TREASURE.world.seed` + the cell id), so the same cell always gives the same finds and ids (`w<cell>:<n>`). Only natural seabed counts (never natural land: a spot whose natural seabed height is >= 0 gets nothing; sand you piled does not change where treasure was).
  `createField` makes the cells within `genRadius` 150 m of you, `cellsPerFrame` 3 at a time (no hitch), and forgets cells beyond `dropRadius` 300 m (they come back identical). Finds are at least `spacing` 0.8 m apart.
  **Collected ids** (`treasure.collected`, a Set saved as a list) are never generated again: picking up a seabed find adds its id. Loose finds (`treasure.finds`: old saves, debug drops) still work. Old saves load (the old `rolled` list is ignored, `collected` starts empty).
- **Odds** (`TREASURE` in `config.js`): rarer when shallow, more and better when deep, using the natural seabed depth at the spot. The depth factor `f` has two bands: **0 at `depthMin` 0.6 m or less .. 1 at `depthFull` 1.4 m** (the shallow and middle band) and **1 .. 2 from 1.4 m to `deep.depthMax` 3 m** (the deep band; 3 m and deeper stays 2). (Designer: good loot closer to the island. The bands used to end at 3 m and 8 m, which is 700 m and about 1200 m out; now they end at about 300 m and 700 m out. The seabed itself is unchanged.)
  The density per m2 is the per-wall expectation divided by a standard wall's inside area (about 22 m2, `WALL_INSIDE_AREA`): `countAt` (chance of 0 / 1 / 2 / 3 / 4 finds) at `countF` = 0, 0.5, 1, 2: f=0 62 / 32 / 6 / 0 / 0 %, f=0.5 25 / 40 / 35 / 0 / 0 %, f=1 0 / 30 / 40 / 30 / 0 %, f=2 0 / 10 / 35 / 35 / 20 %, blended between neighbours.
  Finds per wall-sized area: 0.44 at 0.5 m, 1.1 at 1.0 m, 2.0 at 1.4 m, then 2.26 at 2.0 m, 2.39 at 2.36 m and 2.65 at 3 m and deeper (tests check this over a whole cube face, within 10 %). Each find's kind is drawn by weight x `max(0.05, 1 + depthBoost x weightF(f))`, where `weightF` is f up to 1 and, beyond that, rises at `deep.kindScale` 0.6 of the pace;
  a kind is absent below its `minF` (coins 0.2, compass 0.25, anchor 0.45, chest 0.5, idol 0.7, **crown 1.6 = about 2.36 m of water**). The crown (weight 2.2, no depth boost) is the only kind whose share does not grow: about 2 % of the finds from about 2.4 m down, which is **about one crown per 20 drained walls** (about 20 walls).
  Odds by depth (shell+bottle / coins+compass / anchor+chest+idol / crown, share of finds):
  | depth | finds per wall | shell+bottle | coins+compass | anchor+chest+idol | crown | coins' worth per wall |
  |---|---|---|---|---|---|---|
  | 0.5 m | 0.44 | 100 % | 0 | 0 | 0 | 3 |
  | 1.0 m | 1.10 | 53.3 % | 31.3 % | 15.4 % | 0 | 27 |
  | 1.4 m | 2.00 | 26.9 % | 43.9 % | 29.1 % | 0 | 92 |
  | 2.0 m | 2.26 | 16.1 % | 49.7 % | 34.2 % | 0 | 119 |
  | 2.33 m | 2.38 | 11.5 % | 52.2 % | 36.3 % | 0 | 131 |
  | 2.36 m | 2.39 | 10.8 % | 51.4 % | 35.8 % | 2.0 % | 159 |
  | 3 m and deeper | 2.65 | 6.8 % | 53.3 % | 38.0 % | 1.9 % | 181 |
  So a shallow patch gives shells and bottles, 1.4 m (about 300 m out) about 92 coins' worth per wall, 3 m and deeper (about 700 m out) about 181 coins' worth with the odd 600-coin crown.
- **Seeing and reaching it:** a find is only seen or picked up once the water over it has been pumped out. Inside a placed wall the water over a find is the wall's level minus the ground height there: it fades in (opacity, growing from 0.7x to full size) over the last `reveal` 0.5 m of water and can be picked up once the water is
  no more than `slack` 5 cm above it (`exposure`, `isExposed`). Under the bags (the band) it never shows. **Only a pumped-out wall reveals treasure properly (full opacity, glint, pick-up).** **Faint look through shallow water:** any find under 0 < water <= `shallowDepth` 1.2 m (open sea, or inside a wall that still holds water) also shows faintly, opacity `shallowAlpha` 0.35 right under the surface falling linearly to 0 at 1.2 m (`exposure` takes the max of this and the wall reveal, so a draining wall still goes to 1). It is only a look: no glint (the glint needs opacity > 0.5), `isExposed` is unchanged so it cannot be picked up, and it never enters `seen`. A find whose ground is above the water (sand thrown over the sea) stays hidden unless a wall uncovered it, and the band under the bags never shows. Rendering: faint models do not write depth and are drawn at render order 0, before the transparent ocean (order 1), so the ocean tints them; `maxModels` and `drawDist` still cap the count, and faint finds far from the wall are re-checked only every 8th frame. Once a wall has fully uncovered a find its id goes into `treasure.seen` (a Set, saved as a list; loose finds from older saves count as seen), so it stays visible and can be picked up after the wall is picked up. At most `maxModels` 14 nearest revealed finds are drawn, up to `drawDist` 90 m.
- **Kinds** (rarity, sell value in coins): shell (common, 5), glass bottle with a note (common, 8), old coins (uncommon, 20), compass (uncommon, 35), anchor (rare, 60), small treasure chest (rare, 120), golden idol (epic, 250), **sunken crown (legendary, 600; deep water only, 6 m and more)**. Rarity tiers (`TREASURE.tiers`, one colour each, used by the admin glow and the shop's Treasure row borders): common #e8eef2, uncommon #6ee07a, rare #4aa8ff, epic #d66bff, legendary #ffd24a (the crown).
- **Resting:** a find rests on top of the ground at its spot (`findPoint` uses the live `groundHeight`).
  **Decision: sand never buries a find.** Thrown sand lifts it with the ground, so nothing is ever lost (a find that stayed under the sand would silently vanish when you fill the wall, which is the next step of the loop).
- **Drawing** (`render/treasureModels.js`, `render/treasure.js`): each kind is one small flat-shaded vertex-coloured mesh (shell: pink conch; bottle: green glass with a rolled note and red ribbon; coins: a stack of gold discs with a leaning coin;
  compass: open brass case with a red and white needle; anchor: dark iron with ring, stock and flukes; chest: wooden with gold bands and lock; idol: gold figure on a stone base with a crown and teal necklace; crown: a low-poly gold crown, an octagonal band with eight points tipped with balls, red/blue/green gem studs on the band and a red velvet dome inside, about 0.33 m wide, so it reads clearly as a crown). On the seabed a find is **stuck in the sand**: it does not turn or bob; it keeps a fixed turn and a small tilt (up to ±0.25 rad) and is sunk about 30% of its height into the ground. It has a soft
  star glint (one additive white sprite that swells and fades about a third of the time, bigger from far away so it can be spotted). The glint sits on the **middle of the model** (the centre of its bounding box, with its turn and sink), nudged toward the camera by 0.8 of the model's half-size so the mesh
  does not hide it. **No rarity glow in normal play** (the coloured glow is admin-only). No per-item lights.
- **Picking up:** E with a find within `pickupRange` 2 m of your feet and within about 72 degrees of where you face (`pickupDot` 0.3; under 0.8 m always counts), nearest first. Hint `E — pick up <name>`; a short floating `+ <name>` shows (`hud.toast`).
  It goes into the **bag** (`treasure.bag`, one entry per item); the toast reads `+ Shell (2/3)`. The bag holds `stats.bagMax` finds (shown right of the hotbar as a chest icon with `bag / bagMax`, the number gold when full; the sand counter sits on the left, so the six slots stay centred): 1 to start, more with the **Net** (below). With the bag full the prompt is `Bag full (1/1)`
  and E does nothing (the find stays); selling and putting finds on the shelf free space. Swimming: no pick-up. A find ranks above the shop, shelf and wall hints.
- **Selling:** the shop screen (E at the counter in the hut) gets a **Treasure** section on top (only while the bag is not empty): one row per kind with an icon, `x count`, the value and a Sell button (sells one), plus **Sell all** with the total. Coins go to the wallet
  (`sellFind`, `sellEverything` in `game/shop.js`).
- **Trophy shelf:** **inside the shop hut** against the left wall (§7.22; the old outside spot `SHELF_SPOT` is gone, old saves keep their `treasure.shelf` contents). `HUT_INSIDE.shelf` in `world/landmarks.js`: hut-local middle (-3.22, 0.1), front facing into the room, scale 0.9; a child of the hut group (`createShelf(hut.group)`). Solid (a wall segment). `render/shelf.js`: a wooden two-shelf unit
  2.5 m wide (2.25 m after the scale), 1.5 m tall with a pale backboard; the idol, anchor and chest stand on the lower shelf, shell, bottle, coins and compass on the upper one, and the **sunken crown has the place of honour on top of the unit** (its own brass plate on the front of the top cap); eight spots, one per kind, each with a small brass plate. An empty spot shows the kind as a dark see-through silhouette,
  a displayed one its model. Near the shelf (`shelfRange` 1.35 m from the spot 1 m in front of it, `SHELF_DIR`, and only inside the hut) the spot you aim at (`shelf.aim`, the spot whose middle is nearest the view ray, within 0.32 m) decides: a **filled** spot gives `E — take <name>` (`shelfTake`: it moves into the bag and your hand; with the bag full the prompt is `Bag full (x/y)` and nothing moves);
  an **empty** spot, or the shelf in general, gives `E — put <name> on the shelf` (`shelfPutKind`: the aimed kind if you hold it, else the newest kind you carry that is not on display; one per kind, extra copies stay in the bag to sell). The shelf's items are never sold. The shelf stays solid.
- **In hand:** with slot 1 (the hands) out, the right hand holds the find picked up last (`heldFind`, the last bag entry; model scaled to about 7.5 cm, cupped hand pose `cradle`, held still (no turning); a fresh pick-up flies into the hand). Bare hand when the bag is empty.
- **Saving:** `treasure: { finds: [{id, kind, dir}] (loose ones), bag: [kinds], shelf: [kinds], collected: [ids] }`; unknown kinds and bad entries are dropped on load.
- **Treasure net (shop, column "Net"):** three steps bought with coins, each needing the one before: Small net (30 coins, carry 3), Fishing net (80, carry 6), Big net (160, carry 10); the start is bare hands (carry 1). Numbers in `TREASURE.net` (config.js); owned steps are `up.shop.net` (0..3, saved with the shop data; old saves load with 0), `statsFor` gives `netLevel` and `bagMax`. A bag saved with more than the limit simply stays full. Seen on you: a rolled net hangs
  from the belt at the left hip (`legs.setNet`, visible looking down), 0.8x / 1x / 1.3x by step. The shop card uses a drawn net icon.
- **Admin (F3), number keys:** while admin mode is on the number keys toggle layers and never switch the hotbar (`routeNumberKey` in `game/admin.js`): **3** gives 1000 coins and **4** 1000 sand in the workbench bank (`ADMIN_GIFTS`, a short toast each), **5** jumps to dusk (by day) / back to the morning (at night; `adminJump` in `game/daynight.js`), **1** the square grid overlay (on by default), **2** treasure glow (admin only): every generated find nearby (up to 14000), including ones still under water and in the open sea, gets a soft round
  additive glow (one instanced draw, about 0.9 m wide, pulsing gently) in its rarity tier's colour, centred on the find's model, drawn with the depth test off so it shows through terrain, water and walls. Keys with no layer do nothing. The panel lists the layers
  ("1 Grid ✓ · 2 Treasure glow ✗") and the counts of finds, bag and shelf. Outside admin mode only keys 1 to 6 reach the hotbar.

_Big machine, tuning and menu (phase 3, task 1):_ `MACHINE` in `config.js` holds the key price (5000 coins), the bed / grab / fuel-tank ladders (300-2400 / 20-100 / 100-800), the three looks and the driving numbers. The hangar menu has six columns: `barrow`, `machine` (the Machine key, 5000; the id stays `machine` for old saves), the ladders `mbed`, `mgrab`, `mtank` (4 levels each, step 0 comes with the machine, three coin steps) and `mtrack` (Wheels -> Tracks, 4000 coins, turns 1.9 rad/s instead of 1.4; it does not change the look); all locked until the machine is owned, `sanitizeUpgrades` zeroes them without it. `machineStats` also gives `tracks` and `turn`. `machineStats(up)` gives owned / look / bedMax / grab / fuelMax / radius / reach / eye / dropRadius; `statsFor` adds `machine` and `pileMax`. The hourglass pile cap is `max(300, bed size)` once the machine is owned (`tickPile(sand, dt, rate, max)`).

_Machine under a tarp (designer change):_ the machine stands in the hangar from the moment the hangar is unlocked (`ensureParked(m, ms, dir, heading, hangarUnlocked)`, parked when `machineParkedWhen(hangarUnlocked, owned)`; also run when the padlock opens), covered by a canvas tarp (`machineView.setCovered`, `machineStats.covered = !owned`) until the Machine key is bought: covered it is solid but `canEnterMachine` is false (no `E — get in`, no `F — pour fuel`) and its ladders stay locked; buying the key slides the tarp off in 1 s (`tarpPose`), a loaded game with the key shows no tarp at once. Details in `2026-12-11-hangar-machine-design.md`.

_Big machine in the world (phase 3, task 5):_ Buying `machine` (or loading a save that owns it but has it unplaced: `ensureParked`, run from `applyStats`) parks it at `hangarPoint(0, 0)` facing the hangar door (first park fills the tank); its picture and its solid circle (`setMachineObstacle`) follow its state every frame. On foot within 2 m of the cab door (the model's right side) `E — get in`. In the cab (`main.js` `cabFrame`): the hotbar is replaced by the machine bar (`ui/machineBar.js`: bed / grab / fuel), hands and legs are hidden, no throwing or items, and you don't get thirsty (the water meter stands still in the cab and the crane seat). The mouse looks around relative to the heading (yaw +-2.4 rad, pitch +-1.2), the camera sits exactly at the model's cab eye (`cabWorld`), W / S / A / D drive through `driveMachine` (Shift ignored; `No fuel` hint when refused with an empty tank; water and walls just stop it silently) and the machine's circle is off while driving, on when parked, so you cannot walk through a parked machine. `E — get out` puts you at `exitSpot` (door side, else the other side, else behind, each radius + 1 m from the centre, walkable and not inside a solid thing). Passing out in the cab leaves the cab first (machine stays, solid again; bed and fuel unchanged) and then respawns as usual. Saving in the cab writes the player at `exitSpot`, so a reload resumes you standing next to the machine. `input.sample()` also returns `interactHeld` (E is down), for the hold-E actions of the next task.

_Big machine: sucking, the grab and refuelling (phase 3, task 6):_ In the cab within `MACHINE.range` (6 m, measured from the hourglass / cauldron to the machine's edge) a hold of E (0.25 s; `tapHold`) sucks: sand from the pile onto the bed (`suckSand`, 15/s, burns fuel; the hose shows at the pile top) or, at the cauldron (only once it stands), fuel into the tank (`suckFuel`, 5/s, hose `oil`). A shorter tap of E in a range still gets you out; outside the ranges a press does. Hints: `Hold E — suck sand` / `Hold E — suck fuel`, refusals `Bed full` / `No fuel` / `Pile empty` / `Tank full` / `Pot empty` (the machine bar shakes once). Click = crane grab: the ring (the throw marker, radius `dropRadius`) sits where the view ray lands, pulled back to `ms.reach` from the machine's centre, red when `grabBlock` says `build` (deep sea, wall rules); a valid click `startGrab`s (0.1 fuel), the crane animates for `grabTime` and `finishGrab` drops the sand at the spot clicked (the grab keeps going if you climb out); a refused click shakes the bar. On foot within 3 m of the parked machine's edge with fuel in the jerrycan `F — pour fuel` (`pourCan`). The bed never pays in at the workbench.

_Big machine, review fixes (phase 3):_ the cab's crane aim (`cabAim`) marches the view ray from the cab eye far enough for the machine's reach at any eye height (reach + 3 x eye height) and pulls the hit back to `ms.reach` from the machine's centre; no ground hit (level or up) aims at the reach along the view. `driveMachine` keeps the whole circle on land (the centre plus 8 rim points at `ms.radius`, `wetPoints`): a drive or a turn that would put a rim point under water is refused ('deep' / undone); a machine already part-wet may still move if nothing more gets wet and the centre stays dry. `exitSpot` tries the door side, the other side, behind, in front, each only if walkable, not solid and reached from the cab without crossing a wall (`clearWalk`); with none, getting out is refused with the hint `Can't get out here`. `E — get in` also needs a clear walk from you to the door point. Next to the parked machine E follows the hint order (a find, the shelf or the cauldron come before the cab door). Holding E to suck stops the machine driving (fuel burns once); the autosave while sucking is one save when the suck stops. Every load starts on foot (a load while in the cab leaves it first).

_Crane bench, get in from any side (designer change, 2026-12-15, part A):_ the hangar has a second station, the **crane bench** (`CRANEBENCH` in `landmarks.js`: a long bench against the left wall, hangar-local x -5.8, z -2.2, with a crane arm and an engine on it; solid via a segment in `hangarObstacles`; `E` within `CRANEBENCH_RANGE` 1.3 m of the spot in front of it opens `STATIONS.cranebench`, and it wins over `E — get in` where the two ranges overlap). Four coin ladders, `noStats`, `machineLocked`, sanitized to 0 without the key and clamped 0..3: `mreach` (6/9/13/18 m), `mspeed` (grab time 1/0.7/0.5/0.35 s), `mengine` (11/13/15/17 m/s, reverse = speed x 5/11) and `msuck` (15/25/40/60 sand/s, fuel suction = suction x 5/15); numbers in `MACHINE` (`reach`, `crane`, `engine`, `suck`, `costs`). `machineStats` gains `reach` (no longer from the look), `grabTime`, `speed`, `reverse`, `suckRate`, `fuelRate`; the look sums seven ladders with `lookAt` [5, 11]. `driveMachine`, `suckSand`, `suckFuel`, `startGrab` and the grab animation (main.js) read the stats and fall back to the `MACHINE` constants when a field is missing. `E — get in` works within `ENTER_RANGE` (1.5 m) of the machine circle's edge from any side when `clearWalk` to its centre is free (`canEnter`, `game/machine.js`); the tarp rule stays. The hangar roof no longer leaves a slit: a wedge on each side wall top fills the gap up to 0.04 m under the vault. The crane seat (part B) follows.

> **Designer change 2026-12-18:** the sand you carry rides in a bag at your hip and your hand is empty while you walk (slot 1). Click dips the right hand into the bag (about 0.18 s), then throws as before; the hose can now be taken with sand carried (no more 'hand full'). Tools (shovel, bucket) still hold their sand in the hand.

## Designer change 2026-12-26: third-person truck, crane from the driver's seat, hoses return
This replaces the crane seat (and its entry spot) and the hose leash described above.
- **Chase camera** (`game/truckcam.js`): 9–12 m behind and 5.8–7 m up by truck look, heading eased, mouse orbits (pitch clamped), recentres after 1 s of driving with the mouse at rest, never below ground / sea + 1 m, kept inside the hangar. **C** switches to the cab view (mirrors, dashboard radar); remembered in the settings (`truckCam`). Third person shows the radar as a HUD disc.
- **Crane mode:** **Q** in the truck (machine owned; not while a grab runs). Controls as in the old crane seat; the truck does not drive; the camera looks past the crane at the ring; **E** gets out. The ladder and seat stay on the model as decoration.
- **Arm home:** any throttle outside crane mode eases the arm, swing, boom and grab to the parked pose in about 1 s.
- **Hoses:** `Hose too short` from 1 m short of the length; more than 2 m past it, or on getting into the truck, the hose runs back onto its reel with the toast `Hose back on the reel`.

## Designer change 2026-12-26: seven rings, ring edges in the sea, harmless water, any depth
- **Rings:** Shallows, Deep water, Very deep, The Abyss, The Trench, The Deep Plain, The Far Sea; goals 1500 / 6000 / 20 000 / 50 000 / 120 000 / 300 000 m² of land; outer edges 150 / 310 / 500 / 800 / 1300 / 2100 m (`RING_ANGLES`), the last ring is the rest of the planet. "Finish <ring>" offers only the next goal. The ferry still opens with The Abyss. Night crabs keep their own size bands (700 / 1570 / 2440 m).
- **Sea colour:** greener inside the open rings, a pale animated band about 2 m wide on their edge, darker blue beyond.
- **Building:** sand builds at any depth inside the open rings (the old 1.5 m limit is gone); refused in closed rings (`Ring locked`), at a wet wall (`Drain the wall first`) and over the whirlpool's pit. The lair atoll is never ring-locked.
- **Water:** no health cost. The sea grab is the danger; a short stand in the shallows (under 2 s) pauses its count.
- **Truck view:** palms within about 4 m of the line from the camera to the truck are not drawn.

(This replaces the 1.5 m build limit, the swim / shallow damage and the ring counts said earlier in this document.)

**Loading screen (designer change 2026-12-27).** Replaces the flipping hourglass: deep space with twinkling stars; on the right the ocean planet, partly off screen (sand island with a green patch near the top, drifting clouds, atmosphere glow, shadowed side); on the left the player's spaceship facing it, bobbing, with a flickering flame and a faint dotted path; title "Sandbound", "Loading…" and a shimmer bar at the bottom. Portrait screens: planet top right, ship lower left. Inline HTML/CSS/SVG in `index.html` (only transform / opacity animate); `?holdLoading` keeps it up; still under reduced motion.
