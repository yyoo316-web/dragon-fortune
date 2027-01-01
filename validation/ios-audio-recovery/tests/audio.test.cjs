'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'), vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../public/js/audio.js'),'utf8');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(settings={}, options={}){
  const events={},docEvents={},starts=[],requests=[],gains=[],compressors=[],contexts=[],haptics=[];
  let wall=1000;
  class Context{
    constructor(){this.state=options.initialState||'running';this.destination={};this.currentTime=0;contexts.push(this)}
    createGain(){const g={gain:{value:0,setTargetAtTime(v){this.value=v}},connect(destination){this.output=destination},disconnect(){}};gains.push(g);return g}
    createDynamicsCompressor(){const c={threshold:{},knee:{},ratio:{},attack:{},release:{},connect(destination){this.output=destination}};compressors.push(c);return c}
    createBufferSource(){const s={context:this,loop:false,buffer:null,playbackRate:{value:1},connect(){},disconnect(){},start(){if(this.context?.state==='closed')throw Error('closed');starts.push(s)},stop(){s.stopped=true}};return s}
    decodeAudioData(data){return Promise.resolve(data)}
    resume(){if(this.rejectResume)return Promise.reject(Error('device unavailable'));if(this.hangResume)return new Promise(()=>{});this.state='running';return Promise.resolve()}
    close(){this.state='closed';return Promise.resolve()}
    addEventListener(name,fn){this.stateChanged=fn}
    setState(state){this.state=state;this.stateChanged?.()}

  }
  const ctx={DF:{state:{settings:{volume:.7,muted:false,musicEnabled:false,musicVolume:.35,...settings}}},window:{AudioContext:Context,addEventListener:(k,v)=>events[k]=v,DFDNative:{haptic:p=>haptics.push(p)}},location:{protocol:options.protocol||'capacitor:'},Date:{now:()=>wall},setTimeout,document:{hidden:!!options.hidden,addEventListener:(k,v)=>docEvents[k]=v},addEventListener:(k,v)=>events[k]=v,fetch:async url=>{requests.push(url);return {ok:!options.nonHttp,status:options.nonHttp?0:200,arrayBuffer:async()=>Object.assign(new String(url),{byteLength:url.length})}}};
  vm.runInNewContext(code,ctx);
  return {ctx,events,docEvents,starts,requests,gains,compressors,contexts,haptics,advance(ms){wall+=ms},settings:ctx.DF.state.settings,a:ctx.DF.audio};
}
test('music defaults silent, only loads after opt-in and gesture',async()=>{
  const r=setup();await r.a.preload();assert.ok(!r.requests.some(x=>x.endsWith('temple_music.wav?v=2.0.0-cache1')));
  r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();assert.equal(r.starts.length,0);
  r.settings.musicEnabled=true;r.a.applyVolume();await tick();
  assert.equal(r.starts.length,1);assert.equal(r.starts[0].loop,true);assert.ok(r.starts[0].buffer.endsWith('temple_music.wav?v=2.0.0-cache1'));
  const old=r.gains[0].gain.value;r.settings.musicVolume=.1;r.a.applyVolume();await tick();
  assert.equal(r.starts.length,1);assert.equal(r.gains[0].gain.value,old);assert.ok(r.gains[1].gain.value<.1);
});
test('mute suppresses music and reels; hidden page pauses active loops',async()=>{
  const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
  r.a.startReels();assert.equal(r.starts.length,2);r.settings.muted=true;r.a.applyVolume();
  assert.ok(r.starts.every(s=>s.stopped));assert.equal(r.a.play('spin'),false);
  r.settings.muted=false;r.a.applyVolume();await tick();r.a.startReels();assert.equal(r.starts.length,4);
  r.ctx.document.hidden=true;r.docEvents.visibilitychange();assert.ok(r.starts.every(s=>s.stopped));
  assert.equal(r.a.play('spin'),false);
});
test('reel loop stops without touching music and cannot duplicate',async()=>{
  const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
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
 const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.ok(r.requests.length>=20);assert.ok(r.requests.every(x=>x.endsWith('.wav?v=2.0.0-cache1')));
});


test('a gesture restores a zeroed gain after a missed visibility event',async()=>{
 const r=setup({}, {hidden:true});await r.a.preload();
 assert.equal(r.gains[0].gain.value,0);
 r.ctx.document.hidden=false;r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.gains[0].gain.value,.7);assert.equal(r.a.play('spin'),true);
});

test('sleep with a frozen running context triggers safe replacement on next gesture',async()=>{
 const r=setup({musicEnabled:true});await r.a.preload();
 r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();assert.equal(r.starts.length,1);
 const old=r.contexts[0],before=r.requests.length;
 r.a.startReels();r.advance(70000);r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(old.state,'closed');assert.equal(r.contexts.length,2);
 assert.ok(r.starts.slice(0,2).every(s=>s.stopped));assert.equal(r.requests.length,before);
 assert.equal(r.a.play('spin'),true);assert.equal(r.starts.at(-1).context,r.contexts[1]);
 assert.equal(r.gains[3].gain.value,.7);assert.ok(r.starts.some(s=>s.context===r.contexts[1]&&s.loop));
});

test('well-running foreground audio is not rebuilt after long idle',async()=>{
 const r=setup();await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});
 r.advance(70000);r.contexts[0].currentTime=70;r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.contexts.length,1);assert.equal(r.a.play('spin'),true);
});

test('closed audio context is never reused after wake',async()=>{
 const r=setup();await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});
 r.contexts[0].state='closed';r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});

test('long hidden-to-visible cycle recovers on gesture and respects sound preferences',async()=>{
 const r=setup({musicEnabled:true});await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 r.ctx.document.hidden=true;r.docEvents.visibilitychange();r.advance(8000);
 r.ctx.document.hidden=false;r.docEvents.visibilitychange();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.contexts.length,2);assert.equal(r.contexts[0].state,'closed');
 assert.equal(r.a.play('spin'),true);
 r.settings.muted=true;r.a.applyVolume();r.events.blur();r.advance(4000);r.events.focus();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.a.play('spin'),false);assert.equal(r.settings.muted,true);assert.equal(r.settings.musicEnabled,true);
});

test('interrupted audio resumes and stubborn device failure rebuilds on retry',async()=>{
 const r=setup();await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});
 r.contexts[0].state='interrupted';r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.contexts[1].state,'running');assert.equal(r.contexts.length,2);
 r.contexts[1].state='suspended';r.contexts[1].rejectResume=true;r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();assert.equal(r.contexts.length,3);assert.equal(r.a.play('spin'),true);
});

test('unresolved resume is replaced on next user interaction after timeout',async()=>{
 const r=setup({musicEnabled:false});await r.a.preload();r.events.pointerdown({isTrusted:true,pointerType:'mouse'});
 r.contexts[0].state='suspended';r.contexts[0].hangResume=true;r.events.pointerdown({isTrusted:true,pointerType:'mouse'});
 r.advance(1800);r.events.pointerdown({isTrusted:true,pointerType:'mouse'});await tick();
 assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});

test('explicit sound check starts the existing roar asset without modifying sound settings',async()=>{
 const r=setup();await r.a.preload();
 assert.equal(await r.a.testSound(),'started');assert.equal(r.contexts.length,2);
 assert.ok(r.starts.at(-1).buffer.endsWith('dragon_roar.wav?v=2.0.0-cache1'));
 assert.equal(r.settings.volume,.7);assert.equal(r.settings.musicEnabled,false);
 r.settings.muted=true;
 assert.equal(await r.a.testSound(),'sound-off');assert.equal(r.contexts.length,2);
});

test('native iOS inactive/active with no visibility event restores fresh audio on first touchend',async()=>{
  const r=setup({musicEnabled:true,haptics:true});await r.a.preload();
  r.events.touchend({isTrusted:true});await tick();
  r.a.startReels();const first=r.contexts[0];assert.equal(r.starts.length,2);
  r.events['dfd-native-state']({detail:{active:false}});
  assert.ok(r.starts.every(s=>s.stopped));assert.equal(r.gains[0].gain.value,0);
  assert.equal(r.a.play('spin'),false);r.a.haptic('success');assert.equal(r.haptics.length,0);
  r.advance(30000);r.events['dfd-native-state']({detail:{active:true}});
  assert.equal(r.a.play('spin'),false);assert.equal(r.contexts.length,1);
  r.events.pointerdown({isTrusted:true,pointerType:'touch'});assert.equal(r.contexts.length,1);
  r.events.touchend({isTrusted:true});await tick();
  assert.equal(first.state,'closed');assert.equal(r.contexts.length,2);
  assert.equal(r.a.play('spin'),true);r.a.haptic('success');assert.deepEqual(r.haptics,['success']);
  assert.equal(r.settings.musicEnabled,true);
});
test('fast native interruption with seemingly running context still rebuilds',async()=>{
  const r=setup();await r.a.preload();r.events.click({isTrusted:true});
  r.events['dfd-native-state']({detail:{active:false}});r.advance(25);r.events['dfd-native-state']({detail:{active:true}});
  r.events.click({isTrusted:true});await tick();assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});
test('trusted visible gesture recovers from missed native active event; synthetic click does not',async()=>{
  const r=setup();await r.a.preload();r.events.click({isTrusted:true});
  r.events['dfd-native-state']({detail:{active:false}});
  r.events.click({isTrusted:false});assert.equal(r.a.play('spin'),false);
  r.ctx.document.hidden=true;r.events.touchend({isTrusted:true});assert.equal(r.contexts.length,1);
  r.ctx.document.hidden=false;r.events.touchend({isTrusted:true});await tick();
  assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});
test('WebKit interrupted statechange remains recoverable even when underlying context reports running again',async()=>{
  const r=setup();await r.a.preload();r.events.click({isTrusted:true});
  r.contexts[0].setState('interrupted');r.contexts[0].setState('running');
  assert.equal(r.a.play('spin'),false);r.events.click({isTrusted:true});await tick();
  assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});
test('Capacitor media handler with non-HTTP status zero still decodes original WAVs',async()=>{
  const r=setup({}, {nonHttp:true});await r.a.preload();r.events.touchend({isTrusted:true});await tick();
  assert.equal(r.a.play('dragonRoar'),true);
});
test('native background recovery respects mute and existing music volume',async()=>{
  const r=setup({muted:true,musicEnabled:true,musicVolume:.14});await r.a.preload();r.events.click({isTrusted:true});
  r.events['dfd-native-state']({detail:{active:false}});r.events['dfd-native-state']({detail:{active:true}});
  r.events.click({isTrusted:true});await tick();assert.equal(r.a.play('spin'),false);
  assert.equal(r.starts.length,0);assert.equal(r.settings.muted,true);assert.equal(r.settings.musicVolume,.14);
});
test('pagehide/pageshow restoration only occurs on a trusted gesture',async()=>{
  const r=setup();await r.a.preload();r.events.click({isTrusted:true});r.events.pagehide();r.events.pageshow();
  assert.equal(r.a.play('spin'),false);r.events.click({isTrusted:true});await tick();
  assert.equal(r.contexts.length,2);assert.equal(r.a.play('spin'),true);
});
