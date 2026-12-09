
'use strict';
// Arte apenas. As cels de base, colisões, poses e tempos ficam com o jogo.
((root)=>{
  const keys=['cardiga','corpulento','uniforme'];
  const choose=z=>keys[(Number(z?.id)>>>0)%keys.length];
  function make(layout,images){
    if(layout.version!==1||layout.anchor[0]!==48||layout.anchor[1]!==89)throw Error('Layout de variantes incompatível');
    for(const key of keys)if(!images[key]||images[key].naturalWidth!==layout.width||images[key].naturalHeight!==layout.height[key])
      throw Error('Atlas de zumbis inválido: '+key);
    function rectFor(variant,frame){return layout.variants[variant]?.[frame]??null}
    function draw(ctx,variant,frame,x,y,face=1,scale=1){
      const r=rectFor(variant,frame);if(!r)return false;
      const [sx,sy,w,h,l,t]=r;ctx.save();
      ctx.translate(Math.round(x),Math.round(y)); ctx.scale(face*scale,scale);
      ctx.drawImage(images[variant],sx,sy,w,h,l-48,t-89,w,h);ctx.restore();
      return true;
    }
    return Object.freeze({choose,draw,rectFor,variants:Object.freeze(keys.slice())});
  }
  async function load(base='./assets/zumbis/'){
    const path=base.endsWith('/')?base:base+'/';
    const loadImage=async key=>{const image=new Image();image.src=path+'zumbis-'+key+'.png';await image.decode();return image};
    const layoutSource=base==='./assets/zumbis/'&&root.ZumbiQuadros?root.ZumbiQuadros:
      fetch(path+'zumbis-quadros.json').then(r=>{if(!r.ok)throw Error('Quadros de variantes indisponíveis');return r.json()});
    const [layout,sheets]=await Promise.all([layoutSource,Promise.all(keys.map(loadImage))]);
    return make(layout,Object.fromEntries(keys.map((k,i)=>[k,sheets[i]])));
  }
  root.ArteZumbis=Object.freeze({load,make,choose});
})(globalThis);
