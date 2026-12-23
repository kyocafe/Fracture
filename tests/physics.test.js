const assert = require('node:assert/strict');
const test = require('node:test');
require('../js/rooms.js'); require('../js/player.js'); require('../js/settings.js');
const F = globalThis.Fracture, C=F.physics;
const floor={x:0,y:200,w:1200,h:50};
const mkRoom=(extras={})=>({width:1200,height:600,solids:[floor],spikes:[],springs:[],crystals:[],hazards:[],...extras});
const input=(held=[],pressed=[])=>({held:a=>held.includes(a),pressed:a=>pressed.includes(a)});
const step=(p,r,h=[],e=[])=>F.stepPlayer(p,r,input(h,e),C.step);
const spawn=(x=100,y=174)=>F.createPlayer({x,y});
const settle=(p,r,n=2)=>{for(let i=0;i<n;i++)step(p,r)};
test('grounded jump, variable height, and landing',()=>{
  const r=mkRoom(), a=spawn(), b=spawn();
  settle(a,r);settle(b,r);
  step(a,r,['jump'],['jump']); step(b,r,['jump'],['jump']);
  let minA=a.y,minB=b.y;
  for(let i=0;i<85;i++){
    step(a,r,['jump']);step(b,r);
    minA=Math.min(minA,a.y);minB=Math.min(minB,b.y);
  }
  assert(minA<minB-25);
  assert(a.grounded && b.grounded);
});
test('coyote time permits a late jump and expires',()=>{
  const r=mkRoom({solids:[{x:0,y:200,w:120,h:50}]});
  const a=spawn(119), b=spawn(119);
  a.vx=b.vx=C.run;
  step(a,r,['right']);step(b,r,['right']);
  for(let i=0;i<4;i++)step(a,r,['right']);
  assert(step(a,r,['right','jump'],['jump']).includes('jump'));
  for(let i=0;i<16;i++)step(b,r,['right']);
  assert(!step(b,r,['right','jump'],['jump']).includes('jump'));
});
test('jump buffer survives landing and is consumed once',()=>{
  const r=mkRoom(),p=spawn(100,152);p.vy=350;
  let events=step(p,r,['jump'],['jump']);
  assert(!events.includes('jump'));
  for(let i=0;i<12;i++)events=events.concat(step(p,r,['jump']));
  assert.equal(events.filter(e=>e==='jump').length,1);
  assert(p.vy<0);
});
test('eight dash directions normalize and charge does not refill in air',()=>{
  const r=mkRoom({solids:[]});
  for(const held of [['left'],['right'],['up'],['down'],['left','up'],['right','up'],['left','down'],['right','down']]){
    const p=spawn(300,200);step(p,r,held,['dash']);
    assert(Math.abs(Math.hypot(p.vx,p.vy)-C.dashSpeed)<1e-6);
    assert.equal(p.charge,0);
    for(let i=0;i<20;i++)step(p,r);
    assert(!step(p,r,held,['dash']).includes('dash'));
  }
});
test('swept dash does not tunnel through a thin wall',()=>{
  const r=mkRoom({solids:[{x:125,y:0,w:2,h:600}]});
  const p=spawn(100,100);
  step(p,r,['right'],['dash']);
  for(let i=0;i<12;i++)step(p,r,['right']);
  assert(p.x+p.w<=125.001);
  assert(!p.dash);
});
test('wall slide and wall jump function symmetrically',()=>{
  for(const dir of [-1,1]){
    const wall=dir===1?{x:120,y:0,w:20,h:500}:{x:80,y:0,w:20,h:500};
    const r=mkRoom({solids:[wall]}),p=spawn(100,100),key=dir===1?'right':'left';
    p.vy=400;
    step(p,r,[key]);
    assert(p.vy<=C.wallSlide);
    assert(step(p,r,[key,'jump'],['jump']).includes('walljump'));
    assert(p.vx*dir<0&&p.vy<0);
  }
});
test('ground dash + buffered jump activates superdash, spends charge and retains forward boost',()=>{
  const r=mkRoom(),p=spawn();
  settle(p,r);step(p,r,['right'],['dash']);
  let events=step(p,r,['right','jump'],['jump']);
  for(let i=0;i<4;i++)events=events.concat(step(p,r,['right','jump']));
  assert.equal(events.filter(x=>x==='superdash').length,1);
  assert(p.vx>C.run && p.vy<0);
  assert.equal(p.charge,0);assert(!p.dash);
  assert(!step(p,r,['right','jump'],['dash']).includes('dash'));
  for(let i=0;i<100;i++)step(p,r,['right','jump']);
  assert(p.grounded && p.charge===1);
});
test('superdash has greater horizontal jump reach than normal jump',()=>{
  const r=mkRoom(),normal=spawn(),sup=spawn();
  normal.vx=C.run;step(normal,r,['right','jump'],['jump']);
  let n=0;while(!normal.grounded && n++<150)step(normal,r,['right','jump']);
  step(sup,r,['right'],['dash']);
  for(let i=0;i<4;i++)step(sup,r,['right']);
  assert(step(sup,r,['right','jump'],['jump']).includes('superdash'));
  const launchX=sup.x;n=0;
  while(!sup.grounded && n++<150)step(sup,r,['right','jump']);
  assert(sup.x-launchX>normal.x-100+40);
});
test('airborne horizontal and upward-diagonal dashes cannot activate superdash',()=>{
  for(const [r,held] of [[mkRoom({solids:[]}),['right']],[mkRoom(),['up','right']]]){
    const p=spawn();step(p,r,held,['dash']);let ev=[];
    for(let i=0;i<6;i++)ev=ev.concat(step(p,r,[...held,'jump'],i===3?['jump']:[]));
    assert(!ev.includes('superdash'));
  }
});
test('crystal refills one charge and has a cooldown; spring launches without refill',()=>{
  const cry={x:100,y:100,w:22,h:22,cooldown:0};
  const r=mkRoom({solids:[],crystals:[cry]}),p=spawn(100,100);p.charge=0;
  assert(step(p,r).includes('crystal'));assert.equal(p.charge,1);assert(cry.cooldown>0);
  p.charge=0;assert(!step(p,r).includes('crystal'));assert.equal(p.charge,0);
  const s=mkRoom({solids:[],springs:[{x:100,y:200,w:40,h:16}]});
  const q=spawn(100,170);q.charge=0;q.vy=600;
  assert(step(q,s).includes('spring'));assert.equal(q.vy,C.spring);assert.equal(q.charge,0);
});
test('death takes priority, returns only once, room instance resets crystals and hazard phase',()=>{
  const r=mkRoom({solids:[],spikes:[{x:100,y:100,w:30,h:30}],finish:{x:100,y:100,w:30,h:30}});
  const p=spawn(100,100);assert.deepEqual(step(p,r),['death']);assert.deepEqual(step(p,r),[]);
  const a=F.makeRoom();F.advanceRoom(a,.5);a.crystals[0].cooldown=2;
  const b=F.makeRoom();assert.equal(b.crystals[0].cooldown,0);assert.notEqual(a.hazards[0].y,b.hazards[0].y);
});
test('practice starts are safe and supported',()=>{
  const r=F.makeRoom();
  for(const s of r.stations){
    const p=F.createPlayer(s);assert(!r.solids.some(o=>F.overlaps(o,p)),s.name);
    assert(!r.spikes.some(o=>F.overlaps(o,p)),s.name);
    assert(!r.hazards.some(o=>F.overlaps(o,p)),s.name);
    step(p,r);assert(p.grounded,s.name);
  }
});
test('bindings reject conflicting keys and preserve fresh presses',()=>{
  const i=new F.Input();assert(i.remap('jump','KeyA'));
  assert.equal(i.remap('jump','KeyZ'),'');i.press('KeyZ');assert(i.pressed('jump'));
  i.flush();assert(!i.pressed('jump')&&i.held('jump'));i.press('KeyZ');assert(!i.pressed('jump'));
  i.release('KeyZ');i.press('KeyZ');assert(i.pressed('jump'));i.restore();assert.equal(i.label('jump'),'Space');
});

/* Deterministic route checks using the actual level data. These verify reachability,
   not that these timings feel comfortable to a human player. */
function course(station){
  const r=F.makeRoom(), p=F.createPlayer(r.stations[station]), events=[];
  return {r,p,events,
    step(n,h=[],press=[]){
      for(let i=0;i<n;i++){
        F.advanceRoom(r,C.step);events.push(...step(p,r,h,i===0?press:[]));
        assert(!p.dead,"Player died during scripted route at "+p.x.toFixed(1)+","+p.y.toFixed(1));
      }
    },
    walkTo(x){let n=0;while(p.x<x && n++<500)this.step(1,['right']);assert(n<500);}
  };
}
test('actual practice course: normal jump and dash gap can be crossed',()=>{
  const a=course(0);a.walkTo(325);a.step(1,['right','jump'],['jump']);a.step(75,['right','jump']);
  assert(a.p.x>436&&a.p.grounded);
  const b=course(1);b.walkTo(700);b.step(1,['right','jump'],['jump']);b.step(30,['right','jump']);
  b.step(1,['right'],['dash']);b.step(85,['right']);assert(b.p.x>876&&b.p.grounded);
});
test('actual practice course: wall jump and diagonal dash reach the ledge',()=>{
  const s=course(2);s.walkTo(1080);s.step(1,['right','jump'],['jump']);s.step(25,['right','jump']);
  s.step(1,['right','jump'],['jump']);assert(s.events.includes('walljump'));
  s.step(10,['right','jump']);s.step(1,['up','right'],['dash']);s.step(70,['right']);
  assert(s.p.y<400&&s.p.grounded&&s.p.x>1168);
});
test('actual practice course: superdash reaches the next platform',()=>{
  const s=course(3);s.walkTo(1230);s.step(1,['right'],['dash']);s.step(5,['right']);
  s.step(1,['right','jump'],['jump']);assert(s.events.includes('superdash'));
  s.step(95,['right','jump']);assert(s.p.x>=1468&&s.p.grounded);
});
test('actual practice course: spring and crystal route can continue to the next platform',()=>{
  const s=course(4);s.walkTo(1668);s.step(1,['right','jump'],['jump']);
  let n=0;while(!s.events.includes('spring')&&n++<100)s.step(1,['right','jump']);
  assert(s.events.includes('spring'));s.step(38,['right']);s.step(1,['right'],['dash']);s.step(65,['right']);
  assert(s.events.includes('crystal'));assert(s.p.grounded&&s.p.x>1956);
  s.walkTo(2100);s.step(1,['right','jump'],['jump']);s.step(30,['right','jump']);s.step(1,['right'],['dash']);s.step(70,['right']);
  assert(s.p.grounded&&s.p.x>2252);
});
test('actual practice course: moving hazard can be cleared',()=>{
  const s=course(5);s.walkTo(2397);s.step(1,['right','jump'],['jump']);s.step(29,['right','jump']);
  s.step(1,['right'],['dash']);s.step(100,['right']);assert(s.p.x>2492&&s.p.grounded);
});

test('extended super refills only after the delay; early, extended, and late inputs are distinct',()=>{
  for (const dir of [-1,1]) {
    const r=mkRoom(),key=dir===1?'right':'left';
    const a=spawn(600),b=spawn(600),late=spawn(600);
    // Simultaneous press is a quick super; holding a direction is not required.
    a.facing=dir;
    assert(step(a,r,['jump'],['dash','jump']).includes('superdash'));
    assert.equal(a.charge,0);assert.equal(a.vx,C.superX*dir);
    step(b,r,[key],['dash']);
    for(let i=0;i<16;i++)step(b,r,[key]);
    assert.equal(b.charge,1);
    const ev=step(b,r,[key,'jump'],['jump']);assert(ev.includes('superdash')&&ev.includes('extended'));
    assert.equal(b.charge,1);assert.equal(b.vx,C.superX*dir);assert(b.lastTechnique.extended);
    assert(step(b,r,['up'],['dash']).includes('dash'));assert.equal(b.charge,0);
    for(let i=0;i<18;i++)step(b,r);assert(!step(b,r,['up'],['dash']).includes('dash'));
    step(late,r,[key],['dash']);for(let i=0;i<26;i++)step(late,r,[key]);
    assert.deepEqual(step(late,r,[key,'jump'],['jump']),['jump']);
  }
});
test('super dash retention is timing-dependent at every valid launch tick',()=>{
  const r=mkRoom();
  for(const dir of [-1,1])for(let ticks=0;ticks<=24;ticks++){
    const p=spawn(600),key=dir===1?'right':'left';
    for(let i=0;i<ticks;i++)step(p,r,[key],i===0?['dash']:[]);
    const events=step(p,r,[key,'jump'],ticks===0?['dash','jump']:['jump']);
    assert(events.includes('superdash'),`direction ${dir}, tick ${ticks}`);
    const retained=ticks>=16;
    assert.equal(p.charge,+retained);
    assert.equal(p.lastTechnique.extended,retained);
    assert.equal(step(p,r,['up','jump'],['dash']).includes('dash'),retained);
    assert.equal(p.charge,0);
  }
});
test('same-direction momentum decays gradually; reversing remains possible',()=>{
  const r=mkRoom(),a=spawn(300),b=spawn(300);
  step(a,r,['right','jump'],['dash','jump']);step(b,r,['right','jump'],['dash','jump']);
  for(let i=0;i<20;i++){step(a,r,['right','jump']);step(b,r,['left','jump']);}
  assert(a.vx>C.run*2);assert(b.vx<a.vx-80);
  assert(a.vy<0&&b.vy<0);
});
test('dash cooldown alone cannot refill in midair, even with coyote super',()=>{
  const r=mkRoom({solids:[{x:0,y:200,w:120,h:50}]}),p=spawn(112);
  step(p,r,['right'],['dash']);
  step(p,r,['right']);
  assert(!p.grounded);
  assert(step(p,r,['right','jump'],['jump']).includes('superdash'));
  assert.equal(p.charge,0);
  for(let i=0;i<20;i++)step(p,r,['right','jump']);
  assert.equal(p.charge,0);
});
test('a down-diagonal airborne dash that lands late gives an extended wavedash',()=>{
  for(const dir of [-1,1]){
    const r=mkRoom(),p=spawn(500,114),key=dir===1?'right':'left';
    step(p,r,[key,'down'],['dash']);
    let n=0;while(!p.grounded&&n++<25)step(p,r,[key,'down']);
    assert(p.grounded);assert(p.charge===1);
    const ev=step(p,r,[key,'jump'],['jump']);
    assert(ev.includes('wavedash')&&ev.includes('extended'));
    assert.equal(p.vx,C.waveX*dir);assert.equal(p.charge,1);
    assert(Math.abs(p.vy)<Math.abs(C.jump)*.6);
  }
});
test('down-forward dash carries slide speed into the run and brakes responsively',()=>{
  const r=mkRoom();
  for(const dir of [-1,1]){
    const key=dir===1?'right':'left',other=dir===1?'left':'right',p=spawn(600,130);
    step(p,r,[key,'down'],['dash']);
    let n=0;while(!p.grounded&&n++<24)step(p,r,[key,'down']);
    assert(p.grounded);assert.equal(p.vx,C.dashSlideSpeed*dir);
    while(p.dash)step(p,r,[key,'down']);
    assert.equal(p.vx,C.dashSlideSpeed*dir);
    for(let i=0;i<24;i++)step(p,r,[key]);
    assert(Math.abs(p.vx)>C.run+200);
    const before=Math.abs(p.vx);
    for(let i=0;i<12;i++)step(p,r,[other]);
    assert(Math.abs(p.vx)<before-200);
    for(let i=0;i<30;i++)step(p,r,[other]);
    assert.equal(p.vx,-dir*C.run);
  }
});
test('diagonal dash that expires just before landing also preserves horizontal momentum',()=>{
  const r=mkRoom(),p=spawn(500,95);
  step(p,r,['right','down'],['dash']);
  while(p.dash)step(p,r,['right','down']);
  assert(!p.grounded&&p.vx>C.run*2);
  let n=0;while(!p.grounded&&n++<30)step(p,r,['right']);
  assert(p.grounded&&p.vx>C.run*1.8);
  assert.equal(p.charge,1); // ordinary grounded recharge, not a new refund
});
test('early wavedash spends the charge; pressing just before touchdown buffers the jump',()=>{
  const r=mkRoom(),p=spawn(300,152);
  step(p,r,['right','down'],['dash']);
  step(p,r,['right','down','jump'],['jump']);
  let e=[],n=0;while(!e.includes('wavedash')&&n++<15)e=e.concat(step(p,r,['right','jump']));
  assert(e.includes('wavedash'));assert(!e.includes('extended'));
  assert.equal(p.charge,0);
});
test('grounded down-diagonal dash uses the shorter hyper jump and can extend',()=>{
  const r=mkRoom(),p=spawn(300),q=spawn(300);
  assert(step(p,r,['right','down','jump'],['dash','jump']).includes('hyperdash'));
  assert.equal(p.charge,0);assert.equal(p.vx,C.waveX);
  step(q,r,['right','down'],['dash']);for(let i=0;i<16;i++)step(q,r,['right','down']);
  assert(q.grounded&&q.charge===1);
  const ev=step(q,r,['right','jump'],['jump']);
  assert(ev.includes('hyperdash')&&ev.includes('extended'));assert.equal(q.vx,C.waveX);
});
test('straight down, too-high dives, and blocked dash cannot grant an invalid boost',()=>{
  const r=mkRoom();
  const down=spawn(300,164);step(down,r,['down'],['dash']);let ev=[];
  for(let i=0;i<25;i++)ev=ev.concat(step(down,r,['jump'],i===5?['jump']:[]));
  assert(!ev.some(e=>['wavedash','hyperdash','superdash'].includes(e)));
  const high=spawn(300,10);step(high,r,['right','down'],['dash']);
  let n=0;while(!high.grounded&&n++<150)step(high,r,['right']);
  assert(high.grounded);assert.deepEqual(step(high,r,['right','jump'],['jump']),['jump']);
  const blocked=spawn(100);const w=mkRoom({solids:[floor,{x:122,y:70,w:20,h:130}]});
  step(blocked,w,['right'],['dash']);
  const e=step(blocked,w,['left','jump'],['jump']);
  assert(!e.includes('superdash'));
});
test('actual practice course: extended super keeps the charge and lands safely',()=>{
  const s=course(3);s.step(1,['right'],['dash']);s.step(16,['right']);
  s.step(1,['right','jump'],['jump']);assert(s.events.includes('extended')&&s.events.includes('superdash'));
  s.step(90,['right','jump']);assert(s.p.grounded&&s.p.x>1468);
});
test('actual practice course: wavedash station, final gap and exit',()=>{
  const s=course(6);s.step(1,['jump'],['jump']);s.step(33,['jump']);
  s.step(1,['right','down'],['dash']);let n=0;
  while(!s.p.grounded&&n++<30)s.step(1,['right','down']);
  s.step(1,['right','jump'],['jump']);
  assert(s.events.includes('extended')&&s.events.includes('wavedash'));
  let t=0;while(!s.p.grounded&&t++<90)s.step(1,['right','jump']);
  assert(s.p.grounded);
  s.walkTo(2990);
  s.step(1,['right','jump'],['jump']);s.step(30,['right','jump']);
  s.step(1,['right'],['dash']);s.step(150,['right']);assert(s.events.includes('finish'));
});
