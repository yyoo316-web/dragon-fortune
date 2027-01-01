'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'../..'), cfgContext={window:{}};
Object.defineProperty(cfgContext,'DF',{get:()=>cfgContext.window.DF});
vm.runInNewContext(fs.readFileSync(path.join(root,'js/config.js'),'utf8'),cfgContext);
const C=cfgContext.DF.CFG;
const js=fs.readFileSync(path.join(root,'js/bonus.js'),'utf8');
const model=vm.runInNewContext(js.slice(js.indexOf('function treasureRules'),js.indexOf('// src/treasure/bonus.js'))+'\ntreasureRules');
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function oldRound(seedCount,bet,jp,random){
 const cells=Array(15).fill(null),P=C.JP_TIER_P;
 function roll(){const r=random();if(r<P.grand)return {tier:'grand'};if(r<P.grand+P.major)return {tier:'major'};if(r<P.grand+P.major+P.minor)return {tier:'minor'};if(r<P.grand+P.major+P.minor+P.mini)return {tier:'mini'};const d=C.BONUS_COIN_DIST;return {mult:d[Math.floor(random()*d.length)]}}
 let placed=0;while(placed<Math.min(seedCount,15)){const i=Math.floor(random()*15);if(!cells[i]){cells[i]=roll();placed++}}
 let respins=3;
 const snapshots=[{cells:JSON.parse(JSON.stringify(cells)),left:respins}];
 while(respins>0&&!cells.every(Boolean)){
  const order=[];cells.forEach((v,i)=>{if(!v)order.push(i)});
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  const outcome=order.map(()=>random()<C.BONUS_FILL?roll():null);
  const hitAt=outcome.findIndex(Boolean);if(hitAt>-1&&hitAt!==outcome.length-1){const last=outcome.length-1;[outcome[hitAt],outcome[last]]=[outcome[last],outcome[hitAt]]}
  let landed=0;order.forEach((i,k)=>{if(outcome[k]){cells[i]=outcome[k];landed++}});respins=landed?3:respins-1;
  snapshots.push({cells:JSON.parse(JSON.stringify(cells)),left:respins});
 }
 const full=cells.every(Boolean),claimed=new Set(cells.filter(v=>v&&v.tier).map(v=>v.tier));
 let total=cells.reduce((s,v)=>!v?s:s+(v.tier?Math.round(jp[v.tier]*bet):v.mult*bet),0);
 if(full){total+=Math.round(jp.grand*bet);claimed.add('grand')}
 return {snapshots,total,full,claimed:[...claimed].sort()};
}
const plain=x=>JSON.parse(JSON.stringify(x));
test('5,000 seeded rounds exactly match former Android seed positions, respin outcomes, jackpot tiers and total payouts',()=>{
 for(let seed=1;seed<=5000;seed++){
  const count=4+seed%12,bet=C.BETS[seed%C.BETS.length],jp={...C.JP_BASE};
  const old=oldRound(count,bet,jp,rng(seed)),rules=model(C,rng(seed));
  let r=rules.start(count,bet,jp);
  assert.deepEqual(plain({cells:r.cells,left:r.left}),old.snapshots[0]);
  let i=1;
  while(!rules.score(r).done){r=rules.respin(r).next;assert.deepEqual(plain({cells:r.cells,left:r.left}),old.snapshots[i++])}
  assert.equal(i,old.snapshots.length);const score=rules.score(r);
  assert.equal(score.total,old.total);assert.equal(score.full,old.full);assert.deepEqual([...score.claimed].sort(),old.claimed);
 }
});
test('settlement retains exact totals and cannot double-credit',()=>{
 const rules=model(C,rng(123));let r=rules.start(15,C.BETS[2],C.JP_CAP);
 const state={treasureRound:r,coins:25,stats:{totalWon:20,biggestWin:3,jackpots:2},jp:{...C.JP_CAP}};
 const score=rules.score(r),total=score.total;
 assert.equal(rules.settle(state,r).total,total);assert.equal(state.coins,25+total);
 assert.equal(state.stats.totalWon,20+total);assert.equal(state.stats.biggestWin,total);assert.equal(state.stats.jackpots,2+score.claimed.size);
 assert.equal(state.jp.grand,C.JP_BASE.grand);assert.equal(rules.settle(state,r),null);assert.equal(state.coins,25+total);
});
