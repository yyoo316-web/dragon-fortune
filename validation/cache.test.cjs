'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test');
const root=path.resolve(__dirname,'..'),sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
function harness(){
 const events={},maps=new Map(),fetched=[];
 const origin='https://example.invalid';
 const key=x=>typeof x==='string'?new URL(x,origin+'/dragon-fortune/').href:x.url;
 const response=(body,status=200)=>({body,status,ok:status===200,type:'basic',clone(){return response(body,status)}});
 const caches={keys:async()=>[...maps.keys()],delete:async n=>maps.delete(n),open:async n=>{
  if(!maps.has(n))maps.set(n,new Map());const m=maps.get(n);
  return {async addAll(list){for(const x of list){assert.equal(x.cache,'reload');const rel=new URL(key(x)).pathname.slice('/dragon-fortune/'.length);const p='./'+(rel||'index.html');assert.ok(fs.existsSync(path.join(root,p)),p);m.set(key(x),response(p));}},
  async match(x){return m.get(key(x))},async put(x,r){m.set(key(x),r)}};
 }};
 let online=true;
 vm.runInNewContext(sw,{URL,Request,caches,self:{location:{origin,href:origin+'/dragon-fortune/sw.js'},addEventListener:(n,f)=>events[n]=f},fetch:async req=>{fetched.push(req.url);if(!online)throw Error('offline');return response('network') }});
 async function lifecycle(type){let p;events[type]({waitUntil:x=>{p=x}});await p}
 async function request(relative,mode='cors'){let p;events.fetch({request:{url:key(relative),method:'GET',mode},respondWith:x=>{p=x}});return p?await p:null}
 return {maps,caches,lifecycle,request,fetched,goOffline(){online=false},response,key};
}
test('all versioned index JS/CSS are in the service worker precache',()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const paths=[...html.matchAll(/(?:src|href)="((?:js|css|treasure)\/[^"]+|awakening\.css[^"]*)"/g)].map(x=>x[1]);assert.equal(paths.length,23);
 for(const p of paths)assert.ok(sw.includes("'./"+p+"'"),p);
});
test('install caches all files and activate clears only the verified predecessor cache',async()=>{
 const r=harness();await r.caches.open('dfd-v6-2-4-particles');await r.caches.open('dfd-v2.0.0-rc1');await r.caches.open('dfd-v2.0.0-cache1');await r.caches.open('dfd-v2.0.2-rc1');await r.caches.open('unrelated-cache');
 await r.lifecycle('install');await r.lifecycle('activate');
 assert.equal(r.maps.has('dfd-v6-2-4-particles'),false);assert.equal(r.maps.has('dfd-v2.0.0-rc1'),false);assert.equal(r.maps.has('unrelated-cache'),true);
 assert.equal(r.maps.has('dfd-v2.0.0-cache1'),false);assert.equal(r.maps.has('dfd-v2.0.2-rc1'),false);assert.ok(r.maps.get('dfd-v2.0.2-rc2').size>=68);
});
test('offline reload and versioned scripts come from candidate cache only',async()=>{
 const r=harness();await r.lifecycle('install');const other=await r.caches.open('unrelated-cache');await other.put('./js/save.js?v=2.0.2-rc1',r.response('wrong'));
 r.goOffline();assert.equal((await r.request('./index.html','navigate')).body,'./index.html');assert.equal((await r.request('./js/save.js?v=2.0.2-rc1')).body,'./js/save.js');
});
test('same origin old and new shell cache keys are distinct',()=>assert.match(sw,/const CACHE = 'dfd-v2\.0\.2-rc2'/));

test('old cache entries cannot mask versioned audio and symbol URLs',async()=>{
 const r=harness();const old=await r.caches.open('dfd-v6-2-4-particles');
 for(const p of ['./assets/audio/spin_start.wav','./assets/symbols/dragon.webp'])await old.put(p,r.response('obsolete'));
 await r.lifecycle('install');r.goOffline();
 for(const p of ['./assets/audio/spin_start.wav','./assets/symbols/dragon.webp'])assert.equal((await r.request(p+'?v=2.0.2-rc1')).body,p);
});
