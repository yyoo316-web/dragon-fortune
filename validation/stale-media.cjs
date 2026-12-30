'use strict';
// Simulate an Android Chrome session still controlled by the previous SW.
// Keep its tab open so the replacement worker cannot activate yet.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),old=fs.readFileSync(path.join(__dirname,'source/js_save_js'),'utf8'),legacySW=fs.readFileSync(path.join(__dirname,'source/legacy_sw.js'),'utf8');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.wav':'audio/wav','.png':'image/png','.ttf':'font/ttf'};
const samplePaths=['assets/audio/v3/spin_start.wav','assets/audio/v3/reel_motion.wav','assets/audio/v3/dragon_roar.wav','assets/audio/temple_music.wav','assets/symbols/dragon.webp','assets/symbols/A.webp','assets/bg/imperial-temple.webp'];
const version='?v=2.0.0-cache1',hash=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 let legacy=true;
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/seed')return res.end('<!doctype html><title>Seed synthetic progress</title>');
  if(!u.pathname.startsWith('/dragon-fortune/')){res.statusCode=404;return res.end();}
  const rel=u.pathname.slice('/dragon-fortune/'.length)||'index.html';
  if(rel==='sw.js'&&legacy){res.setHeader('content-type','text/javascript');return res.end(legacySW);}
  if(rel==='index.html'&&legacy){res.setHeader('content-type','text/html');return res.end('<!doctype html><script>navigator.serviceWorker.register("sw.js")</script>');}
  // Serve stale sentinel bytes at old unversioned asset paths before rollout.
  if(legacy&&samplePaths.includes(rel)){res.setHeader('content-type',mime[path.extname(rel)]);return res.end('obsolete-media:'+rel);}
  const file=path.join(root,rel);
  if(!file.startsWith(root+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end();}
  res.setHeader('content-type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('cache-control','no-cache');fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port,url=origin+'/dragon-fortune/index.html';
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  const hold=await context.newPage();await hold.goto(url);await hold.evaluate(async()=>{await navigator.serviceWorker.ready});await hold.waitForFunction(()=>!!navigator.serviceWorker.controller);
  const before=await hold.evaluate(async path=>await (await fetch(path)).text(),samplePaths[0]);assert.equal(before,'obsolete-media:'+samplePaths[0]);
  const page=await context.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));await page.goto(origin+'/seed');await page.evaluate(()=>{window.DF={}});await page.addScriptTag({content:old});
  await page.evaluate(()=>{const s=DF.state;Object.assign(s,{coins:98765,level:8,xp:17});s.stats.spins=53;s.dragon={power:51,ready:false,activations:3};Object.assign(s.onboarding,{phase:'complete',complete:true,welcomeClaimed:true,tutorialComplete:true});s.settings.musicEnabled=true;s.settings.muted=false;DF.save();DF.saveFlush()});
  legacy=false;
  const requested=new Set();page.on('request',r=>{const u=new URL(r.url());if(u.pathname.includes('/assets/'))requested.add(u.pathname+u.search)});
  await page.goto(url);await page.waitForFunction(()=>window.DF?.CFG?.VERSION==='2.0.1'&&DF.state?.coins===98765&&DF.engine);
  assert.equal(await page.evaluate(()=>!!navigator.serviceWorker.controller),true);
  await page.evaluate(async()=>{await DF.audio.preload()});
  // Verify exact shipped bytes for new sound, music, graphics even before worker activation.
  const observed=await page.evaluate(async paths=>Promise.all(paths.map(async p=>{const r=await fetch(p);const b=await r.arrayBuffer();const h=await crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('');})),samplePaths.map(p=>p+version));
  for(let i=0;i<samplePaths.length;i++)assert.equal(observed[i],hash(fs.readFileSync(path.join(root,samplePaths[i]))),samplePaths[i]);
  assert.ok([...requested].some(p=>p.includes('spin_start.wav'+version)),JSON.stringify([...requested]));
  assert.ok([...requested].some(p=>p.includes('dragon.webp'+version)),JSON.stringify([...requested]));
  assert.equal(await page.evaluate(()=>DF.state.coins),98765);
  assert.equal(await page.evaluate(()=>DF.state.level),8);
  assert.equal(await page.evaluate(()=>DF.state.dragon.power),51);
  console.log('PASS stale pre-2.0 worker still controlling page: all 7 media hashes match approved files; coins, level, dragon power preserved.');
  await hold.close();await page.close();
  const reopened=await context.newPage();await reopened.goto(url);await reopened.waitForFunction(()=>window.DF?.state?.coins===98765);
  await reopened.evaluate(async()=>{await navigator.serviceWorker.ready});await reopened.reload();await reopened.waitForFunction(()=>navigator.serviceWorker.controller&&window.DF?.state?.coins===98765);
  const final=await reopened.evaluate(async()=>{const r=await fetch('assets/audio/v3/spin_start.wav?v=2.0.0-cache1');const b=await r.arrayBuffer();return [...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')});
  assert.equal(final,hash(fs.readFileSync(path.join(root,samplePaths[0]))));assert.deepEqual(errs,[]);
  console.log('PASS closed and reopened game retains coins and exact new sound.');
 }finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
