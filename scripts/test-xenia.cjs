const assert=require('node:assert/strict');
const {RaidBattle,HEROES,PLAYER_KEYWORDS,validateCard}=require('../.test-dist/engine.js');
const {LUCK,DEPLETION}=require('../.test-dist/xenia.js');
const {encounters}=require('../.test-dist/abaddon.js');
const cards=HEROES.find(h=>h.id==='xenia').deck;
const card=(id)=>structuredClone(cards.find(item=>item.id==='xenia-'+id));
const strike=(power,type='ATTACK')=>({id:'fixture-strike',name:'시험 공격',power,type,effects:[]});
const battle=(partyIds=['xenia'],encounter)=>new RaidBattle(()=>0,{partyIds,encounter});
const luck=(g)=>g.kw(g.getUnit('xenia'),LUCK);
const set=(g,n)=>g.getUnit('xenia').keywords[LUCK].potency=n;
const play=(g,owner,c,target)=>g.playSpecial(owner.id,g.createCard(owner,c).uid,target?.id);

{
  const g=battle(),x=g.allies[0],b=g.boss;
  assert.equal(luck(g),1000);
  assert.equal(x.passives.length,4);
  assert.equal(new Set(cards.map(c=>c.id)).size,7);
  assert.ok(cards.every(item=>validateCard(item).length===0));
  assert.ok(PLAYER_KEYWORDS[LUCK].flavor.includes('■'.repeat(18)));
  g.apply(x,LUCK,{potency:20});g.modifyKeyword(x,LUCK,{potency:-1});
  assert.equal(luck(g),1000);
  g.startTurn(); assert.equal(luck(g),1000);
  set(g,70);
  g.apply(x,'RUPTURE',{potency:2,count:5});
  const multi={...strike(23,'MULTI_ATTACK'),hitCount:5,effects:[
    {trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BURN',potency:1}
  ]};
  g.dealAttack(b,x,multi);
  assert.equal(luck(g),0);
  assert.equal(x.hp,88);
  assert.equal(g.kw(x,'BURN'),2);
  assert.equal(x.keywords.RUPTURE.count,3);
  assert.equal(g.events.filter(e=>e.type==='XENIA_DEPLETION_RESERVED').length,1);
  assert.equal(g.kw(x,DEPLETION),0);
  g.endTurn(); assert.equal(luck(g),0);
  g.startTurn(); assert.equal(g.kw(x,DEPLETION),2);
  assert.equal(x.slots[0].speed,1);
  assert.equal(g.finalPower(x,card('glory')),10);
  g.modifyKeyword(x,DEPLETION,{potency:-2});g.reserveKeyword(x,DEPLETION,99);
  assert.equal(g.kw(x,DEPLETION),2);
  const hp=x.hp,attack=strike(10);delete x.keywords.RUPTURE;
  g.dealAttack(b,x,attack);assert.equal(x.hp,hp-13);
  g.endTurn();g.endTurn();assert.equal(g.kw(x,DEPLETION),1);
  g.startTurn();g.apply(b,'BURN',{potency:30,count:2});g.endTurn();
  assert.equal(g.kw(x,DEPLETION),0);
  assert.equal(luck(g),837);
  g.reset();assert.equal(luck(g),1000);
}
{
  const g=battle(),x=g.allies[0],b=g.boss;
  const glory=card('glory'),baptism=card('baptism');
  g.activate(glory,x,b);
  g.dealAttack(b,x,strike(18));assert.equal(luck(g),984);assert.equal(g.kw(x,'EVADE'),18);
  g.dealAttack(b,x,strike(16));assert.equal(luck(g),984);
  g.dealAttack(b,x,strike(22));assert.equal(luck(g),968);assert.equal(g.finalPower(x,glory),22);
  g.dealAttack(b,x,strike(25));assert.equal(luck(g),793);assert.equal(x.evadeSource,null);
  assert.equal(x.hp,x.maxHp);
  g.activate(glory,x,b);g.activate(baptism,x,b);assert.equal(g.kw(x,'EVADE'),12);
  g.apply(b,'BURN',{potency:1,count:2});
  set(g,8);g.dealAttack(b,x,strike(14));assert.equal(luck(g),0);
  assert.equal(b.keywords.BURN.count,3);
  assert.equal(g.kw(x,'EVADE'),14);
  assert.equal(card('baptism').power,12);
}
{
  const g=battle(),x=g.allies[0],b=g.boss;
  const name=g.createCard(x,card('name')),slot=x.slots[0],intent=b.intents[0];
  slot.cardUid=name.uid; intent.card=strike(12);
  set(g,20);g.resolveLinked(slot,intent);
  assert.equal(g.events.findLast(e=>e.type==='CLASH').allyPower,14);
  assert.equal(g.kw(b,'BURN'),1);
  assert.equal(luck(g),0);
  assert.equal(g.finalPower(x,name),11);
  const pending=g.events.filter(e=>e.type==='XENIA_DEPLETION_RESERVED').length;
  g.resolveAlly(slot);assert.equal(g.events.filter(e=>e.type==='XENIA_DEPLETION_RESERVED').length,pending);
}
{
  const g=battle(['xenia','zeta','yvonne']),[x,z,y]=g.allies,b=g.boss;
  const area={...strike(15,'AREA_ATTACK'),effects:[
    {trigger:'ON_ATTACK',action:'APPLY_KEYWORD',target:'SELF',keyword:'VULNERABLE',potency:1},
    {trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BURN',potency:2}
  ]};
  g.apply(y,'EVADE',{potency:15});
  delete z.keywords.SHIELD;
  g.dealAttack(b,z,area);
  assert.equal(z.hp,z.maxHp-15);assert.equal(x.hp,x.maxHp);assert.equal(y.hp,y.maxHp);
  assert.equal(luck(g),895);assert.equal(g.kw(z,'BURN'),2);
  assert.equal(g.kw(b,'VULNERABLE'),1);
  assert.equal(g.kw(x,'BURN'),0);assert.equal(g.kw(y,'BURN'),0);
  assert.equal(validateCard(area).length,0);
  const slot=z.slots[0];
  const clash=g.createCard(z,strike(900));
  slot.cardUid=clash.uid;
  g.resolveLinked(slot,{id:'area',card:area,speed:1,targetSlotId:slot.id});
  assert.equal(z.hp,z.maxHp-15);assert.equal(luck(g),895);
}
{
  const g=battle(),x=g.allies[0],b=g.boss;
  set(g,500);g.apply(b,'BURN',{potency:19,count:5});g.apply(b,'SHIELD',{potency:60});
  assert.equal(play(g,x,card('absolution'),b).ok,true);
  assert.equal(g.kw(b,'SHIELD'),3);assert.equal(g.kw(b,'BURN'),21);
  assert.equal(b.keywords.BURN.count,5);assert.equal(luck(g),614);
  assert.equal(g.events.filter(e=>e.type==='BURN_TRIGGERED').length,3);
  assert.equal(play(g,x,card('blessing'),x).ok,true);
  assert.equal(g.kw(x,'SHIELD'),20);assert.equal(g.kw(x,'BLESSING'),1);
  assert.equal(x.keywords.BURN.count,3);
  const gardener=battle(['yvonne','xenia']),y=gardener.allies[0],boss=gardener.boss;
  const shelter=HEROES.find(h=>h.id==='yvonne').deck.find(item=>item.id==='yvonne-shelter');
  assert.equal(play(gardener,y,shelter,boss).ok,true);assert.equal(gardener.kw(boss,'SHIELD'),20);
  assert.equal(gardener.kw(boss,'YVONNE_SEED'),2);
}
{
  const g=battle(['xenia','zeta','yvonne']),[x,z,y]=g.allies,b=g.boss;
  g.apply(b,'BURN',{potency:19,count:24});
  z.hp=45;y.hp=40;g.startTurn();
  assert.equal(g.kw(y,'BLESSING'),1);assert.equal(g.kw(z,'BLESSING'),0);
  assert.equal(g.kw(b,'POWER_DOWN'),1);
  b.keywords.BURN={potency:14,count:24};x.mana=0;
  g.dealAttack(x,b,card('wave'));
  assert.equal(x.mana,0);assert.equal(g.kw(b,'BURN'),18);
  g.dealAttack(x,b,card('wave'));assert.equal(x.mana,1);
}
{
  const g=battle(['xenia','zeta']);
  const slots=g.allies.flatMap(u=>u.slots);
  g.rng=()=>.59;assert.equal(g.pickAttackSlot(slots,false).ownerId,'xenia');
  g.rng=()=>.60;assert.equal(g.pickAttackSlot(slots,false).ownerId,'zeta');
  assert.equal(g.pickAttackSlot([slots[1]],true).ownerId,'zeta');
  const raid=battle(['xenia'],{...encounters.OMEN,fixedParty:undefined});
  const [x]=raid.allies;
  const abaddon=raid.boss.intents.find(i=>i.card.type==='ATTACK');
  raid.resolveBoss(abaddon);
  assert.equal(x.hp,x.maxHp);
  assert.ok(raid.events.some(e=>e.type==='HIT_NEGATED'&&e.targetId===x.id));
}
console.log('PASS V6.8.0 Xenia: roster, luck, depletion, burn, evasion, clash, area attack, targeting, protection and Abaddon');
