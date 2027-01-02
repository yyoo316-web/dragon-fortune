const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(__dirname,'..'),baseline=path.join(root,'.baseline');
let active=baseline;
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.wav':'audio/wav','.ttf':'font/ttf'};
const server=http.createServer((req,res)=>{let name;try{name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400);return res.end()}let f=path.resolve(active,'.'+name);if(f===active||name==='/')f=path.join(active,'index.html');if(!f.startsWith(active+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');fs.createReadStream(f).pipe(res)});
(async()=>{
await new Promise(resolve=>server.listen(8768,'127.0.0.1',resolve));
let browser;try{
browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1,hasTouch:true});
const url='http://127.0.0.1:8768/index.html';let page=await context.newPage();
const checkVersion=async v=>page.waitForFunction(v=>window.DF?.CFG?.VERSION==='2.0.3'&&(v==='motion1'?document.body.dataset.motionBuild==='motion1':!document.body.dataset.motionBuild),v,{timeout:30000});
const open=async v=>{await page.goto(url);await checkVersion(v)};
const ready=async()=>{await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.waitForFunction(()=>!!navigator.serviceWorker.controller,undefined,{timeout:30000})};
await open('2.0.3');await ready();await checkVersion('2.0.3');
await page.evaluate(()=>{DF.state.coins=4567.875;DF.state.level=3;DF.state.xp=77;DF.state.stats.spins=202;DF.state.settings.muted=true;DF.state.settings.volume=.3;DF.state.ach.first_spin=123;DF.save();DF.saveFlush()});
active=root;await page.reload();await checkVersion('motion1');
let s=await page.evaluate(()=>JSON.parse(JSON.stringify(DF.state)));
assert.equal(s.coins,4567.875);assert.equal(s.level,3);assert.equal(s.xp,77);assert.equal(s.stats.spins,202);assert.equal(s.settings.volume,.3);assert.equal(s.settings.muted,true);assert.equal(s.ach.first_spin,123);
await page.locator('#storeBtn').click();await page.locator('#refillClaimBtn').click();
assert.equal(await page.evaluate(()=>DF.state.coins),6067.875);
const stamp=await page.evaluate(()=>DF.state.retention.refill.lastClaimAt);
assert.ok(stamp);
await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()});await page.close();page=await context.newPage();await open('motion1');await ready();await checkVersion('motion1');assert.equal(await page.evaluate(()=>DF.state.retention.refill.lastClaimAt),stamp);
await context.setOffline(true);await page.reload();await checkVersion('motion1');assert.equal(await page.evaluate(()=>DF.state.coins),6067.875);await context.setOffline(false);
active=baseline;await page.reload();await checkVersion('2.0.3');assert.equal(await page.evaluate(()=>DF.state.coins),6067.875);assert.equal(await page.evaluate(()=>DF.state.retention.refill.lastClaimAt),stamp);
await page.evaluate(()=>{DF.state.coins+=12;DF.save();DF.saveFlush()});
active=root;await page.reload();await checkVersion('motion1');assert.equal(await page.evaluate(()=>DF.state.coins),6079.875);assert.equal(await page.evaluate(()=>DF.state.retention.refill.lastClaimAt),stamp);
await page.locator('#storeBtn').click();assert.equal(await page.locator('#refillClaimBtn').isEnabled(),false);
console.log('PASS: actual 2.0.3 cached-origin upgrade, balance/XP/settings/achievements, optional refill, offline restart, rollback to 2.0.3 and re-upgrade with cooldown preserved.');
}finally{if(browser)await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
