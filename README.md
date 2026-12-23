# FRACTURE — M1 movement prototype

Original minimalist geometric precision platformer, built in vanilla HTML, CSS and JavaScript.

## Play in a browser

GitHub Pages is intended to serve this static project from the `main` branch, repository root, at <https://kyocafe.github.io/Fracture/> once Pages is enabled.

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

### Superdash

On a solid platform, aim horizontally and press dash, then press jump while the ground dash is active. The prototype uses a 25–140 ms activation window; a slightly early jump may be buffered. Hold jump to get its full height. The move launches you with much greater horizontal velocity than a regular jump and spends the single dash charge. It doesn't grant an extra air dash. Jumping normally, wall jumping, and directional dashing are also supported.

## What is implemented

- Fixed 120 Hz movement simulation, independent of rendering rate.
- Acceleration/braking, variable jump height, 90 ms coyote time, 110 ms jump buffer.
- Eight-direction normalized dash, grounded and airborne charges, swept AABB collision.
- Grounded superdash, short momentum carry, wall slide and wall jump.
- Spike hazards, deterministic moving hazards, springs and refilling crystals.
- One scrolling original movement course and six practice starts.
- Quick reset after death, exit, death count, timer, pause, configurable controls, HUD and debug overlay.
- Geometric art drawn from Canvas shapes; no external graphics, sound, or requests.

This is a mechanics sandbox, not the final B-side-difficulty game. The target remains 15–25 authored rooms after movement tuning.

## Project structure

- `index.html`: canvas and game controls.
- `style.css`: responsive interface and visual styling.
- `js/player.js`: centralized physics constants, collision, player rules.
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

20 automated tests passed, covering standalone movement, collisions, all eight dash directions, superdash, buffering, coyote time, wall jumps, entities, safe stations, scripted routes through each course section, and game-loop/input/settings behavior with a DOM/canvas mock. Tests do not require installation of a package.

**Testing limitation:** a real Chromium launch was unavailable in the execution environment (browser executable missing; cloud browser could not open local files). The mock tests are not a substitute for verifying rendering, keyboard behavior on actual hardware, and movement feel in a browser. The course sections are reachable in scripted simulations but the complete course has not been manually played end-to-end.

## Handoff / next action

M1 foundation is built. Before authoring 15–25 final rooms, open the prototype on the PC and test:
- Does running stop and reverse quickly enough?
- Does jump height feel controllable and responsive?
- Does dash distance and timing feel good?
- Does the superdash feel powerful and reliable?
- Are wall jumping and instant resets predictable?
- Does the browser layout fit the screen and do remapped keys work?

Tune the constants and adjust the practice course based on that feedback. Then proceed to M2/M3 using AGENTS.md. Final levels, full difficulty tuning, room selection/progression saves, audio, and final polish remain intentionally deferred.
