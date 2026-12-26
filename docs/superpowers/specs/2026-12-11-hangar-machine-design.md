# The hangar, the wheelbarrow and the big machine — design

Date: 2026-12-11. Status: approved by the designer (2026-12-12).
Builds on the main design (`2026-12-03-sand-planet-design.md`, §7.3 sand tools: wheelbarrow … the big machine).

## Why

Carrying sand is now the bottleneck. Deep walls (stone, metal, giant octagon) drain into pits that need hundreds of sand to fill,
and the best hand tool carries 30. The designer wants the late game to be about **machines**: a wheelbarrow first, then the
**big machine** that sucks sand from the hourglass pile and drops it where you want with a crane grab. The machine should feel
like it grows with you: it starts as a small Unimog-like truck and ends as a huge tracked machine.

The designer's reference pictures are for mood only:
- a truck with a red loader crane behind the cab (the crane and grab);
- a giant yellow crawler (the tracks and the late-game size);
- a hose sucking water with a swirl (the suction animation);
- a green Unimog (the first, small size).

The machine is our own design, not a copy of any of them.

## Goals

- A **hangar** on the far side of the island from the shop hut. It is locked until you buy its **key in the shop**
  (2500 coins + 500 banked sand) and use the key at its door, like the hut's key and padlock.
- Inside the hangar you buy the **wheelbarrow**, the **machine key** and the machine's upgrades. These are not sold in the shop.
- The **wheelbarrow** is a big hand tool that carries a lot of sand at once.
- The **big machine**:
  - It already stands in the hangar, under a **tarp**, the moment the hangar opens; the **machine key** (hangar menu, 5000 coins) takes the tarp off.
  - You drive it.
  - At the hourglass, a hose on its side sucks the pile onto its bed.
  - The sand comes off the bed **only through the crane grab**: you aim, click, and the grab carries a load from the bed and drops it there.
  - It grows through three looks as you upgrade it.
- A **suction animation** for every hose: a swirl where the hose end meets the water (or the sand). It goes on the existing pumps first.

## Non-goals (for this project)

- The sand cannon and the sand truck from §7.3. The big machine takes their place for now.
- A real physics engine: no wheels with suspension, no tipping over, no weight.
- Swimming or floating vehicles.
- A third-person camera anywhere in the game.

## Anti-goals (failure even if it works)

- **Breaking the frame rate.** `scripts/perf-check.mjs` must still PASS. The machine and its animations must stay cheap: one
  model per look, reused meshes, no per-frame geometry rebuilds.
- **Making the walls, pumps and shop pointless.** The machine carries sand; it doesn't make sand. The hourglass is still the only
  sand source (§7.1), and the depth rule still holds.
- **Tutorial text.** Only short key prompts and labels, like the existing ones (`E — get in`, `Click — drop sand`).

## Approaches (chosen by the designer: A, A, A)

1. **How the machine drives.**
   - **A (chosen):** simple arcade driving. The machine moves on the planet with the same kind of movement and collision code as the
     player, as one big body with a heading. W/S drive forward and back, and A/D turn on the spot like tracks. It is cheap, fits the
     sphere, and has no new library.
   - B: a physics engine. Rejected: heavy, slow, and full of edge cases on a sphere.
2. **Where you see from.**
   - **A (chosen):** first person from the cab, higher up than on foot, with the crane in view. You aim the grab by looking where you
     want to drop.
   - B: third person behind the machine. Rejected: harder aiming, and it would be the only outside view in the game.
3. **How the machine grows.**
   - **A (chosen):** three looks, like the furnace's look stages:
     - small, Unimog-like: cab, short bed, small crane;
     - medium: bigger bed, a longer crane, the first tracks;
     - giant machine: high cab with a railing, long crane, wide body.
   - **Tracks are a separate hangar upgrade** (4000 coins, after the machine): every look swaps its four wheels for crawler tracks and turns faster (1.9 instead of 1.4 rad/s); they do not change the look.

     It also scales up a little within a look.
   - B: one model that just scales. Rejected: it loses the "small truck becomes a giant" feeling.

## Decided parts of the how

### Order of work (designer: "Tökéletes")

Four phases, each playable on its own:
1. **Suction animation** for the existing pumps (hand, foot, motor, double motor, giant).
2. **The hangar, its key and the wheelbarrow.**
3. **The big machine's base:** buy, get in and out, drive, suck sand at the hourglass, drop it with the crane grab, bed and grab
   upgrades, and the three looks.
4. **The rest of the machine:** the seawater tank, the treasure bag, the fresh water tank, and their upgrades.

### Phase 1: the suction animation

- While a pump is pumping, a swirl turns on the water surface where its intake hose ends. A double pump has two hoses, so two swirls.
  - The swirl is a flat spiral ring that turns and slowly pulses, with a few small droplets.
  - It sits at the wall's current water level, so it goes down with the water.
- It fades out when pumping stops, and it isn't there when the wall is dry.
- The same swirl component is used later by the machine's hose. On sand, it is sand-coloured with a few sand grains instead of
  droplets.
- It should be cheap: one mesh and one small sprite group per hose, animated by rotation and scale. No new textures beyond one small
  canvas texture.

### Phase 2: the hangar, the key and the wheelbarrow

**The hangar:**
- A large metal hangar on the far side of the island from the shop hut (opposite direction from the pole). It stands on land near
  the shore, so a machine can drive out of it into the shallows.
- It has a big front door (roller door or two sliding doors), chained and padlocked until it is unlocked.
- It is solid (collision walls like the hut's).
- Inside there is a counter or board where E opens the **hangar menu**.
- Once the machine is bought, the hangar is where it parks the first time.

**The key:**
- A new card in the shop: **Hangar key**, 2500 coins + 500 banked sand.
- You carry it like the hut key and use it at the hangar's padlock (`E — unlock`); it is used up.
- Reuse the hut's lock rules (`game/hut.js`) in a general form, or as a second lock object.
- It is saved, and old saves have it locked.

**The hangar menu:** a skill-tree-style menu, like the wall bench or closet, with coins and live updates (the live `sync()`
added for the other menus). It sells:
- the **Wheelbarrow** (it needs the shop's Big sack first);
- the **Big machine**;
- after the machine, its upgrade ladders (phase 3: bed, grab; phase 4: seawater tank, treasure bag, fresh water).

**The wheelbarrow:**
- The next step of the sand-tool ladder after the Big sack. It replaces the bucket as the slot-3 tool.
- It carries **60 sand**.
- You walk at **80% speed** while it's out.
- E at the hourglass fills it.
- Click tips the whole load out in front of you, in a bigger circle than the bucket (the same `canBuildAt` depth rule).
- F at the workbench pays its load in, like the other tools.
- Its look is a classic one-wheel barrow pushed by both hands; the load shows as a sand heap whose height follows the fill.
- Price: **1500 coins**.

### Phase 3: the big machine's base

**Buying and parking:**
- **The machine key, 5000 coins** (hangar menu column `machine`, titled `Machine key`: `No key` -> `Machine key`; the branch id stays `machine` so saves keep working, owning level 1 = owning the key).
- **The machine is there from the start:** as soon as the hangar is unlocked (or the key is owned) it stands parked inside the hangar at `hangarPoint(0, 0)`, facing the door
  (`machineParkedWhen(hangarUnlocked, owned)`; a save with the hangar still locked and no key has no machine placed). The first park fills the tank.
- **Covered = no key.** The machine stands under a khaki canvas **tarp box**: a steel **frame** (four beams, a canvas top panel) hangs from the hangar roof on four thin rods over the parking spot
  (`TARPFRAME` in `world/landmarks.js`: footprint 4.0 x 4.9 m, at least 0.3 m clear of the small look all round; its underside at 7.0 m, above the giant look's 6.3 m top and under the vault; built once into the static hangar,
  it stays for good). Four pleated **curtains** (`render/tarp.js`, one mesh) hang from it straight down to a few cm above the floor, so nothing of the machine pokes through. While they hang they are **solid**: four wall
  segments with the id `tarp` (`world/collision.js`, off by default, switched by main from `machineView.tarpSolid()`), so you stop at a curtain like at a wall; the work counter and the crane bench stay reachable. Covered, the machine is
  also solid (its circle) but there is **no `E — get in` prompt** (`canEnterMachine`) and its ladders (bed, grab, tank, tracks) stay locked; the jerrycan's `F — pour fuel` is off too.
- **Buying the key:** the curtains **roll up** into the frame in 1.5 s (`tarpPose` gives the curtain height factor and the bundle growth; `view.tickTarp`, which also runs behind the see-through hangar menu) while a rolled bundle grows along each beam, and stay rolled up (a loaded game with the key shows them rolled at once). The curtains stop being solid half way, then the machine works as before. The tank is already full from the first park.
- **Saves:** a save that owns `machine` loads uncovered at once (no sliding); the hangar open but no key: parked and covered; the hangar locked and no key: nothing placed until it is opened.
- Its position, heading, bed load and fuel are saved.

**Getting in and out:**
- E near its cab door gets you in (`E — get in`), and E again gets you out next to the door.
- While you're in:
  - the hotbar is replaced by a small machine bar: bed load, grab size and fuel;
  - your thirst stands still (designer change 2026-12-16: you don't get thirsty in the machine);
  - you can't throw, scoop or use items.

**Driving:**
- W/S drive; A/D steer like a car on wheels (only while rolling, reversing swings the nose the other way) and turn on the spot with tracks, with a top speed a bit faster than sprinting on foot.
- It drives on land only (designer, 2026-12-13): it stops at the waterline and never drives into the sea, so it can't leave the
  hangar until there is land in front of it.
- It collides with the island's solid things. It can't enter the hut; it can enter its own hangar.
- When parked, it is a solid obstacle for the player.

**The view:** first person from the cab, eye height about 2.5 m in the small look and higher in the bigger ones. The crane is visible
to one side.

**Fuel (designer: the same fuel as the pumps, a big tank, low use, upgradable in the hangar):**
- It burns the same cauldron fuel as the motor pumps, but **slowly: 1 fuel per 30 s** of driving or sucking sand.
- **Every grab costs fuel too (designer's ask):** 1 fuel per 10 grabs (0.1 fuel each), on top of the driving time. A grab is
  refused with an empty tank.
- Standing still without driving, sucking or grabbing burns nothing.
- **Fuel tank ladder** (in the hangar): **100 → 200 → 400 → 800 fuel**. The 100-fuel tank comes with the machine, so even the first
  tank lasts about 50 minutes of work. The three larger steps are hangar upgrades and count toward the machine's look like the
  other ladders.
- **Refuelling with the machine's own hose (designer's ask):** park next to the fuel cauldron and **hold E** (`E — suck fuel`). The
  same side hose swings over the cauldron and sucks its ready fuel into the machine's tank (about 5 fuel/s), with the phase-1
  swirl in the cauldron (a dark, oily version). It stops when the tank is full or the cauldron has no ready fuel.
- The jerrycan still works too: F at the machine pours the can in.
- With no fuel it can't drive or work, and the hint says so.

**Rules settled after the builder check (designer: "jó"):**
- The sand on the bed belongs to the machine: passing out or drowning doesn't empty it.
- Quitting while in the machine resumes standing next to it. The machine keeps its spot, bed and fuel.
- Bed sand only leaves through the grab; it can't be banked at the workbench.
- The wheelbarrow tips its whole 60 in one click, in a big circle (about 4 m).
- The grab drop reuses the hand-throw rules (`canBuildAt` at the aim point, all or nothing). Its radius grows with the grab size,
  about 3 m at 20 and 5 m at 100.
- Collision is one circle per look (about 1.5 / 2.2 / 3.2 m). The hangar door is wide enough for the giant look.

**The hourglass pile grows with the machine (designer: option A):**
- Once you own the machine, the pile's cap (`PILE_MAX`, 300 today) becomes the **larger of 300 and the machine's bed size**
  (600 / 1200 / 2400 with the bed upgrades).
- The hourglass still runs at its own speed (the crack ladder), so no extra sand is made. The pile just keeps growing while you do
  other things instead of stopping at 300, and a big bed can be filled in one go.
- The pile model is already drawn for 0..`PILE_MAX`. Above 300 it keeps the full-size look, or grows a little more if it still looks
  right; that's the builder's call.

**Sucking sand at the hourglass:**
- Park next to the hourglass (within reach) and **hold E** (`E — suck sand`).
- The side hose swings to the pile and sucks sand onto the bed at a steady rate (about 15 sand/s), until the bed is full or the pile
  is empty.
- The swirl from phase 1 shows on the pile (sand version).

**The crane grab** (the only way sand leaves the bed):
- You look where you want the sand and **click**. The crane swings out, opens over the bed, closes on a load (the grab size, or what
  is left), swings to the aim point, and opens to drop it.
- One grab takes about 1 s, which limits how fast it works.
- The drop is a thrown-sand drop at the aim point, with a radius that grows with the grab size. It follows the same `canBuildAt` rules
  as hand throwing: only shallow water, land at the beach height cap, or inside your drained wall. A red ring and a refusal shake
  mean you can't drop there.
- The reach (how far from the machine it can drop) grows with the look: about 6 m, 9 m, then 13 m.

**Upgrades (in the hangar):**

| Ladder | Steps |
|---|---|
| Bed | 300 → 600 → 1200 → 2400 sand |
| Grab | 20 → 35 → 60 → 100 sand per grab |
| Fuel tank | 100 → 200 → 400 → 800 fuel |

- **The look** is the average of the owned machine ladders, in the same style as the furnace's `lookStage`:
  - low → the Unimog-like look;
  - middle → the medium look;
  - top → the giant crawler.
- Prices are coins only, steep, and set in config. Suggested: bed 2000 / 6000 / 15000, grab 2000 / 6000 / 15000. The builder may
  balance them.

### Phase 4: the rest of the machine

**The seawater tank:**
- A flat tank under the bed.
- With the side hose in water (parked in the sea, or at your placed wall), hold E to suck seawater in.
- At your wall it drains the wall like a pump, at a fast rate.
- Parked at the furnace, F empties it into the furnace (and its reserve tank).
- Ladder: none → 200 → 400 → 800 sips.

**The treasure bag:**
- A big box or bag on the back.
- Out of the cab, F at the back of the machine moves the finds you carry into it, and E at the back takes them out again.
- Its finds also count in the shop's "Sell all" when the machine is parked within about 20 m of the shop hut.
- Ladder: none → 10 → 20 → 40 finds.

**The fresh water tank:**
- A tank on the back for drinking water.
- Parked at the pond, hold E to suck fresh water in.
- In the cab you drink from it automatically when thirsty.
- Out of the cab, E at the back refills your mug.
- Ladder: none → 20 → 40 → 80 sips.

The phase-4 ladders also count toward the machine's look.

## Left to the builder

- Exact models, colours and proportions of the hangar, the wheelbarrow and the three machine looks. Keep them in the game's low-poly
  style, original, with no brand marks.
- Exact prices of the machine upgrades, the fuel burn rate, the turn speed and the camera height per look, within the numbers above.
- How the phase-1 swirl is drawn, within the cheapness rule.
- Where exactly the hangar stands, as long as it's opposite the hut, on land, near the shore and clear of the pond and paths.
- Whether to generalise the hut lock code or add a second lock.
- The machine bar's layout.

## Constraints and checks

- Vite 5, Three.js 0.160, plain ES modules, Vitest; no new runtime dependencies.
- Pure rules in `src/game/*` with tests; rendering in `src/render/*`; tuning in `src/config.js` / `src/game/upgrades.js`.
- Saves stay backward compatible: old saves load with no hangar key, no machine and no wheelbarrow.
- Every phase passes the project checks: `npx vitest run`, `npx vite build`, `node scripts/perf-check.mjs` → PASS, and Playwright
  screenshots looked at before sign-off.
- Docs: update the main spec, README (controls) and docs/PROJECT.md as each phase lands.

## Designer changes (2026-12-15): crane bench, crane seat, get in from any side

- **Crane bench in the hangar:** a workbench with a crane arm and an engine on it, standing inside the hangar (its own
  station, E opens its menu). Four ladders, coins, each with a start step and three bought steps, only sold once you own the
  machine key:
  - **Arm reach:** 6 → 9 → 13 → 18 m (2000 / 6000 / 15000). The reach no longer depends on the machine's look.
  - **Crane speed:** one grab-and-drop 1 → 0.7 → 0.5 → 0.35 s (1500 / 5000 / 12000).
  - **Engine:** top speed 11 → 13 → 15 → 17 m/s (2000 / 6000 / 15000), reverse scales with it.
  - **Suction:** 15 → 25 → 40 → 60 sand/s, fuel suction scales with it (1500 / 5000 / 12000).
  They count toward the machine's look like the bed / grab / tank ladders.
- **Get in from any side:** `E — get in` works anywhere within about 1.5 m of the machine's circle (not only at the cab door),
  as long as no wall is between you and the machine.
- **The crane seat:** the sand comes off the bed only from the crane seat at the back of the machine (the cab no longer
  aims or clicks). Get out, walk to the back, `E — crane` gets you into the seat. There: **W** pushes the arm out, **S** pulls
  it in, **A / D** swing it left / right, the ring on the ground shows where the grab hangs (red where the sand can't go or
  the bed is empty), **left click** drops a grab-load there (the grab dips to the bed, swings back over the ring and opens).
  `E` gets you out again. The mouse looks around from the seat; the view sits a little above and behind the crane.
  *Built (2026-12-15):* the seat is on the model of every look (a platform on the rear that runs into the chassis frame, a step under its end, a
  seat with a backrest on a post, left of the crane post, facing back). `E — crane` shows within 1.6 m of the spot behind the platform
  (`seatSpotWorld`, no wall between, no tarp); where the cab entry also applies the closer one wins (distance to the spot against the distance
  to the circle edge). The machine holds `crane: { yaw, ext }` (yaw 0 = straight back, positive = to the operator's left, clamp +-2.6 rad; ext = metres
  from the crane post along that line, clamp 1.5 .. reach; saved, default 0 / 3). **W / S** change ext at 2.4 m/s, **A / D** yaw at 0.7 rad/s (designer change 2026-12-18: was 4 / 1.2; boom 0.3 lift/s, cable 1.2 m/s), both times
  min(craneMoveCap 1.45, (1 / grabTime)^0.35) (the crane speed ladder now only gently speeds the moves), nothing while a grab runs. The ring (radius = drop radius) sits at `craneTarget` and is red when `grabBlock`
  refuses for the sea / the reach, or the bed is empty or the tank dry; the reach is measured from the crane post. Click with the ring free starts
  the grab (it dips to the bed, swings back over the ring, opens; the sand drops at the ring as it was at the click), a refused click shakes the
  machine bar. The boom follows `crane` live (and stays folded over the bed under the tarp). The seat's eye is above and behind the crane; the
  mouse looks around relative to the machine, the hands are hidden, the machine bar shows. `E` gets you out (the back side first).
  The cab only drives and sucks (hold E); its aim ring and click-to-grab are gone.
- **Crane post at the rear, boom lift, cab entry only from the front (2026-12-15, designer: "at the back by the bed you shouldn't be able to get into
  the cab, there should be some way to raise the arm, and the arm shouldn't come out of the middle of the bed"):**
  - *The post moved off the bed:* the crane column stands on a **rear deck** behind the bed (a slab across the machine, tucked under the bed floor, the
    chassis frame and the rear bumper) at the **right rear corner** of every look; the seat stands on the same deck right beside it (level with the post,
    the operator still faces back) and the ground spot is behind the deck. `MACHINE.looks[i].post` / `.spot` follow (small look: post x -0.5 / z -1.7,
    spot 0.3 / -2.6; medium -0.66 / -2.5 and 0.52 / -3.82; giant -1.1 / -3.65 and 0.6 / -5.57), so `postDir`, `craneTarget` and the reach of `grabBlock` are
    measured from the new post. The sand heap and the bed stay clear of the column (its front edge is at least 5 cm behind the bed rim). The grab's dip
    goes forward from the post into the bed; the folded arm (tarp on) lies over the bed. Because the post is at the back, the swing is limited to
    +-1.6 rad (was 2.6) so the ring can never land on the machine itself.
  - *Seat behind the column (2026-12-16, designer: "Can the crane bar be behind the seat? When I turn left I can't see because of the thing"):* the seat no longer
    stands beside the column but **directly behind it** (same x, the backrest 5 cm short of the column's foot), so the operator faces backwards with the column
    at their back and the view to the back, left and right is clear (checked at 0 / 60 / 90 degrees both ways). The column is slimmer at the foot (0.22 x the crane size)
    and moved a little forward, still 5 cm clear of the bed rim: post z -1.66 / -2.39 / -3.41 (small / medium / giant), x unchanged; `spot` has the post's x and lies behind
    the deck's rear end (z -2.75 / -3.95 / -5.6). The eye is 0.46 / 0.63 / 0.89 m behind the post's axis and more than half a metre under the turret, so the boom swings
    overhead and never through the camera; each look has an `extMin` (1.6 / 2.2 / 3.1 m, the shortest arm from the post) so the grab never hangs at the operator's head.
    The deck reaches further back, so the tarp frame's rear beam moved from z -2.75 to -2.95 (the small look now ends at z -2.65, still 0.3 m clear). The yaw limit stays
    at +-1.6 rad: with a longer deck and the short arm a wider swing puts the ring on the rear wheel.
  - *Lift:* `crane.lift` 0..1 (default 0.3, saved, clamped on load, older saves get the default). **Space** raises the boom, **Shift** lowers it (0.5 per second
    at crane speed 1, scaled by the crane speed like W / S / A / D, nothing while a grab runs). The ring stays `ext` metres from the post; the boom pitch
    runs from 0.1 rad (lift 0) to 1.0 rad (lift 1), the telescoping length follows so the tip hangs right above the ring, and the cable gets longer so the
    jaws still hang just above the ground. The tip never rises above 6 crane sizes over the turret (`MACHINE.craneRise`; a long reach at full lift just
    flattens the boom) and never sinks below the turret. With nobody in the seat the arm keeps its last pose. The hint reads
    `E — get out · W/S arm · A/D swing · Space/Shift boom · R/F cable · click drop` (since the cable control below).
  - *Entry:* the cab (`E — get in`) only works from the front and from the sides alongside the cab: your position along the machine's heading must be ahead of
    the cab's rear wall minus 0.3 m (`MACHINE.looks[i].cabRear`, checked in `entryKind` through `forwardOf`), on top of the range / no-wall checks. Behind
    that line (the back, alongside the bed) only the crane seat works (`E — crane` within 1.6 m of the spot), else nothing.
- **The cable (2026-12-16, designer: "We can lift and lower the crane, but how do we lift the sand holder (the grab)? The cable."):** `crane.drop` is the
  height of the jaws' tips above their resting spot, in metres: 0 = resting `MACHINE.craneRest` (0.1 m) above the ground over the ring, the maximum
  (`craneDropMax`) = the jaws pulled up until the cable is down to `craneCableMin` (0.35 crane sizes) under the boom tip, so the jaws never touch the
  tip or sink into the ground. The maximum follows the tip (`cranePy` + `boomRise(ext, lift)` per look), so lowering the boom or pulling the arm in pulls
  a high grab back down (clamped after every move, every frame, and on load). Default `MACHINE.craneDrop` = 2 m (about halfway for all three looks),
  saved with the machine, older saves get the default. Controls in the crane seat: **mouse wheel** (0.4 m a notch, scroll up = up), **R** raises and **F**
  lowers at 2 m/s x the crane speed; ignored while a grab runs. **F** pours fuel only on foot (in the crane seat it lowers the cable). The cable length
  follows `crane.drop` live; the grab animation dips to the bed and returns to the current hang height, and when the jaws open (grab time 0.78) the sand
  falls (`throwFx.fall`) from the jaws' height to the ground at the ring. Where the sand lands is unchanged. No guide line is drawn.

## Designer change (2026-12-16): the treasure radar lives in the machine

- The treasure radar is no longer a shop item or a handheld device (designer: "The radar should only be in the machine, and be bought in the hangar"). It is a **seventh hangar column**, `Radar` (`mradar`, between the fuel tank and the tracks): coins, 800 / 1500 / 4000 / 10000 for 15 / 30 / 60 / 120 m, `noStats`, locked until the machine key is owned and sanitized to 0 without it. A save that bought the radar in the shop keeps its step in `shop.radar` and gets it as `mradar` once the key is owned.
- In the cab, on the driver's right (model -x), stands a small console with a round screen turned and tilted towards the driver's eye, in all three looks: out of the forward view, readable looking right / down-right. Present only when the radar is owned; drawn only while you sit in the cab (not the crane seat, nothing on foot), about 10 times a second. The screen shows the machine in the middle with its heading up and the 25 most valuable finds in range. Details: main spec §7.23.

## Designer changes (2026-12-16): pick up the sand from the truck bed by hand

"And let me be able to pick up the sand from the truck bed." The automatic grab cycle is gone; the crane is fully hand-operated.

- **Swing over the bed:** the arm swings all the way round (yaw wraps, no stop), so the grab can hang over the whole bed. The shortest arm
  follows the swing (`extMinAt`): straight back it is still the look's `extMin` (the operator's head), towards the bed it may come in
  close to the post. The boom and turret stay far above the eye at every yaw (tests). Looking forward from the seat the eye leans out to
  the side you look to, so the column does not hide the bed.
- **Pick:** with empty jaws, a click while the ring is inside the bed, the bed has sand, there is fuel (0.1) and the jaws hang down at the
  sand (within 0.25 m): the jaws close (the crane's grab time), up to the grab size moves from the bed into `grabLoad` (saved) and the heap
  shrinks. Over the bed the jaws stop at the sand surface / the bed floor (never through walls or floor); over the rest of the machine at the
  rim, deck, cab roof or wheels.
- **Drop:** with a load, a click opens the jaws: over the bed the sand goes back (up to `bedMax`, the rest stays in the jaws), elsewhere
  it falls from the jaws to the ring's ground point (`grabBlock`: not over the machine, in reach, where sand can lie; what cannot land stays in the jaws).
- **Ring:** yellow = a pick is ready, white = the load can go there, red = the click would be refused (empty jaws away from the bed, too
  high, empty bed, bed full, invalid drop spot); a short message and the bar shakes.
- **Look and bar:** jaws half open when empty, shut with a small sand box between them when loaded (it scales with the load); the GRAB tile
  shows `12 / 20` while holding. The load stays in the jaws when you get out or drive.

## Designer changes (2026-12-16): the Machine grab column's top step is a pour pipe

"At the Machine grab column, the max level should be: instead of the grab, a pipe, and the sand can be poured out."

- **Ladder:** the last step of `mgrab` ('Grab 100') is now **Pour pipe** (same price, 'pours sand straight from the bed'). `machineStats` gives `pipe: true`,
  `grab: 0`, `pourRate = MACHINE.pourRate (30 sand/s) / crane time` (so it scales with the crane bench's Crane speed) and `dropRadius = MACHINE.pipeRadius` (3 m).
  Old saves at that level simply have the pipe; a load left in the jaws (a save from before, or one held when the pipe is bought) goes back into the bed (`returnLoad`), `grabLoad` stays 0.
- **Model:** the cable and jaws are hidden; a corrugated hose runs from an intake (a flared mouth through the bed's rear wall) up the column's left side into the column under
  the turret, a rigid pipe runs along the top of the boom to an elbow at the tip, and a spout hangs from it whose inner tube telescopes down to the ring (R / F / wheel still set the height).
  Parts overlap by a visible margin (no coplanar faces); everything is built once and only shown / scaled per frame.
- **Pouring:** in the crane seat, **hold the left button**: `pourSand` takes rate x dt from the bed (in 0.1 s steps) and lands it at the ring with the throw rules
  (`pourBlock`: bed has sand, not over the machine, in reach, where sand can lie). The ring is yellow where it can pour, red where it can't (one note + shake per press;
  'No room for sand there' once the ground is full: sweep the arm on). A stream of sand (a thin body plus pooled grains) falls from the spout to the ground while it pours and the bed's heap drops.
  No fuel is burnt. Stops when the bed is empty or the button is released.
- **HUD:** the seat hint reads `E — get out · W/S arm · A/D swing · Space/Shift boom · R/F spout · hold click pour`; the GRAB tile shows `PIPE  30 / s`.

## Designer changes (2026-12-17): a water tank under the bed

"An upgrade: under the sand bed a flat box goes in that can hold water, and you suck it up."

- **Upgrade:** a new hangar column `mwater` ('Machine water tank', coins, locked and sanitized to 0 without the machine key, `noStats`): none, then
  100 / 200 / 400 sips (was 60 / 120 / 240 until 2026-12-18) for 1200 / 3000 / 7000 coins (`MACHINE.water`, `MACHINE.costs.water`). It does not count toward the machine's look.
  `machineStats.waterMax` (0 = none); machine state `water` (sips) is saved and clamped to the tank you own (older saves: empty).
  For scale: the evaporator's pot holds 30..160 sips and the pump sacks 20..400, so one full load of the biggest tank fills the biggest pot and starts the reserve.
- **Model:** a flat blue-grey box hung under the chassis frame between the wheels (its top sunk 0.05 k into the frame's underside, clear of the rear deck, the wheels
  and the tracks), two dark straps, and on each side a filler cap with a flange and a level gauge whose blue fill follows the water. Same for the three looks, shown
  only when owned. With tracks the belts hide it from the side (it hangs between them); it shows between the wheels on wheels.
- **Suck water:** in the cab, **hold E** within `MACHINE.range` (6 m) of the machine's edge of open water: the sea (ground below the sea) or the water still inside
  a placed wall (drains `wall.water`); the same rule the hand scoop uses, the pond (a prop, drinking water) does not count. 12 sips/s (`MACHINE.waterRate`),
  burns fuel like sucking sand; refuses `No fuel`, `Water tank full`, `No water here`. The hose swings out to the water (a bit past the shore's edge, the nozzle dipping in) with a water swirl.
- **Unload:** **hold E** within range of the evaporator (or its reserve tank): the water pours into the pot, then the reserve (`pourAmount`, only what fits) at 20 sips/s
  (`MACHINE.unloadRate`), no fuel; refuses `Water tank empty` / `Evaporator full`. The hose points at the funnel, no swirl.
- **Order** when several are in range (`suckTarget`): the evaporator first while the machine carries water (the cauldron stands next to it), then hourglass sand / cauldron fuel (the nearer of the two), then the evaporator, then open water; so next to the
  evaporator you never suck water. Without a water tank nothing changes (a tap of E gets out, anywhere).
- **HUD:** a WATER tile (sips / max) beside Fuel, shown only with the tank; hints `Hold E — suck water`, `Hold E — fill evaporator`.

## Designer changes (2026-12-18): two long tanks and a hose reel

Designer's sketch (side view): cab on the left; on the right the bed with the side suction hose along it; directly below the bed a second long box, the water tank,
as long as the bed, clearly visible from the side and sitting above the running gear (wheels / tracks drawn below it); at the tank's rear end a small box, a coiled hose
reel. "On the side of the tank there'd be a coiled hose you can use, the suction animation like the double motor pump's, you can walk with the hose for a while, then
it gets short (bigger tank = longer hose), and where the machine's speed is upgraded (the crane bench: engine), there the suction power too. Filling (the evaporator
unload from the cab) stays, and sucking is done with the hose."

- **Model:** the tank is two long saddle tanks (one along each side of the chassis frame, 5 cm shorter than the bed at each end, 5 cm wider than the bed floor, sunk 6 cm
  into the frame and 3 cm into the floor, never a shared face), visible from the side with the wheels / tracks drawn below. To make room the whole body (deck, cab,
  crane, eye and crane heights in `MACHINE.looks`) stands higher and the running gear is smaller (small and medium: 0.45 k higher, wheels x0.78, tracks x0.88; the giant only 0.16 m higher on wheels r 0.74 / tracks 1.17 m, as its top may not pass 6.3 m: the turret is 0.4 s tall, the folded boom rises 0.05 s, and a test computes every look's top against the door and the tarp frame). Straps, filler caps and level gauges
  stay. On the left tank's rear end (the side away from the cab door and the crane seat) sits a hose reel: bracket plate, axle, two yellow flanges round a coil of hose
  turns, a crank, and the hose's tail with its nozzle clipped to the tank (hidden while the hose is out). Same for the three looks, wheels and tracks, only when owned.
- **Taking the hose (on foot):** within `MACHINE.hoseRange` (1.5 m) of the reel, machine owned and uncovered, tank owned: `E — take hose`. The hose end goes in your hand
  (`inventory.hose`: `held()` reads `'hose'`, taking the place of the slot's item; refused with sand in your hand). Another slot, swimming, getting into the machine,
  passing out or loading a game puts it back (it is never saved as taken); `E — hang up hose` at the reel does too.
- **Length and leash:** `MACHINE.hose` = 0 / 10 / 15 / 22 m for no tank / 60 / 120 / 240 sips (`machineStats.hoseLen`). You cannot walk further from the reel than that: your
  position is pulled back onto the circle round the reel (`hose.leash`, along the ground) and the hint reads `Hose too short`.
- **Drawn:** a thin tube lying on the ground from the reel's coil to your hand (one mesh, 32 rings rewritten in place: follows the terrain, a drop from the reel, bows
  sideways with slack); the nozzle is in your hand.
- **Sucking:** with the hose in hand, aimed at seawater (the same `waterAt` rules as bare-hand scooping: the sea at the water's edge, or the water inside your wall; the
  pond never counts; reach 4.5 m instead of the hands' 3.2 m) **hold the click**: the machine's tank fills at `machineStats.waterRate` (the crane bench's new fifth
  column `mwsuck` 'Water suction': 8 / 14 / 22 / 35 sips/s for 1500 / 5000 / 12000 coins, `MACHINE.wsuck`) and burns the machine's fuel like sand. Refusals: `Tank full`,
  `No fuel`, `No water here`. While it sucks the shared suction swirl (render/swirl.js, the motor pump's) turns on the water where you aim, the hose's end lies in the water,
  swellings run along the hose towards the reel and the nozzle in your hand shivers.
- **The cab:** hold E no longer sucks water (`suckTarget` has no water target); the evaporator unload (carrying water wins over the cauldron) is unchanged.

## Designer changes (2026-12-19): the machine's stance
Wheels big again (radius half the deck height: 0.62 / 0.90 / 1.14 m) under a lower body, arched mudguards of angled plates joined to the body, tracks tall enough to meet it, all suspension inboard (beams + coil-overs under the chassis frame), the tanks shortened to the space between the mudguards (filler / gauge on the right tank, reel at the left tank's rear end). Small / medium heights dropped 0.18 / 0.30 m; every look's top stays at most 6.3 m (the giant is unchanged).

## Designer change 2026-12-17: machine layout
Crane column directly behind the cab on a pedestal deck (in front of the bed), seat platform with ladder on the right, operator facing back over the bed. Entry zones are disjoint, split at the cab's rear wall (`cabRear`); no entry from the back. Boom: the swing is limited (`craneBlocked`: ring may not go ahead of cab rear wall − 0.1k), documented choice instead of passing above the roof. Rear deck carries the treasure chest (size 20, range 1.6, saved with machine, sellable within 30 m of the hut door) and the hose reel at the rear left corner (take/hang from behind; chest/reel/door/seat nearest wins). The hose sucks water only inside a placed wall (`notwall`); the cab no longer sucks from the sea. Giant ≤ 6.3 m, fits the hangar door 6.8 m and tarp frame.

## Designer change 2026-12-17: the crane seat behind the column, a longer bed per upgrade, a cab dashboard
- **Seat:** the crane seat sits on the pedestal deck directly behind the column (the column at the operator's back), at the bed's front end, a hand's breadth to the right of the middle line (the boom's path along it passes a metre or more above the head); `looks[i].eyeBack` (0.47 / 0.59 / 0.78 behind the post) and `eyeSide` (-0.1 / -0.12 / -0.146). To make room the bed and everything behind it moved back by 0.44 / 0.46 / 0.49 m. The column's nearest edge stays more than 48 degrees off both sideways views, so looking back, left or right only the bed and the sea show. `extMin` (1.37 / 1.68 / 2.09) keeps the hanging grab about 0.9 u (u = sqrt of the look's scale) from the head at every swing. The ladder / ledge on the right and the E spot (`spot.z` at the ledge's middle) are kept; every crane control is unchanged.
- **Bed:** each bed step is longer than the one before, towards the back (`looks[i].bedGrow` x the first step's length: 0 / 15 / 30 / 45 % on the small and medium looks, 0 / 3 / 6 / 9 % on the giant: its tail may not reach the hangar's back wall). The rear axle (the tracks' rear end), the chassis frame and rear bumper, the rear deck with the chest and the hose reel, the tanks (they run under the bed between the arches) and the hose socket move back with it; the front stays. `lookAtStep(lk, step)` (config.js) returns the config look with the grown `body`; `machineStats` spreads it in (plus `bedStep`), so the sand's surface, the jaws' floor and `overBed` match the model at every step. The covered machine (small look, first step) must clear the tarp frame (`TARPFRAME.z0` is now -3.15).
- **Dashboard:** the cab's dash is a low panel across the front (its ends sunk into the front pillars) with a lip along the driver's edge, a steering wheel on a column facing the eye, two round gauges (fuel, water: needles follow `machine.fuel / fuelMax` and `machine.water / waterMax`, `setGauges`) on the left and, on the driver's right, the radar unit (a panel leaning to the eye with a hood, a ring and the round screen) set into the panel; nothing passes through it and the forward view stays clear.


- **Designer change 2026-12-17 (truck key row):** the Truck key is a key row at the bottom of the hangar menu (not a column; `STATIONS.hangar.columns` has no `machine`), bought through the same `machine` step; it is not sold in the shop.

- Designer change 2026-12-18: the cab's front lower panel is now glass (headlamps on the front bumper); the ladder and ledge reach out past the tracks / wheels, spots moved.

## Designer change 2026-12-18: the truck's back end
- **No rear platform:** the reel hangs on brackets on the bed's rear wall, the chest on a shelf on the same wall, the water tank is a horizontal cylinder across the tail behind the rear bumper (0 / 100 / 200 / 400 sips: `MACHINE.water`, one bigger tank model per water step). Chest and reel stay reachable from the ground behind the machine: `MACHINE.chest.range` and `MACHINE.hoseRange` are 1.8 m now.
- **Tracks grow with the bed** (rear end with the rear axle; road wheels evenly spaced, a fourth one once the belt is long: small look from the third bed step).
- **Lamps at night** (designer change 2026-12-24: faked, no real light): a warm additive glow on the ground ahead and two faint beams from the lamps (off by day / under the tarp); an orange beacon on the cab roof glows and pulses.

## Designer change 2026-12-18: the sand vacuum and pouring with the water hose
- **Cab:** hold E now works only on the **fuel cauldron** (`suckTarget` returns 'fuel' or null); the hourglass's sand (`Hold E — suck sand`) and the evaporator unload (`Hold E — fill evaporator`) are gone from the cab (E near them just gets you out).
- **Sand vacuum:** a second hose, thicker and sand-coloured, on its own reel on the truck's **right side** (two pads on the bed's right wall behind the middle, axle along z, a coil of ribbed hose, a wide-mouthed nozzle on its tail). Needs only the machine (no water tank). On foot within `MACHINE.hoseRange` of it `E — take the sand vacuum`
  (`hose.kind` = 'vacuum'; one hose at a time: `takeBlock` says 'out' while either is in hand), `E — put the vacuum back`, length `MACHINE.vacuumLen` = 10 m (the same leash). The nozzle in your hands is wider with a gauge bar on top = `machine.bed / bedMax`. Aimed at the pile's top (the view ray within `MACHINE.vacuumAim` = 1.3 m of it,
  and it within `MACHINE.vacuumReach` = 3 m of your eye) **hold click** = `suckSand` (suction ladder rate, burns fuel); hints `Hold click — suck sand`, refusals `No fuel`, `Bed full`, `Pile empty`, `Too far`. Only the hourglass pile.
- **Pouring the tank:** with the water hose, aimed (within `MACHINE.pourReach` = 2.5 m, ray within `pourAim` = 0.9 m) at the evaporator's funnel / pot / reserve tank **hold click** = `unloadWater` (20 sips/s, no fuel; `Hold click — fill the evaporator`, `Evaporator full`) or at the standing cauldron = `pourIntoCauldron` (adds to its `sea`, up to the recipe, never into a pot holding fuel; `Hold click — fill the cauldron`, `Cauldron full`); `Water tank empty`, `Too far`. Seawater aimed at still sucks in as before.

## Designer change 2026-12-18: truck look pass
- "It looks like a toy truck, it's too square." Same game geometry (every `LOOKS` / config number is unchanged), new shapes in `src/render/machine.js`: three small helpers `loft` (chamfered rectangles swept along an axis: tapers, rakes, bevels), `prism` (an extruded convex polygon) and `revolve` (a profile turned round x), tested in `tests/machine_render.test.js` (closed, outward-facing solids).
- **Cab:** chamfered lower body with a bevelled foot, door seams, a handle and chrome grab rails; the windscreen rakes back 0.16 k under the roof, the side windows lean in 0.05 k (pillars and glass follow); the roof has chamfered edges and a 20 cm sun visor with two work lamps; mirrors on chrome arms; a slatted grille, a slatted radiator apron under the cab's front; an exhaust stack with a heat shield and rain cap behind the cab's left rear corner (kept under the boom's lowest reach).
- **Running gear:** turned tyres with rounded shoulders, a staggered chevron tread and a deep yellow rim (dish, hub, eight nuts); body-coloured arches with a dirt blend and black mud flaps behind every wheel; crawler tracks get grousers all round and toothed sprockets.
- **Body:** chamfered steel bumpers with a yellow-and-black warning panel, red tail lights; stakes and a stiffening rib on the bed's sides (clear of the hose socket, the vacuum reel and the ledge); an aluminium saddle tank (left) and a tool box (right) under the deck between the arches; a lift ram (dark barrel, chrome rod) from a lug on the turret to the boom, re-aimed every frame (hidden while the pour pipe is on).
- **Materials:** the body is `MeshStandardMaterial` (roughness 0.62, metalness 0.04), a less saturated industrial yellow, a darker lower-panel blend, black rubber, one chrome material (one more draw call per look). About 50 k vertices per look (was 32 k).

## Designer change 2026-12-26: third-person truck, crane from the driver's seat, hoses return
This replaces the crane seat (and its entry spot) and the hose leash described above.
- **Chase camera** (`game/truckcam.js`): 9–12 m behind and 5.8–7 m up by truck look, heading eased, mouse orbits (pitch clamped), recentres after 1 s of driving with the mouse at rest, never below ground / sea + 1 m, kept inside the hangar. **C** switches to the cab view (mirrors, dashboard radar); remembered in the settings (`truckCam`). Third person shows the radar as a HUD disc.
- **Crane mode:** **Q** in the truck (machine owned; not while a grab runs). Controls as in the old crane seat; the truck does not drive; the camera looks past the crane at the ring; **E** gets out. The ladder and seat stay on the model as decoration.
- **Arm home:** any throttle outside crane mode eases the arm, swing, boom and grab to the parked pose in about 1 s.
- **Hoses:** `Hose too short` from 1 m short of the length; more than 2 m past it, or on getting into the truck, the hose runs back onto its reel with the toast `Hose back on the reel`.
