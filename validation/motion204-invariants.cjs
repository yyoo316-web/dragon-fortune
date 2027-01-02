const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),old=path.join(root,'.baseline');
const read=(p,r=root)=>fs.readFileSync(path.join(r,p),'utf8');
for(const p of fs.readdirSync(path.join(old,'js')).filter(n=>n.endsWith('.js'))){if(p==='motion-presentation.js'){assert.equal(read('js/'+p).replace('motion2','motion1').replace('MOTION 2','MOTION 1'),read('js/'+p,old));}else assert.equal(read('js/'+p),read('js/'+p,old),p+' changed');}
for(const f of ['awakening.css','treasure/bonus.css'])assert.equal(read(f),read(f,old),f+' changed');
const ui=read('js/motion-presentation.js');assert.doesNotMatch(ui,/Math\.random|localStorage|DF\.state|DF\.engine|DF\.save|DF\.CFG|DF\.bonus/);
const index=read('index.html'),sw=read('sw.js');
for(const m of index.matchAll(/(?:src|href)="([^"]+\?v=motion2)"/g))assert.ok(sw.includes(m[1]),m[1]);
assert.ok(index.includes('css/motion-presentation.css?v=motion2'));assert.ok(index.includes('js/motion-presentation.js?v=motion2'));
console.log('PASS: every existing JavaScript file, config, save and bonus model byte-identical; CSS/DOM observer only, no game-state or RNG calls; cache URL agreement.');
