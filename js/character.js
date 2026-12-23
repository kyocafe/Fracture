/* Render-only, original geometric twin-tail character. All geometry is anchored
   to the player's feet. No collision, velocity, input or gameplay state changes. */
(() => {
  const F = globalThis.Fracture ||= {};
  const TAU = Math.PI * 2;
  const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
  F.createCharacterAnimation = () => ({time:0,stride:0,landing:0});
  F.advanceCharacterAnimation = (a,p,dt,events=[]) => {
    a.time += dt;
    if (p.grounded && Math.abs(p.vx)>8) a.stride=(a.stride+Math.abs(p.vx)*dt/56*TAU)%TAU;
    a.landing=Math.max(0,a.landing-dt);
    if (events.includes("land") && !p.dash) a.landing=.095;
  };
  // The pose is data, not physics; the renderer can be tested independently.
  F.characterPose = (p,a,deathProgress=0) => {
    const time=a.time, stride=a.stride;
    let kind=p.dead?"death":p.dash?"dash":p.state==="wall slide"?"wall":
      p.carry>0?"boost":p.grounded?(Math.abs(p.vx)>8?"run":"idle"):p.vy<0?"jump":"fall";
    const facing=p.dash && Math.abs(p.dash.x)>0 ? Math.sign(p.dash.x) : p.facing===-1?-1:1;
    const q={kind,facing,lean:0,squash:1,bob:0,tail:Math.sin(time*4)*.6,
      legs:[[-4,-7,-4,-1.4],[4,-7,4,-1.4]], arms:[[-7,-16,-7,-12],[6,-16,6,-12]],
      alpha:1};
    if(kind==="idle"){
      q.squash=1+Math.sin(time*3.5)*.014;
      q.bob=Math.sin(time*3.5)*.16;
    } else if(kind==="run"){
      const s=Math.sin(stride), c=Math.cos(stride);
      q.lean=.10;
      q.squash=1-Math.abs(c)*.035;
      q.legs=[[-3-3*s,-7,-2-7*s,-1.4-2.9*Math.max(0,-c)],
              [3+3*s,-7,2+7*s,-1.4-2.9*Math.max(0,c)]];
      q.arms=[[-6+3*s,-16,-6+6*s,-12], [6-3*s,-16,6-6*s,-12]];
      q.tail=-1.6-Math.sin(stride+.7)*1.0;
    } else if(kind==="jump"){
      q.lean=.04;
      q.legs=[[-4,-8,-5,-4.6],[6,-9,3,-5.2]];
      q.arms=[[-7,-17,-8,-15],[6,-18,7,-15]];
      q.tail=clamp(-p.vy/150,0,2.5)+Math.sin(time*7)*.45;
    } else if(kind==="fall"){
      q.lean=.035;
      q.legs=[[-5,-7,-5,-2.6],[4,-7,5,-1.4]];
      q.arms=[[-7,-19,-9,-18],[7,-18,9,-16]];
      q.tail=-.5-clamp(p.vy/220,0,2.6);
    } else if(kind==="dash"){
      const horizontal=Math.abs(p.dash.x);
      q.lean=.16+.19*horizontal;
      q.squash=.88;
      q.legs=[[-6,-9,-9,-5],[-1,-8,-5,-3]];
      q.arms=[[-9,-15,-10,-12],[3,-14,-1,-11]];
      q.tail=-3.6-.7*horizontal;
    } else if(kind==="boost"){
      q.lean=p.state==="wavedash"||p.state==="hyperdash" ? .28 : .18;
      q.squash=p.state==="wavedash"||p.state==="hyperdash" ? .91 : 1;
      q.legs=[[-5,-8,-7,-4],[5,-8,3,-2.4]];
      q.arms=[[-8,-15,-9,-13],[6,-17,7,-15]];
      q.tail=-3.6;
    } else if(kind==="wall"){
      q.lean=.035;
      q.legs=[[2,-8,6,-6],[5,-6,8,-1.7]];
      q.arms=[[-3,-18,5,-17],[7,-21,8,-19]];
      q.tail=-1.7+Math.sin(time*9)*.35;
    } else if(kind==="death"){
      const k=clamp(deathProgress,0,1);
      q.alpha=1-k;q.lean=-.23-.20*k;q.squash=1-.42*k;
      q.legs=[[-5,-7,-6,-2],[5,-7,6,-2]];
      q.arms=[[-8,-19,-10,-17],[8,-19,10,-17]];q.tail=-2;
    }
    if(p.grounded && a.landing>0 && !p.dash && !p.dead)
      q.squash*=1-.10*(a.landing/.095);
    return q;
  };

  const outline="#222737", skin="#f6cbb8", shadowSkin="#db9e91",
    blue="#80b7e6", jacketShadow="#42668d", jacketLight="#d5eafa",
    pants="#414657", pantsShadow="#303647", boot="#52637a";
  function poly(ctx,points,fill,stroke=outline,width=.9) {
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath();ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function limb(ctx,start,joint,end,width,tone) {
    ctx.lineCap="round";ctx.lineJoin="round";
    ctx.beginPath();ctx.moveTo(...start);ctx.lineTo(...joint);ctx.lineTo(...end);
    ctx.strokeStyle=outline;ctx.lineWidth=width+1.1;ctx.stroke();
    ctx.strokeStyle=tone;ctx.lineWidth=width;ctx.stroke();
    ctx.lineCap="butt";ctx.lineJoin="round";
  }
  function drawLeg(ctx,hip,shape,tone) {
    const [kx,ky,fx,fy]=shape;
    limb(ctx,hip,[kx,ky],[fx,fy-1],3.3,tone);
    poly(ctx,[[fx-2,fy-3],[fx+1.7,fy-3],[fx+3,fy-.2],[fx+3,fy+1.1],[fx-2,fy+1.1]],boot);
    poly(ctx,[[fx-1.6,fy+.3],[fx+2.7,fy+.3],[fx+2.7,fy+1],[fx-1.6,fy+1]],"#d7e3ef",null);
  }
  function drawArm(ctx,shoulder,shape,tone) {
    const [ex,ey,hx,hy]=shape;
    limb(ctx,shoulder,[ex,ey],[hx,hy],3.0,tone);
    poly(ctx,[[hx-1.5,hy-1.8],[hx+1.4,hy-1.8],[hx+1.7,hy+.8],[hx-.2,hy+2.0],[hx-1.7,hy+.7]],skin,outline,.65);
  }
  function drawTails(ctx,tail,hair,dark,highlight,tie) {
    // Far twin tail, visibly separated from the head.
    poly(ctx,[[5.7,-28.8],[10.2,-29.6],[13.0+tail*.32,-26.4],
      [13.6+tail*.59,-23.2],[10.8+tail*.56,-20.1],[9.0+tail*.31,-23.1],[6,-25.5]],dark);
    poly(ctx,[[7,-28.2],[11.2,-28.9],[12.9+tail*.4,-25.7],[10.8+tail*.5,-22.3],[9.7,-25.2]],hair,null);
    poly(ctx,[[6.7,-29.8],[11.0,-30.9],[10.1,-27.1],[7.9,-26.6]],tie);
    // Near twin tail has its own sharper silhouette and animated tip.
    poly(ctx,[[-6.8,-29.6],[-10.7,-30.1],[-14.3+tail*.38,-26.9],
      [-13.8+tail*.8,-23.9],[-11.8+tail*.8,-20.2],[-9.3+tail*.4,-22.0],[-8.2,-25.4]],hair);
    poly(ctx,[[-10.1,-28.8],[-12.8+tail*.38,-26.7],[-12.7+tail*.72,-23.1],[-10.6+tail*.5,-21.4],[-11.5+tail*.6,-25.6]],highlight,null);
    poly(ctx,[[-7.4,-27.3],[-11.5,-28.8],[-12.0,-32],[-8.6,-30.7]],tie);
  }
  F.drawCharacter = (ctx,p,animation,deathProgress=0) => {
    const q=F.characterPose(p,animation,deathProgress);
    if(q.alpha<=0)return;
    const ready=p.charge===1;
    const hair=ready?"#e5e9f2":"#181720",
      hairDark=ready?"#aebbd2":"#09090e",
      hairLight=ready?"#f9fbff":"#514d61",
      tie=ready?"#8ce7d9":"#bd96d8";
    ctx.save();
    ctx.globalAlpha*=q.alpha;
    // Keep the boots on the collision floor. Hair is purely decorative.
    ctx.translate(p.x+p.w/2,p.y+p.h);
    ctx.scale(q.facing*.79,.79*q.squash);
    ctx.rotate(q.lean);
    // Far arm/leg, then near leg and body.
    drawLeg(ctx,[-3.7,-12],q.legs[0],pantsShadow);
    drawLeg(ctx,[3.1,-12],q.legs[1],pants);
    drawArm(ctx,[-4.8,-19],q.arms[0],jacketShadow);
    poly(ctx,[[-5.3,-20.2],[-1.8,-21.4],[3.8,-21.1],[6.1,-18.4],
      [7.4,-11.0],[1.2,-11.8],[-.2,-13.1],[-2.1,-11.2],[-6.4,-11.8]],blue);
    // Angular collar, seam, and bright cuff give a recognizable athletic jacket.
    poly(ctx,[[-5.2,-20.4],[-1.5,-21.7],[3.5,-21.5],[5.2,-18.9],[-4.8,-18.8]],jacketShadow);
    poly(ctx,[[-4.6,-18.7],[4.8,-18.7],[5.2,-17.4],[-4.7,-17.3]],jacketLight,null);
    poly(ctx,[[1.1,-17.3],[2.2,-17.3],[3.2,-12],[2.1,-12]],jacketShadow,null);
    drawArm(ctx,[5.1,-19],q.arms[1],blue);
    ctx.save();ctx.translate(0,q.bob);
    // Original twin-tail design: two bow-like clips, pale geometric face, charge-dependent bangs.
    drawTails(ctx,q.tail,hair,hairDark,hairLight,tie);
    poly(ctx,[[-1.5,-22.2],[3.4,-22.3],[3.1,-20.1],[-1.2,-20.1]],shadowSkin);
    poly(ctx,[[-6.6,-28.5],[0,-31],[5.8,-29.5],[8.1,-26.3],
      [7.1,-23.2],[4.7,-20.5],[-.7,-20.4],[-5.8,-22.8],[-7.1,-25.7]],skin);
    poly(ctx,[[4.2,-22.1],[6.5,-23.4],[6.2,-22.4],[4.7,-21.1]],shadowSkin,null);
    // One expressive anime eye, high contrast at native game size.
    poly(ctx,[[2.1,-27],[6.4,-26.4],[5.7,-25.4],[2.5,-25.8]],outline,null);
    poly(ctx,[[3.2,-26],[5.6,-25.7],[5.4,-23.2],[4.0,-22.9],[3.2,-24]],"#222537",null);
    ctx.fillStyle="#faffff";ctx.fillRect(3.55,-25.7,.9,1.0);
    poly(ctx,[[-8.1,-28.2],[-5.9,-32.0],[.1,-33.5],[5.8,-32.0],
      [8.2,-29.5],[8.9,-26.6],[5.5,-28.0],[3.4,-30.0],[.3,-26.4],
      [-2.1,-27.4],[-5.3,-22.6],[-7.1,-23.2],[-8.8,-26.0]],hair);
    poly(ctx,[[-6.1,-30.9],[-.2,-32.5],[5.2,-31.2],[6.9,-29.2],
      [1.0,-30.5],[-2.4,-29.3],[-5.7,-26.2]],hairLight,null);
    poly(ctx,[[-7.5,-27.7],[-4.7,-29.9],[-5.5,-25.6],[-5.3,-22.7],[-7,-23.4]],hairDark,null);
    ctx.restore();ctx.restore();
  };
})();
