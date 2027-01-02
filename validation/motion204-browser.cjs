const {chromium}=require('playwright'),assert=require('node:assert/strict');
const url='http://127.0.0.1:8767/index.html';
const state=(bonus=false,reduced=false)=>({
 v:6,coins:3210,betIdx:1,level:3,xp:77,
 jp:{grand:1000,major:120,minor:30,mini:10},
 dragon:{power:20,ready:false,activations:0},
 settings:{muted:true,reduceMotion:reduced,turbo:false},
 stats:{spins:30,totalWon:0,biggestWin:0,jackpots:0,bonuses:1,freespins:0,dragonAwakenings:0},
 onboarding:{version:1,phase:'complete',complete:true,welcomeClaimed:true,tutorialComplete:true},
 ...(bonus?{treasureRound:{bet:10,jp:{grand:1000,major:120,minor:30,mini:10},left:1,cells:Array.from({length:15},(_,i)=>i<4?{mult:.25}:null)}}:{})
});
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  async function pageFor({bonus=false,reduced=false,width=390,height=844}={}){
   const context=await browser.newContext({viewport:{width,height},isMobile:true,deviceScaleFactor:1,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});
   await context.addInitScript(({data,bonus})=>{
    if(location.hostname==='127.0.0.1'&&!localStorage.getItem('dfd_v6'))localStorage.setItem('dfd_v6',JSON.stringify(data));
    // Controlled test-only RNG for reproducible saved-round settling.
    if(bonus)Math.random=()=>.01;
   },{data:state(bonus,reduced),bonus});
   const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);await page.waitForFunction(()=>window.DF?.CFG.VERSION==='2.0.3'&&document.body.dataset.motionBuild==='motion3'&&DF.dragon&&DF.bonus);
   return {context,page,errors};
  }
  const hero=await pageFor({width:360,height:740});const p=hero.page;
  const low=await p.evaluate(()=>({hue:document.querySelector('.temple-hero').style.getPropertyValue('--dragon-hue'),logo:getComputedStyle(document.querySelector('.brand h1')).animationName,spark:getComputedStyle(document.querySelector('.brand h1'),'::after').animationName,fill:getComputedStyle(document.querySelector('.brand h1')).webkitTextFillColor,filter:getComputedStyle(document.querySelector('.brand h1')).filter,background:getComputedStyle(document.querySelector('.brand h1')).backgroundImage,coin:document.getElementById('mBalance').textContent}));
  assert.equal(low.coin,'3,210');assert.equal(low.logo,'none');assert.equal(low.spark,'dfTitleSparkle');assert.equal(low.fill,'rgb(255, 230, 166)');assert.equal(low.filter,'none');assert.equal(low.background,'none');assert.equal(low.hue,'68.8deg');
  await p.screenshot({path:'logo-solid-idle.png'});
  await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector('.brand h1'),'::after').opacity)>.75,undefined,{timeout:10000});
  const sparkle=await p.locator('.brand h1').evaluate(e=>({fill:getComputedStyle(e).webkitTextFillColor,color:getComputedStyle(e).color,opacity:getComputedStyle(e).opacity,filter:getComputedStyle(e).filter}));assert.deepEqual(sparkle,{fill:'rgb(255, 230, 166)',color:'rgb(255, 230, 166)',opacity:'1',filter:'none'});
  await p.screenshot({path:'logo-solid-sparkle.png'});
  await p.evaluate(()=>{DF.state.dragon.power=100;DF.state.dragon.ready=true;DF.dragon.sync()});
  assert.equal(await p.locator('.temple-hero').evaluate(e=>e.classList.contains('aw-ready')),true);
  assert.equal(await p.locator('.temple-hero').evaluate(e=>e.style.getPropertyValue('--dragon-hue')),'0.0deg');
  assert.equal(await p.locator('.temple-hero').evaluate(e=>e.classList.contains('aw-power-flash')),true);
  await p.screenshot({path:'motion-header-ready.png'});
  await p.waitForFunction(()=>!document.querySelector('.temple-hero').classList.contains('aw-power-flash'));
  await p.evaluate(()=>{DF.state.dragon.power=0;DF.state.dragon.ready=false;DF.dragon.sync()});
  assert.equal(await p.locator('.temple-hero').evaluate(e=>e.style.getPropertyValue('--dragon-hue')),'86.0deg');
  assert.equal(await p.locator('.temple-hero').evaluate(e=>e.classList.contains('aw-power-flash')),false);
  await p.waitForTimeout(750);
  await p.screenshot({path:'motion-header-reset-green.png'});
  // A deliberately asymmetric test board proves the visible order is not reversed.
  const target=[['K','Q','J'],['Q','J','T'],['J','T','A'],['T','A','K'],['A','K','Q']];
  await p.evaluate(g=>{DF.engine.generateOutcome=()=>g;DF.state.settings.turbo=false},target);
  await p.locator('#spinBtn').click();
  const baseReel=p.locator('.reel .strip').first();
  await p.locator('.reel .strip.blur').first().waitFor({state:'attached',timeout:15000});
  const y1=await baseReel.evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m42);
  await p.waitForTimeout(120);
  const y2=await baseReel.evaluate(e=>new DOMMatrix(getComputedStyle(e).transform).m42);
  assert.ok(y1<0&&y2>y1,`base reel must move down: ${y1} -> ${y2}`);
  await p.waitForFunction(()=>!DF.isSpinBusy(),undefined,{timeout:30000});
  const actual=await p.locator('.reel .strip').evaluateAll(es=>es.map(e=>[...e.children].map(c=>c.dataset.k)));
  assert.deepEqual(actual,target);
  console.log('PASS: base reel transform increases from negative toward zero; all 15 final cells preserve exact selected order.');
  await p.evaluate(()=>{DF.state.dragon.power=20;DF.state.dragon.ready=false;DF.dragon.sync();DF.engine.generateOutcome=()=>Array.from({length:5},()=>['A','A','A']);DF.state.settings.turbo=true});
  await p.locator('#spinBtn').click();
  await p.locator('#bwOverlay.show').waitFor({state:'visible',timeout:15000});
  await p.locator('#bwOverlay').click();
  await p.waitForFunction(()=>document.querySelector('.temple-hero').classList.contains('aw-event'));
  assert.equal(await p.locator('.brand h1').evaluate(e=>getComputedStyle(e).webkitTextFillColor),'rgb(255, 230, 166)');
  assert.equal(await p.locator('.brand h1').evaluate(e=>getComputedStyle(e).filter),'none');
  await p.screenshot({path:'logo-awake-solid.png'});
  assert.equal(await p.evaluate(()=>DF.state.stats.spins),32);
  assert.deepEqual(hero.errors,[]);
  assert.ok(await p.locator('#storeBtn').isVisible());
  await hero.context.close();
  const bonus=await pageFor({bonus:true});
  const b=bonus.page;await b.locator('#dtSpin:not([disabled])').waitFor({state:'visible',timeout:15000});
  assert.equal(await b.locator('#dtGrid>.dt-lock').count(),4);
  await b.locator('#dtSpin').click();
  await b.locator('#dtGrid>.dt-roll').last().waitFor({state:'visible',timeout:15000});
  assert.equal(await b.locator('#dtGrid>.dt-roll').count(),11);
  assert.equal(await b.locator('#dtGrid>.dt-lock').count(),4);
  // CSS transform changes and strip art is physically present while unlocked cells roll.
  const strip=b.locator('#dtGrid>.dt-roll').last();
  const first=await strip.evaluate(e=>({transform:getComputedStyle(e,'::after').transform,art:getComputedStyle(e,'::after').backgroundImage,animation:getComputedStyle(e,'::after').animationName}));
  await b.waitForTimeout(75);
  const second=await strip.evaluate(e=>getComputedStyle(e,'::after').transform);
  assert.notEqual(first.transform,second);assert.equal(first.animation,'dfSymbolTravel');
  const direction=await b.evaluate(()=>{const names=[...document.styleSheets].filter(x=>x.href?.includes('motion-presentation'));for(const sh of names)for(const r of sh.cssRules)if(r.name==='dfSymbolTravel')return [...r.cssRules].map(k=>k.style.transform);});assert.ok(direction[0].includes('-80%')&&!direction[1].includes('-'),'bonus strip moves top to bottom');assert.match(first.art,/dragon\.webp/);assert.match(first.art,/lion\.webp/);assert.doesNotMatch(first.art,/coin\.webp/);
  await b.screenshot({path:'motion-bonus-spin.png'});
  await b.locator('#dtGrid>.dt-lock').nth(14).waitFor({state:'attached',timeout:15000});
  assert.equal(await b.locator('#dtGrid>.dt-roll').count(),0);
  await b.screenshot({path:'motion-bonus-landing.png'});
  await b.waitForFunction(()=>!DF.state.treasureRound&&DF.state.coins===13247.5,undefined,{timeout:20000});
  await b.waitForFunction(()=>!DF.isSpinBusy(),undefined,{timeout:20000});
  assert.equal(await b.evaluate(()=>DF.state.stats.totalWon),10037.5);
  assert.deepEqual(bonus.errors,[]);
  await bonus.context.close();
  const quiet=await pageFor({bonus:true,reduced:true,width:412,height:915});
  const q=quiet.page;await q.locator('#dtSpin:not([disabled])').waitFor({state:'visible'});
  assert.equal(await q.locator('.brand h1').evaluate(e=>getComputedStyle(e).animationName),'none');
  assert.equal(await q.locator('.brand h1').evaluate(e=>getComputedStyle(e,'::after').animationName),'none');
  assert.equal(await q.locator('.brand h1').evaluate(e=>getComputedStyle(e).webkitTextFillColor),'rgb(255, 230, 166)');
  await q.locator('#dtSpin').click();
  await q.waitForFunction(()=>!DF.state.treasureRound&&DF.state.coins===13247.5,undefined,{timeout:20000});
  assert.equal(await q.locator('#dtGrid>.dt-roll').count(),0);
  await q.waitForFunction(()=>!DF.isSpinBusy(),undefined,{timeout:20000});
  assert.deepEqual(quiet.errors,[]);
  console.log('PASS: Samsung-sized mobile solid gold text, isolated sparkle, dragon power color, real large-win wake-up, 11 moving actual symbol-strip cells, 4 fixed locked coins, all strips removed on landing, identical exact ordinary/reduced-motion bonus settlement.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
