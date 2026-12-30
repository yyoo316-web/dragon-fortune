/* First visit: grant the existing welcome package once, then offer the original free demo on the reels. */
(function(){
'use strict';
const C=DF.CFG,St=DF.state,U=DF.ui,O=C.ONBOARDING,$=U.$;
let booted=false,tutorialInFlight=false;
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
function finish(skipped=false){
  const s=ensureState();
  s.skipped=skipped;s.complete=true;s.tutorialComplete=true;s.phase='complete';
  tutorialInFlight=false;
  $('spinBtn').textContent='Spin';$('spinBtn').classList.remove('first-demo');
  $('onboardSkip').hidden=true;
  for(const id of ['autoBtn','betUp','betDown'])$(id).disabled=false;
  DF.save();
}
function skipTutorial(){
  if(!tutorialSpinPending())return;
  finish(true);U.setStatus('20 lines · 4+ coins = Hold & Spin');
  if(DF.analytics)DF.analytics.track('tutorial_skip');
}
function markTutorialStart(){
  if(!tutorialSpinPending())return false;
  tutorialInFlight=true;$('onboardSkip').hidden=true;
  if(DF.analytics)DF.analytics.track('tutorial_spin_start');
  return true;
}
function afterTutorialSpin(result={}){
  finish();
  if(DF.analytics)DF.analytics.track('tutorial_spin_complete',{return_coins:Math.round(result.lineWin||0)});
  U.setStatus('Demo complete · Next spin costs '+U.fmtCoins(U.bet())+' coins');
}
function boot(){
  if(booted)return;
  booted=true;const s=ensureState();
  if(s.complete)return;
  // Retire old coaching phases without replaying an already settled demo.
  if(s.tutorialComplete||!['welcome','tutorial_spin'].includes(s.phase)){finish();return}
  if(s.phase==='welcome'){
    grantWelcome();
    St.betIdx=O.tutorialBetIndex;
    s.phase='tutorial_spin';DF.save();DF.saveFlush();U.ui();
  }
  for(const id of ['autoBtn','betUp','betDown'])$(id).disabled=true;
  $('spinBtn').textContent='FREE SPIN';$('spinBtn').classList.add('first-demo');
  $('onboardSkip').hidden=false;
  $('onboardSkip').addEventListener('click',skipTutorial);
  U.setStatus('Free demo · Preset result · No coins spent');
}
DF.onboarding={boot,isActive,isBlockingDaily,tutorialSpinPending,blocksSpin,tutorialGrid,markTutorialStart,afterTutorialSpin,skipTutorial};
})();
