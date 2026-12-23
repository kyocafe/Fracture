/* Deterministic full-level route and wall boost tests.
   Uses only fixed-step directional, dash and jump input, never teleports. */
const assert=require("node:assert/strict");
const {test}=require("node:test");
require("../js/rooms.js");require("../js/player.js");
const F=globalThis.Fracture,C=F.physics;
const input=(held=[],pressed=[])=>({held:a=>held.includes(a),pressed:a=>pressed.includes(a)});
function tick(p,r,held=[],pressed=[]){
  F.advanceRoom(r,C.step);
  return F.stepPlayer(p,r,input(held,pressed),C.step);
}
function makeWall(side=1,gap=0,extras={}){
  const x=100,wall=side===1?{x:x+C.width+gap,y:0,w:32,h:740}:{x:x-gap-32,y:0,w:32,h:740};
  const r={width:1200,height:780,age:0,solids:[wall],spikes:[],crystals:[],springs:[],hazards:[],...extras};
  return {r,p:F.createPlayer({x,y:340})};
}
const run=(n,p,r,h=[],press=[])=>{
  const events=[];for(let i=0;i<n;i++)events.push(...tick(p,r,h,i===0?press:[]));return events;
};
const close=(a,b)=>assert(Math.abs(a-b)<.0001,`${a} != ${b}`);
test("vertical dash-wall jump preserves upward dash speed and launches away on either wall",()=>{
  for(const side of [-1,1]){
    const {p,r}=makeWall(side);
    run(14,p,r,["up"],["dash"]);
    assert(p.dash&&p.vy===-C.dashSpeed);
    const ev=tick(p,r,[side===1?"left":"right","jump"],["jump"]);
    assert(ev.includes("wallboost")&&ev.includes("walljump"));
    close(p.vy,-C.dashSpeed+C.gravity*C.step);
    close(p.vx,-side*C.wallBoostX);
    assert(!p.dash&&!p.upDash&&p.charge===0);
    assert.equal(p.lastTechnique.kind,"wallboost");
  }
});
test("upward-diagonal collision retains both speed components for the wall boost",()=>{
  for(const side of [-1,1]){
    const {p,r}=makeWall(side,6);
    run(2,p,r,["up",side===1?"right":"left"],["dash"]);
    assert(!p.dash&&p.upDash);
    assert(tick(p,r,["jump",side===1?"left":"right"],["jump"]).includes("wallboost"));
    close(p.vx,-side*C.dashSpeed/Math.SQRT2);
    close(p.vy,-C.dashSpeed/Math.SQRT2+C.gravity*C.step);
    assert.equal(p.charge,0);
  }
});
test("wall boost has a short post-dash window, then wall jump returns to normal",()=>{
  const a=makeWall(),late=makeWall();
  run(17,a.p,a.r,["up"],["dash"]);
  assert(!a.p.dash&&a.p.upDash);
  assert(tick(a.p,a.r,["jump"],["jump"]).includes("wallboost"));
  run(26,late.p,late.r,["up"],["dash"]);
  assert(!late.p.upDash);
  assert.deepEqual(tick(late.p,late.r,["jump"],["jump"]),["walljump"]);
  close(late.p.vy,C.wallJumpY+C.gravity*C.step);
  close(late.p.vx,-C.wallJumpX);
});
test("near-wall leniency works but a distant wall, sideways dash or ceiling cannot wall boost",()=>{
  const a=makeWall(1,4);run(9,a.p,a.r,["up"],["dash"]);
  assert(tick(a.p,a.r,["jump"],["jump"]).includes("wallboost"));
  const b=makeWall(1,6);run(9,b.p,b.r,["up"],["dash"]);
  assert(!tick(b.p,b.r,["jump"],["jump"]).includes("wallboost"));
  const c=makeWall();run(2,c.p,c.r,["right"],["dash"]);
  assert(!tick(c.p,c.r,["jump"],["jump"]).includes("wallboost"));
  const d=makeWall();d.r.solids.push({x:60,y:320,w:60,h:16});
  run(2,d.p,d.r,["up"],["dash"]);
  assert(!d.p.upDash&&!d.p.dash);
  assert(!tick(d.p,d.r,["jump"],["jump"]).includes("wallboost"));
});
test("grounded upward dash can be followed by a wall boost, without granting another dash",()=>{
  const {p,r}=makeWall();r.solids.push({x:0,y:p.y+p.h,w:120,h:40});
  run(12,p,r,["up"],["dash"]);
  assert(!p.grounded);
  assert(tick(p,r,["jump","left"],["jump"]).includes("wallboost"));
  assert.equal(p.charge,0);assert(!p.upDash);
  assert(!tick(p,r,["jump","left"],["jump","dash"]).includes("wallboost"));
});
function route(index=1){
  const r=F.makeRoom(index),p=F.createPlayer(r.spawn),events=[];
  let ticks=0;
  const step=(n,h=[],pressed=[])=>{
    for(let i=0;i<n;i++){
      ticks++;
      events.push(...tick(p,r,h,i===0?pressed:[]));
      assert(!p.dead,`died at ${p.x.toFixed(1)},${p.y.toFixed(1)} (tick ${ticks})`);
      assert(!r.solids.some(o=>F.overlaps(o,p)),"collision penetration");
    }
  };
  const until=(condition,limit,h=[])=>{
    for(let i=0;i<limit;i++){step(1,h);if(condition())return;}
    assert.fail(`route did not reach target at ${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  };
  return {r,p,events,step,until};
}
test("Faultline: full extended route is beatable from the real spawn",()=>{
  const {p,r,events,step,until}=route();
  assert.equal(r.id,"faultline");
  step(18,["right"]);
  step(17,["right"],["dash"]);
  step(1,["right","jump"],["jump"]);
  until(()=>p.grounded,110,["right","jump"]);
  assert(p.x>=456&&p.x<572&&events.includes("superdash")&&events.includes("extended"));
  until(()=>p.x>=572-.001,100,["right"]);
  step(32,["right","jump"],["jump"]);
  step(14,["up"],["dash"]);
  step(1,["left","jump"],["jump"]);
  until(()=>p.grounded,150,["left","jump"]);
  assert(events.includes("wallboost")&&p.y===339&&p.x>342&&p.x<470);
  until(()=>p.x>=450,120,["right"]);
  step(32,["right","jump"],["jump"]);
  step(17,["right"],["dash"]);
  assert(events.includes("crystal")&&p.charge===1);
  step(17,["right"],["dash"]);
  until(()=>p.grounded,150,["right"]);
  assert(p.y===374&&p.x>=760&&p.x<960);
  // Let the moving hazard travel down, then carry the high super over it.
  step(60);
  until(()=>p.x>=852,120,["right"]);
  step(17,["right"],["dash"]);
  step(1,["right","jump"],["jump"]);
  until(()=>p.grounded,120,["right","jump"]);
  assert(p.x>1240&&Math.abs(p.y-374)<.025);
  // The original exit is now the spring-ascent approach.
  until(()=>p.x>=1340,150,["right"]);
  step(1,["right","jump"],["jump"]);
  until(()=>events.includes("spring"),100,["right","jump"]);
  step(48,["right"]);step(17,["right"],["dash"]);
  until(()=>p.grounded,120,["right"]);assert(Math.abs(p.y-244)<.025);
  // Extended wave, then a second horizontal dash under the low ceiling.
  until(()=>p.x>=1760,120,["right"]);
  step(33,["right","jump"],["jump"]);step(1,["right","down"],["dash"]);
  until(()=>p.grounded,30,["right","down"]);
  step(1,["right","jump"],["jump"]);
  assert(events.includes("wavedash")&&p.charge===1);
  step(23,["right","jump"]);step(17,["right"],["dash"]);
  until(()=>p.grounded,100,["right"]);assert(p.x>=2120&&Math.abs(p.y-244)<.025);
  // Descend past a moving hazard, then make a tight uphill jump.
  until(()=>p.x>=2340,150,["right"]);step(33,["right","jump"],["jump"]);
  step(17,["right"],["dash"]);until(()=>p.grounded,140,["right"]);
  assert(Math.abs(p.y-514)<.025);
  step(1,["right","jump"],["jump"]);until(()=>p.grounded,110,["right","jump"]);
  assert(Math.abs(p.y-484)<.025);
  // Timing gap at the actual new end of the stage.
  step(60);step(17,["right"],["dash"]);step(1,["right","jump"],["jump"]);
  until(()=>p.grounded,120,["right","jump"]);assert(p.x>3150);
  until(()=>events.includes("finish"),160,["right"]);
  assert(p.x>3300&&events.filter(e=>e==="superdash").length===3);
  assert(events.filter(e=>e==="crystal").length===1);
});
test("Faultline: initial pit punishes running without jumping",()=>{
  const r=F.makeRoom(1),p=F.createPlayer(r.spawn);
  for(let i=0;i<200&&!p.dead;i++)tick(p,r,["right"]);
  assert(p.dead);
});
test("Faultline: a normal running jump plus horizontal dash falls short of the opening gap",()=>{
  const r=F.makeRoom(1),p=F.createPlayer(r.spawn);
  while(p.x<194)tick(p,r,["right"]);
  run(32,p,r,["right","jump"],["jump"]);
  run(17,p,r,["right"],["dash"]);
  for(let i=0;i<100&&!p.dead;i++)tick(p,r,["right"]);
  assert(p.dead);
});

test("Faultline: multiple launch positions and timings clear the first three challenges",()=>{
  for(const [walk,dash,firstJump,upDash,shelfX,shelfJump] of [
    [16,16,27,12,454,28],
    [22,19,36,18,447,34],
    [18,17,39,20,458,38],
  ]){
    const {p,events,step,until}=route();
    step(walk,["right"]);step(dash,["right"],["dash"]);
    step(1,["right","jump"],["jump"]);
    until(()=>p.grounded,110,["right","jump"]);
    assert(p.x>456&&p.x<=572);
    until(()=>p.x>=572-.001,100,["right"]);
    step(firstJump,["right","jump"],["jump"]);step(upDash,["up"],["dash"]);
    step(1,["left","jump"],["jump"]);until(()=>p.grounded,150,["left","jump"]);
    assert(events.includes("wallboost")&&p.y===339);
    until(()=>p.x>=shelfX,120,["right"]);
    step(shelfJump,["right","jump"],["jump"]);step(17,["right"],["dash"]);
    assert(p.charge===1&&events.includes("crystal"));
    step(17,["right"],["dash"]);until(()=>p.grounded,150,["right"]);
    assert(p.x>=760&&p.x<960&&Math.abs(p.y-374)<.025);
  }
});


test("Drift: rebuilt mastery route needs extended supers, hypers, wall boost and a spring",()=>{
  const {p,r,events,step,until}=route(2);
  const count=e=>events.filter(v=>v===e).length;
  const walk=x=>until(()=>p.x>=x,250,["right"]);
  const land=(limit=180,h=["right","jump"])=>until(()=>p.grounded,limit,h);
  const superjump=(airDelay)=>{
    step(17,["right"],["dash"]);step(1,["right","jump"],["jump"]);
    assert(p.lastTechnique.kind==="superdash"&&p.lastTechnique.extended&&p.charge===1);
    step(airDelay,["right","jump"]);
    assert(!p.grounded);
    step(1,["up","right","jump"],["dash"]);assert(p.charge===0);
    land();
  };
  const hyper=()=>{
    step(16,["right","down"],["dash"]);step(1,["right","jump"],["jump"]);
    assert(p.lastTechnique.kind==="hyperdash"&&p.lastTechnique.extended&&p.charge===1);
    step(23,["right","jump"]);step(17,["right"],["dash"]);land(100,["right"]);
  };
  assert.equal(r.id,"drift");
  // First high super with a late up-forward dash onto a short island,
  // then a low hyper beneath the spikes.
  walk(162);superjump(57);assert(p.x>650&&p.x<740&&p.y===584);
  hyper();assert(p.x>=1030&&p.y===584);
  // Return shelf and air-crystal gate.
  walk(1300-.001);step(32,["right","jump"],["jump"]);
  step(14,["up"],["dash"]);step(1,["left","jump"],["jump"]);
  land(150,["left","jump"]);assert(count("wallboost")===1&&p.y===359);
  walk(1178);step(32,["right","jump"],["jump"]);step(17,["right"],["dash"]);
  assert(count("crystal")===1&&p.charge===1);
  step(17,["right"],["dash"]);land(150,["right"]);assert(p.y===394);
  // Long elevated gap and overhang: a full-height super cannot skip the descent.
  walk(1555);superjump(48);assert(p.x>2035&&p.x<2145&&p.y===369);
  walk(2170);until(()=>p.y>=687,150,[]);
  step(17,["right"],["dash"]);land(180,[]);
  assert(p.x>2275&&p.x<2350&&p.y===704);
  // Walk beneath the extended baffle, then activate the non-refilling spring.
  walk(2408);step(20);
  step(1,["jump"],["jump"]);until(()=>count("spring")===1,120,["jump"]);
  // Stay between the two sideways spike strips and reach the left wall
  // above the lower strip. Dash straight up, then jump off at full height.
  until(()=>p.y+p.h<=599,70,[]);
  until(()=>p.x<=2390+.001,80,["left"]);
  step(17,["up"],["dash"]);step(1,["right","jump"],["jump"]);
  assert(count("wallboost")===2&&p.charge===0&&p.vy<-600);
  step(40,["right","jump"]);walk(2550);land(180,[]);
  assert(p.y===549&&p.x>=2550);
  // Timed gap, second low corridor, and long final gap.
  walk(2574);superjump(54);assert(p.x>=3060&&p.y===544);
  walk(3105);hyper();assert(p.x>=3460&&p.y===544);
  walk(3515);superjump(57);assert(p.x>=4030&&p.y===524);
  until(()=>count("finish")===1,250,["right"]);
  assert(p.x>4310&&count("superdash")===4&&count("hyperdash")===2&&count("extended")===6);
});
test("Drift: a spring and one ordinary air dash cannot clear the spiked shaft",()=>{
  // Sample the full spring arc at several lateral positions and all upward
  // dash directions. No wall jump or second dash is supplied.
  for(const x of [2405,2410,2415,2420,2425,2430,2435])for(let delay=0;delay<=95;delay++){
    for(const aim of [["up"],["up","right"],["right"],["up","left"]]){
      for(const approach of [[],["left"],["right"]]){
        const r=F.makeRoom(2),p=F.createPlayer({x,y:688});
        p.vy=C.spring;
        run(delay,p,r,approach);
        if(p.dead||p.grounded)continue;
        run(17,p,r,aim,["dash"]);
        for(let i=0;i<110&&!p.dead&&!p.grounded;i++){
          tick(p,r,["right"]);
          assert(p.x<2500,"plain air dash bypassed the shaft");
        }
      }
    }
  }
});
test("Drift: the wallboost passage is not a single-frame trick",()=>{
  let success=0;
  for(let delay=12;delay<=20;delay++){
    const r=F.makeRoom(2),p=F.createPlayer({x:2390,y:557.5});
    run(delay,p,r,["up"],["dash"]);
    if(p.dead)continue;
    const ev=tick(p,r,["right","jump"],["jump"]);
    if(!ev.includes("wallboost"))continue;
    for(let i=0;i<150&&!p.dead;i++){
      tick(p,r,["right","jump"]);
      if(p.grounded&&p.x>=2550&&p.y===549){success++;break;}
    }
  }
  assert(success>=3,"wallboost passage must allow multiple jump timings");
});
test("Drift: plain supers cannot clear the four wide gaps without a subsequent air dash",()=>{
  // Probe an entire run-up range and all valid super launch timings.
  // A valid launch is allowed to finish its whole trajectory, but receives
  // no additional dash or jump. The real full-route test proves the
  // intended chained moves do cross every gap.
  for(const [edge,y,dest,dy] of [[260,630,650,610],[1658,420,2035,395],[2670,575,3060,570],[3610,570,4030,550]]){
    let valid=0;
    for(let x=edge-100;x<edge;x+=5)for(let delay=0;delay<=24;delay++){
      const r=F.makeRoom(2),p=F.createPlayer({x,y:y-C.height});
      // Remove moving hazards for the reach check, so a failed jump cannot
      // be explained merely by its starting hazard phase.
      r.hazards=[];
      for(let i=0;i<delay&&!p.dead;i++)tick(p,r,["right"],i===0?["dash"]:[]);
      if(p.dead)continue;
      const ev=tick(p,r,["right","jump"],delay===0?["dash","jump"]:["jump"]);
      if(!ev.includes("superdash"))continue;
      valid++;
      for(let i=0;i<160&&!p.dead;i++){
        tick(p,r,["right","jump"]);
        assert(!(p.grounded&&p.x>=dest-C.width&&Math.abs(p.y-(dy-C.height))<.025),
          `plain super reached island ${dest} from ${x} with delay ${delay}`);
      }
    }
    assert(valid>100);
  }
});
test("Drift: full-height supers hit the low spiked ceilings while extended hypers fit",()=>{
  for(const [x,y,target] of [[686,610,1050],[3105,570,3480]]){
    const r=F.makeRoom(2),p=F.createPlayer({x,y:y-C.height});
    run(16,p,r,["right"],["dash"]);
    const e=tick(p,r,["right","jump"],["jump"]);
    assert(e.includes("superdash")||p.dead);
    for(let i=0;i<60&&!p.dead;i++)tick(p,r,["right","jump"]);
    assert(p.dead&&p.x<target);
  }
});
test("both campaign stages extend over three view widths and have vertical scroll",()=>{
  for(const r of F.rooms.slice(1)){
    assert(r.width>=960*3&&r.height>540);
    assert(r.finish.x>r.width-100);
    const p=F.createPlayer(r.spawn);
    assert(!r.solids.some(s=>F.overlaps(s,p)));
    assert(!r.spikes.some(s=>F.overlaps(s,p)));
    assert(!r.hazards.some(s=>F.overlaps(s,p)));
  }
});
