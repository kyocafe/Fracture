/* Canvas orchestration, camera, rendering, UI and practice-course state. */
(() => {
  "use strict";
  const F = globalThis.Fracture;
  const C = F.physics, W = 960, H = 540, TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const canvas = $("game"), ctx = canvas.getContext("2d"), input = new F.Input();
  const station = $("station"), overlay = $("overlay"), dialog = $("settingsDialog");
  let roomIndex=1, room, p, spawn, camera, elapsed=0, deaths=0, paused=false, finished=false,
    respawn=0, started=false, trail=[], particles=[], capturing=null, beforeSettings=false;
  let hudTime="", hudDeaths=-1, hudCharge=-1, hudMove="";
  let animation=F.createCharacterAnimation();
  const color = { bg:"#121a20", terrain:"#26343e", edge:"#6c8290", pale:"#c6d7db",
    accent:"#8ce7d9", muted:"#607681", hazard:"#ef826f", spring:"#f1cd81" };

  // The campaign opens on level one. The original sandbox remains accessible
  // without being part of the campaign or affecting its timer/death count.
  const levelOption=document.createElement("option");
  levelOption.value="level1"; levelOption.textContent=F.rooms[1].name; station.append(levelOption);
  for (const [i,s] of F.rooms[0].stations.entries()) {
    const option = document.createElement("option"); option.value=i; option.textContent="Practice · "+s.name; station.append(option);
  }
  station.value="level1";
  const timeString = s => {
    const cs = Math.floor(s*100+1e-5), m=Math.floor(cs/6000), sec=Math.floor(cs/100)%60;
    return String(m).padStart(2,"0")+":"+String(sec).padStart(2,"0")+"."+String(cs%100).padStart(2,"0");
  };
  function targetCamera() {
    return { x:F.clamp(p.x+p.w/2-W*.42,0,Math.max(0,room.width-W)),
      y:F.clamp(p.y+p.h/2-H*.60,0,Math.max(0,room.height-H)) };
  }
  function resetAttempt() {
    room=F.makeRoom(roomIndex);
    p=F.createPlayer(spawn);
    camera=targetCamera(); respawn=0; trail=[]; particles=[];
    $("roomName").textContent=room.name;
    animation=F.createCharacterAnimation();
  }
  function startCourse() {
    roomIndex=station.value==="level1"?1:0;
    spawn=roomIndex===0?(F.rooms[0].stations[Number(station.value)] || F.rooms[0].spawn):F.rooms[roomIndex].spawn;
    elapsed=0; deaths=0; started=false; paused=false; finished=false;
    input.clear(); resetAttempt(); showOverlay();
    canvas.focus({preventScroll:true});
  }
  function restartAttempt() {
    if (finished) { startCourse(); return; }
    input.clear(); resetAttempt(); paused=false; showOverlay(); canvas.focus({preventScroll:true});
  }
  function showOverlay() {
    overlay.hidden=!(paused || finished);
    $("pause").textContent=paused ? "Resume" : "Pause";
    $("overlayTitle").textContent=finished ? (roomIndex===0?"Practice complete":"Level complete") : "Paused";
    $("overlayText").textContent=finished ? timeString(elapsed)+"  ·  "+deaths+" deaths" : "Take your time.";
    $("resume").hidden=finished;
  }
  function setPause(value) {
    if (finished) return;
    paused=value; input.clear(); showOverlay();
  }
  function togglePause() { setPause(!paused); if (!paused) canvas.focus({preventScroll:true}); }
  function burst(x,y,col,n=10) {
    for(let i=0;i<n;i++) {
      const a=i/n*TAU, speed=50+Math.random()*100;
      particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.25+Math.random()*.1,max:.35,col});
    }
  }
  function update(dt) {
    if (paused || finished || dialog.open) return;
    if (input.pressed("restart")) { restartAttempt(); return; }
    if (!started && (["left","right","jump","dash"].some(a=>input.held(a)||input.pressed(a)))) started=true;
    if (started) elapsed+=dt;
    if (respawn>0) {
      respawn-=dt;
      if (respawn<=0) resetAttempt();
    } else {
      F.advanceRoom(room,dt);
      const ev=F.stepPlayer(p,room,input,dt);
      F.advanceCharacterAnimation(animation,p,dt,ev);
      if (ev.includes("death")) {
        deaths++; respawn=.1; burst(p.x+p.w/2,p.y+p.h/2,color.hazard,16);
      } else if (ev.includes("finish")) {
        if (roomIndex>0 && roomIndex+1 < F.rooms.length) {
          roomIndex++; spawn=F.rooms[roomIndex].spawn; resetAttempt();
        } else { finished=true; input.clear(); showOverlay(); }
      }
      if (p.dash || p.carry>0) {
        if (trail.length===0 || Math.hypot(trail.at(-1).x-(p.x+p.w/2),trail.at(-1).y-(p.y+p.h*.5))>9)
          trail.push({x:p.x+p.w/2,y:p.y+p.h*.5,life:.12,super:p.carry>0,dir:p.dash?.x||p.facing});
      }
      if (["superdash","hyperdash","wavedash","wallboost"].some(k=>ev.includes(k)))
        burst(p.x+p.w/2,p.y+p.h/2,ev.includes("extended")?color.accent:color.spring,10);
      if (ev.includes("land")) burst(p.x+p.w/2,p.y+p.h,color.muted,5);
      if (ev.includes("crystal")) burst(p.x+p.w/2,p.y+p.h/2,color.accent);
      const target=targetCamera(), t=1-Math.exp(-9*dt);
      camera.x+=(target.x-camera.x)*t; camera.y+=(target.y-camera.y)*t;
    }
    for (const q of trail) q.life-=dt;
    trail=trail.filter(q=>q.life>0);
    for (const q of particles) { q.life-=dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.vy+=160*dt; }
    particles=particles.filter(q=>q.life>0);
  }

  function drawTerrain(r) {
    ctx.fillStyle=color.terrain; ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle="#3c4f5a"; ctx.lineWidth=1;
    ctx.strokeRect(r.x+.5,r.y+.5,r.w-1,r.h-1);
    ctx.fillStyle=color.edge; ctx.fillRect(r.x,r.y,r.w,3);
    ctx.fillStyle="#23313a";
    for (let x=r.x+12; x<r.x+r.w-7; x+=32) ctx.fillRect(x,r.y+14,6,2);
  }
  function drawSpikes(r) {
    const count=Math.ceil(r.w/15), w=r.w/count;
    ctx.fillStyle=color.hazard;
    for(let i=0;i<count;i++){
      const x=r.x+i*w;
      ctx.beginPath(); ctx.moveTo(x,r.y+r.h); ctx.lineTo(x+w/2,r.y);
      ctx.lineTo(x+w,r.y+r.h); ctx.closePath(); ctx.fill();
    }
    if ($("debug").checked) { ctx.strokeStyle="#ffddcb"; ctx.strokeRect(r.x,r.y,r.w,r.h); }
  }
  function drawHazard(r) {
    ctx.fillStyle="#ef826f18"; ctx.strokeStyle="#80534f"; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(r.baseX+r.w/2,r.baseY+r.h/2);
    ctx.lineTo(r.endX+r.w/2,r.endY+r.h/2); ctx.stroke();
    ctx.fillStyle=color.hazard; ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle="#682d2e"; ctx.lineWidth=2;
    ctx.strokeRect(r.x+4,r.y+4,r.w-8,r.h-8);
    ctx.beginPath(); ctx.moveTo(r.x+8,r.y+8); ctx.lineTo(r.x+r.w-8,r.y+r.h-8);
    ctx.moveTo(r.x+r.w-8,r.y+8); ctx.lineTo(r.x+8,r.y+r.h-8); ctx.stroke();
  }
  function drawCrystal(r) {
    ctx.save(); ctx.translate(r.x+r.w/2,r.y+r.h/2);
    ctx.rotate(Math.PI/4); ctx.lineWidth=2;
    ctx.strokeStyle=r.cooldown>0?"#46626b":color.accent;
    ctx.fillStyle=r.cooldown>0?"#18232b":"#8ce7d922";
    const size=r.w*.71; ctx.fillRect(-size/2,-size/2,size,size);
    ctx.strokeRect(-size/2,-size/2,size,size);
    if(r.cooldown<=0){ctx.fillStyle=color.accent; ctx.fillRect(-3,-3,6,6);}
    ctx.restore();
  }
  function drawSpring(r) {
    ctx.fillStyle="#394046"; ctx.fillRect(r.x,r.y,r.w,r.h);
    ctx.strokeStyle=color.spring; ctx.lineWidth=2;
    ctx.strokeRect(r.x+1,r.y+1,r.w-2,r.h-2);
    ctx.fillStyle=color.spring; ctx.fillRect(r.x,r.y,r.w,4);
    for(let x=r.x+6;x<r.x+r.w-4;x+=10) {
      ctx.beginPath();ctx.moveTo(x,r.y+12);ctx.lineTo(x+4,r.y+7);ctx.lineTo(x+8,r.y+12);ctx.stroke();
    }
  }
  function drawBackground() {
    ctx.fillStyle=color.bg; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle="#26323a"; ctx.lineWidth=1;
    const offset=-camera.x*.27%96, yOff=-camera.y*.2%96;
    for(let x=offset-96;x<W;x+=96) {
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();
    }
    for(let y=yOff;y<H;y+=96) {
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();
    }
    // Abstract parallax silhouettes, never collidable.
    ctx.fillStyle="#1a252d";
    for(let i=0;i<7;i++){const x=i*210-(camera.x*.12%210);const top=210+((i*83)%150);
      ctx.fillRect(x,top,78,H-top); ctx.fillRect(x+78,top+65,48,H-top-65);
    }
    const gradient=ctx.createLinearGradient(0,0,0,H);gradient.addColorStop(0,"#0d151b88");gradient.addColorStop(1,"#10181e00");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  }
  function draw() {
    drawBackground();
    ctx.save();ctx.translate(-camera.x,-camera.y);
    for (const r of room.solids) if(r.x+r.w>camera.x&&r.x<camera.x+W) drawTerrain(r);
    for (const r of room.spikes) drawSpikes(r);
    for (const r of room.springs) drawSpring(r);
    for (const r of room.crystals) drawCrystal(r);
    for (const r of room.hazards) drawHazard(r);
    for (const s of room.signs || []) {
      ctx.textBaseline="top";ctx.font="700 13px system-ui";ctx.fillStyle=color.accent;ctx.fillText(s.title,s.x,s.y);
      ctx.font="13px system-ui";ctx.fillStyle="#b8c6cc";ctx.fillText(s.detail,s.x,s.y+21);
    }
    const f=room.finish;
    ctx.fillStyle="#8ce7d91a";ctx.fillRect(f.x,f.y,f.w,f.h);
    ctx.strokeStyle=color.accent;ctx.lineWidth=2;ctx.strokeRect(f.x,f.y,f.w,f.h);
    ctx.font="700 12px system-ui";ctx.fillStyle=color.accent;ctx.fillText("EXIT",f.x+8,f.y-20);
    for(const t of trail) {
      ctx.globalAlpha=t.life/.12*.36;ctx.fillStyle=t.super?color.spring:color.accent;
      ctx.fillRect(t.x-5*t.dir-6,t.y-6,12,3);ctx.fillRect(t.x-8*t.dir-3,t.y+2,8,2);
    }
    ctx.globalAlpha=1;
    for(const q of particles){ctx.globalAlpha=Math.max(0,q.life/q.max);ctx.fillStyle=q.col;ctx.fillRect(q.x,q.y,3,3);}
    ctx.globalAlpha=1;
    F.drawCharacter(ctx,p,animation,p.dead?1-respawn/.1:0);
    if ($("debug").checked) {
      ctx.strokeStyle="#f5e592";ctx.lineWidth=1;ctx.strokeRect(p.x,p.y,p.w,p.h);
      for(const r of room.solids)ctx.strokeRect(r.x,r.y,r.w,r.h);
      for(const r of [...room.crystals,...room.hazards,...room.springs])ctx.strokeRect(r.x,r.y,r.w,r.h);
    }
    ctx.restore();
    // A horizontal position strip is meaningful on the training course.
    // Faultline doubles back vertically, so don't imply distance equals progress.
    if(roomIndex===0){
      ctx.fillStyle="#10181fbb";ctx.fillRect(18,17,148,34);
      ctx.font="600 11px system-ui";ctx.textBaseline="top";ctx.fillStyle="#a6bcc4";ctx.fillText("MOVEMENT COURSE",26,22);
      ctx.fillStyle="#40555e";ctx.fillRect(26,40,132,2);
      ctx.fillStyle=color.accent;ctx.fillRect(26,40,132*F.clamp((p.x+p.w/2)/room.width,0,1),2);
    }
    if($("debug").checked) {
      ctx.fillStyle="#0b1219df";ctx.fillRect(180,17,340,66);
      ctx.font="12px monospace";ctx.fillStyle="#f5e592";
      ctx.fillText(p.state+" | dash "+p.charge+" | grounded "+p.grounded,188,22);
      ctx.fillText("vx "+p.vx.toFixed(1)+"  vy "+p.vy.toFixed(1),188,40);
      ctx.fillText("refill "+Math.round(p.refillLock*1000)+"ms | tech "+(p.tech?Math.round(p.tech.age*1000)+"ms":p.upDash?"wall "+Math.round(p.upDash.age*1000)+"ms":"—"),188,58);
    }
    const nowTime=timeString(elapsed);
    if(nowTime!==hudTime){$("time").textContent=nowTime;hudTime=nowTime;}
    if(deaths!==hudDeaths){$("deaths").textContent=deaths;hudDeaths=deaths;}
    if(p.charge!==hudCharge){$("dashStatus").innerHTML='<i class="dash-pip"></i>'+(p.charge?"Ready":"Spent");
      $("dashStatus").classList.toggle("spent",!p.charge);hudCharge=p.charge;}
    const move=p.lastTechnique;
    const names={superdash:"Super",hyperdash:"Hyper",wavedash:"Wavedash",wallboost:"Wall boost"};
    const last=move ? (move.extended?"Extended ":"")+names[move.kind]+(move.extended||move.retained?" · dash retained":" · dash spent") : "—";
    if(last!==hudMove){$("lastMove").textContent="Dash-jump: "+last;hudMove=last;}
  }
  function updateHints() {
    const h=$("keyHints");h.replaceChildren();
    for(const [a,label] of [["left",""],["right","Move"],["jump","Jump"],["dash","Dash"],["restart","Reset"],["pause","Pause"]]){
      const group=document.createElement("span"), k=document.createElement("kbd");
      k.textContent=input.label(a);group.append(k);if(label)group.append(" "+label);h.append(group);
    }
  }
  function renderBindings(message="") {
    $("bindingMessage").textContent=message;
    $("bindings").replaceChildren();
    for(const [a,label] of Object.entries(F.actionNames)){
      const row=document.createElement("div");row.className="binding-row";
      const span=document.createElement("span");span.textContent=label;
      const button=document.createElement("button");button.type="button";button.textContent=capturing===a?"Press a key…":input.label(a);
      button.classList.toggle("capturing",capturing===a);
      button.setAttribute("aria-label","Rebind "+label);
      button.addEventListener("click",()=>{capturing=a;renderBindings("Press a key for "+label+". Escape cancels.");});
      row.append(span,button);$("bindings").append(row);
    }
  }

  window.addEventListener("keydown",e=>{
    if(dialog.open){
      if(capturing){
        e.preventDefault();e.stopPropagation();
        if(e.code==="Escape"){capturing=null;renderBindings("Binding cancelled.");return;}
        if(e.repeat)return;
        if(!e.code || ["Tab","Enter","Backspace","MetaLeft","MetaRight","ControlLeft","ControlRight","AltLeft","AltRight","F5","F12"].includes(e.code)){renderBindings("Choose another key.");return;}
        const error=input.remap(capturing,e.code);
        if(error){renderBindings(error+" Choose another key.");return;}
        capturing=null;renderBindings("Binding saved.");updateHints();
      }
      return;
    }
    const action=input.action(e.code);
    if(!action)return;
    // Native controls retain ordinary keyboard access unless canvas/body has focus.
    if (e.target!==canvas && e.target!==document.body && action!=="pause") return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if(action==="pause"&&!e.repeat){togglePause();return;}
    if(!paused&&!finished&&!e.repeat)input.press(e.code);
  });
  window.addEventListener("keyup",e=>input.release(e.code));
  function loseFocus(){input.clear();if(!finished && !dialog.open && started)setPause(true);}
  window.addEventListener("blur",loseFocus);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)loseFocus();});
  canvas.addEventListener("pointerdown",()=>canvas.focus({preventScroll:true}));
  $("restart").addEventListener("click",restartAttempt);
  $("pause").addEventListener("click",togglePause);
  $("resume").addEventListener("click",togglePause);
  $("overlayRestart").addEventListener("click",startCourse);
  station.addEventListener("change",startCourse);
  $("debug").addEventListener("change",()=>canvas.focus({preventScroll:true}));
  $("settings").addEventListener("click",()=>{
    beforeSettings=paused;input.clear();capturing=null;renderBindings();dialog.showModal();
  });
  $("restore").addEventListener("click",()=>{capturing=null;input.restore();renderBindings("Defaults restored.");updateHints();});
  dialog.addEventListener("cancel",e=>{if(capturing){e.preventDefault();capturing=null;renderBindings("Binding cancelled.");}});
  dialog.addEventListener("close",()=>{capturing=null;input.clear();paused=beforeSettings;showOverlay();canvas.focus({preventScroll:true});});
  startCourse(); updateHints();
  let previous=performance.now(), accumulator=0;
  function frame(now) {
    accumulator=Math.min(accumulator+Math.max(0,Math.min(.1,(now-previous)/1000)),.1);
    previous=now;
    while(accumulator>=C.step){ update(C.step);input.flush();accumulator-=C.step; }
    draw();requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Read-only inspection for QA/debug automation; not involved in game logic.
  F.snapshot=()=>({ player:{...p, dash:p.dash&&{...p.dash}, events:[...p.events]},
    camera:{...camera}, elapsed,deaths,paused,finished,roomIndex,roomId:room.id,station:roomIndex===0?Number(station.value):null,respawn });
})();
