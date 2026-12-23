const {test}=require("node:test");
const assert=require("node:assert/strict");
require("../js/player.js");
require("../js/character.js");
const F=globalThis.Fracture;
const player=(overrides={})=>Object.assign(F.createPlayer({x:50,y:120}),{grounded:true},overrides);
const animation=()=>F.createCharacterAnimation();
function context() {
  const calls=[],colors=[];
  let depth=0;
  const ctx={globalAlpha:1,save(){depth++},restore(){depth--},
    get fillStyle(){return colors.at(-1)},set fillStyle(v){colors.push(v)}};
  for(const method of ["translate","scale","rotate","beginPath","moveTo","lineTo","closePath","fill","stroke","fillRect"]){
    ctx[method]=(...args)=>{assert(args.every(Number.isFinite));calls.push([method,...args])};
  }
  return {ctx,calls,colors,depth:()=>depth};
}
test("selects the matching render pose for all gameplay states",()=>{
  const cases=[[{}, "idle"],[{vx:220},"run"],[{grounded:false,vy:-400},"jump"],
    [{grounded:false,vy:100},"fall"],[{grounded:false,state:"wall slide"},"wall"],
    [{dash:{x:1,y:0},charge:0},"dash"],[{carry:1,state:"wavedash"},"boost"],[{dead:true},"death"]];
  for(const [props,kind] of cases) assert.equal(F.characterPose(player(props),animation()).kind,kind);
});
test("stride, landing squash, and idle animation evolve without modifying gameplay",()=>{
  const p=Object.freeze(player({vx:220})),a=animation(),first=F.characterPose(p,a);
  F.advanceCharacterAnimation(a,p,1/60,["land"]);
  const after=F.characterPose(p,a);
  assert.notDeepEqual(first.legs,after.legs);
  assert(after.squash<first.squash);
  assert.equal(a.landing,.095);
  F.advanceCharacterAnimation(a,p,.2);
  assert.equal(a.landing,0);
  const idle=player();
  assert.notEqual(F.characterPose(idle,a).bob,F.characterPose(idle,animation()).bob);
});
test("every pose renders finite coordinates and balances the canvas transform stack",()=>{
  for(const props of [{},{vx:220},{grounded:false,vy:-400},{grounded:false,vy:300},
    {state:"wall slide"},{dash:{x:-1,y:0},charge:0},{dash:{x:0,y:-1},charge:0},
    {carry:1,state:"superdash"},{carry:1,state:"wavedash"},{dead:true}]){
    const p=Object.freeze(player(props)),a=Object.freeze(animation()),c=context();
    F.drawCharacter(c.ctx,p,a,.5);
    assert.equal(c.depth(),0);
    assert.deepEqual(c.calls[0],["translate",p.x+p.w/2,p.y+p.h]);
    assert(c.calls.some(v=>v[0]==="fill"));
  }
});
test("mirrors facing and uses hair colors to show dash availability",()=>{
  const ready=context(),spent=context();
  F.drawCharacter(ready.ctx,player(),animation());
  F.drawCharacter(spent.ctx,player({charge:0,facing:-1}),animation());
  assert(ready.colors.includes("#e5e9f2"));assert(spent.colors.includes("#181720"));
  assert(spent.colors.includes("#09090e")&&spent.colors.includes("#514d61"));
  assert(!spent.colors.includes("#e5e9f2"));
  assert(ready.calls[1][1]>0);assert(spent.calls[1][1]<0);
});
test("death pose fades out completely without changing player or hitbox",()=>{
  const p=Object.freeze(player({dead:true})),a=animation(),c=context();
  assert.equal(F.characterPose(p,a,.5).alpha,.5);
  F.drawCharacter(c.ctx,p,a,1);
  assert.equal(c.calls.length,0);
  assert.equal(p.w,F.physics.width);assert.equal(p.h,F.physics.height);
});
