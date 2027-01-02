/* Dragon Fortune Deluxe v6.0 — reel outcome + animation engine (Surgery 04)
   Goals:
   - Keep game math unchanged while separating outcome planning from presentation.
   - Precompute the weighted symbol sampler.
   - Add meaningful anticipation only when the final reel can complete a feature/high-value line.
   - Add per-reel landing impact without manipulating outcomes.
*/
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio;
const grid=U.$('grid'), linesSvg=U.$('linesSvg');
const LINE_COLORS=Array.from({length:20},(_,i)=>
  ['#e8b64c','#e0484f','#3fae7a','#5a8fd8','#a678d8'][i]||`hsl(${(i*47)%360} 85% 62%)`);

function cellHTML(key){
  if(key==='WILD')return `<div class="cell wild" data-k="WILD"><img src="${C.IMG.dragon}" alt="Dragon Wild" draggable="false"><span class="wild-badge">WILD</span></div>`;
  return `<div class="cell" data-k="${key}"><img src="${C.IMG[C.SYM[key].img]}" alt="" draggable="false"></div>`;
}

/* ─── weighted sampler: same probabilities as v5/v6.0 Surgery 01, less work per draw ─── */
const WEIGHT_TABLE=[];
let WEIGHT_TOTAL=0;
for(const k of C.KEYS){
  WEIGHT_TOTAL+=C.WEIGHTS[k];
  WEIGHT_TABLE.push({k,upto:WEIGHT_TOTAL});
}
function randKey(){
  const r=Math.random()*WEIGHT_TOTAL;
  for(const e of WEIGHT_TABLE) if(r<e.upto) return e.k;
  return WEIGHT_TABLE[WEIGHT_TABLE.length-1].k;
}
const cellH=()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cellH'));
const timing=()=>St.settings.turbo?C.TIMING.turbo:C.TIMING.normal;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* ─── reels ─── */
const reels=[];
const strips=[];
let visible=Array.from({length:C.REELS},()=>Array.from({length:C.ROWS},randKey));
for(let r=0;r<C.REELS;r++){
  const reel=document.createElement('div');reel.className='reel';
  reel.innerHTML='<div class="reel-window"><div class="strip"></div></div>';
  grid.insertBefore(reel,linesSvg);
  const strip=reel.querySelector('.strip');
  strip.innerHTML=visible[r].map(cellHTML).join('');
  reels.push(reel);strips.push(strip);
}

/* ─── Frame gem sparkles ───
   The green inlays are baked into frame0.webp, so they cannot be animated directly.
   These coordinates were measured from the artwork's green pixel clusters; a matching
   overlay sits on top of the frame and twinkles each gem on its own offset. */
(function(){
  const screen=document.querySelector('.screen');
  const frame=document.querySelector('.reel-frame');
  if(!screen||!frame||document.querySelector('.gem-layer'))return;
  const GEMS=[
    [2.6,48.0],[2.5,56.1],[97.4,48.0],[97.5,56.2],   /* 좌우 옆면 */
    [2.2,17.3],[97.7,17.3],                          /* 좌우 상단 */
    [20.9,6.9],[50.0,7.2],[79.0,6.9],                /* 윗변 */
    [21.1,92.7],[35.0,91.8],[50.0,90.6],[64.9,91.8],[78.8,92.7]  /* 아랫변 */
  ];
  const layer=document.createElement('div');
  layer.className='gem-layer';
  layer.setAttribute('aria-hidden','true');
  GEMS.forEach(g=>{
    const el=document.createElement('i');
    el.style.left=g[0]+'%';
    el.style.top=g[1]+'%';
    el.style.animationDelay=(Math.random()*8.5).toFixed(2)+'s';
    el.style.animationDuration=(7.5+Math.random()*3.5).toFixed(2)+'s';
    layer.appendChild(el);
  });
  screen.appendChild(layer);
})();

/* Outcome generation stays independent from animation. */
function makeGrid(){
  return Array.from({length:C.REELS},()=>Array.from({length:C.ROWS},randKey));
}
const generateOutcome=makeGrid;

function hasOnReel(g,reel,key){ return g[reel].includes(key); }
function lineFourTease(g){
  let best=null;
  C.LINES.forEach((line,li)=>{
    const key=g[0][line[0]];
    if(!C.PAY[key])return;
    let c=1;
    for(let r=1;r<4;r++){
      if(g[r][line[r]]===key)c++;
      else break;
    }
    if(c===4){
      const value=C.PAY[key][1]||0;
      if(!best||value>best.value)best={li,key,value,hit:g[4][line[4]]===key};
    }
  });
  return best;
}

/* Anticipation is presentation-only. It never changes the predetermined grid. */
function buildSpinPlan(g){
  const coinsIn=n=>g.slice(0,n).flat().filter(k=>k==='COIN').length;
  const lotusReady=hasOnReel(g,0,C.FS.symbol)&&hasOnReel(g,2,C.FS.symbol);
  const lineTease=lineFourTease(g);
  /* v6.1: anticipation is staged. Each qualifying reel gets its own beat so tension builds
     across reels 3 -> 4 -> 5 instead of appearing once on the final reel. Presentation only. */
  const stages=[];
  if(coinsIn(2)>=2) stages.push({reel:2,type:'coin',level:1,hit:g[2].includes('COIN'),label:'FORTUNE COIN'});
  if(coinsIn(3)>=3) stages.push({reel:3,type:'coin',level:stages.length+1,hit:g[3].includes('COIN'),label:'FORTUNE COIN'});
  if(coinsIn(4)>=3) stages.push({reel:4,type:'coin',level:stages.length+1,hit:g[4].includes('COIN'),label:'FORTUNE COIN'});
  if(!stages.length){
    if(hasOnReel(g,0,C.FS.symbol)) stages.push({reel:2,type:'lotus',level:1,hit:hasOnReel(g,2,C.FS.symbol),label:'LOTUS'});
    if(lotusReady) stages.push({reel:4,type:'lotus',level:stages.length+1,hit:hasOnReel(g,4,C.FS.symbol),label:'LOTUS'});
  }
  if(!stages.length&&lineTease){
    stages.push({reel:4,type:'line',level:1,hit:lineTease.hit,label:C.SYM[lineTease.key].name,key:lineTease.key,line:lineTease.li});
  }
  return {stages,anticipation:stages.length?stages[stages.length-1]:null};
}

function setAnticipation(reelIndex,type,on){
  const reel=reels[reelIndex];
  if(!reel)return;
  reel.classList.toggle('antic',on);
  reel.classList.toggle('antic-coin',on&&type==='coin');
  reel.classList.toggle('antic-lotus',on&&type==='lotus');
  reel.classList.toggle('antic-line',on&&type==='line');
}
function clearAnticipation(){
  reels.forEach(r=>r.classList.remove('antic','antic-coin','antic-lotus','antic-line'));
}
function impactReel(r){
  const reel=reels[r];
  reel.classList.remove('landing');
  void reel.offsetWidth;
  reel.classList.add('landing');
  setTimeout(()=>reel.classList.remove('landing'),190);
}

function spinReel(r,finalCol,delay,dur){
  return new Promise(res=>{
    const strip=strips[r],h=cellH();
    /* Touch devices composite far fewer layers than desktop, so keep the filler strip short. */
    const lean=window.matchMedia&&window.matchMedia('(hover:none)').matches;
    const base=St.settings.turbo?6:10, step=St.settings.turbo?1:2;
    const fillerCount=lean?Math.round(base*0.6)+r*Math.max(1,step-1):base+r*step;
    const fillers=Array.from({length:fillerCount},randKey);
    // Presentation only: start at the previous three symbols at the bottom
    // and move down to the predetermined final three symbols at the top.
    const seq=[...finalCol,...fillers,...visible[r]];
    const startY=-(seq.length-C.ROWS)*h;
    strip.style.transition='none';strip.style.transform=`translateY(${startY}px)`;
    strip.innerHTML=seq.map(cellHTML).join('');
    /* void offsetHeight forced a synchronous layout for every reel on every spin.
       Starting inside rAF lets the browser commit the reset and the animation on
       consecutive frames instead, which is what removes the hitch at spin start. */
    const begin=()=>{
      strip.classList.add('blur');
      strip.style.transition=`transform ${dur}ms cubic-bezier(.30,.02,.20,1)`;
      strip.style.transform='translateY(0)';
      let done=false;
      const end=()=>{
        if(done)return;done=true;
        strip.removeEventListener('transitionend',end);
        strip.removeEventListener('transitioncancel',end);
        strip.classList.remove('blur');
        strip.style.transition='none';strip.style.transform='translateY(0)';
        strip.innerHTML=finalCol.map(cellHTML).join('');
        visible[r]=finalCol;
        impactReel(r);A.stopSnd(r);res();
      };
      strip.addEventListener('transitionend',end);
      strip.addEventListener('transitioncancel',end);
      setTimeout(end,dur+450); /* watchdog: never lock the game */
    };
    setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(begin)),delay);
  });
}

async function animate(g,plan=buildSpinPlan(g)){
  const T=timing();
  clearAnticipation();
  const scr=document.querySelector('.screen');
  if(scr)scr.classList.add('spinning');
  const stages=(plan&&plan.stages)||[];
  const live=St.settings.turbo?[]:stages;

  /* Extra dwell accumulates: a held reel delays every reel after it, so tension compounds. */
  const extra=Array(C.REELS).fill(0);
  live.forEach(st=>{
    const beat=Math.round(T.antic*(st.type==='line'?0.8:0.45+0.20*st.level));
    for(let r=st.reel;r<C.REELS;r++)extra[r]+=beat;
  });

  live.forEach(st=>{
    const prev=Math.max(0,st.reel-1);
      const cueAt=Math.max(0,prev*T.delay+T.base+prev*T.step+extra[prev]-180);
    setTimeout(()=>{
      setAnticipation(st.reel,st.type,true);
      /* Lower value = higher pitch in A.riser, so each stage rises above the last. */
      A.riser(st.type==='line'?.85:Math.max(.62,1.05-0.18*st.level));
      if(A.haptic)A.haptic(st.level>=2?[22,40,22,40,26]:[18,45,18]);
    },cueAt);
  });

  A.startReels();
  try{
    await Promise.all(Array.from({length:C.REELS},(_,r)=>{
      const duration=T.base+r*T.step+extra[r];
      return spinReel(r,g[r],r*T.delay,duration);
    }));
  }finally{
    A.stopReels();clearAnticipation();
    if(scr)scr.classList.remove('spinning');
  }
  return plan;
}

function evaluate(g){
  let total=0;const winCells=new Set(),winLines=[];
  const bet=U.bet();
  C.LINES.forEach((line,li)=>{
    const seq=line.map((row,r)=>g[r][row]);
    /* Dragon Wild substitutes only for normal line-pay symbols; it never substitutes Coin/feature scatters. */
    let key=seq[0];
    if(key==='WILD')key=seq.find(k=>k!=='WILD')||'DRAGON';
    if(!C.PAY[key])return;
    let c=0;
    for(let r=0;r<C.REELS;r++){if(seq[r]===key||seq[r]==='WILD')c++;else break}
    if(c>=3){
      total+=C.PAY[key][c-3]*bet/10;
      winLines.push({li,count:c});
      for(let r=0;r<c;r++)winCells.add(r+'-'+line[r]);
    }else if(c===2&&C.PAIR_PAY&&C.PAIR_PAY[key]){
      total+=C.PAIR_PAY[key]*bet;
      winLines.push({li,count:2});
      for(let r=0;r<2;r++)winCells.add(r+'-'+line[r]);
    }
  });
  const coinsFound=[];
  for(let r=0;r<C.REELS;r++)for(let w=0;w<C.ROWS;w++)
    if(g[r][w]==='COIN')coinsFound.push([r,w]);
  if(coinsFound.length===3){total+=bet*(C.THREE_COIN_PAY??0.4);coinsFound.forEach(([r,w])=>winCells.add(r+'-'+w));}
  else if(coinsFound.length===2&&C.TWO_COIN_PAY){total+=bet*C.TWO_COIN_PAY;coinsFound.forEach(([r,w])=>winCells.add(r+'-'+w));}

  const fsCells=[];
  const fsHit=C.FS.reels.every(r=>{
    for(let w=0;w<C.ROWS;w++)if(g[r][w]===C.FS.symbol){fsCells.push([r,w]);return true}
    return false;
  });

  /* Real near-miss classification: only describe "so close" when the board actually supports it. */
  let nearMiss=null;
  if(coinsFound.length===C.BONUS_TRIGGER-1){
    nearMiss={type:'coin',message:'ONE MORE FORTUNE COIN FOR HOLD & SPIN'};
  }else if(hasOnReel(g,0,C.FS.symbol)&&hasOnReel(g,2,C.FS.symbol)&&!hasOnReel(g,4,C.FS.symbol)){
    nearMiss={type:'lotus',message:'ONE MORE LOTUS FOR FREE SPINS'};
  }else{
    const tease=lineFourTease(g);
    if(tease&&!tease.hit)nearMiss={type:'line',message:`${C.SYM[tease.key].name.toUpperCase()} — ONE REEL SHORT`};
  }
  return {total:Math.round(total),winCells,winLines,coinsFound,fsHit,fsCells,nearMiss};
}

function highlight(winCells,coinsFound,fsCells=[]){
  if(winCells.size)grid.classList.add('haswin');
  strips.forEach((s,r)=>[...s.children].forEach((c,w)=>{
    if(winCells.has(r+'-'+w)
      ||(coinsFound.some(([cr,cw])=>cr===r&&cw===w)&&coinsFound.length>=C.BONUS_TRIGGER)
      ||fsCells.some(([fr,fw])=>fr===r&&fw===w))
      c.classList.add('hl');
  }));
}
function drawLines(winLines){
  const gr=grid.getBoundingClientRect();
  linesSvg.setAttribute('viewBox',`0 0 ${gr.width} ${gr.height}`);
  linesSvg.innerHTML=winLines.map(({li,count})=>{
    const pts=C.LINES[li].slice(0,count).map((row,r)=>{
      const c=strips[r].children[row].getBoundingClientRect();
      return `${(c.left-gr.left+c.width/2).toFixed(1)},${(c.top-gr.top+c.height/2).toFixed(1)}`;
    }).join(' ');
    return `<polyline points="${pts}" stroke="${LINE_COLORS[li]}" style="color:${LINE_COLORS[li]}"/>`;
  }).join('');
}
function clearBoardFx(){
  grid.classList.remove('haswin');clearAnticipation();
  linesSvg.innerHTML='';
  strips.forEach(s=>[...s.children].forEach(c=>c.classList.remove('hl')));
}

function applyTransform(finalGrid,cells){
  (cells||[]).forEach(({r,w})=>{
    if(!strips[r]||!strips[r].children[w])return;
    strips[r].children[w].outerHTML=cellHTML(finalGrid[r][w]);
    visible[r][w]=finalGrid[r][w];
    const cell=strips[r].children[w];
    cell.classList.add('dragon-transform');
    setTimeout(()=>cell&&cell.classList.remove('dragon-transform'),850);
  });
}
function getCell(r,w){return strips[r]&&strips[r].children[w]?strips[r].children[w]:null}

let lastLines=[];
function redrawLines(){if(lastLines.length)drawLines(lastLines)}
function setLastLines(l){lastLines=l}
addEventListener('resize',redrawLines);

DF.engine={randKey,makeGrid,generateOutcome,buildSpinPlan,animate,evaluate,highlight,drawLines,clearBoardFx,setLastLines,timing,cellHTML,applyTransform,getCell};
})();

