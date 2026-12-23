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
function setControlsLocked(lock){
  ['betDown','betUp','autoBtn','storeBtn','achBtn','settingsBtn','dailyBtn','missionBtn','nextUnlock'].forEach(id=>{const el=$(id);if(el)el.disabled=!!lock});
  document.body.classList.toggle('onboarding-active',!!lock);
}
function setSpinCoach(active){
  const b=$('spinBtn');if(!b)return;
  b.classList.toggle('tutorial-ready',!!active);
  b.textContent=active?'FREE SPIN':'Spin';
  if(active)b.disabled=false;
}
function hideWelcome(){const el=$('onboardWelcome');if(el){el.classList.remove('show');el.setAttribute('aria-hidden','true')}}
function showWelcome(){
  const el=$('onboardWelcome');if(!el)return;
  $('onboardWelcomeCoins').textContent=U.fmtCoins(O.welcomeCoins||0);
  $('onboardWelcomePower').textContent=U.fmt(O.starterDragonPower||0)+'%';
  el.classList.add('show');el.setAttribute('aria-hidden','false');
  if(DF.analytics)DF.analytics.track('welcome_view',{phase:'welcome'});
  A.dragonReady?A.dragonReady():A.riser(.7);A.haptic([24,35,36]);
}
function hideCoach(){const layer=$('onboardCoach');if(layer){layer.classList.remove('show');layer.setAttribute('aria-hidden','true')}focusTarget=null}
function positionFocus(){
  if(!focusTarget)return;const target=$(focusTarget),focus=$('coachFocus'),card=$('coachCard');if(!target||!focus||!card)return;
  const r=target.getBoundingClientRect(),pad=8;
  focus.style.left=Math.max(5,r.left-pad)+'px';focus.style.top=Math.max(5,r.top-pad)+'px';
  focus.style.width=Math.min(innerWidth-10,r.width+pad*2)+'px';focus.style.height=(r.height+pad*2)+'px';
  card.classList.toggle('coach-top',r.top>innerHeight*.52);
}
function showCoach(target,title,copy,buttonLabel='',step=''){ 
  const layer=$('onboardCoach'),btn=$('coachNext');if(!layer)return;
  focusTarget=target;
  const focusEl=$(target);
  if(focusEl){
    const r=focusEl.getBoundingClientRect();
    if(r.top<0||r.bottom>innerHeight){
      focusEl.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
    }
  }
  $('coachTitle').textContent=title;$('coachCopy').textContent=copy;$('coachStep').textContent=step;
  btn.textContent=buttonLabel||'NEXT';btn.hidden=!buttonLabel;
  layer.classList.add('show');layer.setAttribute('aria-hidden','false');
  requestAnimationFrame(positionFocus);
}
function grantWelcome(){
  const s=ensureState();if(s.welcomeClaimed)return;
  const coins=Math.max(0,Math.round(O.welcomeCoins||0)),power=Math.max(0,Number(O.starterDragonPower)||0);
  St.coins+=coins;St.dragon=St.dragon||{power:0,ready:false,activations:0};
  St.dragon.power=Math.min(100,Math.max(Number(St.dragon.power)||0,power));St.dragon.ready=St.dragon.power>=100;
  s.welcomeClaimed=true;DF.save();U.ui();if(DF.analytics)DF.analytics.track('welcome_claim',{coins,starter_power:power});if(DF.dragon)DF.dragon.sync();DF.ach.check('balance');
  DF.fx.burst(42);A.winTier?A.winTier('small'):A.winTune(false);A.haptic([30,35,50]);
}
function startTutorial(){
  const s=ensureState();grantWelcome();St.betIdx=Math.max(0,Math.min(C.BETS.length-1,Number(O.tutorialBetIndex)||1));s.phase='tutorial_spin';DF.save();U.ui();hideWelcome();setControlsLocked(true);setSpinCoach(true);
  if(DF.analytics)DF.analytics.track('tutorial_start',{starter_power:St.dragon.power||0});
  showCoach('spinBtn','YOUR FIRST SPIN IS FREE','This free demo spin costs no coins and uses a tutorial outcome to teach one real 20-line payline — tap SPIN.','', '1 OF 4');
  U.setStatus('FREE TUTORIAL SPIN · NO BET DEDUCTED','dragon');
}
function skipTutorial(){
  const s=ensureState();grantWelcome();s.skipped=true;s.tutorialComplete=true;s.complete=true;s.phase='complete';DF.save();hideWelcome();hideCoach();setSpinCoach(false);setControlsLocked(false);const spin=$('spinBtn');if(spin)spin.disabled=false;
  if(DF.analytics)DF.analytics.track('tutorial_skip');
  U.toast('Welcome bonus claimed · tutorial skipped');
  if(DF.retention)DF.retention.maybeAutoOpenDaily(350);
}
function markTutorialStart(){if(!tutorialSpinPending())return false;tutorialInFlight=true;if(DF.analytics)DF.analytics.track('tutorial_spin_start');setSpinCoach(false);hideCoach();return true}
function afterTutorialSpin(result={}){
  const s=ensureState();tutorialInFlight=false;s.tutorialComplete=true;s.phase='payline';const spin=$('spinBtn');if(spin)spin.disabled=true;DF.save();
  const amount=Math.max(0,Math.round(result.lineWin||0));if(DF.analytics)DF.analytics.track('tutorial_spin_complete',{return_coins:amount});
  setTimeout(()=>showCoach('machine','THAT WAS A PAYLINE WIN',`The free tutorial returned ${U.fmtCoins(amount)} coins. Matching symbols pay from the left across 20 fixed lines. Choose your bet, then spin at your own pace.`,'NEXT','2 OF 4'),300);
}
function advanceCoach(){
  const s=ensureState();
  if(s.phase==='payline'){
    s.phase='dragon';DF.save();
    showCoach('dragonPower','CHARGE THE DRAGON',`Your starter blessing charged Dragon Power to ${U.fmt(St.dragon.power)}%. Natural Golden Dragon symbols add ${U.fmt(C.DRAGON_POWER.chargePerDragon||0)}% each. At 100%, the next paid spin awakens a WILD.`,'NEXT','3 OF 4');
    return;
  }
  if(s.phase==='dragon'){
    s.phase='return_loop';DF.save();
    showCoach('dailyBtn','FORTUNE RETURNS TOMORROW','Daily Blessings build a 7-day streak. Daily Quests reward the play you already do — complete all 3 to open a bonus chest.','SHOW DAILY BLESSING','4 OF 4');
    return;
  }
  if(s.phase==='return_loop')complete();
}
function complete(){
  const s=ensureState();s.complete=true;s.phase='complete';DF.save();hideCoach();setSpinCoach(false);setControlsLocked(false);const spin=$('spinBtn');if(spin)spin.disabled=false;U.setStatus('FORTUNE AWAITS · TAP SPIN','');
  if(DF.analytics)DF.analytics.track('tutorial_complete',{starter_power:St.dragon.power||0});
  U.toast('Tutorial complete · your fortune journey begins');
  if(DF.retention&&DF.retention.openDaily)setTimeout(()=>DF.retention.openDaily(),320);
}
function boot(){
  if(booted)return;booted=true;const s=ensureState();
  const start=$('onboardStart'),skip=$('onboardSkip'),next=$('coachNext');
  if(start)start.addEventListener('click',startTutorial);if(skip)skip.addEventListener('click',skipTutorial);if(next)next.addEventListener('click',advanceCoach);
  addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(positionFocus,70)});
  if(s.complete){setControlsLocked(false);setSpinCoach(false);return}
  setControlsLocked(true);
  if(s.phase==='welcome')setTimeout(showWelcome,180);
  else if(s.phase==='tutorial_spin'){setSpinCoach(true);setTimeout(()=>showCoach('spinBtn','YOUR FIRST SPIN IS FREE','This free demo spin costs no coins and uses a tutorial outcome. Tap SPIN to see how a payline works.','','1 OF 4'),180)}
  else if(s.phase==='payline')setTimeout(()=>showCoach('machine','THAT WAS A PAYLINE WIN','Matching symbols pay from the left across 20 fixed lines.','NEXT','2 OF 4'),180);
  else if(s.phase==='dragon')setTimeout(()=>showCoach('dragonPower','CHARGE THE DRAGON','Golden Dragon symbols charge the meter. At 100%, the next paid spin awakens a WILD.','NEXT','3 OF 4'),180);
  else if(s.phase==='return_loop')setTimeout(()=>showCoach('dailyBtn','FORTUNE RETURNS TOMORROW','Daily Blessings build a streak and Daily Quests lead to a bonus chest.','SHOW DAILY BLESSING','4 OF 4'),180);
}

DF.onboarding={boot,isActive,isBlockingDaily,tutorialSpinPending,blocksSpin,tutorialGrid,markTutorialStart,afterTutorialSpin,complete,skipTutorial};
})();
