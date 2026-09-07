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
  if(wrap)wrap.classList.toggle('ready',!!St.dragon.ready);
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
async function reveal(plan,engine){
  if(!plan||!plan.active)return;
  const ov=$('dragonAwaken');
  if(ov){ov.classList.add('show');ov.setAttribute('aria-hidden','false')}
  if(A.dragonRoar)A.dragonRoar();else A.riser(1.05);
  if(DF.fx.dragonAwaken)DF.fx.dragonAwaken(58);
  A.haptic([45,45,70]);
  await new Promise(r=>setTimeout(r,St.settings.reduceMotion?260:720));
  for(const c of plan.wildCells){
    if(engine&&engine.applyTransform)engine.applyTransform(plan.grid,[c]);
    const cell=engine&&engine.getCell?engine.getCell(c.r,c.w):null;
    if(cell){
      const rc=cell.getBoundingClientRect();
      if(DF.fx.wildTransform)DF.fx.wildTransform(rc.left+rc.width/2,rc.top+rc.height/2);
    }
    if(A.dragonFire)A.dragonFire();
    A.haptic([22,18,42]);
    await new Promise(r=>setTimeout(r,St.settings.reduceMotion?80:240));
  }
  await new Promise(r=>setTimeout(r,St.settings.reduceMotion?120:420));
  if(ov){ov.classList.remove('show');ov.setAttribute('aria-hidden','true')}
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
