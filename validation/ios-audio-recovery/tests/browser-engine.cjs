'use strict';
// Run against the bundled iOS audio implementation and the unchanged WAVs.
// Native interruption delivery is simulated; real WKWebView/device sound needs a physical iPhone.
const {chromium,webkit}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const here=path.resolve(__dirname,'..');
const localAssets=path.join(here,'public','assets','audio');
const assets=fs.existsSync(localAssets)?localAssets:path.resolve(here,'../../assets/audio');
const baseline=path.join(here,'baseline.js');
const html=(original)=>`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><button id="play">PLAY</button><button id="check">TEST SOUND</button><div id="status"></div><script>
window.DF={state:{settings:{volume:.7,muted:false,musicEnabled:false,musicVolume:.35,haptics:true}}};
</script><script src="/${original?'baseline':'fixed'}.js"></script><script>
document.getElementById('play').onclick=()=>{window.played=DF.audio.play('dragonRoar')};
document.getElementById('check').onclick=async()=>{document.getElementById('status').textContent=await DF.audio.testSound()};
</script>`;
(async()=>{
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/before'||u.pathname==='/after'){res.setHeader('Content-Type','text/html');return res.end(html(u.pathname==='/before'))}
  if(u.pathname==='/baseline.js'||u.pathname==='/fixed.js'){res.setHeader('Content-Type','text/javascript');return fs.createReadStream(u.pathname==='/baseline.js'?baseline:path.join(here,'public/js/audio.js')).pipe(res)}
  if(/^\/assets\/audio\/[\w_]+\.wav$/.test(u.pathname)){const p=path.join(assets,path.basename(u.pathname));if(fs.existsSync(p)){res.setHeader('Content-Type','audio/wav');return fs.createReadStream(p).pipe(res)}}
  res.statusCode=404;res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port;
 try{
 for(const name of (process.env.BROWSERS||'chromium,webkit').split(',')){
  const kind={chromium,webkit}[name];assert.ok(kind);
  const b=await kind.launch({headless:true,...(name==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),...(name==='chromium'?{args:['--no-sandbox']}:{})});
  try{
   const ctx=await b.newContext({viewport:{width:430,height:932},isMobile:true,hasTouch:true});
   await ctx.addInitScript(()=>{
     window.testAnalyser=new WeakMap();
     const C=window.AudioContext||window.webkitAudioContext;
     const orig=C.prototype.createDynamicsCompressor;
     C.prototype.createDynamicsCompressor=function(...args){
       const bus=orig.apply(this,args),analyser=this.createAnalyser();
       analyser.fftSize=1024;bus.connect(analyser);window.testAnalyser.set(this,analyser);return bus;
     }
   });
   const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto(url+'/before');await p.evaluate(async()=>{await DF.audio.preload();window.closedOriginal=DF.audio.init();await closedOriginal.close()});
   assert.equal(await p.evaluate(()=>DF.audio.init()===closedOriginal&&closedOriginal.state==='closed'),true);
   console.log(name,'REPRO old iOS implementation reuses a closed context');
   await p.goto(url+'/after');await p.evaluate(()=>DF.audio.preload());
   const settings=await p.evaluate(()=>JSON.stringify(DF.state.settings));
   await p.locator('#check').tap();await p.waitForFunction(()=>document.getElementById('status').textContent==='started',null,{timeout:10000});
   const peak=await p.evaluate(async()=>{
     const a=testAnalyser.get(DF.audio.init()),d=new Float32Array(a.fftSize);let max=0;
     for(let i=0;i<30;i++){a.getFloatTimeDomainData(d);for(const v of d)max=Math.max(max,Math.abs(v));await new Promise(r=>setTimeout(r,20))}
     return max;
   });
   assert.ok(peak>0.001,JSON.stringify({name,peak}));
   console.log(name,'PASS TEST SOUND original WAV nonzero PCM',peak.toFixed(5));
   await p.evaluate(async()=>{
     window.beforeContext=DF.audio.init();
     window.dispatchEvent(new CustomEvent('dfd-native-state',{detail:{active:false}}));
     await beforeContext.close();
     window.dispatchEvent(new CustomEvent('dfd-native-state',{detail:{active:true}}));
   });
   await p.locator('#play').tap();
   await p.waitForFunction(()=>DF.audio.init()!==beforeContext&&DF.audio.init().state==='running',null,{timeout:10000});
   assert.equal(await p.evaluate(()=>window.played),true);
   assert.equal(await p.evaluate(()=>JSON.stringify(DF.state.settings)),settings);
   console.log(name,'PASS first touch after native inactive, closed context, active; audio and settings restored');
   await p.evaluate(()=>{
     window.beforeContext=DF.audio.init();
     window.dispatchEvent(new CustomEvent('dfd-native-state',{detail:{active:false}}));
     window.dispatchEvent(new CustomEvent('dfd-native-state',{detail:{active:true}}));
   });
   await p.locator('#play').tap();
   await p.waitForFunction(()=>DF.audio.init()!==beforeContext&&DF.audio.init().state==='running',null,{timeout:10000});
   assert.equal(await p.evaluate(()=>window.played),true);
   assert.deepEqual(errors,[]);console.log(name,'PASS apparently running context replaced after native interruption; no runtime errors');
  }finally{await b.close()}
 }
 }finally{server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
