const A=require('node:assert/strict')
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js')
const R=require('../.test-dist/reha.js'),{C}=R,E=R.entry.encounters.OMEN
const city=require('../.test-dist/city.js'),art=require('../.test-dist/v610-data.js').cards
const fight=(n=.73)=>new RaidBattle(()=>n,{encounter:E})
const h=(b,u)=>b.kw(u,'HYPNOSIS'),d=(b,u)=>b.kw(u,'HYPNOTIZED')
const lock=(b,...us)=>us.forEach(u=>R.hypnosis(b,u,12))
const next=b=>{b.endTurn();b.startTurn()}
const use=(b,c,t)=>{b.activate(c,b.boss,t);b.dealAttack(b.boss,t,c)}
let count=0
function test(name,run){try{run();count++}catch(e){console.error(name);throw e}}
test('formation',()=>{
 A.throws(()=>new RaidBattle(Math.random,{encounter:E,partyIds:['zeta']}))
 let b=new RaidBattle(Math.random,{encounter:E,partyIds:E.fixedParty.slice().reverse()})
 A.equal(b.boss.hp,720);A.equal(E.moves.length,10);A.equal(E.passives.length,5)
 for(const c of E.moves)A.deepEqual(validateCard(c),[])
 A.equal(C.shower.power,15)
 A.ok(b.allies.every(u=>h(b,u)===1));A.equal(b.allies.filter(u=>b.kw(u,'STAGE')).length,1)
})
test('draw limits and target bias',()=>{
 let seed=21,n=0
 const b=fight();b.rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let j=0;j<1000;j++){
  const a=E.planMoves(b,6)
  A.ok(a.includes(C.tick)||a.includes(C.gaze));A.ok(!a.includes(C.dance)&&!a.includes(C.assist))
  for(const c of E.moves.slice(2))A.ok(a.filter(v=>v===c).length<=1)
  A.ok(a.filter(v=>['COUNTER','GUARD','EVADE'].includes(v.type)).length<=2)
  if(b.pickBossSlot(b.allies[0],b.friendlySlots(),false).ownerId===b.allies[0].id)n++
 }
 A.ok(n>610&&n<720,n+' / 1000')
 A.equal(fight(.1).boss.intents.some(i=>i.card.id===C.tick.id),true)
 A.equal(fight(.9).boss.intents.some(i=>i.card.id===C.gaze.id),true)
})
test('tiers',()=>{
 const b=fight(),[q,p,o]=b.allies;R.hypnosis(b,q,2);R.hypnosis(b,p,3);R.hypnosis(b,o,7);next(b)
 A.deepEqual(b.allies.map(u=>b.kw(u,'BIND')),[0,1,2]);A.equal(b.kw(o,'STAGE'),1)
})
test('clash & lock',()=>{
 const b=fight(),star=b.allies.find(u=>b.kw(u,'STAGE'))
 b.allies.forEach(u=>R.hypnosis(b,u,5))
 b.runEffects(C.shower,'ON_CLASH_LOSE',b.boss,star)
 A.equal(h(b,star),3);A.ok(b.allies.every(u=>u===star||h(b,u)===5))
 lock(b,star);R.hypnosis(b,star,-9);A.equal(h(b,star),10);b.boss.hp=600;next(b)
 A.equal(b.boss.hp,630);A.equal(star.side,'ENEMY');A.equal(h(b,star),0)
 A.equal(b.kw(star,'HASTE'),2);A.equal(b.kw(star,'POWER_UP'),2)
 A.equal(b.kw(star,'BIND'),0);A.equal(d(b,star),2)
 A.equal(b.finalPower(b.boss,C.dance),17);R.hypnosis(b,star,5);A.equal(h(b,star),0)
 next(b);A.equal(d(b,star),1);next(b);A.equal(star.side,'ALLY');A.equal(b.boss.hp,630)
})
test('card triggers',()=>{
 const b=fight(),[q,p,o]=b.allies
 use(b,C.tick,p);A.equal(h(b,p),4);A.equal(p.pending.filter(v=>v.id==='BIND').length,2)
 A.equal(b.finalPower(b.boss,C.gaze,0,p),14)
 use(b,C.rose,o);A.equal(h(b,o),3);A.equal(b.kw(o,'BLEED'),2)
 use(b,C.opening,q);A.equal(h(b,q),2)
 R.hypnosis(b,p,2);use(b,C.gaze,p);A.ok(p.pending.some(v=>v.id==='PARALYSIS'))
})
test('evade caps and counter',()=>{
 const b=fight(),u=b.allies[1];b.activate(C.trick,b.boss,u)
 for(let i=0;i<5;i++)A.ok(b.evade(b.boss,10,u))
 A.equal(h(b,u),4);A.equal(b.boss.pending.filter(v=>v.id==='HASTE').length,2)
 R.hypnosis(b,u,1);A.ok(b.evade(b.boss,16,u));A.ok(!b.evade(b.boss,17,u));A.equal(h(b,u),3)
 b.runEffects(C.hat,'BEFORE_COUNTER_HIT',b.boss,u);A.equal(b.kw(b.boss,'SHIELD'),10)
 b.activate(C.dark,b.boss,u);for(let i=0;i<2;i++)b.runEffects(C.dark,'ON_HIT_TAKEN',b.boss,u)
 A.equal(u.pending.filter(v=>v.id==='DISTRACTION').length,1)
})
test('two controlled, shared hits, auto lock, dance',()=>{
 const b=fight(),[q,p,o]=b.allies
 lock(b,p,o);next(b)
 A.equal(b.finalPower(b.boss,C.dance),19)
 A.equal(b.boss.intents.filter(v=>v.card.id===C.dance.id).length,1)
 const old=JSON.stringify(p.intents);b.autoAssign();b.autoAssign();A.equal(JSON.stringify(p.intents),old)
 A.ok(!b.assignCard(p.slots[0].id,p.hand[0].uid).ok)
 A.ok(!b.playSpecial(p.id,p.hand[0].uid).ok)
 for(const u of [p,o,p])b.performHit(u,q,C.opening,{forcedPower:2})
 A.equal(h(b,q),3)
 b.runEffects(C.dance,'ON_CLASH_WIN',b.boss,q);A.ok(o.pending.some(x=>x.id==='ATTACK_UP'))
 b.runEffects(C.dance,'ON_CLASH_LOSE',b.boss,q);A.equal(d(b,p),1);b.endTurn()
 A.equal(d(b,p),0);A.equal(d(b,o),0)
})
test('card and mana actually spent',()=>{
 const b=fight(),p=b.allies[1]
 lock(b,p);next(b);b.boss.intents=[]
 const i=p.intents[0];A.ok(i)
 const mana=p.mana,cost=b.manaCost(p,i.card)
 b.resolveTurn();A.ok(!p.hand.some(c=>c.uid===i.card.uid))
 A.ok(p.usedThisTurn>0);A.equal(p.mana,Math.min(p.maxMana,mana-cost+p.manaRegen))
})
test('auto special, ally support & cost',()=>{
 const b=fight(.01),o=b.allies[2];b.boss.hp=400
 lock(b,o);o.hand=[];for(let i=0;i<3;i++)b.createCard(o,art.sunflower)
 next(b);A.equal(b.boss.hp,580);A.equal(b.kw(o,'SHIELD'),10)
 A.equal(b.events.filter(e=>e.type==='SPECIAL_PLAYED'&&e.ownerId===o.id).length,1)
 A.equal(o.mana,28-3-b.manaCost(o,art.sunflower))
})
test('awake threshold, summons and reset',()=>{
 A.deepEqual([95,100,116,120,128,160].map(maxHp=>R.threshold({maxHp})),[15,15,18,18,20,24])
 const b=fight(),[q,p,o]=b.allies,v=b.summon(o,city.bird)
 lock(b,o,v);next(b);A.equal(v.side,'ENEMY');A.equal(d(b,v),0)
 b.apply(o,'SHIELD',{potency:10});b.dealEffectDamage(q,o,27,{exact:true});A.equal(o.wake,17)
 b.dealEffectDamage(o,o,2,{exact:true});b.dealEffectDamage(q,o,2,{label:'독',exact:true});A.equal(o.wake,17)
 b.performHit(p,o,C.opening,{forcedPower:5})
 A.equal(o.side,'ALLY');A.equal(o.wake,0);A.equal(v.side,'ALLY');A.ok(!o.intents.length)
 b.reset();A.equal(b.turn,1);A.equal(b.summons.length,0)
})
test('multi break and cancelled dance',()=>{
 const b=fight(),[q,p,o]=b.allies;lock(b,o);next(b)
 const before=o.hp;o.wake=17
 b.dealAttack(q,o,{...C.tick,id:'probe',power:60})
 A.ok(o.hp<before);A.equal(d(b,o),0)
 A.equal(b.events.filter(e=>e.type==='HIT'&&e.targetId==='ousia').length,1)
 b.resolveTurn();A.ok(!b.events.some(e=>e.type==='CARD_USED'&&e.cardId===C.dance.id))
})
test('curtain and deaths',()=>{
 const b=fight();lock(b,...b.allies);next(b);A.equal(b.status,'LOST');A.ok(b.boss.curtain)
 const g=fight(),[q,p,o]=g.allies;lock(g,q,p);next(g)
 g.forceDeath(o,'test');A.equal(E.outcome(g),'LOST');A.equal(g.status,'LOST')
 const f=fight();lock(f,f.allies[1]);next(f);f.forceDeath(f.allies[1],'test')
 A.equal(f.allies[1].hp,0);A.equal(d(f,f.allies[1]),0);A.equal(E.outcome(f),undefined)
})
test('assistance probability boundary and snapshots',()=>{
 for(const n of [.29999,.30]){
  const b=fight(n),u=b.allies[1];lock(b,u);next(b)
  const ev=b.boss.show.find(x=>x.id==='boss')
  A.equal(!!ev,n<.30)
  if(ev){
    const get=states=>states.find(v=>v.id===u.id).keywords.SHIELD?.potency??0
    A.equal(get(ev.after)-get(ev.before),10)
  }
 }
})
test('reduction no stacking and immediate release',()=>{
 const b=fight(),[q,p,o]=b.allies
 lock(b,p,o);next(b)
 for(const [victim,amount] of [[p,70],[o,70],[null,100]]){
  const hp=b.boss.hp
  b.dealEffectDamage(q,b.boss,100)
  A.equal(hp-b.boss.hp,amount)
  if(victim){
   R.damage(b,q,victim,50)
   b.autoAssign()
   A.ok(victim.slots.every(s=>!s.cardUid))
  }
 }
})
test('natural expiry and next turn control',()=>{
 const b=fight(),[q,p]=b.allies
 lock(b,p);next(b);A.equal(d(b,p),2)
 next(b);A.equal(d(b,p),1);A.equal(b.finalPower(b.boss,C.dance),17)
 next(b);A.equal(d(b,p),0);A.equal(p.side,'ALLY')
 A.ok(b.friendlySlots().includes(p.slots[0]))
})
for(const hero of HEROES)test('side '+hero.id,()=>{
 const others=E.fixedParty.filter(id=>id!==hero.id).slice(0,2)
 const b=new RaidBattle(()=>.69,{partyIds:[hero.id,...others],encounter:{...E,fixedParty:undefined}})
 const u=b.allies[0];lock(b,u);next(b)
 A.equal(b.allies[0],u);A.equal(u.side,'ENEMY');A.equal(u.slots.length,2)
 A.ok(!b.friendlySlots().some(s=>s.ownerId===u.id))
 b.autoAssign();b.resolveTurn();A.ok(b.units().every(u=>Number.isFinite(u.hp)))
})
test('controlled Ousia birds act on the summon turn',()=>{
 for(const n of [.01,.4,.73]){
  const b=fight(n),o=b.allies[2];lock(b,o);o.hand=[];for(let i=0;i<3;i++)b.createCard(o,art.field)
  next(b)
  A.equal(b.summons.length,3)
  for(const v of b.summons){
   A.equal(v.side,'ENEMY');A.equal(v.slots.length,0);A.equal(v.intents.length,1)
   A.equal(b.getUnit(v.intents[0].targetId).side,'ALLY')
  }
  const links=b.friendlySlots().map(s=>s.targetIntentId).filter(Boolean)
  A.equal(new Set(links).size,links.length)
  b.autoAssign();b.resolveTurn();A.ok(b.units().every(u=>Number.isFinite(u.hp)))
 }
})
test('Reha keyword links',()=>{
 const src=require('node:fs').readFileSync('src/references.ts','utf8'),m={exports:{}}
 new Function('exports',require('typescript').transpile(src,{module:'CommonJS'}))(m.exports)
 const refs=m.exports.references,ids={'최면 상태':'HYPNOTIZED','최면':'HYPNOSIS','표식-무대의 주인공':'STAGE','속박':'BIND','신속':'HASTE','위력 증가':'POWER_UP','출혈':'BLEED',
  '사고 분산':'DISTRACTION','마비':'PARALYSIS','보호막':'SHIELD','보호':'PROTECTION','공격력 증가':'ATTACK_UP','피해량 증가':'DAMAGE_UP'}
 const texts=[...Object.values(C).map(c=>[c.id,c.description]),...Object.entries(R.keywords).map(([id,k])=>[id,k.tooltip])]
 for(const [id,text] of texts){
  const want=[...text.matchAll(new RegExp(Object.keys(ids).join('|'),'g'))].map(x=>[x.index,x[0],ids[x[0]]])
  A.deepEqual(refs[id]??[],want,id)
  for(const [i,label] of refs[id]??[])A.equal(text.substr(i,label.length),label)
 }
})
console.log('V6.11.0',count,'시나리오 통과')
