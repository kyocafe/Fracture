# FRACTURE — M1 movement prototype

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

Use **Controls** to customize keys. Settings are persisted via localStorage when the browser permits it. Use **Practice start** to jump directly to a station; selecting one starts a fresh run from that location. **Hitboxes** enables the movement and collision overlay.

### Dash-jump techniques

| Technique | Input (default controls) | Result |
| --- | --- | --- |
| Super | On ground: hold Right/Left, press Shift, then Space | Full-height, high-speed jump; early jump spends the dash |
| Extended super | Same input, but jump about 133–200 ms after initiating the dash, while supported | Same jump, retains a dash charge |
| Wavedash | Jump; near the apex, hold Down + Right/Left and press Shift; press Space just as you land | Faster, lower jump; retain charge if the ground-refill delay has elapsed |
| Hyper | On ground: press Down + Right/Left + Shift, then Space | Same lower, faster launch as a wave; can be extended too |

Use the **Super / extended super** or **Wavedash practice** start. Hold the flight direction to preserve boost momentum, and hold jump for full height. The dash indicator and last dash-jump readout tell you whether the move retained the charge. If you jump too early, the boost still works but spends the dash; too late, you get an ordinary jump. If a wavedash dive is too high to reach ground in time, it does not boost.

The simulation retains the 140 ms ordinary dash movement, a 200 ms dash-jump window and 133 ms ground-only recharge delay. Super speed is 700 units/s with normal vertical jump velocity; hyper/wave speed is 875 units/s with half the normal vertical velocity. These are Fracture-specific initial values tuned to this prototype, rather than a recreation of another game's exact physics. No special key or separate ability is required.

Movement behavior was researched using the [Celeste community movement guide](https://steamcommunity.com/sharedfiles/filedetails?id=2709090843), a [speedrunning guide](https://avidachievers.com/speedruns/celeste-speedrun-guide/), and [the technique reference](https://wikiwiki.jp/celeste/%E3%83%86%E3%82%AF%E3%83%8B%E3%83%83%E3%82%AF%E9%9B%86). The implementation and course are original.

## What is implemented

- Fixed 120 Hz movement simulation, independent of rendering rate.
- Acceleration/braking, variable jump height, 90 ms coyote time, 110 ms jump buffer.
- Eight-direction normalized dash, grounded and airborne charges, swept AABB collision.
- Super, extended super, lower/faster hyper and wavedash, gradual momentum decay, wall slide and wall jump.
- Spike hazards, deterministic moving hazards, springs and refilling crystals.
- One scrolling original movement course and seven practice starts.
- Quick reset after death, exit, death count, timer, pause, configurable controls, HUD and debug overlay.
- Original anime-inspired geometric twin-tail girl, animated in Canvas with idle, running, jumping, falling, dashing, boosting, wall sliding, landing and death poses. Silver hair indicates a ready dash; muted lavender indicates a spent dash. No external graphics, sound, or requests.

This is a mechanics sandbox, not the final B-side-difficulty game. The target remains 15–25 authored rooms after movement tuning.

## Project structure

- `index.html`: canvas and game controls.
- `style.css`: responsive interface and visual styling.
- `js/player.js`: centralized physics constants, collision, player rules.
- `js/character.js`: render-only procedural character art and animation, independent of physics.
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

The prototype toolbar lists the training room's practice starts; extend that UI with room selection only when building more rooms.

## Verification

Run from the project folder:

```sh
node --test tests/*.test.js
```

35 automated tests passed, covering standalone movement, collisions, all eight dash directions, dash-jump windows, extended super, hyper/wavedash, charge timing, momentum, buffering, coyote time, wall jumps, entities, safe stations, scripted routes through each course section, and game-loop/input/settings behavior with a DOM/canvas mock, plus character pose selection, render transforms, charge colors, and isolation from physics. Tests do not require installation of a package.

**Testing limitation:** the original prototype loaded and rendered on GitHub Pages in a real browser. The automated tests check mechanics and character rendering calls, but they do not replace player feedback about movement feel, timing on physical hardware, or manually playing the entire course end-to-end.

## Handoff / next action

M1 foundation is built. Before authoring 15–25 final rooms, open the prototype on the PC and test:
- Does running stop and reverse quickly enough?
- Does jump height feel controllable and responsive?
- Does dash distance and timing feel good?
- Do the super and wavedash feel powerful and reliable? Is the extended window easy enough to learn?
- Are wall jumping and instant resets predictable?
- Does the browser layout fit the screen and do remapped keys work?

Tune the constants and adjust the practice course based on that feedback. Then proceed to M2/M3 using AGENTS.md. Final levels, full difficulty tuning, room selection/progression saves, audio, and final polish remain intentionally deferred.
