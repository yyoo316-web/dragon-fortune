/* Dragon Fortune Deluxe v6.0 — Surgery 07 measured spin flow + first-run funnel instrumentation */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio, E=DF.engine;
const $=U.$;
let spinning=false, auto=false;
let lastWinX=0;   /* 마지막 스핀의 배당 배수 — 오토 스핀 간격을 여기에 맞춘다 */
const fs={active:false, remaining:0, total:0};
DF.isSpinBusy=()=>spinning||fs.active||!!St.treasureRound;

/* ─── Progressive jackpots: advance on paid spins, never while the app idles ─── */
function growJackpots(){
  if(!C.JP_GROWTH||!C.JP_CAP)return;
  for(const tier of ['grand','major','minor','mini']){
    const base=C.JP_BASE[tier],cap=C.JP_CAP[tier],growth=C.JP_GROWTH[tier]||0;
    const cur=Number(St.jp[tier]);
    St.jp[tier]=Math.min(cap,Math.max(base,Number.isFinite(cur)?cur:base)+growth);
  }
}

/* ─── Emotional payout curve: don't celebrate a sub-bet return like a real win ─── */
async function presentLineWin(amount,bet){
  const x=amount/bet,F=C.WIN_FEEL||{returnBelow:1,nice:5,big:10,mega:25,epic:60};
  if(x<F.returnBelow){
    U.floatWin(amount,'return');A.coinClink(0,.055);A.haptic(8);
    return 'RETURN';
  }
  if(x<F.nice){
    U.floatWin(amount,'win');A.winTier?A.winTier('small'):A.winTune(false);
    DF.fx.burst(Math.min(28,8+x*4));A.haptic(x>=2?[18,22,26]:14);
    return x>=2?'GOOD WIN':'WIN';
  }
  if(x<F.big){await U.showWinTier('nice',amount);return 'NICE WIN';}
  if(x<F.mega){await U.showWinTier('big',amount);return 'BIG WIN';}
  if(x<F.epic){await U.showWinTier('mega',amount);return 'MEGA WIN';}
  await U.showWinTier('epic',amount);return 'EPIC WIN';
}

/* ─── XP / level ─── */
function addXp(a){
  St.xp+=a;
  while(St.xp>=C.XP.need(St.level)){
    const need=C.XP.need(St.level);
    St.xp-=need;St.level++;
    const reward=C.XP.reward(St.level);
    St.coins+=reward;
    U.toast('LEVEL UP! ★ '+St.level+'  ·  +'+U.fmtM(reward));
    DF.fx.burst(30);(A.levelTune?A.levelTune():A.winTune(false));A.haptic([40,60,40]);
    DF.ach.check('level');if(DF.analytics)DF.analytics.track('level_up',{level:St.level,reward_coins:reward});
    if(DF.retention)DF.retention.onLevelChange();
  }
}
if(DF.retention)DF.retention.setXpHandler(addXp);

/* ─── Free spins ─── */
function fsBanner(){
  const b=$('fsBanner');
  if(fs.active){
    b.classList.add('show');
    $('fsLeft').textContent=fs.remaining;
    $('fsWon').textContent=U.fmtM(fs.total);
  }else b.classList.remove('show');
}
function fsIntro(n,retrigger){
  return new Promise(res=>{
    const ov=$('fsIntro');
    $('fsIntroN').textContent=n;
    $('fsIntroT').textContent=retrigger?'RETRIGGER!':'FREE SPINS';
    ov.classList.add('show');
    A.fsTune();DF.fx.burst(50);A.haptic([50,60,50,60,100]);
    const close=()=>{ov.classList.remove('show');ov.removeEventListener('click',close);res()};
    ov.addEventListener('click',close);
    setTimeout(close,2600);
  });
}
async function startFreeSpins(){
  if(DF.analytics)DF.analytics.track('free_spins_trigger',{count:C.FS.count,multiplier:C.FS.mult});
  DF.ach.check('freespins');
  St.stats.freespins++;
  fs.active=true;fs.remaining=C.FS.count;fs.total=0;
  await fsIntro(C.FS.count,false);
  fsBanner();
  $('spinBtn').textContent='Free Spin';
  while(fs.remaining>0){
    fs.remaining--;
    fsBanner();
    await spinOnce(true);
    await new Promise(r=>setTimeout(r, St.settings.turbo?220:520));
  }
  fs.active=false;fsBanner();
  $('spinBtn').textContent='Spin';
  if(fs.total>0)await U.showWinTier('bonus',fs.total,'FREE SPINS TOTAL');
  if(DF.analytics)DF.analytics.track('free_spins_end',{total_win:fs.total});
  U.setStatus('Free spins complete — '+U.fmtM(fs.total),'win');
}

/* ─── One spin ─── */
async function spinOnce(isFree=false,opts={}){
  const tutorial=!!opts.tutorial;
  E.clearBoardFx();E.setLastLines([]);lastWinX=0;
  const bet=U.bet();
  if(!isFree&&!tutorial){
    St.coins-=bet;
    addXp(C.XP.perSpin);
    St.stats.spins++;
    growJackpots();
    if(DF.retention)DF.retention.event('spin');
    DF.ach.check('spin');
  }
  DF.save();U.ui(0);
  U.setStatus(tutorial?'FREE TUTORIAL SPIN · NO BET DEDUCTED':isFree?'FREE SPIN ×'+C.FS.mult:'');
  A.leverSnd();A.haptic(15);
  const machine=$('machine');
  machine.classList.remove('spin-kick');void machine.offsetWidth;machine.classList.add('spin-kick');
  setTimeout(()=>machine.classList.remove('spin-kick'),220);

  /* Base outcome and any Dragon Power transform are both fixed before presentation begins. */
  const rawGrid=tutorial&&DF.onboarding?DF.onboarding.tutorialGrid():(E.generateOutcome?E.generateOutcome():E.makeGrid());
  const dragonPlan=!tutorial&&DF.dragon?DF.dragon.prepare(rawGrid,isFree):{active:false,grid:rawGrid,wildCells:[]};
  const spinPlan=E.buildSpinPlan?E.buildSpinPlan(rawGrid):null;
  await E.animate(rawGrid,spinPlan);
  if(dragonPlan.active&&DF.dragon){await DF.dragon.reveal(dragonPlan,E);addXp(C.DRAGON_POWER.xpBonus||0);DF.save();U.ui();}
  const g=dragonPlan.active?dragonPlan.grid:rawGrid;

  const {total,winCells,winLines,coinsFound,fsHit,fsCells,nearMiss}=E.evaluate(g);
  const mult=isFree?C.FS.mult:1;
  const lineWin=total*mult;
  if(!isFree&&!tutorial&&DF.retention){
    if(coinsFound.length)DF.retention.event('fortune_coin',{amount:coinsFound.length});
    if(DF.dragon&&DF.dragon.naturalCount){
      const naturalDragons=DF.dragon.naturalCount(rawGrid);
      if(naturalDragons){
        DF.retention.event('dragon_symbol',{amount:naturalDragons});
        DF.retention.event('dragon_charge',{amount:naturalDragons*(C.DRAGON_POWER.chargePerDragon||0)});
      }
    }
  }
  E.highlight(winCells,coinsFound,fsHit?fsCells:[]);
  E.drawLines(winLines);E.setLastLines(winLines);
  if(lineWin>0){
    const wf=$('winflash');wf.classList.remove('go');void wf.offsetWidth;wf.classList.add('go');
  }

  // Commit line credits before entering the resumable bonus.
  if(lineWin>0){St.coins+=lineWin;St.stats.totalWon+=lineWin;if(lineWin>St.stats.biggestWin)St.stats.biggestWin=lineWin;DF.save();}
  /* Dragon Treasure */
  let bonusWin=0;
  if(!tutorial&&coinsFound.length>=C.BONUS_TRIGGER){
    St.stats.bonuses++;DF.ach.check('bonus');if(!isFree&&DF.retention)DF.retention.event('bonus');if(!isFree&&DF.analytics)DF.analytics.track('hold_spin_trigger',{seed_coins:coinsFound.length,spin_no:St.stats.spins});
    U.setStatus('DRAGON TREASURE BONUS','win');
    bonusWin=await DF.bonus.runBonus(coinsFound.length);
  }

  /* line win payout */
  if(lineWin>0){
    const x=lineWin/bet;lastWinX=x;
    DF.ach.check('win',{mult:x});
    if(!isFree&&!tutorial&&DF.retention){DF.retention.event('win');if(x>=2)DF.retention.event('good_win')}
    const label=await presentLineWin(lineWin,bet);
    const cls=x<1?'return':'win';
    U.setStatus(label+' '+U.fmtM(lineWin)+(bonusWin?'  ·  BONUS '+U.fmtM(bonusWin):''),cls);
  }else if(bonusWin>0){
    U.setStatus('BONUS WIN '+U.fmtM(bonusWin),'win');
  }else if(!fsHit){
    if(dragonPlan.active){
      U.setStatus('DRAGON POWER · +'+(C.DRAGON_POWER.xpBonus||0)+' XP','dragon');
    }else if(nearMiss){
      A.loseSnd();U.setStatus(nearMiss.message,'near');
    }else{
      U.setStatus('SPIN AGAIN','');
    }
  }
  DF.ach.check('balance');
  if(fs.active)fs.total+=lineWin+bonusWin;
  U.ui(lineWin+bonusWin);
  if(dragonPlan.active)U.setStatus('WILD ×'+dragonPlan.wildCells.length+' · +'+(C.DRAGON_POWER.xpBonus||0)+' XP · SPIN WIN '+U.fmtM(lineWin+bonusWin),'dragon');
  if(!tutorial&&DF.dragon)DF.dragon.charge(rawGrid,isFree);
  if(!isFree&&!tutorial&&DF.analytics)DF.analytics.notePaidSpin({spinNo:St.stats.spins,bet,lineWin,bonusWin,totalReturn:lineWin+bonusWin,bonus:bonusWin>0,freeSpins:fsHit,dragon:dragonPlan.active,nearMiss:!!nearMiss});
  if(!tutorial&&DF.retention)DF.retention.syncHud();

  /* free spin trigger / retrigger */
  if(!tutorial&&fsHit){
    if(fs.active){
      fs.remaining+=C.FS.retrigger;if(DF.analytics)DF.analytics.track('free_spins_retrigger',{added:C.FS.retrigger});
      await fsIntro(C.FS.retrigger,true);
      fsBanner();
    }else if(!isFree){
      await new Promise(r=>setTimeout(r,600));
      await startFreeSpins();
    }
  }
  if(tutorial&&DF.onboarding)DF.onboarding.afterTutorialSpin?.({lineWin,bonusWin,total:lineWin+bonusWin});
}

async function spin(){
  if(spinning||fs.active||St.treasureRound)return;
  if(document.querySelector('.modal.show, #bwOverlay.show')){
    auto=false;$('autoBtn').classList.remove('on');return;
  }
  const storage=DF.saveStatus?DF.saveStatus():null;
  if(storage&&(storage.blocked||(storage.error==='write-failed'&&!DF.saveFlush()))){
    auto=false;$('autoBtn').classList.remove('on');
    U.setStatus('Progress could not be saved. Please restart or free storage.','');
    U.toast('Progress storage unavailable — game paused');
    return;
  }
  if(DF.onboarding&&DF.onboarding.blocksSpin&&DF.onboarding.blocksSpin())return;
  const tutorial=!!(DF.onboarding&&DF.onboarding.tutorialSpinPending&&DF.onboarding.tutorialSpinPending());
  if(tutorial&&!DF.onboarding.markTutorialStart?.())return;
  if(!tutorial&&St.coins<C.BETS[0]){
    auto=false;$('autoBtn').classList.remove('on');
    if(DF.retention&&DF.retention.rescueLowBalance&&DF.retention.rescueLowBalance())return;
    U.openModal('storeModal');U.toast('Out of credits — see free reward options');return
  }
  if(!tutorial&&St.coins<U.bet()){
    while(St.betIdx>0&&St.coins<U.bet())St.betIdx--;
    DF.save();U.ui();U.toast('Bet lowered to '+U.fmtM(U.bet()));
  }
  const manual=!auto&&!tutorial;let completed=false;
  spinning=true;$('spinBtn').disabled=true;
  try{ await spinOnce(false,{tutorial});completed=true; }
  finally{
    spinning=false;$('spinBtn').disabled=false;U.ui();if(DF.retention)DF.retention.renderRefill();
    if(!DF.saveFlush()){
      auto=false;$('autoBtn').classList.remove('on');
      U.setStatus('Progress could not be saved. Please restart or free storage.','');
      U.toast('Save failed — game paused');
    }else if(!tutorial&&St.coins<C.BETS[0]){
      auto=false;$('autoBtn').classList.remove('on');
      if(!(DF.retention&&DF.retention.rescueLowBalance&&DF.retention.rescueLowBalance()))U.toast('Low on credits — see free reward options');
    }else if(manual&&completed&&DF.retention){
      DF.retention.afterManualSpin();
    }
    if(auto&&!fs.active&&!tutorial){
      if(St.coins>=U.bet()){
        /* A fixed gap meant a win vanished before it could be read. Hold longer
           the bigger the win; turbo keeps every pause short. */
        const T=E.timing(), t=St.settings.turbo?0.45:1;
        const extra = lastWinX<=0 ? 0
                    : lastWinX<1  ? 520
                    : lastWinX<3  ? 820
                    : lastWinX<8  ? 1200
                    :               1600;
        setTimeout(spin, T.autoGap + Math.round(extra*t));
      }
      else{auto=false;$('autoBtn').classList.remove('on')}
    }
  }
}

/* ─── Controls ─── */
$('spinBtn').addEventListener('click',spin);
$('betUp').addEventListener('click',()=>{if(spinning||fs.active||(DF.onboarding&&DF.onboarding.isActive&&DF.onboarding.isActive()))return;
  St.betIdx=Math.min(C.BETS.length-1,St.betIdx+1);DF.save();U.ui();A.click()});
$('betDown').addEventListener('click',()=>{if(spinning||fs.active||(DF.onboarding&&DF.onboarding.isActive&&DF.onboarding.isActive()))return;
  St.betIdx=Math.max(0,St.betIdx-1);DF.save();U.ui();A.click()});
$('autoBtn').addEventListener('click',e=>{
  if(DF.onboarding&&DF.onboarding.isActive&&DF.onboarding.isActive())return;
  auto=!auto;e.currentTarget.classList.toggle('on',auto);
  A.click();
  if(auto&&!spinning&&!fs.active)spin();
});
document.addEventListener('keydown',e=>{
  if(e.key===' '&&!e.repeat){
    e.preventDefault();
    if(!$('bwOverlay').classList.contains('show')
      &&!document.querySelector('.modal.show')
      &&!$('bonusStage').classList.contains('show'))spin();
  }
});
addEventListener('visibilitychange',()=>{
  if(document.hidden&&auto){auto=false;$('autoBtn').classList.remove('on')}
  if(!document.hidden){
    U.ui();if(DF.dragon)DF.dragon.sync();if(DF.retention)DF.retention.syncHud();
  }
});

/* topbar */
$('storeBtn').addEventListener('click',()=>{DF.store.render();if(DF.analytics)DF.analytics.track('store_open',{}, {network:false});U.openModal('storeModal')});
$('achBtn').addEventListener('click',()=>{DF.ach.renderPanel();U.openModal('achModal')});
$('settingsBtn').addEventListener('click',()=>U.openModal('settingsModal'));

/* ─── Settings bindings ─── */
function bindSettings(){
  const s=St.settings;
  const vol=$('setVolume'), mute=$('setMute'), hap=$('setHaptics'),
        tur=$('setTurbo'), red=$('setMotion'), music=$('setMusic'), musicVol=$('setMusicVolume');
  music.checked=s.musicEnabled;musicVol.value=s.musicVolume;musicVol.style.setProperty('--v',(s.musicVolume*100)+'%');
  music.addEventListener('change',()=>{s.musicEnabled=music.checked;A.unlock();A.applyVolume();DF.save()});
  musicVol.addEventListener('input',()=>{s.musicVolume=parseFloat(musicVol.value);musicVol.style.setProperty('--v',(s.musicVolume*100)+'%');A.applyVolume();DF.save()});
  vol.value=s.volume; vol.style.setProperty('--v',(s.volume*100)+'%');
  mute.checked=!s.muted; hap.checked=s.haptics; tur.checked=s.turbo; red.checked=s.reduceMotion;
  document.body.classList.toggle('reduce-motion',s.reduceMotion);

  vol.addEventListener('input',()=>{
    s.volume=parseFloat(vol.value);
    vol.style.setProperty('--v',(s.volume*100)+'%');
    A.applyVolume();DF.save();
  });
  vol.addEventListener('change',()=>A.click());
  mute.addEventListener('change',()=>{s.muted=!mute.checked;A.applyVolume();DF.save();A.click()});
  hap.addEventListener('change',()=>{s.haptics=hap.checked;DF.save();A.haptic(20)});
  tur.addEventListener('change',()=>{s.turbo=tur.checked;DF.save();A.click();
    U.toast(s.turbo?'Turbo spin on':'Turbo spin off')});
  red.addEventListener('change',()=>{s.reduceMotion=red.checked;
    document.body.classList.toggle('reduce-motion',s.reduceMotion);DF.save();A.click()});

  $('audioCheckBtn').addEventListener('click',async()=>{
    const b=$('audioCheckBtn'),status=$('audioCheckStatus');
    b.disabled=true;status.textContent='Testing audio…';
    try{
      const result=await A.testSound();
      status.textContent=result==='started'?'Test started — check your speakers':result==='sound-off'?'Turn Sound on and raise Effects volume':'Audio unavailable — check device output and try again';
    }catch(e){status.textContent='Audio unavailable — try again'}
    finally{b.disabled=false}
  });

  $('resetBtn').addEventListener('click',()=>{
    if(confirm('Reset all progress? Coins, level, and achievements will be erased.')){
      if(DF.saveReset())location.reload();
      else U.toast('Reset could not be saved. Please check device storage.');
    }
  });
  $('setStats').innerHTML=
    `Spins <b>${U.fmt(St.stats.spins)}</b> · Won <b>${U.fmtM(St.stats.totalWon)}</b><br>`+
    `Biggest win <b>${U.fmtM(St.stats.biggestWin)}</b> · Bonuses <b>${U.fmt(St.stats.bonuses)}</b> · Free spins <b>${U.fmt(St.stats.freespins)}</b>`;
  $('settingsBtn').addEventListener('click',()=>{
    $('setStats').innerHTML=
      `Spins <b>${U.fmt(St.stats.spins)}</b> · Won <b>${U.fmtM(St.stats.totalWon)}</b><br>`+
      `Biggest win <b>${U.fmtM(St.stats.biggestWin)}</b> · Bonuses <b>${U.fmt(St.stats.bonuses)}</b> · Free spins <b>${U.fmt(St.stats.freespins)}</b>`;
  });
}

/* ─── Paytable ─── */
function buildPaytable(){
  $('paytableBody').innerHTML=
    Object.entries(C.PAY).map(([k,p])=>{
      const s=C.SYM[k];
      return `<div class="row"><img src="${C.IMG[s.img]}" alt=""><span class="nm">${s.name}</span>
        <span class="pay">${p.join(' / ')}</span></div>`;
    }).join('')
    +`<div class="row"><img src="${C.IMG.coin}" alt="">
       <span class="nm">Fortune Coin ×${C.BONUS_TRIGGER}+ anywhere</span>
       <span class="pay">DRAGON TREASURE</span></div>`
    +`<div class="row"><img src="${C.IMG.lotus}" alt="">
       <span class="nm">Sacred Lotus on reels 1·3·5</span>
       <span class="pay">${C.FS.count} FREE SPINS ×${C.FS.mult}</span></div>`
    +`<div class="note">Pays shown at bet 10, scaled to your bet, 3 / 4 / 5 of a kind from the leftmost reel
       across 20 fixed lines. Pairs pay from the left (Dragon 1×; Lion, Turtle and Koi 0.20×; Lotus and Ingot 0.12×);
       2 Fortune Coins anywhere return 0.12× bet and 3 return 0.40×.
       Collect ${C.BONUS_TRIGGER}+ Fortune Coins to enter Dragon Treasure Bonus: coins lock in place, landing a coin
       resets respins to 3, and filling all 15 positions awards the Grand. Land a Sacred Lotus on reels
       1, 3 and 5 to win ${C.FS.count} free spins with all wins doubled — retriggers add +${C.FS.retrigger}.
       Free-play only — credits have no cash value.</div>`;
}

/* Progressive jackpots now grow per paid spin in growJackpots().  Idle time no longer changes game math. */

/* ─── Boot ─── */
if(DF.saveStatus&&DF.saveStatus().blocked){
  // A storage read error is not a new installation. Do not launch onboarding or rewards.
  const notice=document.createElement('div');
  notice.setAttribute('role','alert');
  notice.style.cssText='position:fixed;inset:0;z-index:99999;background:#0a0d0c;color:#f7ecd2;display:grid;place-content:center;gap:16px;padding:24px;text-align:center;';
  const message=document.createElement('p');
  message.textContent='Your saved progress could not be read. No saved data has been overwritten. Restart the game to try again.';
  const retry=document.createElement('button');retry.className='spin-btn';retry.textContent='Restart game';
  retry.addEventListener('click',()=>location.reload());
  notice.append(message,retry);document.body.append(notice);retry.focus();
  return;
}
if(DF.analytics)DF.analytics.boot();
buildPaytable();
bindSettings();
DF.ach.renderPanel();
DF.store.init();
U.ui(0);
if(DF.dragon)DF.dragon.sync();
if(DF.onboarding)DF.onboarding.boot();
if(DF.retention)DF.retention.boot();
if(St.treasureRound){
  spinning=true;$('spinBtn').disabled=true;
  DF.bonus.runBonus().then(()=>{spinning=false;$('spinBtn').disabled=false;U.ui()}).catch(()=>{U.setStatus('Saved bonus needs recovery — progress preserved');U.toast('Please contact support before resetting progress.')});
}
$('footVer').textContent='DRAGON FORTUNE DELUXE v'+C.VERSION+' · FREE-PLAY SOCIAL GAME';

if('serviceWorker' in navigator && location.protocol.startsWith('http')){
  addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>reg.update()).catch(()=>{}));
}
})();

