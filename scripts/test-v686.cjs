const assert=require('node:assert/strict');
const {RaidBattle,HEROES}=require('../.test-dist/engine.js');
const {encounters}=require('../.test-dist/abaddon.js');
const {bosses}=require('../.test-dist/raid.js');
const eden=bosses[1].encounters.OMEN;
const move=(id,type='ATTACK',power=4,effects=[],extra={})=>({id,name:id,power,type,effects,...extra});
const heroCard=id=>HEROES.flatMap(h=>h.deck).find(c=>c.id===id);
const owned=(g,u,c)=>g.createCard(u,c,{recycleGenerated:true});
const bossMove=(g,id)=>g.encounter.moves.find(c=>c.id===id);
const intent=(id,speed,card,u)=>({id,speed,card,targetId:u?.id,targetSlotId:u?.slots[0]?.id});
const fight=(ids,encounter)=>new RaidBattle(()=>.2,{partyIds:ids,encounter});
const mount=(g,u,slot,card,link)=>{
  const c=owned(g,u,card);
  assert.equal(g.assignCard(slot.id,c.uid,link).ok,true);
  return c;
};
const match=(g,type,cardId)=>g.events.filter(e=>e.type===type&&(!cardId||e.cardId===cardId));
const put=(u,id,potency,sourceId=u.id)=>u.keywords[id]={potency,count:null,sourceId};
let count=0;
function test(name,fn){try{fn();count++;}catch(e){console.error(name);throw e;}}

test('빠른 일방 공격에 느린 반격, 보호막 흡수 및 피격 효과 1회',()=>{
  const g=fight(['whitney']),u=g.allies[0],slot=u.slots[0];
  slot.speed=1;
  g.apply(u,'SHIELD',{potency:35});
  const effects=['ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED'].map(trigger=>({trigger,action:'APPLY_KEYWORD',keyword:'FOCUS',potency:1}));
  const c=mount(g,u,slot,move('counter','COUNTER',5,effects,{manaCost:2}));
  g.boss.intents=[intent('first',6,move('first'),u),intent('next',3,move('next'),u)];
  u.mana=5;
  g.resolveTurn();
  assert.equal(match(g,'COUNTER_TRIGGERED').length,1);
  assert.deepEqual(match(g,'EFFECT_TRIGGERED','counter').map(e=>e.trigger),['ON_ATTACKED','ON_HIT_TAKEN']);
  assert.deepEqual(match(g,'HIT').map(e=>e.cardId),['first','counter','next']);
  assert.equal(match(g,'HIT','first')[0].hpDamage,0);
  assert.equal(match(g,'CARD_USED','counter').length,1);
  assert.equal(u.lastTurnUsed,1);assert.equal(u.mana,5); // 5 - 2 + 2.
  assert.equal(u.discard.filter(card=>card.uid===c.uid).length,1);
  assert.equal(slot.cardUid,null);assert.equal(slot.targetIntentId,null);
});

test('선제 반격으로 느린 연결이 해제되면 원래 적 속도와 대상에 복귀',()=>{
  const g=fight(['whitney','zeta']),[u,z]=g.allies,slot=u.slots[0];
  slot.speed=7;
  g.boss.intents=[intent('fast',9,move('fast'),u),intent('linked',1,move('linked'),z),
    intent('mid',4,move('mid'),z)];
  mount(g,u,slot,move('counter','COUNTER',5),'linked');
  g.resolveTurn();
  assert.deepEqual(match(g,'HIT').map(e=>[e.cardId,e.targetId]),[
    ['fast',u.id],['counter','boss'],['mid',z.id],['linked',z.id]
  ]);
  assert.equal(u.lastTurnUsed,1);
});

test('연결이 유효한 경우 실제 가로챈 공격 뒤 반격',()=>{
  const g=fight(['whitney','zeta']),[u,z]=g.allies,slot=u.slots[0];slot.speed=7;
  g.boss.intents=[intent('intent',4,move('strike'),z)];
  mount(g,u,slot,move('counter','COUNTER',5),'intent');
  g.resolveTurn();
  assert.deepEqual(match(g,'HIT').map(e=>[e.cardId,e.targetId]),[['strike',u.id],['counter','boss']]);
});

test('복수 반격은 첫 타격에서 카드별 1회, 속도순으로 처리',()=>{
  const g=fight(['whitney']),u=g.allies[0];
  g.startTurn();
  u.slots[0].speed=1;u.slots[1].speed=2;
  g.boss.intents=[intent('multi',9,move('multi','MULTI_ATTACK',9,[],{hitCount:3}),u)];
  mount(g,u,u.slots[0],move('slow','COUNTER'));
  mount(g,u,u.slots[1],move('quick','COUNTER'));
  g.resolveTurn();
  assert.deepEqual(match(g,'HIT').map(e=>e.cardId),['multi','quick','slow','multi','multi']);
  assert.equal(u.lastTurnUsed,2);
});

test('가호와 회피로 무효화된 공격도 반격하되 공격 적중 효과는 미발동',()=>{
  for(const id of ['BLESSING','EVADE']){
    const g=fight(['whitney']),u=g.allies[0];
    g.apply(u,id,{potency:15});
    const attack=move('attack','ATTACK',8,[{trigger:'ON_HIT',target:'TARGET',action:'APPLY_KEYWORD',keyword:'BURN',potency:5}]);
    g.boss.intents=[intent('attack',9,attack,u)];
    mount(g,u,u.slots[0],move('counter','COUNTER'));
    g.resolveTurn();
    assert.equal(match(g,'HIT','attack').length,0);
    assert.equal(match(g,'HIT','counter').length,1);
    assert.equal(match(g,'EFFECT_TRIGGERED','attack').length,0);
  }
});

test('적 반격은 첫 실제 공격자를 선택하고 원래 의도 대상을 무시',()=>{
  for(const [encounter,ids,id] of [[encounters.OMEN,['zeta','yvonne','xenia'],'abaddon-tear'],[eden,['whitney','veronica','union'],'eden-ambush']]){
    const g=fight(ids,encounter),[u,nominal]=g.allies;
    const b=g.boss;
    b.intents=[intent('counter',1,bossMove(g,id),nominal),intent('second',2,move('next'),u)];
    u.slots[0].speed=9;
    mount(g,u,u.slots[0],move('strike','ATTACK',5));
    g.resolveTurn();
    assert.equal(match(g,'CARD_USED',id).length,1);
    assert.equal(match(g,'COUNTER_TRIGGERED',id)[0].attackerId,u.id);
    assert.equal(match(g,'HIT',id)[0].targetId,u.id);
    if(id==='eden-ambush')assert.ok(b.pending.some(p=>p.id==='HASTE'&&p.potency===2));
  }
});

test('제타 랜덤 캐스트-수비의 실제 반격 타입, 피격 효과와 집계',()=>{
  const g=fight(['zeta']),u=g.allies[0];
  const c=owned(g,u,heroCard('zeta-cast-defense'));
  c.type='COUNTER';c.power=8;c.manaCost=1;c.cast={turn:g.turn,trigger:'ON_HIT_TAKEN',keyword:'PROTECTION',target:'SELF',potency:1,count:1};
  g.boss.intents=[intent('first',9,move('first'),u),intent('second',8,move('second'),u)];
  g.assignCard(u.slots[0].id,c.uid);g.resolveTurn();
  assert.equal(match(g,'HIT',c.id).length,1);
  assert.equal(g.log.filter(entry=>entry.text.includes('보호 위력 0 → 1')).length,1);
  assert.equal(u.lastTurnUsed,1);
});

test('피격하지 않는 반격은 기존 사용 비용·버림 적용, 행동 불능은 사용 취소',()=>{
  for(const disabled of [false,true]){
    const g=fight(['whitney']),u=g.allies[0];u.mana=10;
    g.boss.intents=[intent('wait',1,move('wait','GUARD'),u)];
    const c=mount(g,u,u.slots[0],move('counter','COUNTER',5,[],{manaCost:3}));
    if(disabled)g.apply(u,'INCAPACITATED',{count:2});
    g.resolveTurn();
    assert.equal(match(g,'COUNTER_TRIGGERED').length,0);
    assert.equal(u.lastTurnUsed,disabled?0:1);
    assert.equal(u.discard.includes(c),!disabled);
  }
});

test('광역 및 추가 공격도 실제 도달 대상별 반격',()=>{
  const g=fight(['whitney','zeta']),[u,z]=g.allies;
  const c=move('area','AREA_ATTACK',8);
  g.boss.intents=[intent('area',9,c,z)];
  mount(g,u,u.slots[0],move('first','COUNTER',5));
  mount(g,z,z.slots[0],move('second','COUNTER',5));
  g.resolveTurn();
  assert.deepEqual(match(g,'COUNTER_TRIGGERED').map(e=>e.ownerId),[u.id,z.id]);
  const target=g.boss;
  g.activate(move('extra-counter','COUNTER',5),target,z);
  const result=g.executeAdditionalAttack(z,target,move('additional'));
  assert.equal(result,true);
  assert.equal(match(g,'COUNTER_TRIGGERED','extra-counter').length,1);
});

test('아바돈·에덴 OMEN 순서 변경, 다음 턴 추가 슬롯 및 인원 위조 거부',()=>{
  for(const encounter of [encounters.OMEN,eden]){
    const ids=[...encounter.fixedParty].reverse();
    const g=fight(ids,encounter);
    assert.deepEqual(g.allies.map(u=>u.id),ids);
    g.startTurn();
    assert.deepEqual(g.allies.map(u=>u.slots.length),[2,1,1]);
    assert.equal(match(g,'SLOT_BONUS_DRAW').at(-1).ownerId,ids[0]);
    for(const wrong of [[ids[0],ids[0],ids[1]],ids.slice(0,2),[ids[0],ids[1],ids[0]==='xenia'?'union':'zeta']])
      assert.throws(()=>fight(wrong,encounter),/고정 편성|중복/);
  }
});

test('봉인 대상의 외부 시전자 씨앗·꽃·호위·황금의 방패 유지 및 이전·회수',()=>{
  const g=fight(['whitney','yvonne','veronica']);
  const [w,y,v]=g.allies;
  put(w,'EDEN_CHAIN',1,'boss');put(w,'YVONNE_SEED',4,'yvonne');put(w,'YVONNE_RIGENERIA',1,'yvonne');
  w.hp=100;
  const gold=owned(g,v,heroCard('veronica-pass'));
  assert.equal(g.playSpecial(v.id,gold.uid,w.id).ok,true);
  const ward=owned(g,v,heroCard('veronica-protect'));
  assert.equal(g.playSpecial(v.id,ward.uid,w.id).ok,true);
  assert.equal(g.kw(w,'WHITNEY_ARM'),0);
  assert.equal(g.kw(w,'VERONICA_WARD'),1);assert.equal(g.kw(w,'VERONICA_GOLDEN'),1);
  const oldHp=w.hp;
  g.endTurn();
  assert.ok(w.hp>=oldHp+4);
  assert.equal(g.kw(w,'YVONNE_SEED'),0); // Grew to five and bloomed.
  g.startTurn();
  assert.ok(g.kw(w,'SHIELD')>=25);
  assert.equal(g.kw(w,'BIND'),1);
  g.boss.intents=[intent('ward',9,move('enemy'),w)];
  assert.ok(g.canLink(v.slots[0],g.boss.intents[0]));
  if(!v.hand.includes(gold)){
    const from=[v.deck,v.discard].find(a=>a.includes(gold));from.splice(from.indexOf(gold),1);v.hand.push(gold);
  }
  assert.equal(g.playSpecial(v.id,gold.uid).ok,true);
  assert.equal(g.kw(v,'VERONICA_GOLDEN'),1);
  put(v,'EDEN_CHAIN',1,'boss');put(y,'EDEN_CHAIN',1,'boss');
  assert.equal(g.kw(w,'VERONICA_WARD'),0);assert.equal(g.kw(w,'YVONNE_RIGENERIA'),0);
  delete v.keywords.EDEN_CHAIN;delete y.keywords.EDEN_CHAIN;
  assert.equal(g.kw(w,'VERONICA_WARD'),1);assert.equal(g.kw(w,'YVONNE_RIGENERIA'),1);
});

test('프레임에 합 20→30, 사막의 창 8→9, 합·타격의 실제 위력 기록',()=>{
  const g=fight(['whitney','veronica','union'],eden),u=g.allies[0];
  const c=owned(g,u,move('weak','ATTACK',1));
  u.slots[0].cardUid=c.uid;
  const fury=bossMove(g,'eden-fury');
  const frame=g.capturePlayback(()=>g.resolveLinked(u.slots[0],intent('fury',5,fury,u))).frames;
  const clash=frame.find(f=>f.event.type==='CLASH').event;
  assert.equal(clash.bossPower,20);
  assert.ok(frame.some(f=>f.event.type==='ATTACK_READY'&&f.event.card.id===clash.bossPlaybackCard&&f.event.card.power===30));
  delete u.keywords.EDEN_CHAIN;
  const spear=bossMove(g,'eden-spear');
  const sequence=g.capturePlayback(()=>g.dealAttack(g.boss,u,spear)).frames;
  assert.deepEqual(sequence.filter(f=>f.event.type==='ATTACK_POWER'&&f.event.strike).map(f=>f.event.card.power),[8,9]);
});

test('피해 직전 보정과 회피 판정값은 체력 피해와 별도 기록',()=>{
  const g=fight(['xenia']),u=g.allies[0];
  g.activate(heroCard('xenia-glory'),u,g.boss);
  let frames=g.capturePlayback(()=>g.dealAttack(g.boss,u,move('heavy','ATTACK',19))).frames;
  assert.equal(frames.find(f=>f.event.type==='EVADE_READY').event.card.power,19);
  delete u.keywords.EVADE;u.evadeSource=null;
  g.apply(g.boss,'PROTECTION',{potency:5});
  const c=move('buffed','ATTACK',10,[{trigger:'BEFORE_DAMAGE',action:'APPLY_KEYWORD',keyword:'POWER_UP',potency:6}]);
  frames=g.capturePlayback(()=>g.dealAttack(u,g.boss,c)).frames;
  assert.deepEqual(frames.filter(f=>f.event.type==='ATTACK_POWER').map(f=>f.event.card.power),[10,16]);
  const hit=frames.find(f=>f.event.type==='HIT').event;
  assert.equal(hit.power,16);assert.equal(hit.hpDamage,8);
});
console.log(`V6.8.6 신규 시나리오 ${count}개 통과`);
