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
  await page.goto(origin+'/seed');await page.evaluate(()=>{window.DF={}});await page.addScriptTag({content:old});
  await page.evaluate(()=>{const s=DF.state;Object.assign(s,{coins:98765,level:8,xp:17,betIdx:2});s.stats.spins=53;s.dragon={power:51,ready:false,activations:3};Object.assign(s.onboarding,{phase:'complete',complete:true,welcomeClaimed:true,tutorialComplete:true});s.ach.first_spin=true;s.settings.muted=true;s.retention.daily={lastClaimDate:null,streak:0,totalClaims:3};DF.save();DF.saveFlush()});
  await page.goto(url);await page.waitForFunction(()=>window.DF?.CFG?.VERSION==='3.0.0-alpha1'&&DF.state?.coins===98765&&DF.engine);
  const first=await page.evaluate(()=>({coins:DF.state.coins,level:DF.state.level,xp:DF.state.xp,spins:DF.state.stats.spins,muted:DF.state.settings.muted,onboarding:DF.state.onboarding.complete,dragon:DF.state.dragon.power,claims:DF.state.retention.daily.totalClaims,bet:DF.state.betIdx,backup:JSON.parse(localStorage.getItem('dfd_v6_backup')).coins}));
  assert.deepEqual(first,{coins:98765,level:8,xp:17,spins:53,muted:true,onboarding:true,dragon:51,claims:3,bet:2,backup:98765});
  console.log('PASS browser legacy save -> 3.0 alpha boot: '+JSON.stringify(first));
  await page.evaluate(async()=>{await navigator.serviceWorker.ready});await page.reload();await page.waitForFunction(()=>navigator.serviceWorker.controller&&window.DF?.state?.coins===98765);
  console.log('PASS service worker controlled reload retains production-key data');
  await context.setOffline(true);await page.reload({waitUntil:'load'});await page.waitForFunction(()=>window.DF?.state?.coins===98765&&DF.CFG.VERSION==='3.0.0-alpha1');
  console.log('PASS offline reload retains data and version');await context.setOffline(false);
  await page.evaluate(()=>{DF.state.settings.musicEnabled=true;DF.state.settings.musicVolume=.2;DF.save();DF.saveFlush()});
  await page.reload();await page.waitForFunction(()=>window.DF?.state?.settings.musicEnabled===true&&DF.state.settings.musicVolume===.2);
  console.log('PASS settings persist after reload');
  await page.evaluate(()=>document.querySelectorAll('.modal.show').forEach(x=>x.classList.remove('show')));
  await page.locator('#settingsBtn').click();
  await page.selectOption('#v3Language','pt');
  await page.waitForFunction(()=>document.documentElement.lang==='pt'&&document.querySelector('#spinBtn').textContent==='GIRAR');
  assert.equal(await page.locator('#settingsModal h2').textContent(),'Definições');
  await page.selectOption('#v3Graphics','low');
  await page.waitForFunction(()=>document.body.classList.contains('v3-lite'));
  await page.screenshot({path:'validation-preview-pt.png',fullPage:true});
  await page.reload();
  await page.waitForFunction(()=>DF.presentation.language()==='pt'&&document.body.classList.contains('v3-lite'));
  assert.equal(await page.evaluate(()=>DF.state.coins),98765);
  await page.evaluate(()=>document.querySelectorAll('.modal.show').forEach(x=>x.classList.remove('show')));
  await page.locator('#settingsBtn').click();
  await page.selectOption('#v3Language','en');
  await page.waitForFunction(()=>document.querySelector('#spinBtn').textContent==='Spin');
  await page.locator('#settingsModal .close-x').click();
  await page.screenshot({path:'validation-preview-en.png',fullPage:true});
  console.log('PASS Portuguese, English switch, low graphics and save preservation');
  await page.evaluate(()=>{localStorage.setItem('dfd_v6','{"coins":null}');});
  // Reload without an unload flush; existing backup is valid.
  await page.reload();await page.waitForFunction(()=>window.DF?.state?.coins===98765);
  assert.equal(await page.evaluate(()=>localStorage.getItem('dfd_v6_recovery_raw')),'{"coins":null}');
  console.log('PASS corrupted primary restores and archives original bytes');
  assert.deepEqual(errs,[]);console.log('PASS no uncaught JavaScript errors');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
