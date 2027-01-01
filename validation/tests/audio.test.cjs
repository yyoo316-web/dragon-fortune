'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../../js/audio.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(settings={}){
  const events={},docEvents={},starts=[],requests=[],gains=[],compressors=[];
  class Context{
    constructor(){this.state='running';this.destination={};this.currentTime=0}
    createGain(){const g={gain:{value:0,setTargetAtTime(v){this.value=v}},connect(destination){this.output=destination},disconnect(){}};gains.push(g);return g}
    createDynamicsCompressor(){const c={threshold:{},knee:{},ratio:{},attack:{},release:{},connect(destination){this.output=destination}};compressors.push(c);return c}
    createBufferSource(){const s={loop:false,buffer:null,playbackRate:{value:1},connect(){},disconnect(){},start(){starts.push(s)},stop(){s.stopped=true}};return s}
    decodeAudioData(data){return Promise.resolve(data)}
    resume(){return Promise.resolve()}
  }
  const ctx={DF:{state:{settings:{volume:.7,muted:false,musicEnabled:false,musicVolume:.35,...settings}}},window:{AudioContext:Context},document:{hidden:false,addEventListener:(k,v)=>docEvents[k]=v},addEventListener:(k,v)=>events[k]=v,fetch:async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>Object.assign(new String(url),{byteLength:url.length})}}};
  vm.runInNewContext(code,ctx);
  return {ctx,events,docEvents,starts,requests,gains,compressors,settings:ctx.DF.state.settings,a:ctx.DF.audio};
}
test('music defaults silent, only loads after opt-in and gesture',async()=>{
  const r=setup();await r.a.preload();assert.ok(!r.requests.some(x=>x.endsWith('temple_music.wav?v=2.0.2-rc1')));
  r.events.pointerdown();await tick();assert.equal(r.starts.length,0);
  r.settings.musicEnabled=true;r.a.applyVolume();await tick();
  assert.equal(r.starts.length,1);assert.equal(r.starts[0].loop,true);assert.ok(r.starts[0].buffer.endsWith('temple_music.wav?v=2.0.2-rc1'));
  const old=r.gains[0].gain.value;r.settings.musicVolume=.1;r.a.applyVolume();await tick();
  assert.equal(r.starts.length,1);assert.equal(r.gains[0].gain.value,old);assert.ok(r.gains[1].gain.value<.1);
});
test('mute suppresses music and reels; hidden page pauses active loops',async()=>{
  const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown();await tick();
  r.a.startReels();assert.equal(r.starts.length,2);r.settings.muted=true;r.a.applyVolume();
  assert.ok(r.starts.every(s=>s.stopped));assert.equal(r.a.play('spin'),false);
  r.settings.muted=false;r.a.applyVolume();await tick();r.a.startReels();assert.equal(r.starts.length,4);
  r.ctx.document.hidden=true;r.docEvents.visibilitychange();assert.ok(r.starts.every(s=>s.stopped));
  assert.equal(r.a.play('spin'),false);
});
test('reel loop stops without touching music and cannot duplicate',async()=>{
  const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown();await tick();
  r.a.startReels();r.a.startReels();assert.equal(r.starts.length,3);assert.equal(r.starts[1].stopped,true);
  r.a.stopReels();assert.equal(r.starts[2].stopped,true);assert.equal(r.starts[0].stopped,undefined);
});

test('music and effects are routed through the same peak control bus',async()=>{
  const r=setup();await r.a.preload();
  assert.equal(r.compressors.length,1);
  assert.equal(r.gains[0].output,r.compressors[0]);
  assert.equal(r.gains[1].output,r.compressors[0]);
  assert.equal(r.compressors[0].threshold.value,-9);
  assert.equal(r.compressors[0].ratio.value,4);
});

test('all requested WAV files use the immutable hotfix URL, never a stale unversioned key',async()=>{
 const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown();await tick();
 assert.ok(r.requests.length>=20);assert.ok(r.requests.every(x=>x.endsWith('.wav?v=2.0.2-rc1')));
});
