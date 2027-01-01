'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.wav':'audio/wav','.png':'image/png','.jpg':'image/jpeg','.ttf':'font/ttf'};
(async()=>{
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const file=path.resolve(root,u.pathname.slice('/dragon-fortune/'.length)||'index.html');
  if(!u.pathname.startsWith('/dragon-fortune/')||!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,url=origin+'/dragon-fortune/index.html';
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.waitForFunction(()=>window.DF?.CFG?.VERSION==='2.0.2'&&DF.engine);
  for(let n=0;n<2;n++){
   await page.waitForTimeout(800);
   assert.deepEqual(await page.evaluate(()=>[DF.state.coins,DF.state.onboarding.complete,document.querySelectorAll('.modal.show,.coach-layer.show,.onboard-welcome.show').length,spinBtn.disabled]),[15000,true,0,false]);
   if(!n)await page.reload();
  }
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'start.png',scale:'css'});
  await page.locator('#dailyBtn').click();assert.ok(await page.locator('#dailyModal').isVisible());await page.locator('#dailyModal .close-x').click();
  console.log('PASS no forced claim/tutorial; one 5,000 welcome grant; daily gift accessible');
  await page.evaluate(async()=>{await DF.audio.preload();DF.audio.unlock();});
  await page.locator('#settingsBtn').click();await page.locator('#settingsModal .close-x').click();
  assert.equal(await page.evaluate(()=>DF.audio.play('spin')),true);
  assert.equal(await page.evaluate(()=>DF.audio.play('dragonRoar')),true);
  console.log('PASS WAV assets decoded by Web Audio');
  // Actual browser AudioContext lifecycle: force a closed device, then use
  // the same test/recovery button a player can press after sleep.
  await page.evaluate(async()=>{window.closedTestContext=DF.audio.init();await closedTestContext.close()});
  await page.locator('#settingsBtn').click();
  await page.locator('#audioCheckBtn').click();
  await page.waitForFunction(()=>audioCheckStatus.textContent.includes('Test started'),null,{timeout:5000});
  assert.equal(await page.evaluate(()=>DF.audio.init()!==closedTestContext&&DF.audio.init().state==='running'),true);
  assert.equal(await page.evaluate(()=>DF.audio.play('spin')),true);
  await page.locator('#settingsModal .close-x').click();
  console.log('PASS actual Web Audio context closed and recovered on player gesture; TEST SOUND started');
  await page.evaluate(()=>{DF.state.settings.turbo=true;DF.state.settings.muted=true;DF.save();DF.saveFlush()});
  // Test actual animations for Samsung-like widths, and assert no overlay panning.
  for(const [w,h] of [[360,780],[384,854],[412,915],[780,360]]){
   await page.setViewportSize({width:w,height:h});await page.evaluate(()=>{DF.ui.showWinTier('big',1234567)});
   const data=await page.evaluate(async()=>{
    await bwArt.decode();await document.fonts.ready;
    const samples=[];const start=performance.now();
    while(performance.now()-start<1100){
     await new Promise(requestAnimationFrame);
     const b=bwArt.getBoundingClientRect(),a=bwAmt.getBoundingClientRect(),axis=visualViewport.width/2+visualViewport.offsetLeft;
     samples.push(Math.max(Math.abs(b.left+b.width/2-axis),Math.abs(a.left+a.width/2-axis)));
    }
    bwOverlay.scrollLeft=48;const drift=bwOverlay.scrollLeft;bwOverlay.scrollLeft=0;
    return {frames:samples.length,max:Math.max(...samples),drift};
   });
   console.log('BIG axis',w,h,JSON.stringify(data));
   assert.ok(data.frames>=3&&data.max<1&&data.drift===0,JSON.stringify(data));await page.evaluate(()=>bwOverlay.click());
  }
  await page.addStyleTag({content:'#bwOverlay *,#bonusStage *{animation:none!important;transition:none!important}'});
  const dims=[[320,568],[360,640],[375,667],[390,844],[412,915],[432,960],[600,800],[800,1280],[1024,1366],[640,360],[915,412],[1280,800]];
  const layoutErrors=[];
  for(const [width,height] of dims){
   await page.setViewportSize({width,height});
   for(const tier of ['nice','big','mega','epic','jackpot','bonus']){
    await page.evaluate(t=>{DF.ui.showWinTier(t,1234567)},tier);
    await page.evaluate(async()=>{if(bwArt.src) await bwArt.decode();await document.fonts.ready;});
    const issue=await page.evaluate(()=>[bwTitle,bwAmt,bwArt,document.querySelector('.bw-tap')].flatMap(el=>{
     const b=el.getBoundingClientRect(),dx=b.x+b.width/2-innerWidth/2;
     return b.width&&(Math.abs(dx)>1||b.left< -1||b.right>innerWidth+1||b.top< -1||b.bottom>innerHeight+1)?[[el.className,dx,b.top,b.bottom]]:[];
    }));
    if(issue.length)layoutErrors.push([width,height,tier,issue]);
    if(process.env.SHOTS&&width===390&&['nice','big'].includes(tier)){
     await page.waitForTimeout(1550);await page.screenshot({path:process.env.SHOTS+(tier==='nice'?'nice':'win')+'.png',scale:'css'});
    }
    await page.evaluate(()=>bwOverlay.click());
   }
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{DF.bonus.runBonus(7)});
  await page.waitForFunction(()=>!dtSpin.disabled&&!bonusStage.hidden);
  for(const [width,height] of dims){
   await page.setViewportSize({width,height});
   const issue=await page.evaluate(()=>[dtSpin,dtGrid,document.querySelector('.dt-brand'),document.querySelector('.dt-jp'),document.querySelector('.dt-bank')].flatMap(el=>{
     const b=el.getBoundingClientRect();
     return b.left< -1||b.right>innerWidth+1||b.top< -1||b.bottom>innerHeight+1?[[el.id||el.className,b.left,b.top,b.right,b.bottom]]:[];
   }));
   if(issue.length)layoutErrors.push([width,height,'treasure',issue]);
   if(process.env.SHOTS&&[390,640,800].includes(width))await page.screenshot({path:process.env.SHOTS+width+'.png',scale:'css'});
  }
  await page.setViewportSize({width:390,height:844});
  const checkpoint=await page.evaluate(()=>JSON.stringify(DF.state.treasureRound));
  assert.ok(checkpoint);
  await page.reload();await page.waitForFunction(()=>window.DF?.state?.treasureRound&&!dtSpin.disabled&&!bonusStage.hidden);
  assert.equal(await page.evaluate(()=>JSON.stringify(DF.state.treasureRound)),checkpoint);
  console.log('PASS interrupted treasure round restores exact board and respins');
  const paid=await page.evaluate(async()=>{
   const initial=DF.state.coins,won=DF.state.stats.totalWon,end=Date.now()+90000;
   const previous=DF.state.treasureRound;
   while(!bonusStage.hidden&&Date.now()<end){
    if(!dtSpin.disabled){dtSpin.click();dtSpin.click()}
    if(!dtSkip.hidden&&bonusStage.classList.contains('collecting'))dtSkip.click();
    await new Promise(r=>setTimeout(r,100));
   }
   return {balance:DF.state.coins,initial,delta:DF.state.coins-initial,tracked:DF.state.stats.totalWon-won,finished:bonusStage.hidden,cleared:!DF.state.treasureRound};
  });
  assert.ok(paid.finished&&paid.cleared&&paid.delta>0&&Math.abs(paid.delta-paid.tracked)<1e-7,JSON.stringify(paid));
  await page.reload();await page.waitForFunction(()=>window.DF?.state?.coins>0);assert.equal(await page.evaluate(()=>DF.state.coins),paid.balance);
  assert.equal(await page.evaluate(()=>!!DF.state.treasureRound),false);
  console.log('PASS bonus paid exactly once through reload',JSON.stringify(paid));
  // Trigger the real Spin button, including the actual Dragon Power path.
  const base=await page.evaluate(()=>{
    const S=DF.state,C=DF.CFG,E=DF.engine;
    S.settings.turbo=true;S.settings.muted=true;S.settings.reduceMotion=false;
    S.dragon.power=100;S.dragon.ready=true;DF.dragon.sync();
    // Fixture only: predetermined non-bonus board. Production generator is unchanged.
    E.generateOutcome=()=>C.ONBOARDING.tutorialGrid.map(col=>col.slice());
    const prepare=DF.dragon.prepare;
    DF.dragon.prepare=(...a)=>{const plan=prepare(...a);window.testDragonPlan=plan;return plan};
    return {coins:S.coins,bet:DF.ui.bet(),spins:S.stats.spins,xp:S.xp,level:S.level,activations:S.dragon.activations};
  });
  await page.locator('#spinBtn').click();
  await page.waitForFunction(()=>window.testDragonPlan?.active);
  await page.waitForFunction(()=>dragonAwaken.classList.contains('show'),null,{timeout:20000});
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+'awakening.png',scale:'css'});
  await page.waitForFunction(()=>!spinBtn.disabled,null,{timeout:20000});
  const actual=await page.evaluate(()=>({
   coins:DF.state.coins,spins:DF.state.stats.spins,xp:DF.state.xp,level:DF.state.level,
   activations:DF.state.dragon.activations,wilds:window.testDragonPlan.wildCells.length,
   payout:DF.engine.evaluate(window.testDragonPlan.grid).total,perSpin:DF.CFG.XP.perSpin,dragonXP:DF.CFG.DRAGON_POWER.xpBonus
  }));
  assert.equal(actual.wilds,1);assert.equal(actual.activations,base.activations+1);assert.equal(actual.spins,base.spins+1);
  assert.equal(actual.level,base.level);assert.equal(actual.xp,base.xp+actual.perSpin+actual.dragonXP);
  assert.ok(Math.abs(actual.coins-(base.coins-base.bet+actual.payout))<1e-7,JSON.stringify(actual));
  console.log('PASS paid SPIN and Dragon Awakening: 1 Wild, unchanged bet, payout and XP',JSON.stringify(actual));

  console.log(layoutErrors.length,'layout errors',JSON.stringify(layoutErrors));
  assert.deepEqual(layoutErrors,[]);assert.deepEqual(errors,[]);
  console.log('PASS six win tiers and treasure on '+dims.length+' viewport sizes');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
