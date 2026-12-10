"use strict";

// Light is a render layer. The world's sight, noise and collision stay independent.
const stageLighting=(()=>{
 const RANGE=158, NEAR=200,turn=Math.PI*2;
 const segsByLevel=new WeakMap();
 let shade=null,shadeCtx=null,lastStaticFan=null;
 const cross=(ax,ay,bx,by)=>ax*by-ay*bx;
 const rect=([l,t,r,b])=>[[l,t],[r,t],[r,b],[l,b]];
 const boxes=(points)=>{
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
 };
 const segmentize=(points,ignoreInside=false)=>({points,box:boxes(points),ignoreInside,
  segments:points.map((p,i)=>[p,points[(i+1)%points.length]])});
 function insideShape(points,x,y){
  let odd=false;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
   const [ax,ay]=points[j],[bx,by]=points[i];
   if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)odd=!odd;
  }
  return odd;
 }
 function simplify(list,tolerance){
  if(list.length<=2)return list;
  const a=list[0],b=list[list.length-1],vx=b[0]-a[0],vy=b[1]-a[1],d=vx*vx+vy*vy;
  let top=tolerance*tolerance,at=-1;
  for(let i=1;i<list.length-1;i++){
   const [x,y]=list[i],u=d?Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/d)):0;
   const r=(x-a[0]-u*vx)**2+(y-a[1]-u*vy)**2;
   if(r>top){top=r;at=i;}
  }
  return at<0?[a,b]:simplify(list.slice(0,at+1),tolerance).slice(0,-1).concat(simplify(list.slice(at),tolerance));
 }
 function traced(path){
  const result=[];
  for(const part of path.split(/[Mm]/).slice(1)){
   const ps=[...part.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map(m=>[Number(m[1]),Number(m[2])]);
   if(ps.length>=4){
    const lightOutline=simplify([...ps,ps[0]],4.5).slice(0,-1);
    if(lightOutline.length>=3)result.push(segmentize(lightOutline,true));
   }
  }
  return result;
 }
 function staticShapes(stage){
  let shapes=segsByLevel.get(stage);if(shapes)return shapes;
  const [l,t,r,b]=stage.bounds;
  const rim=rect([l-12,Math.max(2,t-48),r+12,b+12]);
  shapes=[segmentize(rim),...(stage.footprints??stage.walls).map(q=>segmentize(rect(q),true))];
  const foreground=typeof foregroundArt==='undefined'?null:foregroundArt[stage.image];
  for(const [,bounds,path] of foreground??[]){
   if(bounds[2]-bounds[0]<28||bounds[3]-bounds[1]<25)continue;
   shapes.push(...traced(path));
  }
  segsByLevel.set(stage,shapes);return shapes;
 }
 function standing(z){
  if(!['awake','strike','hold','recoil'].includes(z.phase)&&(z.phase!=='stir'||z.age<1.30))return null;
  const x=z.x,y=z.y,s=z.scale,side=z.lookX*z.lookX>.36;
  const w=(side?12:15)*s;
  return segmentize([
   [x-.67*w,y-59*s],[x+.49*w,y-61*s],[x+w,y-44*s],[x+w*.8,y-14*s],
   [x+w*.4,y-2*s],[x-w*.52,y-2*s],[x-.83*w,y-14*s],[x-w,y-43*s]
  ],true);
 }
 function within([l,t,r,b],x,y,radius){
  return (x-Math.max(l,Math.min(r,x)))**2+(y-Math.max(t,Math.min(b,y)))**2<=radius*radius;
 }
 function nearestRay(x,y,dx,dy,segments,range,epsilon=1.2){
  let best=range;
  for(const [[ax,ay],[bx,by]] of segments){
   const sx=bx-ax,sy=by-ay,den=cross(dx,dy,sx,sy);if(Math.abs(den)<1e-6)continue;
   const px=ax-x,py=ay-y,d=cross(px,py,sx,sy)/den;
   if(d<=epsilon||d>=best)continue;
   const at=cross(px,py,dx,dy)/den;
   if(at>=0&&at<=1)best=d;
  }
  return Math.min(range,best+1.7);
 }
 function compute(stage,zombies,p,range=RANGE){
  const x=p.x,offset=20+27*(1-Math.min(1,p.low||0));
  const cover=staticShapes(stage);
  // Feet can be clear while the projected light center would sit inside a cabinet.
  // Keep the center on the player's side of the first surface it crosses.
  let lift=offset;
  for(const s of cover){
   if(!within(s.box,x,p.y,offset)||insideShape(s.points,x,p.y))continue;
   const hit=nearestRay(x,p.y,0,-1,s.segments,offset+3,.01);
   if(hit<=offset+1.7)lift=Math.min(lift,Math.max(0,hit-3.5));
  }
  const y=p.y-lift;
  const movingCover=[];
  for(const z of zombies){
   if((z.x-x)**2+(z.y-y)**2>(range+125)**2)continue;
   const s=standing(z);
   if(s&&within(s.box,x,y,range)&&!insideShape(s.points,x,y)){s.zombie=z;movingCover.push(s)}
  }
  if(!movingCover.length&&lastStaticFan?.stage===stage&&lastStaticFan.x===x&&lastStaticFan.y===y&&lastStaticFan.range===range)return lastStaticFan;
  const fixed=cover.filter(s=>within(s.box,x,y,NEAR+160)&&(!s.ignoreInside||!insideShape(s.points,x,y)));
  const shapes=fixed.concat(movingCover),solid=fixed.flatMap(s=>s.segments);
  const segs=shapes.filter(s=>within(s.box,x,y,range)).flatMap(s=>s.segments),angles=[];
  for(let i=0;i<72;i++)angles.push(turn*i/72);
  for(const {points} of shapes)for(const [a,b] of points){
   const angle=Math.atan2(b-y,a-x);
   if(Math.hypot(a-x,b-y)<range+28)angles.push((angle-.0015+turn)%turn,(angle+.0015+turn)%turn);
  }
  angles.sort((a,b)=>a-b);
  const fan=angles.map(angle=>{
   const dx=Math.cos(angle),dy=Math.sin(angle),d=nearestRay(x,y,dx,dy,segs,range);
   return [x+d*dx,y+d*dy];
  });
  const result={stage,x,y,fan,segments:segs,solid,shapes,fixed,range};
  if(!movingCover.length)lastStaticFan=result;
  return result;
 }
 function clipLight(paint,light){
  paint.beginPath();paint.moveTo(...light.fan[0]);
  for(let i=1;i<light.fan.length;i++)paint.lineTo(...light.fan[i]);
  paint.closePath();paint.clip();
 }
 function seesPoint(light,z,x,y,nearby=false){
  const dx=x-light.x,dy=y-light.y,d=Math.hypot(dx,dy);
  if(!nearby&&d>light.range*.97)return false;
  if(d<1.4)return true;
  for(const s of nearby?light.fixed:light.shapes){
   if(s.zombie===z||!within(s.box,light.x,light.y,d))continue;
   if(nearestRay(light.x,light.y,dx/d,dy/d,s.segments,d+2)<d-.8)return false;
  }
  return true;
 }
 const proneSamples=[[-.68,.43],[-.38,.28],[.0,.50],[.38,.59],[.68,.35],[.20,.78]];
 const uprightSamples=[[-.19,.84],[.19,.84],[0,.62],[-.60,.48],[.60,.48],[0,.24]];
 function revealed(zombies,beam,lit){
  const shown=new Set();if(!lit)return shown;
  for(const z of zombies){
   const scale=z.scale;
   if(Math.hypot(z.x-beam.x,z.y-beam.y)>beam.range+80*scale)continue;
   const upright=['awake','hold','strike','recoil'].includes(z.phase)||z.phase==='stir'&&z.age>=1.05;
   const width=(upright?28:typeof fallenWidth==='undefined'?82:fallenWidth[z.pose])*scale/2;
   const depth=(upright?66:typeof fallenDepth==='undefined'?35:fallenDepth[z.pose])*scale;
   for(const [ox,oy] of upright?uprightSamples:proneSamples){
    if(seesPoint(beam,z,z.x+ox*width,z.y-oy*depth)){shown.add(z);break}
   }
  }
  return shown;
 }
 function nearbySilhouettes(zombies,p,light,visible){
  const outlines=new Map();
  for(const z of zombies){
   if(visible.has(z)||!(z.phase==='awake'||z.phase==='strike'||z.phase==='recoil'||z.phase==='stir'&&z.age>=1.30))continue;
   const d=Math.hypot(z.x-p.x,z.y-p.y);
   if(d>=NEAR)continue;
   if(uprightSamples.some(([ox,oy])=>seesPoint(light,z,z.x+ox*14*z.scale,z.y-oy*66*z.scale,true)))
    outlines.set(z,.68*Math.min(1,(NEAR-d)/34));
  }
  return outlines;
 }
 const fixtures={
  1:[[1121,276,104,.36]],
  2:[[855,219,118,.37]],
  3:[[1344,333,83,.30]],
  4:[[395,285,95,.28]],
  5:[[374,323,96,.31],[1242,382,74,.26]],
  6:[[1291,310,84,.25]],
  7:[[667,507,109,.31]],
  8:[[286,345,100,.30]],
  9:[[1184,383,87,.29]],
  10:[[754,286,94,.28]],
  11:[[1091,256,95,.24]]
 };
 function reveal(paint,x,y,r,alpha){
  const g=paint.createRadialGradient(x,y,r*.12,x,y,r);
  g.addColorStop(0,'rgba(0,0,0,'+alpha+')');g.addColorStop(1,'rgba(0,0,0,0)');
  paint.fillStyle=g;paint.fillRect(x-r,y-r,2*r,2*r);
 }
 function revealNearby(paint,{x,y,solid},r,alpha){
  paint.save();paint.beginPath();
  for(let i=0;i<40;i++){
   const a=turn*i/40,dx=Math.cos(a),dy=Math.sin(a),d=nearestRay(x,y,dx,dy,solid,r);
   i?paint.lineTo(x+d*dx,y+d*dy):paint.moveTo(x+d*dx,y+d*dy);
  }
  paint.closePath();paint.clip();reveal(paint,x,y,r,alpha);paint.restore();
 }
 function draw(ctx,game,stage,beam=compute(stage,game.zombies,game.player)){
  if(!shade){shade=document.createElement('canvas');shadeCtx=shade.getContext('2d')}
  const w=ctx.canvas.width,h=ctx.canvas.height,paint=shadeCtx,view=ctx.getTransform();
  if(shade.width!==w||shade.height!==h){shade.width=w;shade.height=h}
  paint.setTransform(1,0,0,1,0,0);paint.globalCompositeOperation='copy';
  paint.fillStyle=stage.number===1?'rgba(3,12,16,.86)':'rgba(3,11,15,.90)';
  paint.fillRect(0,0,w,h);
  paint.setTransform(view);paint.globalCompositeOperation='destination-out';
  for(const [x,y,r,a] of fixtures[stage.number]??[]){
   const s=(game.elapsed+stage.number*1.29+x*.018)%15.7;
   const dip=s>8.07&&s<8.27||s>8.56&&s<8.94;
   reveal(paint,x,y,r,a*(dip?.14:1));
  }
  // Keep the existing glowing exit sign as a landmark, not a reveal of the corridor.
  if(stage.number===1)reveal(paint,1522,195,35,.45);
  const lit=game.flashlight?.lit!==false;
  revealNearby(paint,beam,89,lit?.65:.31);
  if(lit){
   paint.save();clipLight(paint,beam);
   const r=beam.range,g=paint.createRadialGradient(beam.x,beam.y,0,beam.x,beam.y,r);
   g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.58,'rgba(0,0,0,.94)');
   g.addColorStop(.83,'rgba(0,0,0,.62)');g.addColorStop(1,'rgba(0,0,0,0)');
   paint.fillStyle=g;paint.fillRect(beam.x-r,beam.y-r,2*r,2*r);paint.restore();
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(shade,0,0);ctx.restore();
 }
 return {draw,compute,nearestRay,revealed,clipLight,nearbySilhouettes};
})();

const noiseArt=(()=>{
 let sheet=null;
 // x/y/width/height are in the final raster sheet.
 const cells=[[155,319,117,100],[529,247,220,194],[882,173,409,318],[1426,270,220,155],[1921,299,97,93]];
 const effects={run:0,metal:1,lure:2,whistle:3,lampTap:4};
 function draw(ctx,w){
  const index=effects[w.kind];
  if(index==null||w.t>.46)return;
  if(!sheet){sheet=new Image();sheet.src='assets/efeitos/ruidos.webp'}
  if(!sheet.complete||!sheet.naturalWidth)return;
  const [x,y,sw,sh]=cells[index];if(!sw||!sh)return;
  const f=Math.min(1,w.t/.43),width=[59,65,84,54,37][index]*(.76+.29*f),height=width*sh/sw;
  ctx.save();ctx.globalAlpha=(1-f)**.63;ctx.imageSmoothingEnabled=false;
  ctx.drawImage(sheet,x,y,sw,sh,w.x-width/2,w.y-height*.54-(index===3?114:index===4?76:7),width,height);ctx.restore();
 }
 return {draw,handles:kind=>Object.hasOwn(effects,kind)};
})();
