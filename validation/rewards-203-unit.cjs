const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=require('node:path').resolve(__dirname,'..')+'/';
let tests=0;
function runtime(initial, initialTime=Date.UTC(2027,0,1,18), failWrite=false){
  const store=new Map(initial||[]),elements=new Map(),open=new Set();
  let writesFail=failWrite, now=initialTime, busy=false, toast=[];
  class TestDate extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
  function elem(id){
    if(!elements.has(id))elements.set(id,{id,innerHTML:'',textContent:'',disabled:false,style:{},dataset:{},classList:{contains:c=>open.has(id)&&c==='show',toggle(){},remove(){},add(){}},querySelector:s=>elem(id+s),querySelectorAll:()=>[],addEventListener(){}});
    return elements.get(id);
  }
  let hidden=false;
  const ctx=vm.createContext({console,Date:TestDate,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(writesFail)throw Error('write');store.set(k,v)}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,addEventListener(){},document:{get hidden(){return hidden},querySelector:()=>open.size?{}:null},window:null});
  ctx.window=ctx;
  function run(p){vm.runInContext(fs.readFileSync(root+p,'utf8'),ctx,{filename:p})}
  run('js/config.js');ctx.DF=ctx.window.DF;run('js/save.js');
  Object.assign(ctx.DF,{ui:{$:elem,ui(){},fmtCoins:v=>String(v),fmt:v=>String(v),toast:v=>toast.push(v),openModal:id=>open.add(id),closeModal:id=>open.delete(id),setStatus(){},showWinTier:async()=>{}},ach:{check(){}},audio:{click(){},winTune(){},haptic(){},levelTune(){},jackpotTune(){}},fx:{burst(){}},isSpinBusy:()=>busy});
  run('js/retention.js');run('js/monetize.js');ctx.DF.retention.boot();ctx.DF.store.render();
  return{ctx,DF:ctx.DF,open,elem,store,toast,advance:ms=>{now+=ms},setBusy:b=>busy=b,setHidden:b=>hidden=b,setFail:b=>writesFail=b};
}
function pass(name,fn){fn();tests++;console.log('PASS',name)}
let r=runtime();const S=r.DF.state,ret=r.DF.retention;
pass('fresh state and free-only reward hub',()=>{assert.equal(S.coins,10000);assert.equal(ret.refillStatus().ready,true);assert.match(r.elem('storeBody').innerHTML,/refillClaimBtn/);assert.doesNotMatch(r.elem('storeBody').innerHTML,/SOON|buy-btn/);assert.equal(r.elem('refillClaimBtn').disabled,false)});
pass('grant exactly 1500 and no changes to stats, XP, Dragon or jackpots',()=>{const before=JSON.stringify([S.xp,S.stats,S.dragon,S.jp,S.level]);assert.equal(ret.claimRefill(),true);assert.equal(S.coins,11500);assert.equal(JSON.stringify([S.xp,S.stats,S.dragon,S.jp,S.level]),before);assert.equal(ret.claimRefill(),false);assert.equal(S.coins,11500);});
pass('persist cooldown and balance through reload',()=>{const rr=runtime(r.store);assert.equal(rr.DF.state.coins,11500);assert.equal(rr.DF.retention.refillStatus().ready,false);assert.equal(rr.DF.retention.claimRefill(),false)});
pass('3-hour boundary and backward clock',()=>{const last=S.retention.refill.lastClaimAt,ms=r.DF.CFG.RETENTION.refill.intervalMs;assert.equal(ret.refillStatus(last-1).ready,false);assert.equal(ret.refillStatus(last+ms-1).ready,false);assert.equal(ret.refillStatus(last+ms).ready,true);r.advance(ms);assert.equal(ret.claimRefill(),true);assert.equal(S.coins,13000)});
pass('cannot claim during live spin or resumable bonus',()=>{r.advance(3*3600000);r.setBusy(true);assert.equal(ret.claimRefill(),false);r.setBusy(false);S.treasureRound={};assert.equal(ret.claimRefill(),false);delete S.treasureRound;assert.equal(S.coins,13000)});
pass('write failure does not grant or consume the cooldown',()=>{r.DF.saveFlush();const last=S.retention.refill.lastClaimAt;r.setFail(true);assert.equal(ret.claimRefill(),false);assert.equal(S.coins,13000);assert.equal(S.retention.refill.lastClaimAt,last);r.setFail(false);assert.equal(ret.claimRefill(),true);assert.equal(S.coins,14500)});
pass('once-daily optional prompt only after three manual spins, deferred behind other modal',()=>{assert.equal(ret.afterManualSpin(),false);assert.equal(ret.afterManualSpin(),false);r.open.add('settingsModal');assert.equal(ret.afterManualSpin(),false);r.open.clear();assert.equal(ret.afterManualSpin(),true);assert.equal(r.open.has('dailyModal'),true);r.open.clear();assert.equal(ret.afterManualSpin(),false);const rr=runtime(r.store,r.ctx.Date.now());assert.equal(rr.DF.retention.afterManualSpin(),false);assert.equal(rr.DF.retention.afterManualSpin(),false);assert.equal(rr.DF.retention.afterManualSpin(),false)});
pass('dismissible daily reminder is available on new day and suppressed in background',()=>{r.advance(24*3600000);r.setHidden(true);for(let i=0;i<3;i++)assert.equal(ret.afterManualSpin(),false);r.setHidden(false);assert.equal(ret.afterManualSpin(),true);r.open.clear()});
pass('old save migration: exact balance, achievements, XP, level, audio, and pending bonus intact',()=>{const old={v:6,coins:1234.567,level:3,xp:88,stats:{spins:200},settings:{muted:true,volume:.4},ach:{first_spin:123},onboarding:{complete:true,welcomeClaimed:true},retention:{daily:{lastClaimDate:'2026-12-31',totalClaims:4}},treasureRound:{bet:10,cells:[{mult:.25}]}};const rr=runtime([['dfd_v6',JSON.stringify(old)]]);const state=rr.DF.state;assert.equal(state.coins,old.coins);assert.equal(state.xp,88);assert.equal(state.level,3);assert.equal(state.stats.spins,200);assert.equal(state.settings.muted,true);assert.equal(state.settings.volume,.4);assert.equal(state.ach.first_spin,123);assert.equal(state.retention.daily.totalClaims,4);assert.equal(JSON.stringify(state.treasureRound),JSON.stringify(old.treasureRound));assert.equal(state.retention.refill.lastClaimAt,null)});
pass('zero balance fallback opens actual free rewards hub when no other rewards available',()=>{const rr=runtime();rr.DF.state.coins=0;rr.DF.state.retention.daily.lastClaimDate=rr.DF.retention.todayKey();rr.DF.retention.ensureMissions();rr.open.clear();assert.equal(rr.DF.retention.rescueLowBalance(),true);assert.equal(rr.open.has('storeModal'),true);assert.equal(rr.DF.retention.claimRefill(),true);assert.equal(rr.DF.state.coins,1500)});
pass('changed cache URLs align with index and every local precache path exists',()=>{const index=fs.readFileSync(root+'index.html','utf8'),sw=fs.readFileSync(root+'sw.js','utf8');for(const m of index.matchAll(/(?:src|href)="([^"]+\?v=2\.0\.3-rc1)"/g)){assert.ok(sw.includes(m[1]),m[1])}for(const m of sw.matchAll(/^\s*'\.\/([^']*)',?$/gm)){const p=m[1].split('?')[0];assert.ok(fs.existsSync(root+p),p)}});
console.log(tests+' focused tests passed (VM with mocked DOM/storage; not device/browser QA).');
