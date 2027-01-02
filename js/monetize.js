/* Dragon Fortune Deluxe v6.0 — Surgery 08 production-safe monetization gates.
   Rewarded ads and IAP are disabled unless deliberately enabled with a verified provider.
   No simulated ad can grant production credits. */
(function(){
'use strict';
const C=DF.CFG, St=DF.state, U=DF.ui, A=DF.audio, M=C.MONETIZATION||{};

const AdManager={
  cooldownUntil:0,provider:null,
  setProvider(provider){this.provider=provider&&typeof provider.show==='function'?provider:null;if(DF.store)DF.store.render()},
  providerReady(){return M.rewardedAdsEnabled===true&&this.provider&&typeof this.provider.show==='function'},
  available(){return this.providerReady()&&Date.now()>=this.cooldownUntil},
  async showRewarded(){
    if(!this.providerReady()){U.toast('Rewarded ads are not available yet');return false}
    if(!this.available()){U.toast('Free coins available again soon');return false}
    if(DF.analytics)DF.analytics.track('rewarded_ad_start',{provider:'production'});
    let ok=false;try{ok=await this.provider.show()}catch(e){ok=false;if(DF.analytics)DF.analytics.track('rewarded_ad_error',{error_name:e&&e.name?e.name:'unknown'},{network:false})}
    if(!ok)return false;
    if(DF.analytics)DF.analytics.track('rewarded_ad_earned',{reward_coins:C.AD_REWARD,provider:'production'});
    St.coins+=C.AD_REWARD;DF.save();U.ui();DF.ach.check('balance');
    U.toast('+'+U.fmtCoins(C.AD_REWARD)+' BONUS COINS');DF.fx.burst(30);(A.levelTune?A.levelTune():A.winTune(false));
    this.cooldownUntil=Date.now()+5*60*1000;
    if(DF.retention)DF.retention.syncHud();
    return true;
  }
};

const StoreManager={
  service:null,details:new Map(),ready:false,
  async init(){
    if(M.iapEnabled!==true){this.ready=false;this.render();return}
    try{
      if('getDigitalGoodsService' in window){
        this.service=await window.getDigitalGoodsService('https://play.google.com/billing');
        const details=await this.service.getDetails(C.STORE.map(p=>p.sku));
        details.forEach(d=>this.details.set(d.itemId,d));this.ready=details.length>0;
      }
    }catch(e){this.ready=false;if(DF.analytics)DF.analytics.track('billing_init_error',{error_name:e&&e.name?e.name:'unknown'},{network:false})}
    this.render();
  },
  render(){
    const body=U.$('storeBody');if(!body)return;
    const iapOn=M.iapEnabled===true&&this.ready;
    const header=U.$('storeModalTitle'),sub=U.$('storeModalSubtitle');
    if(header)header.textContent=iapOn?'Coin Shop':'Free Rewards';
    if(sub)sub.textContent=iapOn?'Virtual credit packs':'Optional virtual credits';
    body.innerHTML=(iapOn?C.STORE.map(p=>{
      const d=this.details.get(p.sku),price=d&&d.price?d.price.value+' '+d.price.currency:p.price;
      return `<div class="pack ${p.best?'best':''}">
        <div class="p-ico">${p.ico}</div><div class="p-info"><div class="p-name">${p.name}${p.best?'<span class="p-badge">BEST VALUE</span>':''}</div>
        <div class="p-amt">${U.fmt(p.coins)} coins</div></div>
        <button class="buy-btn" data-sku="${p.sku}" ${iapOn?'':'disabled'}>${iapOn?price:'SOON'}</button></div>`;
    }).join(''):'')
    +`<section class="free-reward-panel"><h3>Free Coin Gift</h3>
      <p>1,500 virtual coins available once every 3 hours.</p>
      <button class="retention-primary" id="refillClaimBtn">CLAIM FREE COINS</button>
      <p id="refillStatus" role="status"></p>
      <button class="retention-primary" id="rewardDailyBtn">DAILY BLESSING</button>
      <button class="retention-primary" id="rewardQuestsBtn">DAILY QUESTS &amp; LEVEL REWARDS</button>
      </section>`
    +(AdManager.providerReady()?`<button class="ad-btn" id="adBtn">▶ Watch an ad · +${U.fmtCoins(C.AD_REWARD)} free coins</button>`:'')
    +`<div class="store-note">${iapOn?'Purchases are processed securely by Google Play.':'Virtual coins only. No purchases, cash value, or real-money prizes.'}</div>`;
    const refill=U.$('refillClaimBtn'),daily=U.$('rewardDailyBtn'),quests=U.$('rewardQuestsBtn');
    if(refill)refill.addEventListener('click',()=>DF.retention.claimRefill());
    if(daily)daily.addEventListener('click',()=>{U.closeModal('storeModal');DF.retention.openDaily()});
    if(quests)quests.addEventListener('click',()=>{U.closeModal('storeModal');DF.retention.openMissions()});
    if(DF.retention)DF.retention.renderRefill();
    body.querySelectorAll('.buy-btn').forEach(b=>b.addEventListener('click',()=>this.purchase(b.dataset.sku)));
    const ad=U.$('adBtn');if(ad)ad.addEventListener('click',()=>AdManager.showRewarded());
  },
  async purchase(sku){
    const pack=C.STORE.find(p=>p.sku===sku);if(!pack)return;
    if(M.iapEnabled!==true||!this.ready||!window.PaymentRequest){U.toast('Coin packs are coming soon');return}
    if(DF.analytics)DF.analytics.track('purchase_attempt',{sku:pack.sku,pack_coins:pack.coins});
    try{
      const d=this.details.get(sku);if(!d||!d.price)throw new Error('MissingProductDetails');
      const req=new PaymentRequest([{supportedMethods:'https://play.google.com/billing',data:{sku}}],{total:{label:pack.name,amount:{currency:d.price.currency,value:d.price.value}}});
      const resp=await req.show(),token=resp&&resp.details&&resp.details.purchaseToken;
      if(!token)throw new Error('MissingPurchaseToken');
      await resp.complete('success');
      if(this.service&&this.service.consume)await this.service.consume(token);
      if(DF.analytics)DF.analytics.track('purchase_success',{sku:pack.sku,pack_coins:pack.coins});
      St.coins+=pack.coins;DF.save();U.ui();DF.ach.check('balance');if(DF.retention)DF.retention.syncHud();
      U.toast(pack.name+' · +'+U.fmtCoins(pack.coins)+' COINS');DF.fx.burst(50);A.jackpotTune();
    }catch(e){
      if(DF.analytics)DF.analytics.track(e&&e.name==='AbortError'?'purchase_cancel':'purchase_error',{sku:pack.sku,error_name:e&&e.name?e.name:'unknown'});
      if(e&&e.name!=='AbortError')U.toast('Purchase was not completed');
    }
  }
};
DF.ads=AdManager;DF.store=StoreManager;
})();

