/* Dragon Hold & Spin — Surgery 04 pacing + balanced payout curve */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio;

function rollCoinValue(){
  const r=Math.random(), P=C.JP_TIER_P;
  if(r<P.grand) return{tier:'grand'};
  if(r<P.grand+P.major) return{tier:'major'};
  if(r<P.grand+P.major+P.minor) return{tier:'minor'};
  if(r<P.grand+P.major+P.minor+P.mini) return{tier:'mini'};
  const d=C.BONUS_COIN_DIST;
  return{mult:d[Math.floor(Math.random()*d.length)]};
}
function coinHTML(v){
  if(v.tier)return `<div class="hcoin tier ${v.tier}">${v.tier.toUpperCase()}</div>`;
  return `<div class="hcoin">${U.fmt(v.mult*U.bet())}</div>`;
}

function runBonus(seedCount){
  if(DF.analytics)DF.analytics.track('hold_spin_start',{seed_coins:seedCount});
  return new Promise(res=>{
    const stage=U.$('bonusStage'),gridEl=U.$('hnsGrid'),btn=U.$('hnsSpin');
    const cells=Array(15).fill(null);
    let placed=0;
    while(placed<Math.min(seedCount,15)){
      const i=Math.floor(Math.random()*15);
      if(!cells[i]){cells[i]=rollCoinValue();placed++}
    }
    let respins=3, busy=false, finished=false, lastCellRoared=false;
    const currentTotal=()=>cells.reduce((s,v)=>{
      if(!v)return s;
      if(v.tier)return s+Math.round(St.jp[v.tier]*U.bet());
      return s+v.mult*U.bet();
    },0);
    const meters=()=>{
      const locked=cells.filter(Boolean).length, remaining=15-locked;
      U.$('hnsSpins').textContent=respins;
      U.$('hnsLocked').textContent=locked;
      U.$('hnsTotal').textContent=U.fmtM(currentTotal());
      btn.textContent='SPIN · '+respins;
      stage.classList.toggle('dragon-pressure',remaining<=2);
      stage.classList.toggle('last-cell',remaining===1);
      if(remaining===1&&!lastCellRoared){
        lastCellRoared=true;
        if(A.dragonRoar)A.dragonRoar();
        if(DF.fx.dragonAwaken)DF.fx.dragonAwaken(22);
        A.haptic([35,45,65]);
      }
    };
    const draw=()=>{
      gridEl.innerHTML=cells.map(v=>
        `<div class="hns-cell ${v?'locked':''}">${v?coinHTML(v):''}</div>`).join('');
      meters();
    };
    const finish=()=>{
      if(finished)return;finished=true;
      btn.disabled=true;btn.textContent='COLLECT';
      const full=cells.every(Boolean);
      let total=currentTotal();
      if(full){total+=Math.round(St.jp.grand*U.bet());U.toast('FULL BOARD — DRAGON GRAND!');DF.ach.check('full_board');if(A.dragonRoar)A.dragonRoar();if(DF.fx.dragonAwaken)DF.fx.dragonAwaken(90)}
      const claimed=new Set(cells.filter(v=>v&&v.tier).map(v=>v.tier));
      if(full)claimed.add('grand');
      if(claimed.size){St.stats.jackpots+=claimed.size;DF.ach.check('jackpot')}
      claimed.forEach(t=>St.jp[t]=C.JP_BASE[t]);
      DF.fx.burst(full||claimed.size?82:56);A.haptic(full||claimed.size?[80,60,80,60,140]:[45,40,65]);
      setTimeout(async()=>{
        stage.classList.remove('show','dragon-pressure','last-cell');
        St.coins+=total;
        St.stats.totalWon+=total;
        if(total>St.stats.biggestWin)St.stats.biggestWin=total;
        DF.save();U.ui();DF.ach.check('balance');
        const jackpotHit=full||claimed.size>0;
        if(DF.analytics){DF.analytics.track('hold_spin_end',{total_win:total,full_board:full,jackpot_tiers:claimed.size,locked_cells:cells.filter(Boolean).length});if(jackpotHit)DF.analytics.track('jackpot_hit',{full_board:full,jackpot_tiers:claimed.size,total_win:total});}
        await U.showWinTier(jackpotHit?'jackpot':'bonus',total,full?'GRAND JACKPOT':jackpotHit?'JACKPOT WIN':'BONUS WIN');
        btn.onclick=null;
        res(total);
      },1700);
    };
    btn.onclick=()=>{
      if(busy||finished)return;
      busy=true;btn.disabled=true;
      A.leverSnd();A.sweep(200,90,.6,'sawtooth',.05);A.haptic(25);
      const empties=[];
      cells.forEach((v,i)=>{if(!v)empties.push(i)});
      const cellEls=[...gridEl.children];
      /* Phase 1 — every empty cell starts spinning together */
      empties.forEach(i=>{
        cellEls[i].className='hns-cell rolling';
        cellEls[i].innerHTML='<div class="rollcoin"></div>';
      });
      const outcome=empties.map(()=>Math.random()<C.BONUS_FILL?rollCoinValue():null);
      let landed=0;

      const turbo=St.settings.turbo;
      const pressure=empties.length<=2;
      /* Surgery 04: ordinary respins resolve faster; the last two spaces deliberately slow down. */
      const HOLD  = turbo?(pressure?360:250):(pressure?820:620);
      const STEP  = turbo?(pressure?145:82):(pressure?255:185);
      const LEAD  = turbo?(pressure?95:58):(pressure?185:135);
      const PAUSE = turbo?(pressure?420:250):(pressure?820:500);

      /* running "spin" hum while coins are in motion */
      const totalRun = HOLD + empties.length*STEP;
      let humAt=0;
      while(humAt<totalRun-120){A.tone(320+Math.random()*60,.08,'sawtooth',.015,humAt/1000);humAt+=140;}

      function resolveCell(i,v,k){
        const el=cellEls[i];
        A.tone(760+k*38,.06,'square',.045);
        if(v){
          cells[i]=v;landed++;
          el.className='hns-cell locked';
          el.innerHTML=coinHTML(v);
          /* satisfying "thunk" on a landed coin */
          A.coinClink(0,.13);A.tone(523,.18,'triangle',.11);A.tone(784,.18,'triangle',.08,.05);
          A.tone(1047,.2,'triangle',.06,.09);A.haptic([25,20,35]);
          const rc=el.getBoundingClientRect();
          DF.fx.burst(16,rc.left+rc.width/2,rc.top+rc.height/2);
          U.$('hnsLocked').textContent=cells.filter(Boolean).length;
          U.$('hnsTotal').textContent=U.fmtM(currentTotal());
        }else{
          const rc=el.firstChild;
          if(rc)rc.classList.add('miss');        /* spins down and fades, no flicker */
          A.tone(180,.16,'sine',.05);
          setTimeout(()=>{if(!cells[i]){el.className='hns-cell';el.innerHTML=''}},480);
        }
      }

      empties.forEach((i,k)=>{
        const stopAt=HOLD+k*STEP;
        /* begin the slow-down beat just before this coin stops */
        setTimeout(()=>{const rc=cellEls[i].firstChild;
          if(rc&&rc.classList.contains('rollcoin'))rc.classList.add('slowing');},stopAt-LEAD);
        setTimeout(()=>resolveCell(i,outcome[k],k),stopAt);
      });

      setTimeout(()=>{
        respins = landed>0 ? 3 : respins-1;
        meters();
        if(landed>0){
          U.toast(landed+' coin'+(landed>1?'s':'')+' locked — respins reset to 3!');
          A.riser(.7);
        }
        if(respins<=0||cells.every(Boolean)){finish();return}
        busy=false;btn.disabled=false;
      }, HOLD+empties.length*STEP+PAUSE);
    };
    busy=false;btn.disabled=false;
    stage.classList.remove('dragon-pressure','last-cell');stage.classList.add('show');(A.bonusTrigger?A.bonusTrigger():A.riser(.9));A.haptic([40,50,40]);draw();
  });
}
DF.bonus={runBonus};
})();
