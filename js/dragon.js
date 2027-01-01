/* Dragon Fortune Deluxe v6.0 — Dragon Power feature (Surgery 03)
   - Natural Golden Dragon symbols charge a persistent meter on paid spins.
   - At 100%, the next paid spin consumes the meter and predetermines one Dragon Wild transform.
   - The base outcome is still fixed before animation; the transform plan is fixed before reveal.
   - Feature symbols (Fortune Coin / Lotus) are never replaced.
*/
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio;
const D=C.DRAGON_POWER;
const $=U.$;
function ensure(){
  St.dragon=St.dragon||{power:0,ready:false,activations:0};
  St.stats=St.stats||{};
  if(!Number.isFinite(St.stats.dragonAwakenings))St.stats.dragonAwakenings=0;
}
function sync(){
  ensure();
  const power=Math.max(0,Math.min(D.max,St.dragon.power||0));
  const pct=Math.round(power/D.max*100);
  const wrap=$('dragonPower'),fill=$('dragonPowerFill'),txt=$('dragonPowerPct'),ready=$('dragonPowerReady');
  if(fill)fill.style.width=pct+'%';
  if(txt)txt.textContent=pct+'%';
  hero?.classList.toggle('aw-ready',!!St.dragon.ready);if(wrap)wrap.classList.toggle('ready',!!St.dragon.ready);
  if(ready)ready.classList.toggle('show',!!St.dragon.ready);
}
function naturalCount(g){
  let n=0;for(const col of g)for(const k of col)if(k==='DRAGON')n++;return n;
}
function candidates(g){
  const allowed=new Set(D.eligible||[]), out=[];
  /* Avoid reel 1 so a Wild remains a classic substitute for the natural leftmost symbol. */
  for(let r=1;r<C.REELS;r++)for(let w=0;w<C.ROWS;w++)if(allowed.has(g[r][w]))out.push({r,w,key:g[r][w]});
  return out;
}
function shuffled(a){
  const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b;
}
function prepare(rawGrid,isFree=false){
  ensure();
  if(isFree||!St.dragon.ready)return{active:false,rawGrid,grid:rawGrid,wildCells:[]};
  const pool=shuffled(candidates(rawGrid));
  if(!pool.length)return{active:false,rawGrid,grid:rawGrid,wildCells:[]};
  const finalGrid=rawGrid.map(c=>c.slice());
  const wildCells=pool.slice(0,Math.max(1,D.wilds||1)).map(c=>({r:c.r,w:c.w,from:c.key}));
  wildCells.forEach(c=>{finalGrid[c.r][c.w]='WILD'});
  St.dragon.power=0;St.dragon.ready=false;St.dragon.activations=(St.dragon.activations||0)+1;
  St.stats.dragonAwakenings=(St.stats.dragonAwakenings||0)+1;
  DF.save();sync();if(DF.analytics)DF.analytics.track('dragon_awaken',{activation_no:St.dragon.activations,wilds:wildCells.length,level:St.level||1});
  return{active:true,rawGrid,grid:finalGrid,wildCells};
}
// Injected inside dragon.js. Only read the plan selected by prepare().
const hero=document.querySelector('.temple-hero');
function alignEye(){
  if(!hero)return;
  // The 1500x500 temple is cover-positioned at 50% 48%.
  const w=hero.clientWidth,h=hero.clientHeight,k=Math.max(w/1500,h/500);
  hero.style.setProperty('--iris-x',((w-1500*k)*.5+305*k)+'px');
  hero.style.setProperty('--iris-y',((h-500*k)*.48+136*k)+'px');
}
if(hero){
  alignEye();
  if(window.ResizeObserver)new ResizeObserver(alignEye).observe(hero);
  else addEventListener('resize',alignEye);
}
const quietMotion=()=>St.settings.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
const waitForLight=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function centerOf(el){
  const b=el.getBoundingClientRect();
  return [b.left+b.width/2,b.top+b.height/2];
}
function flashSky(layer){
  const [cx,cy]=centerOf(layer.querySelector('img'));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('class','aw-sky');svg.setAttribute('aria-hidden','true');
  for(let i=0;i<6;i++){
    const angle=(i+.25)*Math.PI/3;
    const bolt=document.createElementNS(svg.namespaceURI,'path');
    let path='M'+cx+' '+cy;
    for(let j=1;j<=12;j++){
      const r=j*Math.min(innerWidth,innerHeight)*.052;
      const offset=Math.sin(j*4+i)*15;
      path+=' L'+(cx+r*Math.cos(angle)-offset*Math.sin(angle))+' '+(cy+r*Math.sin(angle)+offset*Math.cos(angle));
    }
    bolt.setAttribute('d',path);bolt.setAttribute('pathLength','1');
    bolt.style.animationDelay=(i%3)*70+'ms';svg.append(bolt);
  }
  layer.prepend(svg);
  return svg;
}
async function channelEnergy(layer,cell,ms){
  const [x,y]=centerOf(layer.querySelector('img'));
  const [tx,ty]=centerOf(cell);
  const bend=tx<x?65:-65;
  const trail=[];
  try{
    for(let i=0;i<9;i++){
      const spark=document.createElement('i');
      spark.className='aw-spark';
      layer.append(spark);trail.push(spark);
      const frames=Array.from({length:17},(_,j)=>{
        const t=j/16,arc=4*t*(1-t);
        return {transform:'translate3d('+(x+(tx-x)*t+bend*arc)+'px,'+(y+(ty-y)*t-72*arc)+'px,0) scale('+(1-i*.095)+')',opacity:1-i*.09};
      });
      spark.animate(frames,{delay:i*ms*.032,duration:ms*.744,fill:'forwards',easing:'ease-in-out'});
    }
    await waitForLight(ms);
  }finally{trail.forEach(el=>el.remove())}
}
async function reveal(plan,engine){
  if(!plan?.active)return;
  const layer=$('dragonAwaken'),simple=quietMotion(),turbo=St.settings.turbo;
  let sky;
  layer.classList.add('show');
  layer.setAttribute('aria-hidden','false');
  try{
    A.dragonRoar();A.haptic('heavy');
    if(!simple){
      sky=flashSky(layer);
      DF.fx.dragonAwaken(46);
    }
    await waitForLight(simple?230:turbo?350:790);
    layer.classList.add('aw-flight');
    for(const c of plan.wildCells){
      const target=engine.getCell(c.r,c.w);
      if(target){
        const box=target.getBoundingClientRect();
        if(box.bottom>innerHeight-15||box.top<20)target.scrollIntoView({block:'center',behavior:'instant'});
      }
      A.dragonFire();
      if(!simple&&target){
        try{await channelEnergy(layer,target,turbo?270:530)}catch{ /* Keep the selected outcome if WAAPI is unavailable. */ }
      }
      engine.applyTransform(plan.grid,[c]);
      const hit=engine.getCell(c.r,c.w);
      if(hit&&!simple)DF.fx.wildTransform(...centerOf(hit));
      A.haptic([22,18,42]);
    }
    await waitForLight(simple?100:turbo?150:390);
  }finally{
    sky?.remove();layer.classList.remove('show','aw-flight');
    layer.setAttribute('aria-hidden','true');
  }
  DF.ach.check('dragon_power');
  U.setStatus('DRAGON WILD UNLEASHED','dragon');
}
function charge(rawGrid,isFree=false){
  ensure();
  if(isFree)return 0;
  const n=naturalCount(rawGrid);if(!n){sync();return 0}
  const before=St.dragon.power||0;
  St.dragon.power=Math.min(D.max,before+n*D.chargePerDragon);
  const becameReady=!St.dragon.ready&&St.dragon.power>=D.max;
  if(becameReady){
    St.dragon.ready=true;
    if(A.dragonReady)A.dragonReady();else A.riser(.75);
    if(DF.fx.dragonAwaken)DF.fx.dragonAwaken(24);
    A.haptic([28,35,55]);
    if(DF.analytics)DF.analytics.track('dragon_ready',{power:St.dragon.power,level:St.level||1});
    U.toast('DRAGON POWER READY — NEXT PAID SPIN');
  }else if(n>=2){
    U.toast('DRAGON POWER +'+(n*D.chargePerDragon));
  }
  DF.save();sync();return n;
}
ensure();
DF.dragon={sync,naturalCount,prepare,reveal,charge};
})();
