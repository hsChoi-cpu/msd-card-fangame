const assert=require('node:assert/strict');
const {RaidBattle,HEROES,PASSIVES,PLAYER_KEYWORDS,validateCard}=require('../.test-dist/engine.js');
const {encounters}=require('../.test-dist/abaddon.js');
const make=(rng=()=>0,partyIds=['zeta','yvonne'])=>new RaidBattle(rng,{partyIds,encounter:{...encounters.OMEN,fixedParty:undefined}});
const template=(id)=>HEROES.flatMap(hero=>hero.deck).find(card=>card.id===id);
const specimen=(id)=>structuredClone(template(id));
const all=(battle)=>[...battle.allies,battle.boss];
const count=(g,u,id)=>g.kw(u,id);
const seed='YVONNE_SEED', scutaria='YVONNE_SCUTARIA', rigeneria='YVONNE_RIGENERIA', cactus='YVONNE_COLTELLIA';
const vine='YVONNE_VITE', lily='YVONNE_ARDENTE', balsam='YVONNE_ESPLOSIA';
const mark=(u,id,potency=1)=>u.keywords[id]={potency,count:null};
const strike=(power)=>({id:'test-hit',name:'test',type:'ATTACK',power,effects:[]});
function sequence(g,values,fallback=.99){
  let i=0;
  g.rng=()=>values[i++]??fallback;
}
function play(g,owner,id,target){
  const item=g.createCard(owner,template(id));
  assert.equal(g.playSpecial(owner.id,item.uid,target?.id).ok,true);
}
function finish(g){g.resolveTurn();assert.equal(g.status,'REVIEW');g.nextTurn();}
assert.deepEqual(HEROES.map(h=>[h.id,h.maxHp,h.maxMana,h.manaRegen,h.speed]),[
  ['zeta',95,40,4,[1,5]],['yvonne',112,16,3,[2,5]],['xenia',102,18,2,[3,6]],['whitney',120,20,2,[3,6]],['veronica',130,20,3,[2,6]],['union',100,25,1,[1,5]],['ts',110,27,3,[5,8]],['skadi',115,26,2,[2,6]],['reaper',104,24,0,[1,6]],['quixote',120,29,2,[2,6]],['pavel',128,30,3,[2,6]],['ousia',116,28,3,[2,5]],['noctua',138,24,2,[3,6]],['montre',120,29,3,[2,5]],['lapucelle',143,37,4,[3,7]]
]);
assert.deepEqual(HEROES.map(h=>[h.deck.length,new Set(h.deck.map(c=>c.id)).size]),[[10,8],[10,6],[10,7],[10,9],[10,7],[10,6],[10,6],[10,6],[10,6],[10,8],[10,8],[10,7],[10,7],[10,8],[10,6]]);
assert.deepEqual(HEROES[0].deck.map(c=>[c.power,c.manaCost]).slice(0,7),[[11,1],[11,1],[13,2],[13,2],[15,3],[14,1],[10,0]]);
assert.deepEqual(HEROES[1].deck.map(c=>[c.power,c.manaCost]),[[12,2],[12,2],[12,2],[11,1],[11,1],[12,1],[12,1],[0,2],[0,2],[0,5]]);
assert.ok(!template('zeta-breath'));
assert.deepEqual([PASSIVES.zeta[2].name,PASSIVES.zeta[2].description,PASSIVES.zeta[2].effects],['???','???',[]]);
assert.ok(PLAYER_KEYWORDS.INCAPACITATED);
for(const h of HEROES)for(const card of [...h.deck,...PASSIVES[h.id]])assert.deepEqual(validateCard(card),[]);

{
  const g=make(),z=g.allies[0];
  assert.ok(z.hand.some(c=>c.randomCast));
  for(const card of z.hand.filter(c=>c.randomCast))assert.equal(card.cast.turn,1);
  const base=specimen('zeta-cast-attack');z.deck.push(base);g.draw(z,1);
  assert.deepEqual([base.cast.turn,base.power,base.manaCost,base.cast.trigger,base.cast.keyword],[1,0,1,'ON_USE','BURN']);
  sequence(g,[.999,.999,.999,.999,.999,.999,.999]);
  const second=g.createCard(z,template('zeta-cast-attack'));
  assert.deepEqual([second.power,second.manaCost,second.cast.trigger,second.cast.keyword,second.cast.target,second.cast.count],
    [20,20,'ON_KILL','FOCUS','ENEMY',undefined]);
  g.apply(z,'MANA_LEAK',{potency:2});assert.equal(g.manaCost(z,second),22);
  assert.equal(base.cast.trigger,'ON_USE');
  finish(g);
  assert.equal(base.cast.turn,2);
  assert.equal(base.power,20);
  assert.equal(template('zeta-cast-attack').power,0);
}

{
  const g=make(()=>.4,['zeta']),z=g.allies[0],b=g.boss;
  const thresholds=Array.from({length:18},(_,i)=>(i+.5)/18);
  const allKeywords=new Set();
  for(const value of thresholds){
    sequence(g,[0,0,0,value,0,0,0]);
    const card=g.createCard(z,template('zeta-cast-attack'));
    allKeywords.add(card.cast.keyword);
    g.runEffects(card,'ON_CLASH_WIN',z,b);
    assert.equal(g.kw(z,card.cast.keyword),0);
  }
  assert.equal(allKeywords.size,18);
  for(const [type,roll,events] of [
    ['GUARD',0,['ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED']],
    ['EVADE',.5,['ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED','ON_EVADE_SUCCESS','ON_EVADE_FAIL']],
    ['COUNTER',.99,['ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED','ON_HIT']]
  ])for(const [index,event] of events.entries()){
    sequence(g,[roll,0,0,(index+.5)/events.length,0,0,0,0]);
    const card=g.createCard(z,template('zeta-cast-defense'));
    assert.equal(card.type,type);assert.equal(card.cast.trigger,event);
  }
  for(const [index,event] of ['ON_USE','ON_CLASH_START','ON_CLASH_WIN','ON_CLASH_LOSE','ON_CLASH_DRAW','ON_ATTACK','BEFORE_ATTACK','ON_HIT','ON_ATTACK_END','ON_KILL'].entries()){
    sequence(g,[0,0,(index+.5)/10,0,0,0,0]);
    assert.equal(g.createCard(z,template('zeta-cast-attack')).cast.trigger,event);
  }
  sequence(g,[.99,.99,.99]);
  const max=g.createCard(z,template('zeta-cast-multi'));
  assert.deepEqual([max.power,max.manaCost,max.hitCount,max.cast.keyword],[30,25,10,undefined]);
  sequence(g,[0,0,0]);
  const min=g.createCard(z,template('zeta-cast-multi'));
  assert.deepEqual([min.power,min.manaCost,min.hitCount],[1,1,1]);
  assert.deepEqual(validateCard(min),[]);
}

{
  const g=make(()=>.4,['zeta']),z=g.allies[0],b=g.boss;
  const cast={...specimen('zeta-cast-multi'),power:17,hitCount:4,manaCost:1};
  g.activate(cast,z,b);
  g.apply(b,'EVADE',{potency:4});
  // 4/4/4 evade; only the 5-power hit rolls, succeeding at 0.19.
  sequence(g,[.19,0,.9,0,0]);
  g.dealAttack(z,b,cast);
  assert.deepEqual(g.events.filter(e=>e.type==='HIT').map(e=>e.damage),[5]);
  assert.equal(g.kw(b,'BURN'),1);
  assert.equal(g.kw(z,'BURN'),0);
  const second={...cast,power:15,hitCount:3};
  sequence(g,[.01,0,.9,0,0,.2,.1,.08,.9,.8,0]);
  g.dealAttack(z,b,second);
  assert.equal(g.kw(b,'BURN'),2);
  assert.deepEqual(b.keywords.BLEED,{potency:5,count:1});
  g.activate({...specimen('zeta-cast-attack'),cast:{turn:1,trigger:'ON_USE',keyword:'POWER_UP',target:'SELF',potency:2,count:1}},z,b);
  assert.equal(g.kw(z,'POWER_UP'),2);
  g.endTurn();g.startTurn();
  const breaths=z.hand.filter(c=>c.id==='zeta-breath');
  assert.equal(breaths.length,2);
  z.mana=30;g.rng=()=>.999;
  assert.equal(g.playSpecial(z.id,breaths[0].uid).ok,true);
  assert.equal(z.usedThisTurn,0);
  assert.equal(z.mana,33);
  g.endTurn();
  assert.ok(breaths.every(c=>z.exhaust.includes(c)&&!z.hand.includes(c)&&!z.discard.includes(c)&&!z.deck.includes(c)));
  assert.equal(z.mana,37);
}

{
  const g=make(()=>.9,['zeta']),z=g.allies[0],b=g.boss;
  g.activate(specimen('zeta-veil'),z,b);
  g.dealAttack(b,z,strike(10));
  assert.ok(!z.pending.some(k=>k.id==='VULNERABLE'));
  g.dealAttack(b,z,strike(10));
  assert.equal(g.kw(z,'VULNERABLE'),0);
  assert.ok(z.pending.some(k=>k.id==='VULNERABLE'));
  g.activate(specimen('zeta-evade'),z,b);assert.equal(g.evade(z,8),true);
  assert.ok(z.pending.some(k=>k.id==='ATTACK_UP'));
  g.startTurn();assert.deepEqual([g.kw(z,'VULNERABLE'),g.kw(z,'ATTACK_UP')],[1,1]);
}

{
  const g=make(()=>.4),[z,y]=g.allies,b=g.boss;
  assert.ok(all(g).every(u=>count(g,u,seed)===1));
  assert.deepEqual([count(g,z,'SHIELD'),count(g,y,'SHIELD')],[3,3]);
  delete z.keywords[seed];
  g.activate(specimen('yvonne-sow'),y,b);
  assert.equal(count(g,z,seed),2);
  const sow=specimen('yvonne-sow');
  g.runEffects(sow,'ON_CLASH_WIN',y,b);
  g.dealAttack(y,b,sow);
  assert.equal(count(g,b,seed),3);
  g.activate(specimen('yvonne-water'),y,b);
  g.dealAttack(y,b,specimen('yvonne-water'));
  g.dealAttack(y,b,specimen('yvonne-roots'));
  assert.equal(count(g,b,seed),4);
  assert.equal(b.pending.filter(k=>k.id==='BIND').reduce((sum,k)=>sum+k.potency,0),3);
  play(g,y,'yvonne-shelter',z);
  assert.equal(count(g,z,'SHIELD'),23);assert.equal(count(g,z,seed),3);
  y.hp=100;g.activate(specimen('yvonne-guard'),y,b);
  assert.equal(count(g,y,seed),3);
  g.dealAttack(b,y,strike(1));assert.equal(y.hp,103);
  delete z.keywords[seed];
  play(g,y,'yvonne-growth');
  assert.equal(count(g,z,seed),1);
  assert.equal(count(g,y,seed),5);
  assert.equal(count(g,b,seed),5);
  assert.equal(g.events.filter(e=>e.type==='FLOWER_BLOOMED').length,0);
  y.mana=4;
  sequence(g,[.45,0]);
  g.endTurn();
  assert.equal(y.hp,105);
  assert.equal(count(g,y,rigeneria),1);
  assert.equal(count(g,b,vine),1);
  assert.equal(count(g,y,seed),0);
  assert.equal(y.mana,7);
  g.rng=()=>.999;g.startTurn();
  assert.equal(y.mana,10);
  assert.equal(count(g,y,'PROTECTION'),2);
  assert.equal(count(g,b,'BIND'),5);
  assert.deepEqual(b.keywords.RUPTURE,{potency:3,count:3});
  assert.equal(count(g,z,'SHIELD'),6);
  g.endTurn();assert.equal(y.hp,109);assert.equal(y.mana,13);
  g.startTurn();assert.equal(y.mana,13);
}

{
  const g=make(),[z,y]=g.allies,b=g.boss;
  mark(z,scutaria);mark(y,scutaria);mark(y,rigeneria);mark(y,cactus);
  mark(b,vine);mark(b,lily);mark(b,balsam);
  delete y.keywords[seed];delete b.keywords[seed];
  g.activate(specimen('yvonne-sow'),y,b);
  assert.equal(count(g,y,seed),0);
  play(g,y,'yvonne-growth');
  assert.deepEqual([count(g,y,seed),count(g,b,seed)],[0,0]);
  g.endTurn();g.startTurn();
  assert.equal(count(g,y,'PROTECTION'),3);
  assert.equal(count(g,y,'DEFENSE_UP'),2);
  assert.equal(count(g,b,'VULNERABLE'),1);assert.equal(count(g,b,'BURN'),2);
  assert.ok([scutaria,rigeneria,cactus].every(id=>count(g,y,id)===1));
  delete z.keywords.SHIELD;
  g.setBossResource('ABADDON_HUNGER',1);
  const hp=z.hp;g.dealAttack(b,z,strike(20));
  assert.equal(hp-z.hp,10); // 20 less 20% protection and 30% shield flower.
  delete b.keywords.VULNERABLE;delete b.keywords.RUPTURE;
  sequence(g,[.49,.5,.1]);
  const bossHp=b.hp;
  g.dealAttack(y,b,{...strike(30),type:'MULTI_ATTACK',hitCount:3});
  assert.equal(bossHp-b.hp,43);
  assert.equal(g.events.filter(e=>e.type==='EFFECT_DAMAGE'&&e.targetId===b.id).length,2);
  assert.equal(count(g,b,'BLEED'),3);
  assert.equal(b.keywords.BLEED.count,3);
}

{
  const g=make(),[z,y]=g.allies,b=g.boss;
  mark(z,scutaria);mark(z,seed,5);mark(y,cactus);mark(y,seed,5);mark(b,lily);mark(b,seed,5);
  sequence(g,[.99,0,.99]);
  g.endTurn();
  assert.ok(z.keywords[cactus]&&y.keywords[scutaria]&&b.keywords[balsam]);
  assert.ok(all(g).every(u=>!u.keywords[seed]));
  g.executeEffectAction({action:'REMOVE_KEYWORD',keyword:cactus},y,y);
  assert.ok(y.keywords[cactus]);
  g.reset();
  assert.ok(all(g).every(u=>g.kw(u,seed)===1&&!u.keywords[cactus]));
}
{
  const g=make(),[z,y]=g.allies,b=g.boss;
  const water=specimen('yvonne-water');
  delete y.keywords[seed];
  g.activate(specimen('yvonne-guard'),y,b);
  assert.equal(count(g,y,seed),1);
  g.runEffects(water,'ON_CLASH_WIN',y,b);
  assert.deepEqual([count(g,z,seed),count(g,y,seed),count(g,b,seed)],[2,2,1]);
  g.dealAttack(y,b,water);
  assert.equal(count(g,z,seed),2);
}
assert.equal(specimen('zeta-fireball').name,specimen('xenia-fireball').name);
assert.equal(specimen('zeta-fireball').power,13);
assert.equal(specimen('xenia-fireball').power,11);
assert.equal(PLAYER_KEYWORDS.YVONNE_VITE.name,"비테 스피노조");
assert.equal(PLAYER_KEYWORDS.YVONNE_SCUTARIA.flavor,'"방패꽃, 아주 단단한 꽃과 잎사귀로 아군을 보호한다."');
console.log('PASS V6.7 heroes: roster, cards, casts, reactions, generated cards, seed, all flowers, turn order and reset');
