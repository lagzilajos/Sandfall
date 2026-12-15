# Sandfall

A first-person browser game: turn an ocean planet into land, one handful of sand at a time.

Step 1 (the core) is playable: scoop sand from the giant broken hourglass, throw it into the sea,
watch new beach rise out of the water, walk on it — and keep an eye on your water in the heat.

## Play

```bash
npm install
npm run dev
```

On Windows PowerShell, if you get *"running scripts is disabled"*, use `npm.cmd install` and `npm.cmd run dev`.

Open the address Vite prints (usually http://localhost:5173) and click **Start**.

## Controls

| Key | Action |
|---|---|
| **W A S D** | Move (in the big machine's cab: W / S drive forward / back, A / D steer like a car on wheels (only while rolling), or turn on the spot with tracks; it never drives into the sea; it burns fuel while driving; Shift does nothing) |
| **Shift** | Run |
| **Click** (in the cab) | Crane grab: drops up to the grab size from the bed at the ring (about 1 s, 0.1 fuel); the ring turns red where it can't build (deep sea) | 
| **F** (on foot, next to the parked machine) | Pour the jerrycan into the machine's tank (`F — pour fuel`) |
| **Mouse** | Look (in the cab: look around the cab, the machine bar replaces the hotbar) |
| **1 / 2 / 3 / 4 / 5 / 6** or **mouse wheel** | Hands / mug / sand tool (made at the workbench; the wheelbarrow, bought at the hangar's counter for 1500 coins after the Big sack, replaces the bucket here: carries 60, one click tips all of it in a 4 m circle, and you walk at 80% speed while it is out on land) / your best wall (sandbag / stone / metal / giant octagon) / slot 5: the bailing scoop (a big grey tin jug, free once you own the wall) until you buy the hand pump in the shop (then the foot, motor, double motor and giant pumps, each replacing the one before), then the pump while you carry it (you hold just the pump by its handle, its sack hanging on it) and, once it stands on the wall, your free hand (the hand and foot pumps you work by holding click; a placed motor needs no hand) / slot 6: the **fuel can** (a red jerrycan, locked until you own the motor pump, with the motor carried or placed) — one thing in your hand at a time (you can't switch while holding sand; the sand tool carries only its own load, so a sack only helps your bare hands — but once you own the sand sack (or the shop's Big sack after the bucket, 30 sand) it is its own store: its sand stays in it when you switch to the mug, wall or pump, and the tool has a separate load) |
| **E** | In the big machine's cab: **hold E** within 6 m (from its edge) of the hourglass to suck sand off the pile onto the bed (15 sand/s), or of the fuel cauldron's pot to suck fuel into the tank (5 fuel/s); the bed never pays in at the workbench, it only leaves through the grab · Scoop sand at the hourglass (hands) · fill your mug at the pond (mug) · bare hands with no sand in them at seawater (inside your wall, or the open sea at your feet): cup one sip of water in both hands (`E — scoop water`) · open the workbench (sand tools, hourglass crack, mug, the sandbag wall, plus a small Hut key buy row at the bottom (the shop also sells a **Hangar key**, 2500 coins + 500 sand); it stands by the shop hut's door) · inside the hut: open the shop at the counter (`E — open the shop`), the wall bench (`E — wall bench`: the Stone, Metal and Giant octagon walls, bought with coins) or the closet (`E — closet`: boots and the suit; its doors swing open; the closet is paid with the sand in the workbench's bank, the wall bench with coins; the hut's door is chained until you buy the **Hut key** at the workbench for 60 sand and use it with `E — unlock`) · at the hangar (the big building on the far side of the island): at its padlocked door with the Hangar key `E — unlock` (`Locked` without it), then inside at the work counter at the back `E — open the hangar` · at the door of the parked **big machine** (it stands in the hangar under a tarp as soon as the hangar is open, facing the door; buy the **Machine key** at the hangar counter, 5000 coins, to take the tarp off; within 2 m of its cab door, on its right side) `E — get in`, in the cab `E — get out` (a tap of E inside the hourglass / cauldron range, a press anywhere else; you step out next to the door, or on the other side / behind if that is blocked; `Can't get out here` if every spot is in the sea or behind a wall) · with the bailing scoop (slot 5) at the water inside your wall: scoop seawater · near your placed pump: pick it up · near your finished wall: pick it up with any slot out (only when all the water is out, the inside is filled up with sand and the pump is picked up) · at a find that pumping has uncovered (within 2 m, facing it): pick it up into your treasure bag (1 find at first; the shop's Net sells room for 3, 6 and 10) · at the trophy shelf (inside the hut, on the left wall): aim at a filled spot to take it back (`E — take <name>`), at an empty spot to put the find you carry on display (`E — put <name> on the shelf`) · at the fuel cauldron (which only appears once you own the motor pump) with a finished batch: fill your fuel can (up to 10); with the hands out you hold the find you picked up last |
| **F** | At the workbench: put the sand you're holding into it (that sand pays for upgrades). Near the hourglass: put the sand you're holding back onto the pile (`F — put sand back`; all of it, even over the pile's cap of 300: the pile just stops growing by itself until it is back under). At the evaporator (or its hopper) with seawater in the scoop: pour it all in (it boils into coins; with the shop's **Water tank** the overflow goes into the reserve tank, or pour straight into the tank beside the furnace) · with a pump carried: empty its sack in · at the **fuel cauldron** (back of the work yard): pour in what the batch still lacks — 5 sand, 1 sip from your mug, 5 sips of seawater (from the water cupped in your bare hands, the scoop or the pump you carry; the shop's Cauldron upgrades make bigger batches with less sand, seawater and drinking water per fuel and a bigger can, up to 80) · next to a placed **motor pump** (slot 5 = the fuel can, a red jerrycan): pour fuel from your fuel can into it (10 fuel fill the motor's tank, 20 the double motor pump's, 40 the giant pump's, 1 fuel per 16 sips; a click with the can out pours too) |
| **Click** | Throw sand (hands or tool — the ring shows where it lands) · spill the water cupped in your hands · **hold** with the mug out to drink, a slurp at a time · with the wall out: place it where the ghost is (green = allowed; a small label shows how deep the deepest spot inside is, e.g. `1.2 m`, or in red why it can't go there: `2.4 m — too deep`, `on land`, `too far from shore`, `not enough water`) · with the hand pump out: place it on the wall top where the ghost is (green; it slides to the nearest spot on the wall top that fits, red where there is none) · **hold** at a complete cauldron to stir it for 3 s (the shop's self-stirring paddle does it for you) · **hold** next to a placed hand or foot pump (slot 5, your free hand): pump (a motor pump needs no click) |
| **W / S at a wall's ladder** | Every placed wall has a **ladder** on the inner face of its island-side wall: in the pit, close to it and facing it, **W** climbs straight up it (2 m/s; let go of W to hang there) and you step out onto the wall top; **S** climbs down (from the wall top, facing outward at the ladder, **S** goes down it too); Space or looking away and moving lets go |
| **Space** | Jump (jump into shallow water and you wade on the sea floor, into deep water and you swim; walk or swim back to land to climb out, health drains in the water) |
| **F3** | Admin view: green = walk, blue = wade, yellow = almost land, red = water, plus the numbers. While it is on, the **number keys toggle layers instead of the hotbar**: **1** the square grid (on by default), **3** +50 coins, **4** +50 sand in the workbench bank, **2** treasure glow (admin only: a soft glow on every nearby find, even under water, coloured by rarity: white common, green uncommon, blue rare, purple epic, gold legendary, visible through the terrain) |
| **Esc** | Pause (the game saves and the world freezes) · continue with a **click anywhere**, **Enter** or **Space** (Esc also continues, and Esc also closes the workbench or shop; browsers don't let Esc grab the mouse, so your next key press — W, A, S, D, … — captures it again, no click needed) · **Main menu** button → Continue / New game |

The game saves automatically every 30 seconds, when you pause, and when you close the tab.

## Developing

- `npm test` — unit tests (Vitest)
- `npm run build` then `node scripts/screenshot.mjs` — headless screenshot to `scratch/`
- `npm run build` then `node scripts/perf-check.mjs` — performance check
- All tuning numbers are in `src/config.js`.
- Design: `docs/superpowers/specs/2026-12-03-sand-planet-design.md`
