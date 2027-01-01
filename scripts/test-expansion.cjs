const assert=require('node:assert/strict');
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js');
const {bosses,difficulties,readProgress,isUnlocked,isCleared,recordClear}=require('../.test-dist/raid.js');
const eden=bosses[1].encounters.OMEN;
const raw=(unit,id)=>unit.keywords[id]?.potency??0;
const own=(id)=>HEROES.find(h=>h.id===id);
const template=(name)=>HEROES.flatMap(h=>[...h.deck,...(h.generatedCards??[])]).find(c=>c.id===name);
const bossCard=(name)=>eden.moves.find(c=>c.id==='eden-'+name);
const testCard=(power,type='ATTACK')=>({id:'fixture',name:'검증',power,type,effects:[]});
const party=(ids,encounter)=>new RaidBattle(()=>.49,{partyIds:ids,...(encounter?{encounter}:{})});
const main=()=>party(['whitney','veronica','union'],eden);
const cast=(b,u,c,t=u)=>{const item=b.createCard(u,template(c),{recycleGenerated:true});assert.equal(b.playSpecial(u.id,item.uid,t.id).ok,true,c);return item;};
const event=(b,type,id)=>b.events.filter(e=>e.type===type&&(id===undefined||e.cardId===id));
const put=(u,id,potency,sourceId=u.id)=>u.keywords[id]={potency,count:null,sourceId};
const hit=(g,c,target,from=g.boss)=>g.dealAttack(from,target,c);
const chain=(g,target)=>hit(g,bossCard('chain'),target);
const next=(g)=>{g.endTurn();g.startTurn();};
let count=0;
function test(name,fn){try{fn();count++;}catch(e){console.error(name);throw e;}}

test('덱, 변환 형태, 에덴 난이도 및 고정 편성',()=>{
  for(const [id,hp,mp,regen,speed,unique] of [['veronica',130,20,3,[2,6],7],['union',100,25,1,[1,5],6]]){
    const h=own(id);
    assert.deepEqual([h.maxHp,h.maxMana,h.manaRegen,h.speed,h.deck.length,new Set(h.deck.map(c=>c.id)).size],[hp,mp,regen,speed,10,unique]);
    for(const c of [...h.deck,...h.generatedCards,...h.passives]){assert.deepEqual(validateCard(c),[]);assert.ok(c.description,c.name);}
  }
  assert.equal(eden.maxHp,768);
  assert.equal(bosses[1].encounters.CALAMITY.fixedParty,undefined);
  for(const c of [...eden.moves,...eden.passives]){assert.deepEqual(validateCard(c),[]);assert.ok(c.description);}
  assert.throws(()=>party(['union'],eden),/고정 편성/);
  assert.deepEqual(main().allies.map(u=>u.id),['whitney','veronica','union']);
});

test('베로니카 방패의 전영역 변환, 원본과 인스턴스 유지',()=>{
  const g=party(['veronica','whitney']),[v,w]=g.allies;
  assert.deepEqual([g.kw(v,'PROTECTION'),g.kw(v,'SHIELD'),g.kw(v,'DEFENSE_UP'),g.kw(v,'HASTE')],[4,10,1,2]);
  const stock=[...v.deck,...v.hand].find(c=>c.id==='veronica-pass');
  const hand=g.createCard(v,template('veronica-pass'),{recycleGenerated:true});
  const discarded=g.createCard(v,template('veronica-pass'),{destination:'DISCARD',recycleGenerated:true});
  const id=stock.uid;
  assert.equal(g.playSpecial(v.id,hand.uid,v.id).ok,false);
  assert.equal(g.playSpecial(v.id,hand.uid,w.id).ok,true);
  assert.ok([stock,hand,discarded].every(c=>c.id==='veronica-recall'&&c.manaCost===0));
  assert.equal(stock.uid,id);
  assert.equal(template('veronica-pass').manaCost,3);
  assert.equal(raw(w,'VERONICA_GOLDEN'),1);
  assert.equal(g.kw(w,'BIND'),0);
  next(g);
  assert.equal(g.kw(w,'BIND'),1);
  if(!v.hand.includes(stock)){v.deck=v.deck.filter(c=>c!==stock);v.hand.push(stock);}
  assert.equal(g.playSpecial(v.id,stock.uid).ok,true);
  assert.ok([stock,hand,discarded].every(c=>c.id==='veronica-pass'&&c.manaCost===3));
});

test('방패 보유자·호위 대상 사망 및 본인 사망 정리',()=>{
  const g=party(['veronica','whitney','zeta']),[v,w,z]=g.allies;
  cast(g,v,'veronica-protect',w);
  cast(g,v,'veronica-pass',w);
  g.dealEffectDamage(g.boss,w,900,{exact:true,ignoreShield:true,noShare:true});
  assert.equal(raw(v,'VERONICA_CRACK'),1);assert.equal(raw(v,'VERONICA_HONOR'),0);
  assert.equal(raw(w,'VERONICA_WARD'),0);
  next(g);
  assert.equal(raw(v,'VERONICA_GOLDEN'),1);
  cast(g,v,'veronica-protect',z);
  assert.equal(raw(v,'VERONICA_HONOR'),0);
  g.dealEffectDamage(g.boss,v,900,{exact:true,ignoreShield:true,noShare:true});
  assert.equal(raw(v,'VERONICA_GOLDEN'),0);assert.equal(raw(z,'VERONICA_WARD'),0);
});

test('노블레스 오블리주 49%, 50%, 자연 화상·자해 분리',()=>{
  const g=party(['veronica','whitney']),[v,w]=g.allies;
  delete w.keywords.VERONICA_WARD;
  delete v.keywords.SHIELD;
  g.apply(w,'PROTECTION',{potency:4});
  w.hp=59;
  hit(g,testCard(11),w);
  assert.equal(w.hp,54);assert.equal(v.hp,124);
  w.hp=60;
  hit(g,testCard(11),w);
  assert.equal(w.hp,49);assert.equal(v.hp,124);
  g.apply(w,'BURN',{potency:3});
  g.triggerBurn(w);
  g.dealEffectDamage(w,w,2);
  assert.equal(v.hp,124);
});

test('방패 밀기는 피해 후 보호막 참조, 물리 인스턴스당 한 번',()=>{
  const g=party(['veronica']),v=g.allies[0];
  delete v.keywords.PROTECTION;
  for(let i=0;i<2;i++)g.activate(structuredClone(template('veronica-shove')),v,g.boss);
  hit(g,testCard(5),v);
  assert.deepEqual(event(g,'EFFECT_DAMAGE').map(e=>e.damage),[14,14]);
  hit(g,testCard(5),v);
  assert.equal(event(g,'EFFECT_DAMAGE').length,2);
});

test('호위 방패 순서, 느린 가로채기와 원호 비용, 일방 기사의 검',()=>{
  const g=party(['veronica','whitney','zeta']),[v,w,z]=g.allies;
  const old=g.allies.find(u=>raw(u,'VERONICA_WARD'));
  const target=old===w?z:w;
  target.keywords.SHIELD=undefined;delete target.keywords.SHIELD;
  cast(g,v,'veronica-protect',target);
  assert.equal(g.kw(target,'SHIELD'),10);
  cast(g,v,'veronica-protect',target);
  assert.equal(g.kw(target,'SHIELD'),25);
  const slot=v.slots[0];slot.speed=1;
  const intent={id:'fast',speed:5,targetId:target.id,targetSlotId:target.slots[0].id,card:testCard(10)};
  g.boss.intents=[intent];
  const c=g.createCard(v,template('veronica-support'));v.mana=2;
  assert.equal(g.assignCard(slot.id,c.uid,intent.id).ok,true);
  assert.equal(g.totalPlannedMana(v),2);
  g.resolveTurn();
  assert.equal(event(g,'HIT','veronica-sword').length,1);
  assert.equal(v.lastTurnUsed,1);
});

test('유니온 애착→집착, 표식 속박 및 고유 피해 보정',()=>{
  const g=party(['union']),u=g.allies[0];
  assert.equal(raw(g.boss,'UNION_ATTACHMENT'),1);assert.equal(g.kw(g.boss,'BIND'),1);
  for(let i=0;i<4;i++){hit(g,testCard(1),g.boss,u);next(g);}
  assert.equal(raw(g.boss,'UNION_ATTACHMENT'),0);
  assert.equal(raw(g.boss,'UNION_OBSESSION'),1);assert.equal(g.kw(g.boss,'BIND'),2);
  const mana=u.mana;
  hit(g,testCard(10),g.boss,u);
  assert.equal(u.mana,mana-3);
  assert.equal(event(g,'HIT','union-meteor').length,1);
});

test('유니온 연타별 추가 공격, 관찰 갱신, 아주 작은 별 예약',()=>{
  const g=party(['union']),u=g.allies[0];
  u.hp=80;
  hit(g,template('union-twinkle'),g.boss,u);
  assert.equal(event(g,'HIT','union-twinkle').length,3);
  assert.equal(event(g,'HIT','union-small').length,3);
  assert.equal(u.hp,83);
  assert.equal(raw(u,'UNION_OBSERVATION'),5);
  next(g);
  const stars=u.hand.filter(c=>c.id==='union-tiny');
  assert.equal(stars.length,3);
  assert.equal(g.handSize(u),u.hand.length-3);
  const previous=u.usedThisTurn,past=event(g,'HIT','union-small').length;
  assert.equal(g.playSpecial(u.id,stars[0].uid,g.boss.id).ok,true);
  assert.equal(u.usedThisTurn,previous);
  assert.equal(event(g,'HIT','union-small').length,past);
  g.endTurn();
  assert.ok(!u.hand.some(c=>c.id==='union-tiny'));
});

test('표식 대상 사망의 회복과 멘탈 붕괴 9',()=>{
  const g=party(['union']),u=g.allies[0];
  u.hp=50;g.boss.hp=1;
  hit(g,testCard(9),g.boss,u);
  assert.equal(u.hp,51);assert.equal(raw(u,'UNION_MENTAL'),9);
  assert.equal(event(g,'HIT','union-small').length,0);
  assert.equal(g.kw(u,'DISTRACTION'),3);
});

test('유니온 체력 비용과 영구 비용, 발동 직전 조건 재확인',()=>{
  const g=party(['union']),u=g.allies[0],slot=u.slots[0];
  const c=g.createCard(u,template('union-follow'));u.mana=1;
  assert.equal(g.assignCard(slot.id,c.uid).ok,false);
  put(u,'UNION_MENTAL',5);
  assert.equal(g.assignCard(slot.id,c.uid).ok,true);
  put(u,'UNION_MENTAL',4);
  assert.equal(g.consumeAction(slot),false);
  put(u,'UNION_MENTAL',5);
  assert.equal(g.consumeAction(slot),true);
  assert.equal(u.hp,98);assert.equal(u.mana,0);
  assert.equal(g.manaCost(u,c),5);
  u.hp=3;
  assert.equal(g.consumeAction(slot),false);assert.equal(u.hp,0);
  assert.equal(g.manaCost(u,c),5);
});

test('멘탈 붕괴의 사고 분산 및 행동 불능 시점·지속·취소',()=>{
  const g=party(['union']),u=g.allies[0];
  put(u,'UNION_MENTAL',5);
  hit(g,testCard(1),u);
  assert.equal(g.kw(u,'DISTRACTION'),1);
  hit(g,testCard(1),u);assert.equal(g.kw(u,'DISTRACTION'),1);
  put(u,'UNION_MENTAL',9);
  const c=g.createCard(u,template('union-meteor'));
  assert.equal(g.assignCard(u.slots[0].id,c.uid).ok,true);
  g.apply(u,'SHIELD',{potency:20});
  hit(g,testCard(1),u);
  assert.equal(raw(u,'INCAPACITATED'),1);
  assert.equal(u.slots[0].cardUid,null);
  assert.ok(g.kw(u,'SHIELD')>0);
  g.executeEffectAction({action:'REMOVE_KEYWORD',keyword:'INCAPACITATED'},u,u);
  assert.equal(raw(u,'INCAPACITATED'),1);
  next(g);
  assert.equal(raw(u,'INCAPACITATED'),1);
  assert.equal(g.assignCard(u.slots[0].id,c.uid).ok,false);
  g.endTurn();
  assert.equal(raw(u,'INCAPACITATED'),0);assert.equal(raw(u,'UNION_MENTAL'),5);
});

test('점점 커지는 별의 보류, 동일 UID, 드로우 제외, 미사용 초기화',()=>{
  const g=party(['union']),u=g.allies[0];
  const c=[...u.hand,...u.deck].find(c=>c.id==='union-growing');
  if(!u.hand.includes(c)){u.deck=u.deck.filter(item=>item!==c);u.hand.push(c);}
  const uid=c.uid;
  assert.equal(g.playSpecial(u.id,uid,g.boss.id).ok,true);
  assert.ok(u.discard.includes(c)&&c.pendingReturn);
  g.draw(u,u.deck.length+1);
  assert.ok(u.discard.includes(c)&&!u.hand.includes(c));
  assert.equal(u.usedThisTurn,1);
  g.endTurn();
  assert.deepEqual([c.uid,c.manaCost,c.power,c.freeHand],[uid,2,6,true]);
  assert.equal(g.playSpecial(u.id,uid,g.boss.id).ok,true);assert.equal(u.usedThisTurn,1);
  g.endTurn();assert.deepEqual([c.manaCost,c.power],[4,12]);
  g.endTurn();assert.ok(u.discard.includes(c));assert.deepEqual([c.manaCost,c.power,c.freeHand],[1,3,false]);
});

test('손패 초과로 버린 기본 점점 커지는 별은 턴 종료에 강화되지 않음',()=>{
  const g=party(['union']),u=g.allies[0];
  const star=[...u.deck,...u.hand].find(c=>c.id==='union-growing');
  u.deck=u.deck.filter(c=>c!==star);u.hand=u.hand.filter(c=>c!==star);
  while(u.hand.length<7)g.draw(u,1);
  u.hand.push(star);
  g.rng=()=>.999;
  g.endTurn();
  assert.ok(u.discard.includes(star));
  assert.deepEqual([star.manaCost,star.power,star.freeHand],[1,3,undefined]);
});

test('에덴 사슬 실패 3회, 강화 15 및 수동·자동 연결 차단',()=>{
  const g=main();
  for(let turn=1;turn<=3;turn++){
    const cards=g.boss.intents.map(i=>i.card);
    assert.equal(cards.find(c=>c.id==='eden-chain').power,12);
    assert.ok(cards.filter(c=>c.id==='eden-ambush').length<=1);
    assert.ok(cards.filter(c=>c.id==='eden-sweep').length<=2);
    next(g);
  }
  const forced=g.boss.intents.find(i=>i.card.id==='eden-chain');
  assert.equal(forced.card.power,15);assert.equal(forced.card.unclashable,true);
  assert.equal(raw(g.boss,'EDEN_BREACH'),3);
  const a=g.allies[0];
  const c=g.createCard(a,template('whitney-punch'));
  g.assignCard(a.slots[0].id,c.uid);
  assert.equal(g.linkIntent(a.slots[0].id,forced.id).ok,false);
  g.autoAssign();assert.ok(!g.allies.some(u=>u.slots.some(s=>s.targetIntentId===forced.id)));
  assert.equal(bossCard('chain').power,12);
});

test('에덴 사슬은 무효화 시 실패, 실제 적중 후 봉인·원값 유지·해제',()=>{
  const g=main(),[w,v,u]=g.allies;
  g.apply(w,'BLESSING');
  chain(g,w);assert.equal(raw(w,'EDEN_CHAIN'),0);
  chain(g,w);assert.equal(raw(w,'EDEN_CHAIN'),1);
  assert.equal(raw(w,'WHITNEY_ARM'),3);assert.equal(g.kw(w,'WHITNEY_ARM'),0);
  assert.equal(g.finalPower(w,template('whitney-punch')),8);
  assert.equal(g.passiveSealed(w,w.passives.find(p=>p.name==='임전무퇴')),false);
  assert.equal(g.passiveSealed(w,w.passives.find(p=>p.name==='부분증강')),true);
  next(g);
  assert.ok(w.slots.every(s=>s.speed===1));
  assert.ok(w.mana===w.maxMana);
  assert.ok(g.boss.intents.filter(i=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(i.card.type)).every(i=>i.targetId===w.id));
  g.runEffects(bossCard('fury'),'ON_CLASH_LOSE',g.boss,u);
  assert.equal(raw(w,'EDEN_CHAIN'),0);assert.equal(g.kw(w,'WHITNEY_ARM'),3);
  assert.equal(g.finalPower(w,template('whitney-punch')),9);
  assert.ok(v.hp>0);
});

test('사슬 봉인은 원래 부여자의 외부 고유 효과도 정지',()=>{
  const g=main(),[w,v,u]=g.allies;
  cast(g,v,'veronica-pass',w);
  chain(g,v);
  assert.equal(raw(w,'VERONICA_GOLDEN'),1);
  assert.equal(g.kw(w,'VERONICA_GOLDEN'),0);
  assert.equal(g.kw(v,'VERONICA_HONOR'),0);
  assert.equal(g.passiveSealed(v,v.passives.find(p=>p.name.startsWith('노블레스'))),false);
  g.runEffects(bossCard('fury'),'ON_CLASH_LOSE',g.boss,w);
  const hp=g.boss.hp;
  chain(g,u);
  assert.equal(g.kw(g.boss,'UNION_ATTACHMENT'),0);assert.equal(raw(g.boss,'UNION_ATTACHMENT'),1);
  next(g);assert.equal(raw(g.boss,'UNION_ATTACHMENT'),1);
  u.mana=0;assert.equal(g.payCard(u,template('union-stalk'),4),true);
  assert.ok(g.boss.hp<=hp);
});

test('에덴 흔들림, 사슬 대상 사망과 애도',()=>{
  const g=main(),[w,v]=g.allies;
  chain(g,w);
  for(let i=0;i<3;i++)g.runEffects(bossCard('pierce'),'ON_CLASH_LOSE',g.boss,w);
  g.runEffects(bossCard('pierce'),'ON_CLASH_LOSE',g.boss,v);
  assert.equal(raw(g.boss,'EDEN_SHAKE'),10);assert.equal(raw(w,'EDEN_CHAIN'),1);
  next(g);assert.equal(raw(g.boss,'EDEN_SHAKE'),0);assert.equal(raw(w,'EDEN_CHAIN'),0);
  chain(g,w);g.dealEffectDamage(g.boss,w,999,{noShare:true,exact:true,ignoreShield:true});
  assert.equal(raw(g.boss,'EDEN_WORK'),1);
  next(g);
  assert.equal(g.kw(g.boss,'HASTE'),1);assert.equal(g.kw(g.boss,'ATTACK_DOWN'),1);
  assert.equal(g.kw(g.boss,'PROTECTION'),2);assert.equal(g.kw(g.boss,'DAMAGE_DOWN'),3);
});

test('에덴 사막의 창 주기·사막의 분노 조건부 예약과 합 위력',()=>{
  const g=main(),w=g.allies[0];next(g);chain(g,w);
  for(let i=3;i<=5;i++)next(g);
  assert.equal(g.turn,5);assert.ok(g.boss.intents.some(i=>i.card.id==='eden-spear'));
  g.activate(bossCard('spear'),g.boss,w);next(g);
  assert.ok(g.boss.intents.some(i=>i.card.id==='eden-fury'));
  const before=g.boss.hp;g.apply(g.boss,'BURN',{potency:10});g.triggerBurn(g.boss);
  assert.equal(before-g.boss.hp,8);
  const intent=g.boss.intents.find(i=>i.card.id==='eden-fury');
  const u=g.allies[2],slot=u.slots[0];
  const c=g.createCard(u,testCard(1));slot.cardUid=c.uid;
  g.resolveLinked(slot,intent);
  assert.ok(event(g,'HIT','eden-fury').some(e=>e.damage>=30));
});

test('에덴 30턴 퇴각 및 순차 진행과 개발용 해금 분리',()=>{
  const g=main();g.turn=30;g.boss.intents=[];g.resolveTurn();
  assert.equal(g.status,'LOST');assert.equal(g.boss.hp,768);assert.equal(event(g,'EDEN_RETREAT').length,1);
  let p=readProgress({developerUnlock:true});
  for(let i=0;i<12;i++)for(const diff of difficulties){
    assert.equal(isUnlocked(p,i,diff),true);assert.equal(isCleared(p,i,diff),false);
  }
  p=recordClear(p,1,'OMEN');
  assert.equal(p.regularClears,0);assert.ok(isCleared(p,1,'OMEN'));
  assert.deepEqual(readProgress(JSON.parse(JSON.stringify(p))),p);
  p=recordClear(p,0,'OMEN');p=recordClear(p,0,'CALAMITY');
  assert.equal(p.regularClears,3);
});

test('자동 지정 재배치, 합 승리 최저 비용, 실제 자원과 상태 보존',()=>{
  const g=party(['zeta']),u=g.allies[0];
  u.hand=[];
  const c=g.createCard(u,template('zeta-fireball')),cheap=g.createCard(u,template('zeta-bolt'));
  const slot=u.slots[0];
  const i={id:'intent',speed:slot.speed+4,targetId:u.id,targetSlotId:slot.id,card:testCard(10)};
  g.boss.intents=[i];g.assignCard(slot.id,c.uid,i.id);
  const mana=u.mana;g.autoAssign();g.autoAssign();
  assert.equal(slot.cardUid,cheap.uid);assert.equal(slot.targetIntentId,i.id);
  assert.equal(u.mana,mana);assert.equal(g.status,'PLANNING');
});

test('기존 제타·이본느·제니아 고유 상태 봉인 및 일반 효과 보존',()=>{
  const g=party(['zeta','yvonne','xenia'],{...eden,fixedParty:undefined});
  const [z,y,x]=g.allies;
  const spell=g.createCard(z,template('zeta-cast-attack'));const previous=structuredClone(spell);
  put(z,'EDEN_CHAIN',1,'boss');
  assert.equal(g.effectiveCard(z,spell).power,0);assert.equal(g.effectiveCard(z,spell).cast,undefined);
  assert.deepEqual(spell,previous);
  delete z.keywords.EDEN_CHAIN;
  assert.equal(g.effectiveCard(z,spell),spell);
  const before=raw(g.boss,'YVONNE_SEED');
  put(y,'EDEN_CHAIN',1,'boss');g.endTurn();
  assert.equal(raw(g.boss,'YVONNE_SEED'),before);assert.equal(g.kw(g.boss,'YVONNE_SEED'),0);
  delete y.keywords.EDEN_CHAIN;
  assert.equal(g.kw(g.boss,'YVONNE_SEED'),before);
  put(x,'EDEN_CHAIN',1,'boss');
  const luck=raw(x,'XENIA_LUCK'),hp=x.hp;
  hit(g,testCard(10),x);
  assert.equal(raw(x,'XENIA_LUCK'),luck);assert.ok(x.hp<hp);
  delete x.keywords.EDEN_CHAIN;
  hit(g,testCard(10),x);
  assert.equal(raw(x,'XENIA_LUCK'),luck-70);
});

console.log(`V6.8.5 신규 시나리오 ${count}개 통과`);
