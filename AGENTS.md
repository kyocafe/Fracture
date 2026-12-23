# Precision platformer — development handoff

Status: Movement foundation and two long scrolling campaign stages (01 · Faultline, 3400 × 780; 02 · Drift, 4400 × 1000) implemented. 57 automated tests passed, including complete input-only routes for both stages, integrated camera/advancement replay, the full super retention timing window, smooth diagonal dash recovery, non-bypassable plain-super gap sweeps, alternate launch timings, upward wall boosts, extended dash-jumps, wavedashes, character animation and render-only Abyss environment art. Human playtesting remains pending. See README for details.
Working title: FRACTURE (provisional, rename if desired).
Continue room production after feedback on Faultline and Drift.

## 1. Product brief

Build an original, challenging 2D browser precision platformer. The movement can be inspired by games in the same genre, but do not copy existing characters, graphics, levels, music, interface, dialogue, or game code. Create original authored levels and a distinct, minimalist geometric presentation.

User-confirmed requirements:
- Simplified Celeste-like movement; difficult but fair, approximately B-side challenge.
- Running, variable-height jumping, an eight-direction air/ground dash, wall jumping, and a superdash (grounded horizontal dash-jump).
- Support super and extended super, down-diagonal hyper/wavedash, and the explicitly requested upward-dash wall boost. No ultras, demodashes, or signature gimmick.
- Dash-refill crystals, springs, moving hazards, instant respawns, coyote time, jump buffering.
- 15–25 original scrolling stages, spanning several viewports horizontally and vertically; begin with an already difficult campaign room, with optional practice separate.
- Selected environment concept D, **The Abyss**, with eerie indigo/violet parallax ruins, a broken distant ring, fog, and obsidian tiles. Original silver twin-tail anime girl in a blue jacket (concept C); keyboard controls with customizable bindings.
- Separate HTML, CSS, and JavaScript files.
- Keep the project small enough for fast, targeted development iterations.

Implementation defaults (not additional mandatory user requests):
- Aim for 20 rooms in four groups of five; prioritize a polished 15 if resources are tight.
- Desktop browser, 16:9 canvas, static offline-capable project with no backend.
- No wall-grab stamina, multiplayer, level editor, controller support, or external assets in v1.
- Keep sound, particles, local progress, and basic options lightweight. Defer extras until the core game is stable.

## 2. Delivery and architecture

Use vanilla JavaScript, Canvas 2D, CSS, and HTML. Prefer a small number of clearly scoped files; no frameworks, dependencies, bundler, build tooling, or network requests. Use classic deferred scripts or a simple reliable local server workflow; avoid a module loading arrangement that breaks opening the game locally without documenting how to run it.

Suggested files:
- `index.html` — canvas, accessible menu, HUD, settings.
- `style.css` — layout, canvas scaling, geometric UI.
- `js/game.js` — initialization, state machine, fixed update/render loop, room transitions, camera, HUD.
- `js/player.js` — input, player state/physics and movement interactions.
- `js/character.js` — render-only geometric character and animation, preserving the physics hitbox.
- `js/abyss.js` — render-only Abyss environment art, cached deterministic terrain facets, parallax and atmospheric haze.
- `js/rooms.js` — room data, world geometry, entities and checkpoints.
- `js/settings.js` — bindings and small versioned local-storage saves.
- `README.md` — controls, launch instructions, level-data guide, testing steps.
- `AGENTS.md` — this brief; keep it at project root.

Combine JS modules if this is simpler without sacrificing readability. Do not generate an entire engine or rewrite stable files just for refactoring.

Design conventions:
- Canvas logical viewport 960 × 540 game units, scaled with aspect ratio preserved.
- 32-unit level grid for convenient geometry; objects may be finer than a grid cell.
- Room data defines size, player spawn, finish region, solid rectangles, spike regions (optional dir: "down" for ceiling spikes), hazard paths, springs, refill crystals and optional teaching labels.
- Fixed simulation step (prefer 120 Hz), render via requestAnimationFrame with accumulator capped against long pauses; clamp long elapsed times. Never tie movement distance to display refresh rate.
- Use world-space collision coordinates independent of the camera.
- Player AABB, swept or bounded-substep movement, axis collision resolution, and explicit active hazard checks. Avoid tunneling at dash speeds. Resolve collision deterministically; do not embed player in solids.
- Maintain explicit player states and clear event order. Keep movement constants centralized in a named configuration object rather than scattered magic numbers.
- Offer a debug mode showing collision boxes, velocities, dash charge, state, and room index; disabled by default.

## 3. Movement contract

The values below are initial tuning targets, not verified physics or exact reproduction of another game's movement. Tune in the prototype before designing the full room set.

| Parameter | Initial value |
| --- | --- |
| Player hitbox | 20 × 26 units |
| Ground run speed | 220 units/s |
| Ground acceleration / braking | 2,600 / 3,200 units/s² |
| Air acceleration | 1,250 units/s² |
| Gravity | 1,600 units/s² |
| Max fall speed | 620 units/s |
| Normal jump vertical speed | -460 units/s |
| Jump release cut | cap rising speed at -180 units/s |
| Coyote time | 90 ms |
| Jump input buffer | 110 ms |
| Dash speed | 650 units/s |
| Dash duration | 140 ms |
| Dash charges | 1 |
| Wall slide max fall speed | 110 units/s |
| Wall jump initial velocity | 270 horizontal away, -440 vertical |
| Upward wall boost | straight: 340 horizontal away, -650 vertical; diagonal: ~460 each |
| Wall boost window / proximity | 200 ms after upward dash start / within 5 game units of a wall |
| Superdash initial velocity | 700 horizontal, -460 vertical |
| Hyper / wavedash initial velocity | 875 horizontal, -230 vertical |
| Dash-jump window | 0–200 ms after dash initiation |
| Dash refill delay | 133 ms after dash initiation, only while grounded |
| Grounded diagonal-dash slide | 550 units/s |
| Boost deceleration with matching input | 520 units/s² |
| Spring launch | -650 units/s |

Run and jump:
- Directional movement accelerates quickly, with predictable stopping.
- A jump press is buffered and spent once when legal. Coyote time starts on walking off a platform; do not reset it indefinitely while falling.
- Releasing jump early shortens the rise. Keep jump response readable and immediate.
- Avoid arbitrary momentum loss from tiny inputs or ordinary platform edges.

Dash:
- Arrow keys/WASD choose cardinal or diagonal direction. Normalize diagonal vector magnitude.
- Dash button uses a fresh press, not repeated firing from holding the key. Without directional input, use horizontal facing.
- Available on land and in air; consume one charge at start. Temporarily suspend gravity during the dash. Stop or safely cancel the dash when colliding with a solid wall; prevent tunneling.
- Refill on solid ground once the 133 ms delay has elapsed, even during the tail of a dash; a crystal still refills immediately. Never grant charge just because the timer expired in midair.
- At dash end, return to ordinary physics with a controlled carry velocity rather than instantly freezing. A down-forward dash ending in a ground slide preserves 550 horizontal units/s; a downward diagonal ending in midair preserves its horizontal dash component (~460 units/s). Matching directional input decays overspeed at 520 units/s², release/reversal retains ordinary responsive braking. No changes to dash duration or recharge timing.
- Show dash availability through the player's outline/shape and color, not color alone.

Dash-jump family (original implementation inspired by familiar platforming techniques):
- Super: horizontal dash followed by jump while supported (including a brief coyote interval), within 200 ms of starting the dash. Launch horizontally at 700 and vertically at -460 units/s; the jump can be shortened by releasing jump.
- Down-diagonal dash into a floor followed by jump uses the lower, faster variant. A dash started on the floor is a hyper; a dash started in midair and landed is a wavedash. Convert the dive into a short horizontal slide on contact, without resetting the dash age.
- Early jumps spend the charge. If the player is still supported after the 133 ms refill delay, a correctly timed jump retains the single charge. The extension window is approximately 133–200 ms. Airborne timer expiration never grants a refill by itself.
- Maintain high horizontal speed with slower overspeed braking while matching the launch direction, and ordinary air acceleration when releasing or reversing input.
- Consume one buffered jump per dash. Clear the boost window on springs and blocked horizontal/vertical dash collisions. Straight down and upward dashes are not eligible for ground dash-jumps; upward dashes support the separate wall boost.
- These are tuned Fracture timings and velocities, not identical Celeste source code or physics. Avoid adding further specialized tech or uncapped speed stacking.

Wall interactions:
- Slide only when touching a wall, descending, and pressing toward it; no stamina or hanging. Cap falling speed.
- Jump off a wall away from it, with a brief steering lock (start at 80 ms) to avoid instantly reattaching.
- Wall jumping does not itself replenish dash charges.
- Upward wall boost: while airborne within 5 units of a side wall, a buffered jump within 200 ms after starting an upward dash cancels that dash and launches away. Preserve the dash's upward component, and at least 340 horizontal speed or the diagonal component if larger. One boost per dash; clear the window on landing, a ceiling hit, a spring, a new dash, or expiration. Do not refill a charge. Ordinary wall jumping is unchanged.

Springs and crystals:
- Springs trigger on a valid top contact and launch upward; prevent standing overlap from triggering repeatedly. Default: spring does not refill dash; crystals do.
- Dash-crystal pickups replenish the single charge immediately. Use a visible inactive state and a short configurable cooldown, and reset entities on death to make room attempts reproducible.
- Moving hazards follow deterministic waypoint paths back and forth; reset their phase on death. Start with one simple hazard shape, then vary sizes, speeds, and paths.

Death / respawn:
- Spikes, moving hazards, or falling outside room bounds kill the player once per attempt.
- Increment death count once, give a brief feedback burst, and reset to the room's spawn within 150 ms. No lengthy transition or modal.
- Reset velocity, charge, buffers, hazard phases, and camera. Never spawn inside a hazard or solid.
- Finish region commits progress and transitions to the next room. Completing the final room shows time/deaths and a replay option.

## 4. Controls and options

Default keyboard bindings:
- Left / right: Arrow keys or A/D.
- Up / down dash aim: Arrow keys or W/S.
- Jump: Space.
- Dash: Shift (either Shift key initially).
- Restart room: R.
- Pause: Escape.

Provide a settings panel to rebind actions, detect collisions with existing bindings, restore defaults, and save preferences in localStorage. Display actual bindings in teaching UI. Accept two logical direction axes; opposing inputs cancel or use a consistent last-input rule. Capture gameplay keys only while gameplay is active. Prevent arrow/space scrolling during play; clear held inputs on blur/visibility changes and pause as appropriate. Menus and settings must remain keyboard navigable. If localStorage is unavailable, continue in memory.

## 5. Scrolling rooms and difficulty

Use smooth, damped camera following, clamped to room boundaries, with lookahead only if needed. Rooms may be wider and/or taller than the visible viewport. Avoid abrupt camera changes or hiding a landing tile that must be aimed at. On death, snap or quickly reset camera to spawn. Never scroll the browser itself in gameplay.

Difficulty target: approximately B-side in spirit, with immediate challenge and a steep, fair difficulty curve. Practice is optional, separate from campaign. Make each challenge's intended route discernible before execution; precise timing is welcome, blind jumps and invisible hazards are not. Avoid pixel-perfect mandatory movement and excessive travel before a difficult obstacle. Every room has a validated spawn and reachable exit with the supported move set.

Room progression (20-room target; first two long stages implemented, other geometry to be authored and validated):

Group 1 — Movement (1–5)
1. Implemented: Faultline — opening super gap, tall wall boost, return shelf, crystal-linked dashes, moving-hazard super gap, spring ascent, low-ceiling wavedash, descent and another timed gap.
2. Implemented: Drift — four wide extended-super-to-air-dash gaps, narrow landing islands, two low-ceiling hyper/wave corridors with downward spikes, wall-boost/crystal ascent, a forced descent under a low overhang, a narrow upward-dash wallboost shaft with a non-refilling spring and opposing side spikes, and moving hazards. Validate alternate launch positions; plain supers without a second air dash cannot reach the wide-gap islands.
   - Both levels reset to their current-stage spawn on death, without mid-stage checkpoints. Faultline advances to Drift, carrying time/deaths; both are directly selectable.
3. Wall slide/wall jump ascent with clear landings.
4. Grounded horizontal dash-jump teaching sequence and a modest superdash gap.
5. Combine a wall jump and superdash over spikes.

Group 2 — Air routes (6–10)
6. Dash crystal pickup and a second dash.
7. Vertical scrolling crystal route.
8. Dash direction changes between safe platforms.
9. Springs launch into a controlled aerial sequence.
10. Combine springs, crystals and superdash from a clear launch platform.

Group 3 — Timing (11–15)
11. Introduce a predictable moving hazard.
12. Wall-jump route with moving hazards.
13. Superdash timing across a hazardous gap.
14. A scrolling air route with crystals and hazards.
15. Intermediate finale: combine all core skills.

Group 4 — Mastery (16–20)
16. Fast wall-jump and diagonal-dash sequence.
17. Superdash into a crystal route.
18. Spring launch with timed moving hazards.
19. A sustained scrolling sequence with short recovery ledges.
20. Final room combining the full supported toolkit, hard but readable.

These are challenge outlines, not finished layouts or guaranteed reachable maps. Validate actual reach and timing after movement has been tuned. Group sizes can change to stay within 15–25. Avoid adding mechanics just to fill out rooms.

## 6. Visual and interaction direction

- The Abyss: near-black indigo/violet sky, floating angular monoliths at multiple parallax depths, a broken distant ring, slow violet fog and particles. Faceted obsidian terrain with fine fracture details and clear lilac collision edges. No background object collides. Keep mint refill crystals, coral hazards and gold springs distinct.
- Player is the original compact geometric twin-tail girl (concept C), with angular silver hair, a blue jacket, dark boots/trousers, and a readable facing direction. Hair turns black when the dash is spent, with subtle cool highlights for readability. Render idle, run, jump, fall, dash, boost, wall slide, landing, and death procedurally; do not change the movement hitbox. Hair and clothing details are cosmetic.
- Use silhouettes, outlines, and motion cues in addition to color.
- Clearly distinguish passable background decorations, solid terrain, spikes, crystals and moving hazards.
- Clean HUD: room number, elapsed run time, deaths, dash-ready status. Pause/settings/room restart remain easy to find.
- Add only small purposeful visual effects: dash trail, landing particles, death burst. No success-spark burst for dash-jump tricks. Honor system reduced-motion preference for decorative background animation and parallax. Avoid disruptive shake or flashes that obscure hazards.
- If sound is added, synthesize original short cues via Web Audio and provide mute. No music or external assets required for v1. The selected concept is implemented as original procedural Canvas geometry rather than baking the concept art into a level.

## 7. Implementation milestones and budget discipline

DO NOT start all milestones at once. First build a playable prototype and validate movement before committing to full room layout.

M1 — Prototype and movement (roughly 35% of available effort)
- Create separate project files and one scrolling test room.
- Implement fixed-step loop, player movement, jump buffering/coyote, dash, walls, superdash, collisions, camera.
- Include a test course with marked normal jump, dash, wall jump, superdash, and high-speed wall collision cases.
- Test gameplay manually in a real browser. Report observed problems honestly and gather playtest feedback.
- Stop for movement feedback before polishing or authoring the full room set.

M2 — Entities, checkpoints and level pipeline (20%)
- Implement spikes, moving hazards, springs, refill crystals, respawns, exits, room-data loader.
- Add at least four representative rooms. Verify reset behavior and legal routes.
- Keep a reusable room-authoring format.

M3 — Original rooms (25%)
- Expand to target 20 rooms, minimum 15 if budget or testing demands.
- Tune geometry with measured movement reach and conservative margins.
- Verify every room's intended route (including timing); do not claim human-playtested completion unless actually observed.

M4 — Usability and polish (10%)
- Add remappable controls, reliable saves, pause/menu, death count, run timer, readable visuals, and minimal effect/audio polish.
- Verify browser scaling and avoid layout overflow.

M5 — QA and delivery (10%)
- Fix high-impact bugs before extras.
- Validate startup, settings, room advancement, final screen, and all documented controls.
- Return playable files plus simple launch instructions and honest testing limitations.

Percentages are prioritization estimates. Avoid extra dependencies, external research, unnecessary rewrites and speculative features. Prefer targeted patches. Preserve progress and log key discoveries in README or a brief progress section here at each milestone.

## 8. Acceptance checks

Movement:
- Stable behavior at ordinary and high-refresh render rates.
- Early and late jump windows work within configured tolerance and do not cause unintended double jumps.
- All eight dash directions have consistent speed; one dash per airtime unless refilled.
- Dash into narrow walls does not cross or embed player; hazards are detected at high speeds.
- Wall slide/jump works from either side.
- Supers give greater reach than a normal jump; down-diagonal hypers/wavedashes have a lower, faster arc. Early boosts spend their charge, extended boosts retain it only after valid ground contact during the refill window, and expired/blocked dashes cannot trigger an invalid boost.
- Springs and crystals activate once per contact/cooldown as intended.

World:
- Scrolling camera clamps and does not expose out-of-bounds space.
- Every room has original geometry, a safe spawn and reachable exit.
- Death count increments exactly once, resets precisely, and returns control within about 150 ms.
- Room changes and replay behave predictably.
- No console errors during normal interactions.

UI:
- Default and rebound controls work, save, restore, and display correctly.
- Focus loss clears stuck keys; pause prevents movement; gameplay does not scroll the document.
- Canvas fits desktop window without stretching logical collision dimensions; readable HUD.
- No dependencies or assets required from the network.

Delivery:
- A user can launch the browser game with documented steps.
- Include a concise play/testing guide and the current milestone/known issues.
- Do not claim perfect difficulty matching without evidence.

## 9. Resuming the project

Review and test Faultline and Drift before continuing M2. Inspect existing project contents, follow the requirements in this file, and preserve the working foundation. Continue in small, validated edits; ask for movement and difficulty feedback before authoring the remaining rooms.
