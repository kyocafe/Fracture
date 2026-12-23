/* Integration smoke test of orchestration in a minimal DOM/canvas mock.
   This does not replace a real browser or visual QA. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
function boot(){
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  class Element {
    constructor(tag='div'){this.tag=tag;this.children=[];this.listeners={};this.value='0';this.hidden=false;this.open=false;this.checked=false;
      this.classList={toggle(){}};this.textContent='';}
    addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
    dispatch(type,event={}){for(const fn of this.listeners[type]||[])fn({target:this,preventDefault(){},stopPropagation(){},...event});}
    append(...a){this.children.push(...a);}
    replaceChildren(...a){this.children=[...a];}
    setAttribute(){}
    focus(){}
    showModal(){this.open=true;}
    close(){this.open=false;this.dispatch('close');}
    getContext(){return new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get(t,k){return t[k]??(()=>{});}});}
  }
  const elements=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const document=new Element();document.body=new Element('body');document.getElementById=id=>{assert(elements[id],"Missing HTML ID "+id);return elements[id]};document.createElement=tag=>new Element(tag);
  const window=new Element();let callback,clock=0,store=new Map(),randomDraws=0;
  const math=Object.create(Math);math.random=()=>{randomDraws++;return .5;};
  const sandbox=vm.createContext({document,window,console,Math:math,performance:{now:()=>clock},requestAnimationFrame:fn=>{callback=fn},
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
  for(const file of ['rooms.js','player.js','settings.js','character.js','abyss.js','game.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),sandbox,{filename:file});
  const F=sandbox.Fracture;
  return {elements,F,store,randomDraws:()=>randomDraws,
    advance(n=1){for(let i=0;i<n;i++){const cb=callback;clock+=1000/60;cb(clock);}},
    down(code){window.dispatch('keydown',{code,target:elements.game,repeat:false});},
    up(code){window.dispatch('keyup',{code,target:elements.game});},
    select(i){elements.station.value=String(i);elements.station.dispatch('change');},
    click(id){elements[id].dispatch('click');},snapshot:()=>F.snapshot()};
}
test('game initializes, animates, scrolls, respawns, and pauses',()=>{
  const b=boot();b.select(0);b.advance();assert.equal(b.snapshot().player.x,72);
  b.down('ArrowRight');b.advance(16);assert(b.snapshot().player.x>95);
  for(let i=0;i<240&&b.snapshot().deaths===0;i++)b.advance();
  b.up('ArrowRight');assert.equal(b.snapshot().deaths,1);b.advance(10);assert(b.snapshot().player.x<100);
  b.select(3);assert(b.snapshot().camera.x>0);
  b.down('Escape');assert(b.snapshot().paused);b.down('Escape');assert(!b.snapshot().paused);
  b.down('ArrowRight');b.down('ShiftLeft');b.advance(3);b.down('Space');b.advance(3);
  assert(b.snapshot().player.vx>300&&b.snapshot().player.vy<0);assert.equal(b.snapshot().player.charge,0);
});
test('controls dialog handles rebinding and defaults; settings persist to storage',()=>{
  const b=boot();b.click('settings');
  assert(b.elements.settingsDialog.open);
  const jumpRow=b.elements.bindings.children[4];
  jumpRow.children[1].dispatch('click');
  b.down('KeyZ');
  assert(b.store.get('fracture.bindings.v1').includes('KeyZ'));
  b.elements.settingsDialog.close();b.advance();b.down('KeyZ');b.advance(4);
  assert(b.snapshot().player.vy<0);
  b.click('settings');b.click('restore');assert(b.store.get('fracture.bindings.v1').includes('Space'));
  b.elements.settingsDialog.close();
});
test('extended super is reported in the HUD and retains an air dash',()=>{
  const b=boot();b.select(3);b.down('ArrowRight');b.down('ShiftLeft');
  b.advance(9);b.down('Space');b.advance(1);
  const p=b.snapshot().player;
  assert.equal(p.lastTechnique.kind,'superdash');assert(p.lastTechnique.extended);
  assert.equal(p.charge,1);assert(b.elements.lastMove.textContent.includes('Extended Super'));
  b.up('ShiftLeft');b.down('ShiftLeft');b.advance(1);assert.equal(b.snapshot().player.charge,0);
});
test('successful supers and extended supers do not emit the trick spark burst',()=>{
  for(const delay of [3,9]){
    const b=boot();b.select(3);b.down('ArrowRight');b.down('ShiftLeft');
    b.advance(delay);const before=b.randomDraws();b.down('Space');b.advance(1);
    assert.equal(b.snapshot().player.lastTechnique.kind,'superdash');
    assert.equal(b.snapshot().player.lastTechnique.extended,delay===9);
    assert.equal(b.randomDraws(),before);
  }
});
test('first level is the default, death resets the level and practice stays selectable',()=>{
  const b=boot();b.advance();assert.equal(b.snapshot().roomId,'faultline');
  assert.equal(b.elements.roomName.textContent,'01 · Faultline');
  assert.equal(b.elements.station.children[0].value,'level1');
  b.down('ArrowRight');for(let i=0;i<240&&b.snapshot().deaths===0;i++)b.advance();
  b.up('ArrowRight');assert.equal(b.snapshot().deaths,1);b.advance(10);
  assert.equal(b.snapshot().roomId,'faultline');assert.equal(b.snapshot().player.x,72);
  b.select(0);assert.equal(b.snapshot().roomId,'training');
  b.select('level1');assert.equal(b.snapshot().roomId,'faultline');assert.equal(b.snapshot().deaths,0);
});
test('long campaign scrolls in both axes and advances from Faultline to Drift',()=>{
  // The same successful input-only routes as the standalone physics checks,
  // replayed through the actual game loop. This supplies legal input states
  // at fixed simulation ticks; it never sets player position or velocity.
  const routes={
    faultline:[[18,"r",""],[17,"r","d"],[63,"rj","j"],[29,"r",""],[32,"rj","j"],[14,"u","d"],[74,"lj","j"],[40,"r",""],[32,"rj","j"],[17,"r","d"],[59,"r","d"],[60,"",""],[46,"r",""],[17,"r","d"],[68,"rj","j"],[28,"r",""],[64,"rj","j"],[48,"r",""],[82,"r","d"],[33,"rj","j"],[17,"rv","d"],[24,"rj","j"],[124,"r","d"],[33,"rj","j"],[105,"r","d"],[59,"rj","j"],[60,"",""],[17,"r","d"],[68,"rj","j"],[55,"r",""]],
    drift:[[59,"r",""],[17,"r","d"],[58,"rj","j"],[1,"urj","d"],[64,"rj",""],[16,"rv","d"],[24,"rj","j"],[172,"r","d"],[32,"rj","j"],[14,"u","d"],[77,"lj","j"],[43,"r",""],[32,"rj","j"],[17,"r","d"],[90,"r","d"],[17,"r","d"],[49,"rj","j"],[1,"urj","d"],[67,"rj",""],[67,"r",""],[70,"",""],[17,"r","d"],[16,"",""],[73,"r",""],[20,"",""],[64,"j","j"],[33,"",""],[24,"l",""],[17,"u","d"],[41,"rj","j"],[34,"r",""],[37,"",""],[7,"r",""],[17,"r","d"],[55,"rj","j"],[1,"urj","d"],[69,"rj",""],[6,"r",""],[16,"rv","d"],[24,"rj","j"],[61,"r","d"],[17,"r","d"],[58,"rj","j"],[1,"urj","d"],[64,"rj",""],[149,"r",""]],
  };
  const keys={r:"right",l:"left",u:"up",v:"down",j:"jump",d:"dash"};
  const queue=Object.fromEntries(Object.entries(routes).map(([id,seq])=>[id,seq.flatMap(([ticks,held,pressed])=>
    Array.from({length:ticks},(_,i)=>({held:[...held].map(k=>keys[k]),pressed:i===0?[...pressed].map(k=>keys[k]):[]})))]));
  const b=boot(),original=b.F.stepPlayer,positions={faultline:{x:0,minY:Infinity,maxY:0},drift:{x:0,minY:Infinity,maxY:0}};
  const tick={faultline:0,drift:0};
  b.F.stepPlayer=(p,r,_,dt)=>{
    const i=tick[r.id]++,item=queue[r.id][i];
    assert(item,"script exhausted for "+r.id);
    const ev=original(p,r,{held:a=>item.held.includes(a),pressed:a=>item.pressed.includes(a)},dt);
    assert(!p.dead,"unexpected death in "+r.id+" at tick "+i);
    if(ev.includes("finish"))assert.equal(i,queue[r.id].length-1);
    return ev;
  };
  b.down("ArrowRight"); // starts the campaign timer; scripted input drives physics.
  let seenDrift=false;
  for(let i=0;i<1700&&!b.snapshot().finished;i++){
    b.advance();
    const s=b.snapshot(),cam=positions[s.roomId],r=b.F.rooms[s.roomIndex];
    if(s.roomId==="drift"){
      seenDrift=true;assert.equal(b.elements.station.value,"level2");
      assert.equal(b.elements.roomName.textContent,"02 · Drift");
    }
    cam.x=Math.max(cam.x,s.camera.x);cam.minY=Math.min(cam.minY,s.camera.y);cam.maxY=Math.max(cam.maxY,s.camera.y);
    assert(s.camera.x>=0&&s.camera.x<=r.width-960+.001);
    assert(s.camera.y>=0&&s.camera.y<=r.height-540+.001);
    assert(s.player.x>=s.camera.x-1&&s.player.x+s.player.w<=s.camera.x+961);
    assert(s.player.y>=s.camera.y-1&&s.player.y+s.player.h<=s.camera.y+541);
  }
  assert(seenDrift&&b.snapshot().finished&&b.snapshot().deaths===0&&b.snapshot().elapsed>20);
  for(const cam of Object.values(positions)){
    assert(cam.x>2000);assert(cam.maxY-cam.minY>120);
  }
  b.select("level2");assert.equal(b.snapshot().roomId,"drift");assert.equal(b.snapshot().elapsed,0);
  assert.equal(b.snapshot().player.x,64);
  b.select("level1");assert.equal(b.snapshot().roomId,"faultline");
});
