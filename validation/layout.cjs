'use strict';
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.wav':'audio/wav','.png':'image/png','.ttf':'font/ttf'};
const old=fs.readFileSync(path.join(__dirname,'source/js_save_js'),'utf8');
(async()=>{
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/seed'){res.setHeader('content-type','text/html');return res.end('<!doctype html><title>Synthetic data only</title>');}
  if(!u.pathname.startsWith('/dragon-fortune/')){res.statusCode=404;return res.end();}
  let file=path.join(root,u.pathname.slice('/dragon-fortune/'.length)||'index.html');
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,url=origin+'/dragon-fortune/index.html';
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const page=await context.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));
  const fresh=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await fresh.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const first=await fresh.newPage();first.on('pageerror',e=>errs.push(e.message));
  await first.goto(url);
  for(let attempt=0;attempt<2;attempt++){
    await first.waitForTimeout(950);
    assert.deepEqual(await first.evaluate(()=>[DF.state.coins,DF.state.onboarding.phase,document.querySelectorAll('.modal.show,.coach-layer.show,.onboard-welcome.show').length,spinBtn.disabled]),[15000,'tutorial_spin',0,false]);
    if(!attempt)await first.reload();
  }
  if(process.env.SHOTS)await first.screenshot({path:process.env.SHOTS+'start.png',scale:'css'});
  await first.locator('#spinBtn').click({timeout:4000});
  await first.waitForFunction(()=>DF.state.onboarding.complete,null,{timeout:18000});
  await first.waitForTimeout(1050);
  assert.ok(await first.evaluate(()=>DF.state.coins>=15000&&DF.state.stats.spins===0&&!document.querySelector('.modal.show')&&!spinBtn.disabled));
  await first.locator('#dailyBtn').click({timeout:4000});
  assert.ok(await first.locator('#dailyModal').isVisible());
  console.log('PASS instant reels, single grant after reload, free tutorial, no daily interruption, optional daily gift');
  await fresh.close();
  await page.goto(origin+'/seed');await page.evaluate(()=>{window.DF={}});await page.addScriptTag({content:old});
  await page.evaluate(()=>{const s=DF.state;Object.assign(s,{coins:98765,level:8,xp:17,betIdx:2});s.stats.spins=53;s.dragon={power:51,ready:false,activations:3};Object.assign(s.onboarding,{phase:'complete',complete:true,welcomeClaimed:true,tutorialComplete:true});s.ach.first_spin=true;s.settings.muted=true;s.retention.daily={lastClaimDate:null,streak:0,totalClaims:3};DF.save();DF.saveFlush()});
  await page.goto(url);await page.waitForFunction(()=>window.DF?.CFG?.VERSION==='2.0.1'&&DF.state?.coins===98765&&DF.engine);
  // Samsung-size CSS viewports. Exercise real entrance, glow, pan and dismissal.
  const checkBig=async (width,height,baseline)=>{
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{DF.ui.showWinTier('big',1234567)});
    const data=await page.evaluate(async()=>{
      await bwArt.decode();await document.fonts.ready;
      const samples=[];
      const start=performance.now();
      while(performance.now()-start<1300){
        await new Promise(requestAnimationFrame);
        const a=bwArt.getBoundingClientRect(),b=bwAmt.getBoundingClientRect();
        const pad=parseFloat(getComputedStyle(bwArt).paddingRight)*a.width/bwArt.offsetWidth;
        const axis=visualViewport.width/2+visualViewport.offsetLeft;
        samples.push([Math.abs(a.left+a.width/2-axis),Math.abs(b.left+b.width/2-axis),Math.abs(a.left+(a.width-pad)*457/900-axis)]);
      }
      bwOverlay.scrollLeft=48;
      const drift=bwOverlay.scrollLeft;
      bwOverlay.scrollLeft=0;
      return {frames:samples.length,drift,max:samples[0].map((_,i)=>Math.max(...samples.map(x=>x[i])))};
    });
    console.log('BIG axis',width,height,baseline?'old':'new',JSON.stringify(data));
    if(!baseline){
      assert.ok(data.frames>=3&&data.drift===0&&data.max.every(x=>x<0.55),JSON.stringify(data));
    }
    if(width===360&&process.env.SHOTS){
      await page.waitForTimeout(660);
      await page.screenshot({path:process.env.SHOTS+(baseline?'prior':'fixed')+'.png',scale:'css'});
    }
    await page.evaluate(()=>bwOverlay.click());
  };
  const oldRules=await page.addStyleTag({content:'#bwOverlay{overflow:auto;grid-template-rows:auto}#bwOverlay .bw-box{margin:auto}#bwOverlay.big .bw-art{padding:0;width:min(84vw,640px)}'});
  await checkBig(360,780,true);
  await oldRules.evaluate(el=>el.remove());
  for(const [w,h] of [[360,780],[384,854],[412,915],[780,360]])await checkBig(w,h,false);
  await page.addStyleTag({content:'.modal,.onboard{display:none!important} #bwOverlay *, #bonusStage * {animation:none!important}'});
  const dims=[[320,568],[360,640],[375,667],[390,844],[412,915],[432,960],[600,800],[800,1280],[1024,1366],[640,360],[915,412],[1280,800]];
  const errors=[];
  for(const [width,height] of dims){
    await page.setViewportSize({width,height});
    for(const tier of ['nice','big','mega','epic','jackpot','bonus']){
      await page.evaluate(t=>{DF.ui.showWinTier(t,1234567)},tier);
      await page.evaluate(async()=>{if(bwArt.src) await bwArt.decode(); await document.fonts.ready;});
      const issue=await page.evaluate(()=>[bwTitle,bwAmt,bwArt,document.querySelector('.bw-tap')].flatMap(el=>{
        const b=el.getBoundingClientRect(),dx=b.x+b.width/2-innerWidth/2;
        return b.width&&(Math.abs(dx)>0.5||b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight)?[[el.className,dx,b.top,b.bottom]]:[];
      }));
      if(issue.length)errors.push([width,tier,issue]);
      if(process.env.SHOTS&&width===390&&tier==='nice'){await page.waitForTimeout(1600);await page.screenshot({path:process.env.SHOTS+'nice.png',scale:'css'})}
      if(process.env.SHOTS&&width===390&&tier==='big'){await page.waitForTimeout(1750);await page.screenshot({path:process.env.SHOTS+'win.png',scale:'css'});}
      await page.evaluate(()=>bwOverlay.click());
    }
  }
  await page.evaluate(()=>{DF.bonus.runBonus(7)});
  await page.waitForTimeout(550);
  for(const [width,height] of dims){
    await page.setViewportSize({width,height});
    const issue=await page.evaluate(()=>[hnsSpin,hnsGrid,document.querySelector('.hns')].flatMap(el=>{
      const b=el.getBoundingClientRect(),dx=b.x+b.width/2-innerWidth/2;
      const split=innerWidth>innerHeight&&innerHeight<=600;
      const panel=document.querySelector('.hns').getBoundingClientRect();
      const button=hnsSpin.getBoundingClientRect(),grid=hnsGrid.getBoundingClientRect();
      const misplaced=split&&el.id ? (button.right>grid.left||button.left<panel.left||grid.right>panel.right||Math.abs(button.left+button.width/2-(hnsSpins.parentElement.parentElement.getBoundingClientRect().left+hnsSpins.parentElement.parentElement.offsetWidth/2))>1) : Math.abs(dx)>0.5;
      return misplaced||b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight?[[el.className,dx,b.top,b.bottom]]:[];
    }));
    if(issue.length)errors.push([width,'hold',issue]);
    if(process.env.SHOTS&&[390,640].includes(width))await page.screenshot({path:process.env.SHOTS+width+'.png',scale:'css'});
  }
  await page.setViewportSize({width:390,height:844});
  const paid=await page.evaluate(async()=>{
    const initial=DF.state.coins,won=DF.state.stats.totalWon;
    DF.state.settings.turbo=true;
    const end=Date.now()+60000;
    while(bonusStage.classList.contains('show')&&Date.now()<end){
      if(!hnsSpin.disabled){hnsSpin.click();hnsSpin.click()}
      await new Promise(r=>setTimeout(r,120));
    }
    const result={balance:DF.state.coins,initial,delta:DF.state.coins-initial,tracked:DF.state.stats.totalWon-won,shown:bwOverlay.classList.contains('show')};
    bwOverlay.click();return result
  });
  assert.ok(paid.shown&&paid.delta>0&&paid.balance===paid.initial+paid.tracked,JSON.stringify(paid));
  console.log('Bonus payout tracked',paid);
  console.log(errors.length,'layout errors',JSON.stringify(errors.slice(0,2)),JSON.stringify(errors.slice(-2)));
  assert.equal(errors.length,0);assert.deepEqual(errs,[]);
  console.log('PASS 6 win tiers and bonus on '+dims.length+' viewports');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
