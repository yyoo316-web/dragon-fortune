'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const old=fs.readFileSync(path.join(__dirname,'source/js_save_js'),'utf8');
const newCode=fs.readFileSync(path.join(__dirname,process.argv[2]||'../js/save.js'),'utf8');
const K='dfd_v6',B='dfd_v6_backup',V5='dfd_v5';
const json=JSON.stringify,clone=x=>JSON.parse(json(x));
function run(code,initial={},failRead=()=>false,failWrite=()=>false){
  const db=new Map(Object.entries(initial)),events={};
  const ctx={DF:{},document:{hidden:false},localStorage:{
    getItem(k){if(failRead(k))throw Error('read');return db.get(k)??null},
    setItem(k,v){if(failWrite(k))throw Error("write");db.set(k,v)},removeItem(k){db.delete(k)}
  },addEventListener:(k,f)=>events[k]=f,setTimeout:()=>1,clearTimeout:()=>{}};
  vm.runInNewContext(code,ctx);return {df:ctx.DF,db,events};
}
const snapshot=r=>Object.fromEntries(r.db);
const compare=(actual,expected)=>assert.deepEqual(clone(actual),clone(expected));
let pass=0,fail=0;
function check(name,fn){try{fn();pass++;console.log('PASS '+name)}catch(e){fail++;console.log('FAIL '+name+' — '+e.message.split('\n')[0]);}}
for(let i=0;i<200;i++)check('v6 migration and reload profile '+(i+1),()=>{
  let a=run(old),s=a.df.state;
  Object.assign(s,{coins:[0,5,10000,43210,99999999,123.45][i%6],betIdx:i%6,level:1+i%55,xp:i*17});
  s.jp={grand:1000+i%201,major:120+i%31,minor:30+i%7,mini:10+i%3};
  s.dragon={power:i%101,ready:i%101===100,activations:i%8};
  s.onboarding={version:1,phase:i%4===0?'welcome':'complete',complete:i%4!==0,welcomeClaimed:i%4!==0,tutorialComplete:i%4!==0,skipped:i%7===0};
  s.retention={daily:{lastClaimDate:'2026-12-20',streak:i%8,totalClaims:i},missions:{date:'2026-12-21',items:[{id:'spin',progress:i%20,claimed:i%2===0}],chestClaimed:i%3===0},levelRewards:{claimed:{2:i%2===0,5:i%3===0}}};
  s.settings={volume:(i%11)/10,muted:i%2===0,haptics:i%3===0,turbo:i%4===0,reduceMotion:i%5===0};
  s.stats={spins:i*97,totalWon:i*223,biggestWin:i*13,bonuses:i%10,freespins:i%11,jackpots:i%4,dragonAwakenings:i%8};
  s.ach={first_spin:i%2!==0,bonus:i%3===0};s.extraFutureField={x:i};
  a.df.save();a.df.saveFlush();a=run(old,snapshot(a));
  const expected=clone(a.df.state);expected.settings.musicEnabled=false;expected.settings.musicVolume=.35;
  let b=run(newCode,snapshot(a));compare(b.df.state,expected);
  b.df.save();b.df.saveFlush();compare(run(newCode,snapshot(b)).df.state,expected);
  compare(run(old,snapshot(b)).df.state,expected);
});
check('new install',()=>{const r=run(newCode);assert.equal(r.df.state.coins,10000);assert.equal(r.df.state.onboarding.complete,false);});
check('v5 migration preserves fields and source',()=>{const raw={coins:456789,betIdx:5,level:8,xp:42,ach:{first_spin:1},settings:{volume:.2,muted:true},stats:{spins:334}};const r=run(newCode,{[V5]:json(raw)});for(const k of ['coins','betIdx','level','xp','ach'])compare(r.df.state[k],raw[k]);assert.equal(r.df.state.settings.volume,.2);assert.equal(r.df.state.settings.muted,true);assert.equal(r.df.state.onboarding.complete,true);assert.equal(r.db.get(V5),json(raw));});
check('v6 missing onboarding skips new-player tutorial',()=>{const r=run(newCode,{[K]:json({coins:10000,level:1})});assert.equal(r.df.state.onboarding.complete,true);});
check('legacy migration preserves values and raw keys',()=>{const data={dfd_coins:'4321',dfd_level:'6',dfd_xp:'33',dfd_betIdx:'3',dfd_muted:'true'};const r=run(newCode,data);assert.equal(r.df.state.coins,4321);assert.equal(r.df.state.level,6);assert.equal(r.df.state.xp,33);assert.equal(r.df.state.betIdx,3);assert.equal(r.df.state.settings.muted,true);for(const k of Object.keys(data))assert.equal(r.db.get(k),data[k]);});
check('progressed legacy migration does not reissue welcome',()=>{const r=run(newCode,{dfd_coins:'4321',dfd_level:'6',dfd_xp:'33'});assert.equal(r.df.state.onboarding.complete,true);assert.equal(r.df.state.onboarding.welcomeClaimed,true);});
check('malformed JSON restores backup',()=>{const r=run(newCode,{[K]:'{bad',[B]:json({coins:98765,level:12})});assert.equal(r.df.state.coins,98765);assert.equal(JSON.parse(r.db.get(K)).coins,98765);});
for(const invalid of [null,'oops','Infinity',true,-1,[],{}])check('invalid primary balance '+json(invalid)+' preserves backup',()=>{const r=run(newCode,{[K]:json({coins:invalid,level:7}),[B]:json({coins:98765,level:12})});assert.equal(r.df.state.coins,98765);assert.equal(JSON.parse(r.db.get(B)).coins,98765);});
check('unrecoverable invalid primary is not overwritten',()=>{const raw='{broken';const r=run(newCode,{[K]:raw});assert.equal(r.df.saveStatus().blocked,true);r.df.state.coins=1;r.df.save();assert.equal(r.df.saveFlush(),false);assert.equal(r.db.get(K),raw);});
check('read failure preserves stored data',()=>{const raw=json({coins:90001});const r=run(newCode,{[K]:raw},k=>k===K);r.df.save();assert.equal(r.df.saveFlush(),false);assert.equal(r.db.get(K),raw);});
check('numeric string zero is legitimate balance',()=>{const r=run(newCode,{[K]:json({coins:'0'}),[B]:json({coins:98765})});assert.equal(r.df.state.coins,0);});
check('numeric zero is legitimate balance',()=>{const r=run(newCode,{[K]:json({coins:0}),[B]:json({coins:98765})});assert.equal(r.df.state.coins,0);});
check('damaged primary raw payload is archived before recovery',()=>{const raw='{broken';const r=run(newCode,{[K]:raw,[B]:json({coins:900})});assert.equal(r.db.get('dfd_v6_recovery_raw'),raw);});
check('recovery archive failure blocks overwrite',()=>{const raw='{broken';const r=run(newCode,{[K]:raw,[B]:json({coins:900})},()=>false,k=>k==='dfd_v6_recovery_raw');assert.equal(r.df.saveStatus().blocked,true);assert.equal(r.db.get(K),raw);});
check('invalid v6 does not silently restore potentially stale v5',()=>{const raw='{broken';const r=run(newCode,{[K]:raw,[V5]:json({coins:900})});assert.equal(r.df.saveStatus().blocked,true);assert.equal(r.db.get(K),raw);});
check('damaged v5 does not create a fresh v6 save',()=>{const r=run(newCode,{[V5]:'bad'});assert.equal(r.df.saveStatus().blocked,true);assert.equal(r.db.has(K),false);});
check('damaged legacy balance blocks initialization',()=>{const r=run(newCode,{dfd_coins:'bad'});assert.equal(r.df.saveStatus().blocked,true);assert.equal(r.db.has(K),false);});
console.log('TOTAL '+(pass+fail)+' PASS '+pass+' FAIL '+fail);process.exitCode=fail?1:0;
