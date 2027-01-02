/* Dragon Fortune Deluxe v6.0 — Surgery 05 retention loop
   Daily Blessing + 7-day streak + daily quests + milestone rewards.
   These grants live outside reel math and do not alter theoretical RTP. */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio;
const R=C.RETENTION||{};
const $=U.$;
let xpHandler=null, booted=false, lastKnownDate='', manualDate='', manualSpins=0;

function ensureState(){
  St.retention=St.retention||{};
  St.retention.daily=Object.assign({lastClaimDate:null,streak:0,totalClaims:0,lastPromptDate:null},St.retention.daily||{});
  St.retention.refill=Object.assign({lastClaimAt:null},St.retention.refill||{});
  St.retention.missions=Object.assign({date:null,items:[],chestClaimed:false},St.retention.missions||{});
  if(!Array.isArray(St.retention.missions.items))St.retention.missions.items=[];
  St.retention.levelRewards=Object.assign({claimed:{}},St.retention.levelRewards||{});
  St.retention.levelRewards.claimed=St.retention.levelRewards.claimed||{};
}
function todayKey(d=new Date()){
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function ordinal(key){
  if(!key)return null;
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(key);if(!m)return null;
  return Math.floor(Date.UTC(+m[1],+m[2]-1,+m[3])/86400000);
}
function daysBetween(a,b){const x=ordinal(a),y=ordinal(b);return x===null||y===null?999:y-x}
function hashDate(key){let h=2166136261;for(let i=0;i<key.length;i++){h^=key.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function dailyStatus(){
  ensureState();const d=St.retention.daily,t=todayKey(),diff=daysBetween(d.lastClaimDate,t),claimed=d.lastClaimDate===t;
  let nextDay;
  if(claimed)nextDay=((Math.max(1,d.streak)-1)%7)+1;
  else if(diff===1)nextDay=(Math.max(0,d.streak)%7)+1;
  else nextDay=1;
  return{today:t,claimed,diff,nextDay,streak:Math.max(0,d.streak||0)};
}
// No reel RNG, XP, jackpots or bonus values are involved in this optional gift.
function refillStatus(now=Date.now()){
  ensureState();
  const cfg=R.refill||{}, amount=Number(cfg.coins)||0, interval=Number(cfg.intervalMs)||0;
  const last=St.retention.refill.lastClaimAt;
  const ready=amount>0&&interval>0&&(last===null||now>=last+interval);
  return {ready,amount,nextAt:last===null?now:last+interval};
}
function renderRefill(){
  const b=$('refillClaimBtn'),note=$('refillStatus');if(!b||!note)return;
  const s=refillStatus(), busy=DF.isSpinBusy&&DF.isSpinBusy();
  b.disabled=!s.ready||!!busy;
  b.textContent=s.ready?'CLAIM '+U.fmtCoins(s.amount)+' FREE COINS':'FREE COINS CLAIMED';
  note.textContent=s.ready?'Optional virtual credits. No payment or ad required.': 'Next gift available '+new Date(s.nextAt).toLocaleString()+'.';
}
function claimRefill(){
  if((DF.isSpinBusy&&DF.isSpinBusy())||St.treasureRound)return false;
  const s=refillStatus(), storage=DF.saveStatus&&DF.saveStatus();
  if(!s.ready||(storage&&storage.blocked))return false;
  // Flush pending progress first. Commit the balance and cooldown together.
  if(!DF.saveFlush()){ U.toast('Your progress could not be saved. Please try again.');return false; }
  const oldBalance=St.coins, oldTime=St.retention.refill.lastClaimAt;
  const next=oldBalance+s.amount;
  if(!Number.isFinite(next))return false;
  St.coins=next;St.retention.refill.lastClaimAt=Date.now();
  DF.save();
  if(!DF.saveFlush()){
    St.coins=oldBalance;St.retention.refill.lastClaimAt=oldTime;DF.save();
    renderRefill();U.toast('Gift could not be saved. Please try again.');return false;
  }
  U.ui();renderRefill();syncHud();U.toast('+'+U.fmtCoins(s.amount)+' FREE COINS');
  return true;
}
// A single, dismissible reminder after three completed manual paid spins.
// Never interrupt auto play, a bonus, another dialog, or a hidden page.
function afterManualSpin(){
  const t=todayKey();
  if(manualDate!==t){manualDate=t;manualSpins=0}
  manualSpins++;
  if(manualSpins<3||document.hidden||St.treasureRound||
     document.querySelector('.modal.show, #bwOverlay.show, #bonusStage.show'))return false;
  const d=St.retention.daily;
  if(dailyStatus().claimed||d.lastPromptDate===t)return false;
  // dailyStatus normalizes state, so reacquire the current object.
  St.retention.daily.lastPromptDate=t;DF.save();DF.saveFlush();
  openDaily();return true;
}
function missionTemplateForDay(key){
  const pool=(R.missionPool||[]).slice();if(!pool.length)return[];
  const out=[],usedKinds=new Set();let h=hashDate(key),idx=h%pool.length,guard=0;
  while(out.length<Math.min(3,pool.length)&&guard<pool.length*4){
    const p=pool[idx%pool.length];
    if(!usedKinds.has(p.kind)){out.push(p);usedKinds.add(p.kind)}
    h=(Math.imul(h^0x9e3779b9,1664525)+1013904223)>>>0;idx=(idx+1+(h%Math.max(1,pool.length-1)))%pool.length;guard++;
  }
  if(out.length<3){for(const p of pool)if(!out.some(x=>x.id===p.id)&&out.length<3)out.push(p)}
  return out.map(p=>({id:p.id,kind:p.kind,target:p.target,label:p.label,coins:p.coins||0,xp:p.xp||0,progress:0,claimed:false}));
}
function ensureMissions(){
  ensureState();const t=todayKey(),m=St.retention.missions;
  if(m.date!==t){m.date=t;m.items=missionTemplateForDay(t);m.chestClaimed=false;DF.save()}
  return m;
}
function addXp(amount){
  amount=Math.max(0,Math.round(amount||0));if(!amount)return;
  if(xpHandler){xpHandler(amount);return}
  St.xp=(St.xp||0)+amount;
}
function grant(coins=0,xp=0){
  coins=Math.max(0,Math.round(coins||0));xp=Math.max(0,Math.round(xp||0));
  St.coins+=coins;if(xp)addXp(xp);DF.save();U.ui();
  if(coins)DF.ach.check('balance');
}
function rewardText(coins,xp){return `${U.fmtCoins(coins)} COINS${xp?' · +'+U.fmt(xp)+' XP':''}`}

function renderDaily(){
  const body=$('dailyBody'),claim=$('dailyClaimBtn'),streakEl=$('dailyStreak');if(!body||!claim)return;
  const s=dailyStatus(),rewards=R.dailyRewards||[];
  if(streakEl)streakEl.textContent=s.streak?`${s.streak} DAY STREAK`:'START YOUR STREAK';
  body.innerHTML=rewards.map((reward,i)=>{
    const day=i+1,isCurrent=s.nextDay===day,isPast=s.claimed?day<=s.nextDay:day<s.nextDay;
    const final=day===7;
    return `<div class="daily-day ${isCurrent?'current':''} ${isPast?'done':''} ${final?'final':''}">
      <span>DAY ${day}</span><b>${U.fmtCoins(reward)}</b><small>${final?'IMPERIAL CHEST':'COINS'}</small>
    </div>`;
  }).join('');
  if(s.claimed){claim.disabled=true;claim.textContent='CLAIMED TODAY · RETURN TOMORROW'}
  else{claim.disabled=false;claim.textContent=`CLAIM DAY ${s.nextDay} · ${U.fmtCoins(rewards[s.nextDay-1]||0)} COINS`}
}
async function claimDaily(){
  const s=dailyStatus();if(s.claimed)return;
  const d=St.retention.daily,rewards=R.dailyRewards||[];
  d.streak=s.diff===1?Math.max(0,d.streak)+1:1;d.lastClaimDate=s.today;d.totalClaims=(d.totalClaims||0)+1;
  const cycle=((d.streak-1)%7)+1,reward=rewards[cycle-1]||0;
  grant(reward,0);if(DF.analytics)DF.analytics.track('daily_claim',{streak:d.streak,cycle,reward_coins:reward});renderDaily();syncHud();
  if(cycle===7){A.jackpotTune();DF.fx.burst(90);A.haptic([55,45,70,55,100]);await U.showWinTier('bonus',reward,'7-DAY IMPERIAL REWARD')}
  else{A.levelTune?A.levelTune():A.winTune(false);DF.fx.burst(28);A.haptic([25,30,35]);U.toast(`DAY ${cycle} BLESSING · +${U.fmtCoins(reward)} COINS`)}
}

function missionCompleted(i){return (i.progress||0)>=(i.target||1)}
function renderMissions(){
  const body=$('missionBody'),chest=$('missionChest'),next=$('missionLevelRewards');if(!body)return;
  const m=ensureMissions();
  body.innerHTML=m.items.map((it,idx)=>{
    const p=Math.min(it.target,it.progress||0),pct=Math.min(100,p/it.target*100),done=missionCompleted(it);
    return `<div class="quest ${done?'complete':''} ${it.claimed?'claimed':''}">
      <div class="quest-copy"><b>${it.label}</b><small>${U.fmt(p)} / ${U.fmt(it.target)} · ${rewardText(it.coins,it.xp)}</small>
        <div class="quest-track"><i style="width:${pct}%"></i></div></div>
      <button class="quest-claim" data-q="${idx}" ${!done||it.claimed?'disabled':''}>${it.claimed?'CLAIMED':done?'CLAIM':'IN PROGRESS'}</button>
    </div>`;
  }).join('');
  body.querySelectorAll('.quest-claim').forEach(b=>b.addEventListener('click',()=>claimMission(+b.dataset.q)));
  const all=m.items.length>0&&m.items.every(x=>x.claimed),ch=R.dailyChest||{coins:0,xp:0};
  if(chest){
    chest.className='quest-chest '+(all&&!m.chestClaimed?'ready':'')+(m.chestClaimed?' claimed':'');
    chest.innerHTML=`<div><span>DAILY QUEST CHEST</span><b>${rewardText(ch.coins||0,ch.xp||0)}</b></div><button id="missionChestBtn" ${!all||m.chestClaimed?'disabled':''}>${m.chestClaimed?'CLAIMED':all?'OPEN CHEST':'COMPLETE ALL 3'}</button>`;
    const b=$('missionChestBtn');if(b)b.addEventListener('click',claimMissionChest);
  }
  if(next)renderLevelRewards(next);
}
function claimMission(idx){
  const m=ensureMissions(),it=m.items[idx];if(!it||it.claimed||!missionCompleted(it))return;
  it.claimed=true;grant(it.coins,it.xp);A.levelTune?A.levelTune():A.winTune(false);DF.fx.burst(24);A.haptic([20,24,30]);
  if(DF.analytics)DF.analytics.track('quest_claim',{quest_id:it.id,kind:it.kind,reward_coins:it.coins,reward_xp:it.xp});
  U.toast(`QUEST REWARD · ${rewardText(it.coins,it.xp)}`);renderMissions();syncHud();
}
async function claimMissionChest(){
  const m=ensureMissions();if(m.chestClaimed||!m.items.length||!m.items.every(x=>x.claimed))return;
  m.chestClaimed=true;const ch=R.dailyChest||{coins:0,xp:0};grant(ch.coins,ch.xp);if(DF.analytics)DF.analytics.track('daily_chest_claim',{reward_coins:ch.coins||0,reward_xp:ch.xp||0});renderMissions();syncHud();
  await U.showWinTier('bonus',ch.coins||0,'DAILY QUEST CHEST');
}
function event(kind,data={}){
  const m=ensureMissions(),amount=Math.max(0,Number(data.amount==null?1:data.amount)||0);let changed=false;
  for(const it of m.items){
    if(it.claimed||it.kind!==kind||missionCompleted(it))continue;
    const was=missionCompleted(it);it.progress=Math.min(it.target,(it.progress||0)+amount);changed=true;
    if(!was&&missionCompleted(it)){if(DF.analytics)DF.analytics.track('quest_complete',{quest_id:it.id,kind:it.kind});A.click();A.haptic([12,18,22]);U.toast('QUEST COMPLETE · '+it.label)}
  }
  if(changed){DF.save();syncHud();if($('missionsModal')&&$('missionsModal').classList.contains('show'))renderMissions()}
}

function milestoneState(){
  ensureState();const list=R.levelMilestones||[],claimed=St.retention.levelRewards.claimed;
  const ready=list.find(x=>St.level>=x.level&&!claimed[x.level]);
  const next=list.find(x=>St.level<x.level&&!claimed[x.level]);
  return{ready,next,allDone:!ready&&!next};
}
function renderLevelRewards(host){
  const list=R.levelMilestones||[],claimed=St.retention.levelRewards.claimed;
  host.innerHTML='<div class="milestone-title">LEVEL REWARDS</div>'+list.map(m=>{
    const done=!!claimed[m.level],ready=St.level>=m.level&&!done;
    return `<div class="milestone ${ready?'ready':''} ${done?'claimed':''}"><span>LV ${m.level}</span><div><b>${m.name}</b><small>${rewardText(m.coins,m.xp)}</small></div><button data-lv="${m.level}" ${!ready?'disabled':''}>${done?'CLAIMED':ready?'CLAIM':'LOCKED'}</button></div>`;
  }).join('');
  host.querySelectorAll('button[data-lv]').forEach(b=>b.addEventListener('click',()=>claimLevelReward(+b.dataset.lv)));
}
async function claimLevelReward(level){
  ensureState();const m=(R.levelMilestones||[]).find(x=>x.level===level),claimed=St.retention.levelRewards.claimed;
  if(!m||St.level<m.level||claimed[level])return;
  claimed[level]=Date.now();grant(m.coins,m.xp);if(DF.analytics)DF.analytics.track('level_reward_claim',{level,reward_coins:m.coins,reward_xp:m.xp});renderMissions();syncHud();
  await U.showWinTier('bonus',m.coins,m.name.toUpperCase());
}
function onLevelChange(){
  const ms=(R.levelMilestones||[]).find(x=>x.level===St.level&&!St.retention.levelRewards.claimed[x.level]);
  if(ms)U.toast(`LEVEL ${ms.level} REWARD READY · ${ms.name}`);
  syncHud();
}

function bestClaimable(){
  ensureState();const ds=dailyStatus(),m=ensureMissions(),ms=milestoneState();
  if(!ds.claimed)return{kind:'daily',title:`DAY ${ds.nextDay} BLESSING READY`};
  const q=m.items.find(x=>missionCompleted(x)&&!x.claimed);if(q)return{kind:'quest',title:'QUEST REWARD READY',quest:q};
  if(m.items.length&&m.items.every(x=>x.claimed)&&!m.chestClaimed)return{kind:'chest',title:'DAILY QUEST CHEST READY'};
  if(ms.ready)return{kind:'level',title:`LV ${ms.ready.level} REWARD READY`,milestone:ms.ready};
  return null;
}
function momentumState(){
  ensureState();const ds=dailyStatus(),m=ensureMissions(),ms=milestoneState(),claimable=bestClaimable();
  if(claimable){
    if(claimable.kind==='daily'){const r=(R.dailyRewards||[])[ds.nextDay-1]||0;return{kind:'daily',ready:true,pct:100,title:`Claim Day ${ds.nextDay} Blessing`,value:U.fmtCoins(r),hint:'Your daily virtual-credit gift is available.'}}
    if(claimable.kind==='quest'){const q=claimable.quest;return{kind:'quest',ready:true,pct:100,title:'Quest reward ready',value:U.fmtCoins(q.coins||0),hint:q.label}}
    if(claimable.kind==='chest'){const ch=R.dailyChest||{};return{kind:'chest',ready:true,pct:100,title:'Daily Quest Chest ready',value:U.fmtCoins(ch.coins||0),hint:'All three quest rewards claimed. Open the chest.'}}
    if(claimable.kind==='level'){const x=claimable.milestone;return{kind:'level',ready:true,pct:100,title:`Level ${x.level} reward ready`,value:U.fmtCoins(x.coins||0),hint:x.name}}
  }
  if(St.dragon&&St.dragon.ready)return{kind:'dragon_ready',ready:true,dragon:true,pct:100,title:'Dragon Awakening ready',value:'NEXT SPIN',hint:'Your next paid spin unleashes Dragon Wild.'};
  const active=m.items.filter(x=>!x.claimed&&!missionCompleted(x));
  if(active.length){
    active.sort((a,b)=>((b.progress||0)/Math.max(1,b.target))-((a.progress||0)/Math.max(1,a.target)));
    const q=active[0],p=Math.min(q.target,q.progress||0),pct=Math.max(0,Math.min(99,p/Math.max(1,q.target)*100)),left=Math.max(0,q.target-p);
    return{kind:'quest_progress',pct,title:q.label,value:`${U.fmt(p)}/${U.fmt(q.target)}`,hint:`${U.fmt(left)} remaining · ${U.fmtCoins(q.coins||0)} coin reward`};
  }
  const dp=Math.max(0,Math.min(100,Number(St.dragon&&St.dragon.power)||0));
  if(dp>0)return{kind:'dragon_progress',dragon:true,pct:dp,title:'Charge Dragon Power',value:Math.round(dp)+'%',hint:'Land Golden Dragon symbols to awaken the Wild.'};
  const need=C.XP.need(St.level),pct=Math.max(0,Math.min(99,(Number(St.xp)||0)/Math.max(1,need)*100));
  return{kind:'level_progress',pct,title:`Reach Level ${St.level+1}`,value:`${U.fmt(St.xp||0)}/${U.fmt(need)} XP`,hint:ms.next?`Next milestone: LV ${ms.next.level} · ${ms.next.name}`:'Keep building your Fortune level.'};
}
function renderMomentum(){
  const card=$('momentumCard');if(!card)return;const x=momentumState(),title=$('momentumTitle'),value=$('momentumValue'),fill=$('momentumFill'),hint=$('momentumHint');
  card.className='momentum-card'+(x.ready?' ready':'')+(x.dragon?' dragon':'');card.dataset.kind=x.kind||'';
  if(title)title.textContent=x.title||'Build your fortune';if(value)value.textContent=x.value||'';if(fill)fill.style.width=Math.max(0,Math.min(100,x.pct||0))+'%';if(hint)hint.textContent=x.hint||'';
}
function openMomentumTarget(){
  const x=momentumState();if(DF.analytics)DF.analytics.track('momentum_open',{target:x.kind||'unknown',progress_pct:x.pct||0},{network:false});
  if(x.kind==='daily'){openDaily();return}
  if(['quest','chest','level','quest_progress','level_progress'].includes(x.kind)){openMissions();return}
  if(x.kind==='dragon_ready'){
    U.toast('DRAGON AWAKENING READY · PRESS SPIN');U.setStatus('DRAGON AWAKENING READY · NEXT PAID SPIN','dragon');
    const b=$('spinBtn');if(b){b.focus({preventScroll:true});b.scrollIntoView({block:'center',behavior:St.settings.reduceMotion?'auto':'smooth'})}return;
  }
  if(x.kind==='dragon_progress'){U.toast('LAND GOLDEN DRAGONS TO CHARGE POWER');const d=$('dragonPower');if(d)d.scrollIntoView({block:'center',behavior:St.settings.reduceMotion?'auto':'smooth'});return}
}
function rescueLowBalance(){
  const x=bestClaimable();if(!x){
    if(DF.store){DF.store.render();U.openModal('storeModal');return true}
    return false;
  }
  if(DF.analytics)DF.analytics.track('low_balance_rescue',{source:x.kind||'unknown',balance:St.coins||0},{network:false});
  U.toast('FREE REWARD READY · CLAIM IT FIRST');
  if(x.kind==='daily')openDaily();else openMissions();
  return true;
}

function syncHud(){
  ensureState();ensureMissions();const ds=dailyStatus(),db=$('dailyBtn'),qb=$('missionBtn'),unlock=$('nextUnlock');
  if(db){
    db.classList.toggle('ready',!ds.claimed);db.querySelector('b').textContent=ds.claimed?'TOMORROW':`DAY ${ds.nextDay}`;db.querySelector('small').textContent=ds.claimed?`${ds.streak} DAY STREAK`:'DAILY GIFT';
  }
  if(qb){
    const m=St.retention.missions,done=m.items.filter(missionCompleted).length,claimed=m.items.filter(x=>x.claimed).length;
    qb.classList.toggle('ready',done>claimed);qb.querySelector('b').textContent=`${done}/3`;qb.querySelector('small').textContent=m.chestClaimed?'CHEST CLAIMED':done===3?'QUESTS READY':'DAILY QUESTS';
  }
  if(unlock){
    const ms=milestoneState();
    if(ms.ready){unlock.className='next-unlock ready';unlock.innerHTML=`<span>LEVEL REWARD READY</span><b>LV ${ms.ready.level}</b><em>${ms.ready.name} · ${U.fmtCoins(ms.ready.coins)} COINS</em>`}
    else if(ms.next){unlock.className='next-unlock';unlock.innerHTML=`<span>NEXT LEVEL REWARD</span><b>LV ${ms.next.level}</b><em>${ms.next.name} · ${U.fmtCoins(ms.next.coins)} COINS</em>`}
    else{unlock.className='next-unlock complete';unlock.innerHTML='<span>FORTUNE JOURNEY</span><b>MASTERED</b><em>All milestone rewards claimed</em>'}
  }
  renderMomentum();renderRefill();
}
function openDaily(){renderDaily();if(DF.analytics)DF.analytics.track('daily_view',{}, {network:false});U.openModal('dailyModal')}
function openMissions(){renderMissions();if(DF.analytics)DF.analytics.track('quests_view',{}, {network:false});U.openModal('missionsModal')}
function bind(){
  if(booted)return;booted=true;
  const db=$('dailyBtn'),qb=$('missionBtn'),nu=$('nextUnlock'),claim=$('dailyClaimBtn'),mc=$('momentumCard');
  if(db)db.addEventListener('click',openDaily);if(qb)qb.addEventListener('click',openMissions);if(nu)nu.addEventListener('click',openMissions);if(claim)claim.addEventListener('click',claimDaily);if(mc)mc.addEventListener('click',openMomentumTarget);
}
function checkDateRollover(){const t=todayKey();if(t!==lastKnownDate){lastKnownDate=t;ensureMissions();syncHud();renderDaily();if($('missionsModal')&&$('missionsModal').classList.contains('show'))renderMissions()}}
function boot(){
  ensureState();ensureMissions();lastKnownDate=todayKey();bind();syncHud();renderDaily();renderMissions();

  setInterval(()=>{checkDateRollover();renderRefill()},60000);
}
function setXpHandler(fn){xpHandler=typeof fn==='function'?fn:null}
DF.retention={boot,event,syncHud,refillStatus,renderRefill,claimRefill,afterManualSpin,renderDaily,renderMissions,renderMomentum,momentumState,rescueLowBalance,claimDaily,claimMission,claimMissionChest,claimLevelReward,onLevelChange,setXpHandler,todayKey,dailyStatus,ensureMissions,openDaily,openMissions};
})();

