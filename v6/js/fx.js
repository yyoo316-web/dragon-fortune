/* Dragon Fortune Deluxe v6.0 — canvas FX presets (Surgery 03) */
(function(){
'use strict';
const fx=document.getElementById('fx'),ctx=fx.getContext('2d');
let parts=[],running=false;
const dpr=()=>Math.min(2,window.devicePixelRatio||1);
function size(){const d=dpr();fx.width=innerWidth*d;fx.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)}
size();addEventListener('resize',size);
function push(p){parts.push(p);if(parts.length>520)parts.splice(0,parts.length-520);if(!running)loop()}
function burst(n,x=innerWidth/2,y=innerHeight*.42){
  if(DF.state.settings.reduceMotion)n=Math.min(n,8);
  for(let i=0;i<n;i++)push({kind:'coin',x,y,vx:(Math.random()-.5)*11,vy:-Math.random()*11-3,r:3+Math.random()*5,rot:Math.random()*6.3,vr:(Math.random()-.5)*.3,life:1,hue:Math.random()<.85?'gold':'red'});
}
function dragonAwaken(n=54){
  if(DF.state.settings.reduceMotion)n=Math.min(n,10);
  const x=innerWidth/2,y=innerHeight*.43;
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2,sp=2.5+Math.random()*10;
    push({kind:'fire',x:x+(Math.random()-.5)*40,y:y+(Math.random()-.5)*30,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-2,r:3+Math.random()*7,life:.8+Math.random()*.35,hue:Math.random()<.65?'fire':'gold'});
  }
}
function wildTransform(x,y){
  const n=DF.state.settings.reduceMotion?8:34;
  for(let i=0;i<n;i++)push({kind:'fire',x,y,vx:(Math.random()-.5)*7,vy:-2-Math.random()*8,r:2+Math.random()*6,life:.75+Math.random()*.25,hue:Math.random()<.72?'fire':'gold'});
}
function loop(){
  running=true;ctx.clearRect(0,0,innerWidth,innerHeight);
  parts.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=(p.kind==='fire'?.08:.32);p.rot=(p.rot||0)+(p.vr||0);p.life-=p.kind==='fire'?.02:.012});
  parts=parts.filter(p=>p.life>0&&p.y<innerHeight+50&&p.x>-80&&p.x<innerWidth+80);
  for(const p of parts){
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot||0);ctx.globalAlpha=Math.min(1,p.life*1.7);
    const g=ctx.createRadialGradient(-p.r*.3,-p.r*.35,0,0,0,p.r);
    if(p.hue==='fire'){g.addColorStop(0,'#fff7bf');g.addColorStop(.3,'#ffbf3c');g.addColorStop(.68,'#ef5327');g.addColorStop(1,'rgba(108,8,4,0)')}
    else if(p.hue==='gold'){g.addColorStop(0,'#fff6cf');g.addColorStop(.5,'#e8b64c');g.addColorStop(1,'#8a5f13')}
    else{g.addColorStop(0,'#ffb0b0');g.addColorStop(.5,'#e0484f');g.addColorStop(1,'#7a0d18')}
    ctx.fillStyle=g;ctx.beginPath();
    if(p.kind==='fire')ctx.ellipse(0,0,p.r*.72,p.r*1.6,0,0,Math.PI*2);
    else ctx.ellipse(0,0,p.r,p.r*(.4+Math.abs(Math.sin(p.rot||0))*.6),0,0,Math.PI*2);
    ctx.fill();ctx.restore();
  }
  if(parts.length)requestAnimationFrame(loop);else{running=false;ctx.clearRect(0,0,innerWidth,innerHeight)}
}
addEventListener('visibilitychange',()=>{if(document.hidden)parts=[]});
DF.fx={burst,dragonAwaken,wildTransform};
})();
