/* Dragon Fortune Deluxe — canvas FX
   Rewritten: particles were per-frame radial gradients, which read as soft blobs
   rather than coins and allocated a gradient object per particle per frame.
   Now every look is pre-rendered once into an offscreen sprite and blitted with
   drawImage, sparks composite additively so overlaps glow, and coins use the
   game's own coin artwork with a real tumble instead of a squashed ellipse. */
(function(){
'use strict';
const fx=document.getElementById('fx'),ctx=fx.getContext('2d');
const C=(window.DF&&DF.CFG)||{};
let parts=[],running=false;
const lite=()=>DF.presentation?.lite()===true;
const dpr=()=>Math.min(lite()?1:2,window.devicePixelRatio||1);
function size(){const d=dpr();fx.width=innerWidth*d;fx.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)}
size();addEventListener('resize',size);addEventListener('df-graphics-change',size);

/* ─── Sprites, built once ─── */
function sprite(px,paint){
  const c=document.createElement('canvas');c.width=c.height=px;
  paint(c.getContext('2d'),px,px/2);return c;
}
function glow(stops){
  return sprite(64,(g,px,h)=>{
    const rg=g.createRadialGradient(h,h,0,h,h,h);
    stops.forEach(s=>rg.addColorStop(s[0],s[1]));
    g.fillStyle=rg;g.fillRect(0,0,px,px);
  });
}
const SPARK={
  gold : glow([[0,'rgba(255,252,232,1)'],[.22,'rgba(255,222,130,.95)'],[.5,'rgba(232,168,52,.42)'],[1,'rgba(160,96,12,0)']]),
  white: glow([[0,'rgba(255,255,255,1)'],[.25,'rgba(255,246,214,.9)'],[.55,'rgba(255,206,120,.34)'],[1,'rgba(180,120,40,0)']]),
  jade : glow([[0,'rgba(236,255,244,1)'],[.24,'rgba(140,240,190,.9)'],[.55,'rgba(46,168,120,.38)'],[1,'rgba(12,80,52,0)']]),
  fire : glow([[0,'rgba(255,250,214,1)'],[.2,'rgba(255,190,70,.95)'],[.52,'rgba(238,92,36,.5)'],[1,'rgba(120,16,4,0)']])
};
const GLINT=sprite(64,(g,px,h)=>{
  g.translate(h,h);
  for(let i=0;i<2;i++){
    const lg=g.createLinearGradient(-h,0,h,0);
    lg.addColorStop(0,'rgba(255,232,168,0)');
    lg.addColorStop(.5,'rgba(255,250,226,1)');
    lg.addColorStop(1,'rgba(255,232,168,0)');
    g.fillStyle=lg;g.beginPath();
    g.moveTo(-h,0);g.lineTo(0,-h*.13);g.lineTo(h,0);g.lineTo(0,h*.13);g.closePath();g.fill();
    g.rotate(Math.PI/2);
  }
});
let COIN=sprite(64,(g,px,h)=>{
  const rg=g.createRadialGradient(h*.7,h*.6,h*.1,h,h,h);
  rg.addColorStop(0,'#fff3c8');rg.addColorStop(.55,'#e8b64c');rg.addColorStop(1,'#a2701c');
  g.fillStyle=rg;g.beginPath();g.arc(h,h,h*.94,0,6.2832);g.fill();
});
if(C.IMG&&C.IMG.coin){
  const im=new Image();
  im.onload=function(){COIN=sprite(72,function(g,px){g.drawImage(im,0,0,px,px)})};
  im.src=C.IMG.coin;
}

function push(p){parts.push(p);const cap=lite()?80:360;if(parts.length>cap)parts.splice(0,parts.length-cap);if(!running)loop()}
const reduce=()=>DF.state.settings.reduceMotion||DF.presentation?.reduced();

/* ─── Emitters ─── */
function burst(n,x=innerWidth/2,y=innerHeight*.42){
  if(reduce())n=Math.min(n,8);else if(lite())n=Math.min(n,28);
  const coins=Math.round(n*.42);
  for(let i=0;i<n;i++){
    const a=-Math.PI/2+(Math.random()-.5)*2.5, sp=4+Math.random()*9;
    if(i<coins){
      push({k:'coin',x:x+(Math.random()-.5)*30,y:y+(Math.random()-.5)*20,
        vx:Math.cos(a)*sp*.9,vy:Math.sin(a)*sp,r:9+Math.random()*9,
        rot:Math.random()*6.28,vr:.16+Math.random()*.26,life:1,dec:.0105,g:.34,drag:.995,px:x,py:y});
    }else{
      push({k:'spark',x:x,y:y,vx:Math.cos(a)*sp*1.15,vy:Math.sin(a)*sp*1.1,
        r:2.4+Math.random()*4.4,life:1,dec:.019,g:.2,drag:.982,
        px:x,py:y,glint:Math.random()<.3,
        hue:Math.random()<.72?'gold':(Math.random()<.72?'white':'jade')});
    }
  }
}
function dragonAwaken(n){
  n=n||54; if(reduce())n=Math.min(n,10);else if(lite())n=Math.min(n,24);
  const x=innerWidth/2,y=innerHeight*.43;
  for(let i=0;i<n;i++){
    const a=Math.random()*Math.PI*2,sp=3+Math.random()*11;
    push({k:'spark',x:x+(Math.random()-.5)*40,y:y+(Math.random()-.5)*30,
      vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-2,r:3.5+Math.random()*7,
      life:.85+Math.random()*.35,dec:.017,g:.06,drag:.977,px:x,py:y,
      glint:Math.random()<.18,hue:Math.random()<.62?'fire':'gold'});
  }
}
function wildTransform(x,y){
  const n=reduce()?8:lite()?14:34;
  for(let i=0;i<n;i++){
    const a=-Math.PI/2+(Math.random()-.5)*2.2,sp=3+Math.random()*8;
    push({k:'spark',x:x,y:y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,
      r:2.5+Math.random()*5.5,life:.8+Math.random()*.25,dec:.02,g:.1,drag:.978,
      px:x,py:y,glint:Math.random()<.25,hue:Math.random()<.7?'fire':'gold'});
  }
}

/* ─── Loop ─── */
function loop(){
  running=true;ctx.clearRect(0,0,innerWidth,innerHeight);
  for(const p of parts){
    p.px=p.x;p.py=p.y;
    p.x+=p.vx;p.y+=p.vy;p.vy+=p.g;p.vx*=p.drag;p.vy*=p.drag;
    if(p.vr)p.rot+=p.vr;
    p.life-=p.dec;
  }
  parts=parts.filter(p=>p.life>0&&p.y<innerHeight+60&&p.x>-90&&p.x<innerWidth+90);

  ctx.globalCompositeOperation='lighter';
  for(const p of parts){
    if(p.k!=='spark')continue;
    const a=Math.min(1,p.life*1.6);
    const sp=Math.sqrt(p.vx*p.vx+p.vy*p.vy);
    if(sp>7){
      ctx.globalAlpha=a*.4;
      ctx.strokeStyle=p.hue==='jade'?'rgba(150,240,196,.9)':'rgba(255,228,158,.9)';
      ctx.lineWidth=p.r*.75;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(p.px,p.py);ctx.lineTo(p.x,p.y);ctx.stroke();
    }
    ctx.globalAlpha=a;
    const d=p.r*3.4;
    ctx.drawImage(SPARK[p.hue]||SPARK.gold,p.x-d/2,p.y-d/2,d,d);
    if(p.glint){
      const gd=p.r*7*Math.min(1,p.life*1.3);
      ctx.globalAlpha=a*.75;
      ctx.drawImage(GLINT,p.x-gd/2,p.y-gd/2,gd,gd);
    }
  }

  for(const p of parts){
    if(p.k!=='coin')continue;
    const a=Math.min(1,p.life*1.7);
    const sx=Math.abs(Math.cos(p.rot));
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=a*.5;
    const hd=p.r*4.2;
    ctx.drawImage(SPARK.gold,p.x-hd/2,p.y-hd/2,hd,hd);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=a;
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.rot*.35);
    if(sx<.14){
      ctx.fillStyle='#d8ac4e';
      ctx.fillRect(-p.r*.16,-p.r,p.r*.32,p.r*2);
    }else{
      ctx.scale(Math.max(.14,sx),1);
      ctx.drawImage(COIN,-p.r,-p.r,p.r*2,p.r*2);
    }
    ctx.restore();
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  if(parts.length)requestAnimationFrame(loop);
  else{running=false;ctx.clearRect(0,0,innerWidth,innerHeight)}
}
addEventListener('visibilitychange',()=>{if(document.hidden)parts=[]});
DF.fx={burst,dragonAwaken,wildTransform};
})();
