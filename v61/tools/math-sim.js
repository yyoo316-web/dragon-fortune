#!/usr/bin/env node
/* Dragon Fortune Deluxe — Surgery 04 deterministic math harness.
   Runs the production config without DOM. Progressive meters are held at reset values so the
   report is a stable baseline; in-game per-spin jackpot growth adds a small dynamic tail. */
'use strict';
global.window=global;global.DF={};
require('../js/config.js');
const C=DF.CFG;
const N=Math.max(10000,Number(process.argv[2]||500000));
let seed=(Number(process.argv[3]||0xD6A604)>>>0);
const JP=(process.argv[4]||'base').toLowerCase()==='caps'?C.JP_CAP:C.JP_BASE;
const JP_MODE=JP===C.JP_CAP?'CAPS':'BASE';
function rng(){seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const keys=C.KEYS,table=[];let totalWeight=0;
for(const k of keys){totalWeight+=C.WEIGHTS[k];table.push([totalWeight,k])}
function draw(){const x=rng()*totalWeight;for(const [u,k] of table)if(x<u)return k;return table[table.length-1][1]}
function grid(){return Array.from({length:C.REELS},()=>Array.from({length:C.ROWS},draw))}
function evaluate(g){
  const bet=10;let total=0;
  for(const line of C.LINES){
    const seq=line.map((row,r)=>g[r][row]);let key=seq[0];
    if(key==='WILD')key=seq.find(k=>k!=='WILD')||'DRAGON';
    if(!C.PAY[key])continue;
    let n=0;for(const k of seq){if(k===key||k==='WILD')n++;else break}
    if(n>=3)total+=C.PAY[key][n-3]*bet/10;
    else if(n===2&&C.PAIR_PAY&&C.PAIR_PAY[key])total+=C.PAIR_PAY[key]*bet;
  }
  let coins=0;for(const col of g)for(const k of col)if(k==='COIN')coins++;
  if(coins===3)total+=bet*C.THREE_COIN_PAY;
  else if(coins===2&&C.TWO_COIN_PAY)total+=bet*C.TWO_COIN_PAY;
  const fs=C.FS.reels.every(r=>g[r].includes(C.FS.symbol));
  return {line:Math.round(total),coins,fs};
}
function coinValue(){
  const x=rng(),P=C.JP_TIER_P;let u=P.grand;if(x<u)return JP.grand*10;
  u+=P.major;if(x<u)return JP.major*10;
  u+=P.minor;if(x<u)return JP.minor*10;
  u+=P.mini;if(x<u)return JP.mini*10;
  return C.BONUS_COIN_DIST[Math.floor(rng()*C.BONUS_COIN_DIST.length)]*10;
}
function bonus(seedCount){
  const cells=Array(15).fill(0);let placed=0;
  while(placed<Math.min(seedCount,15)){const i=Math.floor(rng()*15);if(!cells[i]){cells[i]=coinValue();placed++}}
  let respins=3;
  while(true){let landed=0;for(let i=0;i<15;i++)if(!cells[i]&&rng()<C.BONUS_FILL){cells[i]=coinValue();landed++}
    respins=landed?3:respins-1;if(respins<=0||cells.every(Boolean))break}
  let total=cells.reduce((a,b)=>a+b,0);if(cells.every(Boolean))total+=JP.grand*10;return total;
}
const eligible=new Set(C.DRAGON_POWER.eligible||[]);
let power=0,ready=false;
function dragonPlan(raw){
  if(!ready)return {g:raw,active:false};
  const pool=[];for(let r=1;r<C.REELS;r++)for(let w=0;w<C.ROWS;w++)if(eligible.has(raw[r][w]))pool.push([r,w]);
  if(!pool.length)return {g:raw,active:false};
  const [r,w]=pool[Math.floor(rng()*pool.length)],g=raw.map(c=>c.slice());g[r][w]='WILD';power=0;ready=false;return {g,active:true};
}
function charge(raw){let n=0;for(const col of raw)for(const k of col)if(k==='DRAGON')n++;power=Math.min(C.DRAGON_POWER.max,power+n*C.DRAGON_POWER.chargePerDragon);if(power>=C.DRAGON_POWER.max)ready=true}
function freePackage(){
  let remaining=C.FS.count,total=0,spins=0;
  while(remaining>0){remaining--;spins++;const g=grid(),e=evaluate(g);total+=e.line*C.FS.mult;if(e.coins>=C.BONUS_TRIGGER)total+=bonus(e.coins);if(e.fs)remaining+=C.FS.retrigger}
  return {total,spins};
}
const S={return:0,base:0,dragon:0,bonus:0,fs:0,hit:0,full:0,bonusTrig:0,fsTrig:0,dragonTrig:0,fsSpins:0};
const W={nice:0,big:0,mega:0,epic:0};
const B={'0x':0,'<1x':0,'1-2x':0,'2-5x':0,'5-10x':0,'10-25x':0,'25-60x':0,'60x+':0};
for(let i=0;i<N;i++){
  const raw=grid(),rawEval=evaluate(raw),dp=dragonPlan(raw),e=evaluate(dp.g);
  let b=0,f=0;if(e.coins>=C.BONUS_TRIGGER){b=bonus(e.coins);S.bonusTrig++}if(e.fs){const p=freePackage();f=p.total;S.fsSpins+=p.spins;S.fsTrig++}
  charge(raw);if(dp.active)S.dragonTrig++;
  const total=e.line+b+f;S.return+=total;S.base+=rawEval.line;S.dragon+=e.line-rawEval.line;S.bonus+=b;S.fs+=f;if(total>0)S.hit++;if(total>=10)S.full++;
  const F=C.WIN_FEEL;const xr=total/10;
  if(xr>=F.nice)W.nice++;if(xr>=F.big)W.big++;if(xr>=F.mega)W.mega++;if(xr>=F.epic)W.epic++;
  const x=total/10;if(x===0)B['0x']++;else if(x<1)B['<1x']++;else if(x<2)B['1-2x']++;else if(x<5)B['2-5x']++;else if(x<10)B['5-10x']++;else if(x<25)B['10-25x']++;else if(x<60)B['25-60x']++;else B['60x+']++;
}
const pct=x=>(x*100).toFixed(2)+'%';const per=x=>x?('1 in '+(N/x).toFixed(1)):'—';
console.log(`Dragon Fortune Deluxe ${C.VERSION} / ${C.MATH_PROFILE} / jackpots=${JP_MODE}`);
console.log(`Paid spins: ${N.toLocaleString()} | deterministic seed: ${seed>>>0}`);
console.log(`Baseline RTP: ${(S.return/N/10*100).toFixed(3)}%`);
console.log(`  Base reels: ${(S.base/N/10*100).toFixed(3)}% | Dragon uplift: ${(S.dragon/N/10*100).toFixed(3)}% | Hold & Spin: ${(S.bonus/N/10*100).toFixed(3)}% | Free Spins: ${(S.fs/N/10*100).toFixed(3)}%`);
console.log(`Any-credit hit: ${pct(S.hit/N)} | 1x+ return: ${pct(S.full/N)}`);
console.log(`Hold & Spin: ${pct(S.bonusTrig/N)} (${per(S.bonusTrig)}) | Free Spins: ${pct(S.fsTrig/N)} (${per(S.fsTrig)}) | Dragon Power: ${pct(S.dragonTrig/N)} (${per(S.dragonTrig)})`);
console.log(`Avg free spins per trigger: ${(S.fsSpins/Math.max(1,S.fsTrig)).toFixed(2)}`);
console.log(`Celebration tiers: NICE ${pct(W.nice/N)} | BIG ${pct(W.big/N)} | MEGA ${pct(W.mega/N)} | EPIC ${pct(W.epic/N)}`);
console.log('Payout curve per paid spin:');for(const [k,v] of Object.entries(B))console.log(`  ${k.padEnd(7)} ${pct(v/N)}`);
