/* Pure fixed-step movement; compatible with browser and Node tests. */
(() => {
  const F = globalThis.Fracture ||= {};
  const C = F.physics = Object.freeze({
    step: 1 / 120, width: 20, height: 26,
    run: 220, groundAccel: 2600, groundBrake: 3200, airAccel: 1250,
    gravity: 1600, fallMax: 620, jump: -460, releaseCut: -180,
    coyote: .09, jumpBuffer: .11, dashSpeed: 650, dashTime: .14,
    dashJumpTime: .20, dashRefillTime: 8 / 60, dashSlideSpeed: 550,
    wallSlide: 110, wallJumpX: 270, wallJumpY: -440, wallLock: .08,
    wallBoostTime: .20, wallBoostReach: 5, wallBoostX: 340,
    superX: 700, superY: -460, waveX: 875, waveY: -230, boostBrake: 520,
    spring: -650, crystalCooldown: 2
  });
  const E = .001;
  const clamp = F.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const approach = (v, target, delta) => v < target ? Math.min(v + delta, target) : Math.max(v - delta, target);
  const ox = (a, b) => a.x < b.x + b.w - E && a.x + a.w > b.x + E;
  const oy = (a, b) => a.y < b.y + b.h - E && a.y + a.h > b.y + E;
  const overlaps = F.overlaps = (a, b) => ox(a, b) && oy(a, b);
  const ground = (p, solids) => solids.some(s => ox(p, s) && Math.abs(p.y + p.h - s.y) < .025);
  const wall = (p, solids, dir, reach = .025) => solids.some(s => oy(p, s) &&
    Math.abs(dir > 0 ? p.x + p.w - s.x : p.x - (s.x + s.w)) < reach);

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
    dash: null, tech: null, upDash: null, refillLock: 0, lock: 0, carry: 0, boostKind: null,
    lastTechnique: null, jumping: false,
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
    if (!hit) {
      // Down-forward dashes retain their horizontal speed through the floor
      // slide (or through a late landing if the dash ends in the air).
      // Normal controls then decelerate it; no bonus charge or tech window.
      const downwardDiagonal = d.y > 0 && Math.abs(d.x) > E;
      p.vx = d.slide ? Math.sign(d.x)*C.dashSlideSpeed :
        d.x*(downwardDiagonal ? C.dashSpeed : C.run);
      p.vy = d.slide ? 0 : d.y*180;
    }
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
    // Ground contact and the time since starting the dash are separate:
    // an extended dash-jump can carry a charge only if it was refilled on solid ground.
    p.coyote = onGround ? C.coyote : Math.max(0, p.coyote-dt);
    if (onGround && p.vy >= 0 && p.refillLock <= E) p.charge = 1;
    if (p.tech && onGround) p.tech.touched = true;
    p.jumpBuffer = input.pressed("jump") ? C.jumpBuffer : Math.max(0,p.jumpBuffer-dt);
    const leftWall = wall(p,solids,-1), rightWall = wall(p,solids,1);
    const wallSide = dx < 0 && leftWall ? -1 : dx > 0 && rightWall ? 1 : leftWall ? -1 : rightWall ? 1 : 0;

    if (input.pressed("dash") && p.charge && !p.dash) {
      let x = dx, y = dy;
      if (!x && !y) x = p.facing;
      const len = Math.hypot(x, y);
      p.dash = { x: x/len, y: y/len, age: 0, slide: false };
      // A horizontal dash gives a high super. Down-diagonal gives a low
      // hyper from the floor or a wave from the air. Other directions do not.
      const kind = x && y === 0 ? "superdash" :
        x && y > 0 ? (onGround ? "hyperdash" : "wavedash") : null;
      p.tech = kind ? { kind, dir: Math.sign(x), age: 0, touched: onGround } : null;
      // Preserve the intended upward dash velocity, including a diagonal dash
      // that contacts the wall before the player presses jump.
      p.upDash = y < 0 ? { age: 0, vy: p.dash.y*C.dashSpeed, vx: Math.abs(p.dash.x*C.dashSpeed) } : null;
      p.charge = 0; p.refillLock = C.dashRefillTime;
      p.jumping = false; p.carry = 0; p.boostKind = null; p.lock = 0;
      events.push("dash");
    }

    // A boost window outlasts dash travel slightly. The ordinary jump buffer
    // handles a wave input pressed just before the floor registers.
    const tech = p.tech;
    const canTechJump = tech && tech.age <= C.dashJumpTime + E &&
      (onGround || (tech.kind === "superdash" && tech.touched && p.coyote > 0));
    const nearLeft = wall(p,solids,-1,C.wallBoostReach), nearRight = wall(p,solids,1,C.wallBoostReach);
    const boostSide = dx < 0 && nearLeft ? -1 : dx > 0 && nearRight ? 1 : nearLeft ? -1 : nearRight ? 1 : 0;
    const upDash = p.upDash;
    const canWallBoost = upDash && upDash.age <= C.wallBoostTime+E && !onGround &&
      boostSide && (p.dash ? p.dash.y < 0 : p.vy < 0);
    if (canWallBoost && p.jumpBuffer > 0) {
      p.dash = null; p.tech = null; p.upDash = null;
      jump(p,Math.min(C.wallJumpY,upDash.vy),-boostSide*Math.max(C.wallBoostX,upDash.vx));
      p.lock=C.wallLock; p.facing=-boostSide; p.carry=1; p.boostKind="wallboost";
      p.lastTechnique={kind:"wallboost",extended:false,retained:p.charge===1};
      events.push("walljump","wallboost");
    } else if (canTechJump && p.jumpBuffer > 0) {
      const isSuper = tech.kind === "superdash";
      const extended = p.charge === 1;
      p.dash = null; p.tech = null; p.upDash = null;
      jump(p, isSuper ? C.superY : C.waveY, tech.dir*(isSuper ? C.superX : C.waveX));
      p.facing = tech.dir;
      p.carry = 1; p.boostKind = tech.kind;
      p.lastTechnique = { kind: tech.kind, extended };
      onGround = false;
      events.push(tech.kind);
      if (extended) events.push("extended");
    } else if (!p.dash && p.jumpBuffer > 0) {
      if (onGround || p.coyote > 0) {
        p.tech = null; p.upDash = null; jump(p, C.jump); onGround = false; events.push("jump");
      } else if (wallSide) {
        p.tech = null; p.upDash = null; p.carry = 0; p.boostKind = null;
        jump(p,C.wallJumpY,-wallSide*C.wallJumpX);
        p.lock = C.wallLock; p.facing = -wallSide;
        events.push("walljump");
      }
    }

    if (p.dash) {
      p.vx = p.dash.slide ? Math.sign(p.dash.x)*C.dashSlideSpeed : p.dash.x*C.dashSpeed;
      p.vy = p.dash.slide ? 0 : p.dash.y*C.dashSpeed;
    } else {
      if (p.lock <= 0 && !(events.includes("superdash") || events.includes("hyperdash") || events.includes("wavedash"))) {
        const normalAccel = onGround ? (dx ? C.groundAccel : C.groundBrake) : C.airAccel;
        // Holding the launch direction sheds the extra speed gradually;
        // releasing or reversing the key still gives responsive air control.
        const keepingBoost = dx && Math.sign(p.vx) === dx && Math.abs(p.vx) > C.run;
        p.vx = approach(p.vx, dx*C.run, (keepingBoost ? C.boostBrake : normalAccel)*dt);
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
    if (p.dash) {
      if (hitX) { endDash(p,true); p.tech = null; }
      else if (hitY && p.dash.y > 0 && Math.abs(p.dash.x) > E && ground(p,solids)) {
        // Convert a diagonal dive into a short ground slide, keeping the
        // original dash age. This is what makes a wavedash possible.
        p.dash.slide = true; p.vx = Math.sign(p.dash.x)*C.dashSlideSpeed; p.vy = 0;
        if (p.tech) p.tech.touched = true;
      } else if (hitY) { endDash(p,true); p.tech = null; }
      if (p.dash) {
        p.dash.age += dt;
        if (p.dash.age >= C.dashTime-E) endDash(p);
      }
    }
    if (p.upDash) {
      p.upDash.age += dt;
      if (hitY || p.upDash.age > C.wallBoostTime+E || (!p.dash && p.vy >= 0)) p.upDash=null;
    }
    if (p.tech) {
      p.tech.age += dt;
      if (p.tech.age > C.dashJumpTime + E) p.tech = null;
    }
    p.refillLock = Math.max(0, p.refillLock-dt);
    // Springs activate only on a downward crossing of their upper face.
    for (const spring of room.springs || []) {
      if (ox(p,spring) && previousBottom <= spring.y+E &&
          p.y+p.h >= spring.y-E && p.vy >= 0) {
        p.y = spring.y-p.h; endDash(p,true); p.vy = C.spring;
        p.jumping = false; p.carry = 0; p.boostKind = null; p.tech = null; p.upDash = null; p.coyote = 0; p.jumpBuffer = 0;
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
    if (p.grounded) {
      p.upDash=null;
      if (p.tech) p.tech.touched = true;
      if (!onGround && !events.includes("spring")) events.push("land");
      if (p.refillLock <= E) p.charge = 1;
      p.coyote = C.coyote; p.carry=0; p.boostKind=null; p.jumping=false;
    }
    if (Math.abs(p.vx) <= C.run + E || hitX) { p.carry = 0; p.boostKind = null; }
    p.state = p.dash ? (p.dash.slide ? "dash slide" : "dash") : p.carry > 0 ? p.boostKind : p.grounded ? (Math.abs(p.vx)>8 ? "run" : "idle") :
      p.vy>0 && (dx<0 && wall(p,solids,-1) || dx>0 && wall(p,solids,1)) ? "wall slide" :
      p.vy < 0 ? "rise" : "fall";
    if (room.finish && overlaps(p, room.finish)) events.push("finish");
    return events;
  };
})();
