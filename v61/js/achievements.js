/* Achievement tracking */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui;
function unlock(id){
  if(St.ach[id]) return;
  const a=C.ACH.find(x=>x.id===id);
  if(!a) return;
  St.ach[id]=Date.now();
  DF.save();
  U.achToast(a);
  renderPanel();
  updateDot();
}
function check(ev,data={}){
  const s=St.stats;
  switch(ev){
    case 'spin':
      unlock('first_spin');
      if(s.spins>=100)  unlock('spins_100');
      if(s.spins>=1000) unlock('spins_1000');
      break;
    case 'win': {
      const x=data.mult||0;
      if(x>=10) unlock('big_win');
      if(x>=25) unlock('mega_win');
      if(x>=60) unlock('epic_win');
      break;
    }
    case 'bonus':      unlock('hold_spin'); break;
    case 'full_board': unlock('full_board'); break;
    case 'freespins':  unlock('free_spins'); break;
    case 'dragon_power':unlock('dragon_power'); break;
    case 'jackpot':    unlock('jackpot'); break;
    case 'level':
      if(St.level>=5)  unlock('level_5');
      if(St.level>=10) unlock('level_10');
      if(St.level>=25) unlock('level_25');
      break;
    case 'balance':
      if(St.coins>=100000) unlock('rich_100k');
      break;
  }
}
function renderPanel(){
  const body=U.$('achBody');
  if(!body) return;
  body.innerHTML=C.ACH.map(a=>`
    <div class="ach ${St.ach[a.id]?'done':''}">
      <div class="a-ico">${a.ico}</div>
      <div><div class="a-name">${a.name}</div><div class="a-desc">${a.desc}</div></div>
      <div class="a-check">✔</div>
    </div>`).join('');
  const done=Object.keys(St.ach).length;
  U.$('achCount').textContent=done+' / '+C.ACH.length+' unlocked';
}
function updateDot(){
  /* nothing persistent for now — could badge unseen unlocks */
}
DF.ach={check,renderPanel};
})();
