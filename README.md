# FRACTURE — Scrolling campaign

Original minimalist geometric precision platformer, built in vanilla HTML, CSS and JavaScript.

## Play in a browser

Play the prototype on GitHub Pages: <https://kyocafe.github.io/Fracture/>.

## Run it locally

1. Extract the entire ZIP into a folder. Keep the `js/` folder beside `index.html`.
2. Open `index.html` in a modern desktop browser. No build step or dependencies.
3. Click the game canvas if it does not already have keyboard focus.

Optional: serve the folder using `python -m http.server 8000` and open `http://localhost:8000` if your browser restricts local files or local-storage persistence. Run that command from inside the extracted folder.

### Controls

| Action | Defaults |
| --- | --- |
| Move left/right | A/D or Left/Right |
| Aim dash up/down | W/S or Up/Down |
| Jump | Space (release early for a shorter jump) |
| Dash | Shift + direction (alone uses facing) |
| Restart attempt | R |
| Pause/resume | Escape |

Use **Controls** to customize keys. Settings are persisted via localStorage when the browser permits it. The game opens on **01 · Faultline**, the first campaign level. Use **Start from** to switch between Faultline, Drift, and the movement practice stations; selecting one starts a fresh run. Clearing Faultline automatically starts Drift, preserving the run timer and death count. **Hitboxes** enables the movement and collision overlay.

### Dash-jump techniques

| Technique | Input (default controls) | Result |
| --- | --- | --- |
| Super | On ground: hold Right/Left, press Shift, then Space | Full-height, high-speed jump; instantly refunds the dash on every valid launch |
| Extended super | Same input, but jump about 133–200 ms after initiating the dash, while supported | Same jump and instant refund; delay changes the launch position |
| Wavedash | Jump; near the apex, hold Down + Right/Left and press Shift; press Space just as you land | Faster, lower jump; retain charge if the ground-refill delay has elapsed |
| Hyper | On ground: press Down + Right/Left + Shift, then Space | Same lower, faster launch as a wave; can be extended too |
| Wall boost | Jump beside a wall, dash Up (or diagonally upward toward it), then press/hold Space while beside it within 200 ms of the dash | Keep upward dash momentum and kick away from the wall. Does not refill the dash |

Use the **Super / extended super** or **Wavedash practice** start. Hold the flight direction to preserve boost momentum, and hold jump for full height. The dash indicator and last dash-jump readout tell you whether the move refunded or retained the charge. Every successful horizontal super (including simultaneous dash + jump and a valid coyote super) immediately returns the single charge. Release and press dash again to use it, even on the next physics tick. Hyper/wavedash still use the original timing-dependent retention rule; jump too late and you get an ordinary jump. If a wavedash dive is too high to reach ground in time, it does not boost.

The simulation retains the 140 ms ordinary dash movement, a 200 ms dash-jump window and a 133 ms normal ground-only recharge delay. The instant horizontal super refund bypasses that delay; it never stacks multiple charges. Super speed is 700 units/s with normal vertical jump velocity; hyper/wave speed is 875 units/s with half the normal vertical velocity. These are Fracture-specific initial values tuned to this prototype, rather than a recreation of another game's exact physics. No special key or separate ability is required.

### Upward wall boost

During or shortly after an upward dash, press and hold jump close to a wall (within 5 game units) to cancel the dash and launch away while retaining its upward velocity. A straight upward dash gives a -650 vertical launch and 340 sideways speed; a diagonal upward dash preserves its roughly 460 units/s components, redirecting sideways velocity away from the wall. The 200 ms window begins when the dash begins, including a short window after dash movement ends. The wall boost never grants a dash refill, requires a new upward dash to repeat, and is cancelled by a ceiling, landing, or spring. Hold the launch direction and jump to maintain the boost.

Movement behavior was researched using the [Celeste community movement guide](https://steamcommunity.com/sharedfiles/filedetails?id=2709090843), a [speedrunning guide](https://avidachievers.com/speedruns/celeste-speedrun-guide/), and [the technique reference](https://wikiwiki.jp/celeste/%E3%83%86%E3%82%AF%E3%83%8B%E3%83%83%E3%82%AF%E9%9B%86). The implementation and course are original.

## What is implemented

- Fixed 120 Hz movement simulation, independent of rendering rate.
- Acceleration/braking, variable jump height, 90 ms coyote time, 110 ms jump buffer.
- Eight-direction normalized dash, grounded and airborne charges, swept AABB collision.
- Super, extended super, lower/faster hyper and wavedash, gradual momentum decay, wall slide, normal wall jump and upward-dash wall boost.
- Spike hazards, deterministic moving hazards, springs and refilling crystals.
- Two long authored stages: **01 · Faultline** (3400 × 780 units), with a big opening super gap, wall boost ascent, linked crystal dashes, a spring climb, a low-ceiling wavedash, a steep descent and timed gaps; **02 · Drift** (4200 × 960 units), with a descending spring route, opposite-side wall boost, elevated supers, crystal chains, moving hazards and a 400-unit final gap combining a super with its refunded air dash. The old scrolling movement course and seven practice starts remain selectable.
- Smooth 960 × 540 camera with horizontal and vertical scrolling, velocity-based lookahead, and boundary clamping. Off-screen gameplay entities are culled from drawing, not simulation.
- Quick reset after death, exit, death count, timer, pause, configurable controls, HUD and debug overlay.
- Original anime-inspired geometric twin-tail girl, animated in Canvas with idle, running, jumping, falling, dashing, boosting, wall sliding, landing and death poses. Silver hair indicates a ready dash; muted lavender indicates a spent dash.
- **The Abyss** (selected environment concept D): original faceted obsidian platforms with fine fracture details and pale lilac collision edges, layered floating monoliths, a broken distant ring, animated violet fog and dust. Coral spikes, mint crystals and gold springs retain distinct silhouettes. Art is drawn procedurally with Canvas, terrain meshes cached per static rectangle, and background effects respect the system reduced-motion preference. No external graphics, sound, or requests.

The campaign starts at the intended hard difficulty instead of requiring a tutorial. Death resets the current stage, including crystals and hazard phase, with no mid-stage checkpoint. The campaign target remains 15–25 authored stages; two are currently complete in the simulation.

## Project structure

- `index.html`: canvas and game controls.
- `style.css`: responsive interface and visual styling.
- `js/player.js`: centralized physics constants, collision, player rules.
- `js/character.js`: render-only procedural character art and animation, independent of physics.
- `js/abyss.js`: deterministic environment renderer, cached obsidian geometry, parallax, haze and dust; no changes to collision geometry.
- `js/rooms.js`: room dimensions, static rectangles, hazards, entities, signs, start/finish locations.
- `js/settings.js`: keyboard bindings and preferences.
- `js/game.js`: game loop, attempts, input orchestration, camera, canvas rendering, UI.
- `tests/`: dependency-free Node tests (Node 18+).
- `AGENTS.md`: full scope, movement contract, original-room progression, and development handoff.

### Authoring room data

A room contains world-space geometry:
- `spawn: {x,y}` uses the upper-left corner of a player hitbox.
- `solids`, `spikes`, `crystals`, and `springs` use `{x,y,w,h}`.
- `hazards` add `endX,endY,period` for a repeating smooth endpoint-to-endpoint motion.
- `finish` is an overlap region; it advances to the next room.
- `stations` are practice spawns; `signs` are world-space text.

The toolbar defaults to Faultline and lists Drift and the separate training practice starts. The campaign intentionally excludes the training room.

## Verification

Run from the project folder:

```sh
node --test tests/*.test.js
```

53 automated tests passed, covering standalone movement, collisions, all eight dash directions, dash-jump windows, extended super, hyper/wavedash, charge timing, momentum, buffering, coyote time, wall jumps, entities, safe stations, scripted routes through each course section, and game-loop/input/settings behavior with a DOM/canvas mock, plus character pose selection, render transforms, charge colors, and isolation from physics. Tests also verify both wall directions, upward dash cancellation, momentum and timing boundaries, level default selection, full scripted input-only simulations of Faultline and Drift from spawn to exit, all 25 valid fixed-step super launch timings in both directions, immediate subsequent dashes, coyote refund, alternate timings for Faultline’s first three challenges, and an integrated two-stage replay verifying camera scrolling, automatic progression, and cumulative run statistics. Art tests verify that the renderer is deterministic, terrain stays within its collision rectangle, off-screen terrain is culled and reduced-motion mode removes background movement. Tests do not require installation of a package.

**Testing limitation:** the original prototype loaded and rendered on GitHub Pages in a real browser. The automated tests check mechanics, character rendering calls and both entire stage routes, but they do not replace human playtesting or feedback about difficulty and input timing.

## Handoff / next action

The movement foundation and first two long campaign stages are built. Before expanding the remaining 13–23 rooms, play Faultline and Drift on a PC and test:
- Does running stop and reverse quickly enough?
- Does jump height feel controllable and responsive?
- Does dash distance and timing feel good?
- Do the super and wavedash feel powerful and reliable? Is the instant super refund responsive? Is the wave extension window easy enough to learn?
- Is the upward wall boost readable and controllable? Are wall jumping and instant resets predictable?
- Do Faultline and Drift feel hard but fair on real input hardware? Do the scrolling camera and whole-stage resets feel comfortable?
- Does the browser layout fit the screen and do remapped keys work?

Tune the constants and adjust the practice course based on that feedback. Then proceed to M2/M3 using AGENTS.md. Final levels, full difficulty tuning, room selection/progression saves, audio, and final polish remain intentionally deferred.
