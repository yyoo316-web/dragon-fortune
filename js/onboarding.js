/* Dragon Fortune Deluxe v6.0 — Surgery 06 First 5 Minutes Experience
   Transparent first-run onboarding: welcome grant, one FREE scripted tutorial spin,
   then short coaching for paylines, Dragon Power, and the daily return loop. */
(function(){
'use strict';
const C=DF.CFG,St=DF.state,U=DF.ui,A=DF.audio,O=C.ONBOARDING||{};
const $=U.$;
let booted=false,tutorialInFlight=false,focusTarget=null,resizeTimer=null;

function ensureState(){
  const defaults={version:1,phase:'welcome',complete:false,welcomeClaimed:false,tutorialComplete:false,skipped:false};
  St.onboarding=St.onboarding&&typeof St.onboarding==='object'?St.onboarding:{};
  for(const [k,v] of Object.entries(defaults))if(!(k in St.onboarding))St.onboarding[k]=v;
  if(St.onboarding.complete)St.onboarding.phase='complete';
  return St.onboarding;
}
function isActive(){const s=ensureState();return !s.complete}
function isBlockingDaily(){return isActive()}
function tutorialSpinPending(){const s=ensureState();return !s.complete&&s.phase==='tutorial_spin'&&!tutorialInFlight}
function blocksSpin(){const s=ensureState();return !s.complete&&s.phase!=='tutorial_spin'}
function tutorialGrid(){return (O.tutorialGrid||[]).map(col=>col.slice())}
function grantWelcome(){
  const s=ensureState();if(s.welcomeClaimed)return;
  const coins=Math.max(0,Math.round(O.welcomeCoins||0)),power=Math.max(0,Number(O.starterDragonPower)||0);
  St.coins+=coins;St.dragon=St.dragon||{power:0,ready:false,activations:0};
  St.dragon.power=Math.min(100,Math.max(Number(St.dragon.power)||0,power));St.dragon.ready=St.dragon.power>=100;
  s.welcomeClaimed=true;DF.save();U.ui();if(DF.analytics)DF.analytics.track('welcome_claim',{coins,starter_power:power});if(DF.dragon)DF.dragon.sync();DF.ach.check('balance');

}
function boot(){
  if(booted||DF.saveStatus().blocked)return;
  booted=true;
  const s=ensureState();
  if(s.complete)return;
  // A prior tutorial step or a played save is never a new grant.
  if(s.phase==='welcome' && s.welcomeClaimed===false && !s.tutorialComplete &&
     !s.skipped && !St.stats.spins && St.level===1 && !St.xp &&
     !St.retention.daily.totalClaims && St.coins===10000 && !Object.keys(St.ach||{}).length){
    grantWelcome();
  }
  Object.assign(s,{complete:true,phase:'complete',skipped:true,tutorialComplete:true});
  DF.save();
  DF.saveFlush();
}
DF.onboarding={boot,isActive,isBlockingDaily,tutorialSpinPending,blocksSpin,tutorialGrid};
})();
