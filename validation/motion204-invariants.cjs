const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),old=path.join(root,'.baseline');
const read=(p,r=root)=>fs.readFileSync(path.join(r,p),'utf8');
for(const p of fs.readdirSync(path.join(old,'js')).filter(n=>n.endsWith('.js'))){
 if(p==='motion-presentation.js'||p==='engine.js')continue;
 assert.equal(read('js/'+p),read('js/'+p,old),p+' changed');
}
const expected=read('js/engine.js',old).replace(
"    const seq=[...visible[r],...fillers,...finalCol];\n    strip.style.transition='none';strip.style.transform='translateY(0)';",
"    // Presentation only: start at the previous three symbols at the bottom\n    // and move down to the predetermined final three symbols at the top.\n    const seq=[...finalCol,...fillers,...visible[r]];\n    const startY=-(seq.length-C.ROWS)*h;\n    strip.style.transition='none';strip.style.transform=`translateY(\${startY}px)`;")
.replace("      strip.style.transform=`translateY(\${-(seq.length-C.ROWS)*h}px)`;","      strip.style.transform='translateY(0)';");
assert.equal(read('js/engine.js').trim(),expected.trim(),'only direction presentation patch allowed; all math and other engine code byte identical');
for(const f of ['awakening.css','treasure/bonus.css'])assert.equal(read(f),read(f,old),f+' changed');
const ui=read('js/motion-presentation.js');assert.doesNotMatch(ui,/Math\.random|localStorage|DF\.state|DF\.engine|DF\.save|DF\.CFG|DF\.bonus/);
const index=read('index.html'),sw=read('sw.js');
for(const m of index.matchAll(/(?:src|href)="([^"]+\?v=motion3)"/g))assert.ok(sw.includes(m[1]),m[1]);
console.log('PASS: exact approved presentation-only three-line reel change, identical outcome generation, payout math, RNG calls, save data and all other game JS; cache URL agreement.');
