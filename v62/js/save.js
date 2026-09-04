/* Dragon Fortune Deluxe v6.0 — save system, v5→v6 migration, throttled writes */
(function(){
'use strict';
const KEY='dfd_v6';
const PREV='dfd_v5';
const LEGACY='dfd_';
function defaults(){
  return {
    v:6,
    coins:10000, betIdx:1, level:1, xp:0,
    jp:{grand:1000, major:120, minor:30, mini:10},
    dragon:{power:0, ready:false, activations:0},
    onboarding:{version:1,phase:'welcome',complete:false,welcomeClaimed:false,tutorialComplete:false,skipped:false},
    retention:{
      daily:{lastClaimDate:null,streak:0,totalClaims:0},
      missions:{date:null,items:[],chestClaimed:false},
      levelRewards:{claimed:{}}
    },
    settings:{volume:0.7, muted:false, haptics:true, turbo:false, reduceMotion:false},
    stats:{spins:0,totalWon:0,biggestWin:0,bonuses:0,freespins:0,jackpots:0,dragonAwakenings:0},
    ach:{}
  };
}
function safeGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function safeSet(k,v){try{localStorage.setItem(k,v);return true}catch(e){return false}}
function safeDel(k){try{localStorage.removeItem(k)}catch(e){}}
function merge(raw,existingV6=false){
  const d=defaults(), s=raw&&typeof raw==='object'?raw:{};
  const out=Object.assign(d,s,{v:6});
  out.settings=Object.assign(d.settings,s.settings||{});
  out.stats=Object.assign(d.stats,s.stats||{});
  out.jp=Object.assign(d.jp,s.jp||{});
  /* Surgery 04: preserve sensible progressive progress, but normalize old v5/v6.03 values into the new profile. */
  const base={grand:1000,major:120,minor:30,mini:10},cap={grand:1200,major:150,minor:36,mini:12};
  for(const k of Object.keys(base)){const v=Number(out.jp[k]);out.jp[k]=Math.min(cap[k],Math.max(base[k],Number.isFinite(v)?v:base[k]));}
  out.dragon=Object.assign(d.dragon,s.dragon||{});
  const hadOnboarding=!!(s.onboarding&&typeof s.onboarding==='object');
  out.onboarding=Object.assign(d.onboarding,s.onboarding||{});
  out.retention=Object.assign(d.retention,s.retention||{});
  out.retention.daily=Object.assign(d.retention.daily,(s.retention&&s.retention.daily)||{});
  out.retention.missions=Object.assign(d.retention.missions,(s.retention&&s.retention.missions)||{});
  out.retention.missions.items=Array.isArray(out.retention.missions.items)?out.retention.missions.items:[];
  out.retention.levelRewards=Object.assign(d.retention.levelRewards,(s.retention&&s.retention.levelRewards)||{});
  out.retention.levelRewards.claimed=Object.assign({},(s.retention&&s.retention.levelRewards&&s.retention.levelRewards.claimed)||{});
  out.ach=s.ach||{};
  /* Stability 07.1: normalize persisted numeric/settings fields so corrupt or stale storage cannot poison runtime math/UI. */
  out.coins=Math.max(0,Number(out.coins)||0);
  out.betIdx=Math.trunc(Number(out.betIdx));if(!(out.betIdx>=0&&out.betIdx<6))out.betIdx=1;
  out.level=Math.max(1,Math.trunc(Number(out.level)||1));
  out.xp=Math.max(0,Number(out.xp)||0);
  for(const k of ['spins','totalWon','biggestWin','bonuses','freespins','jackpots','dragonAwakenings'])out.stats[k]=Math.max(0,Number(out.stats[k])||0);
  out.settings.volume=Math.max(0,Math.min(1,Number(out.settings.volume)));if(!Number.isFinite(out.settings.volume))out.settings.volume=.7;
  for(const k of ['muted','haptics','turbo','reduceMotion'])out.settings[k]=!!out.settings[k];
  out.dragon.power=Math.max(0,Math.min(100,Number(out.dragon.power)||0));
  out.dragon.activations=Math.max(0,Math.trunc(Number(out.dragon.activations)||0));
  out.dragon.ready=!!out.dragon.ready||out.dragon.power>=100;
  /* Existing v6 players should never be forced through a first-run tutorial after updating. */
  if(!hadOnboarding){
    const progressed=(Number(out.stats.spins)||0)>0||out.level>1||Object.keys(out.ach||{}).length>0||Number(out.retention.daily.totalClaims||0)>0;
    if(existingV6||progressed){out.onboarding.complete=true;out.onboarding.phase='complete';out.onboarding.welcomeClaimed=true;out.onboarding.tutorialComplete=true;}
  }
  if(out.onboarding.complete)out.onboarding.phase='complete';
  return out;
}
function parseKey(k){const raw=safeGet(k);if(!raw)return null;try{return JSON.parse(raw)}catch(e){return null}}
function migrateLegacy(){
  const s=defaults();
  const g=k=>{const v=safeGet(LEGACY+k);if(v===null)return undefined;try{return JSON.parse(v)}catch(e){return undefined}};
  const coins=g('coins'),betIdx=g('betIdx'),level=g('level'),xp=g('xp'),jp=g('jp'),muted=g('muted');
  if(coins!==undefined)s.coins=coins;if(betIdx!==undefined)s.betIdx=betIdx;if(level!==undefined)s.level=level;if(xp!==undefined)s.xp=xp;
  if(jp&&typeof jp==='object'&&jp.grand<=3000)s.jp=jp;if(muted!==undefined)s.settings.muted=!!muted;
  ['coins','betIdx','level','xp','jp','muted'].forEach(k=>safeDel(LEGACY+k));
  return s;
}
function load(){
  const current=parseKey(KEY);if(current)return merge(current,true);
  const prev=parseKey(PREV);if(prev){const migrated=merge(prev,false);safeSet(KEY,JSON.stringify(migrated));return migrated;}
  const fresh=merge(migrateLegacy(),false);safeSet(KEY,JSON.stringify(fresh));return fresh;
}
const S=load();let dirty=false,timer=null;
function flush(){if(timer){clearTimeout(timer);timer=null}if(!dirty)return;dirty=false;safeSet(KEY,JSON.stringify(S))}
function save(){dirty=true;if(!timer)timer=setTimeout(flush,400)}
function reset(){const d=defaults();Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,d);dirty=true;flush()}
addEventListener('visibilitychange',()=>{if(document.hidden)flush()});addEventListener('pagehide',flush);addEventListener('beforeunload',flush);
DF.state=S;DF.save=save;DF.saveFlush=flush;DF.saveReset=reset;
})();
