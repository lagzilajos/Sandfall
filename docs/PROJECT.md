# Sandfall — project overview

A compact picture of the whole project: what the game is, where it stands, what's next, how we work, and every file.
For the full design with all details see `docs/superpowers/specs/2026-12-03-sand-planet-design.md`.

## 1. The game in one paragraph
A first-person browser game on a small planet that is almost all ocean. You wake on a tropical island at the north
pole next to a giant hourglass whose bottom is broken; sand drips out endlessly. You scoop sand, throw it into the
sea, and the sea floor rises until it becomes land you can walk on. The goal is to turn the **whole planet into land**.
It should feel **relaxing but fun**: calm building by day, a bit of action at night, steady upgrades, several hours
long, ending with a boss fight and filling the last patch of ocean. Style: bright, colourful, simple low-poly 3D.

## 2. Where we are now (all pushed to `main` and the dev branch)
**Playable today**
- **The planet:**
  - A round planet, 1 km radius. The horizon curves, and you can walk all the way round.
  - Grid of 6 × 1280² cells, about 1.2 m each. The terrain is drawn in chunks, with things behind you or past the horizon skipped.
  - The home island has the hourglass, a fresh-water pond, palm trees and a small work yard (the shop hut with the workbench against its front wall, and the evaporator, just ahead of where you wake up).
- **Sand loop:**
  - The hourglass drips into a pile: 2 sand per 15 s at the start.
  - E scoops sand (when you're near the pile). Click throws it up to 3.5 m ahead, and a ring shows where it lands.
  - Sand raises the sea floor until it becomes beach (it never piles into hills).
- **Moving:**
  - Walk, run and jump.
  - You can wade only right next to land (deeper water stops you and you slide along its edge), and you can jump over small ponds.
  - Palms, pillars and the bench are solid.
- **Thirst:**
  - A water bar drains in the sun: faster on thrown sand and further from home, at half speed on the island's grass, and not at all in the hourglass's shade or inside the hut and the hangar.
  - Hold click with the mug out to drink, a slurp at a time. E at the pond refills the mug.
  - If the bar runs out you pass out and wake at home, losing the sand you were carrying and a quarter of your coins (shown under the faint message, e.g. "−12 coins").
- **Falling in and swimming:**
  - Walking still slides along deep water (no accidental falls). Jump and come down over deep water and you land in it and swim.
  - Shallow water (deeper than wading depth, under 1.2 m): you stand on the sea floor, normal eye height, 2.2 m/s, no jumping, hands stay usable; health drains slowly (a full bar lasts 30 s). Walk out onto land, or on into deeper water to swim. Walking from land into it is still blocked: you jump in.
  - Swimming: 2 m/s (Shift 2.8), camera just above the water and bobbing gently, no jumping, hands lowered out of view; no scooping, throwing, drinking or depositing.
  - You climb out by swimming onto walkable ground.
  - A red health bar (heart icon) appears above the water bar when hurt; deep water drains it (a full bar lasts 10 s) and it refills fast on land. Red vignette when low, blue-green tint while swimming.
  - At 0 health you pass out ("You were dragged under…") and wake at home, losing carried sand and 25% of your coins. Thirst keeps draining while you swim.
- **Hands and hotbar:**
  - First-person hands, holding one thing at a time: slot 1 hands, slot 2 mug, slot 3 sand tool (locked until you make one), slot 4 the sandbag wall (locked until you buy it), slot 5 the bailing scoop (a big grey tin jug with a handle and a pouring lip; unlocked with the wall) until you own the hand pump, then the pump while you carry it (only the pump in your hand, by its handle, its sack hanging on it) and, once it stands on the wall, your free hand (every pump; a placed motor needs no hand) (the scoop is gone once the pump replaces bailing), slot 6 the fuel can, a red jerrycan (padlock until you own the motor pump, carried or placed; its fuel is the amber bar on the slot). The carry limit follows what you hold: the sand tool only its own capacity (a sack doesn't add to it), your bare hands at most 5 (the sack's 20 once you own it). Once you own the sand sack it is its own store: sand in it stays when you switch to the mug/wall/pump (it keeps hanging in the left hand; hidden while the two-handed shovel is out), and the tool has its own separate load. The cupped pair of hands shows only while you carry sand; otherwise one relaxed hand.
  - Animations for scooping, throwing, drinking and filling the mug.
  - The hotbar uses drawn icons, centred on screen, with the sand carry counter ("5 / 8") on its left and the treasure counter (a chest, finds in the bag / net size) on its right.
- **Workbench (skill tree):**
  - Menus (workbench, wall bench, closet, shop) update live: numbers and the can't-afford colouring change in place while they are open; two-part prices (coins + sand) colour the missing part. F near the hourglass puts held sand back on the pile (`F — put sand back`, all of it; over the 300 cap the pile just stops growing). Boots also add a swim bonus (+6 / +12 / +18%).
  - F puts the sand you're holding into the bench; E opens the upgrade screen. Its columns: Hourglass crack, Sand tools, Mug, Wall (only the Sandbag wall). Below the columns sits a small buy row for the **Hut key** (key icon, 60 sand, Buy button; greyed "need 60" when short); once bought (or the hut is open) the row disappears.
  - Inside the shop hut two more stations: the **closet** pays from the **sand bank**, the **wall bench** takes **coins** (F still only works at the outside workbench): the **wall bench** (`E — wall bench`; the Stone wall (150 coins), Metal wall (500) and Giant octagon (1500) are bought here with coins; its header shows coins and sand) and the **closet** (`E — closet`, its doors swing open; the **Boots** ladder moved here, plus a **Suit** column: Light suit 40 sand and Desert suit 120 sand (designer change 2026-12-16; they were first named Wetsuit / Diving suit): you dry out slower in the heat (`thirstMult` 0.7 / 0.45 multiplies the thirst drain in `tickSurvival`; water damage and swimming unchanged); your cuff turns pale cotton with a white band / khaki with a brown leather strap). Old saves keep their boots and wall levels.
  - Upgrades are paid with that sand for now. Every upgrade shows on your character (the boots on your legs when you look down).
  - See §4 for the ladders.
- **The wall (money loop, slice A):**
  - The workbench sells a **Sandbag wall** for 20 sand (the better walls are for the wall bench inside the hut, for coins). Slot 4 holds it; a green or red ghost octagon shows where it can go; click places it in the sea, touching your land.
  - It stands 0.6 m above the sea, its top is a path you can walk on. Picking it up (E near it) lets the sea back in.
  - Thrown sand only builds in water shallower than 1.5 m (the ring turns red deeper than that); inside a drained wall you can always build, but while any water is still in the wall no sand goes in it or on it (pump it dry first). Aim into (or at the top of) a drained wall and the ring becomes an octagon matching its inside: thrown sand then goes only inside, lowest spots first, keeping the shape. Pick the wall up and the ring of ground under it becomes sand where the inside was filled, so the filled shape stays whole.
  - Every wall has a **ladder** (wood on sandbag/stone, steel on metal/giant) on the inner face of its island-side wall (a side that is island is skipped): in the pit, close to it and facing it, W climbs up it (2 m/s, gravity off, W released holds you) and steps you onto the wall top; S climbs down (also from the wall top at the ladder), Space or looking away and moving lets go. Geometry helpers `ladderEdge` / `ladderSpot` / `nearLadder` in `game/wall.js`, the climb in `player/controller.js`, the mesh in `render/wall.js`. Spec §7.16.
  - The wall comes with a **bailing scoop** (slot 5): E at the water inside scoops 4 sips of **seawater** (the mug is fresh water only). The water inside drops (40 sips near the shore, more the deeper the wall stands: 2x at 1 m, 6x at 3 m), and when it's empty you can walk down onto the dry seabed. The wall can only be picked up once all the water is out, the inside has been filled up with sand (no cell below sea level) and no pump stands on it.
- **The evaporator and money (money loop, slice B):**
  - A brick evaporator with a boiling tank and a chimney stands in the work yard on the home island (25 m from the hourglass). It is solid.
  - F near it (or its funnel-shaped hopper) with the scoop out pours it all in (only what fits goes in).
  - At the start the tank holds 30 sips, boils 0.5 sips/s and each sip pays 1 coin; the shop's furnace ladders improve all three (and change how it looks). Steam puffs from the chimney and the fire glows while it boils; it keeps boiling in the menus and while the game is closed (up to 12 h).
  - A coin counter (top right) appears once you have used it. A floating "12 / 30" shows the tank level when you're near, and a glass sight gauge on the furnace shows it from a distance.
  - The shop's **Water tank** (4th furnace ladder, 4 steps: 100 / 200 / 400 / 800 sips, none to start) stands beside the furnace, piped into the pot with its own gauge: it tops the pot up by itself (10 sips/s), pouring overflows into it (or pour straight into it with F), and a full one keeps boiling while the game is closed.
- **The shop and the hand pump (money loop, slice C):**
  - The shop is inside a small wooden hut in the work yard on the home island (21 m from the hourglass); the workbench stands against its front wall beside the door. The hut's door is **chained and padlocked** until you buy the **Hut key** at the workbench (60 sand, its own node) and press E at the door (`E — unlock`; the key goes in, the chains fall, the door swings open, for good). Walk in and press E at the counter inside to open the shop (E / Esc closes). Old saves that already bought something in the shop start with the hut open.
  - It sells, for coins, the Shovel (40), Sand sack (90), Bucket (180) and Big sack (400, holds 30), in that order after the workbench's Toy shovel, and the pump ladder: Hand pump (50, needs the wall), Foot pump (120), Motor pump (320), Double motor pump (750), Giant pump (1800).
  - The shop's **Hangar** row sells the **Hangar key** (2500 coins + 500 banked sand, once; the card shows Owned after). You carry it (it rests in your hand) and use it at the hangar's padlock, where it is used up. Old saves have no key and the hangar locked.
  - The **hangar** is a large grey-blue corrugated-metal building with a barrel-vault roof on the far side of the island from the shop hut (27 m from the hourglass, its 8.4 m wide roller door facing the sea). Its door is **chained and padlocked** until you carry the Hangar key: at the door `E — unlock` (`Locked` without the key); the key goes in, the chains fall and the roller door rolls up, for good. It has solid collision walls (you walk in only through the open door). At the work counter at the back, `E — open the hangar` opens the hangar menu (coins): it sells the **wheelbarrow** (1500 coins, only after the shop's Big sack; before that its card shows `Locked`). Held in slot 3 it replaces the bucket: carries 60, tips all 60 in one click in a 4 m circle, and slows your walk to 80% while it is out on land.
  - The shop's **Furnace** column has three ladders of 5 steps (pot size, fire speed, coins per sip) and a 4-step **Water tank** ladder, each step costs coins and banked sand.
  - The hand pump is a real device: with it out a ghost shows on the wall top, click places it. Hold click next to it (slot 5 = your free hand) and the handle pumps 2.5 sips/s into its canvas sack (20 sips); E picks it up with the sack; F at the evaporator dumps the sack.
  - **Pump ladder:** each pump replaces the one before it (swapped in place if it stands on the wall; the sack's water stays). The **Foot pump** (5 sips/s, sack 40, a whole wall in one trip) is worked by holding click: a hinged pedal and a rubber bellows. The **Motor pump** (8 sips/s, sack 80) runs by itself and **burns fuel** from the cauldron: F (or click, with slot 5 = the fuel can once it stands) next to it pours fuel from your can into its tank (10 fuel, 1 fuel per 16 sips; E at the cauldron with the pump still in your hands fills its tank straight from the pot), it stops when the sack is full, the wall is dry or the fuel is out, E picks it up. The **Double motor pump** (16 sips/s, sack 160, fuel tank 20 = 1 fuel/s) has two engines, two exhausts that smoke and two hoses; it drains a wall in about 2.5 s. The **Giant pump** (40 sips/s, sack 400, fuel tank 40, 1800 coins) looks like the double motor pump and drains a giant octagon's 191 sips in about 5 s. See spec §7.20.
  - **Fuel cauldron:** a black iron cauldron on a small fire at the back of the work yard. F pours in 5 sand + 1 mug sip of water + 5 sips of seawater (only what is missing), hold click to stir for 3 s, E fills your fuel can (max 10; shown as the amber bar and number on slot 6). Four shop upgrades (coins + banked sand) improve it: bigger pot (10 → 80 fuel a batch, the model grows), better recipe (sand and seawater per 10 fuel 5 → 2, drinking water 1 → 0.5, poured in whole sips), bigger can (10 → 80) and a self-stirring paddle (a crank beside the pot; it stirs by itself, also while you are away). The cauldron only appears (model, solid circle, prompts, shop section) once you own the motor pump. Spec §7.21.
- **Menus and saving:**
  - Title menu (Continue / New game) and pause menu.
  - Saves automatically every 30 s, when you pause and when you close the tab. Old saves are converted when they load.
- **Treasure and the trophy shelf (§7.19):**
  - Treasure lies on the whole seabed from the start (never on natural land): shell, bottle with a note, old coins, compass, anchor, treasure chest, golden idol and, only in water about 2.4 m deep or more (roughly 500 m out), the legendary sunken crown (600 coins, about one per 20 drained walls); more and better the deeper the water (a wall-sized patch averages about 0.4 finds at 0.5 m, 2 at 1.4 m, 2.65 at 3 m+). It is generated around you as you walk, the same every time. You only see a find once it is uncovered: inside your wall it fades in over the last half metre of water as you pump and can be picked up once the water is below it; under shallow water (up to 1.2 m, open sea or a wall still holding water) a find shows only faintly (no glint, cannot be picked up); deeper it stays hidden. Finds glint with a white star on their middle; picked-up ones never come back.
  - E at a find picks it up into your treasure bag ("E — pick up Compass", a floating "+ Compass (1/3)"). You carry 1 find at first ("Bag full (1/1)"); the shop's Net column sells Small net (30 coins, carry 3), Fishing net (80, 6) and Big net (160, 10), and a rolled net hangs on your belt. The shop has a Treasure section: Sell each kind (5 to 250 coins) or Sell all.
  - A wooden trophy shelf inside the shop hut (left wall) has a spot for each of the eight kinds (the crown has the place of honour on top) (a dark silhouette while empty). Aim at a filled spot: E takes it back into your bag and hand; aim at an empty spot: E puts the find you carry (a kind not yet on display) on the shelf. With slot 1 out your right hand holds the find you picked up last.
- **Treasure radar (hangar, 4 steps):** bought in the hangar menu's Radar column (needs the machine key; 800 coins, then 1500 / 4000 / 10000 for the range 15 → 30 → 60 → 120 m). It exists only in the machine: a small console in the cab on the driver's right (all three looks) with a round screen turned and tilted towards the driver's eye, out of the forward view and readable looking right / down-right (machine in the middle, the machine's heading = up, sweep line, range rings with their metres, one dot per find, the 25 most valuable within range, coloured by coin value; the best find in range has its value beside it). Only drawn and updated (about 10 times a second) while you sit in the cab, not in the crane seat or on foot; no handheld device. Finds already collected never show. Old saves with a shop radar: the step moves to the hangar radar once the machine key is owned. Spec §7.23.
- **Admin view (F3):** colours the ground green (walk), blue (wade), yellow (almost land) or red (water), with the numbers. The number keys toggle layers while it is on: 1 grid, 2 treasure glow (a coloured halo on every nearby find, by rarity, through the ground and water; admin only); 3 / 4 give 1000 coins / sand; 5 jumps to dusk (by day) or back to the morning (at night).

- **Title menu and loading screen:**
  - The title menu has a painted island picture behind it (not the live game).
  - While the world builds, a loading screen shows an hourglass whose sand runs through, then flips over.

## 3. The plan (in order)
1. ✅ Stage 1 core, part 1 / 1b fixes, part 2 (hands and hotbar), part 5 (workbench and skill tree) with the follow-up polish.
2. ✅ Title menu and loading screen.
3. ✅ **Part 4 — Water:** falling in, swimming, health and damage, climbing out, splash (all done).
   - Still to come, with the monsters: a monster grabs you and pulls you under if you stay in too long.
4. **Money loop:** (slice A, the sandbag wall, placing it, scooping with the mug and walking on the drained seabed, is ✅ done; slice B, the evaporator and money, is ✅ done; slice C, the shop (sand tools) and the hand pump, is ✅ done; next: treasure and the shelf, then more pumps, wall and evaporator upgrades and the suit)
   - Place an **octagonal wall** in the water touching your land.
   - **Pump** the water out: mug → hand pump (✅) → foot pump (✅) → motor pump (✅, burns cauldron fuel) → double motor pump (✅, two engines, two hoses) → giant pump (✅).
   - The **evaporator** on the island boils the water into **steam**, and steam sells for **money**.
   - The drained seabed holds **treasure**: sell it or keep it on the trophy **shelf**.
   - Fill the hole with sand, then pick the wall up and reuse it.
   - A **shop** sells, for money: the shovel, sand sack and bucket (next on the tool ladder), then the wheelbarrow and the **big machine** (the drivable sand truck; designer change 2026-12-16: the sand cannon is dropped). It also sells the suit ladder (T-shirt → sun hat → cooling vest → desert suit → canteen belt → water tank on your back), wall upgrades (sandbags → stone → metal → giant) and evaporator upgrades.
   - The wall is in hotbar slot 4 and the pump in slot 5; the fuel can is slot 6 (from the motor pump); the sand gun is slot 7 (bought at the gun shop).
5. **Stations and rings:** (the meter, the rings and the water stations are ✅ done)
   - A **planet meter** (top centre) counts the land you have made (m²) toward ring goals (designer change 2026-12-16: ring goals, not the real planet percent, because the planet is huge): 1500 / 6000 / 20000 m² open Deep water, Very deep and The Abyss. Rings never close again. A locked ring stops only one thing: you can't place a wall in it (the ghost goes red, `Ring locked`); swimming and driving there are fine. A toast says `Deep water is open!`.
   - Filling it unlocks the rings (shallows → deep → very deep → the Abyss).
   - Each open ring shows outlines where **water stations** can go ✅ (designer change 2026-12-16: a station only **refills your mug**, no shade / respawn / machine tank): 6 / 4 / 3 / 2 fixed spots per ring (`WATER_STATIONS.spots`), `E` within 4 m builds a barrel for 60 / 150 / 300 / 600 sand from the bank (the 2.6 m disc round it becomes beach-height land and counts toward the planet meter), `E` fills the mug, `F` upgrades with coins (Water barrel 6 sips / 20 s → Water station 300 coins, 20 sips / 8 s → Big station 1200 coins, 60 sips / 3 s). They refill offline (max 12 h). Save key `stations` (`{ built: { r0_1: { lvl, water } }, at }`).
6. ✅ **Night and monsters:** (the day/night cycle, the night crabs and the sand gun are all done)
   - ✅ **Day/night cycle** (designer choices 2026-12-16): 10 min day + 3 min night (`DAYNIGHT` in `config.js`: `day 600, night 180, fade 25`; dusk and dawn are 25 s blends at the ends of the night), a new game starts in the morning. The sun crosses the sky (it sets half way through the dusk), a pale moon, a star field, dark navy sky / fog / sea and blue-tinted weak light at night, warm orange at dusk and dawn; the evaporator's fire, the hut and hangar windows, the station pillars and the machine's headlamps glow at night; a sun / moon icon with a countdown (`Night in 3:20` / `Dawn in 1:05`) sits next to the planet meter. The clock (`game/daynight.js`: `isNight(clock)`, `nightFactor(clock)` 0 day .. 1 night) runs only while playing, is saved (`clock`, old saves: morning) and stops while the game is closed. Admin key 5 jumps to dusk / back to the morning. No thirst at night (designer change 2026-12-17: the thirst drain × `1 - nightFactor`). Spec §7.9.
   - ✅ **Night crabs** (designer choices 2026-12-16; `CRABS` in `config.js`, logic `game/crabs.js`, pictures `render/crabs.js`): at night (not at dawn) one crab comes out of the sea every 15 s (the first 4 s into the night), 60–110 m from you, at most 4 / 5 / 6 / 7 alive by the ring you are in; its tier is the ring it spawns in (small hp 3 · 1.6 m/s, medium 6 · 2.0, big spiky 12 · 2.2, huge 20 · 2.4). It walks (sliding round palms, the hut and walls) to the nearest **player-made land** within 120 m, stands at the shore and washes for 4 s, then turns a **2 m circle of player sand** back to seabed (once per crab; the planet meter drops, its open rings never close), walks out and vanishes once it is under water and 20 m from land. With no player land it only roams the home island's shore (never washes natural land). Never washed: the inside of a placed wall, a 3.6 m circle round built water stations. **Bubbles** (designer change 2026-12-16): within 8 m of you a crab stops and shoots a slow bubble every 2 s (6 m/s, straight, lives 2.5 s); a hit takes 12 health, pauses health regen for 3 s and at 0 you pass out (faint cause `'crab'`, "The crabs got you"); safe in the machine's cab / crane seat and inside the hut / hangar; a red edge flash on a hit. At dawn every crab walks back to sea; crabs are not saved. `hitCrab(crabs, crab, dmg, push, from)` / `nearestCrab` are the sand gun's API (a hit flashes the crab white; at hp 0 it tips over). Test helpers: `__debug.crabs`, `spawnCrab`, `hitCrab`.
   - ✅ **Sand gun** (designer choices 2026-12-16; `GUN` in `config.js`, logic `game/gun.js`, balls `render/gunBalls.js`, model in `render/hands.js`): bought at the **gun shop** (designer 2026-12-17: moved out of the shop counter into its own kiosk, `GUNSHOP` in `world/landmarks.js`, `render/gunshop.js`, E within `GUNSHOP_RANGE` 1.4 m of its counter; `GUN_SHOP_ITEMS` in `game/shop.js`; the shop screen runs in `'gun'` mode) (200 coins, halved 2026-12-17) with five mod ladders (magazine 6 → 24, scope 1.5x / 2.5x, accuracy 4° → 0.3° (4 steps), fire rate 0.6 → 0.25 s, power; the Burst mod was removed 2026-12-17 and old saves are refunded 800 / 3300 coins once); slot 7 (key 7); a ball is one sand; **R** reloads from the sand you carry or, near the hourglass, from the pile; a click fires sand balls (50 m/s, gravity 4.9 so they fly flat, 3 s; designer 2026-12-17) that hurt crabs (1 damage, 1.5 m push) and puff on the ground or sea; hold the right mouse button with the scope to zoom. The gun is held like a rifle at the shoulder (`gunPose` in `render/hands.js`: stock behind the grip, left hand under the handguard); the model (`buildGun`) is a sand AR-style rifle with a clear curved magazine whose sand level is the ammo (designer 2026-12-17). **Punching** (designer 2026-12-17, `PUNCH` in `config.js`, `game/punch.js`): bare hands with no sand, a click with a crab within 1.8 m / 45° hits it (`hitCrab` dmg 1, push 2.5 m, cooldown 0.5 s; not swimming or in the cab); `hands.punch()` plays the jab. Saved: `up.shop.gun` and `gun: { ammo }`. Test helpers: `__debug.gun`, `gunBalls`, `hands.gunPose`.
   - A day/night cycle. At night, monsters climb out of the sea and each washes away only a **small patch** of land.
   - They get tougher in rings further out.
   - You fight them with the **sand gun**, which has mods: magazine, scope, accuracy, fire rate, power (more damage and a faster, flatter ball: 1/2/3/4 dmg, 50/65/85/110 m/s; 400/1200/3000). The scope shows a full rifle-scope picture (HUD overlay in `ui/hud.js`) when fully zoomed; designer change 2026-12-17.
7. **Boss and ending:** beat the giant sea monster in the Abyss, fill its lair, and the whole planet is land.
8. **Graphics pass** (kept for the end, designer's choice): nicer water, sky, lighting and models.

**Rules that must hold:**
- Monsters never wipe out big areas.
- No lag as the land grows (culling, chunks, about 60 fps target).
- There's always an upgrade within reach.
- The tool ladder is long, so you don't get the truck early.
- The hourglass is the only sand source.

## 4. Upgrade ladders (current numbers, all in `src/game/upgrades.js`)
| Ladder | Steps | Cost (sand) |
|---|---|---|
| Hourglass crack | 8 → 24 → 48 → 90 → 150 → 240 → 360 → 600 sand/min (designer change 2026-12-18: faster steps plus Shattered glass and Sand geyser; the hole and stream grow) | 4, 12, 30, 70, 150, 300, 600 |
| Machine key ("Truck key": designer change 2026-12-17, a small key row at the bottom of the hangar menu, not a column; hangar only, not in the shop) (hangar counter; the big machine stands in the hangar under a tarp from the moment it opens, the key rolls the tarp up) | 5000 coins; then bed 300 to 2400, grab 20 / 35 / 60 then the **Pour pipe** (instead of the jaws: hold click, sand pours from the bed at `MACHINE.pourRate` 30/s x crane speed), fuel tank 100 to 800 (3 coin steps each); at the **crane bench** (second hangar station, coins, locked without the key): arm reach 6/9/13/18 m, crane speed 1/0.7/0.5/0.35 s (grab time; designer change 2026-12-18: the arm / swing / boom / cable moves are ~40% slower and this ladder speeds them at most ×1.45), engine 11/13/15/17 m/s, suction 15/25/40/60 sand/s and **Water suction** (`mwsuck`, the hose's sips/s) 8/14/22/35 (2000/6000/15000, 1500/5000/12000, 2000/6000/15000, 1500/5000/12000, 1500/5000/12000); the look counts seven ladders (not the water ones) (medium from 5 steps, giant from 11) and no longer sets the reach; Tracks (4000 coins, separate upgrade: wheels become crawler tracks on every look, turns faster); the hourglass pile cap rises with the bed | see `MACHINE` in config |
| Wheelbarrow (hangar counter) | No wheelbarrow → Wheelbarrow (carries 60, tips 60 in 4 m, walk at 80%), needs the Big sack | 1500 coins |
| Sand tools | One hand (carry 2, throw 1) → Both hands (4, 2) → Work gloves (5, 3) → Spoon (6, 4) → Toy shovel (8, 5); then in the money shop: Shovel (10, 8) → Sand sack (20, 8) → Bucket (24, 12) → Big sack (sack 30, bucket stats) | 3, 6, 12, 25 sand; then 40, 90, 180, 400 coins |
| Boots (sold at the closet in the hut) | wade 0.6 → 1.2 → 2 → 3 m out; you see them on your legs when you look down: bare feet → sandals → rubber boots → waders | 5, 18, 45 |
| Mug | small mug 3 → big mug 4 → water bottle 6 → canteen 8 sips | 5, 16, 40 |
| Net | bare hands (carry 1 find) → Small net (3) → Fishing net (6) → Big net (10) | 30, 80, 160 coins (shop) |
| Pump | bailing scoop (slot 5, free with the wall) → placed hand pump (2.5 sips/s, sack 20, needs the wall) → foot pump (5, sack 40) → motor pump (8, sack 80, burns fuel, tank 10) → double motor pump (16, sack 160, tank 20) → giant pump (40, sack 400, tank 40) | 50 / 120 / 320 / 750 / 1800 coins (shop) |
| Furnace: pot size | tank 30 → 45 → 60 → 90 → 120 → 160 sips | 60/10, 150/25, 350/50, 800/90, 1800/150 (coins/sand) |
| Furnace: fire speed | 0.5 → 0.8 → 1.2 → 1.8 → 2.6 → 3.5 sips/s | same prices |
| Cauldron: bigger pot | fuel per batch 10 → 20 → 40 → 80 (drink, sea scale) | 150/20, 400/50, 1000/100 |
| Cauldron: better recipe | sand and sea per 10 fuel 5 → 4 → 3 → 2, drink 1 → .75 → .5 → .5 | 120/15, 300/40, 700/80 |
| Cauldron: bigger can | 10 → 20 → 40 → 80 fuel | 80/10, 200/30, 500/60 |
| Cauldron: self-stirring paddle | stirs by itself once everything is in | 250/40 |
| Furnace: coins per sip | 1 → 1.5 → 2 → 3 → 4 → 6 | same prices |
| Furnace: water tank | none → 100 → 200 → 400 → 800 sips in a reserve tank (feeds the pot 10 sips/s) | 100/15, 250/35, 600/70, 1400/120 |
| Machine water tank (hangar, Water tank column, locked without the machine key) | none → 100 → 200 → 400 sips of seawater in a horizontal cylinder tank across the truck's tail (designer change 2026-12-18), filled through the hose reel on foot (the hose is 10 / 15 / 22 m long, `MACHINE.hose`), poured into the evaporator / the fuel cauldron with the water hose on foot (hold click, designer change 2026-12-18) | 1200 / 3000 / 7000 coins |
| Treasure radar (hangar, Radar column, locked without the machine key) | no radar → Radar 15 m → 30 m → 60 m → 120 m | 800 / 1500 / 4000 / 10000 coins |
| Hut key (buy row, not a column) | no key → Hut key (opens the shop hut's chained door; gates nothing else) | 60 sand |
| Wall | none → sandbag wall (octagon 3.2 m, holds 40 sips in shallow water, more when deeper); stone (150 coins, 4 m, 62 sips, max depth 3 m), metal (500 coins, 5 m, 98, 5 m) and giant octagon (1500 coins, 7 m, 191, 8 m) at the wall bench; a wall can't be placed where the inside is deeper than its max depth (sandbag 1.5 m) | 20 sand, then coins |

## 5. Controls
| Key | Action |
|---|---|
| W A S D / Shift / Space / mouse | move, run, jump (wade if you land in shallow water, swim if it is deep), look |
| 1 / 2 / 3 / 4 / 5 / 6 or wheel | hands / mug / sand tool / wall / bailing scoop (once you own the hand pump: the pump, then your free hand) / fuel can (once you own the motor pump) |
| E | scoop sand at the hourglass · fill the mug at the pond · open the workbench · open the shop at the counter inside the hut · at the chained hut door: unlock it with the Hut key (`Locked` without it) · scoop seawater from inside the wall (bailing scoop out) · pick up the placed pump · pick up the wall once empty and filled with sand (any slot, within 3 m; below the more specific actions) · pick up a find on the drained seabed · put new finds on the trophy shelf (inside the hut) · open the wall bench / the closet inside the hut · bare hands, no sand in them, at seawater: cup 1 sip (`game/handwater.js`) · at the fuel cauldron (only once you own the motor pump): fill your fuel can |
| F | put the sand you hold into the workbench · pour the scoop into the evaporator or its hopper (the overflow goes into the water tank, or pour at the tank itself) · empty the carried pump's sack into it · at the fuel cauldron: pour in what the batch lacks (sand, a mug sip, seawater from your cupped hands / the scoop / the pump) · next to a placed motor pump: pour in fuel from your can (also a click with the fuel can out) |
| Click | throw sand · hold at a full cauldron to stir · hold to drink (mug out) · place the wall (wall out, green ghost) · place the hand pump (pump out, ghost on the wall top) · hold next to a placed pump to pump |
| F3 | admin view (then 1 = grid, 2 = treasure glow, 3 / 4 = +1000 coins / sand, 5 = jump to dusk / back to morning) |
| Esc | pause (the whole world freezes) · continue with a click anywhere, Enter or Space |

## 6. How we work
- **The designer** plays each part and steers.
- **Opus** (main session) writes the plan and the brief for each task, advises, steps in on repeat errors, and gives the final sign-off (reviews the diff and the screenshots, runs the checks).
- **Sonnet** subagents write the code. **Haiku** subagents search and check in parallel.
- **Checks before every commit:**
  - `npx vitest run` (350 tests)
  - `npx vite build`
  - `node scripts/perf-check.mjs` (PASS)
  - Playwright screenshots of what changed
- Finished work is pushed to both `main` and `claude/affectionate-hypatia-u8t6a6`. The same rules are in `CLAUDE.md`.

## 7. Every file
**Root:**
- `index.html`: the page, including the loading screen.
- `package.json`: the package manifest (sandfall 0.1.0, npm scripts).
- `vite.config.js`: build and test config.
- `README.md`: how to run, the controls.
- `CLAUDE.md`: the way of working.
- `.gitignore`: ignores node_modules, dist, scratch and .superpowers.

**`src/`** (about 2,700 lines)
| File | What it does |
|---|---|
| `boot.js` | Shows the loading screen, then loads the game |
| `main.js` | Wires everything together: world, rendering, player, UI, save, the frame loop |
| `game/stations.js` | Water stations: the fixed spots per ring (`SPOTS`, `visibleSpots`, `nearestSpot`), build (sand from the bank, raises the disc), upgrade (coins), refill over time and offline (`tickStations`, `catchUp`), `fillMug`, the prompts, save / load (`stationsToSave` / `stationsFromSave`) |
| `render/stations.js` | The glowing outline (dashed ring and light pillar, one draw call) and the three models (barrel, water station, big station), merged meshes built lazily for open rings and hidden beyond 400 m, with a gauge bar for the water level |
| `game/crabs.js` | Night crabs (pure): spawning by night / ring, walking to the nearest player land (`findTarget`), washing one 2 m patch (`washPatch`, protected spots), the shoot-bubbles rule and damage, dawn despawn, `hitCrab` / `nearestCrab` for the sand gun |
| `game/gun.js` | The sand gun (pure): what you own (`gunStats`), the magazine and `reload` (carry, then the pile), `fire` / `fireBlock` (rate, ammo, cab, swimming), the spread cone (`shotDirs`), the balls in flight and their hits on crabs and the sea / ground (`tickBalls`), zoom and crosshair size, save helpers |
| `game/punch.js` | Punching crabs (pure): `punchTarget` (range to the crab's edge, view cone), `punchBlock` / `punch` (cooldown, swimming, cab; `hitCrab` for the damage and push) |
| `render/gunshop.js` | The gun shop kiosk: one merged mesh (planked walls, sloping roof, counter, pegboard with guns, sign with crosshair and sand ball, target board) plus the lantern's glass, which glows at night | The kiosk's front is closed by a roll-down shutter with chain and padlock until unlocked (`startUnlock` / `setUnlocked` / `update`, like the hut). Its lock rules are in `game/gunlock.js` (key priced by `GUN_KEY_PRICE`, sold in the shop's Keys row).
| `render/gunBalls.js` | The sand gun's balls in flight: one InstancedMesh for the whole pool |
| `render/crabs.js` | The crabs (shell, six stepping legs, two claws, eye stalks, spikes on the big tiers; one shared InstancedMesh per part, colour per tier, white hit flash, washing splash, tip-over) and the bubbles with their pop droplets: about 8 draw calls for the whole herd |
| `game/daynight.js` | Day / night clock (pure): `{ t }` seconds into the 13-minute cycle, `isNight` / `nightFactor` / `phase`, the HUD countdown text, the sun's angle, the admin jump, save / load (old saves: morning) |
| `game/planet.js` | Planet meter logic: land made (counted once, then followed through the heightfield's change events), open rings (never fewer), `ringLocked`, save / load |
| `config.js` | Tuning numbers (planet size, grid, speeds, thirst, sand rates…) |
| `game/sand.js` | Pile growth, scooping, where a throw lands, throwing, `canBuildAt` (deep water needs the wall) |
| `game/survival.js` | Water bar, shade/grass/sand drain, health (swim and shallow damage, regen that pauses 3 s after a crab bubble hit, `regenPause`), slurp, pond, pass out (coin loss) and respawn |
| `game/upgrades.js` | Skill-tree ladders, costs, buying, banking sand, fixing up old saves; the future shop tools |
| `game/inventory.js` | Hotbar rules: one item at a time, locked slots (tool, wall), what each item can do |
| `game/evaporator.js` | The evaporator's rules: pouring (with overflow into the reserve tank), furnace ladder stats and look stage, boiling into coins, catch-up for time away, save data |
| `game/pail.js` | The bailing scoop (file keeps the old name `pail`): scoop seawater (4 sips), pour into the evaporator, save data |
| `game/handwater.js` | Seawater cupped in the bare hands (1 sip, transient): scoop rules and block reasons, open-sea aim test, spill |
| `game/machine.js` (pour pipe) | `machineStats.pipe` (the `mgrab` ladder's top step: `grab` 0, `pourRate` = `MACHINE.pourRate` / crane time, `dropRadius` = `MACHINE.pipeRadius`), `pourBlock` (empty bed / over the machine / out of reach / no sand there), `pourSand` (rate x dt leaves the bed via `throwSand(..., 'bed')`), `returnLoad` (a load left in the jaws goes back into the bed on load / when the pipe is bought); main.js `pipeFrame` pours in 0.1 s steps while the button is held; render/machine.js shows the hose + boom pipe + telescoping spout instead of cable and jaws and animates the sand stream (pooled grains, built once) |
| `game/machine.js` (also, task 6) | `inSuckRange` (hold-E range from the machine's edge), `capReach` (a point pulled back to a reach), `grabLoad` (sand held in the jaws, saved), `crane` state (`{yaw, ext, lift, drop}`, saved; yaw wraps round -PI..PI (`wrapYaw`), the shortest arm follows the swing (`extMinAt`); lift 0..1 = boom pitch, default 0.3; drop = the grab's height above its resting spot in metres, default 2, clamped to 0..`craneDropMax` which follows the boom tip via `boomRise`) with `steerCrane` (W / S / A / D / Space / Shift / R / F / wheel rates, scaled by the crane speed, clamps), `craneTarget` (the ground point under the grab from the crane post), `postDir` / `modelGround` (model-frame points on the ground), the hand-operated grab: `craneLocal` / `overBed` / `bedSurface` / `jawFloorAt` / `jawFloor` / `jawTip` (where the ring is in the model frame, is it over the bed's inside, how high the sand or the machine's parts are under the jaws), `pickBlock` / `pickSand` (click with empty jaws: over the sand, jaws down within `pickTol`, bed not empty, fuel), `grabBlock` / `startGrab` / `finishGrab` (click with a load: back into the bed, else onto the ground at the ring), `entryKind` (crane seat or cab entry, the closer wins; the cab only from ahead of its rear wall (`cabRear` - 0.3 m, via `forwardOf`), so at the back only the seat works), `wetPoints` / `clearWalk` (shore check of the whole circle; free walk cab-to-spot), `tapHold` (E tap = get out / hold = suck inside a range) |
| `render/machine.js` (crane seat) | The rear deck of each look (a slab behind the bed) with the crane post at its right rear corner and the crane seat directly behind it on the same x (the operator faces back with the column at their back, so the whole view is clear; step, seat on a post with a backrest); `MACHINE.looks[i].post` / `.spot` / `.extMin` / `.cabRear` hold the numbers, `seatWorld` (the seated eye) and `seatSpotWorld` (the ground spot where you stand to climb up); the crane turret and boom follow `crane` live (boom pitch from the lift via `boomRise`, the telescoping length follows; the cable length follows `crane.drop`, so the jaws hang over the ring at the height you set; `jawsWorld` gives the sand's start point for `throwFx.fall`), `jawAnim` drives the jaws' close / open and the load's growing / going (the jaws are open when empty, shut with a sand box between them when loaded; over the machine they never go below `crane.floor`: the sand, the bed's rim, the deck, the cab roof, the wheels); `MACHINE.looks[i].body` / `.eyeBack` hold the model numbers the game needs. In `main.js` the seat is a second way of being in the machine (`seated` with `inCab`): `seatFrame` steers the arm, shows the ring (yellow = a pick is ready, white = the load can go there, red = refused) and picks / drops on click; looking forward the eye leans out to the side |
| `game/machine.js` (water tank) | `machine.water` (sips, saved, clamped to `machineStats.waterMax`; the hangar's `mwater` column: 0 / 60 / 120 / 240, `MACHINE.water`), `waterAt` (open sea, or the water still inside a placed wall; the pond does not count), `suckWater` (burns fuel like sand; the rate is `machineStats.waterRate` = the crane bench's `mwsuck` ladder `MACHINE.wsuck` 8 / 14 / 22 / 35 sips/s; refuses `notank` / `nofuel` / `full` / `dry`), `unloadWater` (20 sips/s `MACHINE.unloadRate` into the evaporator through `pourAmount`: pot first, then reserve; refuses `empty` / `full`; no fuel), `suckTarget` (what hold-E in the cab acts on: only the cauldron's fuel since 2026-12-18; sand is the sand vacuum's job (`suckSand`, hold click on foot, `game/hose.js` `vacuumLength` / `aimDist`, `hose.kind` 'vacuum'), the tank is poured with the water hose: `unloadWater` into the evaporator, `pourIntoCauldron` into the cauldron's `sea`) |
| `game/hose.js` | The water hose's pure rules: `newHose` (`out`: its end is in your hand; never saved), `hoseLength` (`machineStats.hoseLen` = `MACHINE.hose` 0 / 10 / 15 / 22 m by tank step), `takeBlock` (`covered` / `notank` / `out` / `far`: within `MACHINE.hoseRange` 1.5 m of the reel), `leash` (puts a unit direction back on the circle of the hose's length round the reel, along the great circle), `groundDist`, `surfaceHit` (where the view ray meets the water's surface), `slackBow`, `suckHint`. `inventory.hose` makes `held()` read `'hose'` until you switch slot |
| `render/hoseLine.js` | The hose lying on the ground: one six-sided tube mesh of 32 rings rewritten in place every frame (follows the terrain, a drop from the reel, a rise to the hand, a sideways bow with slack, swellings running to the reel while sucking) and the suction swirl where the nozzle meets the water. Nothing is allocated per frame |
| `render/machine.js` (water tank) | The body stands higher than before on a smaller running gear (small and medium: 0.45 k higher, wheels x0.78, tracks x0.88; the giant only 0.16 m higher on wheels r 0.74 / tracks 1.17 m, as its top may not pass 6.3 m: the turret is 0.4 s tall, the folded boom rises 0.05 s, and a test computes every look's top against the door and the tarp frame) so that two long saddle tanks (one along each side of the chassis frame, as long as the bed, shown only when owned: `setWater(owned, frac)`) show above the wheels and the tracks: two dark straps each, on each outer face a filler cap with a flange and a level gauge (the blue fill scales with the water). On the left tank's rear end a hose reel (bracket, axle, two yellow flanges round a coil of hose turns, a crank) with the hose's tail and nozzle clipped to the tank (`setHoseOut(out)` hides them while the hose is taken; `reelWorld(out)` is where the hose leaves the coil). The machine's own side hose still reaches sand / fuel and pours into the evaporator's funnel (`'pour'`, no swirl) |
| `game/machine.js` (also) | `ensureParked` / `machineParkedWhen` / `canEnterMachine` (the machine goes into the hangar once the hangar is open or the Machine key is owned, covered by the tarp box (`render/tarp.js`: pleated curtains hanging from a steel frame under the hangar roof, solid like a wall, rolling up into the frame when the key is bought) until the key is bought; no getting in while covered) and `exitSpot` (where you land when you get out: door side, other side, behind, in front; null = can't get out) and `canEnter` (get in from any side: within `ENTER_RANGE` 1.5 m of the circle's edge, no wall between, not covered); `machineStats` (in `game/upgrades.js`) carries `reach`, `grabTime`, `speed`, `reverse`, `suckRate`, `fuelRate` from the crane bench ladders, which `driveMachine`, `suckSand`, `suckFuel`, `startGrab` use (falling back to the `MACHINE` constants) |
| `game/hangar.js` | The hangar lock (same `{ key, unlocked }` rules as the hut's, via `game/hut.js`), its save data and `hangarKeyOwned` |
| `render/hangar.js` | The hangar: one merged vertex-coloured mesh (corrugated walls, ribs, floor slab, counter), the barrel roof (with wedge fillers on the side wall tops closing the slit under it), the crane bench (cabinet, crane arm, engine), the tarp frame (four beams on four rods, canvas top panel; `TARPFRAME`) with `tarp` (`render/tarp.js`, the roll-up curtains), the roller door, and the chains and padlock with the unlock animation |
| `game/hut.js` | The hut lock's rules: key, unlock, door prompt, old-save migration (any shop purchase = already open), save data |
| `game/shop.js` | The shop's rules: the item list, prices, order and locks, buying with money, selling treasure |
| `game/treasure.js` | Treasure rules: the seeded world generation per coarse cell (deeper = better), exposure by pumping, pickup reach, the bag, selling value, the shelf (put/take), save data |
| `game/radar.js` | The treasure radar's rules: `radarBlips` (the 25 most valuable finds in range, relative to the machine's heading, collected ones left out, a reused array), dot colours by value |
| `game/cauldron.js` | The fuel cauldron's rules: upgrade stats (`cauldronStats`), recipe, self-stirring, pouring what is missing, stirring, taking fuel into the can, prompt text, save data |
| `game/pump.js` | The placed pumps' rules (hand, foot, motor ladder): placement spot, pumping into the sack, motor fuel (from the can), pick-up, pouring the sack, save data |
| `game/wall.js` | The sandbag wall: octagon maths, placement rules, draining, seawater scooping, `fillBand` (the ring turns to sand on pick-up), the ladder's place (`ladderEdge`, `ladderSpot`, `nearLadder`), save data |
| `game/save.js` | Save format v2 (only changed cells, health, last safe spot), loading, converting v1 saves; never loads into water |
| `game/admin.js` | F3 classification of the ground (walk / wade / almost / water), the admin layers and number-key routing |
| `world/cubeSphere.js` | The cube-sphere grid maths (cell ↔ direction) |
| `world/seabed.js` | The natural sea floor: the island and the deepening rings |
| `world/heightfield.js` | Height of every cell, adding sand, the shared ground surface, walkable/wading rules, the wall hook (`setWall`: wall top is ground, drained inside is dry) |
| `world/landmarks.js` | Where things are: hourglass, pond, the shop hut and its frame (`HUT`, `hutPoint`, `insideHut`), the hangar and its frame (`HANGAR`, `hangarPoint`, `hangarLocal`, `insideHangar`, door and menu spots), the workbench (by the hut door), evaporator, the hut's inside stations (`HUT_INSIDE`: counter, closet, wall bench, trophy shelf), palms, pillars |
| `world/collision.js` | Solid things (circles and wall segments, e.g. the hut) and pushing the player around them; the hut's and the hangar's door blockers |
| `player/controller.js` | Walking on the sphere, jumping, wading in shallow water, swimming, sliding along water and obstacles, the camera |
| `player/input.js` | Keyboard and mouse, pointer lock, held-button drinking |
| `render/seabedColor.js` | The seabed colour ramp by depth (0 m sand, 1 m turquoise, 2.5 m teal, 5 m blue, 8 m+ deep navy); used by the terrain and the drained pit |
| `render/terrainChunks.js` | Terrain meshes in chunks, low detail far away, horizon culling |
| `render/visibility.js` | The "past the horizon?" and level-of-detail tests |
| `render/scenery.js` | Sky, light, fog, the ocean, and the day / night look (`update(clock, camPos)`: sun and moon discs, one star field, sky / fog / hemisphere / sun-or-moon light and water tint from `nightFactor`) |
| `render/props.js` | Palm trees and the pond |
| `render/hourglass.js` | The broken hourglass, its growing hole, the sand stream and pile |
| `render/legs.js` | Your own body, seen when you look down: broad low-poly torso (blue shirt, hem) over long charcoal pants (tucked into rubber boots; wader bib with the waders), bare feet / sandals / rubber boots / waders, walking swing |
| `render/workbench.js` | The workbench and the sand in its tray |
| `render/batch.js`, `render/hutFurniture.js` | The hut's palette and merged-mesh helper; the wall bench and the closet (with swinging doors) |
| `render/evaporator.js` | The evaporator in six look stages (cauldron on a campfire up to a steam plant), hopper, sight gauge, the reserve water tank, glowing fire and the steam puffs |
| `render/hut.js` | The shop hut: one merged vertex-coloured mesh (walls, roof, awning, counter, shelves), the medallion, the door, and the chains and padlock with the unlock animation |
| `render/keyModel.js` | The brass Hut key model (in your hand and in the unlock animation) |
| `render/swirl.js` | A reusable suction swirl (spiral ring + hopping droplets / grains), `swirlState` fade helper; used at the pump hose ends |
| `render/pumpStation.js` | The placed pumps: hand (cast iron, lever), foot (pedal, bellows), motor (engine, flywheel, amber fuel tank, smoke), canvas water sack, hose into the water, gush, ghost |
| `render/treasureModels.js` | The eight small low-poly treasure models (one merged mesh each) and their silhouettes |
| `render/radarScreen.js` | The radar's round screen for the machine's cab console (built in `render/machine.js`): a CanvasTexture redrawn about 10 times a second, rings drawn once per range |
| `render/treasure.js` | Finds lying on the seabed: bobbing models that fade in as the water leaves, the blinking glint on the model's middle, the admin-only rarity glows |
| `render/cauldron.js` | The fuel cauldron: iron pot on a log fire, paddle, liquid that shows the mix / oil / amber fuel, bubbles |
| `render/shelf.js` | The trophy shelf (inside the hut): eight spots, models or silhouettes |
| `render/ocean.js` | `oceanPoint`: where a direction meets the faceted ocean mesh |
| `render/hands.js` | First-person hands, tools (incl. the two-handed wheelbarrow), mugs, bailing scoop, carried pump sack, left hand, sack, all hand animations |
| `render/throwFx.js` | The arc of thrown sand, the splash when you fall in |
| `render/adminOverlay.js` | The F3 ground colours |
| `render/place.js` | Stands objects upright on the planet |
| `render/wallMarker.js` | The octagon throw marker shown when you aim into a drained wall (the sand fills the inside evenly) |
| `render/wallGauge.js` | The pie-chart water gauge floating over a placed wall (one sprite, canvas redrawn only when the percent changes; check mark when empty) |
| `render/wall.js` | The wall's blocks per kind (sandbags, stone, corrugated metal, concrete octagon), the placement ghost with its depth label, the water level inside, the ocean patch |
| `ui/menu.js` | Title and pause menus |
| `ui/floatLabel.js` | A reusable floating icon-and-text label that follows a point in the world |
| `ui/benchLabel.js`, `ui/evapLabel.js` | The floating sand counter at the workbench and the tank level at the evaporator |
| `ui/hud.js`, `ui/hud.css` | Planet meter bar (top centre) with the day / night clock pill beside it, the ring-open toast, coin counter, water and health bars, red/swim vignettes, key prompts (E / F at things), pass-out fade |
| `ui/hotbar.js` | Hotbar slots (seven, centred; slot 7 shows the gun's ammo), icons, sip dots (grey-green for seawater), sand carry counter (left), treasure counter (right) |
| `ui/machineBar.js` | The little bar shown instead of the hotbar while you sit in the machine's cab: bed load, grab size (`12 / 20` while the jaws hold sand; `PIPE 30 / s` with the pour pipe), water (only with the water tank), fuel |
| `ui/skillTree.js` | The upgrade screen for the workbench, the wall bench, the closet and the hangar (locked cards show "Locked") (only what that station sells; finished branches show "Fully upgraded", unbuilt steps "Soon") |
| `ui/shop.js` | The shop screen: cards with icons, coin prices, Buy / Owned / locked |
| `ui/adminPanel.js` | The F3 numbers panel and the layer list |
| `ui/treasureIcons.js` | Drawn icons of the eight finds for the shop's Treasure section |

**`tests/`** (28 files, 350 tests):
- `admin`, `collision`, `controller`, `cubeSphere`, `evaporator`, `heightfield`, `hut`, `input`, `inventory`, `ocean`, `pail`, `sand`, `pump`, `save`, `seabed`, `shop`, `survival`, `treasure`, `terrainChunks`, `upgrades`, `visibility`, `wall`.

**`scripts/`:**
- `screenshot.mjs`: a headless screenshot of the built game.
- `perf-check.mjs`: walks in a circle for 10 s and checks draw calls and chunks.

**`docs/superpowers/`:**
- `specs/` and `plans/`: the game design, the part 1 and part 1b fix designs, the better walls design (`specs/2026-12-10-better-walls-design.md`: wall ladder, depth rule, seabed colour), and the implementation plans for each.

**Not in git (on purpose):**
- `scratch/`: 82 test screenshots and test pages.
- `dist/`: the build output.
- `node_modules/`.

Nothing is waiting unpushed.

## 8. Running it
`npm install` → `npm run dev` → open the address it prints. Windows PowerShell: use `npm.cmd`.

## Designer changes (2026-12-18): the water tank becomes two long tanks with a hose reel

- The water tank is now two long saddle tanks under the bed (as long as the bed, one along each side of the chassis frame), clearly visible from the side above the wheels and the tracks. To make room the whole body (deck, cab, crane, eye heights) stands higher on a smaller running gear (small and medium: 0.45 k higher, wheels x0.78, tracks x0.88; the giant only 0.16 m higher on wheels r 0.74 / tracks 1.17 m, as its top may not pass 6.3 m: the turret is 0.4 s tall, the folded boom rises 0.05 s, and a test computes every look's top against the door and the tarp frame); `MACHINE.looks[i].eye / cranePy / body.deck / body.cab[3] / body.gear` follow.
- On the left tank's rear end sits a coiled hose reel. On foot, within 1.5 m of it, `E - take hose` puts the hose end in your hand (it replaces the slot's item; another slot, swimming, getting into the machine or a load puts it back; `E - hang up hose` at the reel too). The hose lies on the ground from the reel to you; you cannot walk further from the reel than its length (10 / 15 / 22 m by tank step; `Hose too short`).
- Aimed at seawater (the same `waterAt` rules as bare-hand scooping, reach 4.5 m: the sea at the water's edge, the water inside your wall, never the pond), **hold the click** to suck it into the machine's tank at the crane bench's new **Water suction** ladder (8 / 14 / 22 / 35 sips/s, 1500 / 5000 / 12000 coins). It burns the machine's fuel like sand (`No fuel`, `Tank full`). The suction swirl turns on the water, the nozzle shivers and the hose pulses.
- Hold E in the cab no longer sucks water. **Designer change 2026-12-18:** it no longer sucks hourglass sand or fills the evaporator either (only cauldron fuel): the **sand vacuum** (a second 10 m hose on the truck's right side, hold click at the hourglass pile) sucks sand, and the water hose pours the tank into the evaporator or the cauldron (hold click).

## Designer changes (2026-12-19): the machine's stance
- The body stands lower again and the running gear is in proportion: tyre radius = (deck - 0.04 k) / 2 (small 0.62, medium 0.90, giant 1.14), the mudguards are arches of five angled plates hugging the tyre tops with their crowns sunk into the body's underside; the tracks are as tall as the body allows (flange 0.34 k under the deck). Small and medium decks, cab eye, cranePy and cab roof moved down 0.18 / 0.30 m (config `MACHINE.looks`, render `LOOKS`); the giant keeps its heights.
- The suspension is all inboard: axle beams and coil-overs under the chassis frame (wheels), cross beams and coil-overs between the belts (tracks). No outer springs.
- The two saddle tanks now fill only the space between the front and rear mudguards (`LOOKS[i].tank`), so they show from the side; the filler and gauge are on the right tank only, the hose reel (moved ahead, `reelWorld`) on the left tank's rear end.

## Designer changes (2026-12-17): machine layout
- Crane column on a pedestal deck right behind the cab (config `looks[i].post/spot/cabRear/eyeSide`); seat platform + ladder on the right; `entryKind` splits at `cabRear` (forward ≥ rear → cab, else crane seat), no back entry; `craneBlocked` stops the ring going ahead of the cab's rear wall. Giant stays ≤ 6.3 m tall.
- New `src/game/chest.js` (store/take/sell logic, `MACHINE.chest = {size 20, range 1.6}`, `MACHINE.sellRange` 30); chest saved as `machine.chest` (sanitised, old saves empty); chest model on the rear deck with an animated lid (`setChest`, `chestWorld`); shop shows `Sell chest (n)` when parked within 30 m of the hut. Tests: `tests/chest.test.js`.
- Hose reel moved to the rear left corner of the deck (`reelWorld` follows); side hose socket on the left wall; sand bed shortened. Hose sucks water only inside a placed wall (`suckWater` 'sea' → `notwall`, hint `Only inside a wall`).
- **Designer change 2026-12-17 (machine 2):** the crane seat moved to the pedestal deck *behind* the column (between column and bed; config `eyeBack` = how far behind the post, `eyeSide` a hand's breadth to the right; the whole rear part of each look (bed, rear axle, rear deck) sits `rs` 0.44-0.49 m further back to make room; `extMin` re-fitted so the grab keeps ~0.9 u from the operator's head; `spot` follows the ledge). The bed grows per bed step (`MACHINE.looks[i].bedGrow`, `lookAtStep(lk, step)` in config.js gives the grown `body`; `machineStats` carries `bedStep` and the grown body, so `jawFloor` / `overBed` / `bedSurface` follow; render/machine.js builds every look at every step (`LOOKS_STEPS`, `setLook(i, tracks, step)`); the giant is capped (hangar's back wall); `TARPFRAME.z0` -3.15 for the longer covered small look). The cab's dash is rebuilt as a dashboard (panel + lip, steering wheel, two gauges with needles via `setGauges(fuel, water)`, the radar unit set into the panel). Tests: `tests/machine_render.test.js` (bed steps, game / model agreement, hangar fit, seat geometry).

> **Designer change 2026-12-18:** the sand you carry rides in a bag at your hip and your hand is empty while you walk (slot 1). Click dips the right hand into the bag (about 0.18 s), then throws as before; the hose can now be taken with sand carried (no more 'hand full'). Tools (shovel, bucket) still hold their sand in the hand.

- Designer change 2026-12-18: the cab's front lower panel is now glass (headlamps moved to the front bumper) and the ladder hangs outside the wheels / tracks.

## Designer change (2026-12-18): the truck's back end
- **No rear platform.** The slab behind the bed is gone. The hose reel hangs on two brackets bolted to the bed's rear wall (axle across the truck, left of the middle); the treasure chest sits on a small shelf bolted to the same wall (right of the middle; its lid hinges on the rear edge and opens backwards). `LOOKS[i]` gets `shelf`, `chest`, `reel` and `wtank` (cy, R[0..3], hl[0..3], z[0..3], bumperBack) instead of `rear` (deck) and `tank`; `rear` is just the tail now (`z0`, the rearmost point; config `body.tail`). The rear bumper's back face is 4 cm behind the bed's rear wall (`hr`).
- **Water tank at the back, bigger.** `MACHINE.water = [0, 100, 200, 400]`. A horizontal cylinder behind the rear bumper on two saddle arms, built for each water step (`machineStats.waterStep`, `setWater(owned, frac, step)`: radius 0.17 / 0.23 / 0.29 k, length 0.55 / 0.78 / 1 of the body's width), filler on the left end cap, level gauge on the right one; the hose reel over it. The jaw-floor boxes (`body.boxes`) are chest, reel, tank (tank at its biggest). `MACHINE.hoseRange` and `MACHINE.chest.range` are 1.8 m (from the player's feet to the reel's / chest's middle): at the longest bed the tail is further behind the machine's circle than before.
- **Tracks grow with the bed.** The belt's rear end follows the rear axle (it already did); the road wheels are spread evenly from the rear to the front end, `roadWheelCount(len, h)` = at least 3, spacing never over 1.5 track heights (the small look gets a fourth from the third bed step).
- **Real lamps.** One `THREE.SpotLight` (`HEADLAMP`: warm white, 28 m, no shadows) on the bumper between the two lamps, aimed 14 m ahead on the ground; its strength is `lampLevel(nightFactor, tarpOn)` (0 by day and under the tarp; it is switched invisible when 0 so the day shaders do not pay for it). An orange beacon on the cab roof (unlit material) glows and pulses at night (`beaconPulse`). Costs about 20 % fps in the software renderer with the machine in view at night; perf-check (no machine) is unchanged.

## Designer change (2026-12-18): truck look pass
- "It looks like a toy truck, it's too square." Same game geometry (every `LOOKS` / config number is unchanged), new shapes in `src/render/machine.js`: three small helpers `loft` (chamfered rectangles swept along an axis: tapers, rakes, bevels), `prism` (an extruded convex polygon) and `revolve` (a profile turned round x), tested in `tests/machine_render.test.js` (closed, outward-facing solids).
- **Cab:** chamfered lower body with a bevelled foot, door seams, a handle and chrome grab rails; the windscreen rakes back 0.16 k under the roof, the side windows lean in 0.05 k (pillars and glass follow); the roof has chamfered edges and a 20 cm sun visor with two work lamps; mirrors on chrome arms; a slatted grille, a slatted radiator apron under the cab's front; an exhaust stack with a heat shield and rain cap behind the cab's left rear corner (kept under the boom's lowest reach).
- **Running gear:** turned tyres with rounded shoulders, a staggered chevron tread and a deep yellow rim (dish, hub, eight nuts); body-coloured arches with a dirt blend and black mud flaps behind every wheel; crawler tracks get grousers all round and toothed sprockets.
- **Body:** chamfered steel bumpers with a yellow-and-black warning panel, red tail lights; stakes and a stiffening rib on the bed's sides (clear of the hose socket, the vacuum reel and the ledge); an aluminium saddle tank (left) and a tool box (right) under the deck between the arches; a lift ram (dark barrel, chrome rod) from a lug on the turret to the boom, re-aimed every frame (hidden while the pour pipe is on).
- **Materials:** the body is `MeshStandardMaterial` (roughness 0.62, metalness 0.04), a less saturated industrial yellow, a darker lower-panel blend, black rubber, one chrome material (one more draw call per look). About 50 k vertices per look (was 32 k).
