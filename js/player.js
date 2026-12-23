/* Pure fixed-step movement; compatible with browser and Node tests. */
(() => {
  const F = globalThis.Fracture ||= {};
  const C = F.physics = Object.freeze({
    step: 1 / 120, width: 20, height: 26,
    run: 220, groundAccel: 2600, groundBrake: 3200, airAccel: 1250,
    gravity: 1600, fallMax: 620, jump: -460, releaseCut: -180,
    coyote: .09, jumpBuffer: .11, dashSpeed: 650, dashTime: .14,
    wallSlide: 110, wallJumpX: 270, wallJumpY: -440, wallLock: .08,
    superX: 440, superY: -470, superMin: .025, superCarry: .14,
    spring: -650, crystalCooldown: 2
  });
  const E = .001;
  const clamp = F.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const approach = (v, target, delta) => v < target ? Math.min(v + delta, target) : Math.max(v - delta, target);
  const ox = (a, b) => a.x < b.x + b.w - E && a.x + a.w > b.x + E;
  const oy = (a, b) => a.y < b.y + b.h - E && a.y + a.h > b.y + E;
  const overlaps = F.overlaps = (a, b) => ox(a, b) && oy(a, b);
  const ground = (p, solids) => solids.some(s => ox(p, s) && Math.abs(p.y + p.h - s.y) < .025);
  const wall = (p, solids, dir) => solids.some(s => oy(p, s) &&
    Math.abs(dir > 0 ? p.x + p.w - s.x : p.x - (s.x + s.w)) < .025);

  // Sweep each axis to the nearest boundary instead of testing only end overlap.
  function moveX(p, amount, solids) {
    let target = p.x + amount;
    if (amount > 0) {
      for (const s of solids) if (oy(p,s) && p.x+p.w <= s.x+E && target+p.w > s.x)
        target = Math.min(target, s.x-p.w);
    } else if (amount < 0) {
      for (const s of solids) if (oy(p,s) && p.x >= s.x+s.w-E && target < s.x+s.w)
        target = Math.max(target, s.x+s.w);
    }
    const hit = Math.abs(target - (p.x + amount)) > E;
    p.x = target;
    if (hit) p.vx = 0;
    return hit;
  }
  function moveY(p, amount, solids) {
    let target = p.y + amount;
    if (amount > 0) {
      for (const s of solids) if (ox(p,s) && p.y+p.h <= s.y+E && target+p.h > s.y)
        target = Math.min(target, s.y-p.h);
    } else if (amount < 0) {
      for (const s of solids) if (ox(p,s) && p.y >= s.y+s.h-E && target < s.y+s.h)
        target = Math.max(target, s.y+s.h);
    }
    const hit = Math.abs(target - (p.y + amount)) > E;
    p.y = target;
    if (hit) p.vy = 0;
    return hit;
  }
  F.createPlayer = (spawn) => ({
    x: spawn.x, y: spawn.y, w: C.width, h: C.height, vx: 0, vy: 0,
    facing: 1, charge: 1, grounded: false, coyote: 0, jumpBuffer: 0,
    dash: null, lock: 0, carry: 0, jumping: false,
    state: "idle", events: [], dead: false
  });
  function jump(p, vy, vx = p.vx) {
    p.vx = vx; p.vy = vy; p.grounded = false; p.coyote = 0;
    p.jumpBuffer = 0; p.jumping = true;
  }
  function endDash(p, hit = false) {
    const d = p.dash;
    if (!d) return;
    p.dash = null;
    if (!hit) { p.vx = d.x * C.run; p.vy = d.y * 180; }
  }
  F.stepPlayer = (p, room, input, dt = C.step) => {
    if (p.dead) return [];
    const events = p.events = [];
    const solids = room.solids;
    const dx = +input.held("right") - +input.held("left");
    const dy = +input.held("down") - +input.held("up");
    let onGround = ground(p, solids);
    p.grounded = onGround;
    if (dx) p.facing = dx;
    p.lock = Math.max(0, p.lock - dt);
    p.carry = Math.max(0, p.carry - dt);
    p.coyote = onGround && !p.dash ? C.coyote : Math.max(0, p.coyote-dt);
    if (onGround && !p.dash && p.vy >= 0) p.charge = 1;
    p.jumpBuffer = input.pressed("jump") ? C.jumpBuffer : Math.max(0,p.jumpBuffer-dt);
    const leftWall = wall(p,solids,-1), rightWall = wall(p,solids,1);
    const wallSide = dx < 0 && leftWall ? -1 : dx > 0 && rightWall ? 1 : leftWall ? -1 : rightWall ? 1 : 0;

    if (input.pressed("dash") && p.charge && !p.dash) {
      let x = dx, y = dy;
      if (!x && !y) x = p.facing;
      const len = Math.hypot(x, y);
      p.dash = { x: x/len, y: y/len, age: 0, eligible: onGround && y === 0 && x !== 0 };
      p.charge = 0; p.coyote = 0; p.jumping = false; p.carry = 0; p.lock = 0;
      events.push("dash");
    }

    if (p.dash && p.dash.eligible && onGround && p.jumpBuffer > 0 &&
        p.dash.age+E >= C.superMin && p.dash.age <= C.dashTime+E) {
      const dir = p.dash.x;
      p.dash = null;
      jump(p, C.superY, dir*C.superX);
      p.carry = C.superCarry;
      onGround = false;
      events.push("superdash");
    } else if (!p.dash && p.jumpBuffer > 0) {
      if (onGround || p.coyote > 0) {
        jump(p, C.jump); onGround = false; events.push("jump");
      } else if (wallSide) {
        jump(p,C.wallJumpY,-wallSide*C.wallJumpX);
        p.lock = C.wallLock; p.facing = -wallSide;
        events.push("walljump");
      }
    }

    if (p.dash) {
      p.vx = p.dash.x*C.dashSpeed;
      p.vy = p.dash.y*C.dashSpeed;
    } else {
      if (p.lock <= 0 && p.carry <= 0) {
        const accel = onGround ? (dx ? C.groundAccel : C.groundBrake) : C.airAccel;
        // Without directional input, retain super momentum only briefly, then brake.
        p.vx = approach(p.vx, dx*C.run, accel*dt);
      } else if (p.carry > 0 && dx && Math.sign(p.vx) !== dx) {
        p.vx = approach(p.vx, dx*C.run, C.airAccel*dt*.5);
      }
      if (!input.held("jump") && p.jumping && p.vy < C.releaseCut) {
        p.vy = C.releaseCut;
      }
      if (p.vy >= 0) p.jumping = false;
      p.vy = Math.min(C.fallMax, p.vy+C.gravity*dt);
      if (!onGround && p.vy > 0 && (dx < 0 && leftWall || dx > 0 && rightWall))
        p.vy = Math.min(p.vy, C.wallSlide);
    }

    const previousBottom = p.y + p.h;
    const hitX = moveX(p, p.vx*dt, solids);
    const hitY = moveY(p, p.vy*dt, solids);
    if (p.dash && (hitX || hitY)) endDash(p, true);
    else if (p.dash) {
      p.dash.age += dt;
      if (p.dash.age >= C.dashTime-E) endDash(p);
    }
    // Springs activate only on a downward crossing of their upper face.
    for (const spring of room.springs || []) {
      if (ox(p,spring) && previousBottom <= spring.y+E &&
          p.y+p.h >= spring.y-E && p.vy >= 0) {
        p.y = spring.y-p.h; endDash(p,true); p.vy = C.spring;
        p.jumping = false; p.carry = 0; p.coyote = 0; p.jumpBuffer = 0;
        events.push("spring"); break;
      }
    }
    // Lethal geometry has priority over pickups and the exit.
    if (p.y > room.height+40 || (room.spikes || []).some(s => overlaps(p,s)) || (room.hazards || []).some(h => overlaps(p,h))) {
      p.dead = true; events.push("death"); return events;
    }
    for (const crystal of room.crystals || []) {
      if (crystal.cooldown <= 0 && p.charge === 0 && overlaps(p,crystal)) {
        p.charge = 1; crystal.cooldown = C.crystalCooldown; events.push("crystal");
      }
    }
    p.grounded = ground(p,solids) && p.vy >= 0;
    if (p.grounded && !p.dash) {
      if (!onGround && !events.includes("spring")) events.push("land");
      p.charge = 1; p.coyote = C.coyote; p.carry=0; p.jumping=false;
    }
    p.state = p.dash ? "dash" : p.carry > 0 ? "superdash" : p.grounded ? (Math.abs(p.vx)>8 ? "run" : "idle") :
      p.vy>0 && (dx<0 && wall(p,solids,-1) || dx>0 && wall(p,solids,1)) ? "wall slide" :
      p.vy < 0 ? "rise" : "fall";
    if (room.finish && overlaps(p, room.finish)) events.push("finish");
    return events;
  };
})();
