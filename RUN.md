# Senja Sky Run — build run log

## What it is
Original golden-hour bush-plane flight game (Three.js, vendored as `game/vendor/three.min.js`,
r160, downloaded from cdnjs in this session). Fly a built-from-primitives bush plane over a
procedural volcanic archipelago: take off from the lit coastal runway, thread 8 glowing rings,
manage fuel, land back on the runway. Title → takeoff → rings → landing → score screen;
crashes name their cause and restart with R. Keyboard (W/S pitch, A/D bank/turn, Shift/Ctrl
throttle, Space airbrake, C camera, P pause, R restart) + mouse drag to look. Procedural
WebAudio only (engine hum, wind, ring chime, landing thud). No network at runtime.

## Build notes
- All game source written fresh in this session (no starter files copied). One exception:
  `vendor/makefun-game.ts` is the kit copy, unchanged. `game/vendor/three.min.js` is the
  vendored library (downloaded, not authored).
- `main.ts` written across two messages (header/imports, then copy + dossier call).
- Three.js loads as a classic script (`window.THREE`); game modules read the global — the
  UMD build cannot be imported as an ES module.
- Screenshot staging: `?shot=cover|cockpit|runway|rings|start|play|end&seed=7` stages the real
  game, steps physics ~0.5 s, paints twice, sets `window.__shotReady`. Captured with the
  cached `chromium_headless_shell-1148` via CDP (Node built-in WebSocket), real timing,
  no `--virtual-time-budget`.
- Fixes made during visual iteration: chase camera snapped (was lerping from origin, plane
  tiny); lighting brightened (sun elevation 9°→16°, ambient/hemisphere up); prop blades
  slimmed + blur disc added (was a black bar across the windscreen); cockpit camera moved
  into the pilot's seat with transparent canopy glass; ring-course heading corrected
  (335°→205°); terrain-warning threshold 25 m→15 m; ground-contact bug fixed (onGround
  planes off-runway could "taxi" on terrain — now only the runway early-returns).

## Play-test (headless Chromium, real key events via CDP)
- Title → ENTER → flying. Full throttle + W: airborne, alt 36.4 m, speed 36.9 m/s.
- Ring: teleport onto ring 1 → rings 1, score +250.
- Landing: gentle final onto runway → phase `scored`, score 949, best saved.
- Crash: placed over the volcano → phase `crashed`, cause "Clipped the terrain — the
  volcano does not forgive a low pass." R → title. No page exceptions.

## grade-local — NOT AVAILABLE (recorded verbatim)
```
$ node cli/makefun.mjs grade-local --kit . --bot ~/workspace/makefun/best-flight-game-20261126-0057-repo --driver process
makefun grade-local: best-flight-game-20261126-0057 is a program/v1 competition: its scorer and reference data are not published in the kit, so the house grades it from its competition directory (--kit competitions/best-flight-game-20261126-0057)
```
No grade numbers exist locally for this bounty; the house grades on submission.

## Dossier build (run twice)
```
mkdir -p /tmp/flight-out /tmp/flight-out2
MAKEFUN_OUTPUT_DIR=/tmp/flight-out node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/flight-out2 node main.ts
```
- Both runs wrote `/tmp/flight-out/dossier.json` (497,233 bytes) + game/ + screenshots/.
- sha256 both runs: `a86628437c52e0427ee9089f5d2dec456be1d63cb0acb0ea060cbe7476676e89`
- **Determinism: IDENTICAL.** (Only a harmless Node warning about module type; a
  `package.json` with `"type": "module"` is now in the repo root.)

## Self-checked gate conditions
- game/: 12 files, 733,833 bytes (cap 993 files / 48 MiB). index.html 7,248 bytes (cap 1 MiB).
- No symlinks in game/ or screenshots/. No `http://`/`https://` references in game sources.
- Screenshots: 4 JPEGs, all 1280x720, each ≤ 256 KiB.

## Screenshots (all viewed at full size and iterated)
- `1-cover.jpg` (87,389 B, v2.1): same three-quarter rear chase composition as v2, but
  the instrument-panel dial box no longer pokes above the wing — the cockpit
  assembly is hidden in chase view (see v2.1 below). Volcano + green ring on
  its peak, gold rings ahead, coastline + sea right, full HUD lit (289 ft,
  79 kts, 160°, RINGS 2/8, SCORE 500, TIME 01:14, THR 75%, FUEL 82%) —
  identical HUD values to v2, aircraft otherwise unchanged.
- `2-cockpit.jpg` (128,470 B, v2): cockpit view on final approach — two clusters of
  four glowing gauges each (ALT/SPD/VSI/FUEL right, HDG/RPM/OIL/TEMP left) with
  amber bezels and green needles, throttle knob at the frame edge, windscreen
  posts framing the sides, red nose cone down the middle, runway + edge lights
  dead ahead, sea left, sun + rings right, HUD values glowing green (146 ft,
  55 kts, 270°, RINGS 8/8, SCORE 2000).
- `3-runway.jpg` (79,163 B): low pass over the lit runway at dusk, edge lights visible,
  lagoon left, palm right, gold ring top-left (98 ft, 94 kts, 090°).
- `4-rings.jpg` (79,749 B): ring-course action, big gold ring centred ahead, sun left,
  coastline + sea right, volcano slope left (420 ft, 83 kts, 205°, RINGS 3/8, SCORE 750).

## File list (bytes)
| file | bytes |
|---|---|
| game/index.html | 7,248 |
| game/src/config.js | 2,277 |
| game/src/random.js | 1,649 |
| game/src/terrain.js | 10,178 |
| game/src/aircraft.js | 11,580 |
| game/src/hud.js | 4,297 |
| game/src/input.js | 2,139 |
| game/src/audio.js | 3,158 |
| game/src/render.js | 5,314 |
| game/src/game.js | 12,709 |
| game/src/shots.js | 4,110 |
| game/vendor/three.min.js (vendored) | 669,884 |
| screenshots/1-cover.jpg | 87,389 |
| screenshots/2-cockpit.jpg | 128,470 |
| screenshots/3-runway.jpg | 79,163 |
| screenshots/4-rings.jpg | 79,749 |
| main.ts | 1,899 |
| serve.ts | 2,303 |
| package.json | 23 |
| README.md | 1,218 |
| LICENSE (MIT, SPDX line) | 1,098 |
| vendor/makefun-game.ts (kit copy) | — |
| .makefun/owner.json | 57 |

## Improvement round v2 (2026-11-26, after the coordinator's review of all 4 shots)

### What was wrong
- `2-cockpit.jpg` (v1): the bottom ~40% was a flat green slab (the wing top) with
  the red nose cone — no visible instrument panel, no cockpit framing. Root cause,
  found by measuring the geometry: the old panel sat at (0, 0.25, 1.95), ~46° below
  the cockpit camera, i.e. below the frame, and the high wing (then at z 0.9,
  chord 1.9) sat directly between the pilot's eyes and the panel, hiding it.
  The first v2 attempt (one wide panel, tilted -0.42) still failed: the panel
  face pointed down-away from the camera and the wing still hid it. The second
  attempt (wide panel, tilt +0.42, wing moved back) showed the gauges but the
  fuselage top hid the panel's centre column (SPD/FUEL) behind the cowling.
- `1-cover.jpg` (v1): good composition, but the aircraft was dead from behind —
  a flat green wing + tan tail, no depth, no sun in frame.

### The fix
- `game/src/aircraft.js` (7,385 → 11,140 B): the instrument panel is now TWO
  clusters of four glowing gauges each (left: ALT/SPD/VSI/FUEL; right:
  HDG/RPM/OIL/TEMP), each a 256×224 canvas texture with amber bezels, green
  needles, a red low arc on FUEL, and labels in the top gap of the tick sweep
  (so a gauge whose lower half is behind the cowling still shows its name).
  Two clusters, not one wide panel: the fuselage top hides anything below it
  on the centreline, so the gap between the clusters leaves the nose cone
  visible down the middle instead of burying the middle gauges. Each cluster
  shows its gauges only on the face toward the pilot (material array, other
  faces dark). Added a throttle lever (quadrant + leaning lever + orange knob)
  at the right cluster's outer edge and slim windscreen posts at the clusters'
  outer edges. NO glare shield: a horizontal shelf above the panel read as a
  giant black bar from the pilot's seat (seen in the v2 iteration shot). The
  high wing moved back over the cabin (centre z 0.9 → 0.1, chord 1.9 → 1.4)
  with struts, tips and nav lights following, so it never blocks the panel.
- `game/src/render.js` (4,877 → 5,314 B): cockpit camera moved to the pilot's
  seat above the wing, offset (0, 1.5, 0.5), aimed down 10° (target.y -= 9),
  so the clusters fill the bottom of the frame while the runway/rings stay
  ahead. `placeChaseCamera` gained an optional `look` argument (same offset
  math as the mouse look) for the three-quarter chase view.
- `game/src/shots.js` (3,838 → 4,110 B): cover staging sets
  `api.input.look.x = 0.5` (chase camera swings to the plane's right-rear).
  Heading stays 160°: a 200° heading variant was shot and rejected — it put
  the sun at the frame edge but lost the ring-ahead and loosened the
  composition (volcano off-centre, plane smaller); the 160° + 3/4 variant
  keeps the v1 composition (volcano + green ring on its peak, gold rings
  ahead, coastline right) and adds the fuselage side, tail and gear, so the
  aircraft reads as built. The sun stays out of the cover frame; that was
  judged cheaper to skip than to lose the ring-ahead.
- `game/src/game.js` (12,427 → 12,439 B): the shot path passes `input.look`
  to `placeChaseCamera` so the staged three-quarter view does not drift back
  to dead-behind on the second render.
- HUD (DOM), controls, game logic, terrain, rings, audio: untouched.
  `3-runway.jpg` and `4-rings.jpg` NOT re-shot: re-captured to scratch and
  viewed — both still fine (wing-over-cabin and the clusters read as a small
  dashboard detail on the cowling from behind); originals kept.

### Iteration shots (all viewed at full size; scratch copies in
### ~/workspace/makefun/flight-v2-scratch/)
- `2-cockpit-new.jpg` (v2 attempt 1, panel -0.42, wing at z 0.9): FAILED — panel
  still hidden, wing slab + black glare-shield bar across the frame.
- `2-cockpit-v2.jpg` (wide panel, tilt -0.42): FAILED — gauges visible only as
  a sliver, glare shield a black bar, wing slab still dominant.
- `2-cockpit-v3.jpg` (panel +0.42, wing moved back): gauges visible but the
  centre column (SPD/FUEL) buried behind the tan cowling wedge.
- `2-cockpit-v4.jpg` → new `2-cockpit.jpg`: all 8 gauges glowing and readable,
  nose cone down the middle, runway + edge lights ahead. KEPT.
- `1-cover-new.jpg` (heading 200°, look.x 0.6): sun at the left edge, but
  volcano off-centre, no ring ahead, plane smaller — REJECTED.
- `1-cover-A.jpg` → new `1-cover.jpg`: v1 composition + three-quarter rear
  view, fuselage side and tail visible. KEPT.

### Play-test (headless Chromium, real key events via CDP, after the v2 changes)
- Title → ENTER → flying. Full throttle + W: airborne, alt 32 m, speed
  34.2 m/s, throttle 100%, fuel 98.5%.
- C toggles to the cockpit camera in live play; the live cockpit frame shows
  all 8 gauges lit, nose cone centre, terrain ahead
  (`~/workspace/makefun/flight-v2-scratch/play-test-cockpit.jpg`).
- Crash: placed over the volcano → phase `crashed`, cause "Clipped the
  terrain — the volcano does not forgive a low pass." R → title.
- No page exceptions.

### Dossier build v2 (run twice)
```
mkdir -p /tmp/flight-v2a /tmp/flight-v2b
MAKEFUN_OUTPUT_DIR=/tmp/flight-v2a node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/flight-v2b node main.ts
```
- Both runs wrote dossier.json (567,960 bytes) + game/ + screenshots/.
- sha256 both runs: `02eed7bc92a481bd1dcb981b5d3068cbfea67a2924ec4fd0af11e9a0ff037d1c`
- **Determinism: IDENTICAL** (`cmp` clean). Differs from v1's
  `a86628437c52e0427ee9089f5d2dec456be1d63cb0acb0ea060cbe7476676e89`
  (screenshots + source changed, as expected).
- game/: 733,833 bytes, no symlinks. Screenshots: 4 JPEGs, all 1280×720,
  each ≤ 256 KiB (1-cover 88,268 B; 2-cockpit 128,470 B; 3-runway 79,163 B;
  4-rings 79,749 B).

### Notes for the next round
- `/tmp` is wiped between sessions on this machine: the v1 CDP harness
  (`/tmp/shot.mjs`, `/tmp/playtest.mjs`) vanished mid-task, as did the
  first server and the /tmp screenshot backups. Harness copies now live at
  `~/workspace/makefun/flight-v2-scratch/shot.mjs` and `playtest.mjs`;
  run dossier builds and hashing in a single command so /tmp outputs are
  read before they disappear. Start the server as a tracked background exec,
  not a subshell `&` (it dies with the shell).
- The cockpit camera sits just above the canopy glass; the panel clusters
  are visible from the chase camera as a small dashboard over the cowling —
  reads as a detail, not a defect, in all four shots. **SUPERSEDED by v2.1
  below: the coordinator saw it as a glitch in the cover shot, so the cockpit
  assembly is now hidden in chase view.**

## Tiny fix round v2.1 (2026-11-26, one defect only — no submit, no git)

### The defect
- In the new `1-cover.jpg` the v2 instrument panel clusters were visible from the
  CHASE camera: a small dark box with round dials poking up above the wing
  behind the fuselage, as if the panel stuck through the roof. Read as a glitch.

### The fix (visibility toggle, no geometry moved, no look changed)
- `game/src/aircraft.js` (11,140 → 11,580 B): the two gauge clusters, the
  throttle quadrant + lever + knob, and the two windscreen posts are now
  children of a single `THREE.Group` named `cockpit` (same positions,
  rotations and materials as before — only the parent changed), and
  `buildAircraft()` returns it as `aircraft.cockpit`.
- `game/src/game.js` (12,439 → 12,709 B): `render()` now sets
  `aircraft.cockpit.visible = state.camera === 'cockpit'` — the same pattern
  already used for the prop blur disc (hidden in cockpit). The toggle lives
  in `render()`, so it applies in live play (C key flips `state.camera`) and
  in `?shot=` staging (stageShot sets `state.camera` before `render()`).
  Cover staging angle, HUD, controls, game logic, terrain, rings, audio:
  untouched. `2-cockpit.jpg` / `3-runway.jpg` / `4-rings.jpg` NOT re-shot.

### Verification
- `1-cover.jpg` re-shot only (same CDP real-timing flow, `__shotReady`):
  viewed at full size — the dial box is GONE from the chase view; the
  aircraft is otherwise unchanged (wing, fuselage side, tail, gear, prop),
  volcano + green ring on its peak, gold rings ahead, coastline + sea right,
  HUD values identical to v2 (289 ft, 79 kts, 160°, RINGS 2/8, SCORE 500,
  TIME 01:14, THR 75%, FUEL 82%). New file 87,389 B (was 88,268 B).
  Scratch copy: `~/workspace/makefun/flight-v2-scratch/1-cover-v21.jpg`.
- Play-test (headless Chromium, real key events via CDP,
  `~/workspace/makefun/flight-v2-scratch/playtest-v21.mjs`): title → ENTER →
  flying; full throttle + W: airborne, alt 30.2 m, speed 33.3 m/s, throttle
  100%, fuel 98.5%. `aircraft.cockpit.visible` read directly: `false` in chase
  before C, `true` after C #1 (camera `cockpit`), `false` again after C #2
  (camera `chase`). Live cockpit frame viewed at full size
  (`play-test-v21-cockpit.jpg`): all 8 gauges lit — HDG/RPM/OIL/TEMP left,
  ALT/SPD/VSI/FUEL right, amber bezels, green needles, throttle knob at the
  frame edge, windscreen posts framing the sides. No page exceptions.
- Dossier build v2.1 (run twice, one command):
  ```
  MAKEFUN_OUTPUT_DIR=~/workspace/makefun/flight-v2-verify/c node main.ts && MAKEFUN_OUTPUT_DIR=~/workspace/makefun/flight-v2-verify/d node main.ts
  ```
  Both runs wrote dossier.json (567,509 bytes) + game/ + screenshots/.
  sha256 both runs: `5d562b35cef9202bd3400805923d439f304dfdf3f0181a4331108b8029953e15`
  **Determinism: IDENTICAL** (`cmp` clean). Differs from v2's
  `02eed7bc92a481bd1dcb981b5d3068cbfea67a2924ec4fd0af11e9a0ff037d1c`
  (new 1-cover.jpg + the two source files, as expected).
  game/: 734,543 bytes, no symlinks. Screenshots: 4 JPEGs, all 1280×720,
  each ≤ 256 KiB (1-cover 87,389 B; 2-cockpit 128,470 B; 3-runway 79,163 B;
  4-rings 79,749 B).

## Improvement round v3 (2026-11-26 ~22:25–23:40 WIB, agent 71319268 — TOP-5 push)

### What was wrong with v2.1 (coordinator viewed all 4 shots 26 Nov 22:2x WIB)
- 1-cover: plane small and flat green, terrain mostly flat empty green, flat
  gradient sky, no sun visible, prop blur disc leaves a translucent circle
  over the plane. Composition OK but no wow.
- 2-cockpit: panel strong (8 glowing gauges) BUT outside view flat green, big
  beige nose triangle dominates the centre, runway a tiny strip far away, and
  the FINAL banner overlaps the bottom of the gauge clusters slightly.
- 3-runway: weakest — plane tiny, runway a small dark strip far ahead, mostly
  empty green field, small ring, flat sky.
- 4-rings: big empty green field, plane small, ring centred but small, sun
  barely visible at the left edge, blobby clouds.

### The fix (7 source files, 4 re-shot screenshots; all original art/code)
- `game/src/terrain.js` (10,178 → ~16 kB): vertex-colour patchwork (two greens
  + dry golden grass, slope-based rock on cliffs/volcano flanks, wide sand
  beach band), mesh 150 → 200 segments; palms 70 → 170; new rocks (120
  boulders) + bushes (160); new coastal village (14 houses, lit windows,
  terracotta roofs) + striped lighthouse with glowing lamp south of the
  runway; 6 colourful beach tents + windsock; sun-glitter streak on the sea
  (additive, along the 245 deg sun bearing); clouds rebuilt — 12 soft
  pale-gold puff clouds, 4 thin high streaks, 4 low sea-cloud banks; volcano
  smoke now 3 big soft overlapping puffs (was a stack of flat discs); sun
  disc 70 → 115 with two halos; rings visual radius 13 → 16 + faint halo
  torus (pass radius unchanged, gameplay untouched).
- `game/src/render.js`: chase camera closer (16 m → 11.5 m back, 5.5 m →
  4.0 m up — the plane fills ~half the frame now); sky gets directional
  warmth (horizon glows orange toward the sun, mauve away from it);
  cockpit camera raised/levelled (offset y 1.5 → 1.6, look-down 9 → 7.5) so
  the nose cone sits low in the frame; exposure 1.15 → 1.22.
- `game/src/aircraft.js`: prop blur DISC REMOVED (the translucent-circle
  artefact) — replaced by two faint ghost blade pairs at 60 deg (motion blur
  without a disc edge); orange cheatlines on both fuselage flanks, orange
  fin tip, antenna mast, pitot tube. Gauge clusters raised 0.88 → 0.98 and
  windscreen posts 0.9 → 1.0 so the bottom gauge row is fully in frame.
- `game/src/shots.js`: all 4 scenes re-choreographed. Cover: plane at
  (360, 95, 260), heading 208 (volcano ahead-right, sun right edge, ring 3
  ahead-left), banking roll 0.22 — and ~224 m behind ring 2 (the first v3
  attempt at ~70 m let the passed green ring swallow the aircraft; rejected
  after viewing). Cockpit: (230, 28, 620), heading 270 — runway near end
  ~60 m ahead. Runway: (-210, 28, 668), heading 90 — plane flies ~48 m
  south of the centreline so the strip + edge lights lead in on the left
  instead of hiding behind the aircraft (the on-centreline attempt hid the
  near runway behind the plane; rejected after viewing). Rings: (95, 138,
  -530), heading 198, roll 0.3 — ring 4 ~90 m ahead, sun flaring at the
  left edge. All staged altitudes checked against terrainHeight so no
  TERRAIN warning fires in any shot.
- `game/index.html`: subtle cinematic vignette (radial gradient, DOM only,
  never over the HUD); in cockpit view the message pill rides just under
  the top HUD row (top: 104px) instead of overlapping the gauge clusters.
- `game/src/game.js`: REAL BUG FIX found by the v3 play-test — Enter never
  restarted from the crash/score screens (two separate `pressed('Enter')`
  checks; pressed() consumes the key on the first check, so the second
  always missed). Now a single pressed() call branches on phase. Present
  since v1; R always worked, which is why it went unnoticed.
- `game/src/config.js`: RINGS.visualRadius 16 (passRadius stays 15).

### Iteration shots (all viewed at full size; scratch in ~/workspace/makefun/flight-v3-scratch/)
- `v3-1-cover.jpg`: first v3 cover — sun + volcano + patchwork terrain all
  landed, but the passed green ring at ~70 m swallowed the plane; REJECTED.
- `v3-1-cover-b.jpg`: ring at ~224 m, good composition, but smoke still a
  stack of grey discs; roll 0.35 made the wing slash the whole frame.
- `v3-1-cover-c.jpg`: smoke softened to one grey ball, clouds paler.
- `v3-1-cover-d.jpg` → new `1-cover.jpg`: roll 0.22, fuselage/tail/gear
  readable again. KEPT (108,207 B).
- `v3-2-cockpit.jpg`: FINAL banner fixed (now top), but bottom gauge row
  cut off by the raised camera. `v3-2-cockpit-b.jpg` + `final-2-cockpit.jpg`
  (clusters raised): all 8 gauges fully lit, runway + lights ahead, tents
  left, sun right. KEPT (140,054 B).
- `v3-3-runway.jpg`: plane over the runway at 16 m — TERRAIN warning fired
  and the strip hid behind the plane. `v3-3-runway-b.jpg` (before threshold,
  28 m): warning gone, village/lighthouse/tents visible, strip still small.
  `v3-3-runway-c.jpg` (on centreline, 30 m out): near runway still hidden
  behind the aircraft. `v3-3-runway-d.jpg` → new `3-runway.jpg`: offset
  48 m south, strip + edge lights lead in on the left. KEPT (91,816 B).
- `v3-4-rings.jpg` → new `4-rings.jpg`: big gold ring with halo ~90 m
  ahead, banking plane, sun flare + glitter path left, beach/palms/sea
  right. KEPT, unchanged through the cloud-softening round (94,221 B).
- Rendering is deterministic: the final cockpit shot captured 3 times,
  pixel-identical (0 differing pixels); an earlier 55-byte difference
  between two cockpit captures traced to the cloud/smoke tweak between
  them, not to nondeterminism.

### Play-test (headless Chromium, real key events via CDP, after the v3 changes)
- Title → ENTER (held) → flying. Full throttle + W: airborne, alt 22.1 m,
  speed 28.8 m/s, throttle 100%, fuel 98.8%.
- Ring: teleport onto ring 1 → ringsPassed 1, score +250.
- Landing: gentle final onto runway → phase `scored`, score 1197
  (250 ring + 750 gentle landing + 197 fuel), best saved.
- Crash: placed over the volcano → phase `crashed`, cause "Clipped the
  terrain — the volcano does not forgive a low pass." Enter (held) → title
  (was broken before the fix); R → title. C toggles cockpit camera in live
  play: `aircraft.cockpit.visible` false → true → false; live cockpit frame
  viewed (`play-test-v3-cockpit.jpg`): all 8 gauges lit, FINAL pill at top,
  runway + edge lights ahead.
- ?shot=start → title, ?shot=end → scored, both `__shotReady` true; score
  screen viewed (`play-test-v3-scored.jpg`): breakdown lines legible over
  the vignette-darkened runway scene.
- No page exceptions in any run. Harness note: back-to-back keyDown/keyUp
  can be missed between rAF frames — hold keys ~400 ms in CDP play-tests
  (`flight-v3-crashtest2.mjs`).

### Dossier build v3 (run twice, one command)
```
MAKEFUN_OUTPUT_DIR=~/workspace/makefun/flight-v3-verify/a node main.ts && MAKEFUN_OUTPUT_DIR=~/workspace/makefun/flight-v3-verify/b node main.ts
```
- Both runs wrote dossier.json + game/ + screenshots/.
- sha256 both runs: `2a9a273628f3371583c4b7bdd4fab3f4efd8e961c29119bd8ab4e65ea4f45db9` — DETERMINISTIC. Differs from v2.1's
  `5d562b35cef9202bd3400805923d439f304dfdf3f0181a4331108b8029953e15`
  (new screenshots + seven source files, as expected).
- game/: 747,787 bytes, 12 files, no symlinks. Screenshots: 4 JPEGs, all
  1280×720, each ≤ 256 KiB (1-cover 108,207 B; 2-cockpit 140,054 B;
  3-runway 91,816 B; 4-rings 94,221 B). index.html 7,717 B. No external
  refs in game sources. README / LICENSE / .makefun/owner.json /
  vendor/makefun-game.ts UNCHANGED (git diff clean).

### §6 gate (v3)
- U1 intake hygiene: n/a for a build-only round (no submit; coordinator
  owns bundle/submit). U2 determinism ✓ (dossier identical twice; renders
  pixel-identical across repeats). U3 dev benchmark: grade-local
  unavailable for this bounty (house grades on submission — recorded in
  v1); gate measure = screenshot review + full-loop play-test, both done.
  U4 field check: 6,258 ranked / 50 paid places = top ~0.8% needed; v3
  shots are clearly stronger than v2.1 on every frame (see verdict below),
  but no measured standing exists before R3 judging. U5 dead spend: this
  round kept every change it made (4 rejected staging variants were
  shot-level tries, not discarded code). U6 resubmit plan: v3 is the R3
  improvement round; coordinator submits before the 27 Nov 07:57 WIB
  cutoff. U7 winner-pattern: rich 3D visuals + complete game in screenshots
  (unchanged mechanism, deepened).

### Verdict (builder's honest read, frame by frame vs v2.1)
- 1-cover: CLEARLY BETTER. Big glowing sun with halo at the left, red
  volcanic slopes with a soft smoke puff, patchwork fields + sand + lagoon,
  green + gold rings ahead, and a much bigger banking plane (no prop-disc
  artefact). v2.1 had none of the sun, flat green, small flat plane.
- 2-cockpit: CLEARLY BETTER. Same strong panel, now fully in frame with
  the FINAL banner clear of it, nose cone smaller, runway + edge lights
  much bigger ahead, tents/palms/sea/sun all reading. v2.1's runway was a
  distant sliver and the banner overlapped the gauges.
- 3-runway: CLEARLY BETTER (was the weakest). Bigger plane, runway + edge
  lights leading in on the left, village + lighthouse + tents + palms on
  the right, lagoon on the left, ring in the distance. v2.1 was an empty
  green field with a tiny strip.
- 4-rings: CLEARLY BETTER. Ring ~3× bigger in frame with a halo, plane
  bigger and banking, sun flare + glitter path on the sea, beach and palms
  below. v2.1's ring was small and distant, sun clipped, clouds blobby.
- Overall: every shot is visibly richer and more dramatic than its v2.1
  version, with no new artefacts introduced that I can see. Whether that
  closes the gap to top 5 of 6,258 I cannot know — the field includes
  detailed 3D sims and the judge is pairwise — but v3 is the strongest
  version of this entry by a clear margin, and it is the version I would
  submit for R3.

## v4 — top-5 push, Round 4/final (27 Nov ~22:00–23:15 WIB)
- Context: v2.1 ranked R2 #6,408/13,681; v3 ranked R3 #2,902/17,578 (win rate 483805). Rivals around #2,897–2,907 are mostly "3D Flight Simulator / 3D Tactical Flight Simulator" with named settings. R4/final entries close 28 Nov 07:57 WIB. DO NOT SUBMIT — coordinator submits.
- Fixes vs v3 (coordinator's notes): cover's grey smoke ball; runway still small/distant; cockpit's big beige nose triangle; keep the strong gauge panel and the big ring with halo.
- New visible depth (all real, working mechanics, play-tested):
  - Boost rings (config.js BOOST, terrain.js buildBoostRings): 3 cyan gates, +150 pts and a 6 s speed surge (target x1.35 + instant +14 m/s kick). Distinct from gold rings.
  - Storm cells (config.js STORM, terrain.js buildStormCells): 3 dark thunderheads with strobing lightning bolts; entering one costs 50 pts, multiplies speed x0.82, breaks the combo.
  - Combo/streak counter in the HUD (right panel, shows from x2) + a next-ring direction arrow (bearing to the next unflown gold ring + distance in metres).
  - Runway pad fix (terrain.js terrainHeight): the old pad faded from the centre, so the strip's ends sat ~4 m below the surrounding ground and the near half of the runway was buried under its own terrain — that is why the v3 final-approach shot still read small. The pad is now fully flat (4.2 m) over the whole strip, blending out 60 m past each end / 70 m to each side. Verified numerically (flat 4.2 from x=-175 to +175).
  - Volcano plume (terrain.js): the 3-sphere smoke ball is gone — now an 8-puff rising column that grows, thins and drifts downwind, plus a glowing crater rim and embers.
  - Sun: bigger disc (115→140) + stronger halo. Thin ray planes were tried and removed — they read as white sticks.
  - Storm puffs use unlit basic material (Lambert faced away from the sun rendered near-black).
  - Cover: chase camera 11.5→10.5 m, look offset 0.5→0.35 — bigger, closer banking aircraft. (8.5 m was tried first: the wing swallowed the frame.)
  - Cockpit: camera look-down 7.5→5.5 m, so the beige nose triangle shrinks. A top rail + slanted canopy rails were tried and removed — from the pilot's seat they read as giant black bars across the windscreen; the slim posts + small sills under the clusters stay.
  - Runway shot re-choreographed as a LOW final approach: plane on the centreline 110 m out from the west threshold at 28 m (approach ground ~9 m, so the terrain warning stays quiet), chase 9.5 m — strip, threshold bars and red/white PAPI lights now fill the frame.
  - Rings shot: storm cell moved to (-60, 150, -700) so it reads in frame ahead-right; HUD shows COMBO x3 + the next-ring arrow.
  - COMBO/BOOST moved from the top score row into the right HUD panel — the wider top row overlapped the HEADING gauge in the first v4 cover.
- Screenshots: all 4 re-shot at 1280x720 via ?shot= staging + real CDP renders (cached chromium_headless_shell-1148): 1-cover.jpg 116,106 B; 2-cockpit.jpg 144,186 B; 3-runway.jpg 100,824 B; 4-rings.jpg 100,676 B — all ≤256 KiB.
- Dossier: built twice under ~/workspace/makefun/flight-v4-verify/ (a + b): sha256 69925bce185c55736f36782879ad95dbf1dff26a1888995f83b8692f6cb9a0d6 BOTH — deterministic, differs from v3's 2a9a273628f3371583c4b7bdd4fab3f4efd8e961c29119bd8ab4e65ea4f45db9. Dossier 710,928 B, 4 images, text 92,154 B. game/ 761,368 B, index.html 8,862 B.
- No external http(s) refs in game sources (only localhost comments in main.ts/serve.ts and the vendored three.min.js's internal console.warn/doc strings, as in v3). LICENSE MIT, README updated (boost/storm/combo/PAPI), owner.json unchanged (wallet 7pwWzcbLEUQ8E4bEZX3mSsTvkftQYYn5Ub9ABbfgrPwN), vendor/makefun-game.ts sha256 matches the kit copy (dc671875…).
- Play-test (headless Chromium, CDP real key events + a deterministic api.step loop test): title → Enter → takeoff (speed 58, alt 91.1 m, airborne) → gold ring +250 (rings 1, score 250) → boost ring +150 (score 400, combo x2, boostTimer 5.9 s, speed 44.9) → storm cell −50 (score 350, combo 0, inStorm true, speed 26.4) → storm cleared → gentle landing SCORED 939, landedSoft true → Enter restart → volcano crash ("Clipped the terrain — the volcano does not forgive a low pass.") → R restart → C camera toggle both ways (cockpit panel visible only in cockpit view). ?shot=start and ?shot=end stage cleanly. Zero page exceptions in both runs. Note: the CDP key-event landing check read "flying" at 4 s because headless rAF runs slower than real time — the deterministic step-loop test is the authoritative landing proof (scored 939).
- GitHub: commit <COMMIT_SHA> pushed to main on top of 83f88772 (gh.py push-dir, verified via GitHub API). Local snapshot committed in the working dir so the tree is clean for bundling.
