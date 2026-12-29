/* 3.0 presentation-only locale and graphics preferences; independent of dfd_v6 saves. */
(function(){
'use strict';
const key='dfd_presentation_v3';
const read=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
const p=read(),langInput=document.getElementById('v3Language'),graphicsInput=document.getElementById('v3Graphics');
let language=['en','pt'].includes(p.language)?p.language:(/^pt\b/i.test(navigator.language||'')?'pt':'en');
let graphics=['auto','high','low'].includes(p.graphics)?p.graphics:'auto';
const media=matchMedia('(prefers-reduced-motion: reduce)');
const reduced=()=>media.matches;
const lite=()=>reduced()||DF.state.settings.reduceMotion||graphics==='low'||(graphics==='auto'&&((navigator.deviceMemory||8)<=3||(navigator.hardwareConcurrency||8)<=4));
function save(){try{localStorage.setItem(key,JSON.stringify({language,graphics}))}catch{}}
function applyGraphics(){document.body.classList.toggle('v3-lite',lite());window.dispatchEvent(new Event('df-graphics-change'))}
const exact={
'Deluxe Slots':'Slots Deluxe','Balance':'Saldo','Bet':'Aposta','Win':'Ganho','Level':'Nível','Spin':'GIRAR','BET':'APOSTA','AUTO':'AUTO','DRAGON POWER':'PODER DO DRAGÃO',
'AWAKENING READY · NEXT PAID SPIN':'DESPERTAR PRONTO · PRÓXIMA JOGADA PAGA','Free Spin':'Giro grátis','FREE SPIN':'GIRO GRÁTIS','FREE SPINS':'GIROS GRÁTIS','FREE SPINS ×2':'GIROS GRÁTIS ×2','Left':'Restantes','Won':'Ganhos',
'20 lines · 4+ coins = HOLD & SPIN · lotus 1·3·5 = FREE SPINS':'20 linhas · 4+ moedas = RETER E GIRAR · lótus 1·3·5 = GIROS GRÁTIS',
'DAILY GIFT':'PRÉMIO DIÁRIO','DAILY QUESTS':'MISSÕES DIÁRIAS','Daily Quests':'Missões diárias','Progress & rewards':'Progresso e prémios','Paytable':'Tabela de prémios',
'NEXT LEVEL REWARD':'PRÉMIO DO PRÓXIMO NÍVEL','NEXT FORTUNE':'PRÓXIMA FORTUNA','Build your fortune':'Construa a sua fortuna','Your closest reward will appear here.':'O próximo prémio aparece aqui.',
'Virtual credits only. No real-money wagering, prizes, or cash value. For adult entertainment.':'Apenas créditos virtuais. Sem apostas em dinheiro real, prémios reais ou valor monetário. Entretenimento para adultos.',
'ENTER THE IMPERIAL FORTUNE':'ENTRE NA FORTUNA IMPERIAL','A free-play social slot adventure. Virtual coins only — no real-money wagering or cash prizes.':'Uma aventura gratuita de slots sociais. Apenas moedas virtuais — sem apostas em dinheiro real ou prémios monetários.',
'WELCOME BLESSING':'BÊNÇÃO DE BOAS-VINDAS','COINS':'MOEDAS','STARTER DRAGON POWER':'PODER INICIAL DO DRAGÃO','CLAIM & START':'RECEBER E COMEÇAR','Claim bonus & skip tutorial':'Receber bónus e saltar tutorial','NEXT':'SEGUINTE',
'YOUR FIRST SPIN IS FREE':'O PRIMEIRO GIRO É GRÁTIS','THAT WAS A PAYLINE WIN':'GANHOU NUMA LINHA','CHARGE THE DRAGON':'CARREGUE O DRAGÃO','FORTUNE RETURNS TOMORROW':'A FORTUNA VOLTA AMANHÃ','SHOW DAILY BLESSING':'VER BÊNÇÃO DIÁRIA',
'This free demo spin costs no coins and uses a tutorial outcome to teach one real 20-line payline — tap SPIN.':'Este giro de demonstração é gratuito e usa um resultado de tutorial para ensinar uma das 20 linhas. Toque em GIRAR.',
'This free demo spin costs no coins and uses a tutorial outcome. Tap SPIN to see how a payline works.':'Este giro de demonstração é gratuito e usa um resultado de tutorial. Toque em GIRAR para aprender.',
'Matching symbols pay from the left across 20 fixed lines.':'Símbolos iguais pagam da esquerda para a direita em 20 linhas fixas.',
'Golden Dragon symbols charge the meter. At 100%, the next paid spin awakens a WILD.':'Os dragões dourados carregam o medidor. Aos 100%, o próximo giro pago desperta um WILD.',
'Daily Blessings build a 7-day streak. Daily Quests reward the play you already do — complete all 3 to open a bonus chest.':'As bênçãos diárias formam um ciclo de 7 dias. Complete as 3 missões para abrir um baú de bónus.',
'Daily Blessings build a streak and Daily Quests lead to a bonus chest.':'As bênçãos diárias formam um ciclo e as missões levam a um baú de bónus.',
'THE DRAGON AWAKENS':'O DRAGÃO DESPERTA','BIG WIN':'GRANDE GANHO','MEGA WIN':'MEGA GANHO','EPIC WIN':'GANHO ÉPICO','NICE WIN':'BOM GANHO','GOOD WIN':'BOM GANHO','WIN':'GANHO','RETURN':'RETORNO','BONUS WIN':'GANHO DE BÓNUS','FREE SPINS TOTAL':'TOTAL DE GIROS GRÁTIS','Tap to continue':'Toque para continuar',
'AWAKENING':'DESPERTAR','THE DRAGON CHANGES FATE':'O DRAGÃO MUDA O DESTINO','ALL WINS ×2 · TAP TO BEGIN':'TODOS OS GANHOS ×2 · TOQUE PARA COMEÇAR','RETRIGGER!':'GIROS EXTRA!',
'FORTUNE FAVORS YOU':'A FORTUNA FAVORECE-O','FORTUNE IS RISING':'A FORTUNA CRESCE','DRAGON FORTUNE UNLEASHED':'FORTUNA DO DRAGÃO LIBERTADA','FORTUNE COLLECTED':'FORTUNA RECOLHIDA','IMPERIAL FORTUNE':'FORTUNA IMPERIAL',
'Dragon Hold & Spin':'Reter e Girar do Dragão','Press spin · coins lock & reset respins · fill 15 for the Grand':'Gire · as moedas ficam fixas e repõem os giros · preencha 15 para o Grand','Respins':'Giros','Locked':'Fixas','Total':'Total','COLLECT':'RECOLHER','BOARD FULL':'TABULEIRO CHEIO',
'RETURN OF FORTUNE':'REGRESSO DA FORTUNA','Daily Blessing':'Bênção diária','START YOUR STREAK':'INICIE O SEU CICLO','Return each day to advance the 7-day reward cycle. Missing a day restarts the cycle.':'Volte diariamente para avançar no ciclo de 7 dias. Se faltar um dia, o ciclo recomeça.',
'TODAY\'S JOURNEY':'JORNADA DE HOJE','COMPLETE 3 · OPEN THE DAILY CHEST':'COMPLETE 3 · ABRA O BAÚ DIÁRIO','CLAIMED TODAY · RETURN TOMORROW':'RECEBIDO HOJE · VOLTE AMANHÃ','IMPERIAL CHEST':'BAÚ IMPERIAL','DAILY QUEST CHEST':'BAÚ DE MISSÕES','CLAIMED':'RECEBIDO','CLAIM':'RECEBER','OPEN CHEST':'ABRIR BAÚ','COMPLETE ALL 3':'COMPLETE AS 3','LEVEL REWARDS':'PRÉMIOS DE NÍVEL','LEVEL REWARD READY':'PRÉMIO DE NÍVEL PRONTO','CHEST CLAIMED':'BAÚ RECEBIDO','QUESTS READY':'MISSÕES PRONTAS','TOMORROW':'AMANHÃ','FORTUNE JOURNEY':'JORNADA DA FORTUNA','MASTERED':'CONCLUÍDO','All milestone rewards claimed':'Todos os prémios recebidos',
'Settings':'Definições','Effects':'Efeitos','Game sound volume':'Volume dos efeitos','Sound on':'Som ligado','Mute or unmute all audio':'Ativar ou silenciar todo o som','Temple music':'Música do templo','Optional background music':'Música de fundo opcional','Music volume':'Volume da música','Independent of effects':'Independente dos efeitos','Haptics':'Vibração','Vibration on wins and bonuses':'Vibração em ganhos e bónus','Turbo spin':'Giro turbo','Faster reels and shorter waits':'Rolos mais rápidos e menor espera','Reduce motion':'Reduzir movimento','Calmer animations and effects':'Animações e efeitos mais suaves','Reset all progress':'Apagar todo o progresso','Language':'Idioma','Game interface language':'Idioma do jogo','Graphics':'Gráficos','Low mode reduces decorative effects':'Modo baixo reduz efeitos decorativos','High':'Alto','Low':'Baixo','Auto':'Automático','Coin Shop':'Loja de moedas','Coin shop':'Loja de moedas','Boost your fortune':'Aumente a sua fortuna','Achievements':'Conquistas','ACHIEVEMENT UNLOCKED':'CONQUISTA DESBLOQUEADA',
'Close':'Fechar','Decrease bet':'Diminuir aposta','Increase bet':'Aumentar aposta','Effects volume':'Volume dos efeitos','Dragon Power meter':'Medidor do poder do dragão','Daily rewards and quests':'Prémios e missões diárias','Level reward progress':'Progresso do prémio de nível','Next recommended goal':'Próximo objetivo','Welcome to Dragon Fortune Deluxe':'Bem-vindo a Dragon Fortune Deluxe','Win celebration':'Celebração do ganho','Hold and Spin bonus':'Bónus Reter e Girar',
'Golden Dragon':'Dragão dourado','Fu Lion':'Leão Fu','Golden Turtle':'Tartaruga dourada','Lucky Koi':'Carpa da sorte','Sacred Lotus':'Lótus sagrado','Gold Ingot':'Lingote de ouro','Fortune Coin':'Moeda da fortuna','Ace':'Ás','King':'Rei','Queen':'Dama','Jack':'Valete','Ten':'Dez',
'Rising Dragon Chest':'Baú do dragão ascendente','Dragon Adept Chest':'Baú do adepto do dragão','Imperial Fortune Chest':'Baú da fortuna imperial','Fortune Master Vault':'Cofre do mestre da fortuna','Pouch of Coins':'Bolsa de moedas','Sack of Fortune':'Saco da fortuna','Dragon Chest':'Baú do dragão','Imperial Vault':'Cofre imperial',
'Spin 20 times':'Gire 20 vezes','Spin 35 times':'Gire 35 vezes','Land 6 winning spins':'Obtenha 6 giros vencedores','Land 10 winning spins':'Obtenha 10 giros vencedores','Score 2 wins of 2× bet or more':'Obtenha 2 ganhos de pelo menos 2× a aposta','Collect 5 Fortune Coins':'Recolha 5 moedas da fortuna','Land 8 Golden Dragons':'Obtenha 8 dragões dourados','Charge Dragon Power by 16%':'Carregue o poder do dragão em 16%',
'FREE TUTORIAL SPIN · NO BET DEDUCTED':'GIRO GRATUITO DE TUTORIAL · SEM DESCONTAR APOSTA','SPIN AGAIN':'GIRAR NOVAMENTE','FORTUNE AWAITS · TAP SPIN':'A FORTUNA ESPERA · TOQUE EM GIRAR','DRAGON WILD UNLEASHED':'WILD DO DRAGÃO LIBERTADO','FORTUNE COINS! DRAGON HOLD & SPIN!':'MOEDAS DA FORTUNA! RETER E GIRAR DO DRAGÃO!',
'Progress could not be saved. Please restart or free storage.':'Não foi possível guardar o progresso. Reinicie ou liberte espaço.','Progress storage unavailable — game paused':'Armazenamento indisponível — jogo em pausa','Save failed — game paused':'Erro ao guardar — jogo em pausa','Restart game':'Reiniciar jogo','Your saved progress could not be read. No saved data has been overwritten. Restart the game to try again.':'Não foi possível ler o progresso guardado. Nenhum dado foi substituído. Reinicie o jogo.',
'Reset all progress? Coins, level, and achievements will be erased.':'Apagar todo o progresso? Moedas, nível e conquistas serão apagados.','Reset could not be saved. Please check device storage.':'Não foi possível guardar a reposição. Verifique o armazenamento.',
'Welcome bonus claimed · tutorial skipped':'Bónus de boas-vindas recebido · tutorial saltado','Tutorial complete · your fortune journey begins':'Tutorial concluído · começa a sua jornada',
'First Fortune':'Primeira fortuna','Reel Devotee':'Devoto dos rolos','Dragon Whisperer':'Mestre dos dragões','Big Win':'Grande ganho','Mega Win':'Mega ganho','Epic Win':'Ganho épico','Coin Collector':'Coleccionador de moedas','Grand Emperor':'Grande imperador','Lotus Blessing':'Bênção do lótus','Dragon Awakened':'Dragão despertado','Rising Star':'Estrela ascendente','Dragon Adept':'Adepto do dragão','Fortune Master':'Mestre da fortuna','Six Figures':'Seis dígitos',
'Spin the reels for the first time':'Gire os rolos pela primeira vez','Trigger the Hold & Spin bonus':'Active o bónus Reter e Girar','Fill all 15 cells in Hold & Spin':'Preencha as 15 casas em Reter e Girar','Trigger Free Spins':'Active os giros grátis','Unleash Dragon Power for the first time':'Liberte o poder do dragão pela primeira vez','Win any jackpot coin':'Ganhe uma moeda de jackpot','Hold a balance of 100,000 coins':'Tenha um saldo de 100.000 moedas'
};
Object.assign(exact,{
 'BEST VALUE':'MELHOR VALOR','SOON':'EM BREVE','Purchases are processed securely by Google Play.':'As compras são processadas em segurança pelo Google Play.','Earn free coins through Daily Blessings and Daily Quests. More reward options are coming soon.':'Ganhe moedas grátis com as bênçãos e missões diárias. Mais opções de prémios estarão disponíveis em breve.',
 'ONE MORE FORTUNE COIN FOR HOLD & SPIN':'MAIS UMA MOEDA PARA RETER E GIRAR','ONE MORE LOTUS FOR FREE SPINS':'MAIS UM LÓTUS PARA GIROS GRÁTIS','DRAGON AWAKENING READY · PRESS SPIN':'DESPERTAR DO DRAGÃO PRONTO · TOQUE EM GIRAR','DRAGON AWAKENING READY · NEXT PAID SPIN':'DESPERTAR DO DRAGÃO PRONTO · PRÓXIMO GIRO PAGO','LAND GOLDEN DRAGONS TO CHARGE POWER':'OBTENHA DRAGÕES DOURADOS PARA CARREGAR O PODER','FREE REWARD READY · CLAIM IT FIRST':'PRÉMIO GRÁTIS DISPONÍVEL · RECEBA PRIMEIRO',
 'Out of credits — check the coin shop':'Sem créditos — veja a loja de moedas','Low on credits — open the coin shop for options':'Poucos créditos — veja opções na loja','Turbo spin on':'Giro turbo ligado','Turbo spin off':'Giro turbo desligado','Rewarded ads are not available yet':'Os anúncios com prémios ainda não estão disponíveis','Free coins available again soon':'Moedas grátis disponíveis em breve','Coin packs are coming soon':'Pacotes de moedas disponíveis em breve','Purchase was not completed':'A compra não foi concluída',
 'Fortune Deluxe':'Fortune Deluxe','FULL BOARD — DRAGON GRAND!':'TABULEIRO CHEIO — DRAGON GRAND!',
 'Pays shown at bet 10, scaled to your bet, 3 / 4 / 5 of a kind from the leftmost reel across 20 fixed lines. Pairs pay from the left (Dragon 1×; Lion, Turtle and Koi 0.20×; Lotus and Ingot 0.12×); 2 Fortune Coins anywhere return 0.12× bet and 3 return 0.40×. Collect 4+ Fortune Coins to enter Hold & Spin: coins lock in place, landing a coin resets respins to 3, and filling all 15 positions awards the Grand. Land a Sacred Lotus on reels 1, 3 and 5 to win 8 free spins with all wins doubled — retriggers add +4. Free-play only — credits have no cash value.':'Prémios apresentados para aposta de 10, ajustados à sua aposta: 3, 4 ou 5 símbolos iguais a partir do rolo esquerdo, em 20 linhas fixas. Pares pagam da esquerda (Dragão 1×; Leão, Tartaruga e Carpa 0,20×; Lótus e Lingote 0,12×). Duas moedas em qualquer posição devolvem 0,12× a aposta e três devolvem 0,40×. Recolha 4 ou mais moedas para Reter e Girar: as moedas ficam fixas, cada nova moeda repõe 3 giros e preencher as 15 casas dá o Grand. Obtenha lótus nos rolos 1, 3 e 5 para ganhar 8 giros grátis com ganhos a dobrar; reativações dão mais 4 giros. Jogo gratuito: créditos sem valor monetário.'
});
const patterns=[
[/^(\d[\d,.]*) coins$/,'$1 moedas'],[/^Fortune Coin ×(\d+)\+ anywhere$/,'Moeda da fortuna ×$1+ em qualquer posição'],[/^Sacred Lotus on reels 1·3·5$/,'Lótus sagrado nos rolos 1·3·5'],[/^(\d+) FREE SPINS ×(\d+)$/,'$1 GIROS GRÁTIS ×$2'],[/^(\d+) OF (\d+)$/,'$1 DE $2'],[/^DAY (\d+)$/,'DIA $1'],[/^(\d+) DAY STREAK$/,'$1 DIAS SEGUIDOS'],[/^CLAIM DAY (\d+)(.*)$/,'RECEBER DIA $1$2'],[/^(.+) COINS$/,'$1 MOEDAS'],[/^SPIN · (\d+)$/,'GIRAR · $1'],[/^(\d+) MORE FOR THE GRAND$/,'FALTAM $1 PARA O GRAND'],[/^(\d+ \/ \d+) unlocked$/,'$1 desbloqueadas'],
[/^FREE SPIN ×(\d+)$/,'GIRO GRÁTIS ×$1'],[/^Free spins complete — (.+)$/,'Giros grátis concluídos — $1'],[/^LEVEL UP! (.+)$/,'SUBIU DE NÍVEL! $1'],[/^Bet lowered to (.+)$/,'Aposta reduzida para $1'],[/^Complete (.+) spins$/,'Complete $1 giros'],[/^Reach level (\d+)$/,'Atinja o nível $1'],[/^Win (\d+)× your bet on one spin$/,'Ganhe $1× a aposta num giro'],[/^DRAGON FORTUNE DELUXE v(.+) · FREE-PLAY SOCIAL GAME$/,'DRAGON FORTUNE DELUXE v$1 · JOGO SOCIAL GRATUITO'],
[/^The free tutorial returned (.+) coins\. Matching symbols pay from the left across 20 fixed lines\. Choose your bet, then spin at your own pace\.$/,'O tutorial gratuito devolveu $1 moedas. Os símbolos iguais pagam da esquerda em 20 linhas fixas. Escolha a aposta e jogue ao seu ritmo.'],
[/^Your starter blessing charged Dragon Power to (.+)%\. Natural Golden Dragon symbols add (.+)% each\. At 100%, the next paid spin awakens a WILD\.$/,'A bênção inicial carregou o poder do dragão até $1%. Cada dragão dourado acrescenta $2%. Aos 100%, o próximo giro pago desperta um WILD.'],
[/^(BIG WIN|MEGA WIN|EPIC WIN|GOOD WIN|NICE WIN|WIN|RETURN|BONUS WIN) (.+)$/,(m,a,b)=>(exact[a]||a)+' '+b]
];
function translate(s){
 if(language!=='pt')return s;
 const t=s.trim();if(!t)return s;
 let r=exact[t]||exact[t.replace(/\s+/g,' ')];if(!r){r=t;for(const [re,to] of patterns)if(re.test(r))r=r.replace(re,to)}
 return s.replace(t,r);
}
// Preserve each original string and don't mutate engine configuration or saved mission labels.
const tracked=new WeakMap(),attrs=new WeakMap();
function updateText(n){
 if(!n.parentElement||n.parentElement.closest('script,style,#grid,#hnsGrid,option[value="en"],option[value="pt"]'))return;
 const last=tracked.get(n),raw=last&&n.data===last.rendered?last.raw:n.data,out=translate(raw);
 tracked.set(n,{raw,rendered:out});if(n.data!==out)n.data=out;
}
function updateAttr(el){if(!el.hasAttribute('aria-label'))return;const v=el.getAttribute('aria-label'),last=attrs.get(el),raw=last&&v===last.rendered?last.raw:v,out=translate(raw);attrs.set(el,{raw,rendered:out});if(v!==out)el.setAttribute('aria-label',out)}
function scan(root){if(root.nodeType===3){updateText(root);return}if(root.nodeType!==1||root.closest('script,style,#grid,#hnsGrid'))return;updateAttr(root);root.querySelectorAll('[aria-label]').forEach(updateAttr);const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(walk.nextNode())updateText(walk.currentNode)}
const observer=new MutationObserver(records=>{for(const m of records){if(m.type==='characterData')updateText(m.target);else if(m.type==='attributes')updateAttr(m.target);else for(const n of m.addedNodes)scan(n)}});
function applyLanguage(){document.documentElement.lang=language==='pt'?'pt':'en';scan(document.body)}
DF.presentation={lite,reduced,translate,language:()=>language};
langInput.value=language;graphicsInput.value=graphics;
langInput.addEventListener('change',()=>{language=langInput.value;save();applyLanguage()});
graphicsInput.addEventListener('change',()=>{graphics=graphicsInput.value;save();applyGraphics()});
media.addEventListener?.('change',applyGraphics);
document.getElementById('setMotion').addEventListener('change',()=>queueMicrotask(applyGraphics));
applyGraphics();applyLanguage();
observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label']});
})();
