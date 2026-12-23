/* The Abyss — original, asset-free environment art.
   Render-only: no writes to room data, camera, player, or physics. */
(() => {
  "use strict";
  const F=globalThis.Fracture ||= {};
  const TAU=Math.PI*2;
  const palette=F.abyssPalette=Object.freeze({
    bg:"#15131f", terrain:"#29243b", edge:"#d5c9e7", accent:"#8ce7d9",
    muted:"#78708c", hazard:"#ef826f", spring:"#f1cd81",
  });
  // Stable integer hash so the same geometry has the same art on every attempt.
  function rand(n){
    let x=n|0;
    x=Math.imul(x^(x>>>16),0x45d9f3b);
    x=Math.imul(x^(x>>>16),0x45d9f3b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  function polygon(ctx,pts,fill){
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function line(ctx,pts,stroke,width=1){
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
  }
  // Background fog is elliptical gradient light, always behind solid geometry.
  function fog(ctx,x,y,rx,ry,rgba){
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,rgba);
    const alpha=Number(rgba.slice(rgba.lastIndexOf(",")+1,-1));
    g.addColorStop(.52,rgba.replace(/,[^,]*\)$/,","+alpha*.38+")"));g.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }

  // Huge, broken orbital ring, intentionally distant and dim.
  function drawHalo(ctx,x,y,r){
    const segments=[[-2.90,-2.32],[-2.24,-1.52],[-1.45,-.56],[-.49,.22],[.35,1.11],[1.17,1.95],[2.06,2.61]];
    for(const [a,b] of segments){
      ctx.beginPath();ctx.arc(x,y,r,a,b);
      ctx.strokeStyle="#74658f35";ctx.lineWidth=13;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,r-6.4,a+.006,b-.006);
      ctx.strokeStyle="#aa94d059";ctx.lineWidth=1;ctx.stroke();
    }
    ctx.beginPath();ctx.arc(x,y,r+19,-2.85,-.63);
    ctx.strokeStyle="#9f8fca24";ctx.lineWidth=1;ctx.stroke();
  }

  // Each layer repeats as a sparse series of irregular floating stone prisms.
  // Coordinates are screen-relative before parallax; no object can collide.
  const layers=[
    {speed:.11, yspeed:.07, gap:154, jitter:36, seed:19, minW:35,maxW:85,minH:112,maxH:285,
      colors:["#302b46","#39324e","#443a58"], detail:false},
    {speed:.24, yspeed:.13, gap:224, jitter:50, seed:217,minW:60,maxW:126,minH:170,maxH:405,
      colors:["#211e32","#2b253d","#39304d"],detail:true},
    {speed:.40, yspeed:.22,gap:315,jitter:55,seed:511,minW:42,maxW:86,minH:120,maxH:230,
      colors:["#1c192b","#262036","#302743"],detail:true},
  ];
  function drawMonolith(ctx,x,y,w,h,n,layer){
    const s=rand(n+3)*.31-.155;
    const cap=rand(n+4)*.16+.10;
    const tip=rand(n+7)*.24+.18;
    const a=[x+w*.17,y+h*cap], b=[x+w*.83,y], c=[x+w,y+h*.15],
      d=[x+w*(.86+s),y+h*.83], e=[x+w*(.43+s),y+h], f=[x+w*s,y+h*(1-tip)];
    const midTop=[x+w*.48,y+h*.06], midBottom=[x+w*(.52+s),y+h*.91];
    polygon(ctx,[a,midTop,midBottom,e,f],layer.colors[0]);
    polygon(ctx,[midTop,b,c,d,midBottom],layer.colors[1]);
    polygon(ctx,[a,midTop,b],layer.colors[2]);
    // Subdued facet cut and one crooked fissure on nearer ruins.
    if(layer.detail && rand(n+8)>.35){
      const y0=y+h*(.24+rand(n+9)*.22);
      line(ctx,[[x+w*.94,y0],[x+w*.64,y0+h*.13],[x+w*.54,y0+h*.08],[x+w*.14,y0+h*.25]],
        "#9676bc38",.8);
    }
  }
  function drawLayer(ctx,layer,camera,W,H,phase,reduced){
    const cx=reduced?0:camera.x*layer.speed;
    const cy=reduced?0:camera.y*layer.yspeed;
    const first=Math.floor((cx-layer.gap)/layer.gap);
    const last=Math.ceil((cx+W+layer.gap)/layer.gap);
    for(let i=first;i<=last;i++){
      const n=layer.seed+i*1271;
      const w=layer.minW+(layer.maxW-layer.minW)*rand(n+1);
      const h=layer.minH+(layer.maxH-layer.minH)*rand(n+2);
      const x=i*layer.gap+(rand(n+3)-.5)*layer.jitter-cx;
      const y=(layer.detail && layer.speed>.3?H*.53: H*.14)+rand(n+4)*H*.58-h*.30-cy+
        (reduced?0:Math.sin(phase*.13+rand(n+5)*TAU)*3.5);
      if(x+w+30<0||x-30>W||y+h<0||y>H)continue;
      drawMonolith(ctx,x,y,w,h,n,layer);
    }
  }
  F.drawAbyssBackground=(ctx,camera,W,H,phase=0,reduced=false)=>{
    if(reduced)phase=0;
    ctx.save();
    const sky=ctx.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,"#161523");sky.addColorStop(.47,"#29243b");sky.addColorStop(1,"#413550");
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    // Quiet celestial glow, broken ring, distant ruins in several depth bands.
    fog(ctx,W*.61,H*.33,W*.51,H*.61,"rgba(154,124,199,0.19)");
    const ringX=W*.70-(reduced?0:camera.x*.08);
    const ringY=H*.21-(reduced?0:camera.y*.085);
    drawHalo(ctx,ringX,ringY,137);
    drawLayer(ctx,layers[0],camera,W,H,phase,reduced);
    fog(ctx,W*.21,H*.54,W*.55,H*.28,"rgba(122,100,161,0.21)");
    drawLayer(ctx,layers[1],camera,W,H,phase,reduced);
    fog(ctx,W*.66+Math.sin(phase*.17)*28,H*.63,W*.58,H*.31,"rgba(153,124,197,0.26)");
    drawLayer(ctx,layers[2],camera,W,H,phase,reduced);
    fog(ctx,W*.26+Math.sin(phase*.12+2)*30,H*.84,W*.56,H*.26,"rgba(150,119,191,0.22)");
    fog(ctx,W*.85+Math.sin(phase*.16)*23,H*.88,W*.51,H*.28,"rgba(167,135,204,0.19)");
    // Narrow layers of low fog hang in gaps between the monoliths.
    fog(ctx,W*.08+Math.sin(phase*.17)*34,H*.68,W*.42,H*.072,"rgba(177,148,219,0.11)");
    fog(ctx,W*.53+Math.sin(phase*.10+4)*46,H*.50,W*.44,H*.093,"rgba(163,140,209,0.10)");
    fog(ctx,W*.88+Math.sin(phase*.16+1)*32,H*.74,W*.36,H*.068,"rgba(181,153,226,0.12)");

    // Fine low-contrast dust drifts behind the environment; no screen noise.
    for(let i=0;i<36;i++){
      const speed=2+rand(i+901)*5;
      const x=((rand(i*17+810)*W+phase*speed-(reduced?0:camera.x*.19))%W+W)%W;
      const y=((rand(i*19+912)*H-phase*(.8+rand(i+71)*2)-(reduced?0:camera.y*.14))%H+H)%H;
      const size=i%7===0?1.6:.8+rand(i+417)*.65;
      ctx.fillStyle=i%7===0?"#c8afe271":"#9f86c346";
      ctx.fillRect(x,y,size,size);
    }
    // Vignette gently frames the playfield, without touching gameplay silhouettes.
    const vignette=ctx.createRadialGradient(W*.49,H*.47,H*.20,W*.49,H*.47,W*.65);
    vignette.addColorStop(0,"#0a081000");vignette.addColorStop(.72,"#0a08100e");vignette.addColorStop(1,"#0a081052");
    ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
    ctx.restore();
  };

  const stone=["#282439","#2e2841","#332c48","#29243a","#37304a","#242035","#302943"];
  const meshCache=new WeakMap();
  function mesh(r){
    if(meshCache.has(r))return meshCache.get(r);
    const seed=(Math.round(r.x*357+r.y*917+r.w*41+r.h*47))|0;
    const cols=Math.max(1,Math.ceil(r.w/77)),rows=Math.max(1,Math.ceil(r.h/72));
    const cw=r.w/cols,ch=r.h/rows;
    const pts=Array.from({length:rows+1},(_,j)=>Array.from({length:cols+1},(_,i)=>{
      const k=seed+j*1301+i*211;
      return [r.x+i*cw+(i===0||i===cols?0:(rand(k)-.5)*cw*.45),
        r.y+j*ch+(j===0||j===rows?0:(rand(k+1)-.5)*ch*.50)];
    }));
    const faces=[],cracks=[],grain=[];
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const k=seed+j*4357+i*113;
      const a=pts[j][i],b=pts[j][i+1],c=pts[j+1][i+1],d=pts[j+1][i];
      const flip=rand(k+9)>.5;
      const triples=flip?[[a,b,d],[b,c,d]]:[[a,b,c],[a,c,d]];
      for(let z=0;z<2;z++){
        const face=triples[z];
        const xs=face.map(p=>p[0]),ys=face.map(p=>p[1]);
        faces.push({points:face,color:stone[Math.floor(rand(k+z+27)*stone.length)],
          minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)});
      }
      // Sparse, deterministic mineral grain: tiny points, not a distracting texture.
      for(let q=0;q<Math.round(cw*ch/360);q++){
        const x=r.x+(i+.03+rand(k+q*7+131)*.92)*cw;
        const y=r.y+(j+.03+rand(k+q*7+132)*.92)*ch;
        const size=.35+rand(k+q*7+133)*.65;
        grain.push({x,y,size,color:rand(k+q*7+134)>.55?"#ad96c91a":"#120e241f"});
      }
      // Rare thin violet cleavage line with a short fork. Always inside the tile.
      if(rand(k+83)>.77){
        const from=flip?b:a,to=flip?d:c;
        const mid=[from[0]+(to[0]-from[0])*.50,from[1]+(to[1]-from[1])*.50];
        const fork=[mid[0]+(c[0]-mid[0])*.27,mid[1]+(a[1]-mid[1])*.18];
        cracks.push([from,mid,to]);cracks.push([mid,fork]);
      }
    }
    const m={faces,cracks,grain};meshCache.set(r,m);return m;
  }
  F.drawAbyssTerrain=(ctx,r,camera={x:0,y:0},W=960,H=540)=>{
    if(r.x+r.w<=camera.x||r.x>=camera.x+W||r.y+r.h<=camera.y||r.y>=camera.y+H)return;
    ctx.save();
    ctx.fillStyle=palette.terrain;ctx.fillRect(r.x,r.y,r.w,r.h);
    const m=mesh(r);
    for(const f of m.faces){
      if(f.maxX<camera.x||f.minX>camera.x+W||f.maxY<camera.y||f.minY>camera.y+H)continue;
      polygon(ctx,f.points,f.color);
      ctx.strokeStyle="#75658436";ctx.lineWidth=.7;ctx.stroke();
    }
    for(const g of m.grain){
      if(g.x<camera.x||g.x>camera.x+W||g.y<camera.y||g.y>camera.y+H)continue;
      ctx.fillStyle=g.color;
      ctx.fillRect(g.x,g.y,Math.min(g.size,r.x+r.w-g.x),Math.min(g.size,r.y+r.h-g.y));
    }
    for(const crack of m.cracks)line(ctx,crack,"#af8bdd88",.9);
    // Clear collision boundary: terrain faces stay within rect, top line is bright.
    ctx.strokeStyle="#736685";ctx.lineWidth=1;
    ctx.strokeRect(r.x+.5,r.y+.5,Math.max(0,r.w-1),Math.max(0,r.h-1));
    ctx.fillStyle="#aaa0c37a";ctx.fillRect(r.x,r.y+Math.min(2,r.h),Math.min(2,r.w),Math.max(0,r.h-2));
    ctx.fillStyle=palette.edge;ctx.fillRect(r.x,r.y,r.w,Math.min(2.2,r.h));
    ctx.restore();
  };
})();
