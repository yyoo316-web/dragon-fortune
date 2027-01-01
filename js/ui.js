/* Dragon Fortune Deluxe v6.0 — Surgery 04 UI: payout-aware celebration hierarchy */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, A=DF.audio;
const $=id=>document.getElementById(id);
const fmt=v=>Math.round(v).toLocaleString('en-US');
const fmtCoins=v=>v.toLocaleString('en-US',{maximumFractionDigits:3});
/* legacy alias retained so v5 modules do not render dollar signs */
const fmtM=v=>fmtCoins(v);
const bet=()=>C.BETS[St.betIdx];
function ui(win=null){
  $('mBalance').textContent=fmtCoins(St.coins);
  $('mBet').textContent=fmtCoins(bet());$('betVal').textContent=fmtCoins(bet());$('mLevel').textContent=St.level;
  if(win!==null)$('mWin').textContent=fmtCoins(win);
  $('jpGrand').textContent=fmtCoins(Math.round(St.jp.grand*bet()));$('jpMajor').textContent=fmtCoins(Math.round(St.jp.major*bet()));
  $('jpMinor').textContent=fmtCoins(Math.round(St.jp.minor*bet()));$('jpMini').textContent=fmtCoins(Math.round(St.jp.mini*bet()));xpBar();
}
function xpBar(){const need=C.XP.need(St.level),pct=Math.min(100,St.xp/need*100);$('xpFill').style.width=pct+'%';$('xpLv').textContent='LV '+St.level;$('xpPct').textContent=fmt(St.xp)+' / '+fmt(need)}
function setStatus(t,cls=''){const s=$('status');s.textContent=t;s.className='status '+cls}
function toast(t){const el=document.createElement('div');el.className='toast';el.textContent=t;document.body.appendChild(el);setTimeout(()=>el.remove(),2400)}
let achQ=[],achBusy=false;
function achToast(a){achQ.push(a);if(!achBusy)nextAch()}
function nextAch(){const a=achQ.shift();if(!a){achBusy=false;return}achBusy=true;const el=$('achToast');el.querySelector('.t-ico').textContent=a.ico;el.querySelector('.t-name').textContent=a.name;
  el.classList.add('show');A.levelTune?A.levelTune():A.winTune(false);A.haptic([30,40,30]);DF.fx.burst(18,innerWidth/2,70);setTimeout(()=>{el.classList.remove('show');setTimeout(nextAch,450)},2600)}
function floatWin(n,tier='win'){const d=document.createElement('div');d.className='float-win '+tier;d.textContent='+'+fmtCoins(n);document.querySelector('.control').appendChild(d);setTimeout(()=>d.remove(),tier==='return'?1050:1500)}
const WIN_ART={
  big:'assets/wins/big-win.webp?v=2.0.2-rc1',
  mega:'assets/wins/mega-win.webp?v=2.0.2-rc1',
  epic:'assets/wins/epic-win.webp?v=2.0.2-rc1',
  jackpot:'assets/wins/jackpot.webp?v=2.0.2-rc1'
};
const WIN_TIER={
  nice:{title:'NICE WIN',sub:'FORTUNE FAVORS YOU',duration:2600,particles:34,haptic:[24,30,35]},
  big:{title:'BIG WIN',sub:'THE DRAGON AWAKENS',duration:4300,particles:54,haptic:[35,45,55]},
  mega:{title:'MEGA WIN',sub:'FORTUNE IS RISING',duration:5200,particles:78,haptic:[45,40,65,55,90]},
  epic:{title:'EPIC WIN',sub:'DRAGON FORTUNE UNLEASHED',duration:6500,particles:110,haptic:[70,45,70,45,120]},
  bonus:{title:'BONUS WIN',sub:'FORTUNE COLLECTED',duration:5000,particles:72,haptic:[50,45,70]},
  jackpot:{title:'JACKPOT',sub:'IMPERIAL FORTUNE',duration:7000,particles:125,haptic:[80,55,80,55,140]}
};
function showWinTier(tier,amount,titleOverride=null){
  return new Promise(res=>{
    const c=WIN_TIER[tier]||WIN_TIER.nice,ov=$('bwOverlay'),box=ov.querySelector('.bw-box'),t=$('bwTitle'),a=$('bwAmt'),sub=$('bwSub'),art=$('bwArt');
    const artSrc=WIN_ART[tier]||'';
    ov.className='overlay win-tier '+tier+' show';
    box.className='bw-box '+tier+(artSrc?' has-art':'');
    if(art){
      if(artSrc){art.src=artSrc;art.style.display='block'}
      else{art.removeAttribute('src');art.style.display='none'}
    }
    t.textContent=titleOverride||c.title;sub.textContent=c.sub;a.textContent='0';
    let cur=0,done=false;const target=Math.max(0,amount);const frames=tier==='epic'||tier==='jackpot'?110:tier==='mega'?90:tier==='nice'?54:72;const step=Math.max(1,Math.ceil(target/frames));
    A.winTier?A.winTier(tier):A.winTune(true);A.haptic(c.haptic);
    const bounds=ov.getBoundingClientRect();
    DF.fx.burst(c.particles,bounds.left+bounds.width/2,bounds.top+bounds.height/2);
    const iv=setInterval(()=>{cur=Math.min(target,cur+step);a.textContent=fmtCoins(cur);if(cur>=target)clearInterval(iv)},22);
    const close=()=>{if(done)return;done=true;clearTimeout(expiry);clearInterval(iv);a.textContent=fmtCoins(target);ov.className='overlay';ov.removeEventListener('click',close);res()};
    ov.addEventListener('click',close);const expiry=setTimeout(close,c.duration);
  });
}
/* compatibility wrapper for existing bonus/free-spin paths */
function showBigWin(title,amount,jackpotStyle=false){
  const u=(title||'').toUpperCase();let tier=jackpotStyle?'jackpot':u.includes('EPIC')?'epic':u.includes('MEGA')?'mega':u.includes('BIG')?'big':'bonus';
  return showWinTier(tier,amount,title);
}
function openModal(id){$(id).classList.add('show');A.click()}
function closeModal(id){$(id).classList.remove('show')}
document.addEventListener('click',e=>{const t=e.target;if(t.classList.contains('modal')&&t.classList.contains('show'))t.classList.remove('show');if(t.classList.contains('close-x'))t.closest('.modal').classList.remove('show')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal.show').forEach(m=>m.classList.remove('show'))});
DF.ui={$,fmt,fmtCoins,fmtM,bet,ui,xpBar,setStatus,toast,achToast,floatWin,showWinTier,showBigWin,openModal,closeModal};
})();
