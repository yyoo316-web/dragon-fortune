'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../js/save.js'),'utf8');
const K='dfd_v6',B='dfd_v6_backup',V5='dfd_v5';
const asJSON=x=>JSON.stringify(x);
function run(initial={},options={}){
  const db=new Map(Object.entries(initial)), timers=new Map(), listeners={};
  let seq=0, writes=0;
  const controls={failRead:options.failRead||(()=>false),failWrite:options.failWrite||(()=>false)};
  const ctx={DF:{},document:{hidden:false},localStorage:{
    getItem(k){if(controls.failRead(k))throw Error('unavailable');return db.get(k)??null},
    setItem(k,v){if(controls.failWrite(k))throw Error('quota');db.set(k,v);writes++},
  },addEventListener:(k,f)=>listeners[k]=f,setTimeout:(f,ms)=>{timers.set(++seq,{f,ms});return seq;},clearTimeout:i=>timers.delete(i)};
  vm.runInNewContext(source,ctx);
  return {df:ctx.DF,db,controls,timers,listeners,ctx,get writes(){return writes},tick(){const a=[...timers.entries()][0];if(a){timers.delete(a[0]);a[1].f();}}};
}
test('fresh installation retains defaults, writes primary and backup',()=>{const r=run();assert.equal(r.df.state.coins,10000);assert.equal(r.df.state.settings.haptics,true);assert.equal(r.df.state.onboarding.complete,false);assert.equal(r.db.get(K),r.db.get(B));});
test('v5 migration preserves balance level XP achievements and legacy source',()=>{const raw={coins:43210,level:7,xp:20,stats:{spins:50},settings:{muted:true},ach:{first_spin:1}};const r=run({[V5]:asJSON(raw)});const s=r.df.state;assert.equal(s.coins,43210);assert.equal(s.level,7);assert.equal(s.xp,20);assert.equal(s.ach.first_spin,1);assert.equal(s.settings.haptics,true);assert.equal(s.settings.muted,true);assert.equal(s.onboarding.complete,true);assert.equal(r.db.get(V5),asJSON(raw));});
test('v6 player progress, audio settings, mission rewards and dragon state preserve',()=>{const r=run({[K]:asJSON({coins:999,level:3,xp:12,settings:{muted:false,volume:.7,haptics:true,turbo:false,reduceMotion:true},stats:{spins:17},dragon:{power:23,ready:false,activations:1},retention:{daily:{lastClaimDate:'2026-12-20',streak:3,totalClaims:4},missions:{date:'2026-12-21',items:[{id:'test',progress:2}]},levelRewards:{claimed:{2:true}}},onboarding:{complete:true},ach:{first_spin:1}})});let s=r.df.state;assert.equal(s.coins,999);assert.equal(s.level,3);assert.equal(s.xp,12);assert.equal(s.settings.reduceMotion,true);assert.equal(s.dragon.power,23);assert.equal(s.retention.daily.streak,3);assert.equal(s.retention.missions.items[0].progress,2);assert.equal(s.retention.missions.chestClaimed,false);assert.equal(s.retention.levelRewards.claimed[2],true);assert.equal(s.onboarding.version,1);assert.equal(JSON.parse(r.db.get(B)).coins,999);});
test('partial nested records keep defaults',()=>{const {df}=run({[K]:asJSON({coins:1,settings:{muted:true},retention:{daily:{streak:2}}})});assert.equal(df.state.settings.haptics,true);assert.equal(df.state.settings.volume,.7);assert.equal(df.state.retention.daily.totalClaims,0);assert.equal(df.state.retention.missions.chestClaimed,false);});
test('invalid primary restores the backup before old v5',()=>{const r=run({[K]:'bad json',[B]:asJSON({coins:1234,level:9}),[V5]:asJSON({coins:7})});assert.equal(r.df.state.coins,1234);assert.equal(JSON.parse(r.db.get(K)).level,9);});
test('malformed primary structure restores backup',()=>{const r=run({[K]:'[]',[B]:asJSON({coins:567})});assert.equal(r.df.state.coins,567);});
test('legacy save keys retained after migration',()=>{const r=run({'dfd_coins':'432','dfd_level':'8'});assert.equal(r.df.state.coins,432);assert.equal(r.df.state.level,8);assert.equal(r.db.get('dfd_coins'),'432');});
test('transient write failure retains dirty state and retries',()=>{const r=run({[K]:asJSON({coins:92})});r.df.state.coins=777;r.controls.failWrite=k=>k===K;r.df.save();r.tick();assert.equal(r.df.saveStatus().dirty,true);assert.equal(JSON.parse(r.db.get(K)).coins,92);r.controls.failWrite=()=>false;r.tick();assert.equal(JSON.parse(r.db.get(K)).coins,777);assert.equal(r.df.saveStatus().dirty,false);assert.equal(r.db.get(K),r.db.get(B));});
test('read failure blocks all writes and does not overwrite existing data',()=>{const r=run({[K]:asJSON({coins:12345}),[B]:asJSON({coins:9})},{failRead:k=>k===K});assert.equal(r.df.saveStatus().blocked,true);r.df.state.coins=4;r.df.save();assert.equal(r.df.saveFlush(),false);assert.equal(JSON.parse(r.db.get(K)).coins,12345);assert.equal(r.writes,0);});
test('hidden document flushes pending save',()=>{const r=run();r.df.state.coins=123;r.df.save();r.ctx.document.hidden=true;r.listeners.visibilitychange();assert.equal(JSON.parse(r.db.get(K)).coins,123);});
test('explicit reset writes matching primary and backup',()=>{const r=run({[K]:asJSON({coins:123,level:9})});assert.equal(r.df.saveReset(),true);assert.equal(JSON.parse(r.db.get(K)).coins,10000);assert.equal(r.db.get(K),r.db.get(B));});
test('non-finite and malformed nested fields do not poison game state',()=>{const r=run({[K]:'{"coins":"Infinity","level":"Infinity","xp":"NaN","settings":[],"retention":{"missions":{"items":"invalid"}},"ach":[]}' });assert.equal(r.df.saveStatus().blocked,true);assert.equal(r.writes,0);assert.equal(r.df.saveReset(),false);});
test('existing v6 audio preferences are preserved and new music defaults to off',()=>{
  const r=run({[K]:asJSON({coins:23456,settings:{volume:.25,muted:true}})});
  assert.equal(r.df.state.coins,23456);assert.equal(r.df.state.settings.volume,.25);
  assert.equal(r.df.state.settings.muted,true);assert.equal(r.df.state.settings.musicEnabled,false);
  assert.equal(r.df.state.settings.musicVolume,.35);
});
test('music preferences survive reload, invalid values are sanitized',()=>{
  let r=run({[K]:asJSON({coins:4,settings:{musicEnabled:true,musicVolume:2}})});
  assert.equal(r.df.state.settings.musicEnabled,true);assert.equal(r.df.state.settings.musicVolume,1);
  r.df.state.settings.musicVolume=.15;r.df.save();r.df.saveFlush();
  r=run(Object.fromEntries(r.db));assert.equal(r.df.state.settings.musicVolume,.15);
  r=run({[K]:asJSON({coins:4,settings:{musicEnabled:'yes',musicVolume:null}})});
  assert.equal(r.df.state.settings.musicEnabled,false);assert.equal(r.df.state.settings.musicVolume,.35);
});
