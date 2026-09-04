/* Dragon Fortune Deluxe v6.0 — Surgery 07 analytics / funnel instrumentation
   - Local-first, privacy-minimized event journal for QA and device-level funnel diagnosis.
   - Optional GA4 transport is DISABLED until a Measurement ID is deliberately configured.
   - No names, emails, ad IDs, precise location, or free-form user text are collected here. */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, ACFG=C.ANALYTICS||{};
const KEY='dfd_analytics_v1';
const MAX_EVENTS=Math.max(100,Math.min(2000,Number(ACFG.localEventLimit)||500));
const MILESTONES=Array.isArray(ACFG.spinMilestones)&&ACFG.spinMilestones.length?ACFG.spinMilestones:[1,5,10,25,50,100];
const DAY=86400000;
let booted=false,dirty=false,timer=null,session=null,ended=false;

function now(){return Date.now()}
function todayKey(d=new Date()){
  const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function ordinal(key){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(key||'');
  return m?Math.floor(Date.UTC(+m[1],+m[2]-1,+m[3])/DAY):null;
}
function dayDiff(a,b){const x=ordinal(a),y=ordinal(b);return x==null||y==null?null:y-x}
function uid(){
  try{if(crypto&&crypto.randomUUID)return crypto.randomUUID()}catch(e){}
  return 'df-'+now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
}
function defaults(){
  return {
    schema:1,installId:uid(),installDate:todayKey(),firstSeenAt:now(),lastSeenAt:0,
    appOpenDates:[],sessions:0,totalPaidSpins:0,counts:{},firsts:{},emitted:{},events:[]
  };
}
function load(){
  let x=null;try{x=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
  const d=defaults();x=x&&typeof x==='object'?x:{};
  const out=Object.assign(d,x,{schema:1});
  out.counts=Object.assign({},x.counts||{});out.firsts=Object.assign({},x.firsts||{});out.emitted=Object.assign({},x.emitted||{});
  out.events=Array.isArray(x.events)?x.events.slice(-MAX_EVENTS):[];out.appOpenDates=Array.isArray(x.appOpenDates)?x.appOpenDates.slice(-31):[];
  out.totalPaidSpins=Math.max(0,Number(out.totalPaidSpins)||0);out.sessions=Math.max(0,Number(out.sessions)||0);
  return out;
}
const S=load();
function flush(){
  if(timer){clearTimeout(timer);timer=null}if(!dirty)return;dirty=false;
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
}
function save(){dirty=true;if(!timer)timer=setTimeout(flush,120)}
function cleanName(name){return String(name||'event').toLowerCase().replace(/[^a-z0-9_]/g,'_').slice(0,40)}
function cleanParams(params={}){
  const out={};
  for(const [k0,v] of Object.entries(params||{})){
    const k=String(k0).toLowerCase().replace(/[^a-z0-9_]/g,'_').slice(0,40);if(!k)continue;
    if(typeof v==='number'&&Number.isFinite(v))out[k]=Math.round(v*1000)/1000;
    else if(typeof v==='boolean')out[k]=v?1:0;
    else if(typeof v==='string')out[k]=v.slice(0,80);
  }
  return out;
}
function networkAllowed(){
  const id=String(ACFG.ga4MeasurementId||'').trim();
  if(!ACFG.networkEnabled||!/^G-[A-Z0-9]+$/i.test(id))return false;
  if(ACFG.respectDoNotTrack!==false&&String(navigator.doNotTrack||window.doNotTrack||'')==='1')return false;
  return true;
}
function initNetwork(){
  if(!networkAllowed()||window.__dfGa4Ready)return;
  window.__dfGa4Ready=true;window.dataLayer=window.dataLayer||[];
  window.gtag=window.gtag||function(){window.dataLayer.push(arguments)};
  window.gtag('js',new Date());
  window.gtag('config',String(ACFG.ga4MeasurementId).trim(),{send_page_view:false});
  const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(String(ACFG.ga4MeasurementId).trim());
  document.head.appendChild(s);
}
function sendNetwork(name,params){
  if(!networkAllowed())return;initNetwork();
  try{window.gtag('event',cleanName('df_'+name),Object.assign({app_version:C.VERSION||'6.0.0'},params))}catch(e){}
}
function track(name,params={},opts={}){
  name=cleanName(name);const p=cleanParams(params),ts=now();
  S.counts[name]=(S.counts[name]||0)+1;if(!S.firsts[name])S.firsts[name]=ts;
  S.events.push({ts,name,session:session?session.id:null,p});if(S.events.length>MAX_EVENTS)S.events.splice(0,S.events.length-MAX_EVENTS);
  if(session){session.events++;session.lastAt=ts}
  save();if(opts.network!==false)sendNetwork(name,p);return {name,ts,p};
}
function once(key,name,params={},opts={}){
  if(S.emitted[key])return false;S.emitted[key]=now();save();track(name,params,opts);return true;
}
function daysSinceInstall(){const d=dayDiff(S.installDate,todayKey());return d==null?0:Math.max(0,d)}
function startSession(reason='open'){
  S.sessions++;S.lastSeenAt=now();session={id:uid().slice(0,20),startAt:now(),lastAt:now(),events:0,paidSpins:0};ended=false;save();
  const sid=session.id;
  track('session_start',{reason,level:St.level||1,lifetime_paid_spins:S.totalPaidSpins},{network:false});
  setTimeout(()=>{if(session&&session.id===sid&&!ended)track('engaged_60s',{paid_spins:session.paidSpins})},60000);
  setTimeout(()=>{if(session&&session.id===sid&&!ended)track('engaged_180s',{paid_spins:session.paidSpins})},180000);
}
function boot(){
  if(booted)return;booted=true;initNetwork();
  const t=todayKey(),firstOpen=S.sessions===0;
  if(!S.appOpenDates.includes(t))S.appOpenDates.push(t);S.appOpenDates=S.appOpenDates.slice(-31);
  startSession('open');
  const openParams={day_since_install:daysSinceInstall(),level:St.level||1,lifetime_paid_spins:S.totalPaidSpins};
  track('app_open',openParams);if(firstOpen)track('first_open',openParams);
  const d=daysSinceInstall();
  if(d===1)once('return_d1','return_d1',{level:St.level||1,lifetime_paid_spins:S.totalPaidSpins});
  if(d===3)once('return_d3','return_d3',{level:St.level||1,lifetime_paid_spins:S.totalPaidSpins});
  if(d===7)once('return_d7','return_d7',{level:St.level||1,lifetime_paid_spins:S.totalPaidSpins});
  if(new URLSearchParams(location.search).get('analytics')==='1')setTimeout(()=>{try{console.table(report().funnel)}catch(e){}},500);
}
function notePaidSpin(data={}){
  if(!booted)boot();S.totalPaidSpins++;if(session)session.paidSpins++;
  const n=S.totalPaidSpins,spinNo=Math.max(1,Number(data.spinNo)||Number(St.stats&&St.stats.spins)||n);
  save();
  for(const m of MILESTONES)if(n>=m)once('spin_milestone_'+m,'paid_spin_'+m,{lifetime_paid_spins:n,level:St.level||1});
  const total=Math.max(0,Number(data.totalReturn)||0),bet=Math.max(1,Number(data.bet)||1),mult=total/bet;
  if(total>0)once('first_credit_return','first_credit_return',{spin_no:spinNo,return_mult:mult});
  if(mult>=1)once('first_full_bet_return','first_full_bet_return',{spin_no:spinNo,return_mult:mult});
  if(mult>=2)once('first_2x_win','first_2x_win',{spin_no:spinNo,return_mult:mult});
  /* Keep per-spin detail on-device for QA, but don't transmit every spin to GA4. */
  track('spin_result',{spin_no:spinNo,bet,total_return:total,return_mult:mult,bonus:!!data.bonus,free_spins:!!data.freeSpins,dragon:!!data.dragon,near_miss:!!data.nearMiss},{network:false});
}
function endSession(reason='pagehide'){
  if(!booted||ended||!session)return;ended=true;
  const dur=Math.max(0,Math.round((now()-session.startAt)/1000));
  track('session_end',{duration_sec:dur,paid_spins:session.paidSpins,event_count:session.events,reason},{network:true});flush();
}
function funnelStages(){
  return [
    ['first_open','First open'],['welcome_view','Welcome shown'],['welcome_claim','Welcome claimed'],['tutorial_start','Tutorial started'],
    ['tutorial_spin_complete','Tutorial spin'],['tutorial_complete','Tutorial complete'],['paid_spin_1','1 paid spin'],['paid_spin_5','5 paid spins'],
    ['paid_spin_10','10 paid spins'],['paid_spin_25','25 paid spins'],['dragon_awaken','Dragon awakened'],['hold_spin_trigger','Hold & Spin'],
    ['daily_claim','Daily claimed'],['return_d1','Day-1 return']
  ];
}
function report(){
  const stages=funnelStages(),base=S.firsts.first_open?1:0;
  return {
    schema:S.schema,installDate:S.installDate,sessions:S.sessions,totalPaidSpins:S.totalPaidSpins,appOpenDates:S.appOpenDates.slice(),
    funnel:stages.map(([key,label])=>({key,label,reached:S.firsts[key]?1:0,first_at:S.firsts[key]||null})),
    counts:Object.assign({},S.counts),firsts:Object.assign({},S.firsts),recentEvents:S.events.slice(-100),network:{enabled:networkAllowed(),measurementIdConfigured:!!String(ACFG.ga4MeasurementId||'').trim()},base
  };
}
function exportJSON(){return JSON.stringify(report(),null,2)}
function resetLocal(){try{localStorage.removeItem(KEY)}catch(e){};location.reload()}
addEventListener('visibilitychange',()=>{if(document.hidden)endSession('hidden');else if(booted&&ended){startSession('resume');track('app_resume',{day_since_install:daysSinceInstall()},{network:false})}});
addEventListener('pagehide',()=>endSession('pagehide'));
addEventListener('beforeunload',()=>endSession('beforeunload'));
/* Surgery 08: local-only crash breadcrumbs. Never transmit raw stacks or user text. */
addEventListener('error',e=>{try{if(booted)track('runtime_error',{kind:'error',message:String(e&&e.message||'error').slice(0,80),file:String(e&&e.filename||'').split('/').pop().slice(0,50),line:Number(e&&e.lineno)||0},{network:false})}catch(_){}});
addEventListener('unhandledrejection',e=>{try{if(booted){const r=e&&e.reason,m=r&&r.message?r.message:String(r||'promise rejection');track('runtime_error',{kind:'promise',message:String(m).slice(0,80)},{network:false})}}catch(_){}});
DF.analytics={boot,track,once,notePaidSpin,endSession,report,exportJSON,flush,resetLocal,networkEnabled:networkAllowed};
})();
