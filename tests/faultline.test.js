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
function route(){
  const r=F.makeRoom(1),p=F.createPlayer(r.spawn),events=[];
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
test("Faultline: opening super, wall boost, crystal chain and timed final gap are beatable from the real spawn",()=>{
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
  until(()=>events.includes("finish"),120,["right"]);
  assert(events.filter(e=>e==="superdash").length===2);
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
