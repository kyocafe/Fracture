/* Render-only, deterministic environment art. No browser/dependencies required. */
const assert=require("node:assert/strict");
const {test}=require("node:test");
require("../js/abyss.js");
const F=globalThis.Fracture;
function context(){
  const calls=[];
  let depth=0;
  const record=(m,args)=>{assert(args.every(Number.isFinite),m);calls.push([m,...args]);};
  const ctx={
    save(){depth++;calls.push(["save"]);},
    restore(){assert(depth>0);depth--;calls.push(["restore"]);},
    set fillStyle(v){assert(v);calls.push(["fillStyle",String(v)]);},
    set strokeStyle(v){assert(v);calls.push(["strokeStyle",String(v)]);},
    set lineWidth(v){assert(Number.isFinite(v)&&v>0);calls.push(["lineWidth",v]);},
  };
  for(const m of ["beginPath","closePath","moveTo","lineTo","arc","fill","stroke",
    "fillRect","strokeRect","translate","scale"])ctx[m]=(...v)=>record(m,v);
  for(const m of ["createLinearGradient","createRadialGradient"])ctx[m]=(...v)=>{
    record(m,v);return {addColorStop(a,b){assert(Number.isFinite(a)&&a>=0&&a<=1);assert(b);calls.push(["stop",a,b]);},toString:()=>"gradient"};
  };
  return {ctx,calls,depth:()=>depth};
}
test("obsidian mesh is deterministic, stays in the collision rectangle, and restores its transform",()=>{
  const r=Object.freeze({x:23,y:17,w:151,h:226}),cam=Object.freeze({x:0,y:0});
  const a=context(),b=context();
  F.drawAbyssTerrain(a.ctx,r,cam);
  F.drawAbyssTerrain(b.ctx,r,cam);
  assert.deepEqual(a.calls,b.calls);assert.equal(a.depth(),0);
  for(const [kind,x,y,w,h] of a.calls){
    if(["moveTo","lineTo","fillRect","strokeRect"].includes(kind)){
      assert(x>=r.x&&y>=r.y&&x<=r.x+r.w&&y<=r.y+r.h);
      if(kind.endsWith("Rect"))assert(x+w<=r.x+r.w+.001&&y+h<=r.y+r.h+.001&&w>=0&&h>=0);
    }
  }
  assert(a.calls.some(v=>v[0]==="fillStyle"&&v[1]===F.abyssPalette.edge));
});
test("terrain entirely outside the viewport is skipped",()=>{
  const a=context();F.drawAbyssTerrain(a.ctx,Object.freeze({x:2000,y:0,w:32,h:80}),{x:0,y:0});
  assert.equal(a.calls.length,0);
});
test("abyss background is deterministic, follows camera and time, with reduced-motion support",()=>{
  const a=context(),b=context(),c=context(),d=context(),e=context();
  const cam=Object.freeze({x:200,y:100});
  F.drawAbyssBackground(a.ctx,cam,960,540,4);
  F.drawAbyssBackground(b.ctx,cam,960,540,4);
  F.drawAbyssBackground(c.ctx,{x:230,y:110},960,540,7);
  F.drawAbyssBackground(d.ctx,cam,960,540,4,true);
  F.drawAbyssBackground(e.ctx,{x:230,y:110},960,540,7,true);
  assert.deepEqual(a.calls,b.calls);
  assert.notDeepEqual(c.calls,a.calls);
  assert.deepEqual(d.calls,e.calls);
  for(const q of [a,b,c,d,e])assert.equal(q.depth(),0);
});
