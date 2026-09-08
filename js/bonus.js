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
  const art=C.IMG.coin;
  if(v.tier)return `<div class="hcoin tier ${v.tier}"><img src="${art}" alt="" draggable="false"><b>${v.tier.toUpperCase()}</b></div>`;
  return `<div class="hcoin"><img src="${art}" alt="" draggable="false"><b>${U.fmt(v.mult*U.bet())}</b></div>`;
}

const STRIP_N=8;
/* Each empty cell becomes its own little reel: coin / blank alternating, ending on the
   outcome that was already decided. Presentation only — the result never changes. */
function stripHTML(isHit){
  const art=C.IMG.coin;
  const face=`<div class="hs-item coin"><img src="${art}" alt="" draggable="false"></div>`;
  const blank='<div class="hs-item"></div>';
  let out='';
  for(let i=0;i<STRIP_N-1;i++)out+=(i%2===0?face:blank);
  return `<div class="hstrip">${out}${isHit?face:blank}</div>`;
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
      drawProgress();
      btn.textContent='SPIN · '+respins;
      stage.classList.toggle('dragon-pressure',remaining<=5);
      stage.classList.toggle('last-chance',respins===1&&!finished);
      stage.classList.toggle('last-cell',remaining===1);
      if(remaining===1&&!lastCellRoared){
        lastCellRoared=true;
        if(A.dragonRoar)A.dragonRoar();
        if(DF.fx.dragonAwaken)DF.fx.dragonAwaken(22);
        A.haptic([35,45,65]);
      }
    };
    const prog=document.createElement('div');
    prog.className='hns-progress';prog.innerHTML='<i></i><b></b>';
    if(!gridEl.previousElementSibling||!gridEl.previousElementSibling.classList.contains('hns-progress'))
      gridEl.parentNode.insertBefore(prog,gridEl);
    const drawProgress=()=>{
      const locked=cells.filter(Boolean).length,left=15-locked;
      prog.querySelector('i').style.width=(locked/15*100)+'%';
      prog.querySelector('b').textContent=left?left+' MORE FOR THE GRAND':'BOARD FULL';
      prog.classList.toggle('close',left<=5);
    };
    const draw=()=>{
      gridEl.innerHTML=cells.map(v=>
        `<div class="hns-cell ${v?'locked':''}">${v?coinHTML(v):''}</div>`).join('');
      meters();drawProgress();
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
      /* Presentation only: the set of outcomes is already decided, but the ORDER in which
         cells resolve is shuffled and a hit is held back for last, so the final cell decides
         the respin instead of the board resolving predictably left-to-right. */
      const order=empties.slice();
      for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
      const outcome=order.map(()=>Math.random()<C.BONUS_FILL?rollCoinValue():null);
      const hitAt=outcome.findIndex(Boolean);
      if(hitAt>-1&&hitAt!==outcome.length-1){
        const last=outcome.length-1;
        [outcome[hitAt],outcome[last]]=[outcome[last],outcome[hitAt]];
      }
      let landed=0;

      const turbo=St.settings.turbo;
      const pressure=empties.length<=2;
      /* Surgery 04: ordinary respins resolve faster; the last two spaces deliberately slow down. */
      const HOLD  = turbo?(pressure?360:250):(pressure?820:620);
      const STEP  = turbo?(pressure?145:82):(pressure?255:185);
      const PAUSE = turbo?(pressure?420:250):(pressure?820:500);

      const FINAL = turbo?(pressure?260:170):(pressure?900:660);
      const lastK = order.length-1;
      const stopOf = k => HOLD + k*STEP + (k===lastK?FINAL:0);
      const totalRun = stopOf(lastK);

      /* Phase 1 — every empty cell becomes a small vertical reel and starts scrolling */
      order.forEach((i,k)=>{
        const el=cellEls[i];
        el.className='hns-cell rolling';
        el.innerHTML=stripHTML(!!outcome[k]);
        const strip=el.firstChild;
        const dur=stopOf(k);
        requestAnimationFrame(()=>{
          strip.style.transition=`transform ${dur}ms cubic-bezier(.12,.72,.18,1)`;
          strip.style.transform=`translateY(-${(STRIP_N-1)/STRIP_N*100}%)`;
        });
      });

      /* running "spin" hum while coins are in motion */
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
          el.classList.remove('final-tease');
          const rc=el.getBoundingClientRect();
          DF.fx.burst(v.tier?52:16,rc.left+rc.width/2,rc.top+rc.height/2);
          if(v.tier){
            stage.classList.add('tier-flash');
            setTimeout(()=>stage.classList.remove('tier-flash'),620);
            if(A.dragonRoar)A.dragonRoar();
            A.haptic([60,50,60,50,90]);
          }
          /* Refresh every readout, not just the two counters: the Grand progress bar,
             the pressure state and the last-cell roar all key off the locked count. */
          meters();
        }else{
          el.classList.remove('final-tease');
          el.className='hns-cell';el.innerHTML='';
          A.tone(180,.16,'sine',.05);
        }
      }

      if(order.length>=2){
        setTimeout(()=>{
          const el=cellEls[order[lastK]];
          if(el&&!cells[order[lastK]]){
            el.classList.add('final-tease');
            A.riser(.68);A.haptic([20,40,20,40,30]);
          }
        },stopOf(lastK-1));
      }
      order.forEach((i,k)=>{
        const stopAt=stopOf(k);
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
      }, stopOf(lastK)+PAUSE);
    };
    busy=false;btn.disabled=false;
    stage.classList.remove('dragon-pressure','last-cell');stage.classList.add('show');(A.bonusTrigger?A.bonusTrigger():A.riser(.9));A.haptic([40,50,40]);draw();
  });
}
DF.bonus={runBonus};
})();
