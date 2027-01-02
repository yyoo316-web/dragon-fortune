/* Presentation only. Observe existing UI; do not read or change game state,
   RNG, saved progress, probabilities, rewards, or the bonus control flow. */
(()=>{
 'use strict';
 const hero=document.querySelector('.temple-hero'), power=document.getElementById('dragonPowerPct');
 if(!hero||!power)return;
 const glow=document.createElement('span');
 glow.className='dragon-eye-glow';glow.setAttribute('aria-hidden','true');hero.prepend(glow);
 let prev=-1,timer;
 function sync(){
   const n=parseFloat(power.textContent);
   if(!Number.isFinite(n))return;
   const pct=Math.max(0,Math.min(100,n));
   if(pct===prev)return;prev=pct;
   const e=pct/100;
   hero.style.setProperty('--dragon-hue',((1-e)*64).toFixed(1)+'deg');
   hero.style.setProperty('--dragon-tint-opacity',(.24+e*.50).toFixed(3));
   hero.style.setProperty('--dragon-eye-opacity',(.30+e*.64).toFixed(3));
   hero.style.setProperty('--dragon-eye-color',`rgb(${Math.round(105+150*e)} ${Math.round(246-53*e)} ${Math.round(175-111*e)})`);
 }
 function pulse(){
   if(document.hidden)return;
   hero.classList.add('aw-event');clearTimeout(timer);
   timer=setTimeout(()=>hero.classList.remove('aw-event'),1550);
 }
 function onExit(el,isShown,filter){
   if(!el)return;
   let was=isShown(el),real=was&&(!filter||filter(el));
   new MutationObserver(()=>{
     const visible=isShown(el);
     if(visible){if(!was)real=!filter||filter(el);else if(filter&&filter(el))real=true;}
     if(was&&!visible&&real){pulse();real=false;}
     was=visible;
   }).observe(el,{attributes:true,attributeFilter:['class','hidden']});
 }
 sync();new MutationObserver(sync).observe(power,{childList:true,characterData:true,subtree:true});
 const shown=e=>e.classList.contains('show');
 onExit(document.getElementById('bwOverlay'),shown,e=>['nice','big','mega','epic','jackpot'].some(k=>e.classList.contains(k)));
 onExit(document.getElementById('bonusStage'),e=>!e.hidden);
 onExit(document.getElementById('fsIntro'),shown);
 onExit(document.getElementById('dragonAwaken'),shown);
 document.body.dataset.motionBuild='motion1';
 const footer=document.getElementById('footVer');
 if(footer)footer.textContent=footer.textContent.replace(' · FREE-PLAY',' · MOTION 1 · FREE-PLAY');
})();
