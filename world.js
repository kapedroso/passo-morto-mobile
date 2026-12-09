"use strict";
const WORLD_W=1672, WORLD_H=941;
const ACTOR_HEIGHT=166, PLAYER_SCALE=ACTOR_HEIGHT/62, ZOMBIE_SCALE=ACTOR_HEIGHT/76;
const walls=[
 [292,324,635,442],[292,435,364,711],[511,621,606,809],[803,188,1118,336],
 [975,375,1178,490],[1176,326,1407,461],[1359,451,1407,529],
 [831,630,1239,757],[831,742,878,788],[136,813,357,907],
 [678,839,735,906],[884,845,986,906],[981,788,1240,906],[1237,821,1315,906],
 [1520,850,1587,907],[1380,180,1481,222],[1550,180,1630,222]
];
const beds=[
 [194,686,-1],[212,533,1],[154,390,-1],[217,256,1],[457,264,-1],
 [451,549,1],[460,749,-1],[656,725,1],[725,670,-1],[716,552,1],
 [784,530,-1],[895,567,1],[764,405,-1],[696,284,1],
 [1025,545,-1],[1134,579,1],[1300,692,-1],[1428,774,1],[1450,576,-1],
 [1515,471,1],[1470,362,-1],[1306,269,1],[1196,254,-1]
];
const cans=[[837,583],[1454,510],[696,720],[1175,564]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const floorRects=rects=>rects.map(rect=>rect.map(v=>v*4));
// Bases on the floor in world pixels. Each return of an L has its own depth.
// The order matches the eight traced shelf silhouettes in foregroundArt.
const pharmacyShelves=[
 [294,404,631,440],[293,404,363,710],[512,771,605,808],
 [976,454,1177,488],[1176,424,1405,460],[1360,424,1405,526],
 [830,720,1239,757],[830,720,875,785]
];
const pharmacy={
 title:'Farmácia', number:1, image:'farmacia.jpg', spawn:[174,773], bounds:[102,215,1577,892],
 entry:{left:1480,right:1551,top:180},exit:[1483,180,1548,227],walls,beds,cans,
 footprints:[...pharmacyShelves,...floorRects([[201,53,211,78],[201,72,275,84],[267,58,279,80],
 [35,218,80,225],[81,218,89,226],[170,214,183,226],[221,216,247,226],[246,219,309,226],[309,211,328,226],
 [380,218,397,226],[345,45,370,55],[387,45,407,55]])]
};
const laundry={
 title:'Lavanderia', number:2, image:'lavanderia.jpg', spawn:[143,843], bounds:[42,220,1628,907],
 exit:[1452,219,1593,255],key:{x:131,y:237},panel:{x:1407,y:234},
 walls:[[280,337,680,474],[986,337,1385,474],[551,742,1118,824]],
 coverHeights:[148,148,108],grates:[[43,376,263,424],[708,348,964,402],[1417,372,1627,426],[825,483,880,606]],
 beds:[[178,735,1],[286,786,-1],[427,832,-1],[153,576,1],[244,538,-1],
 [147,469,1],[220,354,-1],[339,243,1],[480,538,-1],[559,578,1],[653,522,-1],
 [740,570,1],[773,452,-1],[905,315,1],[801,249,-1],[944,549,-1],[1070,585,1],
 [1211,535,-1],[1308,563,1],[1440,538,-1],[1561,485,-1],[1471,344,1],[1553,317,-1],
 [1495,685,1],[1346,773,-1],[1246,681,1],[1183,842,-1],[943,871,1],[766,865,-1],[564,689,1]],
 cans:[[234,610],[461,587],[762,495],[866,565],[1323,610],[1535,483]]
};
// Both banks of washers have closed housings, all the way to their rear edges.
// The open-backed folding table still uses its narrow ground footprint.
laundry.footprints=[...laundry.walls.slice(0,2),...floorRects([[140,198,278,205]])];
const inside=(point,[left,top,right,bottom])=>point.x>left&&point.x<right&&point.y>top&&point.y<bottom;
// Floor silhouettes have different depths: spread arms occupy more tile than a prone figure.
const fallenDepth=[29,35,36,37,43,35,36,38];
const fallenWidth=[69,86,81,82,84,85,82,82];
// Standing artwork is 62 pixels tall for the raincoat and 76 for the undead.
// Use the same room ruler for contact, standing and every stage of rising.
const fallenPose=id=>(id*5+Math.floor(id/8))%8;
// Outlines traced from sleeping frames 8–15, relative to the atlas foot anchor.
const proneOutlines=[
 [32,-23,28,-25,27,-29,25,-28,20,-32,18,-30,12,-30,13,-28,9,-26,8,-24,-1,-29,-11,-28,-18,-23,-19,-14,-20,-13,-25,-13,-28,-6,-28,-3,-26,-1,-21,-1,-18,-3,-13,-3,-12,-2,-10,-3,1,-3,3,-5,5,-3,22,-4,22,-6,24,-8,26,-7,30,-11,30,-14,31,-15,32,-14,32,-18,30,-20],
 [30,-25,26,-28,25,-31,23,-29,19,-32,16,-32,15,-30,10,-30,9,-29,10,-28,6,-25,7,-23,5,-21,3,-22,-2,-21,-5,-23,-7,-22,-11,-23,-20,-19,-21,-14,-24,-12,-41,-13,-44,-6,-44,-3,-43,-2,-15,-3,-5,-5,-2,-3,4,-3,5,-2,18,-2,25,-9,26,-12,29,-15,29,-17,31,-18,29,-23],
 [29,-26,26,-28,26,-30,24,-32,23,-30,19,-33,15,-33,8,-31,9,-30,5,-27,6,-26,5,-24,2,-25,-4,-25,-7,-23,-8,-24,-16,-24,-23,-19,-33,-19,-37,-17,-41,-17,-44,-14,-45,-4,-43,-2,-40,-2,-36,-4,-35,-3,-33,-4,-32,-3,-15,-3,-10,-5,-7,-5,-3,-2,16,-3,17,-7,21,-9,27,-15,28,-18,30,-19,28,-24],
 [-42,-16,-42,-9,-39,-4,-33,-6,-7,-6,-6,-5,-7,-2,-5,0,1,0,5,-3,11,-4,14,-8,19,-6,20,-7,22,-5,26,-7,29,-6,31,-9,34,-10,34,-16,36,-19,34,-20,34,-25,32,-23,31,-26,28,-29,27,-27,20,-30,19,-27,12,-26,9,-19,7,-21,-8,-23,-14,-31,-19,-32,-22,-30,-31,-15,-33,-14,-36,-17,-41,-17],
 [33,-23,29,-26,29,-29,28,-30,26,-29,23,-33,20,-32,14,-33,13,-31,9,-30,10,-29,7,-26,8,-25,7,-23,3,-26,-6,-26,-7,-24,-11,-22,-19,-30,-26,-31,-30,-24,-32,-16,-34,-14,-36,-14,-38,-16,-43,-16,-45,-14,-45,-11,-43,-5,-41,-3,-36,-5,-28,-5,-27,-6,-11,-6,-10,-5,-5,-6,-4,-5,-6,-3,-6,-1,-4,1,1,1,6,-3,13,-4,16,-9,21,-8,23,-10,25,-9,28,-13,30,-12,30,-16,32,-17,31,-21],
 [29,-21,27,-23,27,-26,25,-25,23,-30,21,-28,18,-31,13,-32,14,-31,13,-30,8,-30,7,-29,8,-28,4,-25,5,-24,3,-22,0,-24,-17,-23,-26,-18,-30,-17,-33,-18,-36,-16,-42,-16,-44,-14,-45,-4,-44,-3,-39,-3,-32,-5,-30,-4,-25,-5,-10,-5,-9,-4,7,-5,9,-4,12,-6,19,-5,22,-7,28,-15,29,-14,28,-18],
 [35,-6,32,-8,24,-8,23,-9,26,-13,27,-12,27,-18,26,-19,28,-21,25,-23,26,-25,25,-27,23,-26,20,-30,18,-28,15,-30,11,-30,10,-28,6,-28,7,-26,4,-24,3,-21,-2,-23,-7,-21,-14,-23,-15,-22,-21,-22,-29,-18,-37,-18,-40,-16,-43,-17,-47,-14,-48,-4,-46,-3,-41,-3,-38,-5,-33,-4,-29,-5,-19,-5,-18,-4,1,-5,2,-4,11,-4,12,-3,34,-2],
 [27,-27,24,-28,22,-32,20,-30,18,-32,13,-33,12,-31,7,-31,6,-30,7,-29,3,-26,4,-25,3,-24,-4,-25,-9,-23,-15,-24,-29,-17,-32,-18,-34,-16,-41,-16,-43,-14,-45,-5,-43,-3,-25,-4,-24,-5,-22,-4,-21,-5,-12,-5,-11,-6,-5,-3,2,-3,4,-5,13,-4,16,-8,22,-9,23,-13,26,-16,26,-19,28,-20,28,-22,26,-24]
];
// Cache horizontal spans once. Bent knees and outstretched hands leave real gaps.
const proneRows=proneOutlines.map(points=>Array.from({length:48},(_,row)=>{
 const y=row-48+.5,crossings=[];
 for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
  const ay=points[j+1],by=points[i+1];
  if((ay>y)!==(by>y))crossings.push(points[j]+(points[i]-points[j])*(y-ay)/(by-ay));
 }
 return crossings.sort((a,b)=>a-b);
}));
function onBody(actor,z){
 const x=(actor.x-z.x)*z.face/z.scale,y=(actor.y-z.y)/z.scale;
 // The foot must land inside the silhouette. Leave a few pixels of forgiveness
 // along sleeves, boots and the tips of outstretched hands.
 const row=Math.floor(y)+48,rows=proneRows[z.pose];
 if(Math.abs(x)>43||row<2||row>=rows.length-2)return false;
 for(let r=row-2;r<=row+2;r++){
  const spans=rows[r];let inside=false;
  for(let i=0;i<spans.length;i+=2){
   if(x>=spans[i]+2&&x<=spans[i+1]-2){inside=true;break}
  }
  if(!inside)return false;
 }
 return true;
}
const ROOM_WAKE_TIME=5*60;
const riseDuration=1.82;
// Distance from her boots to the outline on the ground, including mirrored poses.
function sleeperDistance(p,z,range){
 const x=(p.x-z.x)*z.face/z.scale,y=(p.y-z.y)/z.scale,limit=range/z.scale;
 if(Math.abs(x)>48+limit||y>limit||y< -48-limit)return range;
 const points=proneOutlines[z.pose];let closest=limit*limit;
 for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
  const ax=points[j],ay=points[j+1],dx=points[i]-ax,dy=points[i+1]-ay;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));
  closest=Math.min(closest,(x-ax-t*dx)**2+(y-ay-t*dy)**2);
 }
 return Math.sqrt(closest)*z.scale;
}
// Keep the last supporting boot and the first walking cel on the same footprint.
function finishRise(z){
 z.phase='awake';z.age=0;z.speed=0;z.bodyAngle=z.face>0?0:Math.PI;
 z.lookX=z.face;z.lookY=0;z.steps=z.face>0 ? .5 : 0;z.justRose=true;
}
// One cycle carries each supporting boot from heel strike to toe-off.
// Maximum sole speed in the short side stride is 2π × 4 native pixels per cycle.
const PLAYER_STRIDE=2*Math.PI*4*PLAYER_SCALE;
const RUN_STRIDE=32*PLAYER_SCALE;
// The near palm supports the advancing far knee. A short overlap transfers weight
// before the other palm lifts; anchors are expressed in world coordinates.
const CRAWL_CYCLE=20*PLAYER_SCALE,CRAWL_SUPPORT=.58;
const VERTICAL_CRAWL_CYCLE=14*PLAYER_SCALE;
const crawlPhases=[.5,.60,.10,0]; // far hand, far knee, near knee, near hand
const RUN_BRAKE_TIME=.24,LOWERING_TIME=.78;
// The final rise cel is frame 2 of the normal running cycle, during boot support.
const RISE_GATHER=.19,RISE_BOOT=.42,RISE_PUSH=.50,RISE_RELEASE=.74,RISE_END=.98;
const TAKEOFF_TIME=.15,TAKEOFF_STRIDE=2/24;
function plantAfterRun(p){
 const side=p.dir==='side';
 // The reaching palm stays on the same tile as control passes to the crawl gait.
 const placements=side?[[10,2],[-3,0],[0,0],[8,0]]:[[0,0],[0,0],[0,0],[0,0]];
 p.crawlStride=0;p.crawlBlend=1;p.low=1;p.crawlHeading=side?p.face:p.dir;
 p.crawlContacts=placements.map(([ox,oy],i)=>{
  const x=p.x+ox*p.face*PLAYER_SCALE,y=p.y+oy*PLAYER_SCALE;
  return {x,y,fromX:x,fromY:y,phase:crawlPhases[i],lift:0};
 });
}
function beginRise(p){
 const contacts=p.crawlContacts?.map(c=>({...c}));
 // A stationary crouch already has both boots gathered under the coat.
 const age=contacts?0:RISE_PUSH+(RISE_RELEASE-RISE_PUSH)*7/12;
 const target={...p};plantAfterRun(target);
 p.rise={age,contacts,target:target.crawlContacts,stride:p.crawlStride,launch:null};
}
function gatherForRise(p,r){
 const t=Math.min(1,r.age/RISE_GATHER);
 p.crawlStride=r.stride+(Math.round(r.stride)-r.stride)*t;
 for(let i=0;i<4;i++){
  const a=r.contacts[i],b=r.target[i],c=p.crawlContacts[i];
  const u=Math.min(1,Math.max(0,i===3?t/.72:(t-.18)/.82)),w=u*u*(3-2*u);
  c.x=a.x+(b.x-a.x)*w;c.y=a.y+(b.y-a.y)*w;
  const reach=Math.min(2.3,Math.hypot(a.x-b.x,a.y-b.y)/(5*PLAYER_SCALE));
  c.lift=a.lift*(1-w)+reach*Math.sin(Math.PI*u);
 }
}
function riseCel(p,view){
 const r=p.rise,t=r.age,base=1599+view*30;
 if(t<RISE_GATHER&&r.contacts)return -1;
 if(t<RISE_BOOT)return base+29-Math.round(8*(t-RISE_GATHER)/(RISE_BOOT-RISE_GATHER));
 if(t<RISE_PUSH)return base+19;
 if(t<RISE_RELEASE){
  const u=(t-RISE_PUSH)/(RISE_RELEASE-RISE_PUSH);
  // When already squatting, both hands are free. A crawling exit pushes off the palm.
  return r.contacts?1737+16*view+Math.round(15*u):base+19-Math.round(12*u);
 }
 const u=Math.min(1,(t-RISE_RELEASE)/(RISE_END-RISE_RELEASE));
 return r.launch?1689+16*view+Math.round(15*u):base+7-Math.round(7*u);
}
function advanceCrawl(p,dx,dy){
 const travel=Math.hypot(dx,dy);
 if(!travel)return;
 const ux=dx/travel,uy=dy/travel;
 const heading=p.dir==='side'?p.face:p.dir;
 if(p.crawlHeading!==heading||!p.crawlContacts){
  p.crawlContacts=crawlPhases.map(()=>({phase:-1,x:p.x,y:p.y,lift:0}));
  p.crawlHeading=heading;
 }
 const side=p.dir==='side',cycle=side?CRAWL_CYCLE:VERTICAL_CRAWL_CYCLE;
 // Match the projected distance between consecutive palm strikes.
 p.crawlStride=(p.crawlStride+(side?travel:Math.abs(dy))/cycle)%1;
 for(let i=0;i<crawlPhases.length;i++){
  const contact=p.crawlContacts[i],phase=(p.crawlStride+crawlPhases[i])%1;
  const landing=(CRAWL_SUPPORT/2-phase)*cycle;
  if(contact.phase<0||phase<contact.phase){
   contact.x=p.x+ux*landing;contact.y=p.y+uy*landing;
   contact.fromX=contact.x;contact.fromY=contact.y;
  }
  if(phase>=CRAWL_SUPPORT){
   const u=(phase-CRAWL_SUPPORT)/(1-CRAWL_SUPPORT),weight=u*u*(3-2*u);
   const ahead=cycle+landing;
   contact.x=contact.fromX+(p.x+ux*ahead-contact.fromX)*weight;
   contact.y=contact.fromY+(p.y+uy*ahead-contact.fromY)*weight;
   const height=(i===0||i===3)?3.3:2.65;
   contact.lift=height*Math.sin(u*Math.PI)**2;
  }else contact.lift=0;
  contact.phase=phase;
 }
}
function travelView(p,dx,dy){
 const x=Math.abs(dx),y=Math.abs(dy);
 // Retain the current view near a diagonal while the thumb changes direction.
 const vertical=y>x*(p.dir==='side'?1.48:1.20);
 return vertical?(dy<0?'back':'front'):'side';
}
function facePlayerTravel(p,dx,dy){
 p.dir=travelView(p,dx,dy);
 if(p.dir==='side'&&dx)p.face=Math.sign(dx);
}
// Native step displacement, measured from the front boot to the rear landing.
const catchStep=[ [0,0],[.10,2],[.24,6],[.38,11],[.55,16],[.73,20],[.92,20] ];
function backstepOffset(t){
 for(let i=1;i<catchStep.length;i++){
  const [end,b]=catchStep[i],[start,a]=catchStep[i-1];
  if(t<=end)return a+(b-a)*(t-start)/(end-start);
 }
 return 20;
}
const strikeWindup=.34,strikeEnd=.50,strikeRecovery=.90;
function withinArmReach(z,p){
 const dx=(p.x-z.x)/z.scale,dy=(p.y-z.y)/z.scale;
 return (dx/19)**2+(dy/13)**2<=1;
}
const FOOT_RADIUS=16, FOOT_DEPTH=.55;
// World-pixel pads from the ground-level pixels of the crawl cycle: boots,
// knees and planted hands. Upper coat and backpack are free to overlap in view.
const sideCrawlPads=[[-54,-5,20],[-26,-7,22],[3,-7,24],[32,-6,21]];
const backCrawlPads=[[0,-6,24],[0,-28,31],[-26,-47,13],[26,-47,13]];
const frontCrawlPads=[[0,-39,26],[0,-22,29],[-26,-4,17],[26,-4,17]];
const grid=26, cols=Math.ceil(WORLD_W/grid);
const cell=(x,y)=>Math.floor(y/grid)*cols+Math.floor(x/grid);
function midpoint(k){return{x:(k%cols+.5)*grid,y:(Math.floor(k/cols)+.5)*grid}}
// Fractions of the raincoat character's standing height, shared by art and contact.
const statures=[.88,.96,1,.92,1.04,.94,.89,.98];
function zombieScale(id){return ZOMBIE_SCALE*statures[id%statures.length]}
const tau=2*Math.PI;
function yawIndex(angle){return (Math.round(angle*32/tau)%32+32)%32}
function angleDelta(from,to){return Math.atan2(Math.sin(to-from),Math.cos(to-from))}
const passingAngles=[0,.35,-.35,.7,-.7,1.05,-1.05,1.48,-1.48];
function standingNeighbor(z,other){
 return other!==z&&(other.phase==='awake'||other.phase==='hold'||other.phase==='strike'||other.phase==='recoil');
}
function strideLength(angle){return 1/Math.hypot(Math.cos(angle)/32,Math.sin(angle)/20)}
function advanceFootfall(z,dx,dy){
 const angle=Math.atan2(dy,dx);
 z.steps=(z.steps+Math.hypot(dx,dy)/(z.scale*strideLength(angle)))%1;
 z.bodyAngle=angle;
}
// Coordinates of the weight-bearing boot in the directional walking atlas.
function plantedBoot(angle,steps,scale){
 const a=yawIndex(angle)*tau/32,c=Math.cos(a),s=Math.sin(a);
 const phase=Math.floor(steps*24)%24/24,side=phase<.5?-1:1;
 const travel=(1-4*(phase%.5))*strideLength(a)/4;
 return {x:scale*(-side*6*s+c*travel),y:scale*(-3+side*2*c+s*travel)};
}
// Hand contact and the moving hardware share world coordinates.
const yardPivots=[{x:331,y:455},{x:420,y:455},{x:507,y:455}];
const yardWheel={x:1258,y:642};
function yardEase(t){
 t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);
}
function yardTravel(action){
 const duration=action.kind==='yardBrake'?2.10:1.08;
 return yardEase((action.age-.60)/duration);
}
function yardContact(action,switchAngle){
 const motion=yardTravel(action);
 if(action.kind==='yardBrake'){
  const angle=-1.10+motion*2.5*Math.PI;
  return {x:yardWheel.x+25*Math.cos(angle),y:yardWheel.y+23*Math.sin(angle)};
 }
 const pivot=yardPivots[action.slot],angle=switchAngle??.77*motion;
 return {x:pivot.x-12*Math.cos(angle)+61*Math.sin(angle),y:pivot.y-12*Math.sin(angle)-61*Math.cos(angle)};
}
const LAMP_TAP_RADIUS=56,LAMP_TAP_EXPAND=.14,LAMP_TAP_LIFE=.26;
function lampRandom(lamp){
 // After the seed, lamp events do not consume puzzle, patrol or alarm draws.
 lamp.seed=(Math.imul(lamp.seed,1664525)+1013904223)>>>0;
 return lamp.seed/4294967296;
}
const nextLampBlink=lamp=>30+lampRandom(lamp)*26;

class Pharmacy{
 constructor(level=pharmacy){this.level=level;this.navLinks=new Map();this.reset()}
 openTile(x,y,r=FOOT_RADIUS,standingClearance=true){
 const {bounds,entry}=this.level,ry=r*FOOT_DEPTH;
 const inDoor=entry&&x-r>=entry.left&&x+r<=entry.right;
 const top=inDoor?entry.top:bounds[1];
 if(x<bounds[0]+r||x>bounds[2]-r||y>bounds[3]-ry||y<top+ry)return false;
 const boxes=this.level.footprints??this.level.walls;
 // The shoulders and grounded palms need lateral clearance along a tall shelf.
 // Keep a shallow front-to-back footprint and round the ends for diagonal travel.
 const clearance=standingClearance&&r>=FOOT_RADIUS?this.level.furnitureClearance:null;
 for(let i=0;i<boxes.length;i++){
  const [left,back,right,front]=boxes[i];
  if(x>=left&&x<=right&&y>=back&&y<=front)return false;
  const rx=Math.max(r,clearance?.[i]??0);
  const dx=Math.max(left-x,0,x-right),dy=Math.max(back-y,0,y-front);
  if(dx<rx&&dy<ry&&(dx/rx)**2+(dy/ry)**2<1)return false;
 }
 return true;
}
 crawlFits(x,y,dir=this.player.dir,face=this.player.face){
  // Ground contact runs across the screen in the side cels and into depth
  // in the axial cels. The contact pads already include the moving palm/boot.
  const pads=dir==='side'?sideCrawlPads:dir==='back'?backCrawlPads:frontCrawlPads;
  return pads.every(([ox,oy,r])=>this.openTile(x+ox*face,y+oy,r,false));
 }
 faceCrawling(p,dx,dy){
  const dir=travelView(p,dx,dy),face=dir==='side'&&dx?Math.sign(dx):p.face;
  if(this.crawlFits(p.x,p.y,dir,face)){p.dir=dir;p.face=face}
 }
visible(a,b,r=3){
 const n=Math.max(1,Math.ceil(dist(a,b)/5));
 for(let i=1;i<=n;i++){const t=i/n;if(!this.openTile(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,r))return false}
 return true;
}
seesPlayer(z){
 const p=this.player,dx=p.x-z.x,dy=p.y-z.y,d=Math.hypot(dx,dy);
 const low=p.low||0;
 if(d>292-58*low)return false;
 // A 126-degree cone follows actual travel, including vertical aisles.
 if(d>14&&dx*z.lookX+dy*z.lookY<.454*d)return false;
 const from=137*z.scale/ZOMBIE_SCALE,to=151-87*low,rects=this.level.footprints??this.level.walls;
 for(let i=0;i<rects.length;i++){
  const [left,back,right,front]=rects[i];
  if(Math.max(p.x,z.x)<left||Math.min(p.x,z.x)>right||Math.max(p.y,z.y)<back||Math.min(p.y,z.y)>front)continue;
  const tx1=dx?(left-z.x)/dx:-Infinity,tx2=dx?(right-z.x)/dx:Infinity;
  const ty1=dy?(back-z.y)/dy:-Infinity,ty2=dy?(front-z.y)/dy:Infinity;
  const enter=Math.max(0,Math.min(tx1,tx2),Math.min(ty1,ty2)),leave=Math.min(1,Math.max(tx1,tx2),Math.max(ty1,ty2));
  if(enter<=leave&&from+(to-from)*(to<from?leave:enter)<=(this.level.coverHeights?.[i]??Infinity))return false;
 }
 return true;
}
look(z,dx,dy){
 const d=Math.hypot(dx,dy);if(d<.001)return;
 z.lookX=dx/d;z.lookY=dy/d;if(Math.abs(z.lookX)>.16)z.face=Math.sign(dx);
}
toggleCrouch(){
 if(this.grip||this.canAction||this.service||this.mechanism||this.outcome!=='play')return;
 const p=this.player;
 if(p.crouched&&!this.openTile(p.x,p.y)){
  this.message='Falta espaço para levantar aqui.';this.messageUntil=this.elapsed+2;return;
 }
 if(!p.crouched&&!this.crawlFits(p.x,p.y)){
  this.message='Dê um passo para o lado para poder se abaixar.';this.messageUntil=this.elapsed+2;return;
 }
 p.crouched=!p.crouched;
 if(p.rise)return;
 if(p.descent){
  if(!p.crouched&&p.descent.age<=RUN_BRAKE_TIME)p.descent=null;
 }else if(!p.crouched&&p.low>=.98){
  beginRise(p);
 }else if(p.crouched&&p.moving&&p.runAmount>=.24){
  p.descent={age:0,vx:p.moveVX,vy:p.moveVY,walk:p.walkAmount,run:p.runAmount};
 }
}
whistle(){
 if(this.grip||this.canAction||this.service||this.mechanism||this.outcome!=='play'||this.elapsed<this.whistleReady)return false;
 this.whistleReady=this.elapsed+3;this.noise=.75;
 this.pulse(this.player.x,this.player.y,310,'whistle');return true;
}
slide(e,dx,dy,r=FOOT_RADIUS){
 // Short sweeps keep the diagonal path local, including when a grab pulls both actors.
 const crawling=e===this.player&&(e.crouched||e.low>.3)&&!this.service&&!this.canAction&&!this.grip;
 const fits=(x,y)=>crawling?this.crawlFits(x,y):this.openTile(x,y,r);
 const count=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6)),sx=dx/count,sy=dy/count;
 const advance=(vx,vy)=>{
  if(!vx&&!vy)return;
  if(fits(e.x+vx,e.y+vy)){e.x+=vx;e.y+=vy;return}
  let free=0,blocked=1;
  for(let i=0;i<5;i++){
   const mid=(free+blocked)/2;
   if(fits(e.x+vx*mid,e.y+vy*mid))free=mid;else blocked=mid;
  }
  e.x+=vx*free;e.y+=vy*free;
 };
 for(let i=0;i<count;i++){
  if(fits(e.x+sx,e.y+sy)){e.x+=sx;e.y+=sy}
  else{advance(sx,0);advance(0,sy)}
 }
 // A scripted standing interaction can end in a spot too narrow to lower again.
 if(!crawling&&e===this.player&&e.crouched&&!this.crawlFits(e.x,e.y))e.crouched=false;
}
nextWaypoint(z,to){
 if(this.visible(z,to,FOOT_RADIUS))return to;
 const start=cell(z.x,z.y),q=[start],parent=new Map([[start,start]]);
 for(let i=0;i<q.length;i++){
  const k=q[i],here=k===start?z:midpoint(k);
  if(k!==start&&dist(here,to)<grid*1.6&&this.visible(here,to,FOOT_RADIUS)){
   let first=k;
   while(parent.get(first)!==start)first=parent.get(first);
   return midpoint(first);
  }
  let links=k===start?null:this.navLinks.get(k);
  if(!links){
   links=[k+1,k-1,k+cols,k-cols].filter(n=>this.visible(here,midpoint(n),FOOT_RADIUS));
   if(k!==start)this.navLinks.set(k,links);
  }
  for(const n of links)if(!parent.has(n)){parent.set(n,k);q.push(n)}
 }
 return z;
}

 get cycle(){return this.elapsed%10}
 get masked(){return Boolean(this.level.grates)&&this.cycle>=4&&this.cycle<8.5}
 get railLamp(){
  const at=this.challengeState?.signalAt;
  if(at==null)return 'idle';
  const age=this.elapsed-at;
  if(age>=4)return 'ready';
  return age<.65||(age>1.45&&age<2.10)?'lit':'dark';
 }
 get railClear(){return this.railLamp==='ready';}
 get atExit(){
  const p=this.player;
  if(inside(p,this.level.exit))return true;
  const hands={x:p.x,y:p.y-48};
  return p.low>.9&&p.dir==='back'&&inside(hands,this.level.exit)&&this.visible(p,hands,2);
 }
 
 canStance(c){
  const p=this.player,side=Math.sign(c.x-p.x)||p.face;
  for(const face of [side,-side]){
   const spot={x:c.x-face*14*PLAYER_SCALE,y:c.y+PLAYER_SCALE,face};
   if(this.visible(p,spot,FOOT_RADIUS)&&this.visible(spot,c,2))return spot;
  }
  return null;
 }
 get nearbyCan(){
  if(this.service||this.canAction||this.heldCan||this.grip||this.mechanism||this.outcome!=='play')return null;
  let nearest=null,range=58;
  for(const c of this.cans){
   const d=dist(this.player,c);
   if(!c.flight&&c.rolling<=0&&d<range&&this.visible(this.player,c,2)&&this.canStance(c)){nearest=c;range=d}
  }
  return nearest;
 }
 pickupCan(){
  const c=this.nearbyCan;if(!c)return false;
  const spot=this.canStance(c);
  this.canAction={kind:'pickup',can:c,spot,face:spot.face,age:0,aligned:false};
  return true;
 }
 canLand(point){
  if(this.service||this.canAction||!this.heldCan||this.grip||this.mechanism||this.outcome!=='play'||!point)return false;
  const distance=dist(this.player,point);
  return distance>=35&&distance<=400&&this.openTile(point.x,point.y);
 }
 throwCan(point){
  if(!this.canLand(point))return false;
  this.canAction={kind:'throw',face:Math.sign(point.x-this.player.x)||this.player.face,
   age:0,can:this.heldCan,target:{x:point.x,y:point.y}};
  return true;
 }
 advanceCanAction(dt){
  const a=this.canAction,p=this.player;
  p.face=a.face;p.dir='side';
  if(a.kind==='pickup'&&!a.aligned){
   const delta=dist(p,a.spot),step=Math.min(delta,135*dt);
   if(delta>.01){
    this.slide(p,(a.spot.x-p.x)*step/delta,(a.spot.y-p.y)*step/delta);
    p.moving=true;
   }
   a.aligned=dist(p,a.spot)<.1;return;
  }
  a.age+=dt;
  if(a.kind==='pickup'&&!this.heldCan&&a.age>=12/24){
   this.heldCan=a.can;
   this.events.push({type:a.can.kind==='bottle'?'glassTap':'can',x:a.can.x,y:a.can.y,gain:.45});
  }
  if(a.kind==='throw'&&this.heldCan&&a.age>=15/26){
   const c=a.can;this.events.push('toss');
   c.x=p.x+a.face*20*PLAYER_SCALE;c.y=p.y;c.lastKicker=null;
   c.flight={from:{x:c.x,y:c.y},height:58*PLAYER_SCALE,to:a.target,time:0,duration:.42+dist(p,a.target)/600};
   this.heldCan=null;
  }
  if(a.age>=24/(a.kind==='pickup'?24:26))this.canAction=null;
 }
 // Interaction points sit on the floor at the usable face of each fixture.
 // Measure a short reach from the boots, with less depth in this perspective.
 canReach(point){
  return this.withinArmReach(point)||(point.otherSide!==undefined&&this.withinArmReach(point.otherSide));
 }
 withinArmReach(point){
  const p=this.player,dx=(p.x-point.x)/56;
  const reach=p.dir==='back'?48*p.low:0;
  const dy=(p.y-point.y-Math.min(reach,Math.max(0,p.y-point.y)))/37;
  return dx*dx+dy*dy<=1&&this.visible(this.player,point,2);
 }
 get nearbyCrate(){
  return this.level.challenge?.crateStations?.findIndex(pt=>this.canReach(pt))??-1;
 }
 get nearbyCart(){
  return this.level.challenge?.carts?.findIndex(cart=>this.canReach(cart))??-1;
 }
 get nearbyRecord(){
  return this.level.records?.findIndex(record=>this.canReach(record))??-1;
 }
 get luggageReady(){
  const s=this.challengeState;
  if(!s?.seenCarts)return false;
  return s.bothCarts?s.seenCarts.size>=2:s.seenCarts.has(s.targetCart);
 }
 get writtenFound(){
  if(this.level.records)return this.challengeState.read.size;
  if(this.inquiry)return Number(this.inquiry.step>0);
  return Number(this.hasClue)+Number(Boolean(this.challengeState?.read));
 }
 get photoActive(){
  return Boolean(this.level.photos&&this.writtenFound&&(!this.level.challenge?.drawers||this.challengeState.read)&&this.photoIndex<this.level.photos.length);
 }
 get nearbyMechanism(){
  const native=this.baseMechanism;
  if(native==='servicePlate'&&this.elapsed-this.challengeState.pinAt<.55)return null;
  if(native==='servicePlate'||native==='testPin'||native==='latch'||native==='gateButton')return native;
  if(this.level.number===4&&!this.alarm?.active&&!this.mechanism&&!this.grip&&!this.canAction&&!this.service&&this.outcome==='play'&&this.canReach(this.level.photos[0])){
   return this.photoIndex?'inspectSocket':'inspectPhoto';
  }
  if(!this.photoActive||this.alarm?.active||this.mechanism||this.grip||this.canAction||this.service||this.outcome!=='play')return native;
  const last=this.level.photos.at(-1);
  if(this.photoIndex<this.level.photos.length-1&&this.canReach(last))return 'inspectMark';
  const place=this.level.photos[this.photoIndex];
  if(this.canReach(place))return 'inspectPhoto';
  if(native==='match'||native==='challenge')return 'missingPhoto';
  // An object from a different picture can be examined, too.
  if(!native&&this.level.photos.some(p=>this.canReach(p)))return 'inspectOther';
  return native;
 }
 get baseMechanism(){
  if(this.canAction||this.grip||this.outcome!=='play')return null;
  if(this.service)return this.mechanism==='override'?'override':null;
  if(this.alarm?.active){
   const place=this.alarm.hasTag?this.level.trap.panel:this.level.trap.tag;
   return this.canReach(place)?(this.alarm.hasTag?'override':'tag'):null;
  }
  if(this.inquiry){
   const q=this.level.investigation,phase=this.inquiry.step;
   const near=point=>this.canReach(point);
   if(q.button&&!this.powered&&near(q.button))return 'gateButton';
   if(phase===0)return near(q.clue)?'lead':null;
   if(phase===1)return near(q.bench)?'match':near(q.clue)?'lead':null;
   if(near(q.clue))return 'lead';
   if(phase===2&&q.button&&!this.challengeState.pinSet){
    if(near(q.end))return 'testPin';
    if(near(q.bench))return 'match';
    return null;
   }
   if(q.button&&this.challengeState.pinSet&&near(q.end)&&phase===2)return 'servicePlate';
   if(phase===2)return (!q.button||this.challengeState.plateRead)&&near(this.level.station)?'challenge':null;
   return phase===3&&near(q.end)?'latch':null;
  }
  if(this.level.records){
   if(this.powered)return null;
   const spec=this.level.challenge,s=this.challengeState;
   if(spec.wheel&&this.hasKey&&this.canReach(spec.wheel))return 'bagShutter';
   if(s.readyToShip){
    if(spec.berths.some(pt=>this.canReach(pt)))return 'sendFreight';
    return this.nearbyRecord>=0?'record':null;
   }
   if(s.routeSet){
    if(this.canReach(spec.signal))return 'railSignal';
    return this.nearbyRecord>=0?'record':null;
   }
   const lever=spec.lever;
   if(lever&&this.challengeState.entered===1&&!this.challengeState.clamped&&this.canReach(lever))return 'routeLever';
   if(this.nearbyRecord>=0)return 'record';
   if(this.level.challenge.crateStations){
    const slot=this.nearbyCrate;
    if(this.challengeState.preparedCrate!=null&&slot!==this.challengeState.preparedCrate)return null;
    return slot>=0&&(!this.mechanism||slot===this.challengeState.examining)?'challenge':null;
   }
   if(this.nearbyCart>=0)return 'luggage';
   if(this.canReach(this.level.station)||(spec.signal&&yardPivots.some(pivot=>this.canReach({x:pivot.x+77,y:497})))){
    if(this.level.challenge.carts){
     const state=this.challengeState;
     if(state.keyDrawerOpen)return this.hasKey?null:'luggageKey';
     if(state.read.size===this.level.records.length&&!this.luggageReady)return 'missingLuggage';
    }
    return lever&&this.challengeState.entered===1&&!this.challengeState.clamped?'needsLever':
     this.challengeState.read.size===this.level.records.length?'challenge':'missingRecords';
   }
   return null;
  }
  if(this.level.challenge?.drawers){
   const l=this.level,s=this.challengeState;
   const near=point=>this.canReach(point);
   if(this.hasKey)return null;
   if(near(l.cluePoint))return 'note';
   if(!this.hasClue)return null;
   if(!s.read){
    const drawer=l.challenge.drawers.findIndex(near);
    if(drawer<0)return null;
    return s.fileFound&&drawer===s.drawer?'document':'drawer';
   }
   if(near(l.challenge.drawers[s.drawer]))return 'document';
   return near(l.station)?(s.open?'safeKey':'challenge'):null;
  }
  if(this.level.challenge){
   if(this.powered)return null;
   if(this.level.cluePoint&&!this.hasClue)return this.canReach(this.level.cluePoint)?'note':null;
   return this.canReach(this.level.station)?'challenge':null;
  }
  if(!this.level.key)return null;
  if(!this.hasKey&&this.canReach(this.level.key))return 'lock';
  if(this.hasKey&&!this.powered&&this.canReach(this.level.panel))return 'circuit';
  return null;
 }
 get needle(){
  const phase=((this.elapsed-this.lockStarted)*(this.pins===0?.85:1.05))%2;
  return 1-Math.abs(1-phase);
 }
 get pinZone(){return this.pins===0?[.57,.86]:[.22,.45]}
 operate(){
  if(this.reading)return;
  const target=this.nearbyMechanism;
  if(!target)return;
  if(target==='testPin'){
   const s=this.challengeState,pin=workshopPins[s.heldPin],correct=workshopPins[this.inquiry.variant];
   if(!pin)return;
   if(s.heldPin!==this.inquiry.variant){
    const why=pin.shape!==correct.shape?'A ponta bateu na borda. O formato não combina com a abertura.':
     pin.long?'A ponta entrou, mas bateu no fundo antes de a trava fechar.':'A ponta entrou, mas ficou curta e não alcançou a trava.';
    this.inquiry.step=1;s.heldPin=null;
    this.reading={kind:'observation',title:'Teste do pino '+pin.label.toLowerCase(),body:why+' Volte à bandeja para trocar a peça.'};
    return;
   }
   s.pinSet=true;s.pinAt=this.elapsed;this.events.push('key');
   this.message='Clic! A ponta entrou, o pino ficou preso e uma placa saiu de trás da trava.';
   this.messageUntil=this.elapsed+6;return;
  }
  if(target==='servicePlate'){
   this.challengeState.plateRead=true;this.revealWorkOrder();return;
  }
  if(target==='inspectSocket'){
   this.reading={kind:'photo',index:this.photoIndex};return;
  }
  if(target==='inspectMark'){
   this.skippedPhotos=this.level.photos.length-this.photoIndex-1;
   this.photoIndex=this.level.photos.length;
   this.reading={kind:'photo',index:this.photoIndex,direct:true};this.messageUntil=0;return;
  }
  if(target==='inspectPhoto'||target==='inspectOther'||target==='missingPhoto'){
   if(target==='inspectPhoto'){
    this.photoIndex++;
    this.reading={kind:'photo',index:this.photoIndex,body:this.photoIndex<this.level.photos.length?photoTrail[this.level.number]?.[this.photoIndex-1]:undefined};this.message='';this.messageUntil=0;return;
   }else this.message=target==='missingPhoto'?'Falta conferir um detalhe no cenário. Em Consultar pistas, veja a foto com o local a procurar.':'Olhe de novo. Este lugar é parecido, mas algum detalhe é diferente.';
   this.messageUntil=this.elapsed+4;return;
  }
  if(target==='tag'){
   if(this.level.trap.holder){this.startService('card');return}
   this.alarm.hasTag=true;this.events.push('key');
   this.message=this.alarm.hint;this.messageUntil=this.elapsed+5;this.reading={kind:'plate',title:'Chapa da bancada',body:this.message+' Guarde a ordem das marcas. O painel de alarme perto da caixa de ferramentas diz como usá-las.'};return;
  }
  if(target==='gateButton'){
   if(this.inquiry.step===4){
    this.powered=true;this.inquiry.step=5;this.events.push('key');
    this.message='O portão está abrindo. Passe para o pátio.';
   }else this.message='Você apertou o botão. A luz está apagada e o motor não responde.';
   this.messageUntil=this.elapsed+4;return;
  }
  if(target==='lead'||target==='latch'){
   const q=this.level.investigation,n=this.inquiry;
   if(target==='lead'){
    n.step=Math.max(n.step,1);this.message=this.challengeState.paper??q.clues[n.variant];
    this.reading={kind:this.level.image==='terminal.jpg'?'ticket':this.level.image==='radio.jpg'?'book':'sheet',title:q.clue.name,body:this.message};
   }
   else if(q.button){n.step=4;this.message='O conjunto foi preso pelo pino. A luz do botão ao lado do portão acendeu.'}
   else{n.step=4;this.powered=true;this.message=q.solved+' A passagem está aberta.'}
   if(target==='latch')this.events.push('key');
   this.messageUntil=this.elapsed+7;return;
  }
  if(target==='bagShutter'||target==='sendFreight'||target==='railSignal'){
   const s=this.challengeState,spec=this.level.challenge;
   if(target==='sendFreight'&&spec.berths.find(pt=>this.canReach(pt)).name!==s.destination){
    this.message='A caixa ainda está na bancada. O destino deste transporte não bate com o pedido.';
   }else if(target==='railSignal'&&s.signalAt==null){
    s.signalAt=this.elapsed;this.events.push('key');
    this.message='Pedido enviado. Veja a lanterna do vagão, a luz do poste ou o aviso no painel. Após duas piscadas, levante o sinal quando a luz ficar acesa direto.';
   }else if(target==='railSignal'&&!this.railClear){
    this.message='Ainda não. Aguarde a luz contínua na lanterna do vagão ou no poste, ou o aviso “Passagem liberada” no painel.';
   }else{
    if(target==='sendFreight'){s.sent=s.packedCrate;s.readyToShip=false}
    this.powered=true;s.releaseAt=this.elapsed;this.events.push('key');
    this.message=target==='bagShutter'?'A chave girou. A cortina subiu e revelou a saída de serviço.':
     target==='sendFreight'?'A encomenda chegou ao transporte. Saia pelo galpão do cais e siga para o resgate no Pátio de Sinalização.':'O sinal subiu. Embarque no vagão com a lanterna, à esquerda.';
   }
   this.messageUntil=this.elapsed+6;return;
  }
  if(target==='routeLever'||target==='needsLever'){
   if(target==='routeLever'){
    this.startYardAction('yardBrake');return;
   }else this.message='O painel ainda está travado.';
   this.messageUntil=this.elapsed+8;return;
  }
  if(target==='luggage')this.challengeState.seenCarts.add(this.nearbyCart);
  if(target==='missingLuggage'){
   this.message='Você ainda tem malas para examinar.';this.messageUntil=this.elapsed+3;return;
  }
  if(target==='luggageKey'){
   this.hasKey=true;this.events.push('key');
   this.message='A etiqueta da chave diz “manivela da cortina”. Ela serve na roda de ferro ao lado da saída de serviço.';this.messageUntil=this.elapsed+4;return;
  }
  if(target==='missingRecords'){
   this.message='Ainda faltam registros da sala. O objetivo mostra qual procurar.';
   this.messageUntil=this.elapsed+5;return;
  }
  if(target==='record'){
   const index=this.nearbyRecord,state=this.challengeState;
   state.read.add(index);this.message=state.notes[index];this.messageUntil=this.elapsed+8;
   const record=this.level.records[index];
   this.reading={...record.paper,body:this.message+'\n\n'+recordUse[this.level.number][index],fixture:record.fixture};return;
  }
  if(target==='note'){
   this.hasClue=true;
   const day=[8,9,19][this.challengeState.drawer];
   this.reading={kind:'index',title:'Ficha de entrada',body:'O vigia chegou no dia '+day+' e entregou a pasta dois dias depois. Guardamos por dia de entrega.\n\nA · dias 1 a 10\nB · dias 11 a 20\nC · dias 21 a 31\n\nUse a data para procurar a pasta nas gavetas das estantes.',fixture:this.level.cluePoint.fixture};
   this.message='Ficha de entrada lida.';this.messageUntil=this.elapsed+7;
   return;
  }
  if(target==='drawer'||target==='document'||target==='safeKey'){
   const s=this.challengeState;
   if(target==='drawer'){
    const bin=this.level.challenge.drawers[s.drawer];
    if(this.canReach(bin)){s.fileFound=true;this.message='Você achou a pasta do vigia. Abra e leia o que ele escreveu.'}
    else this.message='Você encontrou apenas recibos.';
   }else if(target==='document'){
    s.read=true;
    const body=s.rule+'\n\nDeixei uma foto junto da pasta. As marcas dos puxadores são a referência para usar este recado no cofre da mesa.';
    this.reading={kind:'letter',title:'Relatório do vigia',body,signature:'O vigia'};
    this.message='Recado do vigia · “'+body+'”';
   }else{
    this.hasKey=true;this.powered=true;this.message='Chave da porta corta-fogo recolhida.';
   }
   if(target!=='document')this.events.push('key');
   this.messageUntil=this.elapsed+7;return;
  }
  if(!this.mechanism){
   if(this.level.challenge?.crateStations){
    if(this.challengeState.examining!==this.nearbyCrate&&this.challengeState.preparedCrate==null)this.challengeState.ice=0;
    this.challengeState.examining=this.nearbyCrate;
   }
   this.mechanism=target;
   if(target==='lock'){this.lockStarted=this.elapsed;this.missUntil=0}
   return;
  }
  if(this.mechanism!=='lock'||this.elapsed<this.missUntil)return;
  const [low,high]=this.pinZone;
  if(this.needle<low||this.needle>high){
   this.missUntil=this.elapsed+.48;
   this.pulse(this.player.x,this.player.y,175,'metal');this.noise=.65;
   return;
  }
  this.pins++;this.events.push('key');this.lockStarted=this.elapsed;
  if(this.pins===2){
   this.hasKey=true;this.mechanism=null;
   this.reading={kind:'sheet',title:'Chave do painel da doca',body:'A porta do armário abriu. Na argola da chave está escrito: “Painel da doca”. A etiqueta mostra quatro curvas de fio. Quando elas ligam a entrada ao motor, a porta recebe energia.'};
  }
 }
 leaveMechanism(){
  if(this.service?.kind==='fuse'&&!this.service.contact)this.service=null;
  this.mechanism=null;
 }
 revealWorkOrder(){
  const s=this.challengeState,q=this.level.investigation;
  const [title,source,base]={
   3:['Gravação recuperada','A fita rodou. A voz do operador deixou estas instruções para o transmissor.',s.tuning],
   4:['Placa atrás da trava','O pino segurou a trava e soltou esta placa. Leve a instrução à balança da bancada.',s.rule],
   6:['Linha de teste','A peça encaixou. A luz de teste acendeu. Use esta instrução no painel das luzes, na parede do fundo.',s.rule],
   7:['Etiqueta do vaso','Ao retirar a muda certa, você encontrou a etiqueta de cuidado debaixo do vaso. Leve-o à bancada dos tanques.',s.rule],
   8:['Verso do bilhete','As duas metades combinaram. No verso agora dá para ler como validar o embarque no painel.',s.callRule]
  }[this.level.number];
  this.reading={kind:'sheet',title,body:source+'\n\n'+(s.replay?.instruction??base),fixture:q.fixtures[this.level.number===4?3:1]};
 }
 get activeReplay(){
  const s=this.challengeState;
  return s?.replay&&(!this.level.records||s.dispatchReady)&&!s.replayDone?s.replay:null;
 }
 challengeAction(i){
  if(this.reading)return;
  if(this.mechanism==='match'){
   if(this.nearbyMechanism!=='match'||!Number.isInteger(i)||i<0||i>=this.level.investigation.choices.length||this.elapsed<this.missUntil)return;
   if(this.level.number!==4&&i!==this.inquiry.variant){
    const why={3:'A fita tocou, mas a sequência ouvida não bate com a chamada do diário.',6:'Você encostou a peça no suporte. Os dois contatos não alinharam e a luz de teste ficou apagada.',7:'A etiqueta desta muda pede '+['um copo','dois copos','três copos'][i]+' de água. Confira a quantidade pedida na anotação.',8:'As informações de plataforma e horário das duas metades não combinam.'};
    this.message=why[this.level.number];this.messageUntil=this.elapsed+5;
    this.missUntil=this.elapsed+.85;this.pulse(this.player.x,this.player.y,125,'metal');return;
   }
   this.inquiry.step=2;this.mechanism=null;this.events.push('key');
   if(this.level.number===4){
    this.challengeState.heldPin=i;
    this.message='Você pegou o pino '+workshopPins[i].label.toLowerCase().replace(' · ',' ')+'. Leve-o ao motor para testar.';
   }else this.revealWorkOrder();
   this.messageUntil=this.elapsed+6;return;
  }
  if(this.mechanism==='override'){
   if(this.service||this.nearbyMechanism!=='override'||!Number.isInteger(i)||i<0||i>2||this.elapsed<this.missUntil)return;
   if(this.level.trap.fuses)this.startService('fuse',i);else this.switchFuse(i);
   return;
  }
  const puzzle=this.level.challenge,task=this.activeReplay;
  if(!puzzle||this.mechanism!=='challenge'||this.nearbyMechanism!=='challenge'||!Number.isInteger(i)||i<0||i>=(task?replayLabels(task):puzzle.actions).length)return;
  if(this.elapsed<this.missUntil)return;
  if(puzzle.crateStations&&i===2&&this.writtenFound<this.level.records.length)return;
  if(puzzle.signal&&!task){this.startYardAction('yardSwitch',i);return}
  this.resolveChallengeChoice(i);
 }
 resolveChallengeChoice(i){
  const puzzle=this.level.challenge,task=this.activeReplay,s=this.challengeState;
  let result=task?applyReplay(task,i):puzzle.act(s,i,this.elapsed);
  if(result==='won'&&task){
   s.replayDone=true;
   if(puzzle.drawers){s.open=true;result='unlocked'}
   if(puzzle.crateStations)s.sent=s.preparedCrate;
  }else if(result==='won'&&this.level.records&&s.replay){
   s.dispatchReady=true;
   if(puzzle.crateStations){s.preparedCrate=s.sent;s.sent=-1}
   const source=puzzle.crateStations?'A caixa está na temperatura pedida. Você abriu a tampa para preparar o transporte.':
    puzzle.carts?'A gaveta certa cedeu. Lá dentro você encontrou o último obstáculo entre suas mãos e a chave.':
    'Os trilhos ficaram travados na rota pedida. O posto de destino respondeu pelo rádio.';
   this.events.push('key');this.reading={kind:'sheet',title:s.replay.title,body:source+'\n\n'+s.replay.instruction};
   return;
  }
  if(puzzle.drawers&&!result)this.events.push('safeTick');
  if(result==='lever'){
   this.mechanism=null;this.events.push('key');
   this.message='Entrada marcada. Na vagoneta de manutenção, gire a roda do freio para segurar o vagão antes de montar a saída.';this.messageUntil=this.elapsed+8;
  }else if(result==='unlocked'){
   this.mechanism=null;
   this.pulse(this.level.station.x,this.level.station.y,184,'metal','safeOpen');
   this.message='O cofre abriu.';this.messageUntil=this.elapsed+5;
  }else if(result==='won'){
   this.mechanism=null;this.events.push('key');
   if(this.level.challenge.carts){
    this.challengeState.keyDrawerOpen=true;this.message='Tem uma chave dentro da gaveta.';
   }else if(this.inquiry){
    this.inquiry.step=3;this.message=this.level.investigation.solved;
    const handoffs={3:'Resposta da cabine: “Recebido. Confirme no interfone junto à porta. Depois siga para a Oficina: o portão de lá precisa de conserto.”',4:['Os pesos separados equilibram o suporte. Leve o contrapeso ao motor.','O visor marcou 12 kg com a caixa no prato. É o peso gravado na placa. Leve a caixa ao motor.','Você separou o peso rachado. Leve a caixa com os pesos inteiros ao motor.','Os dois suportes ficaram equilibrados. Leve o par montado ao motor.'][s.file],6:'O painel alimentou o portão. O botão perto do cano agora pode liberar a passagem.',7:'A muda está pronta para a leitura. Encaixe o vaso no sensor da parede para liberar a saída.',8:'O painel validou o bilhete. Apresente-o na catraca amarela para liberar o embarque.'};
    this.reading={kind:'observation',title:this.level.challenge.title,body:handoffs[this.level.number]};
    const radius=this.level.investigation.noiseRadius;
    if(radius>0)this.pulse(this.level.station.x,this.level.station.y,radius,'metal');
   }
   else if(puzzle.berths){s.packedCrate=s.sent;s.sent=-1;s.readyToShip=true;this.message='Caixa fechada. Releia o destino no pedido e opere o guincho do barco ou a vagoneta dos trilhos.'}
   else if(puzzle.signal){s.routeSet=true;s.signalAt=null;this.message='Desvios travados. Vá ao semáforo e peça passagem ao guarda.'}
   else{this.powered=true;this.message='Passagem liberada. Alcance a saída!'}
   this.messageUntil=this.elapsed+6;
  }else if(result==='error'){
   if(puzzle.signal&&!task){
    this.message=s.entered===1&&s.clamped?
     'Essa não é a saída. A entrada continua marcada e o freio está travado. Confira o mapa e tente outra alavanca.':
     'Essa não é a entrada. Confira no mapa por onde o trem chega e tente outra alavanca.';
    this.messageUntil=this.elapsed+6;
   }
   this.pulse(this.player.x,this.player.y,210,'metal',puzzle.drawers?'safeReject':'metal');this.noise=.7;this.missUntil=this.elapsed+1.25;
  }
  return result;
 }
 switchFuse(i){
   const a=this.alarm;
   if(a.kind==='measure'){
    if(a.tested!==7){a.tested|=1<<i;return}
    if(i!==a.fault){this.missUntil=this.elapsed+1.2;return}
   }else if(a.kind==='select'||a.kind==='coupled'){
    a.mask^=a.kind==='coupled'?[3,6,4][i]:1<<i;
    if(a.mask!==a.goal)return;
   }else{
    if(i!==a.order[a.entered]){
     a.entered=0;this.missUntil=this.elapsed+1.2;this.pulse(this.player.x,this.player.y,135,'metal');return;
    }
    this.missUntil=0;
    if(++a.entered!==3)return;
   }
    a.active=false;this.mechanism=null;this.events.push('key');
    this.message='Alarme desligado. '+(this.powered?'Alcance a saída.':'Continue procurando as pistas.');
    this.messageUntil=this.elapsed+4;
 }
 startYardAction(kind,index){
  const slot=kind==='yardSwitch'?(index-this.challengeState.shift+3)%3:null;
  const spot=kind==='yardBrake'?{x:1303,y:720}:{x:yardPivots[slot].x+77,y:497};
  if(!this.visible(this.player,spot,FOOT_RADIUS)){
   this.mechanism=null;this.message=kind==='yardBrake'?'Dê a volta até o lado direito da vagoneta para alcançar o freio.':'Dê a volta na armação para alcançar os cabos por trás.';this.messageUntil=this.elapsed+3;return;
  }
  this.player.crouched=false;
  const wasSet=kind==='yardSwitch'&&this.challengeState.entered===1&&index===this.challengeState.answer[0];
  this.service={kind,index,spot,slot,age:0,aligned:false,contact:false,wasSet,rejected:false};
  this.mechanism=null;
 }
 startService(kind,index){
  const p=this.player,trap=this.level.trap;
  const spots=kind==='card'?[1,-1].map(side=>({
   x:trap.holder.x+side*(15+26*PLAYER_SCALE),y:trap.holder.y-10+38*PLAYER_SCALE,side
  })):[{...trap.panel,side:1}];
  spots.sort((a,b)=>dist(p,a)-dist(p,b));
  const spot=spots.find(s=>this.visible(p,s,FOOT_RADIUS));
  if(!spot){this.message='Aproxime-se pela frente do transformador.';this.messageUntil=this.elapsed+2;return}
  this.service={kind,index,spot,age:0,aligned:false,contact:false};
 }
 stepService(dt){
  const a=this.service,p=this.player,spot=a.spot,d=dist(p,spot);
  if(!a.aligned&&d>1){
   const step=Math.min(d,dt*(p.crouched?64:107)),dx=spot.x-p.x,dy=spot.y-p.y;
   this.slide(p,dx*step/d,dy*step/d);p.moving=true;
   facePlayerTravel(p,dx,dy);
   return;
  }
  if(a.kind==='yardSwitch'||a.kind==='yardBrake'){
   if(p.low>.03){a.aligned=true;return}
   if(!a.aligned||a.age===0)a.fromDir=p.dir;
   a.aligned=true;a.age+=dt;
   if(a.age>=.15){p.face=-1;p.dir='side'}
   const latch=a.kind==='yardBrake'?2.70:1.68;
   if(!a.contact&&a.age>=latch){
    a.contact=true;
    if(a.kind==='yardBrake'){
     this.challengeState.clamped=true;this.events.push('key');
     this.message='Freio travado. Volte às alavancas para marcar a saída.';this.messageUntil=this.elapsed+8;
    }else{
     a.rejected=this.resolveChallengeChoice(a.index)==='error';
     if(this.reading){this.service=null;return}
    }
   }
   if(a.age>=latch+.48)this.service=null;
   return;
  }
  a.aligned=true;p.face=-spot.side;p.dir='side';
  if(a.age===0&&p.low>.08)return;
  a.age+=dt;
  if(!a.contact&&a.age>=.53){
   a.contact=true;
   if(a.kind==='fuse')this.switchFuse(a.index);
   else{this.alarm.hasTag=true;this.events.push('key')}
  }
  if(a.age>=1.12){
   this.service=null;
   if(a.kind==='card')this.reading={kind:'index',title:'Ficha das chaves',body:'Cada cor identifica uma chave do segundo transformador. Compare estes valores com o que o painel do alarme pede.',voltages:this.level.trap.symbols.map((name,i)=>[name,this.level.trap.voltage(this.alarmOrder,i)+' V'])};
  }
 }
 // Bit positions follow clockwise ports: north, east, south, west.
 circuitPath(){
  const ports=this.turns.map(turn=>[3,6,12,9][turn]);
  const lit=[];
  let tile=0,entry=3;
  while(ports[tile]&(1<<entry)){
   if(lit.includes(tile))break;
   lit.push(tile);
   const out=[0,1,2,3].find(dir=>dir!==entry&&(ports[tile]&(1<<dir)));
   if(tile===1&&out===1)return {lit,complete:true};
   const x=tile%2+[0,1,0,-1][out],y=Math.floor(tile/2)+[-1,0,1,0][out];
   if(x<0||x>1||y<0||y>1)break;
   tile=y*2+x;entry=(out+2)%4;
  }
  return {lit,complete:false};
 }
 rotateTile(i){
  if(this.mechanism!=='circuit'||this.nearbyMechanism!=='circuit'||!Number.isInteger(i)||i<0||i>3)return;
  this.turns[i]=(this.turns[i]+1)%4;
  if(this.circuitPath().complete){this.powered=true;this.mechanism=null;this.events.push('key');this.message='A corrente chegou ao motor. A doca está liberada.';this.messageUntil=this.elapsed+5}
 }
 get flashlightActionReady(){
  return this.outcome==='play'&&!this.reading&&!this.grip&&!this.mechanism&&!this.service&&!this.canAction;
 }
 get flashlight(){
  if(!this.lampView){
   const owner=this;
   this.lampView=Object.freeze({
    get failed(){return owner.lampClock.failed},
    get flickering(){return !this.failed&&owner.lampClock.blinkLeft>0&&owner.flashlightActionReady},
    get lit(){return !this.failed&&!this.flickering}
   });
  }
  return this.lampView;
 }
 resetFlashlight(){
  const lamp=this.lampClock={seed:Math.floor(Math.random()*4294967296),time:0,next:0,blinkLeft:0,
   failAfter:90,failed:false,failedOnce:false};
  lamp.next=nextLampBlink(lamp);
 }
 failFlashlight(){
  const lamp=this.lampClock;
  if(!this.flashlightActionReady||lamp.failed)return false;
  lamp.failed=true;lamp.failedOnce=true;lamp.blinkLeft=0;
  return true;
 }
 repairFlashlight(){
  const lamp=this.lampClock;
  if(!this.flashlightActionReady||!lamp.failed)return false;
  lamp.failed=false;lamp.blinkLeft=0;lamp.next=lamp.time+nextLampBlink(lamp);lamp.failAfter=lamp.time+90;
  this.noise=Math.max(this.noise,.25);
  this.pulse(this.player.x,this.player.y,LAMP_TAP_RADIUS,'lampTap');
  return true;
 }
 tickFlashlight(dt){
  const lamp=this.lampClock;
  if(!this.flashlightActionReady){lamp.blinkLeft=0;return}
  if(lamp.failed)return;
  lamp.time+=dt;
  if(lamp.blinkLeft>0){lamp.blinkLeft=Math.max(0,lamp.blinkLeft-dt);return}
  if(lamp.time<lamp.next)return;
  // In the first room, reserve the first sustained outage for an explicit call.
  if(lamp.time>=lamp.failAfter&&(this.level.number!==1||lamp.failedOnce)&&lampRandom(lamp)<.12){
   this.failFlashlight();return;
  }
  lamp.blinkLeft=.10+lampRandom(lamp)*.11;
  lamp.next=lamp.time+nextLampBlink(lamp);
 }
 reset(){
  this.alarm=null;this.service=null;
  if(this.level.trap){
   this.alarmOrder=[0,1,2];
   for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[this.alarmOrder[i],this.alarmOrder[j]]=[this.alarmOrder[j],this.alarmOrder[i]]}
  }
  this.reading=null;this.collectedPapers=[];this.photoIndex=0;this.skippedPhotos=0;
  this.inquiry=this.level.investigation?{step:0,variant:Math.floor(Math.random()*this.level.investigation.choices.length)}:null;
  this.challengeState=this.level.challenge?.create();
  if(this.level.number>2)setRoomCase(this.level,this.challengeState,this.inquiry,campaign.deal(this.level.number));
  this.grabs=0;this.clockElapsed=0;this.nextRoomWake=ROOM_WAKE_TIME;this.hasClue=false;
  this.message='';this.messageUntil=0;
  this.hasFlare=true;this.flareFlash=null;this.whistleReady=0;
  this.pins=0;this.lockStarted=0;this.missUntil=0;this.mechanism=null;
  this.turns=[1,0,3,2];this.powered=false;this.hasKey=false;this.door=0;this.player={x:this.level.spawn[0],y:this.level.spawn[1],face:1,dir:'side',stride:.25,walkAmount:0,runAmount:0,moveVX:0,moveVY:0,rise:null,takeoff:0,descent:null,moving:false,grace:0,crouched:false,low:0,crawlStride:0,crawlBlend:0,crawlContacts:null,crawlHeading:null};
  this.zombies=this.level.beds.map(([x,y,face],id)=>({id,x,y,face,scale:zombieScale(id),pose:fallenPose(id),phase:'sleep',suspicion:0,age:0,ever:false,steps:0,delay:0,goal:null,pathTime:0,trail:'idle',lastSeen:null,walking:false,lookX:face,lookY:0}));
  if(this.level.patrol){
   const [start]=this.level.patrol;
   this.zombies.push({id:this.zombies.length,x:start.x,y:start.y,face:1,lookX:1,lookY:0,scale:ZOMBIE_SCALE*.94,
    pose:0,phase:'awake',age:0,ever:true,steps:0,goal:null,pathTime:0,trail:'idle',lastSeen:null,
    walking:false,route:this.level.patrol,stop:0,rest:1.8});
  }
  this.canAction=null;this.heldCan=null;this.cans=this.level.cans.map(([x,y],i)=>({
   x,y,kind:i%2?'bottle':'can',angle:[.32,-.54,-.28,.67][i%4],rolling:0,lastKicker:null
  }));
  this.pulses=[];this.grip=null;this.elapsed=0;this.outcome='play';this.stepTime=0;this.noise=0;this.events=[];
  this.resetFlashlight();
 }
 wake(z,delay=0){
  if(z.phase!=='sleep')return;
  z.suspicion=0;z.phase='stir';z.age=0;z.delay=delay;z.fromAnkle=false;z.ever=true;
 }
 tickRoomClock(seconds){
  this.clockElapsed+=seconds;
  if(this.clockElapsed<this.nextRoomWake)return;
  const sleepers=this.zombies.filter(z=>z.phase==='sleep');
  if(!sleepers.length){this.nextRoomWake=Infinity;return}
  // Give someone reading a clue a chance to see the danger coming.
  const distant=sleepers.filter(z=>dist(this.player,z)>300);
  const pool=distant.length?distant:sleepers;
  const z=pool[Math.floor(Math.random()*pool.length)];
  z.quietRise=true;
  this.wake(z);
  const minutesOver=Math.floor((this.clockElapsed-ROOM_WAKE_TIME)/60);
  const interval=Math.max(12,25-minutesOver*5);
  this.nextRoomWake=this.clockElapsed+interval;
 }
 noticeFootsteps(z,dt,travel,range,weight){
  const p=this.player;
  if(travel>0){
   const proximity=1-sleeperDistance(p,z,range)/range;
   if(proximity>.001&&this.visible(p,z,2)){
    z.suspicion=Math.min(1,z.suspicion+travel/107*weight*proximity);
    if(z.suspicion>=1){z.heard={x:p.x,y:p.y};this.wake(z)}
    return;
   }
  }
  z.suspicion=Math.max(0,z.suspicion-dt*.48);
 }
 pivotStep(z,dt){
  const turn=z.turn;
  const x=z.x,y=z.y;
  turn.age=Math.min(turn.duration,turn.age+dt);
  // Set the foot, rotate over it, then let the first push carry the body away.
  const u=Math.max(0,Math.min(1,(turn.age-.09)/(turn.duration-.14)));
  z.bodyAngle=turn.start+turn.delta*u*u*(3-2*u);
  const offset=plantedBoot(z.bodyAngle,z.steps,z.scale);
  this.slide(z,turn.foot.x-offset.x-z.x,turn.foot.y-offset.y-z.y);
  this.keepPassingSpace(z,x,y);
  this.look(z,Math.cos(z.bodyAngle),Math.sin(z.bodyAngle));
  if(turn.age>=turn.duration){z.turn=null;z.nextPivot=this.elapsed+.32}
 }
 followLead(z,kind,point){
  z.trail=kind;z.goal={x:point.x,y:point.y};z.way=null;z.pathTime=0;z.stuck=0;
  z.passing=null;z.flank=null;
 }
 passingHeading(z,heading,speed){
  // Recheck often enough to react to a turn, but hold a line between decisions.
  if(z.passing&&this.elapsed<z.passing.until&&Math.abs(angleDelta(z.passing.course,heading))<.4)return z.passing.heading;
  const near=this.zombies.filter(other=>standingNeighbor(z,other)&&dist(z,other)<230);
  let best=heading;
  if(near.length){
   best=null;
   let bestCost=Infinity;
   for(const offset of passingAngles){
    const angle=heading+offset,ux=Math.cos(angle),uy=Math.sin(angle);
    const probe=Math.min(52,dist(z,z.way));
    if(!this.visible(z,{x:z.x+probe*ux,y:z.y+probe*uy},FOOT_RADIUS))continue;
    let cost=Math.abs(offset)+.30*Math.abs(angleDelta(z.bodyAngle??heading,angle));
    // The same right-hand preference sends oncoming walkers to opposite sides.
    if(offset<0)cost+=.08;
    for(const other of near){
     const dx=other.x-z.x,dy=other.y-z.y,otherSpeed=other.phase==='awake'&&other.goal&&!other.turn?other.speed||0:0;
     const vx=ux*speed-other.lookX*otherSpeed,vy=uy*speed-other.lookY*otherSpeed;
     const t=Math.max(0,Math.min(2.1,(dx*vx+dy*vy)/(vx*vx+vy*vy||1)));
     if(!t)continue;
     const gap=Math.hypot(dx-vx*t,dy-vy*t),room=20*(z.scale+other.scale);
     cost+=8*Math.max(0,1-gap/room);
    }
    if(cost<bestCost){bestCost=cost;best=angle}
   }
   // Yield briefly when every available step would crowd another walker.
   if(bestCost>4.5)best=null;
  }
  z.passing={course:heading,heading:best,until:this.elapsed+.18};
  return best;
 }
 approachPlayer(z){
  const p=this.player;
  if(dist(z,p)>220)return p;
  // The closest pursuer with a clear approach goes for the coat. The others
  // approach its flanks, leaving enough room for the standing grab animation.
  const range=dist(z,p);
  const second=this.grip||this.zombies.some(other=>{
   if(other===z)return false;
   if(other.phase==='strike')return true;
   if(other.phase!=='awake'||other.trail!=='chase')return false;
   const d=dist(other,p);
   return (d<range-1||(Math.abs(d-range)<=1&&other.id<z.id))&&this.visible(other,p,FOOT_RADIUS);
  });
  if(!second){z.flank=null;return p}
  if(z.flank&&this.elapsed<z.flank.until&&dist(p,z.flank.origin)<24)return z.flank.spot;
  const angle=Math.atan2(z.y-p.y,z.x-p.x),radius=105;
  let best=null,bestCost=Infinity;
  for(const offset of [0,.65,-.65,1.3,-1.3,2,-2,Math.PI]){
   const a=angle+offset,spot={x:p.x+radius*Math.cos(a),y:p.y+radius*Math.sin(a)};
   if(!this.visible(p,spot,FOOT_RADIUS))continue;
   let cost=dist(z,spot);
   for(const other of this.zombies){
    if(standingNeighbor(z,other))cost+=2*Math.max(0,78-dist(other,spot));
   }
   if(cost<bestCost){bestCost=cost;best=spot}
  }
  const spot=best??{x:z.x,y:z.y};
  z.flank={spot,origin:{x:p.x,y:p.y},until:this.elapsed+.3};
  return spot;
 }
 keepPassingSpace(z,oldX,oldY){
  // Test the actual wall-constrained step, including movement around a planted boot.
  for(const other of this.zombies){
   if(!standingNeighbor(z,other))continue;
   const clearance=13*(z.scale+other.scale),before=Math.hypot(oldX-other.x,oldY-other.y);
   if(dist(z,other)+.00001<Math.min(before,clearance)){z.x=oldX;z.y=oldY;return}
  }
 }
 chooseWanderGoal(z){
  const heading=Math.atan2(z.lookY,z.lookX)+(Math.random()-.5)*2.6;
  const stride=125+Math.random()*100;
  let fallback=null;
  // Try several clear corridors, then shorter steps for tight corners.
  for(const length of [stride,72,30]){
   for(let i=0;i<8;i++){
    const angle=heading+i*Math.PI*.75;
    const goal={x:z.x+Math.cos(angle)*length,y:z.y+Math.sin(angle)*length};
    if(!this.visible(z,goal,FOOT_RADIUS))continue;
    fallback??=goal;
    // Prefer an empty aisle to walking across another body or into a crowd.
    const crowded=this.zombies.some(other=>{
     if(other===z||other.phase==='down')return false;
     const dx=other.x-z.x,dy=other.y-z.y-(other.phase==='sleep'?14*other.scale:0);
     const along=dx*Math.cos(angle)+dy*Math.sin(angle);
     return along>0&&along<length+18&&Math.abs(dy*Math.cos(angle)-dx*Math.sin(angle))<26*other.scale;
    });
    if(!crowded)return goal;
   }
  }
  return fallback;
 }
 startScan(z){
  if(z.trail!=='sweep'){z.searchCenter={...z.goal};z.probes=0}
  z.trail='scan';z.goal=null;z.way=null;z.scanTime=0;z.scanAngle=Math.atan2(z.lookY,z.lookX);
 }
 searchStep(z,dt){
  z.scanTime+=dt;
  const turn=z.scanAngle+1.22*Math.sin(z.scanTime*4.3);
  this.look(z,Math.cos(turn),Math.sin(turn));
  if(z.scanTime<1.45)return;
  if(z.probes<3){
   const angle=z.id*2.4+z.probes*2.1,radius=72+z.probes*22;
   z.probes++;
   for(let i=0;i<8;i++){
    const a=angle+i*Math.PI/4,point={x:z.searchCenter.x+Math.cos(a)*radius,y:z.searchCenter.y+Math.sin(a)*radius};
    if(dist(z,point)>32&&this.openTile(point.x,point.y)&&this.nextWaypoint(z,point)!==z){
     this.followLead(z,'sweep',point);return;
    }
   }
   z.scanTime=0;return;
  }
  z.trail='idle';z.searchCenter=null;
 }
 pulse(x,y,r,kind,sound=kind){
  const wave={x,y,r,t:0,kind,hit:new Set()};
  this.pulses.push(wave);if(sound)this.events.push(sound);return wave;
 }
 triggerAlarm(){
  const trap=this.level.trap,order=this.alarmOrder;
  const hint=trap.clue(order);
  const printed=trap.fuses?order:[...order].reverse(),v=this.challengeState.file;
  const rules=trap.fuses?['Suba a tensão em cada passo.','A linha reserva precisa de 40 V. Ligue as chaves que, somadas, dão essa tensão.',
   'Meça as três linhas e compare com a ficha da máquina. Depois toque na linha que perdeu tensão para passar à reserva.',
   'Deixe acesa só a luz da maior tensão da ficha. A chave azul também muda a luz amarela. A amarela também muda a verde.']:
   ['Siga as marcas a partir da esquerda.','Só os dois contatos das pontas da chapa devem ficar acesos. Cada botão liga ou desliga um contato.',
    'Os contatos devem dar 1, 2 e 3 pulsos na ordem gravada na chapa. Meça os três e depois toque no contato que perdeu um pulso para passar à reserva.',
    'Deixe acesa só a primeira marca da chapa. O botão do triângulo também muda a luz do círculo. O do círculo também muda a da cruz.'];
  const fault=Math.floor(Math.random()*3);
  const readings=trap.symbols.map((_,i)=>(printed.indexOf(i)+1-(fault===i?1:0))*(trap.fuses?10:1));
  this.alarm={active:true,remaining:60,hasTag:false,entered:0,order:printed,hint,rule:rules[v],
   kind:['sequence','select','measure','coupled'][v],fault,readings,tested:0,mask:v===3?7:0,
   goal:v===3?1<<printed[trap.fuses?2:0]:(1<<printed[0])|(1<<printed[2])};
  this.mechanism=null;this.missUntil=0;this.messageUntil=this.elapsed+4;
  this.message='Você pisou numa placa oculta. A saída entrou em bloqueio!';
  this.alarmSignal();
 }
 alarmSignal(){
  const t=this.level.trap,source=t.fuses?t.fuses[1]:t.plate;
  this.pulse(source.x,source.y,t.fuses?108:195,'alarm');
 }
 grab(z,escapeHeld=false){
  const p=this.player;
  if(this.grip||p.grace>0)return;
  this.grabs++;this.service=null;this.canAction=null;this.mechanism=null;this.grip={z,age:0,progress:0,motion:0,awaitRelease:Boolean(escapeHeld),prone:z.phase==='sleep'||z.phase==='stir'};
  z.turn=null;z.speed=0;z.phase='hold';z.age=0;z.ever=true;z.face=p.x<z.x?-1:1;
  this.grip.alignment=this.grip.prone?this.ankleAlignment(z):this.coatAlignment(z);
  this.pulse(z.x,z.y,111,this.grip.prone?'grip':'clutch','grip');
 }
 ankleAlignment(z){
  // In the pharmacy's narrow aisles, the normal shares can straddle the one
  // slot that fits both feet. Try an intermediate share before leaving them apart.
  const narrowShares=this.level===pharmacy?[.625]:[];
  return this.gripAlignment(z,34*z.scale+13*PLAYER_SCALE,2*z.scale,narrowShares);
 }
 coatAlignment(z){
  // Offsets to the two wrists in the standing contact cels.
  return this.gripAlignment(z,31*z.scale+9*PLAYER_SCALE,34*PLAYER_SCALE-40*z.scale);
 }
 gripAlignment(z,separation,depth,fallbackShares=[]){
  const p=this.player,fromP={x:p.x,y:p.y},fromZ={x:z.x,y:z.y};
  for(const shares of [[.48,.24,.75,0,1],fallbackShares]){
   for(const face of [z.face,-z.face])for(const share of shares){
    const dx=p.x-z.x-face*separation,dy=p.y-z.y-depth;
    const endZ={x:z.x+share*dx,y:z.y+share*dy};
    const endP={x:endZ.x+face*separation,y:endZ.y+depth};
    if(this.visible(z,endZ,FOOT_RADIUS)&&this.visible(p,endP,FOOT_RADIUS)&&this.visible(endZ,endP,2)
     &&!this.zombies.some(other=>standingNeighbor(z,other)&&dist(endZ,other)<13*(z.scale+other.scale))){
     z.face=face;return {fromZ,fromP,endZ,endP};
    }
   }
  }
  return null;
 }
 release(){
  const g=this.grip,p=this.player;
  if(g.prone){g.z.phase='stir';g.z.age=.39;g.z.delay=.24;g.z.fromAnkle=true}
  else{
   g.z.phase='recoil';g.z.age=0;g.z.speed=0;g.z.walking=false;
   g.z.recoilX=g.z.x;
   const landing={x:g.z.x,y:g.z.y};
   this.slide(landing,-g.z.face*20*g.z.scale,0);
   g.z.recoilRoom=Math.abs(landing.x-g.z.x);
   p.shoveFinish={face:g.z.face,age:0};
   p.face=-g.z.face;p.dir='side';
  }
  p.grace=2.5;this.grip=null;this.pulse(p.x,p.y,125,'kick');
 }
 counterattack(){
  if(!this.grip||!this.hasFlare||this.outcome!=='play')return false;
  const {z,prone}=this.grip,p=this.player;
  this.hasFlare=false;this.grip=null;
  z.phase='down';z.age=0;z.fellProne=prone;z.goal=null;
  p.grace=2.5;p.face=-z.face;p.dir='side';
  this.flareFlash={age:0,face:p.face,prone,x:z.x,y:z.y,z};
  this.noise=1.3;this.pulse(z.x,z.y,310,'flare');
  this.message='O estampido ecoou. Saia de perto!';this.messageUntil=this.elapsed+2.4;
  return true;
 }
 tick(dt,input,clockDt=dt){
  if(this.outcome!=='play'||this.reading)return;
  if(this.alarm?.active){
   const a=this.alarm,previous=a.remaining;a.remaining=Math.max(0,previous-clockDt);
   if(!a.remaining){this.service=null;this.outcome='lockdown';this.mechanism=null;return}
   if(Math.ceil(previous/5)!==Math.ceil(a.remaining/5)){
    this.alarmSignal();
   }
  }
  if(this.level.challenge)this.tickRoomClock(clockDt);
  const wasMasked=this.masked;this.elapsed+=dt;
  if(this.flareFlash){this.flareFlash.age+=dt;if(this.flareFlash.age>=.78)this.flareFlash=null}
  if(!wasMasked&&this.masked)this.events.push('motor');
  const p=this.player;p.grace=Math.max(0,p.grace-dt);this.noise=Math.max(0,this.noise-dt);
  let dx=input.x||0,dy=input.y||0,len=Math.hypot(dx,dy);
  if(len>1){dx/=len;dy/=len}
  if(this.grip||this.canAction||this.service||this.mechanism){p.descent=null;p.rise=null;p.takeoff=0}
  const rise=p.rise;
  const descent=p.descent;
  let remainingBrake=0;
  if(rise){
   // A held touch direction means get moving. Play every phase faster, but only
   // release the character to move after the boots are planted in the last cel.
   const riseStep=dt*(!p.crouched&&input.touchMove&&len>.09?1.45:1);
   rise.age=Math.max(0,Math.min(RISE_END,rise.age+(p.crouched?-riseStep:riseStep)));
   if(rise.age>=RISE_RELEASE&&rise.launch===null){
    const ahead=p.dir==='side'?dx*p.face:p.dir==='front'?dy:-dy;
    rise.launch=Boolean(input.run&&ahead>.1&&this.openTile(p.x+dx*4,p.y+dy*4));
   }
   if(riseStep>dt)rise.quickTouch=true;
   if(rise.quickTouch&&rise.age>=RISE_END&&rise.launch){
    // The button or direction may have changed after the launch pose was chosen.
    const ahead=p.dir==='side'?dx*p.face:p.dir==='front'?dy:-dy;
    rise.takeoffAllowed=Boolean(input.run&&ahead>.1&&this.openTile(p.x+dx*4,p.y+dy*4));
   }
   if(rise.age<RISE_RELEASE)rise.launch=null;
   if(!rise.contacts&&rise.age<=RISE_GATHER){
    plantAfterRun(p);rise.contacts=p.crawlContacts.map(c=>({...c}));rise.stride=0;
   }
   if(rise.contacts&&rise.age<=RISE_GATHER+riseStep)gatherForRise(p,rise);
   p.low=1-Math.min(1,Math.max(0,(rise.age-RISE_BOOT)/(RISE_END-RISE_BOOT)));
   dx=0;dy=0;len=0;
  }else if(descent){
   const old=descent.age;
   descent.age=Math.min(RUN_BRAKE_TIME+LOWERING_TIME,Math.max(RUN_BRAKE_TIME*(p.crouched?0:1),old+(p.crouched?dt:-dt)));
   const last=Math.max(0,1-old/RUN_BRAKE_TIME);
   remainingBrake=Math.max(0,1-descent.age/RUN_BRAKE_TIME);
   // Integral of linearly decreasing velocity over this collision step.
   const fraction=dt>0?RUN_BRAKE_TIME*(last*last-remainingBrake*remainingBrake)/(2*dt):0;
   dx=descent.vx*fraction/208;dy=descent.vy*fraction/208;len=Math.hypot(dx,dy);
   p.low=Math.max(0,(descent.age-RUN_BRAKE_TIME)/LOWERING_TIME);
  }else{
   const desired=p.crouched&&!this.grip&&!this.canAction&&!this.service?.aligned?1:0;
   p.low+=Math.sign(desired-p.low)*Math.min(Math.abs(desired-p.low),dt*4);
  }
  if(p.shoveFinish){
   p.shoveFinish.age+=dt;
   if(len>.09||p.crouched||this.canAction||this.grip||p.shoveFinish.age>.24)p.shoveFinish=null;
  }
  if(!descent&&!rise&&!this.grip&&!this.canAction&&!this.service&&!this.mechanism&&p.crouched&&p.low<1&&Math.abs(dy)>Math.abs(dx)*1.48){
   this.faceCrawling(p,dx,dy);dx=0;dy=0;len=0;
  }
  const lowSteps=rise?p.low>=.65:p.crouched&&(!descent||p.low>=.65);
  const running=descent?len>0:input.run&&!p.crouched&&!rise;
  let thrust=1;
  if(p.takeoff>0){
   if(!running||len<=.09)p.takeoff=0;
   else{
    const before=p.takeoff;p.takeoff=Math.max(0,before-dt);
    thrust=1-(before*before-p.takeoff*p.takeoff)/(2*TAKEOFF_TIME*dt);
   }
  }
  const startX=p.x,startY=p.y;
  p.moving=false;
  if(this.grip){
   const g=this.grip;g.age+=dt;
   if(!input.act)g.awaitRelease=false;
   const struggling=input.act&&!g.awaitRelease;
   g.motion+=dt*(struggling?19:12);
   if(g.alignment&&g.age-dt<.28){
    const a=g.alignment,t=Math.min(1,g.age/.28),ease=t*t*(3-2*t);
    for(const [actor,start,end] of [[p,a.fromP,a.endP],[g.z,a.fromZ,a.endZ]]){
     this.slide(actor,start.x+(end.x-start.x)*ease-actor.x,start.y+(end.y-start.y)*ease-actor.y);
    }
   }
   if(struggling)g.progress+=dt;
   // Lean in while placing the palms, then brace on the planted rear boot.
   if(!g.prone&&struggling&&g.progress>.30&&g.progress<.53){
    this.slide(p,-g.z.face*dt*42,0);
   }
   if(g.progress>=.72)this.release();
   else if(g.age>=3.7){this.outcome='lost';return}
  }else if(this.service){
   this.stepService(dt);
  }else if(this.canAction){
   this.advanceCanAction(dt);
  }else if(len>(descent?0:.09)){
   const lowBody=p.crouched||p.low>.3;
   if(lowBody)this.faceCrawling(p,dx,dy);
   const speed=descent?208:p.crouched?64:running?208:107,ox=p.x,oy=p.y;this.slide(p,dx*speed*dt*thrust,dy*speed*dt*thrust);
   p.moving=Math.hypot(p.x-ox,p.y-oy)>.0001;
   if(p.moving){
    if(lowBody)this.faceCrawling(p,p.x-ox,p.y-oy);
    else facePlayerTravel(p,p.x-ox,p.y-oy);
    this.stepTime-=dt;if(this.stepTime<=0){this.stepTime=lowSteps?.82:running?.36:.54;
     const metal=this.level.grates?.some(rect=>inside(p,rect));
     const footfall=lowSteps?'crawl':metal?'grate':running?'run':'walk';
     if(!this.masked&&(running||metal&&!lowSteps)){
      this.pulse(p.x,p.y,metal?165:108,metal?'metal':'run',footfall).footstep=true;this.noise=.5;
     }else this.events.push(footfall)}
   }
  }
  const travel=p.moving?Math.hypot(p.x-startX,p.y-startY):0;
  p.moveVX=dt?(p.x-startX)/dt:0;p.moveVY=dt?(p.y-startY)/dt:0;
  if(rise){
   p.runAmount=0;p.walkAmount=0;
  }else if(descent){
   p.walkAmount=descent.walk*remainingBrake;p.runAmount=descent.run*remainingBrake;
   p.stride=(p.stride+travel/(PLAYER_STRIDE+(RUN_STRIDE-PLAYER_STRIDE)*p.runAmount))%1;
  }else if(p.crouched||this.grip||this.service?.aligned||this.canAction?.aligned){
   p.walkAmount=0;p.runAmount=0;p.stride=.25;

  }else if(travel>.0001){
   p.walkAmount=Math.min(1,p.walkAmount+dt/.15);
   const sprinting=running&&!this.service&&!this.canAction;
   // Ease into a sprint as the analog stick opens up, keeping the same support foot.
   const effort=sprinting&&thrust<1?1:sprinting?Math.min(1,Math.max(0,(travel/dt-75)/100)):0;
   p.runAmount+=Math.sign(effort-p.runAmount)*Math.min(Math.abs(effort-p.runAmount),dt/.14);
   const stride=PLAYER_STRIDE+(RUN_STRIDE-PLAYER_STRIDE)*p.runAmount;
   p.stride=(p.stride+travel/stride)%1;
  }else{
   // Gather the feet from their current positions when the stick is released.
   p.walkAmount=Math.max(0,p.walkAmount-dt/.16);
   p.runAmount=Math.max(0,p.runAmount-dt/.12);
   if(p.walkAmount===0)p.stride=.25;
  }
  if(p.crouched&&!rise&&!descent&&!this.grip&&!this.canAction&&!this.service?.aligned){
   if(p.dir!=='side'&&p.low>=1&&p.crawlHeading!==p.dir)plantAfterRun(p);
   if(travel>.0001&&(p.dir==='side'||p.low>=1))advanceCrawl(p,p.x-startX,p.y-startY);
   else if(p.crawlContacts)for(const contact of p.crawlContacts)contact.lift=Math.max(0,contact.lift-dt*12);
  }else if(!rise)p.crawlContacts=null;
  const crawl=p.crawlContacts?1:0;
  p.crawlBlend+=Math.sign(crawl-p.crawlBlend)*Math.min(Math.abs(crawl-p.crawlBlend),dt*5);
  if(!p.crawlBlend)p.crawlStride=0;
  if(rise&&p.crouched&&rise.age<=0){
   if(rise.contacts){
    p.crawlContacts=rise.contacts;p.crawlStride=rise.stride;p.low=1;p.crawlBlend=1;
   }else plantAfterRun(p);
   p.rise=null;
  }else if(rise&&!p.crouched&&rise.age>=RISE_END){
   p.rise=null;p.crawlContacts=null;p.crawlBlend=0;p.crawlStride=0;p.low=0;
   if(rise.launch&&rise.takeoffAllowed!==false){p.walkAmount=1;p.runAmount=1;p.stride=TAKEOFF_STRIDE;p.takeoff=TAKEOFF_TIME}
  }
  if(descent&&p.crouched&&descent.age>=RUN_BRAKE_TIME+LOWERING_TIME){
   plantAfterRun(p);p.descent=null;
  }else if(descent&&!p.crouched&&descent.age<=RUN_BRAKE_TIME)p.descent=null;
  if(this.level.trap&&!this.alarm){
   const plate=this.level.trap.plate;
   if(Math.abs(p.x-plate.x)<=22&&Math.abs(p.y-plate.y)<=14)this.triggerAlarm();
  }
  const grate=travel>0&&!lowSteps&&this.level.grates?.some(rect=>inside(p,rect));
  const noticeRange=grate?145:running?120:lowSteps?68:98;
  const noticeWeight=(lowSteps?.48:grate?1.50:1.04)*(this.masked?.18:1);
  for(const z of this.zombies){
   z.age+=dt;
   if(z.phase==='sleep'){
    if(onBody(p,z)&&this.visible(p,z,2)){if(!this.grip&&p.grace<=0)this.grab(z,input.act);else this.wake(z)}
    else this.noticeFootsteps(z,dt,travel,noticeRange,noticeWeight);
    continue;
   }
   if(z.phase==='hold'||z.phase==='down')continue;
   if(z.phase==='stir'){
    if(z.age<.34&&!this.grip&&p.grace<=0&&onBody(p,z)&&this.visible(p,z,2)){this.grab(z,input.act);continue}
    if(z.delay>0){z.delay-=dt;z.age-=dt;continue}
    if(z.age>=riseDuration){finishRise(z);this.followLead(z,'sound',z.heard??z);z.heard=null;if(!z.quietRise)this.pulse(z.x,z.y,126,'rise',null)}
    continue;
   }
   if(z.phase==='recoil'){
    const next=z.recoilX-z.face*z.scale*backstepOffset(z.age);
    this.slide(z,next-z.x,0);
    if(z.age>=.92){
     z.phase='awake';z.age=0;z.bodyAngle=z.face>0?0:Math.PI;z.steps=z.face>0 ? .5 : 0;
     this.look(z,z.face,0);z.way=null;z.pathTime=0;
    }
    continue;
   }
   if(z.phase==='strike'){
    if(z.age>=strikeWindup&&z.age<strikeEnd&&!this.grip&&p.grace<=0&&(p.x-z.x)*z.face>=-3*z.scale&&withinArmReach(z,p)&&this.visible(z,p))this.grab(z,input.act);
    else if(z.age>=strikeRecovery){z.phase='awake';z.age=0}
    continue;
   }
   const sees=this.seesPlayer(z),enteringChase=sees&&z.trail!=='chase';
   z.walking=false;
   if(sees){
    if(enteringChase)this.followLead(z,'chase',p);
    z.lastSeen={x:p.x,y:p.y};z.goal=this.approachPlayer(z);
   }else if(z.trail==='chase'){
    this.followLead(z,'lastSeen',z.lastSeen);
   }
   if(z.turn){this.pivotStep(z,dt);continue}
   const wandering=z.trail==='wander';
   if(!sees&&z.goal&&(dist(z,z.goal)<=5||z.stuck>2||(wandering&&this.elapsed>=z.wanderUntil))){
    if(z.trail==='patrol'){z.goal=null;z.trail='idle';z.rest=2.1}
    else if(wandering){z.goal=null;z.trail='idle';z.rest=.35+Math.random()*.9}
    else this.startScan(z);
   }
   if(z.trail==='scan')this.searchStep(z,dt);
   if(z.trail==='idle'){
    z.rest=(z.rest??0)-dt;
    if(z.rest<=0){
     if(z.route){z.stop=(z.stop+1)%z.route.length;this.followLead(z,'patrol',z.route[z.stop])}
     else{
      const goal=this.chooseWanderGoal(z);
      if(goal){
       this.followLead(z,'wander',goal);z.wanderSpeed=34+Math.random()*10;
       z.wanderUntil=this.elapsed+dist(z,goal)/z.wanderSpeed+2;
      }else z.rest=.5+Math.random()*.5;
     }
    }
   }
   if(z.goal&&dist(z,z.goal)>5){
    const oldX=z.x,oldY=z.y;
    z.pathTime-=dt;if(z.pathTime<=0||!z.way||dist(z,z.way)<5){z.way=this.nextWaypoint(z,z.goal);z.pathTime=.38}
    const direct=sees&&this.visible(z,z.goal,FOOT_RADIUS);
    if(direct)z.way=z.goal;
    const d=dist(z,z.way);
    const course=Math.atan2(z.way.y-z.y,z.way.x-z.x);
    const maxSpeed=sees?75:z.trail==='wander'?z.wanderSpeed:z.trail==='sweep'||z.trail==='patrol'?42:60;
    const heading=this.passingHeading(z,course,maxSpeed);
    if(d>1&&heading!==null){
     const current=z.bodyAngle??Math.atan2(z.lookY,z.lookX),delta=angleDelta(current,heading);
     const settling=z.justRose;z.justRose=false;
     if((sees||settling||z.trail==='wander')&&this.elapsed>=(z.nextPivot??0)&&Math.abs(delta)>((enteringChase||settling) ? .27 : 1.25)){
      const foot=plantedBoot(current,z.steps,z.scale);
      z.turn={start:current,delta,age:0,duration:.29+.24*Math.abs(delta),foot:{x:z.x+foot.x,y:z.y+foot.y}};
      z.speed=0;this.pivotStep(z,dt);continue;
     }
     const change=maxSpeed-(z.speed??0);
     z.speed=(z.speed??0)+Math.sign(change)*Math.min(Math.abs(change),dt*(change>0?155:240));
     const distance=Math.min(d,z.speed*dt);
     // Follow a moving target along a curve as it crosses the aisle.
     const bend=direct||z.trail==='wander'?current+Math.sign(delta)*Math.min(Math.abs(delta),4.5*dt):heading;
     this.slide(z,Math.cos(bend)*distance,Math.sin(bend)*distance);
     this.keepPassingSpace(z,oldX,oldY);
     this.look(z,z.x-oldX,z.y-oldY);
    }
    if(heading===null)z.speed=0;
    const moved=Math.hypot(z.x-oldX,z.y-oldY);
    z.walking=moved>dt*5;
    if(z.walking)advanceFootfall(z,z.x-oldX,z.y-oldY);
    z.stuck=z.walking?0:z.stuck+dt;
   }
   if(!z.walking){
    if(sees&&z.goal!==p)this.look(z,p.x-z.x,p.y-z.y);
    if(!z.goal||dist(z,z.goal)<=5){z.speed=0;z.bodyAngle=Math.atan2(z.lookY,z.lookX)}
    // Finish the current weight transfer at double support when coming to rest.
    const toRest=Math.round(z.steps*2)/2-z.steps;
    z.steps=(z.steps+Math.sign(toRest)*Math.min(Math.abs(toRest),dt)+1)%1;
   }
   if(sees&&!this.grip&&p.grace<=0&&withinArmReach(z,p)&&!this.zombies.some(other=>other.phase==='strike')){
    z.phase='strike';z.age=0;z.face=p.x<z.x?-1:1;
   }
   for(const other of this.zombies)if(other.phase==='sleep'&&onBody(z,other)&&this.visible(z,other,2))this.wake(other,.12);
  }
  for(const c of this.cans){
   if(c===this.heldCan||c===this.canAction?.can&&!c.flight)continue;
   if(c.flight){
    const f=c.flight;f.time+=dt;const t=Math.min(1,f.time/f.duration);
    c.x=f.from.x+(f.to.x-f.from.x)*t;c.y=f.from.y+(f.to.y-f.from.y)*t;
    if(t===1){
     c.angle+=12;c.flight=null;
     this.pulse(c.x,c.y,330,'lure',c.kind==='bottle'?'glassImpact':'lure');
    }
    continue;
   }
   const sound=c.kind==='bottle'?'glassTap':'can';
   if(c.lastKicker&&dist(c,c.lastKicker)>38)c.lastKicker=null;
   if(c.rolling>0){
    const step=Math.min(dt,c.rolling),speed=104*(.28+c.rolling/.65);
    this.slide(c,c.rollX*speed*step,c.rollY*speed*step,4);
    c.angle+=c.spin*step*c.rolling*11;c.rolling-=step;
    if(c.rolling<=0)this.pulse(c.x,c.y,142,'can',sound);
    continue;
   }
   const touches=a=>a!==c.lastKicker&&((a.x-c.x)/24)**2+((a.y-c.y)/13)**2<1&&this.visible(a,c,2);
   const bump=p.moving&&touches(p)?p:this.zombies.find(z=>z.phase==='awake'&&z.walking&&touches(z));
   if(bump){
    const dx=c.x-bump.x,dy=c.y-bump.y,d=Math.hypot(dx,dy);
    c.rollX=d>.1?dx/d:bump.face;c.rollY=d>.1?dy/d:0;
    c.spin=c.rollX<0?-1:1;c.lastKicker=bump;c.rolling=c.kind==='bottle'?.49:.60;
    this.pulse(c.x,c.y,96,'can',sound);if(bump===p)this.noise=.55;
   }
  }
  for(const w of this.pulses){
   const lampTap=w.kind==='lampTap';
   w.t+=dt;const radius=w.r*Math.min(1,w.t/(lampTap?LAMP_TAP_EXPAND:.46));
   for(const z of this.zombies){
    if(w.hit.has(z.id)||dist(z,w)>radius)continue;
    const distraction=w.kind==='lure'||w.kind==='whistle';
    if(!this.visible(w,z)&&(!distraction||dist(z,w)>radius*.74))continue;
    w.hit.add(z.id);
    if(z.phase==='sleep'){
     if(lampTap)z.suspicion=Math.min(1,z.suspicion+.42);
     if(lampTap?z.suspicion>=1:!w.footstep){z.heard={x:w.x,y:w.y};this.wake(z,.12)}
    }
    else if(distraction&&z.phase==='stir')z.heard={x:w.x,y:w.y};
    else if(distraction&&z.phase==='awake'&&!this.seesPlayer(z)){
     this.followLead(z,'lure',w);this.look(z,w.x-z.x,w.y-z.y);
    }
    else if(z.phase==='awake'&&z.trail!=='lure'&&z.trail!=='chase'&&z.trail!=='lastSeen'&&['run','metal','flare','alarm','can','lampTap'].includes(w.kind))this.followLead(z,'sound',w);
   }
  }
  this.pulses=this.pulses.filter(w=>w.t<(w.kind==='lampTap'?LAMP_TAP_LIFE:.65));
  if(this.mechanism&&this.nearbyMechanism!==this.mechanism)this.mechanism=null;
  const gate=this.level.investigation?.button;
  if(gate&&this.powered)this.door=Math.min(1,this.door+dt*1.2);
  if(!this.grip&&!this.alarm?.active&&this.atExit&&(!(this.level.key||this.level.challenge)||this.powered)){
   if(this.level.key)this.door=Math.min(1,this.door+dt*1.8);
   if((!this.level.key&&!gate)||this.door>=1)this.outcome='won';
  }
  this.tickFlashlight(dt);
 }
}



// Each station exposes its current reading, physical controls and completion condition.
const puzzles={
 radio:{
  title:'Transmissor de emergência',objective:'Sintonize o rádio',mark:'FM',

  brief:'Encontre a estação FAROL no rádio e peça pelo rádio que abram a porta.',
  create:()=>({dial:886,target:903+Math.floor(Math.random()*26)}),
  actions:['−1 MHz','−0,1','+0,1','+1 MHz','Transmitir'],
  reading(s){
   return {instruction:s.tuning,value:(s.dial/10).toFixed(1).replace('.',',')+' MHz',detail:'Cada traço pequeno vale 0,1 MHz.'};
  },
  act(s,i){if(i===4)return s.dial===s.target?'won':'error';s.dial=Math.max(880,Math.min(960,s.dial+[-10,-1,1,10][i]))}
 },
 weights:{
  title:'Balança da oficina',objective:'Pese o contrapeso',mark:'kg',

  brief:'O motor do portão precisa de um contrapeso. Use a balança para separar os pesos certos.',
  create:()=>({mask:0}),actions:['2 kg','4 kg','5 kg','8 kg','Separar pesos'],
  reading(s){const sum=[2,4,5,8].reduce((n,v,i)=>n+((s.mask>>i)&1)*v,0);
   return {instruction:s.rule,value:sum+' kg na balança',detail:'Toque em um peso para colocar ou retirar.',selected:s.mask}},
  act(s,i){if(i===4)return [2,4,5,8].reduce((n,v,j)=>n+((s.mask>>j)&1)*v,0)===s.target?'won':'error';s.mask^=1<<i}
 },
 archive:{
  title:'Cofre da mesa',objective:'Procure a ficha do arquivo',mark:'◈',

  brief:'A chave da porta está no cofre da mesa. Comece pela ficha do arquivo e siga o rastro dos documentos.',
  drawers:[{x:510,y:488,label:'A'},{x:890,y:684,label:'B'},{x:957,y:887,label:'C'}],
  create(){return {drawer:Math.floor(Math.random()*3),code:Array.from({length:3},()=>1+Math.floor(Math.random()*5)).join(''),
   fileFound:false,read:false,open:false,digits:''}},
  actions:['1','2','3','4','5','Apagar'],
  reading(s){return {instruction:'Digite o código de três números.',value:(s.digits+'···').slice(0,3).split('').join('   '),detail:''}},
  act(s,i){
   if(i===5){s.digits=s.digits.slice(0,-1);return}
   s.digits+=String(i+1);if(s.digits.length<3)return;
   if(s.digits===s.code){s.open=true;return 'unlocked'}
   s.digits='';return 'error';
  }
 },
 switches:{
  title:'Painel das luzes',objective:'Religue o portão',mark:'ϟ',

  brief:'Cada botão muda duas luzes. Recupere o circuito que o portão precisa.',
  create:()=>({lamps:5}),actions:['A + B','B + C','C + D'],
  reading(s){return {instruction:s.rule+' Cada botão inverte duas luzes.',
   value:['A','B','C','D'].map((n,i)=>n+((s.lamps>>i)&1?' ●':' ○')).join('   '),detail:'● acesa     ○ apagada'}},
  act(s,i){s.lamps^=[3,6,12][i];if(s.lamps===s.goal)return 'won'}
 },
 water:{
  title:'Medidor de água',objective:'Meça a água',mark:'L',

  brief:'Os baldes têm tamanhos diferentes. Separe a água pedida pelo jardineiro.',
  create:()=>({big:0,small:0}),actions:['Encher 5 L','Encher 3 L','5 → 3','3 → 5','Esvaziar 5 L','Esvaziar 3 L'],
  reading(s){return {instruction:s.rule,value:s.big+' / 5 L     ·     '+s.small+' / 3 L',detail:'Ao virar, a água passa até um balde encher ou o outro esvaziar.'}},
  act(s,i){let amount;
   switch(i){case 0:s.big=5;break;case 1:s.small=3;break;
   case 2:amount=Math.min(s.big,3-s.small);s.big-=amount;s.small+=amount;break;
   case 3:amount=Math.min(s.small,5-s.big);s.small-=amount;s.big+=amount;break;
   case 4:s.big=0;break;case 5:s.small=0;break}
   if(s.big===s.target&&(s.smallTarget===null||s.small===s.smallTarget))return 'won'}
 },
 terminal:{
  title:'Chamadas de embarque',objective:'Valide o embarque',mark:'BUS',

  brief:'No painel, observe a ordem dos quatro sinais e repita a chamada para abrir a plataforma do último ônibus.',
  create:()=>({sequence:Array.from({length:4},()=>Math.floor(Math.random()*3)),started:null,entered:0}),actions:['Sol','Lua','Mar','Ouvir chamada'],
  reading(s,t){const progress=s.started===null?-1:(t-s.started)/.85;
   const position=Math.floor(progress),playing=position>=0&&position<s.sequence.length;
   const symbol=playing&&progress%1<.78?s.sequence[position]:-1;
   return {instruction:s.callRule+' Ouça de novo quando quiser.',value:playing?(symbol<0?'·':['☀ Sol','☾ Lua','≈ Mar'][symbol]):('●'.repeat(s.entered)+'○'.repeat(4-s.entered)),detail:s.started===null?'Painel aguardando a chamada':playing?'Transmitindo…':'Sua vez',tone:symbol,selected:symbol<0?0:1<<symbol}},
  act(s,i,t){if(i===3){s.started=t;s.entered=0;return}if(s.started===null||t-s.started<3.4)return;
   if(i!==s.reply[s.entered]){s.entered=0;s.started=t;return 'error'}s.entered++;if(s.entered===4)return 'won'}
 }
};



// Each investigation has a physical clue, a deduction, the room mechanism and
// a final use for the recovered item. References remain readable on returning.
const radioFiles=[
 {marks:'-.',decode:marks=>[...marks].reverse().join(''),rule:'Guardei a fita de trás para a frente. Para ouvir a chamada, leia as marcas da direita para a esquerda.'},
 {marks:'.--',decode:marks=>marks.replace(/[.-]/g,mark=>mark==='.'?'-':'.'),rule:'Hoje o gravador trocou os sons: gravou curto no lugar de longo, e longo no lugar de curto. A ordem continua a mesma.'},
 {marks:'-...',decode:marks=>marks.slice(1),rule:'Gravei um som longo no começo para testar o volume. A chamada começa só depois dele.'},
 {marks:'--.-',decode:marks=>marks.slice(0,-1),rule:'Depois da chamada, gravei mais um som para testar o aparelho. O último som é só o teste.'}
];
const radioCatalog=radioFiles.map(file=>file.decode(file.marks));
function radioSymbols(marks){return [...marks].map(mark=>mark==='.'?'·':'—').join('  ')}
const pinProfiles=[
 {name:'Triangular',sides:3,detail:'Passei o dedo na graxa. Senti três lados retos e três cantos.'},
 {name:'Redondo',sides:0,detail:'Passei o dedo por toda a borda. Ela dá a volta sem nenhum canto.'},
 {name:'De seis lados',sides:6,detail:'Tirei a graxa e contei os lados da abertura. São seis, todos retos. O pino precisa ter essa mesma ponta.'}
];
const workshopPins=pinProfiles.flatMap((profile,shape)=>['curto','comprido'].map((size,i)=>({shape,long:Boolean(i),label:profile.name+' · '+size})));
const investigations={
 radio:{
  fixtures:[[251,316],[568,171],[397,74],[725,77]],
  leads:[
   "Na mesa do microfone, o operador deixou as anotações junto aos fones de ouvido.",
   "Os rolos de fita ficam na outra mesa, entre os dois toca-discos e a luminária.",
   "Os medidores do transmissor ficam na parede do fundo, à direita da bandeira.",
   "Junto à porta da cabine, no canto superior direito, há um interfone."
  ],
  noiseRadius:140,
  clue:{x:502,y:784,name:'Diário do operador'},bench:{x:1136,y:519,name:'Arquivo de fitas'},end:{x:1450,y:288,name:'Interfone da cabine'},
  intro:'A cabine espera um sinal feito de sons curtos e longos. Ache a fita certa e use o rádio para pedir que abram a porta.',
  question:'Qual fita toca a chamada descrita no diário? Ponto é som curto. Traço é som longo.',
  choices:radioCatalog.map(marks=>'Fita '+radioSymbols(marks)),prepared:'A fita está pronta.',
  solved:'A cabine respondeu.',finalAction:'Confirmar abertura',sign:'FM'
 },
 weights:{
  fixtures:[[558,299],[231,178],[214,277],[617,114]],
  leads:[
   "No carrinho vermelho, alguém deixou um papel junto às gavetas.",
   "Quem consertou o portão separou as peças numa bancada. Onde você procuraria uma que combinasse com o motor?",
   "A balança fica na lateral direita dessa bancada, perto da morsa vermelha.",
   "Leve o conjunto pronto ao motor. O pino que você testou já está segurando a trava.",
   "O botão de abrir fica na parede, à esquerda do portão listrado."
  ],
  noiseRadius:0,
  clue:{x:1116,y:684,name:'Ordem de serviço'},bench:{x:462,y:412,name:'Bandeja de peças'},end:{x:1244,y:302,name:'Motor do portão'},button:{x:1385,y:293},
  intro:'O portão da oficina parou. Quem estava consertando o motor deixou um bilhete no meio das ferramentas.',
  question:'Qual destes pinos serve na trava?',choices:workshopPins.map(pin=>pin.label),prepared:'Você guardou o pino.',
  solved:'Conjunto pronto. Leve-o ao motor do portão.',finalAction:'Montar o conjunto',sign:'◇'
 },
 switches:{
  fixtures:[[60,76],[576,349],[405,89],[676,89]],
  leads:[
   "Acima da mesinha no alto à esquerda, uma prancheta guarda a ficha da última inspeção.",
   "Procure o painel de peças na máquina de baixo, perto da faixa amarela.",
   "O painel das luzes fica na parede do fundo, acima da máquina da esquerda.",
   "O botão do portão fica à esquerda da porta, perto do cano que sobe pela parede."
  ],
  noiseRadius:232,
  clue:{x:120,y:288,name:'Ficha de inspeção'},bench:{x:1136,y:784,name:'Painel de peças'},end:{x:1352,y:289,name:'Botão do portão'},
  intro:'O portão ficou sem energia. Use os desenhos para achar a peça certa. O painel controla a energia que chega ao portão.',
  clues:['Na peça quebrada, há dois desenhos, um em cima do outro.','Na peça quebrada, há dois desenhos, um em cima do outro.','Na peça quebrada, há dois desenhos, um em cima do outro.'],
  question:'A lista mostra os desenhos de baixo para cima. Qual peça pode substituir a que quebrou?',
  choices:['Círculo / Lua','Lua / Estrela','Estrela / Círculo'],prepared:'A peça está no lugar.',
  solved:'A energia voltou.',finalAction:'Liberar portão',sign:'ϟ'
 },
 water:{
  fixtures:[[390,249],[486,318],[86,99],[530,110]],
  leads:[
   "Na bancada de cima, ao lado do regador, há uma anotação presa ao vaso de barro.",
   "As mudas de teste ficam na bancada de baixo. Examine a frente dela, perto das flores vermelhas.",
   "Os dois tanques de cobre, no alto à esquerda, servem para medir a água.",
   "O sensor fica junto à bancada pequena da parede do fundo, entre os vasos."
  ],
  noiseRadius:186,
  clue:{x:780,y:555,name:'Anotação da estufa'},bench:{x:976,y:792,name:'Bandeja de mudas'},end:{x:1060,y:321,name:'Sensor de umidade'},
  intro:'Para abrir a porta, ache o vaso certo. Meça a água e leve o vaso até o sensor.',
  clues:['O jardineiro guardou uma folha de exemplo ao lado das flores. Compare o formato.','O jardineiro guardou uma folha de exemplo ao lado das flores. Compare o formato.','O jardineiro guardou uma folha de exemplo ao lado das flores. Compare o formato.'],
  question:'Qual muda atende ao pedido do jardineiro?',
  choices:['Folha em forma de agulha','Folha em forma de coração','Folha em leque'],prepared:'Vaso de teste recolhido.',
  solved:'A água está na medida.',finalAction:'Entregar o vaso',sign:'♧'
 },
 terminal:{
  fixtures:[[264,245],[447,267],[400,58],[539,137]],
  leads:[
   "Pode ter sobrado um bilhete nos bancos da esquerda. Examine os assentos da fileira de cima.",
   "As coisas esquecidas ficam no carrinho de malas no meio da sala.",
   "O painel de chamadas fica na parede do fundo, entre o guichê e o mapa.",
   "A passagem de embarque tem uma grade amarela. Aproxime o bilhete pela frente."
  ],
  noiseRadius:185,
  clue:{x:528,y:548,name:'Bilhete no banco'},bench:{x:895,y:639,name:'Carrinho de achados'},end:{x:1078,y:342,name:'Catraca'},
  intro:'O bilhete do último ônibus foi rasgado. Reúna as duas metades, valide a chamada de embarque e passe pela catraca.',
  clues:['Sul','Norte','Sul','Norte'].map(closed=>'“A plataforma '+closed+' fechou para obras. O ônibus sai vinte minutos depois da hora carimbada na outra metade do bilhete.”'),
  question:'Qual embarque ainda está de pé?',
  choices:['Norte · 23h10','Sul · 23h10','Norte · 23h40','Sul · 23h40'],prepared:'Bilhete recomposto.',
  solved:'Embarque autorizado.',finalAction:'Validar bilhete',sign:'⇥'
 }
};
// Coordinates follow the quarter-scale art layout so furniture, stations and doors stay aligned.
const voltageTrap={
 plate:{x:190,y:785},tag:{x:575,y:611},holder:{x:575,y:519},panel:{x:1296,y:786},fuses:[{x:1213,y:679},{x:1227,y:684},{x:1242,y:679}],
 leads:['A ficha está no bolso de metal da máquina da esquerda. Chegue perto pela frente.',
  'As três chaves coloridas estão na frente do segundo transformador. Compare as tensões da ficha com a regra escrita no painel.'],
 pickup:'Pegar a ficha das chaves',console:'Ligar as três chaves',symbols:['Azul','Amarela','Verde'],
 voltage(order,i){return (order.indexOf(i)+1)*10},
 clue(order){return this.symbols.map((name,i)=>name+' '+this.voltage(order,i)+' V').join(' · ')+'.'},
 instruction:'Veja os números na ficha. Aperte as chaves do menor número para o maior.'
};
const rooms=[
 {title:'Rádio Farol',image:'radio',coverHeights:[108,88,108,88],cans:[[504,598],[1216,814],[756,414]],footprints:[[49.5,167,177.5,189],[104,181,123,193],[216.5,101,360,122.5],[279,117,298,127],[251,67,274,101],[400,85,411,175],[400,185,410,197]],puzzle:'radio',floor:[17,67,400,227],spawn:[29,207],exit:[374,65,405,82],station:[198,71],
  walls:[[49,147,176,189],[103,180,123,194],[216,83,359,122],[279,115,298,129],[251,67,274,84]],
  // Two crossings, with staggered bodies above and below the furniture.
  // The first guards the transmitter; the second guards the return to the door.
  bodies:[[127,81,-1],[145,111,1],[126,144,-1],[135,209,1],[153,224,-1],
   [312,143,-1],[323,169,1],[304,198,-1],[316,224,1],[264,166,1],[350,190,-1],
   [81,101,-1],[189,98,1],[199,150,-1],[201,202,1],[62,216,-1],[368,147,1]]},
 {title:'Oficina',image:'oficina',coverHeights:[125],cans:[[1339,884],[850,868],[234,411],[1465,807]],footprints:[[92,112,125,190],[180,68,188,94],[236,68,244,94],[271,153,297,168],[297,147,324,168],[6,102,19,133],[398,155,411,181],[94,57,143.5,70.5]],puzzle:'weights',floor:[18,69,400,226],spawn:[32,206],exit:[351,67,398,85],station:[133,154],stationSide:[84,154],walls:[[91,83,127,191],[174,66,245,100],[267,116,326,169]],count:20},
 {title:'Arquivo',image:'arquivo',patrol:[[357,193],[378,193],[378,221],[316,221],[378,221],[378,162],[378,193]],coverHeights:[180,180,132],cans:[[1428,462],[276,612],[1248,484],[762,820],[276,382],[400,520]],footprints:[[73,105,198.5,116.25],[150.5,153,276.75,165.75],[216.25,204,347.75,216.5],[3.75,95,19.25,160.5],[401.5,95,413.25,169.75]],puzzle:'archive',floor:[16,64,399,227],spawn:[32,204],exit:[370,63,406,79],cluePoint:[292,220],clueFixture:[583,414],station:[200,68],walls:[[74,79,199,116],[149,128,277,166],[215,178,348,215]],
  // The east aisle turns between the two groups north of the bottom shelf.
  bodies:[[145,195,1],[90,218,1],[369,114,-1],[267,104,-1],[74,168,1],[122,175,1],
   [342,176,1],[60,148,1],[162,224,1],[370,137,1],[50,85,1],[321,90,1],
   [298,118,1],[58,190,-1],[124,140,1],[229,125,1],[297,140,-1],[191,200,-1],
   [240,85,1],[294,168,-1],[41,115,-1]]},
 {title:'Subestação',image:'subestacao',trap:voltageTrap,cans:[[1094,374],[227,546],[203,376],[1501,888],[583,362]],footprints:[[117,122,209,137],[124,133,200,145],[244,169,337,182],[254,177,329,192],[396,95,410,130],[396,153,410,184]],bodyGap:2,seed:3271,puzzle:'switches',floor:[18,68,402,224],spawn:[32,203],exit:[366,65,401,83],station:[203,71],walls:[[108,87,216,154],[235,124,348,201]],count:24},
 {title:'Estufa',image:'estufa',cans:[[575,705],[1014,480],[679,900],[577,829],[271,900]],footprints:[[78,122,227,135],[188,177,341,191],[5,105,30,131],[396,109,407,148],[390,220,410,228]],bodyGap:2,seed:3688,puzzle:'water',floor:[22,76,397,227],spawn:[37,209],exit:[361,72,396,90],station:[43,84],walls:[[72,100,229,135],[186,151,346,192]],count:25},
 {title:'Rodoviária',image:'terminal',coverHeights:[87,87,94,87,87],cans:[[1046,706],[516,842],[644,764],[878,740],[1388,452]],footprints:[[110,124,167.5,133.5],[110,153,167.5,162.5],[212,145,257.5,156],[300,124,357.5,133.5],[300,153,357.5,162.5],[396,151,407,165],[401,191,411,198.5],[195.5,76,275,81]],seed:4256,bodyGap:8,puzzle:'terminal',floor:[18,79,399,226],spawn:[29,206],exit:[359,74,399,94],station:[201,86],walls:[[109,109,168,132],[109,137,168,163],[212,113,256,154],[300,109,358,132],[300,137,358,163]],count:26}
];
// Each torn photo shows a crop of the room itself. The last one leads to a
// physical mark used by that room's original puzzle. Feet and artwork have
// separate coordinates because the camera looks down at the furniture.
function scenePhoto(x,y,artX,artY,width,subject,hint){
 return {x:2*x,y:2*y,art:[artX,artY],width,subject,hint};
}
const roomPhotos={
 'radio.jpg':[
  scenePhoto(310,386,310,319,140,'Mesa do operador','Perto do microfone, o operador deixou uma fita ao lado da caneca e do caderno.')
 ],
 'oficina.jpg':[
  scenePhoto(622,151,620,107,180,'Motor no suporte','O que ficou marcado no motor quando o pino antigo saiu?')
 ],
 'arquivo.jpg':[
  scenePhoto(161,146,161,79,170,'Pastas na estante','Procure a estante estreita entre o armário alto e a janela.'),
  scenePhoto(603,137,603,85,196,'Gavetas de metal','Muitas gavetinhas iguais e duas pilhas de papel por cima. Olhe logo abaixo delas.')
 ],
 'subestacao.jpg':[
  scenePhoto(151,151,154,93,150,'Portas do armário','Duas portas estreitas ao lado da mesinha. O que há na frente delas?'),
  scenePhoto(246,295,243,193,148,'Cilindro do transformador','Ache o cilindro que fica à esquerda da máquina marcada com 1, 2 e 3.'),
  scenePhoto(774,254,801,242,117,'Peças de porcelana','Estas peças brancas estão numa prateleira, longe das seis peças numeradas.'),
  scenePhoto(679,150,677,92,154,'Luzes do painel','Siga a parede até as luzinhas mais perto da porta de saída.')
 ],
 'estufa.jpg':[
  scenePhoto(204,158,193,100,164,'Prateleira de vasos','Estes vasos estão vazios. Qual estante fica ao lado dos tanques?'),
  scenePhoto(292,169,291,141,157,'Mangueira do regador','Parece uma cobra enrolada. Procure onde alguém deixou o regador no chão.'),
  scenePhoto(643,165,638,120,173,'Samambaia no vaso','Compare as folhas abertas: este vaso fica perto da porta de vidro.'),
  scenePhoto(633,392,630,349,155,'Sacos de terra','Embaixo da samambaia, nesta bancada há sacos empilhados.'),
  scenePhoto(329,281,332,201,158,'Flores roxas','A flor da foto é roxa. Procure suas vizinhas na outra bancada.')
 ],
 'terminal.jpg':[
  scenePhoto(92,169,91,80,173,'Telefone público','Você falaria com alguém aqui, mesmo estando sozinho.'),
  scenePhoto(277,171,283,91,181,'Guichê de atendimento','Três janelas de atendimento. Procure a que fica mais perto do painel de horários.'),
  scenePhoto(492,173,496,87,150,'Mapa emoldurado','Este desenho tem o contorno de um lugar. Fica entre o painel e a janela do ônibus.'),
  scenePhoto(698,169,696,133,182,'Vaso da entrada','Há plantas dos dois lados. Esta fica entre o ônibus e a porta de vidro.'),
  scenePhoto(663,337,661,307,184,'Bancos de espera','Dois bancos iguais deste lado. O da foto fica atrás do outro, mais longe da parede do ônibus.'),
  scenePhoto(438,324,445,267,190,'Carrinho de malas','Perto dos bancos há algo com rodas, mas ninguém pode embarcar nele.')
 ],

};

function buildRoom(room,index){
 const scale=values=>values.map(v=>v*4);
 const point=([x,y])=>({x:x*4,y:y*4});
 const stage={photos:roomPhotos[room.image+'.jpg'],trap:room.trap,number:index+3,title:room.title,image:room.image+'.jpg',challenge:room.challenge??puzzles[room.puzzle],records:room.records,investigation:investigations[room.puzzle],
  spawn:scale(room.spawn),bounds:scale(room.floor),exit:scale(room.exit),station:point(room.station),
  patrol:room.patrol?.map(point),coverHeights:room.coverHeights,footprints:floorRects(room.footprints),cluePoint:room.cluePoint?{...point(room.cluePoint),fixture:room.clueFixture}:null,walls:room.walls.map(scale),beds:[],cans:room.cans};
 if(room.stationSide)stage.station.otherSide=point(room.stationSide);
 let seed=room.seed??(1931+index*431);
 const bodyGap=room.bodyGap??15;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const [l,t,r,b]=stage.bounds;
 const furniture=(room.keepBodiesClear??room.walls).map(scale);
 const reserved=[point(room.spawn),stage.station,{x:(stage.exit[0]+stage.exit[2])/2,y:stage.exit[3]}];
 if(stage.photos&&!stage.records)reserved.push(...stage.photos);
 if(stage.investigation)reserved.push(stage.investigation.clue,stage.investigation.bench,stage.investigation.end);
 if(stage.investigation?.button)reserved.push(stage.investigation.button);
 if(stage.records)reserved.push(...stage.records);
 if(stage.challenge?.crateStations)reserved.push(...stage.challenge.crateStations);
 if(stage.cluePoint)reserved.push(stage.cluePoint);
 for(const p of [stage.challenge?.wheel,stage.challenge?.signal,stage.challenge?.lever,...(stage.challenge?.berths??[]),...(stage.challenge?.carts??[])])if(p)reserved.push(p);
 if(room.bodies)stage.beds=room.bodies.map(([x,y,face])=>[x*4,y*4,face]);
 for(let attempt=0;attempt<12000&&!room.bodies&&stage.beds.length<room.count;attempt++){
  const pose=fallenPose(stage.beds.length);
  const halfWidth=fallenWidth[pose]*(ZOMBIE_SCALE/2), depth=fallenDepth[pose]*ZOMBIE_SCALE;
  const p={x:Math.round(l+halfWidth+random()*(r-l-2*halfWidth)),y:Math.round(t+depth+random()*(b-t-depth-12))};
  if(reserved.some(other=>Math.hypot(other.x-p.x,other.y-p.y+depth/2)<halfWidth+49))continue;
  if(furniture.some(([x,y,xx,yy])=>p.x>x-halfWidth-4&&p.x<xx+halfWidth+4&&p.y>y-5&&p.y-depth<yy+5))continue;
  if(stage.beds.some(([x,y],id)=>{
   const previous=fallenPose(id);
   const gapX=halfWidth+fallenWidth[previous]*(ZOMBIE_SCALE/2)+bodyGap;
   const lastDepth=fallenDepth[previous]*ZOMBIE_SCALE;
   const gapY=(depth+lastDepth)/2+bodyGap;
   return ((x-p.x)/gapX)**2+((p.y-depth/2-y+lastDepth/2)/gapY)**2<1;
  }))continue;
  const face=random()<.5?-1:1;
  if(stage.trap?.holder){
   const body={...p,pose,face,scale:zombieScale(stage.beds.length)};
   if([stage.trap.tag,stage.trap.holder].some(spot=>onBody(spot,body)||sleeperDistance(spot,body,36)<36))continue;
  }
  stage.beds.push([p.x,p.y,face]);
 }
 return stage;
}
const levels=[pharmacy,laundry,...rooms.map(buildRoom)];


levels[3].trap={
 plate:{x:168,y:765},tag:{x:550,y:427},panel:{x:1318,y:437},
 leads:['Na lateral da bancada comprida, perto das ferramentas, há uma chapa com símbolos.',
  'Use os desenhos no painel perto da caixa de ferramentas, à direita do elevador.'],
 pickup:'Ler a chapa da bancada',console:'Abrir o painel',symbols:['Triângulo','Círculo','Cruz'],
 clue(order){return 'Na chapa: '+[...order].reverse().map(i=>this.symbols[i]).join(' · ')+'.'},
 instruction:'No painel, use os desenhos da direita para a esquerda.'
};

// Os registros podem ser consultados em qualquer ordem. O painel guarda as
// anotações da tentativa enquanto o relógio e os corpos continuam ativos.
function registerPuzzle(spec){
 return {...spec,
  create(){
   const variant=Math.floor(Math.random()*spec.variants);
   return {...spec.caseFor(variant),read:new Set(),entered:0};
  },
  reading(s){
   const sequence=spec.lever?(s.entered?' · SAÍDA':' · ENTRADA'):'';
   return {instruction:spec.question,value:s.display+sequence,detail:''};
  },
  act(s,index){
   if(index!==s.answer[s.entered]){
    if(!spec.lever||s.entered===0){s.clamped=false;s.entered=0}
    return 'error';
   }
   s.entered++;
   if(s.entered===s.answer.length)return 'won';
   if(spec.lever)return 'lever';
  }
 };
}
function mountedRecord(name,lead,x,y,artX,artY,kind='sheet'){
 const title=name.replace(/^(o|a) /,'');
 return {name,lead,x:x*2,y:y*2,fixture:[artX,artY],paper:{kind,title:title[0].toUpperCase()+title.slice(1)} };
}
// Coordinates below follow the half-size backgrounds used for placing props.
function addStationRoom(spec){
 const half=values=>values.map(v=>v/2);
 const room=buildRoom({...spec,keepBodiesClear:spec.keepBodiesClear?.map(half),floor:half(spec.floor),spawn:half(spec.spawn),exit:half(spec.exit),
  station:half(spec.station),stationSide:spec.stationSide&&half(spec.stationSide),walls:spec.walls.map(half),footprints:spec.footprints.map(half),
  cans:spec.cans.map(pair=>pair.map(v=>v*2))},levels.length-2);
 levels.push(room);
}

addStationRoom({
 title:'Guarda-volumes',image:'bagagem',floor:[15,185,818,461],spawn:[406,425],exit:[565,185,664,207],
 station:[378,207],seed:9319,count:20,bodyGap:7,
 walls:[[76,211,367,315],[527,287,770,394],[74,354,190,417]],
 footprints:[[81,284,363,313],[530,364,767,392],[77,387,187,415]],
 coverHeights:[100,100,65],cans:[[311,366],[432,266],[710,211]],
 records:[
  mountedRecord('o bilhete','A passageira deixou um bilhete no banco de couro, junto à esteira.',159,430,158,367,'ticket'),
  mountedRecord('o livro de retirada','O livro fica aberto no guichê de madeira sob o primeiro arco.',129,204,129,132,'book')
 ],
 challenge:registerPuzzle({
  title:'Gavetas',mark:'GV',objective:'Recupere a chave',
  brief:'A saída de serviço fica atrás da cortina de metal. A encarregada guardou a chave da manivela junto às chaves das malas. A passageira deixou um bilhete para quem viesse depois.',

  finalLead:'Compare as malas com o que a passageira escreveu.',
  fixture:[378,169],question:'Qual gaveta você quer abrir?',
  actions:['Sol','Lua','Raio'],variants:24,
  wheel:{x:1390,y:407},
  carts:[{x:445,y:655,crop:[150,417,587,221],tags:[[342,509],[540,509]]},{x:1295,y:821,crop:[1046,565,508,236],tags:[[1186,649],[1384,649]]}],
  caseFor(v){
   const damaged=v%4,rotation=Math.floor(v/4)%3,step=v<12?1:2;
   const bags=[0,1].map(cart=>[0,1].map(side=>{
    const i=cart*2+side;
    return {taped:i===damaged,mark:(rotation+i*step)%3};
   }));
   const targetCart=Math.floor(damaged/2);
   return {bags,targetCart,seenCarts:new Set(),keyDrawerOpen:false,
    notes:['“O canto da minha mala rasgou na viagem. Cruzei duas tiras de fita por cima para ela não abrir.”',
     'Quando alguém deixar uma mala, guarde a chave na gaveta com o mesmo desenho que está na frente da mala.'],
    display:'',answer:[bags[targetCart][damaged%2].mark]};
  }
 })
});
addStationRoom({
 title:'Triagem de Cargas',image:'triagem',floor:[15,158,819,459],spawn:[742,431],exit:[767,156,817,184],
 station:[473,297],seed:6317,count:21,bodyGap:5,
 walls:[[113,256,245,335],[329,209,620,282],[651,236,703,324]],
 footprints:[[114,316,242,333],[333,264,613,280],[655,299,700,322]],
 coverHeights:[120,83,145],cans:[[357,368],[565,335],[327,197],[735,272]],
 records:[
  mountedRecord('o pedido de embarque','O pedido ficou preso na guarita, ao lado do barco.',60,179,61,111,'letter'),
  mountedRecord('o termômetro','O mostrador fica na porta do armário refrigerado, no convés.',178,347,178,276,'gauge'),
  mountedRecord('o livro dos turnos','Quem opera o guincho deixa o livro ao lado do tambor de corda.',548,176,546,135,'book')
 ],
 challenge:{
  title:'Bancada de expedição',mark:'CX',objective:'Prepare o despacho',
  brief:'O barco está amarrado e a vagoneta espera no desvio. Prepare a encomenda na temperatura da viagem e encaminhe a caixa para o transporte de quem fez o pedido.',
  finalLead:'O turno muda ao meio-dia. O gelo altera a leitura da geladeira. Que combinação atende ao pedido?',
  berths:[{x:846,y:352,name:'Cais'},{x:1364,y:352,name:'Trilhos'}],
  actions:['Gelo −','Gelo +','Fechar caixa'],
  crateStations:[743,880,1017,1152].map(x=>({x,y:584})),
  create(){return this.caseFor(Math.floor(Math.random()*2304))},
  caseFor(v){
   const route=v%2,late=(v>>1)%2,morningSeal=(v>>2)%2;
   const temp=[7,8,9,10][(v>>3)%4],packing=Math.floor(v/32)%3;
   const shifts=['uma faixa','duas faixas'];
   const seal=morningSeal^late,boxes=[];
   // Unrank the permutation so every label can occupy any of the four bays.
   let order=Math.floor(v/96)%24;
   const remaining=[0,1,2,3];
   for(let slot=0;slot<4;slot++){
    const index=order%remaining.length;order=Math.floor(order/remaining.length);
    const id=remaining.splice(index,1)[0],dock=id>>1,stamp=id%2;
    const offset=(packing+Number(dock!==route)+2*Number(stamp!==seal))%3;
    const low=temp-3*offset-1;
    boxes.push({dock:['Cais','Trilhos'][dock],seal:stamp,low,high:low+1});
   }
   const hour=late?'12h20':'11h40';
   return {boxes,destination:['Cais','Trilhos'][route],seal,temp,ice:0,read:new Set(),examining:-1,sent:-1,
    notes:[(route?'“Vou buscar a encomenda assim que o trem parar.':'“Vou buscar a encomenda assim que o barco atracar.')+' Chego às '+hour+'.”',
      'O ponteiro marca '+temp+' °C. Esta é a temperatura das caixas antes de sair da geladeira.',
      'Livro da doca · hoje\nAntes do meio-dia: selo de '+shifts[morningSeal]+'.\nA partir do meio-dia: selo de '+shifts[1-morningSeal]+'.\n\nCada bolsa de gelo baixa a temperatura em 3 °C. As duas temperaturas da etiqueta são os limites para a viagem.']};
  },
  act(s,action){
   if(action<2){s.ice=Math.max(0,Math.min(2,s.ice+(action===0?-1:1)));return}
   const box=s.boxes[s.examining];
   if(!box||s.read.size!==3)return;
   const packed=s.temp+(s.weather??0)-(s.cooling??3)*s.ice;
   if(box.dock!==s.destination||box.seal!==s.seal||packed<box.low||packed>box.high)return 'error';
   s.sent=s.examining;return 'won';
  }
 }
});
addStationRoom({
 title:'Pátio de Sinalização',image:'sinais',floor:[15,146,820,460],spawn:[764,376],exit:[45,144,122,166],
 station:[206,248],stationSide:[206,321],seed:3633,count:22,bodyGap:6,
 walls:[[108,184,305,310],[477,302,664,399]],
 footprints:[[111,282,303,306],[490,368,654,395]],
 coverHeights:[104,89],cans:[[382,259],[497,415],[265,387],[731,253]],
 records:[
  mountedRecord('a tabela de horários','Na cabine de madeira, as colunas da esquerda mostram os horários.',443,162,471,97),
  mountedRecord('o mapa dos desvios','A outra metade do quadro da cabine mostra como os trilhos se ligam.',517,162,514,98,'map'),
  mountedRecord('a placa das alavancas','A placa fica na armação de ferro que muda os trilhos. Examine a ponta esquerda.',91,281,163,244,'plate'),
  mountedRecord('a ordem de resgate','O guarda deixou a ordem no último vagão, junto à lanterna vermelha.',57,165,45,97,'letter')
 ],
 challenge:registerPuzzle({
  title:'Alavancas dos desvios',mark:'VIA',objective:'Dê passagem ao resgate',
  brief:'O trem de resgate aguarda junto à cabine. Arme os dois desvios, trave o vagão no freio de mão e responda à lanterna do guarda no posto do sinal.',

  finalLead:'Na armação de ferro à esquerda, escolha o desvio por onde o trem entra.',
  fixture:[207,247],question:'Qual trilho você quer liberar?',
  signal:{x:1308,y:329},lever:{x:1321,y:713,otherSide:{x:1256,y:826},fixture:[629,322]},actions:['A','B','C'],variants:9,
  caseFor(v){
   const shift=Math.floor(v/3),train=v%3,key=track=>(track+shift)%3;
   const cutoff=['08h00','08h15','08h40'][train];
   return {shift,notes:['Quadro de hoje\n08h10 · Garça · passageiros\n08h20 · Tatu · carga\n08h35 · Íbis · passageiros\n09h00 · Lobo · passageiros',
    'Mapa · entrada → saída\nGarça: Ponte → Porto\nÍbis: Serra → Ponte\nLobo: Porto → Serra\nTatu: Ponte → Serra',
    'Na placa da máquina, as três letras indicam Ponte, Serra e Porto, nessa ordem.',
    '“O alarme tocou às '+cutoff+'. Reservem a via para o primeiro trem de passageiros que sair depois do alarme. Travem a entrada com a alavanca antes de abrir a saída.”'],
    display:'TRILHOS',answer:[key(train),key((train+2)%3)]};
  }
 })
});

// Each entry connects a painted silhouette to its solid floor rectangles.
// Several bases can support the same transformer. A shelf and its chair keep
// separate depth tests even where the two drawings overlap.
function bindFurniture(stage,parts,clearance){
 stage.furnitureBases=parts.map(part=>part==null?null:[part].flat().map(i=>stage.footprints[i]));
 stage.furnitureClearance=clearance;
}
bindFurniture(pharmacy,[0,1,2,3,4,5,6,7],[38,38,38,38,38,38,38,38]);
bindFurniture(laundry,[0,1,2],[30,30,26]);
const furnitureByRoom={
 'radio.jpg':[[0,1,2,3,5,6,4,4,4,4],[26,19,26,19,23]],
 'oficina.jpg':[[[3,4],0,1,2,5,6],[28,19,19,26,26]],
 'arquivo.jpg':[[0,1,2,3,4],[38,38,38,20,20]],
 'subestacao.jpg':[[[0,1],[2,3],null,null,[4,5]],[30,30,30,30]],
 'estufa.jpg':[[0,1,2,3,4],[28,28]],
 'terminal.jpg':[[0,3,1,4,2,5,6,7],[26,26,28,26,26]],
 'bagagem.jpg':[[0,1,2],[30,30,24]],
 'triagem.jpg':[[0,1,2],[30,26,34]],
 'sinais.jpg':[[0,1],[28,30]]
};
for(const stage of levels.slice(2))bindFurniture(stage,...furnitureByRoom[stage.image]);


// Seconds for 3 and 2 stars. Allow for a quiet route, reading and deduction,
// not just the time it takes to cross the room. A completed run always earns 1.
const stageTimeTargets=[null,
 [75,120],  // Farmácia, including the first tutorial actions
 [100,165], // Lavanderia, including the drum and the two pins
 [130,210], // Rádio Farol
 [190,280], // Oficina
 [180,270], // Arquivo
 [205,310], // Subestação
 [230,335], // Estufa
 [215,320], // Rodoviária
 [170,260], // Guarda-volumes
 [220,330], // Triagem de Cargas
 [235,345]  // Pátio de Sinalização
];
function stageTimeResult(number,seconds){
 const targets=Number.isInteger(number)?stageTimeTargets[number]:null;
 const [threeStarSeconds,twoStarSeconds]=targets??[null,null];
 const timed=Boolean(targets)&&Number.isFinite(seconds)&&seconds>=0;
 return {stars:timed&&seconds<=threeStarSeconds?3:timed&&seconds<=twoStarSeconds?2:1,threeStarSeconds,twoStarSeconds};
}

// Replays deal all four case files before starting a fresh shuffled deck.
function roomProgress(storage){
 let version=0;
 const memory=new Map(),key=(n,part)=>'passo-morto.v1.'+n+'.'+part;
 function read(k){try{return storage?.getItem(k)??memory.get(k)}catch{return memory.get(k)}}
 function put(k,v){version++;memory.set(k,v);try{storage?.setItem(k,v)}catch{}}
 function best(n){for(const i of [3,2,1])if(read(key(n,'star'+i)))return i;return 0}
 function hints(n){for(const i of [3,2,1])if(read(key(n,'hint'+i)))return i;return 0}
 function bestTime(n){
  const k=key(n,'bestTime');
  const valid=saved=>typeof saved==='string'&&saved.trim()!==''&&Number.isFinite(Number(saved))&&Number(saved)>=0?Number(saved):Infinity;
  const seconds=Math.min(valid(read(k)),valid(memory.get(k)));
  return Number.isFinite(seconds)?seconds:null;
 }
 function finish(n,stars){put(key(n,'star'+stars),'1');return best(n)}
 function finishTimed(n,seconds){
  const result=stageTimeResult(n,seconds);
  if(result.threeStarSeconds===null)return {...result,bestStars:0,bestTime:null};
  const bestStars=finish(n,result.stars),previous=bestTime(n);
  if(Number.isFinite(seconds)&&seconds>=0&&(previous===null||seconds<previous))put(key(n,'bestTime'),String(seconds));
  return {...result,bestStars,bestTime:bestTime(n)};
 }
 return {best,hints,bestTime,finish,finishTimed,get version(){return version},
  buy(n,tier){
   if(n<3||tier<1||tier>3||tier!==hints(n)+1||tier>best(n-1))return false;
   put(key(n,'hint'+tier),'1');return true;
  },
  deal(n){
   const k=key(n,'deck');let saved;
   try{saved=JSON.parse(read(k))}catch{}
   let pool=saved?.pool,last=saved?.last;
   if(!Array.isArray(pool)||!pool.length){
    pool=[0,1,2,3];
    for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
    if(pool[0]===last)[pool[0],pool[1]]=[pool[1],pool[0]];
   }
   const pick=pool.shift();put(k,JSON.stringify({pool,last:pick}));return pick;
  }
 };
}
const campaign=roomProgress((()=>{try{return localStorage}catch{return null}})());

const bridgeFiles=[
 ['O contrapeso do portão precisa de 15 kg ao todo. O suporte vazio já pesa 4 kg.',11],
 ['Uma ponta leva três sacos de 4 kg cada. Ponha o mesmo peso na outra ponta.',12],
 ['O conjunto do motor deve pesar 17 kg. A armação pesa 4 kg. Separe o restante na balança.',13],
 ['São duas cargas iguais na placa de 18 kg. A balança segura só a parte de uma delas.',9]
];
const archiveFiles=[
 ['No cofre, começo pelo último puxador e termino pelo primeiro.',a=>a.slice().reverse()],
 ['Primeiro o puxador com menos furos, por último o com mais.',a=>a.slice().sort((x,y)=>x-y)],
 ['O puxador do meio vem primeiro. Depois uso o da direita e por fim o da esquerda.',a=>[a[1],a[2],a[0]]],
 ['Cada puxador tinha cinco furos. Os pontos são os furos abertos. A senha conta os que foram tampados, da esquerda para a direita.',a=>a.map(n=>5-n)]
];
const powerFiles=[
 ['As duas máquinas do meio precisam de luz. As pontas ficam desligadas.',3,6],
 ['A trabalha com C. Hoje elas descansam. Os outros dois circuitos mantêm a porta ligada.',3,10],
 ['O motor da esquerda e o da direita estão longe um do outro. Ligue só esses dois para puxar a porta.',6,9],
 ['Quatro equipes vão usar a passagem, uma por circuito. Nenhuma pode ficar no escuro.',5,15]
];
const waterFiles=[
 ['O vaso grande precisa de duas doses de 2 litros. O balde pequeno pode ficar com o resto.',4,null],
 ['Um vaso cheio leva 5 litros. Regaram com 3 ontem. Separe no balde maior só o que falta.',2,null],
 ['Há 4 litros para repartir. A muda do balde pequeno recebe 3. Deixe o restante no balde maior.',1,3],
 ['São dois canteiros. Encha o balde maior e deixe só 1 litro no menor para o canteiro de sombra.',5,1]
];
const carrierSignature='\n\nNo canto está impresso: Viação Ipê.';
const ticketFiles=[
 ['A plataforma Sul fechou. Nosso ônibus sai vinte minutos depois da hora carimbada.', '22h50'],
 ['A plataforma Norte está em obras. O carimbo marca a chegada. A viagem dura meia hora. Descubra a hora da partida.', '23h40'],
 ['O guichê da plataforma Sul fechou. Depois do carimbo, foram duas paradas de dez minutos até a partida.', '23h20'],
 ['Só a plataforma Sul recebe ônibus hoje. A partida foi antecipada em vinte minutos em relação à hora do carimbo.', '00h00']
];
const luggageFiles=[
 ['“Cruzei duas fitas onde a minha mala rasgou.”','As chaves mudaram uma gaveta para a direita. A ordem é Sol, Lua, Raio. Depois do Raio, volta ao Sol.'],
 ['“A minha mala está ao lado da que foi remendada, na mesma esteira.”','Para achar a chave, use o desenho da mala da passageira.'],
 ['“Dividimos a esteira com a mala remendada. A nossa chave é a reserva dessa esteira.”','Para a reserva, use o desenho que não aparece em nenhuma das duas malas da esteira.'],
 ['“Viajei com minha irmã. Nossas malas foram parar em esteiras diferentes, mas têm o mesmo desenho.”','As chaves que formam um par ficam juntas na gaveta que tem o desenho das duas malas.']
];
const railFiles=[
 ['O alarme tocou às 08h15. Reservem a via para o primeiro trem de passageiros que sair depois dele.',1],
 ['Nosso grupo já está na estação de chegada. Recebam o trem de passageiros que chegar primeiro.',1],
 ['O túnel fechou às 08h30. O resgate vem no último trem de passageiros que saiu antes disso.',0],
 ['A viagem do resgate leva mais de meia hora e menos de cinquenta minutos. É um trem de passageiros.',2]
];
function setRoomCase(level,s,n,v){
 if(!s)return;
 s.file=v;s.heldPin=null;s.pinSet=false;s.pinAt=0;s.plateRead=false;s.replayDone=false;s.dispatchReady=false;s.preparedCrate=null;
 switch(level.number){
  case 3:{
   n.variant=radioCatalog.indexOf(radioFiles[v].decode(radioFiles[v].marks));
   s.paper=radioFiles[v].rule;
   const base=906+Math.floor(Math.random()*12),delta=[3,-4,6,-2][v];
   const mhz=value=>(value/10).toFixed(1).replace('.',',')+' MHz';
   s.target=base+delta;
   s.tuning=['O canal de teste é '+mhz(base)+'. O FAROL fica três traços pequenos acima.',
    'A antena reserva está em '+mhz(base)+'. O FAROL fica quatro traços pequenos abaixo.',
    'O FAROL fica bem no meio entre '+mhz(base)+' e '+mhz(base+12)+'.',
    'O mostrador antigo marcava '+mhz(base)+', dois traços a mais que o canal certo.'][v];break;
  }
  case 4:{
   [s.rule,s.target]=bridgeFiles[v];s.sample=[0,1,2,0][v];
   const long=v===1||v===3;
   s.paper='Virei a caixa de pinos na bancada. Agora estão todos misturados. Na mão parecem iguais, mas cada ponta deixa uma marca diferente na graxa do motor. Preciso olhar de perto.'+
    '\n\n'+(long?'O último pino que tentei tinha a ponta certa, mas era curto demais. Nem chegou ao outro lado da trava.':'Da última vez usei um pino comprido. Ele bateu no fundo e deixou a trava aberta.');
   n.variant=workshopPins.findIndex(pin=>pin.shape===s.sample&&pin.long===long);break;
  }
  case 5:{
   const digits=[1,2,3,4];
   for(let i=3;i>0;i--){const j=Math.floor(Math.random()*(i+1));[digits[i],digits[j]]=[digits[j],digits[i]]}
   const raw=digits.slice(0,3);s.marks=raw.join('');s.code=archiveFiles[v][1](raw).join('');s.rule=archiveFiles[v][0];break;
  }
  case 6:[s.rule,s.lamps,s.goal]=powerFiles[v];break;
  case 7:{
   [s.rule,s.target,s.smallTarget]=waterFiles[v];s.sample=[0,2,1,0][v];
   const request=['Escolha uma muda que beba um copo a mais que a da folha guardada.',
    'Escolha uma muda que beba um copo a menos que a da folha guardada.',
    'Preciso de uma muda que beba metade do que bebe a da folha guardada.',
    'Uma só muda nova deve beber tanto quanto três mudas da folha guardada.'][v];
   s.paper=request+'\nÁgua por muda: agulha, um copo. Coração, dois. Leque, três.';
   n.variant=[1,1,0,2][v];break;
  }
  case 8:{
   n.variant=v;s.paper=ticketFiles[v][0]+carrierSignature;
   const seq=s.sequence;
   s.callRule=['Chamadas de volta começam pelo último sinal e terminam no primeiro.',
    'O painel trocou as placas Sol e Lua. Onde soa Sol, aperte Lua. Onde soa Lua, aperte Sol. Mar continua igual.',
    'O primeiro sinal identifica a linha. Na resposta ele vem depois dos outros três.',
    'A catraca lê os sinais aos pares. Em cada par, responda ao segundo antes do primeiro.'][v];
   s.reply=[()=>seq.slice().reverse(),()=>seq.map(i=>i===2?2:1-i),()=>[...seq.slice(1),seq[0]],()=>[seq[1],seq[0],seq[3],seq[2]]][v]();
   break;
  }
  case 9:{
   const bags=s.bags[s.targetCart],idx=bags.findIndex(b=>b.taped);
   const stamp=bags[idx].mark,neighbor=bags[1-idx].mark;
   const marks=s.bags.flat().map(b=>b.mark);
   const duplicate=marks.find((a,i)=>marks.indexOf(a)!==i);
   s.notes=[luggageFiles[v][0]+carrierSignature,luggageFiles[v][1]];
   s.bothCarts=v===3;s.answer=[[(stamp+1)%3,neighbor,3-stamp-neighbor,duplicate][v]];break;
  }
  case 10:{
   const routeWeather=[0,2,-1,3][v],cooling=[3,3,2,4][v];
   for(const box of s.boxes){
    const bags=(s.temp-box.high)/3;
    box.high=s.temp+routeWeather-cooling*bags;box.low=box.high-1;
   }
   s.weather=routeWeather;s.cooling=cooling;
   const journey=['A viagem é coberta. A temperatura fica igual.',
    'O furgão fica no sol. A viagem aquece cada caixa em 2 °C.',
    'A viagem é de madrugada. Lá fora a carga esfria mais 1 °C.',
    'O barco ou o trem espera na doca quente. Some 3 °C até a entrega.'][v];
   s.notes[0]+=' '+journey;
   s.notes[2]=s.notes[2].replace('em 3 °C','em '+cooling+' °C');break;
  }
  case 11:{
   const [rule,train]=railFiles[v],key=i=>(i+s.shift)%3;
   s.notes[0]='Quadro de hoje · partida / chegada\nGarça · 08h10 / 09h05 · passageiros\nTatu · 08h20 / 08h50 · carga\nÍbis · 08h35 / 09h00 · passageiros\nLobo · 09h00 / 09h45 · passageiros';
   s.notes[2]='Na armação de ferro, da esquerda para a direita: Ponte, Serra e Porto. Letras gravadas, na mesma ordem: '+[0,1,2].map(i=>'ABC'[key(i)]).join(' · ')+'.';
   s.notes[3]=rule+' Com a entrada marcada, trave a roda do freio na vagoneta. Depois monte a saída. Quando a lanterna do guarda parar de piscar e ficar acesa, levante o semáforo.';
   s.answer=[key(train),key((train+2)%3)];break;
  }
 }
 s.replay=replayOperation(level.number,s,v);
 if(level.number===5&&s.replay)s.rule=s.replay.instruction;
}


function reasoningHint(stage,s,tier,run){
 const gentle=tier===2,v=s.file,step=run?.inquiry?.step;
 if(run?.alarm?.active){
  if(!run.alarm.hasTag)return gentle?'O painel dá a regra. Uma ficha da sala fornece os valores para aplicar essa regra.':run.level.trap.leads[0];
  return gentle?({sequence:'Anote a ordem antes de mexer no painel.',select:'Confira no papel quais dois contatos precisam ficar ligados.',measure:'Compare cada leitura com o valor esperado para aquele contato.',coupled:'Ao mexer numa chave, observe quais luzes mudam juntas.'}[run.alarm.kind]):run.alarm.rule;
 }
 if(run?.powered)return 'A passagem já está liberada. Siga o objetivo até a saída.';
 if(step>=3)return run.level.investigation.leads[step];
 if(stage===5&&s.open)return 'O cofre abriu. Pegue a chave lá dentro.';
 if(stage===9&&run?.hasKey)return 'A chave é da cortina. A roda fica junto à grade de enrolar.';
 if(stage===10&&s.readyToShip)return 'O cliente vai buscar a caixa no barco ou no trem? Confira as palavras do pedido antes de operar o transporte.';
 if(stage===11&&s.routeSet)return s.signalAt==null?'Peça passagem no poste listrado para chamar o guarda.':'Veja a lanterna do vagão, a luz do poste ou o aviso no painel. Após duas piscadas, confirme com a luz acesa direto.';
 if(stage===9&&s.keyDrawerOpen)return 'Abra a gaveta que você destravou e pegue a chave.';
 if(stage===11&&!s.dispatchReady&&s.entered===1)return s.clamped?'A entrada está travada. Use o mapa e a placa para marcar a saída no painel.':'A entrada já está marcada. O freio de mão da vagoneta segura o vagão nessa posição.';
 if(stage===4&&step===2&&!s.pinSet)return 'Tente o pino no próprio motor. Veja se a ponta passa pela borda e se alcança a trava.';
 if(stage===4&&step===2&&!s.plateRead)return 'Uma placa saiu de trás do motor. Leia o que ficou à mostra.';
 if(run?.activeReplay&&(step===2||s.read===true||s.dispatchReady)){
  const task=s.replay;
  if(!gentle)return task.instruction;
  return {scale:'A tara é o ajuste que faz o visor marcar zero quando o prato está vazio.',antenna:'Primeiro maximize o eco. Só então compare a voz em cada potência.',pipes:'Siga o caminho a partir da entrada. Corrija a primeira saída que desvia a água.',bus:'Um ônibus que chega cedo ao terminal não ajuda se partir antes de você chegar à conexão.',order:'Descubra o que precisa acontecer antes de cada etapa. Você pode desfazer a última.',test:'Compare os dois resultados. Que peça faz parte de todos os pares que deram positivo e de nenhum dos negativos?',divide:'Separe primeiro a quantidade conhecida. Reparta o restante a partir das relações da pista.'}[task.kind];
 }
 if(step<2&&stage===4)return gentle?'A marca na graxa e a última tentativa de quem escreveu o bilhete contam coisas diferentes.':'Conte os cantos do encaixe para escolher a ponta. O bilhete conta se o último pino sobrou ou ficou curto.';
 if(step<2&&stage===6)return gentle?'A lista de peças e o desenho começam por pontas diferentes.':'Leia a peça a partir do contato de baixo antes de comparar com os pares.';
 if(step<2&&stage===7)return gentle?'A anotação usa a folha guardada como medida. Descubra quantos copos ela representa.':'Transforme o formato da folha em copos, faça a conta do jardineiro e só então escolha a muda.';
 if(step===2&&stage===3)return gentle?'Um traço do rádio representa um décimo. Descubra para qual lado mover o botão.':
  ['Suba três passos de 0,1 a partir do canal de teste.','Desça quatro passos de 0,1 a partir da antena reserva.','Conte os passos entre os dois canais e ande só metade.','O mostrador antigo marcava a mais. Recue dois passos pequenos.'][v];
 if(step===2&&stage===8)return gentle?'Anote a chamada inteira antes de responder. Só depois aplique a regra da catraca.':s.callRule;
 if(stage===5&&!run?.challengeState?.read&&run)return gentle?'A gaveta depende da data em que a pasta foi entregue.':'Acrescente os dois dias à data da chegada. Compare com as três faixas da ficha.';
 if(stage===10&&run&&!s.read.has(1)&&!gentle)return 'Uma faixa na etiqueta tem dois limites. Para decidir quanto gelo levar, falta saber a temperatura de partida.';

 switch(stage){
  case 3:return gentle?'As marcas são o que o gravador registrou. O diário explica o que aconteceu com a gravação.':
   ['Comece pela marca mais à direita.','Troque cada longo por curto e cada curto por longo.','Cubra a primeira marca da fita.','Tape a última marca e leia o que sobrou.'][v];
  case 4:return gentle?'Descubra quanto da carga precisa vir dos pesos soltos.':
   ['Desconte o suporte dos 15 kg.','Some três grupos de quatro.','Desconte os quatro quilos da armação.','Divida o total da placa entre duas cargas iguais.'][v];
  case 5:return gentle?'Anote três números, um por puxador. O relatório explica como eles viram a senha.':s.rule+' Experimente primeiro no papel.';
  case 6:return gentle?'Uma luz que muda duas vezes volta ao começo.':'Só o primeiro botão muda A e só o último muda D. Acerte as pontas e olhe o meio.';
  case 7:return gentle?'Um balde mede o espaço livre do outro. O que sobra também é uma medida.':
   ['Encha o pequeno e despeje no maior duas vezes. Observe o que sobra.','Encha o maior e use água dele para encher o pequeno.','Duas cargas de 3 L não cabem em 5 L. Aproveite o que sobrou no pequeno.','Despeje dois baldes pequenos no maior. O segundo só cabe em parte.'][v];
  case 8:return gentle?'Risque a plataforma fechada. O carimbo marca algo antes ou depois da partida?':
   ['Some vinte minutos ao carimbo.','A viagem começou meia hora antes da chegada.','São duas esperas de dez minutos.','Vinte minutos antes de meia-noite ainda é no dia anterior.'][v];
  case 9:return gentle?'A fita identifica uma mala de referência. Leia quem ficou com a chave.':
   ['Avance uma posição na roda Sol, Lua, Raio.','Use a outra mala da mesma esteira.','Risque os dois desenhos dessa esteira. Qual sobrou?','Compare os quatro desenhos e procure o único repetido.'][v];
  case 10:return gentle?'Separe rota e turno. Depois calcule a temperatura na chegada.':
   'Comece em '+s.temp+' °C, conte a mudança da viagem ('+(s.weather>=0?'+':'')+s.weather+' °C) e tire '+s.cooling+' °C por bolsa. Compare com os limites da etiqueta.';
  case 11:return gentle?'O trem de carga não leva o grupo. O recado pede a hora de partida ou de chegada?':
   ['Compare as partidas depois do alarme.','Compare as chegadas, mesmo quando a ordem de partida for outra.','Descarte quem saiu depois do fechamento. Dos restantes, qual saiu por último?','Subtraia a partida da chegada em cada linha de passageiros.'][v];
 }
}


// Each case has its own physical operation. Its instructions are uncovered by
// the preceding interaction and remain in the journal for the current visit.
function replayOperation(room,s,v){
 if(v===0)return null;
 const order=(title,instruction,parts,answer)=>({kind:'order',title,instruction,parts,answer,placed:[]});
 const distribute=(title,instruction,parts,answer,unit)=>({kind:'divide',title,instruction,parts,answer,unit,placed:[],total:answer.reduce((a,b)=>a+b,0)});
 const diagnose=(title,instruction,parts,positive,negative)=>({kind:'test',title,instruction,parts,positive,negative,target:Math.floor(Math.random()*parts.length),tests:0});
 switch(room){
 case 3:
  if(v===1)return order('Montagem da chamada','A gravação está em três trechos. Quem escuta precisa saber quem fala antes de ouvir o pedido. O sinal de fim vem depois da mensagem. Monte a fita e transmita.',['Pedido de ajuda','Fim da chamada','Nome da rádio'],[2,0,1]);
  if(v===2)return {kind:'antenna',title:'Antena de retorno',instruction:'A fita tem um apito de teste. Gire a antena até ouvir o eco mais forte. Depois ajuste a potência até a voz da cabine ficar limpa e responda.',parts:['Girar à esquerda','Girar à direita','Potência −','Potência +','Responder'],direction:0,bearing:1+Math.floor(Math.random()*7),power:1,ideal:2+Math.floor(Math.random()*3)};
  return distribute('Bateria do rádio','A fita pede dois pulsos no farol da cabine. A antena precisa do dobro do farol, e o rádio de escuta fica com o resto. Divida a carga e ligue o transmissor.',['Farol','Antena','Escuta'],[2,4,1],'cargas');
 case 4:
  if(v===1)return {kind:'scale',title:'Calibrar a balança',instruction:'A placa pede a caixa de reposição de 12 kg. A balança vazia saiu do zero. Corrija a tara com o prato vazio e pese as duas caixas antes de separar a que serve no motor.',parts:['Tirar caixa','Pôr caixa A','Pôr caixa B','Tara −1','Tara +1','Separar caixa'],offset:Math.random()<.5?2:-2,load:-1,good:Math.floor(Math.random()*2),weighed:0};
  if(v===2)return diagnose('Peso rachado','O pino liberou a caixa de pesos. Um perdeu metal por dentro. Na balança, cada par é comparado com um par inteiro. Se o prato subir, o peso rachado faz parte daquele par. Separe-o para usar os outros no motor.',['A','B','C','D'],'O prato subiu','Equilíbrio');
  return distribute('Suportes do motor','A trava abriu dois suportes e revelou esta marca: “Distribua os pesos iguais. O lado da corrente precisa de dois a mais que o lado do eixo.” Leve os suportes montados ao motor.',['Corrente','Eixo'],[4,2],'pesos');
 case 5:{
  const marks=[...s.marks].map(Number),bins=['Esquerdo','Central','Direito'];
  if(v===1)return order('Três trincos','No relatório: “Os três puxadores do cofre travam um ao outro. Solte primeiro o que tem menos furos e termine pelo que tem mais. A fileira de etiquetas copia os puxadores da esquerda para a direita.”',bins,[0,1,2].sort((a,b)=>marks[a]-marks[b]));
  if(v===2)return diagnose('Contato da fechadura','O relatório explica o alarme mudo. A etiqueta do puxador central dá a leitura normal. Se o medidor passar um ponto dela, há um contato preso no par testado. Pressione o contato preso para liberar a porta.',['A','B','C','D'],(marks[1]+1)+' pontos',marks[1]+' pontos');
  return distribute('Pinos do cofre','O relatório descreve a fechadura reserva. Os três puxadores precisam de um pino para cada furo aberto na etiqueta da mesma posição. Conte os furos antes de distribuir os pinos.',bins,marks,'pinos');
 }
 case 6:
  if(v===1)return order('Partida do gerador','A peça nova trouxe de volta a linha de teste. O cabo só pode ser ligado com a linha desligada. O teste exige o cabo ligado e vem antes da partida do motor.',['Ligar cabo','Dar partida','Desligar linha','Testar cabo'],[2,0,3,1]);
  if(v===2)return diagnose('Cabo rompido','Com a peça no painel, a luz de teste já funciona. Só um cabo está rompido. Teste pares: a luz apaga se o cabo rompido estiver entre os dois. Escolha o cabo para ligar sua reserva.',['A','B','C','D'],'Luz apagada','Luz acesa');
  return distribute('Carga de emergência','A peça revelou a placa de distribuição. A luz da saída usa uma célula. O motor precisa de uma célula a mais que a trava. Use o conjunto inteiro.',['Luz','Motor','Trava'],[1,3,2],'células');
 case 7:
  if(v===1)return order('Preparo do vaso','Embaixo do vaso há um desenho de três camadas. A raiz fica entre os pedrinhos de drenagem e a cobertura de terra. Depois de montar o vaso, regue para ativar o sensor.',['Terra','Raiz','Regar','Pedrinhos'],[3,1,0,2]);
  if(v===2)return {kind:'pipes',title:'Caminho da água',instruction:'O vaso encaixou no irrigador. A água precisa atravessar o filtro e o medidor antes de chegar à raiz. Cada registro troca uma saída. Solte um pouco de água para descobrir até onde ela chega.',parts:['Virar entrada','Virar filtro','Virar medidor','Soltar água'],valves:0,last:'Tubos secos'};
  return distribute('Irrigação por gotejo','A etiqueta do vaso pede um copo para a raiz fina. A raiz grossa bebe o triplo. Guarde o resto no tanque para o sensor verificar que ainda há água.',['Raiz fina','Raiz grossa','Tanque'],[1,3,2],'copos');
 case 8:
  if(v===1)return order('Embarque por bilhete','O bilhete inteiro mostra três paradas: a Feira vem logo depois da Praça; o Terminal fica entre a Feira e a saída para a estrada. Registre as paradas a partir da Praça.',['Terminal','Praça','Estrada','Feira'],[1,3,0,2]);
  if(v===2)return diagnose('Leitor de passagem','O bilhete recomposto serve para testar as catracas. Só uma lê a tarja. Ao testar duas juntas, um toque significa que a leitora boa está nesse par. Encaminhe o bilhete à leitora boa.',['A','B','C','D'],'Um toque','Nenhum toque');
  return {kind:'bus',title:'Conexão da meia-noite',instruction:'O bilhete libera a primeira viagem às 23h40. O portão do outro terminal fecha à meia-noite. Escolha onde trocar de ônibus e qual partida pegar. É preciso chegar ao ponto antes da partida e ao terminal até 00h00.',parts:['Ir pela Praça','Ir pela Feira','Primeira partida','Última partida','Validar viagem'],stop:0,departure:0};
 case 9:
  if(v===1)return order('Envelope da chave','Na gaveta certa há um envelope preso pelo lacre e uma fita. A fita segura a aba por baixo do lacre. Só depois de levantar a aba dá para retirar a chave.',['Levantar aba','Soltar fita','Retirar chave','Romper lacre'],[3,1,0,2]);
  if(v===2)return diagnose('Chave presa no fundo','A gaveta reserva revelou quatro ganchos atrás de uma chapa. Só um tem uma chave. Balance pares de ganchos: um tilintar coloca a chave dentro daquele par. Puxe o gancho certo.',['A','B','C','D'],'Tilintou','Silêncio');
  return distribute('Balança das malas','O livro levou à gaveta das malas gêmeas. Para levantar a bandeja falsa, nivele os pratos com fichas iguais. O prato esquerdo já tem o peso de duas fichas; o direito está vazio. Use todas as fichas soltas.',['Esquerdo','Direito'],[2,4],'fichas');
 case 10:
  if(v===1)return order('Lacre de transporte','Dentro da caixa certa há uma cinta de viagem. A tampa prende o forro por dentro. A cinta passa sobre a tampa fechada e o selo cobre a emenda da cinta. Prepare a caixa para o despacho.',['Passar cinta','Pôr forro','Colar selo','Fechar tampa'],[1,3,0,2]);
  if(v===2)return diagnose('Vazamento no caixote','Na temperatura de viagem, uma das bolsas começou a vazar. Pressione pares de bolsas sobre papel seco. Uma mancha significa que a bolsa furada está nesse par. Troque a bolsa antes do despacho.',['A','B','C','D'],'Papel molhado','Papel seco');
  return distribute('Calços para a viagem','Na tampa da caixa preparada há uma marca de carga. O lado da alça precisa de dois calços a mais que o lado do selo. Guarde um calço de reserva e use os demais para firmar a caixa.',['Alça','Selo','Reserva'],[4,2,1],'calços');
 case 11:
  if(v===1)return order('Licença de passagem','Com a rota montada, o posto de destino pediu a licença. O posto só confirma uma via que já recebeu. O trem precisa se identificar antes de informar a via, e a partida depende da confirmação.',['Informar via','Dar partida','Identificar trem','Receber confirmação'],[2,0,3,1]);
  if(v===2)return diagnose('Relé do sinal','O trem já tem entrada e saída reservadas, mas o sinal continua vermelho. Só um relé falhou. Teste-os aos pares: se o sinal ficar vermelho, um dos dois falhou. Acione sua reserva.',['A','B','C','D'],'Vermelho','Verde');
  return distribute('Freios de manobra','O maquinista pediu pelo rádio um plano para a descida. No painel, reserve uma unidade de freio para a locomotiva. O vagão carregado usa o dobro do vagão vazio. Use todas as unidades.',['Locomotiva','Carregado','Vazio'],[1,4,2],'unidades');
 }
}
function replayLabels(task){
 if(!['test','order','divide'].includes(task.kind))return task.parts;
 if(task.kind==='test')return ['Testar '+task.parts[0]+' + '+task.parts[1],'Testar '+task.parts[0]+' + '+task.parts[2],...task.parts];
 return [...task.parts,'Desfazer','Conferir'];
}
function replayView(task){
 if(task.kind==='scale'){
  const kg=task.offset+(task.load<0?0:task.load===task.good?12:14);
  return {value:(task.load<0?'Prato vazio':'Caixa '+('AB'[task.load]))+' · '+kg+' kg',detail:'Caixas pesadas com a tara certa: '+((task.weighed&1)+((task.weighed>>1)&1))+'/2'};
 }
 if(task.kind==='antenna'){
  const gap=Math.abs(task.direction-task.bearing),signal=4-Math.min(gap,8-gap);
  const voice=signal<4?'Voz distante':task.power<task.ideal?'Voz fraca':task.power>task.ideal?'Voz distorcida':'Voz limpa';
  return {value:['N','NE','L','SE','S','SO','O','NO'][task.direction]+' · eco '+signal+'/4 · potência '+task.power,detail:voice};
 }
 if(task.kind==='pipes')return {value:['Entrada → '+(task.valves&1?'filtro':'dreno'),'Filtro → '+(task.valves&2?'depósito':'medidor'),'Medidor → '+(task.valves&4?'raiz':'ralo')].join('\n'),detail:task.last};
 if(task.kind==='bus'){
  const feira=task.stop===1,late=task.departure===1;
  const transfer=feira?'23h46':'23h51',bus=feira?(late?'00h02':'23h48'):(late?'00h05':'23h50');
  const arrival=feira?(late?'00h11':'23h57'):(late?'00h15':'00h00');
  return {value:'Chega à '+(feira?'Feira':'Praça')+' às '+transfer+'\nÔnibus: '+bus+' → terminal: '+arrival,detail:'Compare o horário da troca e a hora de fechar o portão.'};
 }
 if(task.kind==='test'){
  const traces=[0,1].map(k=>{
   const included=task.target===0||task.target===k+1;
   return replayLabels(task)[k]+' → '+(task.tests&(1<<k)?included?task.positive:task.negative:'a medir');
  });
  return {value:traces.join('\n'),detail:'Teste os dois pares antes de escolher.'};
 }
 if(task.kind==='order')return {value:task.placed.map(i=>task.parts[i]).join(' → ')||'Nenhuma etapa marcada',detail:task.placed.length+' de '+task.answer.length+' etapas'};
 const bins=task.parts.map((label,i)=>label+': '+task.placed.filter(j=>j===i).length);
 return {value:bins.join(' · '),detail:'Restam '+(task.total-task.placed.length)+' '+task.unit+'. Toque em um lugar para colocar uma unidade.'};
}
function applyReplay(task,i){
 if(task.kind==='scale'){
  if(i<=2)task.load=i-1;
  if((i===3||i===4)&&task.load===-1)task.offset=Math.max(-5,Math.min(5,task.offset+(i===3?-1:1)));
  if(!task.offset&&task.load>=0)task.weighed|=1<<task.load;
  if(i===5)return task.weighed===3&&!task.offset&&task.load===task.good?'won':'error';
  return;
 }
 if(task.kind==='antenna'){
  if(i<2)task.direction=(task.direction+(i?1:7))%8;
  else if(i<4)task.power=Math.max(1,Math.min(5,task.power+(i===2?-1:1)));
  else return task.direction===task.bearing&&task.power===task.ideal?'won':'error';
  return;
 }
 if(task.kind==='pipes'){
  if(i<3){task.valves^=1<<i;task.last='Registro virado.';return}
  if(task.valves===5)return 'won';
  task.last=!(task.valves&1)?'A água saiu pelo dreno da entrada.':task.valves&2?'O filtro encheu o depósito.':'A água passou pelo medidor e caiu no ralo.';
  return;
 }
 if(task.kind==='bus'){
  if(i<2)task.stop=i;
  else if(i<4)task.departure=i-2;
  else return task.stop===1&&task.departure===0?'won':'error';
  return;
 }
 if(task.kind==='test'){
  if(i<2){task.tests|=1<<i;return}
  if(task.tests===3)return i-2===task.target?'won':'error';
  return;
 }
 const size=task.parts.length;
 if(i===size){task.placed.pop();return}
 if(i<size){
  const capacity=task.kind==='order'?task.answer.length:task.total;
  if(task.placed.length<capacity)task.placed.push(i);
  return;
 }
 const good=task.kind==='order'?task.placed.length===task.answer.length&&task.answer.every((v,j)=>v===task.placed[j]):
  task.answer.every((v,j)=>v===task.placed.filter(n=>n===j).length);
 return good?'won':'error';
}

// These notes describe how to use a record even when it is found out of order.
const recordUse={
 9:['Procure nas esteiras as malas que combinam com o bilhete. O livro do guichê conta como os desenhos das malas levam às gavetas.',
    'Use esta regra nas malas descritas no bilhete da passageira. Compare os desenhos antes de abrir uma gaveta.'],
 10:['Compare o horário do pedido com o livro dos turnos e o destino com as etiquetas das caixas.',
    'Use esta leitura como ponto de partida. O pedido conta o que acontece no caminho e o livro diz quanto cada bolsa de gelo esfria a caixa.',
    'Use a hora do pedido para identificar o selo. Depois compare a temperatura da viagem com os limites da etiqueta.'],
 11:['A ordem junto à lanterna do vagão explica qual viagem interessa. Use os horários para identificar o trem e procure seu caminho no mapa.',
    'Depois de identificar o trem pelo recado e pelos horários, anote por onde entra e por onde sai. A placa de ferro indica qual alavanca atende cada trilho.',
    'Os nomes seguem da esquerda para a direita na armação de ferro. Compare com as letras e com a rota do mapa.',
    'Procure na lista a viagem que atende ao recado. Use o mapa para seguir esse trem até os trilhos de entrada e de saída.']
};

// Entries belong to the place just inspected; the next photo is its enclosure.
const photoTrail={
 5:['No índice das pastas, o vigia anotou: “As marcas da fechadura ficaram nos três puxadores do arquivo de metal.”'],
 6:['A porta do armário guarda a ficha da máquina 1. A foto mostra o cilindro que recebeu a peça antiga.','No cilindro, a etiqueta de troca manda conferir a porcelana na prateleira de peças.','A caixa de reposição está vazia. No fundo há uma foto da peça montada no painel junto à saída.'],
 7:['Na prateleira ficou a lista de vasos que precisavam de água. A foto ao lado mostra onde o jardineiro começou a regar.','Perto da mangueira ele anotou: “Deixei a próxima etiqueta no vaso de samambaia.”','A etiqueta da samambaia diz que a amostra foi guardada com a terra nova.','O saco aberto traz o destino do lote: o canteiro de flores roxas, onde ficou a folha de referência.'],
 8:['Ao lado do telefone, alguém anotou que entregou um bilhete rasgado no guichê.','No guichê há um registro de achados. A passageira seguiu até o mapa para refazer o caminho.','Uma marca no mapa mostra onde ela esperou: ao lado do vaso perto da entrada.','Atrás do vaso há uma anotação da limpeza: “O papel caiu perto dos bancos.”','No banco ficou um recibo de achados. A outra metade do bilhete foi guardada no carrinho de malas.']
};
