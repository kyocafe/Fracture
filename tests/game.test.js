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
  const window=new Element();let callback,clock=0,store=new Map();
  const sandbox=vm.createContext({document,window,console,performance:{now:()=>clock},requestAnimationFrame:fn=>{callback=fn},
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
  for(const file of ['rooms.js','player.js','settings.js','character.js','abyss.js','game.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file),'utf8'),sandbox,{filename:file});
  const F=sandbox.Fracture;
  return {elements,F,store,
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
