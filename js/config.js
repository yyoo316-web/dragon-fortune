/* Dragon Fortune Deluxe v6.0 — Surgery 04 balanced math profile
   Design target at reset jackpot values:
   - Overall theoretical return ≈ 96.5% (simulation target; progressive jackpot growth adds a small tail)
   - Any-credit hit frequency ≈ 30%
   - Hold & Spin ≈ 1 in 51 paid spins
   - Free Spins ≈ 1 in 109 paid spins
   - Dragon Power ≈ 1 in 34 paid spins
   Surgery 04 deliberately moves return out of rare bonus spikes and into the base game so the reels feel alive.
   Surgery 07 adds measurement only; it does not alter reel math. */
(function(){
'use strict';
const A='assets/symbols/';
window.DF=window.DF||{};
DF.CFG={
  VERSION:'2.0.3',
  MATH_PROFILE:'EVENT_DENSITY_97_V62',
  RETENTION_PROFILE:'FREE_REFILL_S09',
  ONBOARDING_PROFILE:'FIRST_5_MIN_S06',
  ANALYTICS_PROFILE:'FUNNEL_S07',
  ENGAGEMENT_PROFILE:'MOMENTUM_S08',
  IMG:{
    dragon:A+'dragon.webp?v=2.0.2-rc1',lion:A+'lion.webp?v=2.0.2-rc1',turtle:A+'turtle.webp?v=2.0.2-rc1',
    koi:A+'koi.webp?v=2.0.2-rc1',lotus:A+'lotus.webp?v=2.0.2-rc1',ingot:A+'ingot.webp?v=2.0.2-rc1',
    coin:A+'coin.webp?v=2.0.2-rc1',A:A+'A.webp?v=2.0.2-rc1',K:A+'K.webp?v=2.0.2-rc1',Q:A+'Q.webp?v=2.0.2-rc1',J:A+'J.webp?v=2.0.2-rc1',T:A+'T.webp?v=2.0.2-rc1'
  },
  SYM:{
    DRAGON:{img:'dragon',name:'Golden Dragon'},
    LION:{img:'lion',name:'Fu Lion'},
    TURTLE:{img:'turtle',name:'Golden Turtle'},
    KOI:{img:'koi',name:'Lucky Koi'},
    LOTUS:{img:'lotus',name:'Sacred Lotus'},
    INGOT:{img:'ingot',name:'Gold Ingot'},
    COIN:{img:'coin',name:'Fortune Coin'},
    A:{img:'A',name:'Ace'},K:{img:'K',name:'King'},Q:{img:'Q',name:'Queen'},J:{img:'J',name:'Jack'},T:{img:'T',name:'Ten'}
  },

  /* Surgery 04: slightly less feature-symbol density than v5/v6.03.
     This lowers bonus spam while premium-pair returns make the base game feel busier. */
  WEIGHTS:{DRAGON:5,LION:6,TURTLE:7,KOI:7,LOTUS:7.5,INGOT:8,COIN:8.4,A:10.5,K:10.5,Q:11,J:10,T:10},

  /* 3 / 4 / 5 of a kind, shown at bet 10.  These are intentionally stronger than Surgery 03:
     return was moved from bonus spikes back into ordinary reel wins. */
  PAY:{
    DRAGON:[108,254,633],LION:[82,190,452],TURTLE:[64,144,362],
    KOI:[50,117,290],LOTUS:[36,90,227],INGOT:[28,72,180],
    A:[18,46,108],K:[18,46,108],Q:[14,32,82],J:[14,32,82],T:[14,28,72]
  },
  /* Classic premium-symbol pair pays.  Ratios are × current total bet. */
  PAIR_PAY:{DRAGON:1,LION:0.20,TURTLE:0.20,KOI:0.20,LOTUS:0.12,INGOT:0.12},
  THREE_COIN_PAY:0.40,
  TWO_COIN_PAY:0.12,

  LINES:[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2],
    [0,0,1,2,2],[2,2,1,0,0],[1,0,1,2,1],[1,2,1,0,1],[0,1,1,1,0],
    [2,1,1,1,2],[1,1,0,1,1],[1,1,2,1,1],[0,1,0,1,0],[2,1,2,1,2],
    [1,0,0,0,1],[1,2,2,2,1],[0,2,0,2,0],[2,0,2,0,2],[1,0,2,0,1]],
  REELS:5,ROWS:3,
  BETS:[5,10,25,50,100,250],

  /* Hold & Spin: lower landing rate, but a wider coin-value curve gives occasional visible pops. */
  BONUS_TRIGGER:4,
  BONUS_FILL:0.060,
  BONUS_COIN_DIST:[0.25,0.25,0.25,0.25,0.25,0.25,0.25,0.25,0.35,0.35,0.438,0.525,0.688,1.062],

  /* Jackpot multipliers × current bet.  Tier odds are per locked bonus coin. */
  JP_BASE:{grand:1000,major:120,minor:30,mini:10},
  JP_CAP:{grand:1200,major:150,minor:36,mini:12},
  JP_GROWTH:{grand:0.020,major:0.006,minor:0.0015,mini:0.0005},
  JP_TIER_P:{grand:0.000012,major:0.00007,minor:0.00035,mini:0.0013},

  FS:{
    reels:[0,2,4],symbol:'LOTUS',
    count:8,mult:2,retrigger:4
  },
  XP:{perSpin:4,need:l=>100+(l-1)*60,reward:l=>l*250},
  DRAGON_POWER:{
    max:100,chargePerDragon:4,wilds:1,xpBonus:20,
    eligible:['LION','TURTLE','KOI','INGOT','A','K','Q','J','T']
  },


  /* Surgery 06 first-session experience. The tutorial spin is explicitly free and scripted only to teach a payline;
     it does not deduct a bet, advance jackpots, progress daily quests, or charge Dragon Power. */
  ONBOARDING:{
    version:1,
    welcomeCoins:5000,
    starterDragonPower:20,
    tutorialBetIndex:1,
    tutorialGrid:[
      ['A','K','Q'],
      ['J','K','T'],
      ['Q','K','A'],
      ['T','J','Q'],
      ['A','T','J']
    ]
  },

  /* Surgery 05 retention loop. Rewards are out-of-spin grants and do not change RTP. */
  RETENTION:{
    refill:{coins:1500,intervalMs:3*60*60*1000},
    dailyRewards:[1200,1500,1800,2200,2800,3600,6000],
    dailyChest:{coins:2500,xp:50},
    missionPool:[
      {id:'spin20',kind:'spin',target:20,label:'Spin 20 times',coins:800,xp:20},
      {id:'spin35',kind:'spin',target:35,label:'Spin 35 times',coins:1300,xp:30},
      {id:'win6',kind:'win',target:6,label:'Land 6 winning spins',coins:900,xp:25},
      {id:'win10',kind:'win',target:10,label:'Land 10 winning spins',coins:1400,xp:35},
      {id:'good2',kind:'good_win',target:2,label:'Score 2 wins of 2× bet or more',coins:1100,xp:30},
      {id:'fortune5',kind:'fortune_coin',target:5,label:'Collect 5 Fortune Coins',coins:1000,xp:25},
      {id:'dragon8',kind:'dragon_symbol',target:8,label:'Land 8 Golden Dragons',coins:1000,xp:25},
      {id:'dragon16',kind:'dragon_charge',target:16,label:'Charge Dragon Power by 16%',coins:1200,xp:30}
    ],
    levelMilestones:[
      {level:5,name:'Rising Dragon Chest',coins:5000,xp:75},
      {level:10,name:'Dragon Adept Chest',coins:12000,xp:125},
      {level:15,name:'Imperial Fortune Chest',coins:20000,xp:175},
      {level:25,name:'Fortune Master Vault',coins:50000,xp:300}
    ]
  },

  /* Surgery 07 analytics. Local funnel logging is always on-device.
     Cross-user GA4 transport stays OFF until a real Measurement ID is supplied and the app's privacy/Data Safety disclosures are reviewed. */
  ANALYTICS:{
    schema:1,
    localEventLimit:500,
    spinMilestones:[1,5,10,25,50,100],
    networkEnabled:false,
    ga4MeasurementId:'',
    respectDoNotTrack:true
  },

  /* Surgery 08 production-safety gates. Features stay OFF until a real provider / verified billing flow is wired. */
  MONETIZATION:{rewardedAdsEnabled:false,iapEnabled:false,simulatedAds:false},

  /* Presentation tiers are based on total line return divided by bet. */
  WIN_FEEL:{returnBelow:1,nice:3,big:6,mega:18,epic:45},
  TIMING:{
    normal:{base:720,step:115,delay:65,antic:700,autoGap:460},
    turbo:{base:300,step:55,delay:30,antic:260,autoGap:240}
  },
  STORE:[
    {sku:'coins_small',ico:'🪙',name:'Pouch of Coins',coins:25000,price:'$0.99'},
    {sku:'coins_medium',ico:'💰',name:'Sack of Fortune',coins:150000,price:'$4.99'},
    {sku:'coins_large',ico:'🏮',name:'Dragon Chest',coins:400000,price:'$9.99',best:true},
    {sku:'coins_mega',ico:'🐲',name:'Imperial Vault',coins:1000000,price:'$19.99'}
  ],
  AD_REWARD:5000,
  ACH:[
    {id:'first_spin',ico:'🎰',name:'First Fortune',desc:'Spin the reels for the first time'},
    {id:'spins_100',ico:'🔥',name:'Reel Devotee',desc:'Complete 100 spins'},
    {id:'spins_1000',ico:'⚡',name:'Dragon Whisperer',desc:'Complete 1,000 spins'},
    {id:'big_win',ico:'✨',name:'Big Win',desc:'Win 10× your bet on one spin'},
    {id:'mega_win',ico:'💫',name:'Mega Win',desc:'Win 25× your bet on one spin'},
    {id:'epic_win',ico:'🌟',name:'Epic Win',desc:'Win 60× your bet on one spin'},
    {id:'hold_spin',ico:'🧧',name:'Coin Collector',desc:'Trigger the Hold & Spin bonus'},
    {id:'full_board',ico:'👑',name:'Grand Emperor',desc:'Fill all 15 cells in Hold & Spin'},
    {id:'free_spins',ico:'🪷',name:'Lotus Blessing',desc:'Trigger Free Spins'},
    {id:'dragon_power',ico:'🐉',name:'Dragon Awakened',desc:'Unleash Dragon Power for the first time'},
    {id:'jackpot',ico:'💎',name:'Jackpot!',desc:'Win any jackpot coin'},
    {id:'level_5',ico:'🏮',name:'Rising Star',desc:'Reach level 5'},
    {id:'level_10',ico:'🐉',name:'Dragon Adept',desc:'Reach level 10'},
    {id:'level_25',ico:'🏆',name:'Fortune Master',desc:'Reach level 25'},
    {id:'rich_100k',ico:'💵',name:'Six Figures',desc:'Hold a balance of 100,000 coins'}
  ]
};
DF.CFG.KEYS=Object.keys(DF.CFG.SYM);
})();

