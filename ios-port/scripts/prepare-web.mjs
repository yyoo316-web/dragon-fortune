import { cp, mkdir, readFile, writeFile, rm, rename, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const port = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const projectRoot = path.resolve(port, '..');
function replaceRequired(text, before, after, name) {
  if (!text.includes(before)) throw new Error(`Source changed: ${name}; review the iOS adapter before building.`);
  return text.replace(before, after);
}
export function adaptIndex(html) {
  if (!html.includes('js/config.js?v=2.0.0-cache1')) throw new Error('Unexpected game version.');
  // Avoid external font requests in the offline native bundle. Local Trade Winds and system fallbacks remain.
  html = html.replace(/^.*<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>\s*\r?\n/gm, '');
  html = html.replace(/^.*<link[^>]+rel="manifest"[^>]*>\s*\r?\n/gm, '');
  html = replaceRequired(html, '</head>', '<link rel="stylesheet" href="ios.css">\n</head>', 'head');
  html = replaceRequired(html, '<script src="js/config.js?v=2.0.0-cache1"></script>', '<script src="native.js"></script>\n<script src="js/config.js?v=2.0.0-cache1"></script>', 'native bridge');
  return replaceRequired(html, '<button class="danger-btn" id="resetBtn">', '<details class="ios-privacy"><summary>Privacy &amp; virtual credits</summary><p>Game progress and limited usage diagnostics are stored on this device. No accounts, advertising, tracking, or network analytics are enabled in this iOS prototype. Virtual credits cannot be bought, transferred, or redeemed for prizes. For adult entertainment only. Contact: yyoo316@gmail.com.</p></details>\n    <button class="danger-btn" id="resetBtn">', 'settings policy');
}
export function adaptAudio(text) {
  text = replaceRequired(text, "if(c&&c.state==='suspended')", "if(c&&(c.state==='suspended'||c.state==='interrupted'))", 'audio resume');
  text = replaceRequired(text, 'let preloadPromise=null;', 'let preloadPromise=null;\nlet nativeInactive=false;', 'audio state');
  text = replaceRequired(text, 'const off=()=>document.hidden||', 'const off=()=>nativeInactive||document.hidden||', 'audio mute');
  text = replaceRequired(text, 'const wantsMusic=()=>unlocked&&!document.hidden', 'const wantsMusic=()=>unlocked&&!nativeInactive&&!document.hidden', 'music state');
  text = replaceRequired(text, "function haptic(pattern){if(!St.settings.haptics)return;try{if(navigator.vibrate)navigator.vibrate(pattern)}catch(e){}}", "function haptic(pattern){if(!St.settings.haptics||nativeInactive||document.hidden)return;try{if(window.DFDNative)window.DFDNative.haptic(pattern);else if(navigator.vibrate)navigator.vibrate(pattern)}catch(e){}}", 'haptics');
  return replaceRequired(text, "document.addEventListener('visibilitychange'", "window.addEventListener('dfd-native-state',e=>{nativeInactive=!e.detail.active;if(!nativeInactive&&unlocked)resume();applyVolume();});\ndocument.addEventListener('visibilitychange'", 'audio lifecycle');
}
export function adaptMain(text) {
  const sw = /if\('serviceWorker' in navigator && location\.protocol\.startsWith\('http'\)\)\{\s*addEventListener\('load',\(\)=>navigator\.serviceWorker\.register\('sw\.js',\{updateViaCache:'none'\}\)\.then\(reg=>reg\.update\(\)\)\.catch\(\(\)=>\{\}\)\);\s*\}/;
  if (!sw.test(text)) throw new Error('Service worker source changed.');
  return text.replace(sw, "// Native bundle: no remote service worker or live Android updates.\naddEventListener('dfd-native-state', e=>{\n if(!e.detail.active){auto=false;$('autoBtn').classList.remove('on');DF.saveFlush();}\n else {U.ui();if(DF.dragon)DF.dragon.sync();if(DF.retention)DF.retention.syncHud();}\n});");
}
export function adaptAnalytics(text) {
  return replaceRequired(text, "addEventListener('pagehide',()=>endSession('pagehide'));", "addEventListener('dfd-native-state',e=>{if(!e.detail.active)endSession('native_background');else if(booted&&ended){startSession('native_resume');track('app_resume',{day_since_install:daysSinceInstall()},{network:false})}});\naddEventListener('pagehide',()=>endSession('pagehide'));", 'analytics lifecycle');
}
export function adaptPolicy(text) {
  return replaceRequired(text, 'The app contains no analytics, no advertising SDKs, no account system, and no third-party tracking.', 'Limited usage diagnostics and session records are stored on this device only; network analytics are disabled. The iOS app contains no advertising SDKs, no account system, and no third-party tracking.', 'privacy copy');
}
export async function prepare(source=projectRoot, output=path.join(port,'www')) {
  source=path.resolve(source);output=path.resolve(output);const stage=output+'.dfd-stage';
  if (source===output || source.startsWith(output+path.sep) || output===path.parse(output).root) throw new Error('Unsafe output path');
  for (const p of [output,stage]) {try {await stat(p);await stat(path.join(p,'.dfd-generated'));}catch(e){if(e.code==='ENOENT'){try{await stat(p);throw new Error(`Refusing to overwrite unmarked directory: ${p}`);}catch(x){if(x.code!=='ENOENT')throw x;}}else throw e;}}
  const config=await readFile(path.join(source,'js/config.js'),'utf8');
  if(!config.includes("VERSION:'2.0.0'") || !/networkEnabled:\s*false/.test(config)||!/ga4MeasurementId:\s*''/.test(config)||!/MONETIZATION:\{rewardedAdsEnabled:false,iapEnabled:false,simulatedAds:false\}/.test(config)) throw new Error('Unexpected version or monetization/privacy flags; stop.');
  await rm(stage,{recursive:true,force:true});await mkdir(stage,{recursive:true});await writeFile(path.join(stage,'.dfd-generated'),'Generated by ios-port; do not edit.\n');
  for(const name of ['assets','icons','css','js','index.html','privacy.html']) await cp(path.join(source,name),path.join(stage,name),{recursive:true});
  const alter=async(name,fn)=>{const p=path.join(stage,name);await writeFile(p,fn(await readFile(p,'utf8')));};
  await alter('index.html',adaptIndex);await alter('js/audio.js',adaptAudio);await alter('js/main.js',adaptMain);await alter('js/analytics.js',adaptAnalytics);await alter('privacy.html',adaptPolicy);
  await cp(path.join(port,'src/ios.css'),path.join(stage,'ios.css'));
  await rm(output,{recursive:true,force:true});await rename(stage,output);
  console.log(`Prepared offline iOS web bundle: ${output}`);
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) await prepare();
