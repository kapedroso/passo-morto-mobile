"use strict";
const el=id=>document.getElementById(id),canvas=document.querySelector('canvas');
let ctx=canvas.getContext('2d',{alpha:false});
const campaignRoute=typeof routeMap==='undefined'?null:routeMap;
const routeStageAllowed=number=>campaignRoute?Boolean(campaignRoute.stageAllowed(number)):number===pharmacy.number;
const routeStageUrl=number=>campaignRoute?.stageUrl(number)??('?fase='+number);
const phaseParams=new URLSearchParams(location.search),phaseParam=phaseParams.get('fase');
const stageNumber=phaseParam&&/^\d+$/.test(phaseParam)?Number(phaseParam):null;
const requestedStage=levels.find(stage=>stage.number===stageNumber);
const level=requestedStage?levels.reduce((unlocked,stage)=>
 stage.number<=requestedStage.number&&routeStageAllowed(stage.number)?stage:unlocked,pharmacy):pharmacy;
if(phaseParam!==null&&phaseParam!==String(level.number)){
 try{history.replaceState(history.state,'',routeStageUrl(level.number)+location.hash)}catch{}
}
document.body.dataset.level=String(level.number);
const game=new Pharmacy(level),keys=new Set(),stick={x:0,y:0},touch={run:false,act:false};
// The collectible is not one of the yard's four puzzle records.
const yardRouteSheet=level.number===11&&campaignRoute?{id:2,x:1432,y:320,artX:1431,artY:219}:null;
let yardRouteSheetTaken=Boolean(yardRouteSheet&&campaignRoute.sheetFound(yardRouteSheet.id)),yardRouteRaster=null;
const bg=new Image(),actors=new Image();
let scenery=bg,aiming=false,aimPoint=null;
let pickerWasPaused=false,lastTone=-1;
const phoneBrowser=(navigator.userAgentData?.mobile===true||/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent))&&
 (navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches);
let phoneEntry=phoneBrowser,autoFullscreenPending=false;
let briefing=Boolean(level.challenge),choosing=false,ready=false,paused=briefing||phoneEntry,audio=null,sound=false,previous=0;
function imgLoad(img,src){return new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=src})}
const roomFolder=['radio.jpg','oficina.jpg','arquivo.jpg','subestacao.jpg','estufa.jpg','terminal.jpg'].includes(level.image)?'assets/salas/':'assets/';
const cargoStock=level.challenge?.crateStations?new Image():null;
const artLoads=[imgLoad(bg,roomFolder+level.image),imgLoad(actors,'assets/atores-compactos.webp')];
const flashlightArt=new Image(),flashlightFingers=new Image(),flashlightLayout=globalThis.EncaixeLanterna;
if(flashlightLayout)artLoads.push(Promise.all([
 imgLoad(flashlightArt,'assets/efeitos/lanterna-nativa.png?v=1'),
 imgLoad(flashlightFingers,'assets/efeitos/lanterna-dedos.png?v=1')
]).catch(()=>{}));
let zombieArt=null;
if(globalThis.ArteZumbis)artLoads.push(ArteZumbis.load().then(art=>{zombieArt=art}).catch(error=>console.warn('Variantes dos zumbis não carregaram; usando o atlas original.',error)));
const baggageArt=level.challenge?.carts||level.challenge?.signal?new Image():null;
if(baggageArt)artLoads.push(imgLoad(baggageArt,'assets/guarda-volumes-objetos.png'));
const workshopArt=level.number===4?new Image():null;
if(workshopArt)artLoads.push(imgLoad(workshopArt,'assets/oficina-pecas.png'));
const radioTape=level.number===3?new Image():null;
if(radioTape)artLoads.push(imgLoad(radioTape,'assets/fita-radio.webp'));
const propSheet=level.number!==1&&level.number!==3?new Image():null;
if(propSheet)artLoads.push(imgLoad(propSheet,'assets/objetos-salas.webp'));
const propNames=['scale','clipboard','socket','safe','fuse','ticket','tags','key','needleLeaf','heartLeaf','fanLeaf','sensor','pocket','breakers','lever','thermometer','lock','drain','tape','card'];
const propCells=new Map(propNames.map((name,i)=>[name,[2+i%4*164,2+Math.floor(i/4)*164]]));
// Rasterize each painted prop once at its scene resolution. A close-up, a phone
// and the main view all sample the same texels, even with different transforms.
const propRasters=new Map();
function prop(paint,name,x,y,w,h,units=1){
 const width=Math.max(1,Math.round(w*units/1.5)),height=Math.max(1,Math.round(h*units/1.5));
 const key=name+'@'+width+'x'+height;
 let raster=propRasters.get(key);
 if(!raster){
  const [sx,sy]=propCells.get(name);
  raster=document.createElement('canvas');raster.width=width;raster.height=height;
  const sample=raster.getContext('2d');sample.imageSmoothingQuality='high';
  sample.drawImage(propSheet,sx,sy,160,160,0,0,width,height);
  propRasters.set(key,raster);
 }
 const smoothing=paint.imageSmoothingEnabled;paint.imageSmoothingEnabled=false;
 paint.drawImage(raster,x-w/2,y-h/2,w,h);paint.imageSmoothingEnabled=smoothing;
}
if(cargoStock)artLoads.push(imgLoad(cargoStock,'assets/expedicao.webp'));
Promise.all(artLoads).then(()=>{scenery=prepareScenery();ready=true;restoreYardRouteSheet();overlay();requestAnimationFrame(loop)}).catch(()=>{el('hint').textContent='Falha ao carregar os desenhos. Reabra a fase com a pasta assets ao lado.'});
document.title='Passo Morto · '+level.title;
el('map-title').textContent=level.title;
el('level-number').textContent='FASE '+String(level.number).padStart(2,'0');
if(level===laundry){
 document.querySelector('.cross').textContent='◉';
 canvas.setAttribute('aria-label','Lavanderia. Pegue a chave nos armários à esquerda e atravesse até a doca. WASD ou setas para andar, Shift para correr e Espaço para escapar de um agarrão.');
 el('other').href='?fase=1';el('other').textContent='Voltar à farmácia';
 el('cycle').hidden=false;
}
const tileButtons=[...el('tiles').querySelectorAll('button')];
function trialAction(index){
 if(paused||!ready||game.reading)return;
 game.challengeAction(index);if(cargoStock&&game.challengeState.sent!==paintedShipment)refreshCargo();
 if(game.reading)showReading();else canvas.focus();
}
const buttonCount=level.challenge?Math.max(6,level.challenge.actions.length,level.investigation?.choices.length??0):0;
const trialButtons=Array.from({length:buttonCount},(_,index)=>{
 const button=document.createElement('button');
 button.title='Tecla '+(index+1);
 button.onclick=()=>trialAction(index);el('trial-buttons').append(button);return button;
});
if(level.challenge){
 document.querySelector('.cross').textContent=level.challenge.mark;
 canvas.setAttribute('aria-label',level.title+'. '+(level.investigation?.intro??level.challenge.brief));
 el('clock').hidden=false;
}
const screenButton=el('fullscreen'),screenFeedback=el('screen-feedback');
const canFullscreen=()=>Boolean(document.fullscreenEnabled)&&typeof document.documentElement.requestFullscreen==='function';
screenButton.hidden=!canFullscreen();
document.addEventListener('fullscreenchange',()=>{
 const active=Boolean(document.fullscreenElement);
 screenButton.setAttribute('aria-pressed',String(active));
 screenButton.title=active?'Sair da tela cheia':'Tela cheia';
 screenButton.setAttribute('aria-label',screenButton.title);
 screenButton.querySelector('span').textContent=screenButton.title;
 screenFeedback.hidden=true;
 clearInput();previous=0;
});
async function setGameFullscreen(enter,quiet=false){
 if(screenButton.disabled)return;
 screenButton.disabled=true;
 if(quiet)autoFullscreenPending=true;
 try{
  if(enter)await document.documentElement.requestFullscreen({navigationUI:'hide'});
  else await document.exitFullscreen();
 }catch{
  if(!quiet){
   screenFeedback.textContent='O navegador bloqueou a mudança de tela. Você pode continuar jogando nesta janela.';
   screenFeedback.hidden=false;
  }
 }finally{autoFullscreenPending=false;screenButton.disabled=false}
}
screenButton.onclick=()=>setGameFullscreen(!document.fullscreenElement);
const optionalHints=level.number>1;
let openTier=0;
const previousStars=()=>level.number>1?campaign.best(level.number-1):0;
const availableHints=()=>1+previousStars();
const shop=el('hint-shop'),shopButtons=Array.from(shop.querySelectorAll('button'));
function foldClue(fold){
 el('lead-body').hidden=fold;
 el('lead-toggle').setAttribute('aria-expanded',String(!fold));
}
function resetHint(){openTier=0;setLabel('current-lead','');foldClue(true)}
resetHint();
el('lead-toggle').onclick=()=>{
 if(!el('lead-body').hidden){resetHint();return}
 foldClue(false);openTier=1;updateHints();
 if(level.number===2&&!paused&&!game.reading&&!game.mechanism&&!game.grip&&previousStars()>0)
  startCoach('hints',shopButtons[0],'Dicas da próxima fase','“Onde começar” é grátis. Cada estrela do seu melhor resultado na fase anterior libera mais uma dica.');
};
shopButtons.forEach((button,i)=>{button.onclick=()=>{
 const tier=i+1;
 if(tier>availableHints())return;
 openTier=tier;updateHints();el('lead-body').scrollTop=0;
}});
function routeHint(tier){
 if(tier<=1)return currentLead();
 if(level===laundry){
  if(game.powered)return 'Siga até a porta embaixo da placa DOCA.';
  if(game.hasKey)return tier===2?'O painel ao lado da porta precisa levar a corrente da entrada ao motor.':
   tier===3?'Comece pela curva que recebe a entrada. Se a peça não acendeu, confira a ligação com a peça anterior.':
   'Observe por qual lado a curva acesa termina. Gire a peça ao lado para encontrar essa ponta e repita até o motor.';
  return tier===2?'Procure o armário no alto à esquerda. Na grelha, aproveite a centrífuga.':
   tier===3?'Espere o ponteiro ficar na faixa clara antes de firmar o pino. São dois pinos.':
   'Depois do primeiro pino, a faixa muda de lugar. Se errar, espere o aviso sumir e tente de novo.';
 }
 const hint=reasoningHint(level.number,game.challengeState,tier===2?2:3,game)??currentLead();
 if(tier<4)return hint;
 const check=game.alarm?.active?'Confira a ordem pedida antes de aceitar no painel.':
  ({3:'Compare com o diário antes de transmitir.',4:'Confira o encaixe e a medida da peça antes de usá-la.',
   5:'Relacione cada número à marca do puxador correspondente.',6:'Confira se está lendo as marcas na mesma direção da ficha.',
   7:'Compare a quantidade obtida com a etiqueta da muda.',8:'Confira se o horário é de chegada ou de partida.',
   9:'Identifique as marcas físicas da mala antes de testar a gaveta.',10:'Só despache depois de conferir rota, selo e temperatura.',
   11:'Leia a regra da partida antes de escolher o desvio.'}[level.number]??'Releia a pista antes de confirmar.');
 return hint+' '+check;
}
function updateHints(){
 if(!optionalHints){setLabel('lead-label','Dica');if(!el('lead-body').hidden)setLabel('current-lead',currentLead());return}
 const earned=previousStars(),capacity=1+earned;
 setLabel('lead-label','Dicas · '+capacity);
 if(el('lead-body').hidden)return;
 shop.hidden=false;
 setLabel('hint-wallet','Onde começar é grátis. '+earned+' de 3 estrelas da fase anterior liberam '+earned+' '+(earned===1?'dica extra.':'dicas extras.'));
 shopButtons.forEach((b,i)=>{
  const t=i+1;
  b.disabled=t>capacity;
  b.setAttribute('aria-pressed',String(t===openTier));
  const text=['Onde começar','Como pensar','Um empurrão','Confira antes de tentar'][i]+(t===1?' · Grátis':t>capacity?' · '+i+' ★':'');
  if(b.textContent!==text)b.textContent=text;
 });
 setLabel('current-lead',routeHint(Math.min(openTier||1,capacity)));
}
// The guide observes the room. It never gates a control, objective or exit.
const ftuePanel=level.number<=2?el('ftue'):null;
const ftueNodes=ftuePanel?[el('ftue-step'),el('ftue-title'),el('ftue-copy'),el('ftue-skip')]:[];
const ftueReplay=ftuePanel?el('ftue-replay'):null;
const ftueMedia=ftuePanel?matchMedia('(any-pointer:coarse)'):null;
let ftueInput=null;
const ftueKey='passo-morto.ftue.v1.'+level.number;
const coachLayer=el('ftue-spot'),coachNote=el('ftue-spot-note'),coachOkay=el('ftue-understood'),coachSkip=el('ftue-spot-skip');
const coachSeen=new Set();
let coachKey='',coachAnchor=null,coachReplay=false;
function coachMemory(key,write=false){
 const id='passo-morto.coach.v2.'+key;
 if(write)coachSeen.add(key);
 if(coachSeen.has(key)&&!write)return true;
 for(const source of ['localStorage','sessionStorage'])try{
  if(write){window[source].setItem(id,'1');return true}
  if(window[source].getItem(id)==='1')return true;
 }catch{}
 return false;
}
function worldSpot(x,y,w,h){
 const bounds=canvas.getBoundingClientRect(),tr=ctx.getTransform();
 const px=bounds.left+(x*tr.a+tr.e)*bounds.width/canvas.width;
 const py=bounds.top+(y*tr.d+tr.f)*bounds.height/canvas.height;
 return {left:px-w/2,top:py-h/2,width:w,height:h};
}
function actorSpot(){
 const p=game.player;
 return worldSpot(p.x,p.y-66+29*p.low,48,54);
}
function canSpot(){
 const c=game.nearbyCan??game.canAction?.can??game.heldCan;
 return c?worldSpot(c.x,c.y-9,27,24):actorSpot();
}
function positionCoach(){
 if(coachLayer.hidden)return;
 const r=typeof coachAnchor==='function'?coachAnchor():coachAnchor?.getBoundingClientRect(),a=r?.width?r:actorSpot();
 const w=innerWidth,h=innerHeight,x=Math.max(8,Math.min(w-8,a.left+a.width/2)),y=Math.max(8,Math.min(h-8,a.top+a.height/2));
 const radius=Math.max(24,Math.min(Math.min(w,h)*.35,Math.hypot(a.width,a.height)*.56+5));
 const nW=coachNote.offsetWidth,nH=coachNote.offsetHeight,gap=12;
 let nx=x+radius+gap,ny=y-nH/2;
 if(nx+nW+8>w)nx=x-radius-nW-gap;
 if(nx<8){nx=x-nW/2;ny=y+radius+gap;if(ny+nH+8>h)ny=y-radius-nH-gap;}
 coachLayer.style.setProperty('--spot-x',x+'px');coachLayer.style.setProperty('--spot-y',y+'px');
 coachLayer.style.setProperty('--spot-radius',radius+'px');
 coachLayer.style.setProperty('--note-x',Math.max(8,Math.min(w-nW-8,nx))+'px');
 coachLayer.style.setProperty('--note-y',Math.max(8,Math.min(h-nH-8,ny))+'px');
}
function startCoach(key,anchor,title,copy){
 if(!coachLayer.hidden||coachSeen.has(key)||(!coachReplay&&coachMemory(key))||portraitPhone.matches)return false;
 coachKey=key;coachAnchor=anchor;keys.clear();resetTouch();releaseEscapeInput();previous=0;
 setLabel('ftue-spot-title',title);setLabel('ftue-spot-copy',copy);
 coachSkip.hidden=key==='hints';coachLayer.hidden=false;scoreClock();positionCoach();coachOkay.focus({preventScroll:true});return true;
}
function finishCoach(skip=false){
 if(coachLayer.hidden)return;
 coachMemory(coachKey,true);coachKey='';coachAnchor=null;coachLayer.hidden=true;scoreClock();
 if(skip)ftue?.dismiss();
 keys.clear();resetTouch();releaseEscapeInput();previous=0;canvas.focus({preventScroll:true});syncRoomAudio();
}
coachOkay.onclick=()=>finishCoach();
coachSkip.onclick=()=>finishCoach(true);
window.addEventListener('resize',positionCoach);
coachLayer.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 e.preventDefault();
 (document.activeElement===coachOkay&&!coachSkip.hidden?coachSkip:coachOkay).focus({preventScroll:true});
});
function ftueStorage(write=false){
 for(const name of ['localStorage','sessionStorage']){
  try{
   const storage=window[name];
   if(write){storage.setItem(ftueKey,'1');return true}
   if(storage.getItem(ftueKey)==='1')return true;
  }catch{}
 }
 return false;
}
function createFtue(stage,dismissed,remember){
 let active=!dismissed,stored=dismissed;
 let walked,sprinted,bodyStart,bodyTravel,noticedPeak,settled,grate,grateCrossed,foundLocker,lessonLamp,hasThrown;
 function reset(){
  walked=0;sprinted=0;bodyStart=null;bodyTravel=null;noticedPeak=0;settled=false;lessonLamp=false;hasThrown=false;
  grate=null;grateCrossed=false;foundLocker=false;
 }
 reset();
 function dismiss(){
  active=false;
  if(!stored){remember();stored=true}
 }
 function edge([l,t,r,b],x,y){
  return x<=l?0:y<=t?1:x>=r?2:y>=b?3:-1;
 }
 function observe(run,x,y,travelInput){
  const p=run.player,travel=Math.hypot(p.x-x,p.y-y);
  if(run.grip||run.canAction||run.service||(!travelInput&&travel>=.001)){bodyStart=null;grate=null;return}
  if(!travelInput||!p.moving||travel<.001||p.rise||p.descent)return;
  if(stage.number===1){
   walked+=travel;
   if(p.runAmount>.25)sprinted+=travel;
   if(bodyTravel!==null)return;
   const near=p.crouched&&p.low>=.9&&stage.beds.some(([bx,by])=>Math.hypot(p.x-bx,p.y-(by-26))<108);
   if(!near){bodyStart=null;return}
   bodyStart??={x:p.x,y:p.y};
   if(Math.hypot(p.x-bodyStart.x,p.y-bodyStart.y)>=76)bodyTravel=walked;
  }else if(!grateCrossed){
   const index=stage.grates.findIndex(rect=>inside(p,rect));
   if(grate&&index!==grate.index){
    const exit=edge(stage.grates[grate.index],p.x,p.y);
    if(grate.entry>=0&&exit>=0&&exit!==grate.entry&&Math.hypot(p.x-grate.x,p.y-grate.y)>=28)grateCrossed=true;
    grate=null;
   }
   if(index>=0&&!grate)grate={index,x,y,entry:edge(stage.grates[index],x,y)};
  }
 }
 function step(run,noticed,actualNotice=noticed){
  const thrown=run.cans.some(c=>c.flight)||run.pulses.some(w=>w.kind==='lure');
  if(thrown){
   if(run.pulses.some(w=>w.kind==='lure'))hasThrown=true;
   return 'can-watch';
  }
  if(run.canAction?.kind==='pickup')return 'can-pickup';
  if(run.heldCan&&!run.canAction)return aiming?'can-throw':'can-aim';
  if(stage.number===2){
   if(run.powered)return 'exit';
   if(run.hasKey)return run.mechanism==='circuit'?'circuit':'panel';
   if(run.mechanism==='lock')return 'pins';
   if(run.pins||run.nearbyMechanism==='lock')foundLocker=true;
   if(!foundLocker&&!hasThrown&&run.nearbyCan)return 'can-pickup';
   return grateCrossed||foundLocker?'locker':'grate';
  }
  const p=run.player,[l,t,r,b]=stage.exit;
  const nearExit=Math.hypot(p.x-(l+r)/2,p.y-(t+b)/2)<=160;
  if(nearExit)return 'exit';
  if(!lessonLamp&&walked>=34&&p.y>=743&&p.x<=295&&actualNotice<.37&&run.failFlashlight?.())lessonLamp=true;
  if(lessonLamp&&run.flashlight?.failed)return 'flashlight';
  if(bodyTravel===null){
   if(walked<34)return 'walk';
   if(!p.crouched&&sprinted<28&&walked<115)return 'run';
   return p.crouched?'bodies':'crouch';
  }
  if(noticed>.12)noticedPeak=Math.max(noticedPeak,noticed);
  if(!p.moving&&noticedPeak-noticed>=.10)settled=true;
  return settled||walked-bodyTravel>=90?'exit':'awareness';
 }
 return {get active(){return active},reset,dismiss,observe,step,replay(){active=true}};
}
const ftue=ftueNodes.length&&ftueNodes.every(Boolean)?
 createFtue(level,ftueStorage()||campaign.best(level.number)>0,()=>ftueStorage(true)):null;
const ftueIsTouch=()=>ftueInput===null?Boolean(ftueMedia?.matches):ftueInput==='touch';
function ftueLesson(step,touchUi,noticed){
 const stop=noticed>.12?'Perceberam seus passos. Pare um pouco. ':'';
 const interact=touchUi?'Toque em Interagir (mão), que mostra “Abrir” de perto.':'Chegue perto e pressione E para interagir.';
 const can={
  'can-pickup':[2,'Pegue uma latinha',touchUi?'Chegue perto e toque no botão da mão para pegar.':'Chegue perto e aperte E para pegar a latinha.'],
  'can-aim':[2,'Prepare o arremesso',touchUi?'Toque em Mirar no botão da mão.':'Use Q para mirar.'],
  'can-throw':[2,'Jogue para longe da rota',touchUi?'Toque num ponto de chão livre longe de você.':'Clique num ponto de chão livre longe de você.'],
  'can-watch':[2,'Passe pelo outro lado','O barulho ficou onde a lata bateu. Repare nos zumbis que reagem e aproveite a distração.']
 }[step];
 if(can)return can;
 if(level.number===1)return {
  walk:[1,'Primeiros passos',touchUi?'Arraste no chão para andar. A luz acompanha você. Os zumbis que você iluminar vão continuar à vista.':'Use WASD ou as setas para andar. A luz acompanha você. Os zumbis que você iluminar vão continuar à vista.'],
  flashlight:[2,'A lanterna apagou',touchUi?'Toque em Bater na lanterna. O tapa faz um ruído baixo.':'Aperte L para bater na lanterna. O tapa faz um ruído baixo.'],
  run:[3,'Experimente correr',touchUi?'Arraste e segure Correr. Compare o ponteiro do ruído com o de andar.':'Ande segurando Shift. Compare o ponteiro do ruído com o de andar.'],
  crouch:[4,'Abaixe-se',stop+(touchUi?'Toque em Abaixar antes de passar pelos corpos.':'Pressione C para abaixar antes de passar pelos corpos.')],
  bodies:[4,'Passe entre os corpos',stop+'Engatinhe pelo corredor e contorne os corpos. Se pisar neles, podem agarrar sua bota.'],
  awareness:[5,'Olhe o relógio de ruído',touchUi?'Ele mostra seu barulho. Assobie com o botão Assobiar para atrair os zumbis até você.':'Ele mostra seu barulho. Pressione R para assobiar e atrair os zumbis até você.'],
  exit:[6,'Procure a saída',stop+'Vá até a luz verde no alto à direita.']
 }[step];
 return {
  grate:[1,'Metal faz barulho',game.masked?'O HUD mostra “Passos encobertos”. Caminhe sobre a grelha enquanto a centrífuga gira.':
   'Veja “Centrífuga em” no HUD. Espere “Passos encobertos” e caminhe sobre o metal.'],
  locker:[2,'Procure o armário','O armário com cadeado fica no alto à esquerda. '+interact],
  pins:[3,'Firme os dois pinos','Aperte quando o ponteiro estiver na faixa clara.'],
  panel:[4,'Leve a chave ao painel','Os dois pinos estão firmes. Vá ao quadro ao lado da porta da doca. '+interact],
  circuit:[5,'Leve energia ao motor','Gire as quatro curvas. As que recebem energia acendem.'],
  exit:[6,'Saia pela doca','A energia chegou ao motor. Atravesse a porta de metal sob a placa DOCA.']
 }[step];
}
function renderFtue(noticed=0,actualNotice=noticed){
 if(!ftue)return;
 if(ftueReplay){
  ftueReplay.hidden=!ready||!paused||choosing||briefing||phoneEntry||game.outcome!=='play';
  const label=ftue.active?'Ver tutorial':'Rever tutorial';
  if(ftueReplay.textContent!==label)ftueReplay.textContent=label;
 }
 if(!ready||!ftue.active||paused||portraitPhone.matches||game.outcome!=='play'||game.reading||game.grip||!coachLayer.hidden){
  ftuePanel.hidden=true;return;
 }
 const step=ftue.step(game,noticed,actualNotice);
 if(step==='flashlight')el('flashlight-tap').hidden=false;
 ftuePanel.dataset.step=step;
 const [n,title,copy]=ftueLesson(step,ftueIsTouch(),noticed);
 const touchUi=ftueIsTouch(),spot={
  walk:actorSpot,flashlight:el('flashlight-tap'),run:touchUi?el('run'):el('awareness'),
  crouch:touchUi?el('crouch'):actorSpot,awareness:el('awareness'),
  grate:el('cycle'),pins:el('target-zone'),circuit:el('tiles'),
  'can-pickup':touchUi?el('mobile-use'):canSpot,'can-aim':touchUi?el('mobile-use'):actorSpot,'can-throw':actorSpot
 }[step];
 const begun=spot&&startCoach(level.number+':'+step,spot,title,copy);
 if(game.mechanism||begun){ftuePanel.hidden=true;return}
 setLabel('ftue-step','Guia · '+n+'/6');
 setLabel('ftue-title',title);setLabel('ftue-copy',copy);
 ftuePanel.hidden=false;
}
if(ftue){
 ftueNodes[3].onclick=()=>{ftue.dismiss();renderFtue();canvas.focus({preventScroll:true})};
 if(ftueReplay)ftueReplay.onclick=()=>{
  if(!ready||!paused||choosing||phoneEntry||briefing||game.outcome!=='play')return;
  ftue.replay();coachReplay=true;coachSeen.clear();pause();
 };
}
const clueTotal=level.records||level.photos?(level.photos?.length??0)+(level.records?.length??(level.challenge.drawers?2:1)):0;
const clueTrack=el('clue-track');
if(clueTotal){
 clueTrack.hidden=false;
 for(let i=0;i<clueTotal;i++)clueTrack.append(document.createElement('i'));
}
let shownClues=-1;
const reader=el('paper-reader');
let paperTrigger=null;
const consultClues=el('consult-clues'),journalList=el('journal-list');
consultClues.hidden=!level.challenge&&!level.key;
function clueName(page){
 if(page.kind!=='photo')return page.title;
 return photoTitle(page.index);
}
function hasPhotoEnclosure(page){
 if(!game.photoActive||game.photoIndex!==0||game.alarm?.active||page.kind==='observation')return false;
 if(level.challenge?.drawers)return page.title==='Relatório do vigia';
 return game.writtenFound===1;
}
function rememberClue(page){
 const papers=game.collectedPapers;
 if(papers.some(p=>p.kind===page.kind&&p.title===page.title&&p.index===page.index&&p.body===page.body))return;
 papers.push({...page,photoAtRead:game.photoIndex,hadEnclosure:hasPhotoEnclosure(page)});
}
function openJournal(){
 game.reading={kind:'journal',title:'Pistas encontradas',body:game.collectedPapers.length?'':'Você ainda não encontrou pistas nesta sala.'};
 showReading();
}
consultClues.onclick=()=>{
 if(!ready||paused||game.grip||game.reading||game.outcome!=='play')return;
 paperTrigger=consultClues;openJournal();
};
el('journal-back').onclick=openJournal;
function showReading(){
 const page=game.reading;if(!page)return;
 const journal=page.kind==='journal';
 if(!journal&&!paperTrigger)rememberClue(page);
 journalList.hidden=!journal;el('journal-back').hidden=!paperTrigger||journal;
 if(journal){
  journalList.replaceChildren(...game.collectedPapers.map(p=>{
   const b=document.createElement('button');b.type='button';b.textContent=clueName(p);
   b.onclick=()=>{game.reading=p;showReading()};return b;
  }));
 }
 clearInput();reader.dataset.kind=page.kind;
 el('paper-title').textContent=page.kind==='photo'?photoTitle(page.index):page.title;
 el('paper-origin').textContent=level.title;
 const finalPhoto=page.kind==='photo'&&page.index===level.photos.length;
 el('paper-text').textContent=finalPhoto?finalPhotoUse():page.body??'';
 el('paper-field').hidden=!page.drawer;
 const location=el('paper-location');location.hidden=!page.drawer;
 location.querySelector('strong').textContent=page.drawer??'';
 el('paper-signature').textContent=page.signature??'';
 el('paper-stamp').textContent=page.kind==='index'?'FICHÁRIO':page.kind==='letter'?'RECEBIDO':'';
 const volts=el('paper-voltages');volts.replaceChildren();volts.hidden=!page.voltages;
 for(const [name,value] of page.voltages??[]){
  const dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent=name;dd.textContent=value;volts.append(dt,dd);
 }
 if(journal)el('paper-evidence').hidden=true;else showEvidence(page);
 if(!reader.open)reader.showModal();
 el('put-paper-away').textContent=paperTrigger&&game.mechanism?'Voltar ao enigma':'Voltar à sala';
 if(!['plate','gauge'].includes(page.kind))fx('paper');
 reader.scrollTop=0;(journal&&journalList.firstElementChild||el('put-paper-away')).focus({preventScroll:true});syncDrum();
}
function putPaperAway(){
 if(game.reading&&!['plate','gauge'].includes(game.reading.kind))fx('paperAway');
 game.messageUntil=0;game.reading=null;reader.close();clearInput();previous=0;
 if(!paused)(paperTrigger??canvas).focus({preventScroll:true});
 paperTrigger=null;
}
el('put-paper-away').onclick=putPaperAway;
reader.addEventListener('cancel',e=>{e.preventDefault();putPaperAway()});
function nearbyAction(){
 const native=game.nearbyMechanism;
 if(native)return native;
 return yardRouteSheet&&!yardRouteSheetTaken&&!game.mechanism&&!game.reading&&!game.grip&&!game.service&&
  !game.canAction&&game.outcome==='play'&&game.canReach(yardRouteSheet)?'yardRouteSheet':null;
}
function yardRoutePage(){
 if(!yardRouteRaster){
  yardRouteRaster=document.createElement('canvas');yardRouteRaster.width=44;yardRouteRaster.height=34;
  paintYardRoutePaper(yardRouteRaster.getContext('2d'),22,17);
 }
 return {kind:'route-sheet',title:'Mapa da rota de fuga',raster:yardRouteRaster,
  body:'A rota segue além dos trilhos. A folha fica no diário, e a descoberta aparece na Rota de fuga.'};
}
function restoreYardRouteSheet(){
 if(ready&&yardRouteSheetTaken)rememberClue(yardRoutePage());
}
function operate(){
 if(paused||!ready||game.outcome!=='play')return;
 const target=nearbyAction();
 if(target==='yardRouteSheet'){
  campaignRoute.findSheet(yardRouteSheet.id);
  yardRouteSheetTaken=true;
  game.reading=yardRoutePage();
 }else if(target){
  game.operate();
  if(cargoStock&&game.challengeState.sent!==paintedShipment)refreshCargo();
  if(game.mechanism==='luggage'){
   const i=game.nearbyCart,cart=level.challenge.carts[i];
   if(cart)rememberClue({kind:'observation',title:'Malas da esteira '+(i+1),body:luggageUse,crop:cart.crop});
  }else if(game.mechanism==='challenge'&&cargoStock){
   const i=game.challengeState.examining,b=game.challengeState.boxes[i];
   const title='Etiqueta da caixa '+(i+1);
   if(!game.collectedPapers.some(page=>page.title===title)){
    // Keep the photograph of this loaded crate even after it leaves the bench.
    const raster=document.createElement('canvas');
    const crop=cargoLabelCrop(i);raster.width=crop[2];raster.height=crop[3];
    const paint=raster.getContext('2d');paint.imageSmoothingEnabled=false;
    paint.drawImage(scenery,...crop,0,0,raster.width,raster.height);
    rememberClue({kind:'observation',title,body:b.dock+' · '+(b.seal?'duas faixas':'uma faixa')+' · '+b.low+' a '+b.high+' °C\n\n'+crateUse,raster});
   }
  }
 }else game.pickupCan();
 aiming=false;aimPoint=null;if(game.reading)showReading();else{if(game.mechanism)resetTouch();canvas.focus()}
}
function defend(){
 if(ready&&!paused&&game.counterattack())canvas.focus();
}
function toggleAim(){
 if(paused||!ready||game.grip||game.mechanism||game.canAction||!game.heldCan||game.outcome!=='play')return;
 aiming=!aiming;aimPoint=null;canvas.focus();
}
function useNearby(){
 if(game.heldCan&&(aiming||!nearbyAction()))toggleAim();else operate();
}
el('interact').onclick=()=>{if(game.grip)defend();else useNearby()};el('pin').onclick=operate;
function leaveMechanism(){game.leaveMechanism();canvas.focus({preventScroll:true})}
el('leave').onclick=leaveMechanism;
tileButtons.forEach((b,i)=>{b.onclick=()=>{if(!paused)game.rotateTile(i);canvas.focus()}});
const crateDetail=cargoStock?document.createElement('canvas'):null;
if(crateDetail){
 crateDetail.id='crate-detail';crateDetail.width=134;crateDetail.height=85;crateDetail.hidden=true;
 crateDetail.setAttribute('role','img');el('mechanism').querySelector('.mechanism-head').after(crateDetail);

}
const luggageDetail=level.challenge?.carts?document.createElement('canvas'):null;
const luggageUse='Compare estas malas com o bilhete da passageira. Use o livro do guichê para ligar o que você observou a uma das gavetas.';
const crateUse='Compare destino e selo com os registros da doca. Use o gelo para que a caixa chegue dentro dos limites da etiqueta.';
const cargoLabelCrop=i=>[level.challenge.crateStations[i].x-67,416,134,85];
const luggageCaption=luggageDetail?document.createElement('p'):null;
if(luggageDetail){
 luggageDetail.id='luggage-detail';luggageDetail.width=210;luggageDetail.height=202;
 luggageDetail.setAttribute('aria-label','Detalhe das malas nesta esteira');
 luggageCaption.textContent=luggageUse;
 luggageDetail.hidden=true;el('mechanism').querySelector('.mechanism-head').after(luggageDetail,luggageCaption);
}
function setLabel(id,text){
 const node=el(id);
 if(node.textContent!==text)node.textContent=text;
}
function pinThumbnail(pin){
 const tile=document.createElement('canvas');tile.width=64;tile.height=36;tile.setAttribute('aria-hidden','true');
 tile.getContext('2d').drawImage(workshopArt,pin.long?64:0,pin.shape*36,64,36,0,0,64,36);
 return tile;
}
function mechanismHud(){
 const target=nearbyAction(),kind=game.mechanism;
 const enabled=!paused&&game.outcome==='play';
 const canDefend=Boolean(game.grip)&&game.hasFlare;
 if(!enabled||game.grip||kind||!game.heldCan){aiming=false;aimPoint=null}
 canvas.style.cursor=aiming?'crosshair':'';
 const canAction=!game.grip&&!game.canAction&&!game.service&&(game.heldCan||game.nearbyCan);
 el('interact').hidden=!enabled||(!target&&!canDefend&&!canAction)||Boolean(kind);
 const quest=level.investigation;
 let interactLabel=canDefend?'Disparar sinalizador · F':level.challenge?'Examinar · E':
  target==='lock'?'Abrir armário · E':'Abrir painel · E';
 if(target==='gateButton')interactLabel='Apertar botão · E';
 if(target==='servicePlate')interactLabel='Ler placa do motor · E';
 if(target==='testPin')interactLabel='Testar pino · E';
 if(workshopArt&&target==='latch')interactLabel='Montar o conjunto · E';
 if(target==='bagShutter')interactLabel='Girar manivela · E';
 if(target==='sendFreight')interactLabel=level.challenge.berths.find(pt=>game.canReach(pt)).name==='Cais'?'Operar guincho · E':'Carregar vagoneta · E';
 if(target==='railSignal')interactLabel=game.challengeState.signalAt==null?'Pedir passagem · E':'Erguer sinal · E';
 if(target==='routeLever')interactLabel='Travar freio · E';
 if(target==='luggageKey')interactLabel='Pegar chave · E';
 if(target==='yardRouteSheet')interactLabel='Recolher mapa · E';
 if(canAction&&(aiming||!target)){
  const name=canAction.kind==='bottle'?'garrafa':'latinha';
  interactLabel=aiming?'Cancelar mira · Q':game.heldCan?'Mirar '+name+' · Q':'Pegar '+name+' · E';
 }
 setLabel('interact',interactLabel);
 const usable=Boolean(target||canAction||game.grip);
 el('mobile-use').classList.toggle('available',usable);
 const label=game.grip?'Soltar':!usable?'Interagir':aiming?'Cancelar':target==='railSignal'?
  (game.challengeState.signalAt==null?'Pedir passagem':'Erguer sinal'):target==='yardRouteSheet'?'Pegar mapa':interactLabel.split(' ')[0];
 setLabel('use-label',label);
 el('mobile-use').setAttribute('aria-label',game.grip?'Segure para se soltar':usable?interactLabel.split(' · ')[0]:'Interagir');
 el('mobile-flare').hidden=!game.grip;el('mobile-flare').disabled=!canDefend;
 el('whistle').hidden=Boolean(game.grip);
 const panel=el('mechanism');
 panel.hidden=!enabled||!kind;
 if(panel.hidden){lastTone=-1;return}
 panel.dataset.kind=kind;
 el('lock-tools').hidden=kind!=='lock';el('circuit-tools').hidden=kind!=='circuit';
 const task=kind==='challenge'?game.activeReplay:null;
 const catalog=el('catalog-tape');
 catalog.hidden=!(radioTape&&kind==='match');
 if(!catalog.hidden&&catalog.dataset.file!==String(game.challengeState.file)){
  const file=radioFiles[game.challengeState.file];
  const ink=catalog.getContext('2d');ink.clearRect(0,0,catalog.width,catalog.height);
  drawRadioTape(ink,0,0,catalog.width,catalog.height);
  catalog.setAttribute('aria-label','Etiqueta da fita encontrada: '+[...file.marks].map(m=>m==='.'?'curto':'longo').join(', '));
  catalog.dataset.file=String(game.challengeState.file);
 }
 el('trial-tools').hidden=kind!=='challenge'&&kind!=='override'&&kind!=='match';
 if(luggageDetail){
  luggageCaption.hidden=kind!=='luggage';
  luggageDetail.hidden=Boolean(task)||(kind!=='luggage'&&kind!=='challenge');
  if(kind==='challenge'){
   if(luggageDetail.height!==40)luggageDetail.height=40;
   const detail=luggageDetail.getContext('2d');detail.imageSmoothingEnabled=false;
   detail.drawImage(scenery,519,301,477,91,0,0,210,40);
  }
 }
 if(kind==='luggage'){
  const cart=level.challenge.carts[game.nearbyCart];
  if(cart){
   el('mechanism-title').textContent='Malas na esteira';
   const height=Math.round(210*cart.crop[3]/cart.crop[2]);
   if(luggageDetail.height!==height)luggageDetail.height=height;
   const detail=luggageDetail.getContext('2d');detail.imageSmoothingEnabled=false;
   detail.drawImage(scenery,...cart.crop,0,0,210,height);
  }
  return;
 }
 if(kind==='challenge'||kind==='override'||kind==='match'){
  const pins=level.number===4&&kind==='match';
  el('trial-buttons').classList.toggle('pin-options',pins);
  const labels=kind==='override'?level.trap.symbols:kind==='match'?quest.choices:task?replayLabels(task):level.challenge.actions;
  trialButtons.forEach((b,i)=>{b.hidden=i>=labels.length;b.disabled=Boolean(game.service);const label=labels[i]??'';if(b.dataset.label!==label){
   b.dataset.label=label;b.replaceChildren();
   if(pins&&workshopPins[i])b.append(pinThumbnail(workshopPins[i]));
   b.append(document.createTextNode(label));
  }});
 }
 if(task){
  if(crateDetail)crateDetail.hidden=true;
  const view=replayView(task);
  setLabel('mechanism-title',task.title);setLabel('trial-instruction',task.instruction);
  setLabel('trial-reading',view.value);setLabel('trial-status',game.elapsed<game.missUntil?'O mecanismo não respondeu. Revise a montagem.':view.detail);
  trialButtons.forEach((b,i)=>{
   b.classList.toggle('live',task.kind==='test'&&i<2&&Boolean(task.tests&(1<<i)));
   b.disabled=game.elapsed<game.missUntil||(task.kind==='test'&&i>=2&&task.tests!==3);
  });
  return;
 }
 if(kind==='match'){
  el('mechanism-title').textContent=quest.bench.name;el('trial-instruction').textContent=quest.question;
  el('trial-reading').textContent='';
  el('trial-status').textContent=game.elapsed<game.missUntil?game.message:'';
  trialButtons.forEach(b=>b.classList.remove('live'));return;
 }
 if(kind==='override'){
  const a=game.alarm,names=level.trap.symbols;
  el('mechanism-title').textContent=level.trap.console;
  el('trial-instruction').textContent=a.rule;
  const measuring=a.kind==='measure',sequence=a.kind==='sequence';
  const active=sequence?a.order.slice(0,a.entered):names.map((_,i)=>i).filter(i=>(measuring?a.tested:a.mask)&(1<<i));
  el('trial-reading').textContent=measuring?names.map((name,i)=>name+' · '+(a.tested&(1<<i)?a.readings[i]+(level.trap.fuses?' V':' pulso(s)'):'a medir')).join('\n'):
   sequence?'':'Acesos: '+(active.map(i=>names[i]).join(' + ')||'nenhum');
  el('trial-status').textContent=game.elapsed<game.missUntil?'O alarme continua ligado. Confira as leituras.':sequence?'Sequência: '+'●'.repeat(a.entered)+'○'.repeat(3-a.entered):measuring?(a.tested===7?'Escolha o contato que precisa da reserva.':'Toque em cada contato para medir.'):'';
  trialButtons.forEach((b,i)=>{
   b.classList.toggle('live',active.includes(i));
   b.disabled=Boolean(game.service)||game.elapsed<game.missUntil;
  });return;
 }
 if(kind==='challenge'&&crateDetail){
  const s=game.challengeState,i=s.examining,box=s.boxes[i];
  const ink=crateDetail.getContext('2d');ink.imageSmoothingEnabled=false;
  crateDetail.hidden=false;ink.drawImage(scenery,...cargoLabelCrop(i),0,0,crateDetail.width,crateDetail.height);
  const label=box.dock+' · '+box.low+' a '+box.high+' °C · selo de '+(box.seal?'duas faixas':'uma faixa');
  crateDetail.setAttribute('aria-label',label);
  setLabel('mechanism-title','Caixa '+(i+1));setLabel('trial-instruction',label);
  setLabel('trial-reading','Bolsas de gelo: '+s.ice+' / 2');
  const maySend=game.writtenFound===level.records.length,miss=game.elapsed<game.missUntil;
  setLabel('trial-status',miss?'Despacho recusado. Confira o destino, o selo e a temperatura de chegada.':!maySend?roomObjective():crateUse);
  trialButtons[0].disabled=miss||s.ice===0;trialButtons[1].disabled=miss||s.ice===2;
  trialButtons[2].disabled=!maySend||miss;return;
 }
 if(kind==='challenge'){
  el('mechanism-title').textContent=level.challenge.title;
  const view=level.challenge.reading(game.challengeState,game.elapsed);
  if(view.tone>=0&&view.tone!==lastTone)fx('tone'+view.tone);
  lastTone=view.tone??-1;
  el('trial-instruction').textContent=view.instruction;el('trial-reading').textContent=view.value;
  el('trial-status').textContent=game.elapsed<game.missUntil?(luggageDetail?'Gaveta vazia. A madeira bateu.':'Erro! O alarme fez barulho.'):view.detail;
  trialButtons.forEach((b,i)=>{
   b.classList.toggle('live',Boolean(view.selected&(1<<i)));
   b.disabled=game.elapsed<game.missUntil;
  });
  return;
 }
 if(kind==='lock'){
  const [lo,hi]=game.pinZone;
  el('mechanism-title').textContent='Fechadura · pino '+(game.pins+1)+'/2';
  el('needle').style.left=(100*game.needle)+'%';
  el('target-zone').style.left=(100*lo)+'%';el('target-zone').style.width=(100*(hi-lo))+'%';
  const touchUi=ftueIsTouch();
  if(el('lock-instruction'))setLabel('lock-instruction','Firme dois pinos. Aperte dentro da faixa clara.');
  setLabel('pin',touchUi?'Firmar pino':'Firmar pino · E');
  setLabel('lock-feedback',game.missUntil>game.elapsed?'Fora da faixa. Fez barulho.':
   game.pins?'1/2 firme. Acerte de novo.':'0/2 pinos firmes.');
 }else{
  el('mechanism-title').textContent='Painel da doca';
  const path=game.circuitPath(),symbols=['└','┌','┐','┘'];
  if(el('circuit-instruction'))setLabel('circuit-instruction','Ligue a Entrada ao Motor com as quatro curvas. As que recebem energia acendem.');
  if(el('circuit-controls'))setLabel('circuit-controls',ftueIsTouch()?'Toque numa curva para girar.':'Use 1–4 ou clique numa curva.');
  const feedback=el('circuit-feedback');
  if(feedback){
   setLabel('circuit-feedback',path.lit.length?path.lit.length+'/4 curvas com energia.':'A corrente ainda não entrou na primeira curva.');
   feedback.hidden=false;
  }
  const names=['cima e direita','direita e baixo','baixo e esquerda','esquerda e cima'];
  tileButtons.forEach((b,i)=>{
   const current=game.turns[i];
   if(b.dataset.angle!==String(current)){
    b.dataset.angle=String(current);b.innerHTML='<b>'+(i+1)+'</b>'+symbols[current];
    b.setAttribute('aria-label','Girar peça '+(i+1)+', ligada para '+names[current]);
   }
   b.classList.toggle('live',path.lit.includes(i));
  });
 }
}
// Background for the local playtest: Paranoia, Robert L. Euvino (Stronghold).
// Source: https://stronghold.heavengames.com/downloads/showfile.php?fileid=1165
const roomAudioFiles=['efeitos','paranoia'];
const roomBuffers=new Map(),loadingSounds=new Map();
let music=null,musicOffset=0;
async function loadRoomSound(name){
 if(roomBuffers.has(name))return;
 if(loadingSounds.has(name))return loadingSounds.get(name);
 const pending=(async()=>{
  const url=new URL('assets/audio/'+name+'.mp3',location.href);
  let response=await fetch(url);
  if(response.status===404 && url.port==='8914'){
   url.port='8915';
   response=await fetch(url);
  }
  if(!response.ok)throw Error('Som indisponível: '+name);
  roomBuffers.set(name,await audio.decodeAudioData(await response.arrayBuffer()));
 })();
 loadingSounds.set(name,pending);
 try{await pending}finally{loadingSounds.delete(name)}
}
function canPlayRoomAudio(){
 return sound && ready && !paused && coachLayer.hidden && !document.hidden && !portraitPhone.matches && game.outcome==='play';
}
function syncRoomAudio(){
 const playing=canPlayRoomAudio(),buffer=roomBuffers.get('paranoia');
 if(!playing){
  for(const source of activeEffects)source.stop();
  activeEffects.clear();
  if(music){
   musicOffset=(audio.currentTime-music.start+musicOffset)%music.source.buffer.duration;
   music.source.stop();music=null;
  }
  return;
 }
 if(!buffer||music)return;
 const source=audio.createBufferSource(),gain=audio.createGain(),t=audio.currentTime;
 source.buffer=buffer;source.loop=true;source.connect(gain);gain.connect(audio.destination);
 gain.gain.setValueAtTime(0,t);gain.gain.setTargetAtTime(.095,t,.20);
 source.onended=()=>{source.disconnect();gain.disconnect()};
 source.start(t,musicOffset);music={source,gain,start:t};
}
// Material recordings from Kenney Impact Sounds and RPG Audio (CC0), mixed for this room scale.
// Clips are offsets and durations in seconds in assets/audio/efeitos.mp3.
const roomEffects={
 walk:{gain:0.41,clips:[[0.064,0.06078],[0.18878,0.08284],[0.33563,0.08138]]},
 run:{gain:0.6,clips:[[0.481,0.48584],[1.03084,0.30569],[1.40053,0.39969]]},
 crawl:{gain:0.22,clips:[[1.86422,0.59022],[2.51844,0.34625],[2.92869,0.47353]]},
 grate:{gain:0.53,clips:[[3.46622,0.31644],[3.84666,0.35125],[4.26191,0.43419]]},
 paper:{gain:0.48,clips:[[4.76009,0.65356],[5.47766,0.40269],[5.94434,0.20034]]},
 paperAway:{gain:0.38,clips:[[6.20869,0.17778]]},
 can:{gain:0.46,clips:[[6.45047,0.11141],[6.62587,0.08538]]},
 glassTap:{gain:0.46,clips:[[6.77525,0.12775],[6.967,0.12475]]},
 lure:{gain:0.64,clips:[[7.15575,0.37597],[7.59572,0.35469]]},
 glassImpact:{gain:0.67,clips:[[8.01441,0.37203],[8.45044,0.36947]]},
 toss:{gain:0.24,clips:[[8.88391,0.20147]]},
 safeOpen:{gain:0.65,clips:[[9.14937,1.07187]]},
 safeTick:{gain:0.38,clips:[[10.28525,0.29472]]},
 safeReject:{gain:0.53,clips:[[10.64397,0.39191]]},
 key:{gain:0.43,clips:[[11.09988,0.15313]]},
 metal:{gain:0.44,clips:[[11.317,0.07575]]},
 grip:{gain:0.37,clips:[[11.45675,0.57869]]},
 kick:{gain:0.52,clips:[[12.09944,0.41316]]}
};
const previousClip=new Map(),activeEffects=new Set();
function playRoomEffect(type,level){
 const buffer=roomBuffers.get('efeitos'),effect=roomEffects[type];
 if(!buffer||!canPlayRoomAudio())return;
 const clips=effect.clips,last=previousClip.get(type);
 let index=Math.floor(Math.random()*clips.length);
 if(clips.length>1&&index===last)index=(index+1)%clips.length;
 previousClip.set(type,index);
 const [offset,duration]=clips[index],source=audio.createBufferSource(),gain=audio.createGain();
 source.buffer=buffer;gain.gain.value=effect.gain*level;
 source.connect(gain);gain.connect(audio.destination);activeEffects.add(source);
 source.onended=()=>{activeEffects.delete(source);source.disconnect();gain.disconnect()};
 source.start(audio.currentTime,offset,duration);
}
document.addEventListener('visibilitychange',syncRoomAudio);
let drum=null;
function syncDrum(){
 const audible=audio&&sound&&game.masked&&!game.reading&&!paused&&game.outcome==='play';
 if(audible&&!drum){
  const motor=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
  motor.type='triangle';motor.frequency.setValueAtTime(48,t);motor.frequency.linearRampToValueAtTime(66,t+.24);
  gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.075,t+.24);
  motor.connect(gain);gain.connect(audio.destination);motor.start();drum={motor,gain};
 }else if(!audible&&drum){
  const t=audio.currentTime;drum.gain.gain.cancelScheduledValues(t);drum.gain.gain.setTargetAtTime(.001,t,.06);drum.motor.stop(t+.3);drum=null;
 }
}
function fx(event,t=audio?.currentTime){
 if(!audio||!sound)return;
 const type=typeof event==='string'?event:event.type;
 if(roomEffects[type]){playRoomEffect(type,event.gain??1);return}
 if(type==='whistle'){
  const o=audio.createOscillator(),gain=audio.createGain();
  o.frequency.setValueAtTime(1270,t);o.frequency.exponentialRampToValueAtTime(1810,t+.13);o.frequency.exponentialRampToValueAtTime(1480,t+.34);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.095,t+.06);gain.gain.exponentialRampToValueAtTime(.0001,t+.38);
  o.connect(gain);gain.connect(audio.destination);o.start(t);o.stop(t+.39);return;
 }
 if(type==='alarm'){
  const o=audio.createOscillator(),g=audio.createGain();o.type='triangle';
  o.frequency.setValueAtTime(420,t);o.frequency.linearRampToValueAtTime(710,t+.4);o.frequency.linearRampToValueAtTime(420,t+.84);
  g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.065,t+.04);g.gain.exponentialRampToValueAtTime(.001,t+.85);
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.86);return;
 }
 if(type==='flare'){
  const length=Math.ceil(audio.sampleRate*.28);
  const buffer=audio.createBuffer(1,length,audio.sampleRate),samples=buffer.getChannelData(0);
  for(let i=0;i<length;i++)samples[i]=(Math.random()*2-1)*Math.exp(-7*i/length);
  const source=audio.createBufferSource(),gain=audio.createGain();
  source.buffer=buffer;gain.gain.value=.24;source.connect(gain);gain.connect(audio.destination);source.start(t);return;
 }
 const tones={tone0:[440,.16,.05],tone1:[600,.16,.05],tone2:[810,.16,.05],motor:[92,.8,.045],lampTap:[142,.095,.035]};
 const data=tones[type];if(!data)return;
 const [freq,dur,amp]=data,o=audio.createOscillator(),a=audio.createGain();
 o.type='sine';o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(freq*.48,t+dur);
 a.gain.setValueAtTime(.001,t);a.gain.exponentialRampToValueAtTime(amp,t+.009);a.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(a);a.connect(audio.destination);o.start(t);o.stop(t+dur+.01);
}
el('sound').onclick=async()=>{
 const button=el('sound');
 button.disabled=true;
 try{
  audio??=new (window.AudioContext||window.webkitAudioContext)();
  await audio.resume();
  sound=!sound;
  el('sound-state').textContent=sound?'ON':'OFF';
  button.setAttribute('aria-pressed',String(sound));
  button.setAttribute('aria-label',sound?'Desativar som':'Ativar som');
  if(sound){
   await Promise.all(roomAudioFiles.map(loadRoomSound));
  }
 }catch{button.title='Falha ao carregar o áudio. Toque para tentar novamente.';sound=false;
  el('sound-state').textContent='OFF';button.setAttribute('aria-pressed','false');button.setAttribute('aria-label','Ativar som');
 }finally{button.disabled=false;syncRoomAudio()}
};
function clearInput(){aiming=false;aimPoint=null;keys.clear();resetTouch();releaseEscapeInput()}
let scoreElapsed=0,scoreSince=null,scoredResult=null,scoreLesson='';
function scoreClock(){
 const now=performance.now();
 if(scoreSince!==null)scoreElapsed+=Math.max(0,(now-scoreSince)/1000);
 // Reading is part of solving the room. Menus and directed tutorial stops are not.
 scoreSince=ready&&!paused&&coachLayer.hidden&&!portraitPhone.matches&&!document.hidden&&game.outcome==='play'?now:null;
 return scoreElapsed;
}
function runTime(seconds){
 const dec=Math.round(seconds*10),whole=Math.floor(dec/10);
 return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0')+','+dec%10;
}
const endRouteButton=campaignRoute?(el('route-after-phase')??document.createElement('button')):null;
if(endRouteButton&&!endRouteButton.parentElement){
 endRouteButton.id='route-after-phase';endRouteButton.type='button';endRouteButton.className='secondary';
 endRouteButton.textContent='Rota de fuga';endRouteButton.hidden=true;el('retry').before(endRouteButton);
}
function overlay(){
 scoreClock();
 syncRoomAudio();syncDrum();
 const end=game.outcome!=='play';
 if(game.outcome==='won')ftue?.dismiss();
 renderFtue();
 document.body.classList.toggle('menu-open',paused||end);
 el('pause').setAttribute('aria-label',choosing?'Voltar à fase':paused?'Continuar':'Pausar');
 el('cover').hidden=choosing||(!paused&&!end);
 if(endRouteButton)endRouteButton.hidden=choosing||!end;
 campaignRoute?.setOpen(choosing,level.number);
 if(choosing){clearInput();return}
 if(el('cover').hidden)return;
 clearInput();el('coverTitle').textContent=end?(game.outcome==='won'?'Você saiu.':'A horda te pegou.'):'Em pausa';
 const lossControl=matchMedia('(any-pointer:coarse)').matches
  ?'Se for agarrada, segure “Soltar” para escapar ou toque em “Sinal.” para disparar o sinalizador.'
  :'Se for agarrada, segure Espaço para escapar ou aperte F para disparar o sinalizador.';
 el('detail').textContent=end?(game.outcome==='won'?'Você saiu em '+Math.floor(game.elapsed)+' s · '+game.zombies.filter(z=>z.ever).length+' zumbis acordados.':lossControl):'Os corredores podem esperar.';
 if(game.outcome==='won'){
  if(!scoredResult){
   const first=campaign.best(level.number)===0;
   scoredResult=campaign.finishTimed(level.number,scoreElapsed);
   if(first&&level.number===1)scoreLesson=' Na próxima fase, você terá uma dica grátis e '+scoredResult.bestStars+(scoredResult.bestStars===1?' dica extra.':' dicas extras.');
  }
  const {stars,bestStars,bestTime,threeStarSeconds,twoStarSeconds}=scoredResult;
  el('detail').textContent='★'.repeat(stars)+'☆'.repeat(3-stars)+' · '+runTime(scoreElapsed)+' · Melhor tempo '+runTime(bestTime)+' · Recorde '+bestStars+'/3. Metas para esta fase: 3 estrelas até '+runTime(threeStarSeconds)+' e 2 até '+runTime(twoStarSeconds)+'.'+scoreLesson;
 }
 const next=levels[level.number];
 if(game.outcome==='lockdown'){el('coverTitle').textContent='Bloqueio total';el('detail').textContent='O minuto acabou. A trava de emergência selou a saída.'}
 if(game.outcome==='won'&&!next)el('coverTitle').textContent='Linha liberada!';
 if(briefing){el('coverTitle').textContent=level.title;el('detail').textContent=(level.investigation?.intro??level.challenge.brief)+' Depois de '+ROOM_WAKE_TIME/60+' minutos, os zumbis começam a acordar sozinhos. Você ainda pode resolver as pistas e sair.'}
 else if(phoneEntry){el('coverTitle').textContent=level.title;el('detail').textContent='Arraste no chão para andar. A luz acompanha você. Use os botões à direita para agir.'}
 el('other').hidden=briefing||!next||game.outcome!=='won'||!routeStageAllowed(next.number);
 if(next){el('other').href=routeStageUrl(next.number);el('other').textContent='Avançar · '+next.title+' →'}
 el('resume').hidden=end;el('resume').textContent=phoneEntry?'Jogar':briefing?'Entrar na fase':'Continuar';
 el('retry').hidden=phoneEntry||briefing;el('retry').textContent=end?'Tentar de novo':'Recomeçar';
}
function pause(){
 if(!coachLayer.hidden)return;
 if(choosing){
  choosing=false;paused=pickerWasPaused;previous=0;overlay();
  const focus=!paused&&game.outcome==='play'?canvas:!el('resume').hidden?el('resume'):el('retry');
  focus.focus({preventScroll:true});return;
 }
 if(game.outcome==='play'){paused=!paused;phoneEntry=false;briefing=false;previous=0;overlay();if(!paused)canvas.focus()}
}
function startOrPause(e){
 if(!coachLayer.hidden)return;
 if(phoneEntry&&paused&&!choosing){
  if(!ready||portraitPhone.matches)return;
  if(e.isTrusted&&canFullscreen()&&!document.fullscreenElement&&!matchMedia('(display-mode: standalone)').matches&&!navigator.standalone)
   void setGameFullscreen(true,true);
 }
 pause();
}
el('choose').hidden=!campaignRoute;
function openRoute(){
 if(!campaignRoute||!coachLayer.hidden)return;
 if(choosing){pause();return}
 pickerWasPaused=paused;choosing=true;paused=true;overlay();
}
el('choose').onclick=openRoute;
if(endRouteButton)endRouteButton.onclick=openRoute;
if(campaignRoute?.closeButton)campaignRoute.closeButton.onclick=pause;
el('pause').onclick=startOrPause;el('resume').onclick=startOrPause;
el('retry').onclick=()=>{game.reset();scoreElapsed=0;scoreSince=null;scoredResult=null;scoreLesson='';noiseReadout=0;restoreYardRouteSheet();phaseStartShown=false;ftue?.reset();resetHint();if(cargoStock)refreshCargo();else if(level.photos||luggageDetail||level.challenge?.signal)scenery=prepareScenery();phoneEntry=false;briefing=false;choosing=false;paused=false;previous=0;overlay();canvas.focus()};
window.addEventListener('blur',()=>{clearInput();previous=0;if(autoFullscreenPending&&!document.hidden)return;if(ready&&game.elapsed>0&&!paused&&coachLayer.hidden&&game.outcome==='play'){paused=true;overlay()}});
document.addEventListener('visibilitychange',()=>{scoreClock();previous=0;if(document.hidden)clearInput()});
function tapFlashlight(){
 if(!ready||paused||!coachLayer.hidden||portraitPhone.matches||!game.repairFlashlight())return;
 el('flashlight-tap').hidden=true;canvas.focus({preventScroll:true});
}
el('flashlight-tap').onclick=tapFlashlight;
const accepted=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','Space','KeyE'];
window.addEventListener('keydown',e=>{
 if(portraitPhone.matches)return;
 if(!coachLayer.hidden){if(e.code==='Escape'){e.preventDefault();if(!e.repeat)finishCoach()}return}
 if(reader.open){
  if(e.code==='KeyE'||e.code==='Escape'){e.preventDefault();if(!e.repeat)putPaperAway()}
  return;
 }
 if(e.code==='Escape'&&!e.repeat){
  if(choosing){e.preventDefault();pause();return}
  if(aiming){toggleAim();return}
  if(!paused&&(game.mechanism||game.service?.kind==='fuse'))leaveMechanism();else pause();return
 }
 if(ftue&&!paused&&(accepted.includes(e.code)||e.code==='KeyC'||/^Digit[1-4]$/.test(e.code)))ftueInput='keys';
 if(!paused&&(e.code==='KeyC'||e.code==='KeyR')){
  e.preventDefault();if(!e.repeat)stealthAction(e.code==='KeyC'?'crouch':'whistle');return
 }
 if(!paused&&e.code==='KeyQ'){if(!e.repeat)toggleAim();e.preventDefault();return}
 if(!paused&&e.code==='KeyL'){if(!e.repeat)tapFlashlight();e.preventDefault();return}
 if(!paused&&!game.grip&&(nearbyAction()||game.nearbyCan)&&e.code==='KeyE'){e.preventDefault();if(!e.repeat)operate();return}
 if(!paused&&e.code==='KeyF'){e.preventDefault();if(!e.repeat)defend();return}
 if(!paused&&(game.mechanism==='challenge'||game.mechanism==='override'||game.mechanism==='match')&&/^Digit[1-6]$/.test(e.code)){
  e.preventDefault();if(!e.repeat)trialAction(Number(e.code.slice(-1))-1);return
 }
 if(!paused&&game.mechanism==='circuit'&&/^Digit[1-4]$/.test(e.code)){
  e.preventDefault();if(!e.repeat)game.rotateTile(Number(e.code.slice(-1))-1);return
 }
 if(accepted.includes(e.code)&&!paused&&game.outcome==='play'&&!(e.code==='Space'&&document.activeElement?.tagName==='BUTTON')){e.preventDefault();if(!e.repeat||!['Space','KeyE'].includes(e.code))keys.add(e.code)}});
function releaseEscapeInput(){
 if(game.grip&&!touch.act&&!keys.has('Space')&&!keys.has('KeyE'))game.grip.awaitRelease=false;
}
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space'||e.code==='KeyE')releaseEscapeInput()});
function groundPoint(event){
 const box=canvas.getBoundingClientRect(),tr=ctx.getTransform();
 return {x:((event.clientX-box.left)*canvas.width/box.width-tr.e)/tr.a,
  y:((event.clientY-box.top)*canvas.height/box.height-tr.f)/tr.d};
}
const pad=el('mobile-controls'),joy=el('stick'),moveTip=el('mobile-move-tip');
const portraitPhone=matchMedia('(any-pointer:coarse) and (orientation:portrait)');
const rotateNotice=el('rotate-device');
let movement=null;
const heldButtons=new Map();
function canUsePad(){return ready&&!paused&&coachLayer.hidden&&!portraitPhone.matches&&!game.reading&&!game.mechanism&&game.outcome==='play'}
function endMovement(){
 if(!movement)return;
 const id=movement.id;movement=null;stick.x=stick.y=0;
 joy.hidden=true;joy.firstElementChild.style.transform='';
 if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
}
function resetTouch(){
 endMovement();
 for(const [button,id] of heldButtons){
  if(button.hasPointerCapture(id))button.releasePointerCapture(id);
  button.classList.remove('held');
 }
 heldButtons.clear();touch.run=false;touch.act=false;
}
function updateOrientation(){
 clearInput();previous=0;scoreClock();
 if(portraitPhone.matches){
  if(!rotateNotice.open)rotateNotice.showModal();
 }else if(rotateNotice.open)rotateNotice.close();
 renderFtue();
}
portraitPhone.addEventListener('change',updateOrientation);
rotateNotice.addEventListener('cancel',e=>e.preventDefault());
updateOrientation();
canvas.addEventListener('pointerdown',e=>{
 if(!canUsePad()||e.button!==0)return;
 if(ftue&&e.pointerType==='touch')ftueInput='touch';
 if(e.pointerType==='touch'&&movement?.id===e.pointerId)return;
 canvas.focus({preventScroll:true});
 if(aiming){
  aimPoint=groundPoint(e);
  if(game.throwCan(aimPoint)){aiming=false;aimPoint=null}
  return;
 }
 if(e.pointerType!=='touch'||movement||game.grip)return;
 const b=canvas.getBoundingClientRect(),x=e.clientX-b.left;
 // Only free canvas starts a stick. The action buttons keep their own pointers.
 movement={id:e.pointerId,x:e.clientX,y:e.clientY};
 joy.style.left=x+'px';joy.style.top=(e.clientY-b.top)+'px';joy.hidden=false;
 canvas.setPointerCapture(e.pointerId);e.preventDefault();
});
canvas.addEventListener('pointermove',e=>{
 if(movement?.id!==e.pointerId){if(aiming)aimPoint=groundPoint(e);return}
 const dx=e.clientX-movement.x,dy=e.clientY-movement.y,d=Math.hypot(dx,dy);
 // Ignore sensor jitter, then start just above the movement threshold in tick.
 const amount=d<=2?0:Math.min(1,.10+.90*(d-2)/24);
 stick.x=d?dx/d*amount:0;stick.y=d?dy/d*amount:0;
 if(amount&&!moveTip.hidden)moveTip.hidden=true;
 joy.firstElementChild.style.transform='translate('+stick.x*23+'px,'+stick.y*23+'px)';
});
for(const event of ['pointerup','pointercancel','lostpointercapture']){
 canvas.addEventListener(event,e=>{if(movement?.id===e.pointerId)endMovement()});
}
canvas.addEventListener('pointerleave',()=>{aimPoint=null});
function stealthAction(action){
 if(!ready||paused)return;
 if(action==='crouch')game.toggleCrouch();else game.whistle();
 canvas.focus();
}
function performTouchAction(id){
 if(!canUsePad())return;
 if(id==='mobile-use'){
  if(!game.grip&&(nearbyAction()||game.heldCan||game.nearbyCan))useNearby();
 }else if(id==='mobile-flare')defend();
 else if(id==='crouch'||id==='whistle')stealthAction(id);
}
for(const button of pad.querySelectorAll('button')){
 const id=button.id;
 button.addEventListener('pointerdown',e=>{
  if(e.button!==0||!canUsePad()||button.disabled||heldButtons.has(button))return;
  if(ftue&&e.pointerType==='touch')ftueInput='touch';
  heldButtons.set(button,e.pointerId);button.setPointerCapture(e.pointerId);
  button.classList.add('held');e.preventDefault();
  if(id==='run')touch.run=true;
  if(id==='mobile-use')touch.act=true;
  performTouchAction(id);
 });
 function release(e){
  if(heldButtons.get(button)!==e.pointerId)return;
  heldButtons.delete(button);button.classList.remove('held');
  if(id==='run')touch.run=false;
  if(id==='mobile-use'){touch.act=false;releaseEscapeInput()}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
 button.addEventListener('click',e=>{if(e.detail===0)performTouchAction(id)});
}
const down=(...codes)=>codes.some(k=>keys.has(k));
function input(){return{x:stick.x+Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft')),
 y:stick.y+Number(down('KeyS','ArrowDown'))-Number(down('KeyW','ArrowUp')),run:touch.run||down('ShiftLeft','ShiftRight'),
 act:touch.act||down('Space','KeyE'),touchMove:movement!==null&&(stick.x!==0||stick.y!==0)}}
function oval(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function sprite(frame,x,y,face=1,scale=1){
 const rect=spriteFrames[frame];if(!rect)return;
 const [sx,sy,w,h,left,top]=rect;
 const standing=frame>=1152||frame===0||frame===4||frame===6;
 ctx.save();ctx.translate(standing?x:Math.round(x),standing?y:Math.round(y));ctx.scale(face*scale,scale);
 ctx.drawImage(actors,sx,sy,w,h,left-48,top-89,w,h);ctx.restore();
}
// The lifted boot in atlas frames 40–55 and the hand share this motion.
// The other heel stays at the sprite's floor anchor throughout the struggle.
const ankleTension=[0,.1,.35,.7,1,.96,.8,.46,.16,.02,.12,.50,.79,.70,.36,.08];
function anklePose(g){
 const step=Math.floor(g.motion)%ankleTension.length,t=ankleTension[step];
 const p=game.player,z=g.z,s=z.scale;
 const bootX=p.x-z.face*(13-5*t)*PLAYER_SCALE,bootY=p.y+(-9-13*t)*PLAYER_SCALE;
 const reach=Math.min(1,g.age/.23),smooth=reach*reach*(3-2*reach);
 const x=80+(48+(bootX-z.x)*z.face/s-80)*smooth;
 const y=77+(89+(bootY-z.y)/s-77)*smooth;
 return {step,x,y,closed:reach===1};
}
const openFingers=['    #####   ','  ##hhlol## ',' #hllll# ol#','oolll##   ##',' olll#      ','  ##ol#     ','    ###     '];
const closedFingers=['     #####  ','   ##hhlhh# ',' ##lhhllolh#','#llllh##llh#','oolll# #lh# ',' olll# #oh# ','  ##ol# ##  ','    ###     '];
function drawAnkleContact(g,inFront){
 const z=g.z,pose=anklePose(g),hx=Math.round(pose.x),hy=Math.round(pose.y);
 const sx=55,sy=76,wx=hx-2,wy=hy+1;
 const dx=wx-sx,dy=wy-sy,length=Math.max(1,Math.hypot(dx,dy));
 const bend=Math.min(7,Math.sqrt(Math.max(0,15*15-length*length/4)));
 const ex=(sx+wx)/2-dy/length*bend,ey=(sy+wy)/2+dx/length*bend;
 ctx.save();ctx.translate(Math.round(z.x),Math.round(z.y));ctx.scale(z.face*z.scale,z.scale);ctx.translate(-48,-89);
 function arm(ax,ay,bx,by,r1,r2){
  const vx=bx-ax,vy=by-ay,len2=Math.max(1,vx*vx+vy*vy),pad=Math.max(r1,r2)+1;
  for(let y=Math.floor(Math.min(ay,by)-pad);y<=Math.ceil(Math.max(ay,by)+pad);y++){
   for(let x=Math.floor(Math.min(ax,bx)-pad);x<=Math.ceil(Math.max(ax,bx)+pad);x++){
    const u=Math.min(1,Math.max(0,((x-ax)*vx+(y-ay)*vy)/len2));
    const ox=x-ax-vx*u,oy=y-ay-vy*u,r=r1+(r2-r1)*u,d=Math.hypot(ox,oy);
    if(d>r)continue;
    ctx.fillStyle=d>r-.85?'#392c28':oy>1?'#776a51':oy<-.5?'#bfb28b':'#a39673';
    ctx.fillRect(x,y,1,1);
   }
  }
 }
 if(!inFront){
  arm(sx,sy,ex,ey,3.6,3.2);arm(ex,ey,wx,wy,3.1,2);
 }else{
  // The wrist crosses the boot rim; fingertips curl over the front of the leather.
  arm(ex+(wx-ex)*.48,ey+(wy-ey)*.48,wx,wy,2.6,2);
  const rows=pose.closed?closedFingers:openFingers,colors={'#':'#35282a',o:'#89795e',l:'#b8a87e',h:'#d7c99e'};
  for(let y=0;y<rows.length;y++)for(let x=0;x<rows[y].length;x++){
   const color=colors[rows[y][x]];if(color){ctx.fillStyle=color;ctx.fillRect(hx+x-4,hy+y-4,1,1)}
  }
 }
 ctx.restore();
}
// Each cel is a complete drawing. Hold the palm while the knee comes forward,
// then hold the sole while the hand releases. The final stance matches the gait.
const rollStarts=[0,2,6,4,5,9,8,10];
const riseTimes=[.34,.46,.54,.63,.74,.86,.98,1.13,1.27,1.41,1.55,1.69];
function risingCel(z){
 if(z.age<.34&&!z.fromAnkle){
  const first=rollStarts[z.pose],last=first-first%4+3;
  return 1116+Math.min(last,first+Math.floor(z.age*(last-first+1)/.34));
 }
 let j=0;while(j+1<riseTimes.length&&z.age>=riseTimes[j+1])j++;
 return 1104+j;
}
function coatCel(g){
 if(g.age<.11)return 0;

 return 1+(Math.floor(g.motion/5)%2);
}
function drawZombie(z,formOnly=false){
 let f=8+z.pose;
 if(z.phase==='hold')f=game.grip.prone?56+anklePose(game.grip).step:1128+coatCel(game.grip);
 if(z.phase==='hold'&&!game.grip.prone&&game.grip.progress>=.43){
  f=game.grip.progress<.62?1142:1143;
 }
 if(z.phase==='recoil')f=z.age<.10?1143:z.age<.25?1144:z.age<.48?1145:z.age<.71?1146:1147;
 if(z.phase==='strike'){
  const frame=z.age<strikeWindup?Math.floor(3*z.age/strikeWindup):
   z.age<strikeEnd?3+Math.floor(2*(z.age-strikeWindup)/(strikeEnd-strikeWindup)):
   5+Math.floor(3*(z.age-strikeEnd)/(strikeRecovery-strikeEnd));
  f=24+Math.min(7,frame);
 }
 if(z.phase==='stir')f=risingCel(z);
 let facing=z.face;
 if(z.phase==='awake'){
  const angle=z.bodyAngle??Math.atan2(z.lookY,z.lookX);
  facing=1;
  f=328+24*yawIndex(angle)+Math.floor(z.steps*24)%24;
 }
 if(z.phase==='down'){
  f=z.fellProne||z.age>=.46?11:z.age<.1?28:z.age<.25?19:18;
  if(!formOnly)oval(z.x,z.y-7*z.scale,(13+Math.min(z.age,1)*10)*z.scale,6*z.scale,'#501820ba');
 }
 if(!formOnly){
  if(z.phase==='stir'){
   const grounded=Math.min(1,z.age/1.38);
   oval(z.x,z.y-2*z.scale,(25-14*grounded)*z.scale,2.3*z.scale,'#21182155');
  }else if(f>=8&&f<72)sprite(264+f-8,z.x,z.y,facing,z.scale);
  else if(z.phase==='hold'||z.phase==='recoil')oval(z.x,z.y-2*z.scale,13*z.scale,2.3*z.scale,'#21182155');
  if(z.phase==='hold'&&game.grip?.prone)drawAnkleContact(game.grip,false);
 }
 // Register the front sole until the rear heel lands, then keep that heel
 // fixed as the weight transfers. A wall shortens the available step.
 let spriteX=z.x;
 if(z.phase==='recoil'){
  const footRegistration=[0,4,9,15.5,19.5][f-1143];
  spriteX=z.recoilX-z.face*Math.min(z.recoilRoom,footRegistration*z.scale);
 }
 if(!zombieArt?.draw(ctx,zombieArt.choose(z),f,spriteX,z.y,facing,z.scale))sprite(f,spriteX,z.y,facing,z.scale);
 if(!formOnly&&z.phase==='awake'&&z.trail==='scan'&&zombiesInLight.has(z)){
  ctx.save();ctx.translate(z.x+16*z.scale,z.y-78*z.scale);
  ctx.font='bold 18px monospace';ctx.lineWidth=3;ctx.strokeStyle='#2a2422';ctx.fillStyle='#efd59a';
  ctx.strokeText('?',0,0);ctx.fillText('?',0,0);ctx.restore();
 }

}
// Each bank uses the resting sprite's coat, trousers, and boots at a different stride width.
const walkBanks=[0,1224,1296,1368,1152];
// Attach sleeves and thighs at their roots. Move each intact palm and shin with
// its floor contact, including the fractional movement between animation ticks.
const sideCrawlJoints=[[67,81],[69,79],[72,82],[70,84]];
function drawVerticalCrawl(p){
 const sheet=verticalCrawlSheet,n=sheet.poses;
 const phase=p.crawlStride*n,sample=Math.round(phase),back=p.dir==='back';
 const index=(back?0:n)+((sample%n+n)%n);
 // Cancel the sub-frame travel on the supporting palm as the shoulders pass it.
 const residual=(phase-sample)*VERTICAL_CRAWL_CYCLE/n*(back?-1:1);
 const scale=PLAYER_SCALE;
 ctx.drawImage(actors,index%sheet.columns*sheet.width,
  sheet.top+Math.floor(index/sheet.columns)*sheet.height,sheet.width,sheet.height,
  p.x-24*scale,p.y-residual-53*scale,sheet.width*scale/2,sheet.height*scale/2);
}
function drawCrawlLimb(frame,joint,dx,dy,bob){
 const [sx,sy,w,h,left,top]=spriteFrames[frame], [root,cuff]=joint;
 const bottom=top+h;
 function strip(a,b,x1,y1,x2,y2){
  const span=b-a;if(span<=0)return;
  const shear=(x2-x1)/span,stretch=1+(y2-y1)/span;
  ctx.save();ctx.transform(1,0,shear,stretch,x1-shear*a,y1-(stretch-1)*a);
  ctx.drawImage(actors,sx,sy+a-top,w,span,left,a,w,span);ctx.restore();
 }
 const join=Math.max(top+1,Math.min(bottom-1,cuff));
 const amount=Math.max(0,Math.min(1,(top-root)/(cuff-root)));
 strip(top,join,dx*amount,bob+(dy-bob)*amount,dx,dy);
 // The whole contact patch translates together, with no scaling at ground level.
 ctx.drawImage(actors,sx,sy+join-top,w,bottom-join,left+dx,join+dy,w,bottom-join);
}
function drawCrawlingPlayer(p){
 if(p.dir!=='side'){drawVerticalCrawl(p);return}
 const face=p.face,base=1584;
 const bob=.48*Math.cos(4*Math.PI*p.crawlStride);
 ctx.save();ctx.translate(p.x,p.y);ctx.scale(face*PLAYER_SCALE,PLAYER_SCALE);ctx.translate(-48,-89);
 function limb(i){
  const c=p.crawlContacts[i];
  drawCrawlLimb(base+1+i,sideCrawlJoints[i],(c.x-p.x)*face/PLAYER_SCALE,(c.y-p.y)/PLAYER_SCALE-c.lift,bob);
 }
 limb(1);limb(2);limb(0);
 const [sx,sy,w,h,l,t]=spriteFrames[base];
 ctx.drawImage(actors,sx,sy,w,h,l,t+bob,w,h);
 limb(3);ctx.restore();
}
function yardPose(a){
 const brake=a.kind==='yardBrake',t=a.age,end=brake?2.70:1.68;
 const grip=yardContact(a,brake?undefined:yardAngle(a.slot));
 const reach=yardEase((t-.19)/.41)*(1-yardEase((t-end-.08)/.37));
 const lean=(brake?.035:.17)*(1-yardTravel(a))*reach;
 const shift=-Math.sin(lean)*105;
 const x=game.player.x+shift, y=game.player.y;
 const wx=(grip.x-x)/PLAYER_SCALE+48,wy=(grip.y-y)/PLAYER_SCALE+89;
 const hx=34+(wx-34)*reach,hy=57+(wy-57)*reach;
 return {x,y,hx,hy,lean,reach};
}
function drawYardOperator(a,handOnly=false){
 const p=game.player,t=a.age;
 if(t<.19){
  if(!handOnly)sprite(t<.075&&a.fromDir==='back'?4:t<.14?6:0,p.x,p.y,-1,PLAYER_SCALE);
  return;
 }
 const pose=yardPose(a),{hx,hy,reach}=pose;
 const sx=39,sy=49,dx=hx-sx,dy=hy-sy,d=Math.max(1,Math.hypot(dx,dy));
 const bend=Math.sqrt(Math.max(0,12.5**2-d*d/4));
 const ex=(sx+hx)/2+dy/d*bend,ey=(sy+hy)/2-dx/d*bend;
 ctx.save();ctx.translate(pose.x,pose.y);ctx.scale(PLAYER_SCALE,PLAYER_SCALE);ctx.translate(-48,-89);
 if(!handOnly){
  ctx.save();ctx.translate(0,89);ctx.transform(1,0,pose.lean,1,-(pose.x-p.x)/PLAYER_SCALE,0);ctx.translate(0,-89);
  // Keep the braced boots, face and coat of the existing pushing cel.
  drawFrameDetail(1139,0,0,96,40,0,0,96,40);
  drawFrameDetail(1139,30,40,66,6,30,40,66,6);
  drawFrameDetail(1139,36,46,60,8,36,46,60,8);
  drawFrameDetail(1139,32,54,64,3,32,54,64,3);
  drawFrameDetail(1139,0,57,96,39,0,57,96,39);ctx.restore();
 }
 function sleeve(ax,ay,bx,by,src,w){
  ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(ay-by,ax-bx));
  const len=Math.hypot(bx-ax,by-ay);drawFrameDetail(1139,src,47,w,8,-len-1,-3.5,len+2,8);ctx.restore();
 }
 if(!handOnly)sleeve(sx,sy,ex,ey,29,11);
 if(!handOnly||reach>.93){
  sleeve(ex,ey,hx,hy,20,10);
  // At contact the thumb and fingers close on the same pixel as the moving grip.
  if(reach>.93)drawFrameDetail(0,40,65,10,7,hx-5,hy-3,10,7);
  else drawFrameDetail(1139,12,41,8,13,hx-4,hy-6,8,12);
 }
 ctx.restore();
}
function playerFigure(){
 const p=game.player;
 const service=game.service?.aligned&&game.service.age>0?game.service:null;
 let f=0,face=p.face;
 if(game.flareFlash?.age<.28){
  const flash=game.flareFlash;
  f=flash.prone?3:1135;face=flash.prone?flash.face:-flash.face;
 }
 else if(game.grip){
  const g=game.grip;
  if(g.prone)f=40+anklePose(g).step;
  else if(g.progress<.31)f=1132+coatCel(g);
  else f=g.progress<.40?1136:g.progress<.50?1137:g.progress<.61?1138:1139;
  face=g.prone?-g.z.face:g.z.face;
 }
 else if(service?.kind==='yardSwitch'||service?.kind==='yardBrake'){
  return {f:1139,face:-1,service,yard:true};
 }
 else if(service){
  const t=service.age,reach=service.kind==='card'?1138:[1140,1138,1137][service.index];
  f=t<.14?1141:t<.26?1136:t<.38?1137:t<.72?reach:t<.88?1137:1136;
  face=service.spot.side;
 }
 else if(p.shoveFinish){f=p.shoveFinish.age<.11?1140:1141;face=p.shoveFinish.face}
 else if(game.canAction&&(game.canAction.kind==='throw'||game.canAction.aligned)){
  const a=game.canAction,picking=a.kind==='pickup';
  f=(a.can.kind==='bottle'?48:0)+(picking?72:96)+Math.min(23,Math.floor(a.age*(picking?24:26)));face=a.face;
 }
 else if(p.rise){
  const view=p.dir==='back'?1:p.dir==='front'?2:0;
  face=view?1:p.face;f=riseCel(p,view);
 }
 else if(p.descent&&p.descent.age>=RUN_BRAKE_TIME){
  const view=p.dir==='back'?1:p.dir==='front'?2:0;
  face=view?1:p.face;
  f=1599+view*30+Math.min(29,Math.round(p.low*29));
 }
 else if(!game.canAction&&p.low>.02){
  const view=p.dir==='back'?1:p.dir==='front'?2:0;
  face=view?1:p.face;
  if(view)f=p.low>=1?-1:1599+30*view+Math.round(29*p.low);
  else if(p.low<.25)f=0;
  else if(p.low<.72)f=188+view;
  else if(p.crawlBlend<.4)f=172+view;
  else if(view===0&&p.crawlBlend<.75)f=175;
  else f=p.crawlContacts?-1:172+view;
 }
 else{
  const view=p.dir==='back'?1:p.dir==='front'?2:0;
  face=view?1:p.face;
  const walk=walkBanks[Math.round(p.walkAmount*4)];
  const bank=p.runAmount>=.73?1512:p.runAmount>=.24?1440:walk;
  f=bank?bank+view*24+Math.floor(p.stride*24):[0,4,6][view];
 }
 return {f,face,service};
}
let playerFrame=null,playerLamp=null;
const handIdle=[[-2,-21],[-7,-24],[9,-23],[8,-21],[9,-21],[10,-24],[9,-21],[9,-24]];
function normalHand(f){return f>=1152&&f<1584?walkHandOffsets[f-1152]:handIdle[f]}
function flashlightPose({f,face,service,yard}){
 if(!flashlightLayout||!flashlightArt.naturalWidth)return null;
 const p=game.player;
 const busy=yard||service||game.grip||game.canAction||game.heldCan||game.flareFlash?.age<.28||p.shoveFinish;
 const reg=!busy&&flashlightLayout.frames[f],view=reg?.view??p.dir,handMirror=view==='side'?face:1;
 const crouchHand=!busy&&view==='side'&&(f===188?[54,74]:f===172?[57,79]:null);
 // Preserve the palms on the floor (and the existing prop grips) by clipping the light to her bag strap.
 const hand=reg?.hand||crouchHand;
 const [rx,ry]=hand||(view==='side'?[39,p.low>.65?73:58]:[38,p.low>.65?74:60]);
 const [ax,ay]=flashlightLayout.anchor,hx=rx-ax,hy=ry-ay;
 const scale=PLAYER_SCALE;
 const standing=f>=1152||f===0||f===4||f===6||f===-1;
 const x=(standing?p.x:Math.round(p.x))+hx*scale*handMirror,y=(standing?p.y:Math.round(p.y))+hy*scale;
 return {cell:flashlightLayout.props[view],x,y,mirror:handMirror,reg,crouchHand,held:Boolean(hand)};
}
function paintFlashlight(lamp,f){
 const {cell:c,x,y,mirror,reg,crouchHand}=lamp;
 const [sx,sy,w,h]=game.flashlight.lit?c.on:c.off,[gx,gy]=c.grip;
 ctx.save();ctx.translate(x,y);ctx.scale(mirror*PLAYER_SCALE,PLAYER_SCALE);
 ctx.drawImage(flashlightArt,sx,sy,w,h,-gx,-gy,w,h);
 if(reg?.fingers&&flashlightFingers.naturalWidth){
  const [u,v,fw,fh,left,top]=reg.fingers;
  ctx.drawImage(flashlightFingers,u,v,fw,fh,left-reg.hand[0],top-reg.hand[1],fw,fh);
 }else if(crouchHand){
  const [hx,hy]=crouchHand;drawFrameDetail(f,hx-1,hy-1,2,3,-1,-1,2,3);
 }
 ctx.restore();
}
function drawPlayer(){
 const p=game.player,{f,face,service,yard}=playerFrame??playerFigure();
 if(yard){oval(p.x,p.y-4,28,7,'rgba(9,20,20,.55)');drawYardOperator(service);if(playerLamp)paintFlashlight(playerLamp,f);return}
 const scale=PLAYER_SCALE;
 const crawling=p.low*p.crawlBlend;
 const airborne=Math.max(0,Math.min(1,((p.stride%.5)-.32)/.18));
 const shadowScale=1-.12*p.runAmount*Math.sin(Math.PI*airborne);
 // Vertical crawl cels carry contact shadows under the supporting palm and knee.
 if(f!==-1||p.dir==='side'){
  const settle=p.dir==='side'?0:Math.max(0,(p.low-.68)/.32);
  oval(p.x,p.y-(2+7*settle)*scale,(11+(p.dir==='side'?5:1)*crawling)*scale*shadowScale,
   (3.5+1.2*crawling+settle)*scale*shadowScale,'rgba(9,20,20,'+(.66-.4*settle)+')');
 }
 if(f===-1)drawCrawlingPlayer(p);else sprite(f,p.x,p.y,face,scale);
 if(playerLamp)paintFlashlight(playerLamp,f);
 if(service?.kind==='card'&&service.contact){
  // The right edge stays between the thumb and forefinger as the arm retracts.
  const [hx,hy]=f===1138?[22,51]:f===1137?[28,49]:[35,52];
  ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(face*scale,scale);
  ctx.translate(hx-48,hy-89);ctx.rotate(-.18*Math.min(1,(service.age-.53)*3));
  ctx.drawImage(voltageCard,-12,-4.5,13,8);ctx.restore();
  ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(face*scale,scale);
  drawFrameDetail(f,hx,hy-1,3,4,hx-48,hy-90,3,4);ctx.restore();
 }
 if(game.heldCan&&((f>=0&&f<8)||(f>=1152&&f<1584))&&!game.grip){
  const [x,y]=normalHand(f);ctx.save();ctx.translate(p.x+x*scale*face,p.y+y*scale);ctx.rotate(-.32*face);
  paintCan(game.heldCan);ctx.restore();
 }
 if(game.grip?.prone)drawAnkleContact(game.grip,true);
 if(game.flareFlash?.age<.28){
  const flash=game.flareFlash;
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(scale*flash.face,scale);
  ctx.translate(flash.prone?7:15,flash.prone?-22:-35);ctx.rotate(flash.prone?.6:-.34);
  ctx.fillStyle='#372425';ctx.fillRect(0,-2,10,4);
  ctx.fillStyle='#ba583b';ctx.fillRect(1,-1,7,2);
  ctx.fillStyle='#ffd789';ctx.fillRect(8,-1,2,2);ctx.restore();
 }
 if(game.grip){const g=game.grip,y=p.y-ACTOR_HEIGHT-12;ctx.fillStyle='#141e20';ctx.fillRect(p.x-23,y,46,7);ctx.fillStyle='#ffd16a';ctx.fillRect(p.x-22,y+1,44*Math.min(1,g.progress/.72),5)}
}
function drawFlare(){
 const flash=game.flareFlash;
 if(!flash)return;
 const s=flash.z.scale,t=flash.age;
 // Keep the flash at contact as the player breaks free. Sparks fall to the floor.
 const x=flash.x-flash.face*(flash.prone?25:6)*s,y=flash.y-(flash.prone?17:49)*s;
 ctx.save();ctx.translate(x,y);ctx.scale(s,s);
 if(t<.21){
  ctx.globalAlpha=1-t/.21;ctx.fillStyle='#e85335';ctx.fillRect(-10,-4,20,8);
  ctx.fillStyle='#fff0a1';ctx.fillRect(-2,-7,4,14);ctx.fillRect(-6,-2,12,4);
 }
 ctx.globalAlpha=Math.max(0,1-t/.78);
 for(let i=0;i<13;i++){
  const a=i*2.4,v=18+(i%5)*8;
  ctx.fillStyle=i%3?'#e5763f':'#ffeaa4';
  ctx.fillRect(Math.round(Math.cos(a)*v*t),Math.round(Math.sin(a)*v*t-16*t+36*t*t),2,2);
 }
 ctx.restore();
}
function drawCan(c){
 const f=c.flight,t=f?Math.min(1,f.time/f.duration):0,h=f?(1-t)*f.height+4*t*(1-t)*110:0;
 ctx.save();
 for(const piece of foreground){
  if(c.y<piece.depth&&c.y+24>=piece.top&&c.y-h-24<=piece.bottom&&c.x+28>=piece.left&&c.x-28<=piece.right)ctx.clip(piece.mask,'evenodd');
 }
 ctx.translate(c.x,c.y);
 const angle=c.angle+(f?t*12:0);
 ctx.save();ctx.rotate(f?0:angle);oval(1,3,c.kind==='bottle'?20:16,f?4:7,'rgba(28,20,20,.38)');ctx.restore();
 ctx.translate(0,-h);ctx.rotate(angle);paintCan(c);ctx.restore();
}
// Some poses paint only a hand or a prop from its original animation cell.
function drawFrameDetail(id,x,y,w,h,dx,dy,dw,dh){
 const [sx,sy,sw,sh,left,top]=spriteFrames[id];
 const l=Math.max(left,x),t=Math.max(top,y),r=Math.min(left+sw,x+w),b=Math.min(top+sh,y+h);
 if(l>=r||t>=b)return;
 ctx.drawImage(actors,sx+l-left,sy+t-top,r-l,b-t,dx+(l-x)*dw/w,dy+(t-y)*dh/h,(r-l)*dw/w,(b-t)*dh/h);
}
function paintCan(c){
 // Both props share their atlas artwork with the pickup and throw poses.
 const glass=c.kind==='bottle',width=glass?19:14,height=glass?8:9;
 drawFrameDetail(168,glass?24:0,0,width,height,-width*PLAYER_SCALE/2,-height*PLAYER_SCALE/2,width*PLAYER_SCALE,height*PLAYER_SCALE);
}
function drawLaundry(){
 const t=game.elapsed;
 for(const [l,u,r,b] of level.grates){
  ctx.save();ctx.translate((l+r)/2,(u+b)/2);
  if(b-u>r-l){ctx.rotate(Math.PI/2);prop(ctx,'drain',0,0,b-u,r-l)}
  else prop(ctx,'drain',0,0,r-l,b-u);
  ctx.restore();
 }
 if(game.masked){
  ctx.save();ctx.strokeStyle='#cbc3ac95';ctx.lineWidth=3;
  for(const x of [316,381,447,513,579,645])for(let j=0;j<3;j++){
   const angle=t*11+j*Math.PI*2/3;
   ctx.beginPath();ctx.arc(x,408,14,angle,angle+.65);ctx.stroke();
  }
  ctx.restore();
 }
 ctx.save();
 ctx.imageSmoothingEnabled=true;
 // The second locker opens on its right hinge. Keep the frame, feet and vents
 // in the original room perspective, including the shadow inside its jamb.
 if(game.hasKey){
  ctx.drawImage(bg,134,134,20,68,122,105,38,111);
  const interior=ctx.createLinearGradient(122,0,160,0);
  interior.addColorStop(0,'rgba(21,15,22,.94)');
  interior.addColorStop(.45,'rgba(30,20,23,.76)');
  interior.addColorStop(1,'rgba(36,24,28,.60)');
  ctx.fillStyle=interior;ctx.fillRect(122,105,38,111);
  ctx.drawImage(bg,121,216,37,4,123,176,35,3);
  ctx.save();
  ctx.transform(.65,-.065,0,1,158-158*.65,158*.065);
  ctx.drawImage(bg,122,103,37,114,122,103,37,114);
  ctx.restore();
 }else{
  // A worn brass padlock through the handle. The key is inside this locker.
  prop(ctx,'lock',131,175,13,18);
 }
 // Mount a miniature of the room's real breaker enclosure on the two conduits
 // beside the dock. Its painted hinges, screws and patina come from the wall art.
 ctx.drawImage(bg,315,82,60,84,1391,145,32,41);
 if(game.powered){
  ctx.fillStyle='#324735';ctx.fillRect(1412,154,4,5);
  ctx.fillStyle='#91b77a';ctx.fillRect(1413,155,2,3);
  ctx.fillStyle='#c1cb96';ctx.fillRect(1413,155,1,1);
 }
 ctx.restore();
 if(game.door>0){
  const h=Math.round(game.door*116);
  ctx.fillStyle='#16151b';ctx.fillRect(1450,218-h,145,h);
  ctx.fillStyle='#b3a58d';ctx.fillRect(1450,217-h,145,3);
  ctx.fillStyle='#50494b';ctx.fillRect(1450,215,145,3);
 }
}
function makeBloodLayer(){
 const layer=document.createElement('canvas');
 layer.width=Math.ceil(WORLD_W/2);layer.height=Math.ceil(WORLD_H/2);
 const ink=layer.getContext('2d');
 let seed=level.number*907;
 function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 function blot(x,y,rx,ry,color){
  ink.fillStyle=color;ink.beginPath();
  for(let i=0;i<15;i++){
   const a=2*Math.PI*i/15,r=.68+random()*.45;
   const px=Math.round(x+Math.cos(a)*rx*r),py=Math.round(y+Math.sin(a)*ry*r);
   if(i)ink.lineTo(px,py);else ink.moveTo(px,py);
  }
  ink.closePath();ink.fill();
 }
 ink.save();ink.beginPath();
 const [l,t,r,b]=level.bounds;
 ink.rect(l/2,t/2,(r-l)/2,(b-t)/2);
 ink.clip();
 ink.scale(.5,.5);
 for(const piece of foreground)ink.clip(piece.mask,'evenodd');
 ink.scale(2,2);
 for(const [id,[x,y,face]] of level.beds.entries()){
  const stainScale=zombieScale(id)*76/105;
  ink.save();ink.translate(x/2,y/2);ink.scale(face*stainScale,stainScale);
  const cx=1+random()*11,cy=-5-random()*4,size=13+random()*14;
  blot(cx,cy,size,size*.55,'rgba(63,17,23,.70)');
  blot(cx+3,cy+1,size*.78,size*.41,'rgba(115,35,39,.57)');
  blot(cx+5,cy,size*.41,size*.22,'rgba(80,21,29,.8)');
  for(let j=0;j<4;j++){
   const sx=cx-random()*size,sy=cy+random()*9-3;
   blot(sx-6,sy,9+random()*9,1+random()*2,'rgba(94,29,35,.62)');
  }
  for(let j=0;j<14;j++){
   const a=random()*Math.PI*2,rad=size*(.8+random()*.9);
   blot(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad*.52,1+2*random(),1+1.5*random(),'rgba(91,24,34,.78)');
  }
  ink.restore();
 }
 ink.restore();return layer;
}
// Stock boxes use the record sleeves and painted lighting from this room.
const radioCrates=level.image==='radio.jpg'?[
 {source:[386,188,71,87],outline:[1,85,1,40,5,20,9,18,12,1,68,1,68,19,71,19,70,85],x:1004,bottom:279},
 {source:[305,169,79,107],outline:[2,105,1,59,7,24,10,22,14,2,71,2,72,23,78,24,73,105],x:1042,bottom:307},
 {source:[386,188,71,87],outline:[1,85,1,40,5,20,9,18,12,1,68,1,68,19,71,19,70,85],x:999,bottom:331},
 {source:[305,169,79,107],outline:[2,105,1,59,7,24,10,22,14,2,71,2,72,23,78,24,73,105],x:1021,bottom:400}
]:[];
let foreground=roomForeground();
let bloodLayer=makeBloodLayer();
function marker(point,sign,caption,color){
 ctx.save();ctx.translate(point.x,point.y);
 ctx.strokeStyle=color;ctx.lineWidth=2;
 ctx.beginPath();ctx.ellipse(0,0,25,8,0,0,2*Math.PI);ctx.stroke();
 ctx.translate(0,-11+Math.sin(game.elapsed*2)*2);
 ctx.fillStyle='#142021ef';ctx.fillRect(-21,-35,42,32);
 ctx.strokeRect(-21,-35,42,32);
 ctx.textAlign='center';ctx.fillStyle=color;ctx.font='bold 18px monospace';ctx.fillText(sign,0,-12);
 ctx.font='bold 15px monospace';ctx.lineWidth=4;ctx.strokeStyle='#132022';ctx.strokeText(caption,0,-43);ctx.fillText(caption,0,-43);
 ctx.restore();
}
// Archive props share the painted paper, cast iron and brass of this room.
const archiveCard=level.cluePoint?.fixture?.map(n=>n*2),archiveCode=[1206,204];
function paintArchiveCard(c){
 c.save();c.translate(...archiveCard);c.rotate(-.065);
 prop(c,'card',0,0,37,23);
 c.font='italic 6px Georgia';c.fillStyle='#493828';c.fillText('Arquivo',-12,0);
 c.restore();
}
function paintArchiveCode(c){
 // Three of the existing brass pulls carry paper inserts. Use the native trim
 // at this exact drawer row, keeping the frame, handle and joinery intact.
 const patterns=[[],[[0,0]],[[-3,-2],[3,2]],[[-3,-2],[0,0],[3,2]],
  [[-3,-2],[3,-2],[-3,2],[3,2]],[[-3,-2],[3,-2],[0,0],[-3,2],[3,2]]];
 for(const [i,digit] of [...game.challengeState.marks].entries()){
  const x=archiveCode[0]+(i-1)*36,y=archiveCode[1];
  c.drawImage(bg,x-9,y-6,18,12,x-10,y-6,20,13);
  c.save();c.translate(x,y+.5);
  for(const [dx,dy] of patterns[Number(digit)]){
   c.fillStyle='#e3ba77';c.fillRect(dx-.6,dy+.4,2,1.4);
   c.fillStyle='#493125';c.beginPath();c.ellipse(dx,dy,1.24,1.13,-.16,0,Math.PI*2);c.fill();
  }c.restore();
 }
}
function paintArchiveLetters(c){
 c.save();c.font='bold 11px Georgia';c.textAlign='center';
 for(const bin of level.challenge.drawers){
  const x=bin.x,y=bin.y-43;
  c.drawImage(bg,1088,113,18,10,x-10,y-8,20,12);
  c.fillStyle='#503823';c.fillText(bin.label,x,y+1);
 }c.restore();
}
const archiveSafeArt=new Map();
function drawArchiveSafe(){
 const state=game.challengeState.open?(game.hasKey?'empty':'key'):'closed';
 if(!archiveSafeArt.has(state))archiveSafeArt.set(state,makeArchiveSafe(state));
 ctx.drawImage(archiveSafeArt.get(state),755,208);
}
function makeArchiveSafe(state){
 // The jambs and the desktop already belong to the background. Fit a steel
 // strongbox between the two uprights, under the three sorting trays.
 const w=81,h=46,open=state!=='closed';
 const art=document.createElement('canvas');art.width=w;art.height=h;
 const ctx=art.getContext('2d');ctx.save();
 if(open){
  // Recess, back wall and the key resting on its ledge.
  ctx.drawImage(bg,760,238,69,15,0,0,w,h);
  const shade=ctx.createLinearGradient(0,0,0,h);shade.addColorStop(0,'#120f10d9');shade.addColorStop(.8,'#251d2080');shade.addColorStop(1,'#58432c40');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
  if(state==='key')prop(ctx,'key',47,30,22,17);
  ctx.transform(.27,.065,0,1,0,0);
 }
 prop(ctx,'safe',w/2,h/2,w,h);
 ctx.restore();return art;
}
function currentLead(){
 if(game.alarm?.active){
  if(game.alarm.hasTag&&level.trap.holder)return level.trap.leads[1];
  if(game.alarm.hasTag)return game.alarm.hint+' '+level.trap.leads[1];
  return level.trap.leads[0];
 }
 if(game.level.number===4&&game.inquiry.step===2&&!game.challengeState.pinSet)return 'Você está com um pino da bandeja. Teste-o na abertura do motor.';
 if(workshopArt&&game.challengeState.pinSet&&!game.challengeState.plateRead)return 'A trava abriu espaço para a placa presa ao motor.';
 if(game.challengeState?.dispatchReady&&!game.powered&&!game.challengeState.replayDone)return game.challengeState.replay.instruction;
 if(game.photoActive)return level.photos[game.photoIndex].hint;
 if(level===pharmacy)return 'A luz verde marca a saída no canto superior direito. Se um corpo começar a perceber seus passos, pare.';
 if(level===laundry){
  if(game.powered)return 'A porta de metal embaixo da placa DOCA já pode abrir.';
  return game.hasKey?'Há um painel ao lado da porta de metal. Abra o painel com a chave.':
   'A chave da doca fica guardada num dos armários de metal à esquerda. Procure o cadeado.';
 }
 if(game.powered)return level.challenge.wheel?'Passe pela cortina de metal que você abriu.':level.challenge.signal?'Embarque no vagão à esquerda, junto à lanterna.':'A saída está liberada.';
 if(level.challenge?.wheel&&game.hasKey)return 'A chave serve na roda ao lado da cortina de metal.';
 if(game.challengeState?.readyToShip)return 'O pedido identifica o transporte. O guincho alcança o barco e a vagoneta segue pelos trilhos.';
 if(game.challengeState?.routeSet)return game.challengeState.signalAt==null?'No posto listrado, peça passagem ao guarda.':'O poste, a lanterna do vagão e o aviso no canto mostram a mesma luz. Quando ficar acesa direto, erga o sinal.';
 if(level.records){
  if(level.challenge.lever&&game.challengeState.entered===1)return game.challengeState.clamped?
   'O freio está travado. Volte às três alavancas e escolha o desvio de saída.':
   'Gire a roda do freio na vagoneta de manutenção.';
  const next=level.records.findIndex((_,i)=>!game.challengeState.read.has(i));
  if(next<0&&level.challenge.carts&&game.challengeState.keyDrawerOpen)return 'A gaveta está aberta.';
  return next<0?level.challenge.finalLead:level.records[next].lead;
 }
 if(game.inquiry){
  return level.investigation.leads[game.inquiry.step];
 }
 const s=game.challengeState;
 if(!game.hasClue)return 'Alguém deixou uma ficha na frente da última estante, perto das caixas.';
 if(!s.fileFound)return 'A ficha separa as gavetas por data de entrega. Em que dia o vigia entregou a pasta?';
 if(!s.read)return 'A pasta do vigia está aberta. O que ele deixou lá dentro?';
 if(!s.open)return finalPhotoUse();
 return 'A porta do cofre cedeu. A chave continua lá dentro.';
}
// Half-resolution art coordinates locate the painted fixture independently of the
// reachable point at its base. Only add artwork when the original prop needs it.
function dressInvestigation(paint){
 const q=level.investigation;
 if(level.challenge?.drawers){paintArchiveCard(paint);paintArchiveLetters(paint);return}
 if(!q)return;
 paint.save();paint.scale(2,2);
 function at([x,y],fn){
  paint.save();paint.translate(x,y);fn();paint.restore();
 }
 const [clue,,station,latch]=q.fixtures;
 if(level.number===4){
  at(clue,()=>{paint.rotate(-.055);prop(paint,'clipboard',0,0,18,25,2)});
  at(station,()=>{paint.imageSmoothingEnabled=false;paint.drawImage(workshopArt,132,0,30,32,-15,-17,30,32)});
 }else if(level.number===7){
  at(clue,()=>{paint.rotate(.08);prop(paint,'clipboard',0,0,13,18,2)});
  at(latch,()=>prop(paint,'sensor',0,0,16,23,2));
 }else if(level.number===8){
  at(clue,()=>{paint.rotate(.12);prop(paint,'ticket',0,0,21,11,2)});
 }
 paint.restore();
}
// One printed card is used both in the metal pocket and in the player's HUD.
const voltageCard=level.trap?.holder?document.createElement('canvas'):null;
let printedOrder=null;
if(voltageCard){
 voltageCard.width=188;voltageCard.height=101;voltageCard.className='voltage-card';
 voltageCard.hidden=true;voltageCard.setAttribute('role','img');
}
function printVoltageCard(){
 const order=game.alarmOrder;
 if(printedOrder===order)return;
 printedOrder=order;
 const c=voltageCard.getContext('2d');
 c.clearRect(0,0,188,101);prop(c,'card',94,50.5,188,101);
 c.fillStyle='#384e53';c.font='bold 16px monospace';c.fillText('FICHA DAS CHAVES',23,19);
 c.fillStyle='#826749';c.font='10px monospace';c.fillText('SUBESTAÇÃO  /  FUSÍVEIS',24,32);
 level.trap.symbols.forEach((name,i)=>{
  const y=49+20*i;
  c.fillStyle='#b7af95';c.fillRect(22,y-12,155,1);
  c.fillStyle=['#43758a','#ad7737','#61774b'][i];c.fillRect(25,y-6,7,7);
  c.fillStyle='#343d36';c.font='bold 13px monospace';c.fillText(name,40,y+2);
  c.fillText(level.trap.voltage(order,i)+' V',132,y+2);
 });
 voltageCard.setAttribute('aria-label','Ficha das chaves. '+level.trap.clue(order));
}
function paintVoltagePocket(paint,hasCard,pull=0){
 const {x,y}=level.trap.holder;
 printVoltageCard();
 paint.save();paint.translate(x,y);paint.imageSmoothingEnabled=false;
 prop(paint,'pocket',0,0,47,33);
 if(hasCard)paint.drawImage(voltageCard,-18,-16-6*pull,36,23);
 // Leave the printed card behind the retaining lip.
 const [px,py]=propCells.get('pocket');
 paint.drawImage(propSheet,px,py+99,160,61,-23.5,3.9,47,12.6);
 paint.restore();
}
function drawVoltagePocket(){
 const pull=game.service?.kind==='card'?Math.max(0,Math.min(1,(game.service.age-.40)/.13)):0;
 paintVoltagePocket(ctx,!game.alarm?.hasTag,pull);
 const switches=level.trap.fuses,alarm=game.alarm;
 ctx.save();
 const mx=switches[1].x,my=switches[0].y;
 prop(ctx,'breakers',mx,my,62,39);
 switches.forEach((sw,i)=>{
  const up=alarm&&(alarm.kind==='sequence'?alarm.order.slice(0,alarm.entered).includes(i):alarm.mask&(1<<i)),x=mx+(i-1)*15;
  ctx.fillStyle=['#608fac','#c79d46','#67915e'][i];ctx.fillRect(x-4,my+(up?-6:2),8,3);
  if(up){ctx.fillStyle='#cce2a3';ctx.fillRect(x-2,my-9,4,2)}
 });
 ctx.restore();
}
function drawMotorRepair(paint){
 const age=Math.max(0,game.elapsed-game.challengeState.pinAt);
 const seated=Math.min(1,age/.22),released=Math.min(1,Math.max(0,(age-.22)/.33));
 const pin=workshopPins[game.inquiry.variant];
 // The steel lip masks the part of the service card still inside the housing.
 if(released>0){
  paint.save();paint.beginPath();paint.rect(1246,195,30,36);paint.clip();
  prop(paint,'card',1232+27*released,216-4*released,27,18);paint.restore();
 }
 paint.drawImage(workshopArt,pin.long?64:0,pin.shape*36,64,36,1207+11*seated,223-7*seated,32,18);
}
function drawWorkshopGate(){
 const amount=game.door;
 ctx.save();ctx.imageSmoothingEnabled=false;
 const lit=game.inquiry.step>=4;
 ctx.drawImage(workshopArt,lit?170:188,0,14,19,1371,142,28,38);
 if(game.challengeState.pinSet)drawMotorRepair(ctx);
 if(amount>0){
  const x=1424,y=82,w=172,h=163;
  ctx.drawImage(workshopArt,0,114,86,84,x,y,w,h);
  const leaf=Math.round(w/2*Math.cos(amount*Math.PI/2));
  if(leaf>0){
   ctx.drawImage(bg,x,y,w/2,h,x,y,leaf,h);
   ctx.drawImage(bg,x+w/2,y,w/2,h,x+w-leaf,y,leaf,h);
  }
 }
 ctx.restore();
}
function paintYardRoutePaper(paint,x,y){
 paint.save();paint.translate(x,y);paint.rotate(-.12);
 prop(paint,'card',0,0,38,28);
 paint.fillStyle='#5b432c';paint.font='bold 8px monospace';
 paint.textAlign='center';paint.textBaseline='middle';paint.fillText('MAPA',0,-4);
 paint.restore();
}
function drawMission(){
 if(workshopArt)drawWorkshopGate();
 const p=level.challenge;
 if(p.signal)drawRailSignal();
 if(yardRouteSheet&&!yardRouteSheetTaken)paintYardRoutePaper(ctx,yardRouteSheet.artX,yardRouteSheet.artY);
 if(p.wheel&&game.powered)drawBaggageShutter();
 if(voltageCard)drawVoltagePocket();
 if(p.drawers)drawArchiveSafe();
 if(p.carts&&game.challengeState.keyDrawerOpen)drawLuggageKey();
 const [l,t,r,b]=level.exit;
 const open=game.powered&&!game.alarm?.active;
 if(open)marker({x:(l+r)/2,y:(t+b)/2},'↑','SAÍDA','#c0ffac');
}
// The artwork is a flattened room. Trace the foreground objects once so a
// figure walking behind one disappears only under its painted silhouette.
function roomForeground(){
 const pieces=[];
 function add(depth,bounds,path,crate=false){
  // Clip to the room minus this prop. Even-odd also keeps the holes inside it.
  const mask=new Path2D();
  mask.rect(-WORLD_W,-WORLD_H,3*WORLD_W,3*WORLD_H);
  mask.addPath(path);
  const [left,top,right,bottom]=bounds;
  // The front face hides an actor until their ground contact clears it,
  // including when only a palm or boot sticks past the side of the furniture.
  const bases=level.furnitureBases?.[pieces.length];
  const front=bases?.reduce((edge,base)=>Math.max(edge,base[3]),depth)??depth;
  pieces.push({depth:front,left,top,right,bottom,mask,path,crate});
 }
 for(const [depth,bounds,path] of foregroundArt[level.image]){
  add(depth,bounds,new Path2D(path));
 }
 for(const crate of radioCrates){
  const top=crate.bottom-crate.source[3],path=new Path2D();
  for(let i=0;i<crate.outline.length;i+=2){
   const x=crate.x+crate.outline[i],y=top+crate.outline[i+1];
   if(i)path.lineTo(x,y);else path.moveTo(x,y);
  }
  path.closePath();
  add(crate.bottom,[crate.x,top,crate.x+crate.source[2],crate.bottom],path,true);
 }
 for(const [i,pt] of (level.challenge?.crateStations??[]).entries()){
  if(game.challengeState.sent===i)continue;
  const [left,right,path]=cargoProfiles[i];
  add(559,[left,421,right,494],new Path2D(path));
 }
 return pieces;
}
// Both colour and stripe count identify the shift seal.
function paintFreightSeal(c,x,y,r,seal){
 c.save();c.translate(x,y);c.rotate(-.12);c.scale(1,.86);
 const ink=seal?'#966423':'#2e596b';
 c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=Math.max(1,r*.13);
 c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
 c.beginPath();c.arc(0,0,r*.8,0,Math.PI*2);c.fill();
 c.fillStyle=seal?'#f2cb71':'#b9d9db';
 for(const offset of seal?[-.27,.27]:[0])c.fillRect(-r*.54,r*(offset-.09),r*1.08,r*.18);
 c.restore();
}
let paintedShipment=-1;
function refreshCargo(){
 foreground=roomForeground();bloodLayer=makeBloodLayer();scenery=prepareScenery();
}
function dressCargo(c){
 const s=game.challengeState;paintedShipment=s.sent;
 for(const [i,box] of s.boxes.entries()){
  const [left,right]=cargoProfiles[i],width=right-left;
  c.save();
  if(s.sent===i){
   // The same labelled crate is now hanging from the hook or on the rail cart.
   const boat=s.destination==='Cais';
   c.translate(boat?1090:1368,boat?166:181);c.scale(.86,.86);
   c.translate(-level.challenge.crateStations[i].x,-421);
   c.beginPath();c.rect(left+9,421,width-18,70);c.clip();
  }
  c.drawImage(cargoStock,left-660,0,width,74,left,421,width,74);
  const x=level.challenge.crateStations[i].x;
  c.save();c.translate(x,470);
  // Ink is printed on the recessed wooden panel of the case.
  c.fillStyle='#39271d';c.textAlign='center';c.font='bold 11px Georgia';
  c.fillText(box.dock.toUpperCase(),-10,-1);
  c.font='bold 10px Consolas,monospace';c.fillText(box.low+'–'+box.high+' °C',-10,10);
  paintFreightSeal(c,25,3,9,box.seal);c.restore();c.restore();
 }
 // The cabinet has a built-in dial. Each reading uses the same painted face
 // and rim; only the angle of the pointer changes. Its value is read up close.
 c.save();c.imageSmoothingEnabled=false;
 c.drawImage(cargoStock,(s.temp-7)*9,138,9,9,347,542,18,18);c.restore();
}
const luggageDrawers=[600,754,909];
function drawLuggageKey(){
 const x=luggageDrawers[game.challengeState.answer[0]];
 ctx.save();ctx.fillStyle='#30251e';ctx.fillRect(x-61,313,122,44);
 ctx.drawImage(scenery,x-61,315,122,41,x-61,335,122,40);
 if(!game.hasKey)prop(ctx,'key',x,328,36,20);
 ctx.restore();
}
function dressBaggage(paint){
 const bags=game.challengeState.bags;
 paint.save();paint.imageSmoothingEnabled=false;
 for(const [i,cart] of level.challenge.carts.entries()){
  for(const [side,bag] of bags[i].entries()){
   const [x,y]=cart.tags[side];
   paint.drawImage(baggageArt,48*bag.mark,0,23,38,x-8,y-18,22,34);
   if(bag.taped)paint.drawImage(baggageArt,96,48,22,19,x-46,y-32,25,22);
  }
 }
 for(const [mark,x] of luggageDrawers.entries())
  paint.drawImage(baggageArt,48*mark,0,23,38,x+23,325,15,25);
 paint.restore();
}
function drawBaggageShutter(){
 const up=Math.min(1,(game.elapsed-game.challengeState.releaseAt)/.95);
 const x=1143,y=142,w=207,h=183,remaining=Math.round(h*(1-up));
 ctx.save();ctx.imageSmoothingEnabled=false;
 // Reveal the dim service passage behind the rolling slats.
 ctx.drawImage(baggageArt,0,440,w,h,x,y,w,h);
 if(remaining)ctx.drawImage(bg,x,y+h-remaining,w,remaining,x,y,w,remaining);
 rotateWheel(1389,238,27,up*3.4);ctx.restore();
}
function rotateWheel(x,y,r,angle){
 ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.clip();
 ctx.rotate(angle);ctx.drawImage(bg,x-r,y-r,2*r,2*r,-r,-r,2*r,2*r);ctx.restore();
}
// Trace only the metal. Gravel and the gaps between the spokes stay stationary.
const railHandles=[];
const handleContour=[[-24,-76],[-22,-80],[-17,-83],[-10,-83],[-5,-80],[-4,-73],[0,-40],[1,-37],[4,-35],[5,-29],[2,-27],[2,-21],[7,-18],[9,0],[-12,0],[-13,-10],[-11,-18],[-8,-21],[-9,-27],[-15,-27],[-17,-30],[-17,-38],[-19,-47],[-23,-64]];
function leverOutline(){
 const path=new Path2D();handleContour.forEach(([x,y],j)=>j?path.lineTo(x,y):path.moveTo(x,y));path.closePath();return path;
}
function yardAngle(slot){
 const a=game.service,s=game.challengeState;
 if(a?.kind==='yardSwitch'&&a.slot===slot){
  if(a.wasSet)return .77;
  const returnTravel=a.rejected?1-yardEase((a.age-1.68)/.46):1;
  return .77*yardTravel(a)*returnTravel;
 }
 return s.answer.slice(0,s.entered).includes((s.shift+slot)%3)?.77:0;
}
function yardHandle(paint,i){
 const pivot=yardPivots[i],angle=yardAngle(i);
 if(!angle){
  paint.drawImage(bg,pivot.x-30,370,46,85,pivot.x-30,370,46,85);return;
 }
 paint.save();paint.translate(pivot.x,pivot.y);paint.rotate(angle);
 paint.drawImage(railHandles[i],-27,-85);paint.restore();
}
function brakeDisk(turn){
 if(!turn)return;
 const {x,y}=yardWheel;
 ctx.drawImage(baggageArt,84,350,84,74,1216,605,84,74);
 ctx.save();ctx.translate(x,y);ctx.scale(1,.87);ctx.rotate(turn);ctx.scale(1,1/.87);
 ctx.drawImage(baggageArt,0,350,84,74,1216-x,605-y,84,74);ctx.restore();
}
function dressRail(paint){
 const s=game.challengeState;
 for(const [i,pivot] of yardPivots.entries()){
  const path=leverOutline(i);
  const cut=document.createElement('canvas');cut.width=42;cut.height=86;
  const c=cut.getContext('2d');c.translate(27,85);c.clip(path);c.drawImage(bg,-pivot.x,-pivot.y);railHandles[i]=cut;
  paint.save();paint.translate(pivot.x,pivot.y);paint.beginPath();
  paint.moveTo(-29,-84);paint.lineTo(-2,-84);paint.lineTo(14,-1);paint.lineTo(-17,-1);paint.closePath();paint.clip();
  paint.drawImage(bg,-pivot.x+39,-pivot.y);paint.restore();
 }
 paint.save();paint.textAlign='center';paint.textBaseline='middle';paint.font='bold 14px Georgia';
 for(const [i,x] of [326,419,500].entries()){
  paint.fillStyle='#c5a679';paint.fillText('ABC'[(s.shift+i)%3],x,496);
 }
 prop(paint,'clipboard',110,182,27,36);paint.restore();
}
const railPostLight={x:1307,y:25,r:9},railWagonLight={x:81,y:202,r:10};
const railStatus=el('rail-status'),railStatusText=el('rail-status-text');
const railStatusArt=el('rail-status-art').getContext('2d');
function paintRailLight(paint,{x,y,r},lit,u=x,v=y,size=r){
 paint.save();paint.beginPath();paint.arc(u,v,size,0,Math.PI*2);paint.clip();
 if(lit){paint.globalCompositeOperation='lighter';paint.imageSmoothingEnabled=false;
  paint.drawImage(bg,x-r,y-r,2*r,2*r,u-size,v-size,2*size,2*size);
 }else{paint.fillStyle='rgba(39,23,25,.89)';paint.fillRect(u-size,v-size,2*size,2*size)}
 paint.restore();
}
function railStatusHud(){
 if(!level.challenge?.signal)return;
 const lamp=game.railLamp;
 railStatus.hidden=paused||game.outcome!=='play'||game.powered||lamp==='idle'||!!game.reading;
 if(railStatus.hidden)return;
 setLabel(railStatusText.id,lamp==='ready'?'Passagem liberada · Erga o sinal':'Aguarde a luz ficar fixa');
 if(railStatus.dataset.lamp===lamp)return;
 railStatus.dataset.lamp=lamp;
 const {x,y,r}=railPostLight;
 railStatusArt.clearRect(0,0,18,18);railStatusArt.imageSmoothingEnabled=false;
 railStatusArt.drawImage(bg,x-r,y-r,2*r,2*r,0,0,18,18);
 paintRailLight(railStatusArt,railPostLight,lamp!=='dark',9,9,9);
}
function drawRailSignal(){
 const s=game.challengeState;
 for(let i=0;i<3;i++)yardHandle(ctx,i);
 const brake=game.service?.kind==='yardBrake'?yardTravel(game.service):Number(Boolean(s.clamped));
 brakeDisk(brake*2.5*Math.PI);
 if(!s.routeSet||s.signalAt==null)return;
 const lit=game.railLamp!=='dark';
 for(const light of [railWagonLight,railPostLight])paintRailLight(ctx,light,lit);
 if(!game.powered)return;
 const raised=Math.min(1,(game.elapsed-s.releaseAt)/.8);
 ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.drawImage(baggageArt,0,146,127,36,1321,46,127,36);
 ctx.translate(1310,62);ctx.rotate(-raised*.34);
 ctx.drawImage(baggageArt,140,146,135,31,-2,-13,135,31);ctx.restore();
}
// Marks belong to the painted furniture. The close-up uses the same pixels
// as the room, so zooming a clue can't give a different result.
// Fit each mark to the front of its shelf or machine, below the photographed detail.
const markOffset={3:[0,0],4:[-3,7],5:[0,19],6:[0,17],7:[1,14],8:[0,13]};
function markPosition(){
 if(level.challenge?.drawers)return archiveCode.map(n=>n/2);
 const [x,y]=level.photos.at(-1).art,[dx,dy]=markOffset[level.number];
 return [x+dx,y+dy];
}
function drawRadioTape(paint,x,y,width,height){
 paint.save();paint.translate(x,y);paint.scale(width/196,height/120);
 paint.drawImage(radioTape,0,0,196,120);
 const marks=[...radioFiles[game.challengeState.file].marks];
 const lengths=marks.map(m=>m==='.'?6:19);
 let left=(196-lengths.reduce((a,b)=>a+b,0)-(marks.length-1)*7)/2;
 paint.fillStyle='#453023';
 for(const size of lengths){
  if(size===6){paint.beginPath();paint.arc(left+3,26,3,0,2*Math.PI);paint.fill()}
  else paint.fillRect(left,24,size,4);
  left+=size+7;
 }
 paint.restore();
}
function paintFinalMark(c,inspection=false){
 if(radioTape){
  // Replace the blank cassette already lying on the operator's desk.
  const [x,y]=markPosition();
  c.drawImage(bg,654,627,54,33,593,624,54,33);
  drawRadioTape(c,x*2-25,y*2-15,50,31);return;
 }
 if(level.challenge?.drawers){paintArchiveCode(c);return}
 const [x,y]=markPosition(),s=game.challengeState,v=s.sample??game.inquiry?.variant;
 c.save();c.translate(x*2,y*2);c.scale(.88,.88);
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#433328';
 switch(level.number){
  case 4:{
   prop(c,'socket',0,0,56,40);
   if(!inspection){
    // The uncleaned recess has one appearance in every case file.
    const grease=c.createRadialGradient(-3,-3,1,0,0,14);
    grease.addColorStop(0,'#665343');grease.addColorStop(.54,'#473b31');grease.addColorStop(1,'#352e28');
    c.fillStyle=grease;c.beginPath();c.ellipse(0,0,13,12,-.24,0,Math.PI*2);c.fill();
    c.strokeStyle='#89705a';c.lineWidth=1;c.beginPath();c.moveTo(-8,-4);c.quadraticCurveTo(-4,-7,2,-6);c.stroke();
    break;
   }
   const sides=pinProfiles[v].sides;
   c.beginPath();
   if(sides){for(let i=0;i<sides;i++){const a=i*2*Math.PI/sides-Math.PI/2;c.lineTo(Math.cos(a)*11,Math.sin(a)*11)}c.closePath()}
   else c.arc(0,0,10,0,2*Math.PI);
   const inside=c.createLinearGradient(0,-9,0,9);inside.addColorStop(0,'#211c1a');inside.addColorStop(1,'#59493b');
   c.fillStyle=inside;c.fill();c.strokeStyle='#c09d68';c.lineWidth=1.4;c.stroke();break;
  }
  case 6:{
   prop(c,'fuse',0,0,29,54);
   const pairs=[['☾','●'],['★','☾'],['●','★']];
   c.font='bold 14px Segoe UI Symbol';c.fillText(pairs[v][0],0,-7);c.fillText(pairs[v][1],0,7);break;
  }
  case 7:prop(c,['needleLeaf','heartLeaf','fanLeaf'][v],0,0,38,47);break;
  case 8:prop(c,'ticket',0,0,78,34);c.font='bold 15px Consolas,monospace';c.fillText(ticketFiles[v][1],-6,0);break;

 }

 c.restore();
}
const finalObjects={
 3:'Etiqueta da fita',4:'Encaixe do motor',5:'Etiquetas do vigia',6:'Peça de porcelana',
 7:'Folha guardada',8:'Pedaço do bilhete'
};
function finalPhotoUse(){
 switch(level.number){
  case 3:return 'Esta etiqueta mostra o que ficou gravado. Use a anotação do diário para interpretar as marcas. Na mesa dos toca-discos, procure a fita que tocaria essa chamada.';
  case 4:return pinProfiles[game.challengeState.sample].detail+' Compare a marca com os pinos da bandeja. A ordem de serviço conta o que aconteceu com o comprimento na última tentativa.';
  case 5:return ['Cada puxador tem um grupo de furos. Guarde os três grupos na ordem em que aparecem. O relatório do vigia explica como usá-los na fechadura do cofre.',
   'Cada etiqueta corresponde ao puxador da mesma posição no cofre. Compare os furos com a regra do vigia antes de mexer nos trincos.',
   'O puxador central traz a marca de referência do vigia. Compare essa marca com as medições dos pares de contatos no cofre da mesa.',
   'As etiquetas mostram como são os três puxadores. Use o relatório para decidir quantos pinos colocar em cada posição do cofre.'][game.challengeState.file];
  case 6:return 'Esta é a peça quebrada. No transformador marcado 4, 5 e 6 há um painel com peças de troca. A lista desse painel começa pelo desenho de baixo. Compare os dois desenhos da foto para escolher a peça que serve.';
  case 7:return 'O jardineiro guardou esta folha como amostra. Encontre seu formato na anotação da estufa. Use o pedido que ele escreveu para escolher uma muda na bandeja.';
  case 8:return 'O carimbo ainda dá para ler. Junte a hora dele ao que está escrito no pedaço do banco. No carrinho de achados, escolha a passagem que bate com as duas pistas.';
 }
}
function photoTitle(index){
 return index===level.photos.length?finalObjects[level.number]:'Foto · '+level.photos[index-1].subject;
}
// Each print keeps the scene's proportions. Only the final inspection exposes the mark.
function photograph(canvas,art,center,width,detail){
 const ctx=canvas.getContext('2d'),height=width*canvas.height/canvas.width;
 const x=Math.max(0,Math.min(art.width-width,center[0]*2-width/2));
 const y=Math.max(0,Math.min(art.height-height,center[1]*2-height/2));
 let source=art,sx=x,sy=y;
 if(detail){
  // An exposed socket or fitted pin is painted on its native pixel grid before
  // enlarging the print. A journal never renders a sharper second illustration.
  const left=Math.floor(x),top=Math.floor(y);
  source=document.createElement('canvas');
  source.width=Math.ceil(x+width)-left;source.height=Math.ceil(y+height)-top;
  const surface=source.getContext('2d');surface.translate(-left,-top);
  surface.drawImage(art,left,top,source.width,source.height,left,top,source.width,source.height);
  detail(surface);sx-=left;sy-=top;
 }
 ctx.imageSmoothingEnabled=false;
 ctx.drawImage(source,sx,sy,width,height,0,0,canvas.width,canvas.height);
}
function cluePrint(canvas,index){
 const photo=level.photos[index];
 if(photo)photograph(canvas,scenery,photo.art,photo.width);
 else if(workshopArt)photograph(canvas,scenery,markPosition(),110,c=>paintFinalMark(c,true));
 else photograph(canvas,scenery,markPosition(),110);
}
function showEvidence(page){
 const panel=el('paper-evidence'),found=el('found-print'),next=el('next-print');
 const viewing=page.kind==='photo',index=viewing?page.index:(page.photoAtRead??game.photoIndex);
 const workshop=level.number===4;
 const enclosed=!workshop&&!viewing&&(page.hadEnclosure??hasPhotoEnclosure(page))&&level.photos;
 if(workshop&&page.title==='Placa atrás da trava'){
  found.hidden=false;next.hidden=true;panel.hidden=false;
  photograph(found.querySelector('canvas'),scenery,[620,112],128,drawMotorRepair);
  found.querySelector('figcaption').textContent='Pino encaixado e placa liberada';return;
 }
 const previous=!workshop&&viewing&&index>0&&!page.direct?level.photos[index-1]:null;
 if(page.kind==='observation'||page.kind==='route-sheet'){
  const hasRaster=Boolean(page.raster||page.crop);
  next.hidden=true;found.hidden=!hasRaster;panel.hidden=!hasRaster;
  if(hasRaster){
   const c=found.querySelector('canvas');
   if(page.raster){
    const paint=c.getContext('2d'),scale=Math.min(c.width/page.raster.width,c.height/page.raster.height);
    const w=Math.round(page.raster.width*scale),h=Math.round(page.raster.height*scale);
    paint.clearRect(0,0,c.width,c.height);paint.imageSmoothingEnabled=false;
    paint.drawImage(page.raster,Math.round((c.width-w)/2),Math.round((c.height-h)/2),w,h);
   }else{
    const [x,y,w,h]=page.crop;
    photograph(c,scenery,[(x+w/2)/2,(y+h/2)/2],Math.max(w,h*c.width/c.height));
   }
   found.querySelector('figcaption').textContent=page.title;
  }
  return;
 }
 let fixture=page.fixture;
 if(!viewing&&!fixture){
  if(page.title===level.investigation?.clue.name)fixture=level.investigation.fixtures[0];
  else if(page.title==='Ficha de localização')fixture=archiveCard.map(n=>n/2);
  else if(page.title==='Relatório do vigia'){
   const bin=level.challenge.drawers[game.challengeState.drawer];fixture=[bin.x/2,(bin.y-42)/2];
  }else if(page.voltages)fixture=[level.trap.holder.x/2,level.trap.holder.y/2];
  else if(page.kind==='plate'&&level.trap?.tag)fixture=[level.trap.tag.x/2,level.trap.tag.y/2-24];
 }
 next.hidden=!(viewing||enclosed);found.hidden=workshop||(!previous&&!fixture)||(viewing&&index===level.photos.length);
 panel.hidden=next.hidden&&found.hidden;
 if(!found.hidden){
  const card=Boolean(page.voltages&&voltageCard);
  photograph(found.querySelector('canvas'),scenery,previous?previous.art:fixture,
   previous?previous.width:card?124:cargoStock&&page.kind==='gauge'?84:158,
   card?paint=>paintVoltagePocket(paint,true):undefined);
  found.querySelector('figcaption').textContent=previous?previous.subject:card?'Ficha no bolso do transformador':page.kind==='gauge'?'Mostrador do armário refrigerado':'Local da leitura';
 }
 if(!next.hidden){
  cluePrint(next.querySelector('canvas'),index);
  next.querySelector('figcaption').textContent=index===level.photos.length?'Detalhe encontrado':
    'Procure na sala o local desta foto';
 }
}
// These rooms reuse painted furniture from other interiors. Project its actual
// outline onto the new floor so chair legs, cart wheels and the open space
// underneath a table receive the same light as the room around them.
const transplantedFurniture={10:[0,1,2]};
function groundFurniture(paint){
 const indices=transplantedFurniture[level.number];
 if(!indices)return;
 const layer=document.createElement('canvas');
 layer.width=Math.ceil(WORLD_W/2);layer.height=Math.ceil(WORLD_H/2);
 const shade=layer.getContext('2d');shade.scale(.5,.5);
 shade.fillStyle='rgba(45,26,24,.34)';shade.filter='blur(1.2px)';
 for(const index of indices){
  const piece=foreground[index];
  shade.save();shade.translate(3,piece.bottom+5);shade.scale(1,.075);
  shade.translate(0,-piece.bottom);shade.fill(piece.path,'evenodd');shade.restore();
 }
 paint.save();
 for(const piece of foreground)paint.clip(piece.mask,'evenodd');
 paint.drawImage(layer,0,0,layer.width*2,layer.height*2);paint.restore();
}
function prepareScenery(){
 if(!level.photos&&!level.investigation&&!level.challenge?.carts&&!cargoStock&&!level.challenge?.signal)return bg;
 const art=document.createElement('canvas');art.width=WORLD_W;art.height=WORLD_H;
 const paint=art.getContext('2d');paint.drawImage(bg,0,0,WORLD_W,WORLD_H);
 groundFurniture(paint);
 if(level.challenge?.carts)dressBaggage(paint);
 if(cargoStock)dressCargo(paint);
 if(level.challenge?.signal)dressRail(paint);
 for(const crate of radioCrates){
  paint.save();
  for(const piece of foreground){
   if(!piece.crate&&piece.depth>crate.bottom)paint.clip(piece.mask,'evenodd');
  }
  const [, ,w,h]=crate.source,top=crate.bottom-h;
  paint.translate(crate.x,top);paint.beginPath();
  for(let i=0;i<crate.outline.length;i+=2){
   if(i)paint.lineTo(crate.outline[i],crate.outline[i+1]);else paint.moveTo(crate.outline[i],crate.outline[i+1]);
  }
  paint.closePath();paint.clip();
  paint.drawImage(bg,...crate.source,0,0,w,h);
  paint.restore();
 }
 dressInvestigation(paint);
 if(level.photos)paintFinalMark(paint);
 return art;
}
// Keep static shadows and furniture cutouts while preserving the depth order.
const sleepingArt=new WeakMap();
function drawSleepingBody(z){
 let cached=sleepingArt.get(z);
 if(!cached||cached.x!==z.x||cached.y!==z.y||cached.foreground!==foreground){
  const rects=[spriteFrames[8+z.pose],spriteFrames[264+z.pose]].filter(Boolean);
  const x=Math.round(z.x),y=Math.round(z.y),scale=z.scale;
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [,,w,h,l,t] of rects){
   const edge=x+z.face*(l-48)*scale,end=edge+z.face*w*scale;
   left=Math.min(left,edge,end);right=Math.max(right,edge,end);
   top=Math.min(top,y+(t-89)*scale);bottom=Math.max(bottom,y+(t+h-89)*scale);
  }
  left=Math.floor(left)-1;top=Math.floor(top)-1;
  const surface=document.createElement('canvas');surface.width=Math.ceil(right)-left+1;surface.height=Math.ceil(bottom)-top+1;
  const previousContext=ctx;
  try{
   ctx=surface.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.translate(-left,-top);
   drawFigure(z);
  }finally{ctx=previousContext}
  cached={surface,left,top,x:z.x,y:z.y,foreground};sleepingArt.set(z,cached);
 }
 ctx.drawImage(cached.surface,cached.left,cached.top);
}
const touchDisplay=matchMedia('(pointer:coarse)');
const figureBuffer=document.createElement('canvas');
const outlineForm=document.createElement('canvas'),outlineRim=document.createElement('canvas');
const outlineLayer=document.createElement('canvas');
const mainContext=ctx;
function drawSilhouette(z,opacity){
 const left=Math.floor(z.x-66*z.scale),top=Math.floor(z.y-94*z.scale);
 const w=Math.ceil(132*z.scale)+2,h=Math.ceil(102*z.scale)+2;
 for(const b of [outlineForm,outlineRim]){
  if(b.width<w)b.width=w;
  if(b.height<h)b.height=h;
 }
 const target=ctx,form=outlineForm.getContext('2d'),rim=outlineRim.getContext('2d');
 form.clearRect(0,0,w,h);form.save();form.translate(-left,-top);form.imageSmoothingEnabled=false;
 try{ctx=form;drawZombie(z,true)}finally{ctx=target;form.restore()}
 rim.save();rim.clearRect(0,0,w,h);
 for(const [x,y] of [[-2,0],[2,0],[0,-2],[0,2]])rim.drawImage(outlineForm,0,0,w,h,x,y,w,h);
 rim.globalCompositeOperation='source-in';rim.fillStyle='#91a79d';rim.fillRect(0,0,w,h);
 rim.globalCompositeOperation='destination-out';rim.drawImage(outlineForm,0,0,w,h,0,0,w,h);
 rim.globalCompositeOperation='destination-over';
 form.save();form.globalCompositeOperation='source-in';form.fillStyle='#111c20';form.fillRect(0,0,w,h);form.restore();
 rim.drawImage(outlineForm,0,0,w,h,0,0,w,h);rim.restore();
 ctx.save();ctx.globalAlpha*=opacity;ctx.drawImage(outlineRim,0,0,w,h,left,top,w,h);ctx.restore();
}
function paintEntity(entity,outline=0){
 if(entity===game.player)drawPlayer();else if(outline)drawSilhouette(entity,outline);else drawZombie(entity);
}
function furnitureCutout(piece){
 if(!piece.cutout){
  const cutout=document.createElement('canvas');
  cutout.width=piece.right-piece.left+2;cutout.height=piece.bottom-piece.top+2;
  const paint=cutout.getContext('2d');paint.translate(1-piece.left,1-piece.top);
  paint.fill(piece.path,'evenodd');piece.cutout=cutout;
 }
 return piece.cutout;
}
function drawFigure(entity,outline=0){
 const scale=entity===game.player?PLAYER_SCALE:entity.scale;
 const reach=64*scale,height=100*scale;
 const overlaps=foreground.filter(piece=>
  entity.y<piece.depth && entity.y+12*scale>=piece.top && entity.y-height<=piece.bottom &&
  entity.x+reach>=piece.left && entity.x-reach<=piece.right);
 if(!overlaps.length){paintEntity(entity,outline);return}
 if(touchDisplay.matches&&ctx===mainContext){
  // Erase the furniture silhouette only within the sprite's small drawing area.
  const left=Math.floor(entity.x-reach)-2,top=Math.floor(entity.y-height)-2;
  const w=Math.ceil(reach*2)+5,h=Math.ceil(height+scale*14)+5;
  if(figureBuffer.width<w)figureBuffer.width=w;
  if(figureBuffer.height<h)figureBuffer.height=h;
  const paint=figureBuffer.getContext('2d');paint.clearRect(0,0,w,h);
  paint.save();paint.translate(-left,-top);paint.imageSmoothingEnabled=false;
  try{
   ctx=paint;paintEntity(entity,outline);
   paint.globalCompositeOperation='destination-out';
   for(const piece of overlaps)paint.drawImage(furnitureCutout(piece),piece.left-1,piece.top-1);
  }finally{paint.restore();ctx=mainContext}
  ctx.drawImage(figureBuffer,0,0,w,h,left,top,w,h);
  return;
 }
 ctx.save();for(const piece of overlaps)ctx.clip(piece.mask,'evenodd');paintEntity(entity,outline);ctx.restore();
}
const byDepth=(a,b)=>Number(b.phase==='down'&&b.age>=.46)-Number(a.phase==='down'&&a.age>=.46)||a.y-b.y;
function paintNearbyOutlines(outlines,inView){
 if(!outlines.size)return;
 const target=ctx,view=target.getTransform(),{width,height}=target.canvas;
 if(outlineLayer.width!==width)outlineLayer.width=width;
 if(outlineLayer.height!==height)outlineLayer.height=height;
 const paint=outlineLayer.getContext('2d'),shown=[];
 paint.setTransform(1,0,0,1,0,0);paint.clearRect(0,0,width,height);paint.setTransform(view);paint.imageSmoothingEnabled=false;
 const sorted=[...new Set([...inView,...outlines.keys(),game.player])].sort(byDepth);
 try{
  ctx=paint;
  for(const entity of sorted){
   const alpha=outlines.get(entity);
   if(alpha){drawFigure(entity,alpha);shown.push(entity);continue}
   // Sprites in front still cover the outline. Use the original alpha, not a rectangular erase.
   if(!shown.some(z=>Math.abs(z.x-entity.x)<180&&Math.abs(z.y-entity.y)<185))continue;
   paint.globalCompositeOperation='destination-out';drawFigure(entity);paint.globalCompositeOperation='source-over';
  }
 }finally{paint.globalCompositeOperation='source-over';ctx=target}
 ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(outlineLayer,0,0);ctx.restore();
}
const scaledRoom=document.createElement('canvas');
const landscapeTouch=matchMedia('(any-pointer:coarse) and (orientation:landscape)');
let scaledSource=null,zombiesInLight=new Set();
// Zombie identity lasts for a single attempt. Retrying creates fresh entities.
const discoveredZombies=new WeakSet();
function drawRoom(scale){
 const density=Math.min(1,scale);
 const width=Math.max(1,Math.round(WORLD_W*density)),height=Math.max(1,Math.round(WORLD_H*density));
 if(scaledSource!==scenery||scaledRoom.width!==width||scaledRoom.height!==height){
  scaledRoom.width=width;scaledRoom.height=height;
  const paint=scaledRoom.getContext('2d',{alpha:false});
  paint.imageSmoothingQuality='high';paint.drawImage(scenery,0,0,width,height);
  scaledSource=scenery;
 }
 ctx.imageSmoothingEnabled=false;ctx.drawImage(scaledRoom,0,0,WORLD_W,WORLD_H);
}
function render(){
 const bounds=canvas.getBoundingClientRect(),pixel=Math.min(devicePixelRatio||1,touchDisplay.matches?1:1.6);
 const width=Math.max(1,Math.round(bounds.width*pixel)),height=Math.max(1,Math.round(bounds.height*pixel));
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 const narrow=width/height<1.1;
 const fitWidth=width/WORLD_W,fitHeight=height/WORLD_H;
 let scale,offsetX,offsetY;
 if(landscapeTouch.matches){
  // Keep the same pixel scale when a room reserves a strip for the touch buttons.
  const touchRoomWidth=cargoStock?Math.round(canvas.parentElement.clientWidth*pixel):width;
  scale=Math.max(touchRoomWidth/WORLD_W,fitWidth,fitHeight);
  // The sprite is anchored at her feet. Leave room above them for her head.
  offsetX=Math.min(0,Math.max(width-WORLD_W*scale,width/2-game.player.x*scale));
  offsetY=Math.min(0,Math.max(height-WORLD_H*scale,height*.6-game.player.y*scale));
  const signal=level.challenge?.signal,s=game.challengeState;
  if(signal&&s.signalAt!=null&&(!game.powered||game.elapsed-s.releaseAt<.95)&&game.canReach(signal)){
   // Include the real repeater at the top of the mast, even near the lower edge of its reach.
   const lampTop=(railPostLight.y-railPostLight.r)*scale;
   const feetLimit=Math.max(height-WORLD_H*scale,height-5*pixel-game.player.y*scale);
   // If the top and the feet cannot both fit, the HUD still repeats the light.
   offsetY=Math.min(feetLimit,Math.max(offsetY,Math.min(0,4*pixel-lampTop)));
  }
 }else{
  scale=narrow?Math.max(width/850,fitHeight):Math.min(fitWidth,fitHeight);
  offsetX=narrow?Math.min(0,Math.max(width-WORLD_W*scale,width/2-game.player.x*scale)):(width-WORLD_W*scale)/2;
  offsetY=(height-WORLD_H*scale)/2;
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#08100f';ctx.fillRect(0,0,width,height);
 ctx.setTransform(scale,0,0,scale,offsetX,offsetY);drawRoom(scale);
 if(level===laundry)drawLaundry();
 ctx.imageSmoothingEnabled=false;
 playerFrame=playerFigure();playerLamp=flashlightPose(playerFrame);
 const lit=game.flashlight.lit,light=stageLighting.compute(level,lit?game.zombies:[],game.player);
 zombiesInLight=stageLighting.revealed(game.zombies,light,lit);
 if(!paused&&game.outcome==='play')for(const z of zombiesInLight)discoveredZombies.add(z);
 const inView=new Set(game.zombies.filter(z=>zombiesInLight.has(z)||discoveredZombies.has(z)));
 const outlines=stageLighting.nearbySilhouettes(game.zombies,game.player,light,zombiesInLight);
 if(lit){
  ctx.save();stageLighting.clipLight(ctx,light);
  ctx.drawImage(bloodLayer,0,0,bloodLayer.width*2,bloodLayer.height*2);ctx.restore();
 }
 if(level.challenge)drawMission();
 for(const w of game.pulses){if(w.kind==='clutch'||w.kind==='rise'||noiseArt.handles(w.kind))continue;ctx.globalAlpha=Math.max(0,1-w.t/.66)*.65;ctx.strokeStyle=w.kind==='grip'?'#ffad68':'#f5d98a';ctx.lineWidth=2.5;
  const r=Math.max(1,w.r*Math.min(1,w.t/.46));ctx.beginPath();ctx.ellipse(w.x,w.y,r,r*.65,0,0,Math.PI*2);ctx.stroke()}
 ctx.globalAlpha=1;ctx.imageSmoothingEnabled=false;for(const c of game.cans)if(c!==game.heldCan&&!c.flight)drawCan(c);
 const attacker=game.grip?.z;
 // Touch and the emergency flare can show the one zombie at contact, never the room beyond it.
 if(attacker){inView.add(attacker);outlines.delete(attacker)}
 if(game.flareFlash?.age<.21){inView.add(game.flareFlash.z);outlines.delete(game.flareFlash.z)}
 const order=[...inView,game.player].sort(byDepth);
 for(const entity of order){
  if(entity===attacker)continue;
  if(entity===game.player&&attacker)drawFigure(attacker);
  if(entity!==game.player&&entity!==attacker){
   const radius=104*entity.scale;
   if((entity.x+radius)*scale+offsetX<0||(entity.x-radius)*scale+offsetX>width)continue;
  }
  const behindRack=level.challenge?.signal&&entity.y<620&&entity.x>190&&entity.x<690;
  if(behindRack){
   ctx.save();
   for(const [i,pivot] of yardPivots.entries()){
    const mask=new Path2D();mask.rect(-100,-100,2000,1300);
    mask.addPath(leverOutline(i),new DOMMatrix().translate(pivot.x,pivot.y).rotate(yardAngle(i)*180/Math.PI));ctx.clip(mask,'evenodd');
   }
  }
  if(entity.phase==='sleep')drawSleepingBody(entity);else drawFigure(entity);
  if(behindRack)ctx.restore();
  if(entity===game.player&&game.service?.aligned&&['yardSwitch','yardBrake'].includes(game.service.kind))drawYardOperator(game.service,true);
 }
 for(const c of game.cans)if(c.flight)drawCan(c);
 for(const z of zombiesInLight){
  if(z.phase!=='sleep'||z.suspicion<=.02||!game.visible(game.player,z,2))continue;
  const w=48,x=Math.round(z.x+18*z.face*z.scale-w/2),y=Math.round(z.y-fallenDepth[z.pose]*z.scale-13);
  ctx.save();ctx.globalAlpha=Math.min(1,z.suspicion*12);
  ctx.fillStyle='#211c20';ctx.fillRect(x-2,y-2,w+4,10);
  ctx.fillStyle='#62584d';ctx.fillRect(x,y,w,6);
  ctx.fillStyle=z.suspicion>.75?'#ff8267':'#f3c474';
  ctx.fillRect(x,y,Math.max(2,Math.round(w*z.suspicion)),6);
  ctx.restore();
 }
 stageLighting.draw(ctx,game,level,light);
 paintNearbyOutlines(outlines,inView);
 for(const wave of game.pulses)noiseArt.draw(ctx,wave);
 if(aiming&&aimPoint){
  ctx.save();ctx.translate(aimPoint.x,aimPoint.y);ctx.strokeStyle=game.canLand(aimPoint)?'#ffe095':'#fc816c';ctx.lineWidth=3;
  ctx.beginPath();ctx.ellipse(0,0,16,8,0,0,Math.PI*2);ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.stroke();ctx.restore();
 }
 drawFlare();
}
const investigationObjectives={
 3:['Leia o diário do operador','Compare as fitas','Use o transmissor','Responda no interfone'],
 4:['Leia a ordem de serviço','Escolha um pino','Use a balança','Monte o conjunto no motor','Aperte o botão do portão'],
 6:['Leia a ficha de inspeção','Escolha a peça de troca','Use o painel das luzes','Aperte o botão do portão'],
 7:['Leia a anotação da estufa','Compare as mudas','Use a bancada dos tanques','Leve o vaso ao sensor'],
 8:['Leia o bilhete no banco','Compare as passagens','Use o painel de chamadas','Apresente o bilhete na catraca']
};
function roomObjective(){
 const s=game.challengeState,p=level.challenge;
 if(game.alarm?.active){
  if(!game.alarm.hasTag)return level.trap.holder?'Recolha a ficha das chaves':'Leia a chapa da bancada';
  return 'Use o painel do alarme';
 }
 if(game.powered)return level.challenge?.signal?'Embarque no vagão':level.challenge?.wheel?'Atravesse a cortina':'Alcance a saída';
 if(game.inquiry){
  const step=game.inquiry.step;
  if(workshopArt&&step===2){
   if(!s.pinSet)return 'Teste o pino no motor';
   if(!s.plateRead)return 'Leia a placa do motor';
  }
  if(game.photoActive)return workshopArt?'Examine o encaixe do motor':'Encontre o local da foto';
  return investigationObjectives[level.number][step];
 }
 if(p.drawers){
  if(!game.hasClue)return 'Leia a ficha de entrada';
  if(!s.fileFound)return 'Procure a pasta nas gavetas';
  if(!s.read)return 'Leia o relatório da pasta';
  if(game.photoActive)return 'Encontre o local da foto';
  return s.open?'Pegue a chave no cofre':'Use as marcas no cofre';
 }
 if(p.wheel&&game.hasKey)return 'Abra a cortina na manivela';
 if(s.readyToShip)return 'Encaminhe a carga ao transporte';
 if(s.routeSet)return s.signalAt==null?'Peça passagem no semáforo':game.railLamp==='ready'?'Erga o sinal':'Aguarde a luz fixa';
 if(s.dispatchReady&&!s.replayDone)return s.replay.title;
 const missing=level.records.findIndex((_,i)=>!s.read.has(i));
 if(missing>=0)return 'Consulte '+level.records[missing].name;
 if(game.photoActive)return 'Encontre o local da foto';
 if(p.carts){
  if(s.keyDrawerOpen)return 'Pegue a chave na gaveta';
  if(!s.seenCarts.size)return 'Compare as malas com o bilhete';
  if(!game.luggageReady)return 'Compare a outra esteira';
  return 'Use as malas para escolher a gaveta';
 }
 if(p.crateStations)return 'Prepare a caixa do pedido';
 if(!s.entered)return 'Marque a entrada no painel';
 return s.clamped?'Marque a saída no painel':'Trave o freio da vagoneta';
}
let noiseReadout=0;
function hud(){
 railStatusHud();
 consultClues.disabled=!ready||Boolean(game.grip)||paused||game.outcome!=='play';
 const g=game.grip;
 let near=false,searching=false,noticed=0;
 for(const z of zombiesInLight){
  near||=z.phase==='strike'||z.phase==='awake'&&z.trail==='chase';
  searching||=z.phase==='awake'&&['lastSeen','sweep','scan'].includes(z.trail)&&dist(z,game.player)<340;
  if(z.phase==='sleep')noticed=Math.max(noticed,z.suspicion);
 }
 setLabel('crouch',game.player.crouched?'Levantar':'Abaixar');
 if(el('crouch').getAttribute('aria-pressed')!==String(game.player.crouched))el('crouch').setAttribute('aria-pressed',String(game.player.crouched));
 el('whistle').disabled=paused||!!g||!!game.canAction||!!game.mechanism||game.outcome!=='play'||game.elapsed<game.whistleReady;
 const actualNotice=ftue?game.zombies.reduce((peak,z)=>z.phase==='sleep'?Math.max(peak,z.suspicion):peak,0):noticed;
 const suspicious=noticed>.12;
 const p=game.player,repair=el('flashlight-tap');
 repair.hidden=!game.flashlight.failed||!game.flashlightActionReady;
 const steps=p.moving&&!game.canAction&&!game.service&&!g?(p.crouched?.11:.32+.49*p.runAmount)*(game.masked?.26:1):0;
 const pulse=game.pulses.reduce((peak,w)=>{
  const own=w.kind==='whistle'?.95:w.kind==='lampTap'?.23:w.footstep?(w.kind==='metal'?.91:.80):0;
  return Math.max(peak,own*Math.max(0,1-w.t/(w.kind==='lampTap'?.26:.61)));
 },0);
 const target=Math.max(steps,pulse);
 noiseReadout=target>=noiseReadout?target:Math.max(target,noiseReadout-.10);
 const meter=el('awareness'),percent=Math.min(100,Math.round(100*noiseReadout));
 if(Number(meter.getAttribute('aria-valuenow'))!==percent){
  meter.setAttribute('aria-valuenow',String(percent));
  meter.style.setProperty('--noise-sweep',percent*2.5+'deg');
  meter.classList.toggle('high',percent>=75);
 }
 const player=game.player;
 let posture=player.crouched?(player.moving?'Engatinhando':'Abaixada'):game.masked&&player.moving?'Passos encobertos':'Em silêncio';
 if(player.rise)posture=player.crouched?'Abaixando':'Levantando';
 if(player.descent){
  if(!player.crouched)posture='Levantando';
  else if(player.descent.age<RUN_BRAKE_TIME)posture='Freando';
  else posture=player.low<19/29?'Abaixando':'Mão apoiada';
 }
 const label=g?(g.prone?'Pé preso':'Agarrada'):near?'Em perseguição':suspicious?'Perceberam seus passos':game.noise>0?'Fazendo barulho':searching?'Procurando por você':posture;
 setLabel('state',label);el('lamp').classList.toggle('danger',Boolean(g||near||suspicious));

 updateHints();
 let hint=!ftue?.active&&game.elapsed<5?'Passe entre os corpos e alcance a placa SAÍDA.':'';
 if(level===laundry){
  const spinning=game.masked,seconds=Math.ceil((spinning?8.5:game.cycle<4?4:14)-game.cycle);
  setLabel('cycle',spinning?'◉  Passos encobertos · '+seconds+' s':'○  Centrífuga em '+seconds+' s');
  el('cycle').classList.toggle('spinning',spinning);
  el('objective').textContent=game.powered?'Saia pela doca ↗':game.hasKey?'Religue a doca ↗':'Abra o armário ↖';
  hint=game.atExit&&!game.hasKey?'Doca trancada. A chave está junto aos armários à esquerda.':
  !ftue?.active&&game.elapsed<7?'As grades fazem barulho. Atravesse quando a centrífuga girar.':'';
 }
 if(level.challenge){
  const alarm=game.alarm?.active;
  const afterFive=game.clockElapsed>=ROOM_WAKE_TIME;
  const sleeping=afterFive&&game.zombies.some(z=>z.phase==='sleep');
  const remaining=Math.max(0,Math.ceil(alarm?game.alarm.remaining:(afterFive&&sleeping?game.nextRoomWake:ROOM_WAKE_TIME)-game.clockElapsed));
  const countdown=Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0');
  el('clock').classList.toggle('alarm-active',Boolean(alarm));
  setLabel('clock-label',alarm?'Alarme da placa':!afterFive?'Zumbis acordam em':sleeping?'Próximo zumbi em':'Todos acordaram');
  setLabel('clock-label-short',alarm?'Alarme':!afterFive?'Acordam em':sleeping?'Próximo zumbi':'Todos acordaram');
  setLabel('clock-value',alarm||!afterFive||sleeping?countdown:'');
  el('clock').classList.toggle('urgent',remaining<=15);
  setLabel('objective',roomObjective());
  if(clueTotal){
   const count=game.photoIndex+game.writtenFound-game.skippedPhotos,total=clueTotal-game.skippedPhotos;
   if(count+'/'+total!==shownClues){
    Array.from(clueTrack.children).forEach((part,i)=>{part.hidden=i>=total;part.classList.toggle('found',i<count)});
    shownClues=count+'/'+total;
   }
  }
  hint=game.messageUntil>game.elapsed?game.message:game.atExit&&!game.powered?'A porta ainda está trancada.':'';
 }
 mechanismHud();renderFtue(noticed,actualNotice);
 if(game.nearbyMechanism&&game.elapsed>=game.messageUntil)hint='';
 if(suspicious&&!g&&!near&&!game.mechanism&&!game.nearbyMechanism){
  hint=game.player.moving?'Ele percebeu seus passos. Pare um pouco.':'Fique imóvel até o zumbi relaxar.';
 }
 if(game.messageUntil>game.elapsed)hint=game.message;
 if(level.challenge?.signal&&game.railClear&&!game.powered)hint='';
 const control=matchMedia('(pointer:coarse)').matches?'“Soltar”':'Espaço';
 const escape=g?.awaitRelease?'Solte '+control+' e segure de novo.':'Segure '+control+' para escapar.';
 if(aiming)hint=aimPoint&&!game.canLand(aimPoint)?'Escolha um ponto mais próximo em chão livre.':'Toque ou clique no chão para lançar.';
 setLabel('hint',g?(g.prone?'Ele agarrou sua bota. ':'Ele agarrou seu casaco. ')+escape+(game.hasFlare?' O sinalizador mata um e faz barulho.':''):hint);
 setLabel('flare-stock',game.hasFlare?'Sinalizador 1/1':'Sinalizador 0/1');
 setLabel('mobile-flare-stock',game.hasFlare?'Sinal 1/1':'Sinal 0/1');
 phaseStartHud();
 if(!coachLayer.hidden)positionCoach();
}
const phaseStartCard=el('phase-objective');
let phaseStartShown=false;
function phaseStartHud(){
 const visible=!paused&&coachLayer.hidden&&!portraitPhone.matches&&game.outcome==='play'&&!game.mechanism&&!game.reading&&!game.grip&&el('lead-body').hidden&&game.elapsed<2.8;
 if(visible&&!phaseStartShown){
  setLabel('phase-objective-text',el('objective').textContent);
  phaseStartShown=true;
 }
 phaseStartCard.hidden=!visible;
}
let lastHud=-Infinity;
function loop(t){
 scoreClock();
 syncRoomAudio();
 if(portraitPhone.matches){previous=0;requestAnimationFrame(loop);return}
 const elapsed=previous?Math.max(0,(t-previous)/1000):0,delta=Math.min(elapsed,.08);previous=t;
 const live=!paused&&coachLayer.hidden&&!document.hidden&&game.outcome==='play';
 if(live&&!game.reading){
  const count=Math.max(1,Math.ceil(delta/.0167)),controls=input();
  if(ftue){
   for(let i=0;i<count;i++){
    const {x,y}=game.player,travelInput=(controls.x||controls.y)&&!game.grip&&!game.service&&!game.canAction&&!game.mechanism;
    game.tick(delta/count,controls,elapsed/count);
    ftue.observe(game,x,y,travelInput);
   }
  }else for(let i=0;i<count;i++)game.tick(delta/count,controls,elapsed/count);
  for(const type of game.events.splice(0))fx(type);
  if(game.outcome!=='play')overlay();
 }
 if(game.reading&&!reader.open)showReading();
 syncDrum();render();
 if(t-lastHud>=65){hud();lastHud=t}
 requestAnimationFrame(loop);
}
