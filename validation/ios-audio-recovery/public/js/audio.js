/* Dragon Fortune Deluxe v6.0 — asset-first audio engine + procedural fallback
   Main gameplay cues use pre-rendered WAV assets for consistent, low-latency sound.
   Legacy synthesis helpers remain as subtle fallback/accent layers. */
(function(){
'use strict';
const St=DF.state;
let ac=null, master=null, musicGain=null, musicSource=null, reelSource=null, musicBuffer=null, musicLoad=null, unlocked=false;
const buffers=new Map();
let preloadPromise=null;
let nativeInactive=false, inVault=false;
// WKWebView AudioContext can survive a native interruption in a closed, interrupted or frozen state.
// Rebuild it on a real gesture, without touching any persisted game settings.
let needsRecovery=false, backgroundAt=document.hidden?Date.now():null;
let lastGestureWall=null,lastGestureClock=null,resumePending=null;
const RECOVERY_IDLE_MS=10000, BACKGROUND_MS=2000, RESUME_TIMEOUT_MS=1500;
const FILES={
  click:'assets/audio/ui_click.wav?v=2.0.0-cache1', spin:'assets/audio/spin_start.wav?v=2.0.0-cache1', reel:'assets/audio/reel_motion.wav?v=2.0.0-cache1',
  stop1:'assets/audio/reel_stop_1.wav?v=2.0.0-cache1', stop2:'assets/audio/reel_stop_2.wav?v=2.0.0-cache1', stop3:'assets/audio/reel_stop_3.wav?v=2.0.0-cache1',
  stop4:'assets/audio/reel_stop_4.wav?v=2.0.0-cache1', stop5:'assets/audio/reel_stop_5.wav?v=2.0.0-cache1',
  coin:'assets/audio/coin.wav?v=2.0.0-cache1', lose:'assets/audio/lose.wav?v=2.0.0-cache1', anticipation:'assets/audio/anticipation.wav?v=2.0.0-cache1',
  small:'assets/audio/win_small.wav?v=2.0.0-cache1', big:'assets/audio/win_big.wav?v=2.0.0-cache1', mega:'assets/audio/win_mega.wav?v=2.0.0-cache1', epic:'assets/audio/win_epic.wav?v=2.0.0-cache1',
  jackpot:'assets/audio/jackpot.wav?v=2.0.0-cache1', bonus:'assets/audio/bonus_trigger.wav?v=2.0.0-cache1', fs:'assets/audio/free_spins.wav?v=2.0.0-cache1', level:'assets/audio/level_up.wav?v=2.0.0-cache1',
  dragonReady:'assets/audio/dragon_ready.wav?v=2.0.0-cache1', dragonRoar:'assets/audio/dragon_roar.wav?v=2.0.0-cache1', dragonFire:'assets/audio/dragon_fire.wav?v=2.0.0-cache1'
};
function init(){
  if(ac&&ac.state==='closed')disposeContext();
  if(ac)return ac;
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    // Shared safety bus reduces peaks when several mechanical sounds overlap.
    let output=ac.destination;
    if(typeof ac.createDynamicsCompressor==='function'){
      const bus=ac.createDynamicsCompressor();
      bus.threshold.value=-9;bus.knee.value=12;bus.ratio.value=4;bus.attack.value=.004;bus.release.value=.16;
      bus.connect(ac.destination);output=bus;
    }
    master=ac.createGain();master.gain.value=effectsOff()?0:St.settings.volume;master.connect(output);
    musicGain=ac.createGain();musicGain.gain.value=0;musicGain.connect(output);
    const c=ac;let wasRunning=c.state==='running';
    const stateChanged=()=>{
      if(c!==ac)return;
      if(c.state==='running'){wasRunning=true;return}
      if(unlocked&&(c.state==='interrupted'||c.state==='closed'||(wasRunning&&c.state==='suspended'))){
        needsRecovery=true;
        if(master)master.gain.value=0;
        stopMusic();stopReels();
      }
    };
    if(typeof c.addEventListener==='function')c.addEventListener('statechange',stateChanged);
    else c.onstatechange=stateChanged;
  }catch(e){disposeContext()}
  return ac;
}
function disposeContext(){
  const old=ac;
  stopMusic();stopReels();
  ac=null;master=null;musicGain=null;resumePending=null;
  // Decoded AudioBuffers are independent of AudioContexts and can be reused.
  // In-flight decoders may fail against a closed context; preload will retry.
  musicLoad=null;preloadPromise=null;
  lastGestureWall=null;lastGestureClock=null;
  if(old&&old.state!=='closed'){try{Promise.resolve(old.close()).catch(()=>{})}catch(e){}}
}
function resume(fromGesture=false){
  const c=init();if(!c)return Promise.resolve(false);
  if(c.state==='running')return Promise.resolve(true);
  if(resumePending?.context===c&&!fromGesture)return resumePending.promise;
  let attempt;
  try{attempt=c.resume()}catch(e){needsRecovery=true;return Promise.resolve(false)}
  const record={context:c,since:resumePending?.context===c?resumePending.since:Date.now(),promise:null};
  record.promise=Promise.resolve(attempt).then(()=>{
    if(c===ac&&resumePending===record&&c.state!=='running')needsRecovery=true;
    return c===ac&&c.state==='running';
  },()=>{if(c===ac&&resumePending===record&&c.state!=='running')needsRecovery=true;return false})
    .finally(()=>{if(resumePending===record)resumePending=null});
  resumePending=record;
  return record.promise;
}
function stopLoop(source){if(source){try{source.stop();source.disconnect()}catch(e){}}}
function stopMusic(){stopLoop(musicSource);musicSource=null}
function stopReels(){stopLoop(reelSource);reelSource=null}
const off=()=>nativeInactive||document.hidden||St.settings.muted||St.settings.volume<=0;
const effectsOff=()=>needsRecovery||off();
const wantsMusic=()=>unlocked&&!needsRecovery&&!nativeInactive&&!document.hidden&&!St.settings.muted&&St.settings.musicEnabled&&St.settings.musicVolume>0;
async function syncMusic(){
  if(!wantsMusic()){stopMusic();return}
  const c=init();if(!c)return;
  musicGain.gain.setTargetAtTime(St.settings.musicVolume*(inVault ? .24 : .48),c.currentTime,.09);
  if(musicSource||musicLoad)return;
  try{
    if(!musicBuffer){
      const pending=loadWav(c,'assets/audio/temple_music.wav?v=2.0.0-cache1');
      musicLoad=pending;
      try{const decoded=await pending;if(c===ac)musicBuffer=decoded}
      finally{if(musicLoad===pending)musicLoad=null}
    }
    if(c!==ac||!musicBuffer||!wantsMusic()||musicSource)return;
    const src=c.createBufferSource();src.buffer=musicBuffer;src.loop=true;src.connect(musicGain);src.start();musicSource=src;
  }catch(e){}
}
function unlock(force=false,gesture=false){
  // A trusted visible touch is evidence that the native view is active;
  // tolerate a missed Capacitor resume notification.
  if(gesture===true&&!document.hidden&&nativeInactive){nativeInactive=false;needsRecovery=true}
  if(document.hidden||nativeInactive)return Promise.resolve(false);
  const now=Date.now();
  const idle=lastGestureWall===null?0:now-lastGestureWall;
  const elapsed=ac&&lastGestureClock!==null?Math.max(0,(ac.currentTime-lastGestureClock)*1000):idle;
  const stalled=idle>=RECOVERY_IDLE_MS&&elapsed<idle-RECOVERY_IDLE_MS/2;
  const timedOut=resumePending&&now-resumePending.since>=RESUME_TIMEOUT_MS;
  const backgrounded=backgroundAt!==null&&now-backgroundAt>=BACKGROUND_MS;
  if(force===true||needsRecovery||stalled||timedOut||backgrounded||ac?.state==='closed'||ac?.state==='interrupted'){
    disposeContext();needsRecovery=false;
  }
  backgroundAt=null;unlocked=true;
  const c=init();if(!c)return Promise.resolve(false);
  lastGestureWall=now;lastGestureClock=c.currentTime;
  const ready=resume(true);
  // The previous gain may have been set to zero while hidden; re-apply on
  // every actual gesture, even if the browser skipped visibilitychange.
  applyVolume();preload();
  return ready;
}
function applyVolume(){
  if(master)master.gain.value=effectsOff()?0:St.settings.volume;
  if(effectsOff())stopReels();
  syncMusic();
}
function startReels(){
  stopReels();if(effectsOff())return;
  const c=init(),b=buffers.get('reel');if(!c||!b)return;
  try{const src=c.createBufferSource(),g=c.createGain();src.buffer=b;src.loop=true;g.gain.value=.62;src.connect(g);g.connect(master);src.start();reelSource=src}catch(e){}
}
function background(hard=false){
  if(backgroundAt===null)backgroundAt=Date.now();
  if(hard&&unlocked)needsRecovery=true;
  // Native background may precede document.hidden in WKWebView.
  if(hard){if(master)master.gain.value=0;stopMusic();stopReels()}
}
function foreground(){
  if(document.hidden||nativeInactive)return;
  if(backgroundAt!==null&&Date.now()-backgroundAt>=BACKGROUND_MS)needsRecovery=true;
  // Recreate on the next user activation, rather than creating a blocked
  // context on a passive focus event. Restore gains for a short interruption.
  applyVolume();if(unlocked&&!needsRecovery)resume();
}
window.addEventListener('dfd-native-state',e=>{
  if(typeof e.detail?.active!=='boolean')return;
  const wasInactive=nativeInactive;nativeInactive=!e.detail.active;
  if(nativeInactive){background(true);applyVolume()}
  else {if(wasInactive&&unlocked)needsRecovery=true;foreground()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){background(true);applyVolume()}else foreground()});
addEventListener('blur',()=>background());
addEventListener('focus',foreground);
addEventListener('pagehide',()=>background(true));
addEventListener('pageshow',foreground);
// Capacitor's iOS media handler can return a non-HTTP URLResponse for WAVs.
async function loadWav(c,url){
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok && !(response.status===0 && location.protocol==='capacitor:')){
    throw new Error('Audio response '+response.status);
  }
  const data=await response.arrayBuffer();
  if(!data.byteLength)throw new Error('Empty audio file');
  return c.decodeAudioData(data);
}
async function preload(){
  if(preloadPromise)return preloadPromise;
  const c=init();
  if(!c)return;
  const pending=Object.entries(FILES).filter(([name])=>!buffers.has(name));
  if(!pending.length)return;
  const batch=Promise.all(pending.map(async([name,url])=>{
    try{const decoded=await loadWav(c,url);if(c===ac)buffers.set(name,decoded)}
    catch(error){console.warn('Audio unavailable',name,String(error))}
  })).finally(()=>{if(preloadPromise===batch)preloadPromise=null});
  preloadPromise=batch;return batch;
}

function play(name,{volume=1,rate=1,delay=0,group}={}){
  if(effectsOff())return false;const c=init();if(!c)return false;resume();
  const b=buffers.get(name);if(!b)return false;
  try{const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.playbackRate.value=rate;g.gain.value=volume;
    if(group){group.add(s);s.onended=()=>group.delete(s)}s.connect(g);g.connect(master);s.start(c.currentTime+Math.max(0,delay));return true}catch(e){return false}
}
/* lightweight synthesis kept for fallbacks and accents */
function tone(f,d=.12,t='sine',v=.08,dl=0){if(effectsOff())return;try{const c=init();if(!c)return;const s=c.currentTime+dl,o=c.createOscillator(),g=c.createGain();
  o.type=t;o.frequency.setValueAtTime(f,s);g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(g);g.connect(master);o.start(s);o.stop(s+d+.03)}catch(e){}}
function sweep(f1,f2,d=.6,t='sawtooth',v=.06,dl=0){if(effectsOff())return;try{const c=init();if(!c)return;const s=c.currentTime+dl,o=c.createOscillator(),g=c.createGain();
  o.type=t;o.frequency.setValueAtTime(f1,s);o.frequency.exponentialRampToValueAtTime(f2,s+d);g.gain.setValueAtTime(v,s);g.gain.exponentialRampToValueAtTime(.0001,s+d);o.connect(g);g.connect(master);o.start(s);o.stop(s+d+.05)}catch(e){}}
function noise(d=.15,v=.05,dl=0,fq=900){if(effectsOff())return;try{const c=init();if(!c)return;const s=c.currentTime+dl,b=c.createBuffer(1,c.sampleRate*d,c.sampleRate),dt=b.getChannelData(0);
  for(let i=0;i<dt.length;i++)dt[i]=(Math.random()*2-1)*(1-i/dt.length);const src=c.createBufferSource();src.buffer=b;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;
  const g=c.createGain();g.gain.value=v;src.connect(f);f.connect(g);g.connect(master);src.start(s)}catch(e){}}
function coinClink(dl=0,v=.09){if(!play('coin',{volume:Math.min(1,v/.09),delay:dl})){const f=1900+Math.random()*900;tone(f,.09,'triangle',v,dl);tone(f*1.51,.07,'triangle',v*.6,dl+.005)}}
function coinShower(n,sp=1.4){for(let i=0;i<n;i++)coinClink(Math.random()*sp,.045+Math.random()*.04)}
function leverSnd(){if(!play('spin',{volume:.92})){noise(.22,.12,0,430);sweep(180,70,.25,'sawtooth',.07)}}
function stopSnd(i){if(!play('stop'+(i+1),{volume:.9})){noise(.09,.13,0,600+i*200);tone(300+i*140,.08,'square',.08);tone(85,.13,'sine',.15)}}
function riser(d=1.1){if(!play('anticipation',{volume:.4}))tone(220,.15,'sine',.025)}
function winTune(big=false){if(!play(big?'big':'small',{volume:big?1:.86})){
  const n=big?[523,659,784,1047,1319,1568,2093]:[523,659,784,1047];n.forEach((f,i)=>tone(f,.2,'triangle',.1,i*.09));coinShower(big?12:5,.9)}}
function winTier(tier){
  const name={small:'small',nice:'small',big:'big',mega:'mega',epic:'epic',bonus:'big',jackpot:'jackpot'}[tier]||'small';
  const vol=tier==='small'?0.82:tier==='nice'?0.98:1;
  if(!play(name,{volume:vol,rate:tier==='nice'?0.96:1}))winTune(['big','mega','epic','jackpot'].includes(tier));
  if(tier==='nice'){coinShower(7,.55);sweep(720,1320,.34,'triangle',.025)}
  if(tier==='bonus')coinShower(12,.85);
}
function jackpotTune(){if(!play('jackpot',{volume:1})){winTune(true);coinShower(20,1.8)}}
function fsTune(){if(!play('fs',{volume:.96}))winTune(true)}
function levelTune(){if(!play('level',{volume:.92}))winTune(false)}
function loseSnd(){if(!play('lose',{volume:.7}))sweep(240,130,.4,'sawtooth',.045)}
function click(){if(!play('click',{volume:.7}))tone(720,.06,'square',.06)}
function bonusTrigger(){if(!play('bonus',{volume:1}))riser(.9)}
function dragonReady(){if(!play('dragonReady',{volume:.92}))riser(.72)}
function dragonRoar(){if(!play('dragonRoar',{volume:1})){noise(.7,.12,0,180);sweep(120,64,.75,'sawtooth',.08)}}
function dragonFire(){if(!play('dragonFire',{volume:.86})){noise(.55,.1,0,1200);sweep(900,260,.48,'sawtooth',.05)}}
function haptic(pattern){if(!St.settings.haptics||nativeInactive||document.hidden)return;try{if(window.DFDNative)window.DFDNative.haptic(pattern);else if(navigator.vibrate)navigator.vibrate(pattern)}catch(e){}}
async function testSound(){
  if(off())return 'sound-off';
  // Bound pending resume/asset loads: a failed device should never freeze UI.
  const ready=unlock(true);
  const timeout=new Promise(resolve=>setTimeout(()=>resolve(false),2200));
  if(!await Promise.race([ready,timeout]))return 'unavailable';
  if(!buffers.has('dragonRoar'))await Promise.race([preload(),timeout]);
  return play('dragonRoar',{volume:.65})?'started':'unavailable';
}
// touchend / pointerup / click matter on iOS, where pointerdown may not
// carry a permitted audio activation. Capture before the Spin handler.
['pointerdown','pointerup','touchend','keydown','click'].forEach(ev=>addEventListener(ev,e=>{
  if(e.isTrusted!==true)return;
  if(ev==='pointerdown'&&e.pointerType==='touch')return;
  unlock(false,true);
},{passive:true,capture:true}));
/* preload eagerly when possible; playback still requires a gesture on some browsers */
preload();
DF.audio={vaultMix(on){inVault=on;syncMusic()},init,resume,preload,applyVolume,unlock,testSound,startReels,stopReels,play,tone,sweep,noise,coinClink,coinShower,leverSnd,stopSnd,riser,winTune,winTier,jackpotTune,fsTune,levelTune,loseSnd,click,bonusTrigger,dragonReady,dragonRoar,dragonFire,haptic};
})();
