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
  const firstFourCoins=g.slice(0,4).flat().filter(k=>k==='COIN').length;
  const lotusReady=hasOnReel(g,0,C.FS.symbol)&&hasOnReel(g,2,C.FS.symbol);
  const lineTease=lineFourTease(g);
  let anticipation=null;
  if(firstFourCoins>=3){
    anticipation={type:'coin',reel:4,hit:g[4].includes('COIN'),label:'FORTUNE COIN'};
  }else if(lotusReady){
    anticipation={type:'lotus',reel:4,hit:hasOnReel(g,4,C.FS.symbol),label:'LOTUS'};
  }else if(lineTease){
    anticipation={type:'line',reel:4,hit:lineTease.hit,label:C.SYM[lineTease.key].name,key:lineTease.key,line:lineTease.li};
  }
  return {anticipation};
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
    const fillerCount=(St.settings.turbo?7:13)+r*(St.settings.turbo?2:3);
    const fillers=Array.from({length:fillerCount},randKey);
    const seq=[...visible[r],...fillers,...finalCol];
    strip.style.transition='none';strip.style.transform='translateY(0)';
    strip.innerHTML=seq.map(cellHTML).join('');
    void strip.offsetHeight;
    setTimeout(()=>{
      strip.classList.add('blur');
      strip.style.transition=`transform ${dur}ms cubic-bezier(.12,.72,.18,1)`;
      strip.style.transform=`translateY(${-(seq.length-C.ROWS)*h}px)`;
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
    },delay);
  });
}

async function animate(g,plan=buildSpinPlan(g)){
  const T=timing();
  clearAnticipation();
  const ant=plan&&plan.anticipation;
  /* In normal mode the final reel gets a deliberate extra beat only when there is a real setup. */
  const finalExtra=ant&&!St.settings.turbo?T.antic:0;
  if(ant&&!St.settings.turbo){
    const cueAt=Math.max(0,T.base+3*T.step-180);
    setTimeout(()=>{
      setAnticipation(ant.reel,ant.type,true);
      A.riser(ant.type==='line'?.85:1.05);
      if(A.haptic)A.haptic([18,45,18]);
    },cueAt);
  }
  await Promise.all(Array.from({length:C.REELS},(_,r)=>{
    const duration=T.base+r*T.step+(r===4?finalExtra:0);
    return spinReel(r,g[r],r*T.delay,duration);
  }));
  clearAnticipation();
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
