'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../../js/presentation-v3.js'),'utf8');
function boot({language='pt-AO',memory=2,cpu=4,storage={},reduceMotion=false,osReduce=false}={}){
 const listeners={},state={settings:{reduceMotion},coins:98765},classes=new Set();
 const controls=Object.fromEntries(['v3Language','v3Graphics','setMotion'].map(id=>[id,{value:'',addEventListener:(type,fn)=>listeners[id+type]=fn}]));
 const body={nodeType:1,closest:()=>null,hasAttribute:()=>false,querySelectorAll:()=>[],classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k)}};
 const document={getElementById:id=>controls[id],body,documentElement:{},createTreeWalker:()=>({nextNode:()=>null})};
 const ctx={DF:{state},navigator:{language,deviceMemory:memory,hardwareConcurrency:cpu},localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},matchMedia:()=>({matches:osReduce,addEventListener(){}}),document,window:{dispatchEvent(){}},Event:class{},MutationObserver:class{observe(){}},NodeFilter:{SHOW_TEXT:4},queueMicrotask};
 vm.runInNewContext(code,ctx);
 function change(id,value){controls[id].value=value;listeners[id+'change']()}
 return {state,storage,classes,document,api:ctx.DF.presentation,change};
}
test('Portuguese device defaults to localized UI, without altering saved economy',()=>{
 const r=boot();assert.equal(r.document.documentElement.lang,'pt');assert.equal(r.api.translate('Spin'),'GIRAR');assert.equal(r.api.translate('FREE SPIN ×2'),'GIRO GRÁTIS ×2');assert.equal(r.state.coins,98765);
 r.change('v3Language','en');assert.equal(r.api.translate('Spin'),'Spin');assert.equal(r.document.documentElement.lang,'en');assert.equal(JSON.parse(r.storage.dfd_presentation_v3).language,'en');
});
test('graphics auto detects low device and explicit choices persist',()=>{
 const r=boot();assert.ok(r.classes.has('v3-lite'));r.change('v3Graphics','high');assert.equal(r.api.lite(),false);r.change('v3Graphics','low');assert.ok(r.classes.has('v3-lite'));
 assert.equal(JSON.parse(r.storage.dfd_presentation_v3).graphics,'low');assert.equal(r.state.coins,98765);
});
test('OS or game reduced-motion overrides high graphics preference',()=>{
 for(const option of [{reduceMotion:true},{osReduce:true}]){const r=boot({...option,memory:8,cpu:8,storage:{dfd_presentation_v3:'{"language":"en","graphics":"high"}'}});assert.equal(r.api.lite(),true)}
});
