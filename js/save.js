/* Dragon Fortune Deluxe: v7 development — backward-compatible v6 save hardening */
(function(){
'use strict';
const KEY='dfd_v6';
const PREV='dfd_v5';
const BACKUP='dfd_v6_backup';
const LEGACY='dfd_';
function defaults(){
  return {
    v:6,
    coins:10000, betIdx:1, level:1, xp:0,
    jp:{grand:1000, major:120, minor:30, mini:10},
    dragon:{power:0, ready:false, activations:0},
    onboarding:{version:1,phase:'welcome',complete:false,welcomeClaimed:false,tutorialComplete:false,skipped:false},
    retention:{
      daily:{lastClaimDate:null,streak:0,totalClaims:0,lastPromptDate:null},
      refill:{lastClaimAt:null},
      missions:{date:null,items:[],chestClaimed:false},
      levelRewards:{claimed:{}}
    },
    settings:{volume:0.7, musicEnabled:false, musicVolume:0.35, muted:false, haptics:true, turbo:false, reduceMotion:false},
    stats:{spins:0,totalWon:0,biggestWin:0,bonuses:0,freespins:0,jackpots:0,dragonAwakenings:0},
    ach:{}
  };
}
let readFailed=false;
function safeGet(k){try{return localStorage.getItem(k)}catch(e){readFailed=true;return null}}
function safeSet(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
const isRecord=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const record=x=>isRecord(x)?x:{};
const finite=(value,fallback)=>{if(value===null||value===''||typeof value==='boolean')return fallback;const n=Number(value);return Number.isFinite(n)?n:fallback;};
function merge(raw,existingV6=false){
  const d=defaults(), s=record(raw);
  const out=Object.assign({},d,s,{v:6});
  out.settings=Object.assign({},d.settings,record(s.settings));
  out.stats=Object.assign({},d.stats,record(s.stats));
  out.jp=Object.assign({},d.jp,record(s.jp));
  /* Surgery 04: preserve sensible progressive progress, but normalize old v5/v6.03 values into the new profile. */
  const base={grand:1000,major:120,minor:30,mini:10},cap={grand:1200,major:150,minor:36,mini:12};
  for(const k of Object.keys(base)){const v=Number(out.jp[k]);out.jp[k]=Math.min(cap[k],Math.max(base[k],Number.isFinite(v)?v:base[k]));}
  out.dragon=Object.assign({},d.dragon,record(s.dragon));
  const hadOnboarding=isRecord(s.onboarding);
  out.onboarding=Object.assign({},d.onboarding,record(s.onboarding));
  out.retention=Object.assign({},d.retention,record(s.retention));
  out.retention.daily=Object.assign({},d.retention.daily,record(record(s.retention).daily));
  out.retention.refill=Object.assign({},d.retention.refill,record(record(s.retention).refill));
  const refillTime=out.retention.refill.lastClaimAt;
  out.retention.refill.lastClaimAt=typeof refillTime==='number'&&Number.isFinite(refillTime)&&refillTime>=0?refillTime:null;
  out.retention.missions=Object.assign({},d.retention.missions,record(record(s.retention).missions));
  out.retention.missions.items=Array.isArray(out.retention.missions.items)?out.retention.missions.items:[];
  out.retention.levelRewards=Object.assign({},d.retention.levelRewards,record(record(s.retention).levelRewards));
  out.retention.levelRewards.claimed=Object.assign({},record(out.retention.levelRewards.claimed));
  out.ach=record(s.ach);
  /* Stability 07.1: normalize persisted numeric/settings fields so corrupt or stale storage cannot poison runtime math/UI. */
  out.coins=Math.max(0,finite(out.coins,0));
  out.betIdx=Math.trunc(finite(out.betIdx,1));if(!(out.betIdx>=0&&out.betIdx<6))out.betIdx=1;
  out.level=Math.max(1,Math.trunc(finite(out.level,1)));
  out.xp=Math.max(0,finite(out.xp,0));
  for(const k of ['spins','totalWon','biggestWin','bonuses','freespins','jackpots','dragonAwakenings'])out.stats[k]=Math.max(0,finite(out.stats[k],0));
  out.settings.volume=Math.max(0,Math.min(1,finite(out.settings.volume,.7)));if(!Number.isFinite(out.settings.volume))out.settings.volume=.7;
  out.settings.musicEnabled=out.settings.musicEnabled===true;
  out.settings.musicVolume=Math.max(0,Math.min(1,finite(out.settings.musicVolume,.35)));
  for(const k of ['muted','haptics','turbo','reduceMotion'])out.settings[k]=!!out.settings[k];
  out.dragon.power=Math.max(0,Math.min(100,finite(out.dragon.power,0)));
  out.dragon.activations=Math.max(0,Math.trunc(finite(out.dragon.activations,0)));
  out.dragon.ready=!!out.dragon.ready||out.dragon.power>=100;
  /* Existing v6 players should never be forced through a first-run tutorial after updating. */
  if(!hadOnboarding){
    const progressed=(Number(out.stats.spins)||0)>0||out.level>1||Object.keys(out.ach||{}).length>0||Number(out.retention.daily.totalClaims||0)>0;
    if(existingV6||progressed){out.onboarding.complete=true;out.onboarding.phase='complete';out.onboarding.welcomeClaimed=true;out.onboarding.tutorialComplete=true;}
  }
  if(out.onboarding.complete)out.onboarding.phase='complete';
  return out;
}
// Distinguish missing saves from damaged saves; zero is a valid balance.
const presentKeys=new Set();
function validCoins(v){
  return (typeof v==='number'||(typeof v==='string'&&v.trim()!==''))&&Number.isFinite(Number(v))&&Number(v)>=0;
}
function parseKey(k){
  const raw=safeGet(k);if(raw===null)return null;presentKeys.add(k);
  try{const value=JSON.parse(raw);return isRecord(value)&&Object.prototype.hasOwnProperty.call(value,'coins')&&validCoins(value.coins)?value:null;}catch(e){return null}
}
let legacyDamaged=false;
function migrateLegacy(){
  const s=defaults();
  const g=k=>{const v=safeGet(LEGACY+k);if(v===null)return undefined;try{return JSON.parse(v)}catch(e){legacyDamaged=true;return undefined}};
  const coins=g('coins'),betIdx=g('betIdx'),level=g('level'),xp=g('xp'),jp=g('jp'),muted=g('muted');
  if(coins!==undefined&&!validCoins(coins))legacyDamaged=true;
  if(validCoins(coins)||Number(level)>1||Number(xp)>0){
    s.onboarding.complete=true;s.onboarding.phase='complete';s.onboarding.welcomeClaimed=true;s.onboarding.tutorialComplete=true;
  }
  if(coins!==undefined)s.coins=coins;if(betIdx!==undefined)s.betIdx=betIdx;if(level!==undefined)s.level=level;if(xp!==undefined)s.xp=xp;
  if(jp&&typeof jp==='object'&&jp.grand<=3000)s.jp=jp;if(muted!==undefined)s.settings.muted=!!muted;
  // Keep legacy keys intact so a failed migration never destroys the source data.
  return s;
}
// Keep the v6 key and schema for compatibility with existing installations.
let storageBlocked=false, startupNeedsSave=false, recoveryError=null;
function load(){
  const current=parseKey(KEY);
  if(current)return merge(current,true);
  const backup=parseKey(BACKUP);
  if(backup){
    storageBlocked=readFailed;
    // Preserve the damaged payload for potential manual recovery before replacing it.
    if(presentKeys.has(KEY)&&!readFailed){
      const damaged=safeGet(KEY);
      if(readFailed||damaged===null||!safeSet('dfd_v6_recovery_raw',damaged)){storageBlocked=true;recoveryError='recovery-copy-failed';}
    }
    startupNeedsSave=!storageBlocked;return merge(backup,true);
  }
  // A previous-version save may be stale. Never silently replace a newer damaged save with it.
  if(presentKeys.has(KEY)||presentKeys.has(BACKUP)){storageBlocked=true;recoveryError='damaged-save-recovery-required';return defaults();}
  const prev=parseKey(PREV);
  if(prev){storageBlocked=readFailed;startupNeedsSave=!storageBlocked;return merge(prev,false);}
  if(presentKeys.has(PREV)){storageBlocked=true;recoveryError='damaged-save-recovery-required';return defaults();}
  const fresh=merge(migrateLegacy(),false);
  // A transient read error must not cause defaults to overwrite a user's save.
  storageBlocked=readFailed||legacyDamaged;
  if(legacyDamaged)recoveryError='damaged-save-recovery-required';
  startupNeedsSave=!storageBlocked;
  return fresh;
}
const S=load();
let dirty=startupNeedsSave,timer=null,retries=0,lastError=storageBlocked?(recoveryError||'read-failed-reload-required'):null;
function schedule(ms){
  if(timer===null)timer=setTimeout(()=>{timer=null;flush()},ms);
}
function flush(){
  if(timer!==null){clearTimeout(timer);timer=null}
  if(!dirty)return true;
  if(storageBlocked)return false;
  let payload;
  try{payload=JSON.stringify(S)}catch(e){lastError='serialize-failed';return false}
  if(!safeSet(KEY,payload)){
    lastError='write-failed';
    if(retries<3){retries++;schedule(2000*retries);}
    return false;
  }
  // Primary is committed before the redundant copy is written.
  dirty=false;retries=0;
  lastError=safeSet(BACKUP,payload)?null:'backup-write-failed';
  return true;
}
function save(){dirty=true;retries=0;schedule(400)}
function reset(){
  if(storageBlocked)return false;
  const d=defaults();
  Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,d);
  dirty=true;retries=0;return flush();
}
addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
addEventListener('pagehide',flush);
addEventListener('beforeunload',flush);
DF.state=S;DF.save=save;DF.saveFlush=flush;DF.saveReset=reset;
DF.saveStatus=()=>({dirty,blocked:storageBlocked,error:lastError});
if(dirty)flush();
else if(!storageBlocked&&parseKey(KEY)&&!readFailed){
  // Establish an immediate recovery copy even before the first gameplay event.
  if(!safeSet(BACKUP,JSON.stringify(S)))lastError='backup-write-failed';
}
})();

