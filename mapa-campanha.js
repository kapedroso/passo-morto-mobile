"use strict";

// The ink trail is part of the paper. Phase markers and progress stay interactive.
const routeSheets=[
 {id:1,name:'Da Farmácia aos trilhos',image:'assets/rota/folha-01-demonstracao.webp',width:1102,height:836,crop:[0,99,1671,941],bakedTrail:true,
  pins:[[1,14.44,31.70],[2,33.30,32.65],[3,60.62,29.90],[4,78.76,34.57],
    [5,85.75,59.21],[6,65.79,60.77],[7,44.10,61.36],[8,19.15,61.36],
    [9,15.43,86.00],[10,44.30,86.48],[11,78.49,87.08]],exit:[99,86]}
];
const routeObjectives={
 1:'Alcance a saída',2:'Abra o armário ↖',3:'Leia o diário do operador',
 4:'Leia a ordem de serviço',5:'Leia a ficha de entrada',6:'Leia a ficha de inspeção',
 7:'Leia a anotação da estufa',8:'Leia o bilhete no banco',9:'Consulte o bilhete',
 10:'Consulte o pedido de embarque',11:'Consulte a tabela de horários'
};
const routeMap=(()=>{
 const get=id=>document.getElementById(id);
 const root=get('route-map'),back=get('route-back'),scroller=get('route-scroll'),board=get('route-sheet');
 const card=get('route-card'),cardBack=get('route-card-back'),play=get('route-card-play'),art=get('route-card-image');
 const shade=get('route-shade'),placeholder=get('route-placeholder'),main=document.querySelector('main');
 const byNumber=new Map(levels.map(stage=>[stage.number,stage]));
 const sheets=routeSheets.map(s=>({...s,pins:s.pins.filter(([n])=>byNumber.has(n))})).filter(s=>s.pins.length);
 const sheetOf=new Map(sheets.flatMap(s=>s.pins.map(([n])=>[n,s])));
 const localTest=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('modo')==='teste';
 const testMode=document.documentElement.dataset.campaignMode==='test'||localTest;
 const sheetKey=id=>'passo-morto.rota.v1.folha.'+id,found=new Set(),scrollMemory=new Map();
 let sheet=sheets[0],current=1,opened=false,returnFocus=null,selectedPin=null,markerNodes=new Map();
 const num=n=>String(n).padStart(2,'0');
 const roomArt=stage=>'assets/'+(['radio.jpg','oficina.jpg','arquivo.jpg','subestacao.jpg','estufa.jpg','terminal.jpg'].includes(stage.image)?'salas/':'')+stage.image;
 function sheetFound(id){
  if(id===1||found.has(id))return true;
  for(const storage of ['localStorage','sessionStorage']){
   try{if(window[storage].getItem(sheetKey(id))==='1')return true}catch{}
  }
  return false;
 }
 function findSheet(id){
  const changed=!sheetFound(id);found.add(id);
  for(const storage of ['localStorage','sessionStorage']){
   try{window[storage].setItem(sheetKey(id),'1');break}catch{}
  }
  if(opened)updateSheetControls();
  return changed;
 }
 const sheetAllowed=id=>id===1||testMode||sheetFound(id);
 function stageAllowed(n){
  if(!byNumber.has(n))return false;
  const s=sheetOf.get(n);
  if(s&&!sheetAllowed(s.id))return false;
  return testMode||n===1||campaign.best(n-1)>0;
 }
 function stageUrl(n){
  return '?fase='+n+(localTest?'&modo=teste':'');
 }
 const svgNS='http://www.w3.org/2000/svg';
 function routeLine(s){
  const positions=new Map(s.pins.map(([n,x,y])=>[n,[x,y]]));
  const track=s.track??(s.entry?[s.entry]:[]).concat(s.pins.map(([n])=>n),[s.exit]);
  const points=track.map(point=>Array.isArray(point)?point:positions.get(point)).filter(Boolean).map(([x,y])=>[x*10,y*10]);
  const svg=document.createElementNS(svgNS,'svg');
  svg.setAttribute('viewBox','0 0 1000 1000');svg.setAttribute('preserveAspectRatio','none');
  svg.setAttribute('class','route-trail');svg.setAttribute('aria-hidden','true');
  let d='M '+points[0].join(' ');
  for(let i=0;i<points.length-1;i++){
   const a=points[i],b=points[i+1],p=points[i-1]??a,q=points[i+2]??b;
   d+=' C '+[a[0]+.13*(b[0]-p[0]),a[1]+.13*(b[1]-p[1]),b[0]-.13*(q[0]-a[0]),b[1]-.13*(q[1]-a[1]),...b].join(' ');
  }
  for(const kind of ['edge','ink']){
   const path=document.createElementNS(svgNS,'path');path.setAttribute('d',d);
   path.setAttribute('class','route-trail-'+kind);svg.append(path);
  }
  return svg;
 }
 function renderSheet(){
  const paper=document.createElement('img');
  paper.className='route-paper';paper.src=sheet.image;paper.alt='';paper.draggable=false;
  board.style.aspectRatio=sheet.width+' / '+sheet.height;
  board.style.setProperty('--sheet-ratio',sheet.width/sheet.height);
  board.classList.toggle('has-paper-crop',Boolean(sheet.crop));
  if(sheet.crop){
   const [x,y,width,height]=sheet.crop;
   Object.assign(paper.style,{left:(-100*x/sheet.width)+'%',top:(-100*y/sheet.height)+'%',width:(100*width/sheet.width)+'%',height:(100*height/sheet.height)+'%'});
  }
  board.replaceChildren(paper,...(sheet.bakedTrail?[]:[routeLine(sheet)]));markerNodes=new Map();
  for(const [n,x,y] of sheet.pins){
   const stage=byNumber.get(n),best=campaign.best(n),allowed=stageAllowed(n);
   const pin=document.createElement('button');
   pin.type='button';pin.className='route-pin';pin.dataset.stage=n;
   pin.style.left=x+'%';pin.style.top=y+'%';pin.dataset.state=allowed?(best?'done':'open'):'locked';
   pin.setAttribute('aria-label','Fase '+num(n)+' · '+stage.title+' · '+(allowed?(best?best+' '+(best===1?'estrela':'estrelas'):'liberada'):'bloqueada'));
   if(n===current)pin.setAttribute('aria-current','location');
   pin.setAttribute('aria-pressed','false');
   const badge=document.createElement('span');badge.className='route-pin-number';badge.textContent=num(n);pin.append(badge);
   if(best){
    const stars=document.createElement('span');stars.className='route-pin-stars';
    stars.textContent='★'.repeat(best);stars.setAttribute('aria-hidden','true');pin.append(stars);
   }
   pin.addEventListener('click',()=>showCard(stage,pin));board.append(pin);markerNodes.set(n,pin);
  }
  updateSheetControls();
 }
 function updateSheetControls(){
  const i=sheets.indexOf(sheet),next=sheets[i+1],canTurn=next&&sheetAllowed(next.id);
  get('route-index').textContent='Folha '+num(sheet.id)+' · '+sheet.name;
  get('route-mode').textContent=testMode?'Teste · fases abertas':'Campanha';
  get('route-prev').hidden=i<=0;
  get('route-next').hidden=!canTurn;
  get('route-next-note').textContent=canTurn?'A trilha segue na próxima folha.':
   next?'A próxima folha ainda não foi encontrada.':
   sheetFound(sheet.id+1)?'Mapa encontrado. Este é o último trecho disponível.':'A rota segue além desta folha.';
 }
 function showCard(stage,pin,focus=true){
  selectedPin?.setAttribute('aria-pressed','false');selectedPin=pin;
  pin.setAttribute('aria-pressed','true');
  const allowed=stageAllowed(stage.number),best=campaign.best(stage.number);
  card.dataset.stage=stage.number;
  get('route-card-kicker').textContent='Fase '+num(stage.number);
  get('route-card-title').textContent=num(stage.number)+' · '+stage.title;
  art.hidden=!allowed;
  get('route-card-frame').hidden=!allowed;
  if(allowed){art.src=roomArt(stage);art.alt='Cenário de '+stage.title}
  else{art.removeAttribute('src');art.alt=''}
  get('route-card-goal').hidden=!allowed;
  get('route-card-objective').textContent=routeObjectives[stage.number]??stage.investigation?.intro??stage.challenge?.brief??'';
  const preceding=byNumber.get(stage.number-1);
  get('route-card-status').textContent=allowed?(best?'Melhor resultado · '+'★'.repeat(best)+'☆'.repeat(3-best):''):
   'Conclua '+(preceding?.title??'a fase anterior')+' para liberar este local.';
  play.hidden=!allowed;
  if(allowed)play.href=stageUrl(stage.number);else play.removeAttribute('href');
  placeholder.hidden=true;shade.hidden=false;card.hidden=false;card.scrollTop=0;
  if(focus)cardBack.focus({preventScroll:true});
 }
 function hideCard(restoreFocus=true){
  card.hidden=true;shade.hidden=true;placeholder.hidden=false;
  if(selectedPin){
   selectedPin.setAttribute('aria-pressed','false');
   if(restoreFocus)selectedPin.focus({preventScroll:true});
   selectedPin=null;
  }
 }
 function rememberScroll(){scrollMemory.set(sheet.id,scroller.scrollTop)}
 function placeScroll(trackCurrent=false){
  const id=sheet.id,saved=scrollMemory.get(id);
  requestAnimationFrame(()=>{
   if(!opened||sheet.id!==id)return;
   const pin=trackCurrent?markerNodes.get(current):null;
   if(saved!=null)scroller.scrollTop=saved;
   else if(pin)scroller.scrollTop=pin.offsetTop-scroller.clientHeight*.34;
   else scroller.scrollTop=0;
  });
 }
 function turnPage(step){
  const target=sheets[sheets.indexOf(sheet)+step];
  if(!target||!sheetAllowed(target.id))return;
  rememberScroll();hideCard(false);sheet=target;renderSheet();placeScroll();
  scroller.focus({preventScroll:true});
 }
 function setOpen(on,stageNumber){
  current=stageNumber;
  if(on===opened)return;
  if(on){
   returnFocus=document.activeElement;opened=true;root.hidden=false;main.inert=true;
   const wanted=sheetOf.get(current);
   if(!scrollMemory.has(sheet.id)&&wanted&&sheetAllowed(wanted.id))sheet=wanted;
   hideCard(false);renderSheet();placeScroll(true);
   const pin=markerNodes.get(current);
   if(pin)showCard(byNumber.get(current),pin,false);
   back.focus({preventScroll:true});
  }else{
   rememberScroll();hideCard(false);opened=false;root.hidden=true;main.inert=false;
   returnFocus?.focus({preventScroll:true});returnFocus=null;
  }
 }
 cardBack.onclick=()=>hideCard();shade.onclick=()=>hideCard();
 get('route-prev').onclick=()=>turnPage(-1);get('route-next').onclick=()=>turnPage(1);
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!card.hidden){e.preventDefault();e.stopPropagation();hideCard()}
 });
 return {stageAllowed,stageUrl,setOpen,findSheet,sheetFound,get testMode(){return testMode},closeButton:back};
})();
