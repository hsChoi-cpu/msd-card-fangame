const assert=require('node:assert/strict')
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js')
const city=require('../.test-dist/city.js'),{cards:C}=require('../.test-dist/v610-data.js')
const Q='quixote',P='pavel',O='ousia',A='ADVENTUROUS_SPIRIT',N='CONCEALED_NEEDLE'
const atk={type:'ATTACK',name:'타격',id:'test',power:6,effects:[]}
const fight=(...partyIds)=>new RaidBattle(()=>.88,{partyIds,encounter:{name:'표적',maxHp:3000,speed:[1,1],moves:[atk]}})
const eq=assert.deepEqual,ok=assert.ok,put=(u,k,n)=>u.keywords[k]={potency:n,count:null,sourceId:u.id}
const hit=(b,a,t,c)=>{const card=structuredClone(c);b.activate(card,a,t);b.dealAttack(a,t,card)}
const play=(b,u,c,t=u.id)=>b.playSpecial(u.id,b.createCard(u,c).uid,t)
const hurt=(b,u,n)=>b.dealEffectDamage(b.boss,u,n,{exact:true})
const link=(b,q,c,power)=>{const s=q.slots[0],i=b.boss.intents[0];i.card.power=power;s.cardUid=b.createCard(q,c).uid;s.targetIntentId=i.id;b.resolveLinked(s,i)}
let n=0
function test(label,run){try{run();n++}catch(e){console.error(label);throw e}}
test('data',()=>{eq(Object.keys(C).length,40);for(const c of Object.values(C))eq(validateCard(c),[])})
test('combined health, shield, recover, overkill, force dismount',()=>{
 const b=fight(Q),q=b.allies[0];eq([q.hp,q.maxHp,b.summons.length],[160,160,0]);ok(q.slots[0].speed>=6&&q.slots[0].speed<=10)
 b.apply(q,'SHIELD',{potency:3});hurt(b,q,28);eq([q.hp,q.horseHp],[135,15])
 b.executeEffectAction({action:'HEAL',value:10},q,q);eq(q.horseHp,25)
 hurt(b,q,30);eq([q.hp,q.maxHp,q.returnTurn],[115,120,4]);ok(!b.kw(q,'ROSINANTE'))
 ok(q.hand.some(c=>c.id===C.mount.id));ok(!play(b,q,C.mount).ok)
})
test('transition card, speed, paused keywords, horse slots',()=>{
 const b=fight(Q),q=b.allies[0],s=q.slots[0],spd=s.speed
 hurt(b,q,12)
 ok(b.playSpecial(Q,q.hand.find(c=>c.id===C.release.id).uid).ok)
 eq(s.speed,spd-4);eq(b.summons.length,1);const h=b.summons[0];eq(h.hp,28);eq(h.slots.length,1);ok(h.slots[0].targetIntentId)
 ok(!q.hand.some(c=>c.id===C.mount.id));ok(!play(b,q,C.mount).ok)
 b.apply(h,'POISON',{potency:4,count:3});q.switched=0;ok(play(b,q,C.mount).ok);eq(q.hp,148);eq(s.speed,spd);eq(b.summons.length,0)
 b.endTurn();b.startTurn();ok(play(b,q,C.release).ok);eq(b.summons[0].keywords.POISON.count,3);eq(b.summons[0].hp,28)
})
for(const mana of [0,1,2,6])test('return '+mana,()=>{
 const b=fight(Q),q=b.allies[0];hurt(b,q,40)
 for(let turn=2;turn<=4;turn++){b.endTurn();q.mana=mana;b.startTurn();eq(b.summons.length,turn===4?1:0)}
 eq(q.mana,Math.max(0,mana-3));eq(b.summons[0].hp,40)
 b.forceDeath(q,'사망');b.endTurn();eq(b.summons.length,0);ok(!q.returnTurn)
})
test('adventure tiers, stacking, clamp',()=>{
 const b=fight(Q),q=b.allies[0];b.apply(q,'ATTACK_UP',{potency:2})
 for(const [v,x,y,z] of [[0,0,0,0],[3,1,0,0],[5,1,1,0],[7,2,2,0],[10,2,2,2]]){
 city.change(b,q,A,v-b.kw(q,A));eq([b.kw(q,'ATTACK_UP'),b.kw(q,'HASTE'),b.kw(q,'DAMAGE_UP')],[x+2,y,z])}
 city.change(b,q,A,-15);eq(q.keywords[A].potency,0)
})
test('lance, idealism',()=>{
 const b=fight(Q),q=b.allies[0];link(b,q,C.lance,20);eq(b.kw(q,A),0)
 eq(b.events.find(e=>e.type==='CLASH').allyPower,26);eq(b.events.find(e=>e.type==='HIT').damage,52)
})
test('duel, post-consumption power, leap',()=>{
 const b=fight(Q,P),q=b.allies[0];put(q,A,3);link(b,q,C.duel,18)
 ok(!q.pending.some(p=>p.id==='ATTACK_UP'));eq(b.kw(q,A),2)
 const i=b.boss.intents[1];i.speed=30;i.targetId=P;i.targetSlotId=b.allies[1].slots[0].id
 ok(b.canLink(q.slots[0],i,C.leap));ok(!b.canLink(q.slots[0],i,C.wind))
})
test('fairness, hit split, counter',()=>{
 const b=fight(Q),q=b.allies[0];hit(b,q,b.boss,C.strike);eq(3000-b.boss.hp,7)
 delete b.boss.keywords.RUPTURE;b.dealAttack(q,b.boss,C.riposte,{isCounter:true});eq(b.boss.hp,2979)
})
test('advice purity, identity and reward',()=>{
 const b=fight(Q),q=b.allies[0];q.hand=[];const c=b.createCard(q,C.strike);b.createCard(q,C.strike)
 b.rng=()=>{throw Error('battle RNG')};const old=JSON.stringify([b.units(),b.log,b.events,b.turn,b.serial])
 const a=city.recommend(b);eq(JSON.stringify([b.units(),b.log,b.events,b.turn,b.serial]),old);eq(a.uid,c.uid)
 b.rng=()=>.99;q.advice=a;q.mana=10;q.slots[0].cardUid=c.uid;b.resolveLinked(q.slots[0],b.boss.intents[0])
 eq(q.mana,11);eq(b.kw(q,A),4)
})
test('poison immunity, growth, damage-down',()=>{
 const b=fight(P),p=b.allies[0];b.apply(p,'POISON',{potency:5,count:4});b.apply(p,'SHIELD',{potency:10});b.rng=()=>0;b.growPoison(p);eq(b.kw(p,'POISON'),6)
 b.tickEndKeywords();eq(p.hp,128);eq(b.kw(p,'SHIELD'),10)
 b.apply(p,'DAMAGE_DOWN',{potency:9});b.rng=()=>.99;hit(b,p,b.boss,C.knife);eq(b.boss.hp,2983);eq(b.kw(b.boss,'POISON'),7);ok(!p.keywords.POISON)
})
for(const [x,y,trigger] of [[98,97,false],[97,99,false],[98,99,true]])test('poison boundary '+x+'/'+y,()=>{
 const b=fight(P),p=b.allies[0],v=b.boss;b.apply(v,'POISON',{potency:x,count:y});b.apply(v,'SHIELD',{potency:999})
 b.runEffects(C.blades,'ON_HIT',p,v,{attackUse:{},hitIndex:0})
 eq(v.hp,trigger?2500:3000);eq(!v.keywords.POISON,trigger)
})
test('knife without needle, three strikes',()=>{
 const b=fight(P),p=b.allies[0],v=b.boss;put(p,N,0);hit(b,p,v,C.knife);eq(v.hp,2986)
 put(p,N,3);delete v.keywords.POISON;hit(b,p,v,C.blades);eq(b.kw(p,N),0)
 eq(b.events.filter(e=>e.label==='사천당가').map(e=>e.damage),[3,3,3]);eq(v.keywords.POISON.count,6)
})
test('rain once per use, primary first',()=>{
 const b=fight(P),p=b.allies[0],v=b.summon(b.boss,{...city.bird,id:'other',maxHp:500})
 put(p,N,10);eq(b.manaCost(p,C.rain),2);eq(b.finalPower(p,C.rain),24)
 b.apply(p,'POISON',{potency:8,count:4});hit(b,p,v,C.rain);eq(b.kw(p,N),0);eq(b.kw(v,'POISON'),14);eq(b.kw(b.boss,'POISON'),6)
 eq(b.events.filter(e=>e.label==='사천당가').map(e=>e.damage),[30,30])
 eq(b.events.filter(e=>e.type==='HIT').map(e=>e.damage),[24,24])
})
test('rain generation, use exclusion',()=>{
 const b=fight(P),p=b.allies[0];p.hand=p.hand.filter(c=>c.id!==C.rain.id);put(p,N,9)
 b.endTurn();ok(p.rainDue);b.startTurn();const r=p.hand.find(c=>c.generated&&c.id===C.rain.id);ok(r)
 eq(b.assignCard(p.slots[0].id,r.uid).ok,true);b.resolveTurn();eq(p.lastTurnUsed,0);ok(!p.discard.includes(r))
})
test('poison fractions',()=>{
 const b=fight(P),p=b.allies[0],v=b.boss;b.apply(v,'POISON',{potency:41,count:7})
 eq(b.finalPower(p,C.poison,0,v),22);b.runEffects(C.poison,'ON_CLASH_WIN',p,v);eq(v.keywords.POISON.count,10)
 hit(b,p,v,C.poison);eq([b.kw(v,'POISON'),v.keywords.POISON.count],[63,15])
})
test('grace, revenge, grudge cap, rescue',()=>{
 const b=fight(P,O,Q),[p,o,q]=b.allies,v=b.boss
 b.apply(p,'PROTECTION',{potency:1,sourceId:P});ok(!p.keywords.GRACE)
 b.apply(p,'SHIELD',{potency:2,sourceId:O});eq(o.keywords.GRACE.sourceId,P)
 city.change(b,v,'GRUDGE',2,'',p);hit(b,v,o,atk);hit(b,v,o,atk)
 eq(b.events.filter(e=>e.cardId===C.revenge.id&&e.type==='HIT').map(e=>e.power),[18])
 eq(b.kw(p,N),4);ok(!v.keywords.GRUDGE)
 b.apply(o,'BURN',{potency:1});b.apply(q,'BLEED',{potency:4});const old=o.hp;city.start(b)
 eq(o.hp,old+5);eq(b.kw(p,'POISON'),1);eq(b.kw(q,'BLEED'),4)
})
for(let n=0;n<27;n++)test('recipe '+n,()=>{
 const b=fight(O),o=b.allies[0],seq=[Math.floor(n/9),Math.floor(n/3)%3,n%3]
 eq(city.colors.map(k=>b.kw(o,k)),[2,2,2])
 for(let i of seq){city.change(b,o,city.colors[i],10);eq(b.kw(o,city.colors[i]),10);city.paint(b,o,i)}
 eq(o.canvas,[]);eq(b.kw(o,'ATTACK_UP'),0)
 const work=o.hand.at(-1);eq(work.name,{'000':'붉은 방','111':'푸른 방','222':'해바라기','001':'절규','002':'인상, 해돋이','011':'기억의 지속','112':'별이 빛나는 밤','022':'키스','122':'까마귀가 나는 밀밭','012':'게르니카'}[seq.sort().join('')])
 ok(work.freeHand&&work.generated);eq(b.handSize(o),3);ok(!o.keywords.DISTRACTION)
})
test('paint on use even if lost, cancel and replace',()=>{
 const b=fight(O),o=b.allies[0];link(b,o,C.red,30);eq(o.canvas,[])
 city.change(b,o,city.colors[0],8);link(b,o,C.red,30);eq(o.canvas,[0]);eq(b.kw(o,'ATTACK_UP'),1)
 city.change(b,o,city.colors[1],6);const c=b.createCard(o,C.repaint),old=JSON.stringify(o)
 ok(!b.playSpecial(O,c.uid).ok);eq(JSON.stringify(o),old)
 ok(b.playSpecial(O,c.uid,'PAINT_BLUE').ok);eq(o.canvas,[1]);eq(b.kw(o,'PAINT_RED'),10)
})
test('independent senses, summons and self',()=>{
 const b=fight(O),o=b.allies[0];play(b,o,C.field);eq(b.summons.length,3)
 for(let i=0;i<5;i++){hit(b,b.summons[0],b.boss,C.peck);hit(b,b.boss,o,atk);link(b,o,atk,1)}
 eq(o.senses,[3,3,3]);eq(city.colors.map(k=>b.kw(o,k)),[5,5,5])
 b.forceDeath(b.summons[0],'테스트');b.endTurn();b.startTurn();eq(b.summons.length,2);eq(b.summons[0].slots.length,1)
 b.endTurn();eq(b.summons.length,0);eq(b.kw(o,'PAINT_YELLOW'),8)
})
test('asymmetry, duplicate works, mana',()=>{
 const b=fight(O),o=b.allies[0];city.colors.forEach((k,i)=>put(o,k,i));city.start(b);eq(b.kw(o,'ATTACK_UP'),1)
 o.mana=1
 for(const i of [0,0,1])for(let j=0;j<3;j++){put(o,city.colors[i],5);city.paint(b,o,i)}
 eq(b.kw(o,'DISTRACTION'),3);eq(o.mana,3);eq(o.hand.filter(c=>c.id===C.redRoom.id).length,2)
 b.discardHandOverflow(o);eq(o.hand.length,6)
})
test('works, speed cap, restart',()=>{
 const b=fight(O,Q),[o,q]=b.allies;hurt(b,q,20);play(b,o,C.sunflower);eq(q.hp,160)
 play(b,o,C.kiss,Q);eq(b.kw(q,'BLESSING'),1)
 b.activate(C.memory,o,o);hit(b,b.boss,o,atk);b.boss.speed=[12,12];b.endTurn();b.startTurn();ok(b.boss.intents.every(i=>i.speed===3))
 b.endTurn();b.startTurn();ok(b.boss.intents.every(i=>i.speed===12))
 b.reset();eq(b.allies[0].canvas,[]);eq(b.allies[1].horseHp,40)
})
test('seal freezes resources and external effects',()=>{
 const b=fight(Q,P,O),[q,p,o]=b.allies;city.change(b,q,'GRACE',1,'',p)
 for(const u of b.allies)put(u,'EDEN_CHAIN',1)
 city.change(b,q,A,5);city.change(b,p,N,5);city.change(b,o,'PAINT_RED',5);eq(b.kw(q,'GRACE'),0)
 eq([q.keywords[A].potency,p.keywords[N].potency,o.keywords.PAINT_RED.potency],[1,1,2])
 for(const u of b.allies)delete u.keywords.EDEN_CHAIN
 eq(b.kw(q,'GRACE'),1);eq(b.summons.length,0)
})
// Real boss hooks are exercised on copies. Production fixed parties remain unchanged.
require('../.test-dist/abaddon.js')
const {bosses}=require('../.test-dist/raid.js')
for(const raid of bosses.slice(0,3))test('advice '+raid.name,()=>{
 const encounter={...raid.encounters.OMEN,fixedParty:undefined}
 const b=new RaidBattle(()=>.68,{encounter,partyIds:[Q,P,O]})
 for(let i=0;i<3&&b.status==='PLANNING';i++){
  const original=JSON.stringify([b.units(),b.log,b.events]);city.recommend(b);eq(JSON.stringify([b.units(),b.log,b.events]),original)
  b.autoAssign();b.resolveTurn();b.nextTurn()
 }
})
test('two independent regeneration ticks and delayed support',()=>{
 const b=fight(O,P),[o,p]=b.allies
 p.hp=10;play(b,o,C.sunflower);eq(p.hp,42);eq(b.kw(p,'BLESSING'),1);ok(b.kw(o,'GRACE'))
 b.tickStartKeywords();eq(p.hp,47);b.tickStartKeywords();eq(p.hp,52);eq(b.kw(p,'REGEN'),0)
})
test('each work resolves',()=>{
 for(const w of city.works){
   const b=fight(O,P),[o,p]=b.allies
   if(w.card.type==='SPECIAL')ok(play(b,o,w.card,P).ok)
   else if(w.card.type==='GUARD')b.activate(structuredClone(w.card),o,o)
   else link(b,o,w.card,2)
   if(w.card===C.guernica)eq([b.boss.keywords.BURN.count,b.boss.keywords.BLEED.count],[1,1])
   if(w.card===C.blueRoom)eq([b.kw(o,'SHIELD'),b.kw(p,'SHIELD')],[44,24])
   if(w.card===C.redRoom)eq(b.boss.keywords.BURN.count,5)
 }
})
test('birds act on the turn they are summoned',()=>{
 const b=fight(O),o=b.allies[0],s=o.slots[0],i=b.boss.intents[0]
 const c=b.createCard(o,C.yellow);ok(b.assignCard(s.id,c.uid,i.id).ok)
 ok(play(b,o,C.field).ok);eq(b.summons.length,3)
 for(const v of b.summons){
  eq(v.slots.length,1);ok(v.slots[0].speed>=4&&v.slots[0].speed<=7);eq(v.slots[0].targetId,'boss');eq(v.slots[0].targetIntentId,null)
 }
 eq(s.targetIntentId,i.id)
 const birds=b.summons.slice();b.resolveTurn()
 for(const v of birds)ok(b.events.some(e=>e.turn===1&&e.ownerId===v.id&&e.type!=='SUMMON_CREATED'),v.id)
 eq(b.summons.length,3);b.startTurn();ok(b.summons.every(v=>v.slots.length===1))
 b.endTurn();eq(b.summons.length,0)
})
test('new birds clash with free enemy slots only once',()=>{
 const b=fight(O),o=b.allies[0];play(b,o,C.field)
 const links=b.summons.map(v=>v.slots[0].targetIntentId).filter(Boolean)
 eq(links,[b.boss.intents[0].id])
})
// Rocinante only charges slower slots; without one it steadies itself instead of idling.
const slower=(b,h,speed)=>{for(const i of b.boss.intents)i.speed=speed;b.front.prepare(h);const a=h.slots[0]??h.intents[0];b.front.plan(h);return a}
test('rocinante compose replaces an idle turn',()=>{
 const b=fight(Q),q=b.allies[0];play(b,q,C.release);const h=b.summons[0]
 let s=slower(b,h,1);eq([s.autoCard.id,s.cardUid],[C.charge.id,s.autoCard.uid]);ok(s.targetIntentId)
 s=slower(b,h,99);eq([s.autoCard.id,s.cardUid,s.targetId],[C.compose.id,s.autoCard.uid,h.id]);ok(!s.targetIntentId&&!s.targetSlotId)
 eq(h.speed,[5,8]);ok(s.autoCard!==C.compose&&!C.compose.uid)
 b.boss.intents=[];s.speed=9;const hp=b.boss.hp
 b.resolveAlly(s);eq([b.kw(h,'PROTECTION'),b.kw(h,'SHIELD'),b.kw(h,'POWER_UP'),b.boss.hp],[1,5,0,hp])
 b.endTurn();b.startTurn();eq([b.kw(h,'PROTECTION'),b.kw(h,'SHIELD'),b.kw(h,'POWER_UP')],[0,0,1])
 eq(b.finalPower(h,C.charge),C.charge.power+1);b.endTurn();b.startTurn();eq(b.kw(h,'POWER_UP'),0)
})
test('rocinante compose when equal speed, taken slots, or controlled',()=>{
 const b=fight(Q),q=b.allies[0];play(b,q,C.release);const h=b.summons[0],roll=b.speedFor
 b.speedFor=()=>6;eq(slower(b,h,6).autoCard.id,C.compose.id);eq(slower(b,h,5).autoCard.id,C.charge.id)
 q.slots[0].targetIntentId=b.boss.intents[0].id;b.boss.intents.length=1
 eq(slower(b,h,1).autoCard.id,C.compose.id);b.speedFor=roll
 const x=fight(Q,P),[k,p]=x.allies;play(x,k,C.release);const r=x.summons[0];k.side=r.side='ENEMY'
 p.slots.forEach(z=>z.speed=99);x.front.prepare(r);x.front.plan(r)
 eq([r.intents.length,r.intents[0].card.id,r.intents[0].targetId],[1,C.compose.id,r.id])
 x.resolveBoss(r.intents[0]);eq([x.kw(r,'PROTECTION'),x.kw(r,'SHIELD')],[1,5])
 p.slots.forEach(z=>z.speed=1);x.front.prepare(r);x.front.plan(r);eq(r.intents[0].card.id,C.charge.id)
})
console.log('V6.10.0',n,'시나리오 통과')
