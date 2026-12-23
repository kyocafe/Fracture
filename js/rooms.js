/* Original movement course. Geometry is data, in world coordinates. */
(() => {
  const F = globalThis.Fracture ||= {};
  F.rooms = [{
    id: "training",
    name: "Movement course",
    width: 3400,
    height: 650,
    spawn: { x: 72, y: 474 },
    solids: [
      { x: -32, y: 0, w: 32, h: 650 },
      { x: 3400, y: 0, w: 32, h: 650 },
      { x: 0, y: 500, w: 352, h: 160 },
      { x: 436, y: 500, w: 300, h: 160 },
      { x: 876, y: 500, w: 404, h: 160 },
      { x: 1136, y: 412, w: 32, h: 88 },
      { x: 1168, y: 412, w: 112, h: 24 },
      { x: 1468, y: 500, w: 352, h: 160 },
      { x: 1956, y: 420, w: 176, h: 240 },
      { x: 2252, y: 500, w: 768, h: 160 },
      { x: 3160, y: 500, w: 240, h: 160 },
    ],
    spikes: [
      { x: 352, y: 572, w: 84, h: 22 },
      { x: 736, y: 572, w: 140, h: 22 },
      { x: 1280, y: 572, w: 188, h: 22 },
      { x: 1820, y: 572, w: 136, h: 22 },
      { x: 2132, y: 572, w: 120, h: 22 },
      { x: 3020, y: 572, w: 140, h: 22 },
    ],
    springs: [{ x: 1758, y: 484, w: 40, h: 16 }],
    crystals: [{ x: 1890, y: 334, w: 22, h: 22 }, { x: 2188, y: 372, w: 22, h: 22 }],
    hazards: [{ x: 2460, y: 424, w: 32, h: 32, endX: 2460, endY: 468, period: 2.0 }],
    finish: { x: 3316, y: 438, w: 46, h: 62 },
    stations: [
      { name: "Start · Run and jump", x: 72, y: 474 },
      { name: "Dash gap", x: 530, y: 474 },
      { name: "Wall jump", x: 922, y: 474 },
      { name: "Super / extended super", x: 1152, y: 386 },
      { name: "Spring and crystal", x: 1520, y: 474 },
      { name: "Moving hazard", x: 2290, y: 474 },
      { name: "Wavedash practice", x: 2700, y: 474 }
    ],
    signs: [
      { x: 72, y: 422, title: "RUN & JUMP", detail: "Clear the short gap." },
      { x: 484, y: 422, title: "DASH", detail: "Jump, then aim and dash across." },
      { x: 894, y: 350, title: "WALL JUMP", detail: "Touch the wall, then push off with jump." },
      { x: 1168, y: 330, title: "SUPERDASH", detail: "Ground dash, then jump. Delay slightly to extend." },
      { x: 1490, y: 422, title: "SPRING", detail: "Jump onto the pad, then dash toward the crystal." },
      { x: 2258, y: 380, title: "TIMING", detail: "Wait for the opening." },
      { x: 2670, y: 398, title: "WAVEDASH", detail: "Jump, dash down-forward, then jump on landing." },
      { x: 2868, y: 445, title: "FINAL GAP", detail: "Try carrying a dash into the air." },
    ]
  }, {
    id: "faultline",
    name: "01 · Faultline",
    width: 3400,
    height: 780,
    spawn: { x: 72, y: 594 },
    // Super gap, tall wall, return shelf, crystal chain, moving hazard,
    // spring ascent, low wave corridor, descent and a final precision gap.
    // One continuous room: no automatic checkpoints or free refills.
    solids: [
      { x: -32, y: 0, w: 32, h: 780 },
      { x: 3400, y: 0, w: 32, h: 780 },
      { x: 0, y: 620, w: 208, h: 160 },
      { x: 476, y: 600, w: 116, h: 180 },
      { x: 592, y: 330, w: 36, h: 450 },
      { x: 342, y: 365, w: 128, h: 22 },
      { x: 780, y: 400, w: 180, h: 380 },
      { x: 1240, y: 400, w: 270, h: 380 },
      { x: 1680, y: 270, w: 248, h: 510 },
      { x: 1900, y: 176, w: 280, h: 42 },
      { x: 2140, y: 270, w: 230, h: 510 },
      { x: 2515, y: 540, w: 145, h: 240 },
      { x: 2750, y: 510, w: 132, h: 270 },
      { x: 3150, y: 510, w: 250, h: 270 },
    ],
    spikes: [
      { x: 208, y: 712, w: 268, h: 24 },
      { x: 628, y: 712, w: 152, h: 24 },
      { x: 592, y: 314, w: 36, h: 16 },
      { x: 960, y: 712, w: 280, h: 24 },
      { x: 1510, y: 712, w: 170, h: 24 },
      { x: 1928, y: 712, w: 212, h: 24 },
      { x: 2370, y: 712, w: 145, h: 24 },
      { x: 2660, y: 712, w: 90, h: 24 },
      { x: 2882, y: 712, w: 268, h: 24 },
    ],
    springs: [{ x: 1458, y: 384, w: 40, h: 16 }],
    crystals: [{ x: 599, y: 273, w: 24, h: 24 }],
    hazards: [
      { x: 1090, y: 254, w: 30, h: 30, endX: 1090, endY: 356, period: 1.8 },
      { x: 2420, y: 330, w: 28, h: 28, endX: 2455, endY: 475, period: 2.4 },
      { x: 2985, y: 375, w: 28, h: 28, endX: 2985, endY: 475, period: 2.0 },
    ],
    finish: { x: 3330, y: 444, w: 40, h: 66 },
    stations: [],
    signs: [],
  }, {
    id: "drift",
    name: "02 · Drift",
    width: 4200,
    height: 960,
    spawn: { x: 64, y: 404 },
    // A deeper vertical route through a separate chain of islands, ending
    // with a long extended-super-to-air-dash gap.
    solids: [
      { x: -32, y: 0, w: 32, h: 960 },
      { x: 4200, y: 0, w: 32, h: 960 },
      { x: 0, y: 430, w: 224, h: 530 },
      { x: 470, y: 430, w: 150, h: 530 },
      { x: 620, y: 340, w: 40, h: 620 },
      { x: 660, y: 725, w: 240, h: 235 },
      { x: 834, y: 490, w: 166, h: 24 },
      { x: 1260, y: 470, w: 200, h: 490 },
      { x: 1745, y: 500, w: 155, h: 460 },
      { x: 2150, y: 470, w: 200, h: 490 },
      { x: 2500, y: 770, w: 114, h: 190 },
      { x: 2745, y: 640, w: 195, h: 320 },
      { x: 3200, y: 640, w: 300, h: 320 },
      { x: 3900, y: 620, w: 300, h: 340 },
    ],
    spikes: [
      { x: 224, y: 892, w: 246, h: 24 },
      { x: 620, y: 324, w: 40, h: 16 },
      { x: 900, y: 892, w: 360, h: 24 },
      { x: 1460, y: 892, w: 285, h: 24 },
      { x: 1900, y: 892, w: 250, h: 24 },
      { x: 2350, y: 892, w: 150, h: 24 },
      { x: 2614, y: 892, w: 131, h: 24 },
      { x: 2940, y: 892, w: 260, h: 24 },
      { x: 3500, y: 892, w: 400, h: 24 },
    ],
    springs: [
      { x: 568, y: 414, w: 40, h: 16 },
      { x: 2556, y: 754, w: 40, h: 16 },
    ],
    crystals: [{ x: 1585, y: 379, w: 24, h: 24 }, { x: 2562, y: 650, w: 24, h: 24 }],
    hazards: [
      { x: 2010, y: 330, w: 30, h: 30, endX: 2010, endY: 449, period: 2.2 },
      { x: 3060, y: 500, w: 30, h: 30, endX: 3070, endY: 609, period: 2.6 },
    ],
    finish: { x: 4130, y: 554, w: 40, h: 66 },
    stations: [],
    signs: [],
  }];
  // Instances are separate from their immutable design data.
  F.makeRoom = (index = 0) => {
    const d = F.rooms[index];
    if (!d) throw Error("Room not found: " + index);
    return { ...d, crystals: d.crystals.map(c => ({ ...c, cooldown: 0 })),
      hazards: d.hazards.map(h => ({ ...h, baseX: h.x, baseY: h.y })), age: 0 };
  };
  F.advanceRoom = (room, dt) => {
    room.age += dt;
    for (const c of room.crystals) c.cooldown = Math.max(0, c.cooldown - dt);
    for (const h of room.hazards) {
      const u = (1 - Math.cos(room.age * 2 * Math.PI / h.period)) * .5;
      h.x = h.baseX + (h.endX - h.baseX) * u;
      h.y = h.baseY + (h.endY - h.baseY) * u;
    }
  };
})();
