import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, stat, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { prepare, projectRoot } from '../scripts/prepare-web.mjs';
const source=process.env.DFD_TEST_SOURCE||projectRoot;
test('offline adaptation of 2.0 sources without modifying originals',async()=>{
 const tmp=await mkdtemp(path.join(tmpdir(),'dfd-ios-')),out=path.join(tmp,'www');
 const originals=['index.html','js/audio.js','js/main.js','js/config.js','js/engine.js','js/save.js','js/analytics.js','privacy.html'];
 const before=await Promise.all(originals.map(p=>readFile(path.join(source,p),'utf8')));
 try {
  await prepare(source,out);
  const get=p=>readFile(path.join(out,p),'utf8');
  const html=await get('index.html'),main=await get('js/main.js'),audio=await get('js/audio.js');
  assert.doesNotMatch(html,/fonts\.googleapis|fonts\.gstatic|rel="manifest"/);
  assert.ok(html.indexOf('native.js')<html.indexOf('js/config.js'));
  assert.match(html,/ios\.css/);assert.match(html,/Privacy &amp; virtual credits/);
  assert.doesNotMatch(main,/serviceWorker\.register/);assert.match(main,/dfd-native-state/);
  assert.match(audio,/window\.DFDNative\.haptic/);assert.match(audio,/nativeInactive/);
  assert.match(await get('js/analytics.js'),/native_resume/);
  assert.match(await get('privacy.html'),/network analytics are disabled/);
  for (const p of ['js/config.js','js/engine.js','js/save.js'])assert.equal(await get(p),await readFile(path.join(source,p),'utf8'));
  for (const p of ['sw.js','v6','v61','v62','.github','twa-manifest.json'])await assert.rejects(stat(path.join(out,p)),{code:'ENOENT'});
  for(const src of html.matchAll(/(?:src|href)="((?:js|css)\/[^"?]+)(?:\?[^"\s]+)?"/g))await stat(path.join(out,src[1]));
  const after=await Promise.all(originals.map(p=>readFile(path.join(source,p),'utf8')));assert.deepEqual(after,before);
  await prepare(source,out);assert.ok((await readdir(out)).includes('.dfd-generated'));
 } finally {await rm(tmp,{recursive:true,force:true});}
});
