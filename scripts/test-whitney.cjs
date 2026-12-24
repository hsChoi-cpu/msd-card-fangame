const assert=require('node:assert/strict');
const {RaidBattle,HEROES,validateCard,CAST_TRIGGERS}=require('../.test-dist/engine.js');

const hero=HEROES.find(unit=>unit.id==='whitney');
const [swap]=hero.generatedCards;
const arm='WHITNEY_ARM',leg='WHITNEY_LEG';
const get=id=>[...hero.deck,...hero.generatedCards].find(c=>c.id==='whitney-'+id);
const setup=()=>{const g=new RaidBattle(()=>.99,{partyIds:['whitney']});return {g,u:g.allies[0],boss:g.boss};};
const slot=(u,c)=>(u.slots[0].cardUid=c.uid,u.slots[0]);
const strike=(power,effects=[],type='ATTACK',hitCount=undefined)=>({id:'strike',name:'검증 공격',type,power,effects,hitCount});
function setAug(u,id,n){delete u.keywords[arm];delete u.keywords[leg];u.keywords[id]={potency:n,count:null};}
const aug=u=>u.keywords[arm]?.potency??u.keywords[leg]?.potency;
const matches=(g,type,id)=>g.events.filter(e=>e.type===type&&(!id||e.cardId===id));
const hits=(g,id)=>matches(g,'HIT','whitney-'+id);
const heal=(g,u,value)=>g.executeEffectAction({action:'HEAL',value},u,u);
const clash=(g,u,c,enemy)=>g.resolveLinked(slot(u,g.createCard(u,c)),{speed:4,card:enemy});
const act=(g,u,id)=>{const c=u.hand.find(c=>c.id===get(id).id)??g.createCard(u,get(id));assert.equal(g.playSpecial(u.id,c.uid,u.id).ok,true);return c;};
let count=0;
function test(name,run){
  try{run();count++;}catch(error){error.message=name+'\n'+error.message;throw error;}
}

test('기본 데이터, 설명, 고정 덱과 생성 카드',()=>{
  assert.deepEqual([hero.maxHp,hero.maxMana,hero.manaRegen,hero.speed,hero.deck.length,hero.passives.length],[120,20,2,[3,6],10,3]);
  assert.deepEqual(hero.deck.map(c=>[c.id.slice(8),c.power,c.manaCost]),[
    ['punch',8,0],['punch',8,0],['combo',11,2],['uppercut',13,3],['counter',12,1],
    ['kick',11,1],['feint',13,2],['sprint',0,3],['stance',8,1],['spear',11,4]]);
  for(const c of [...hero.deck,...hero.passives,swap])assert.deepEqual(validateCard(c),[],c.id);
  assert.equal(get('combo').hitCount,4);
  assert.equal(swap.manaCost,1);
  assert.ok(!HEROES[0].deck.some(c=>c.id==='zeta-breath'));
  assert.equal(HEROES[0].generatedCards[0].id,'zeta-breath');
  assert.equal(CAST_TRIGGERS.ON_UNILATERAL_ATTACK,undefined);
});

test('증강 초기화, 부위 전환, 포화와 보호',()=>{
  const {g,u}=setup();
  assert.deepEqual([u.hand.length,u.deck.length,aug(u),g.kw(u,'ATTACK_UP')],[4,7,3,0]);
  g.modifyKeyword(u,arm,{potency:-100});
  g.apply(u,leg,{potency:99});
  g.reserveKeyword(u,leg,99);
  g.executeEffectAction({action:'REMOVE_KEYWORD',keyword:arm},u,u);
  assert.deepEqual(Object.keys(u.keywords),[arm]);
  const first=act(g,u,'swap');
  assert.deepEqual([g.kw(u,leg),g.kw(u,'HASTE'),g.kw(u,'DEFENSE_UP'),u.mana,u.usedThisTurn],[4,2,1,19,0]);
  assert.deepEqual(Object.keys(u.keywords),[leg]);
  assert.ok(u.exhaust.includes(first)&&!u.discard.includes(first));
  act(g,u,'sprint'); // Leg 4 reserves 4 before reaching 5.
  assert.deepEqual([g.kw(u,leg),u.pending.find(k=>k.id==='HASTE').potency,u.usedThisTurn],[5,4,1]);
  act(g,u,'swap');
  assert.deepEqual([g.kw(u,arm),g.kw(u,leg),g.kw(u,'ATTACK_UP'),g.kw(u,'HASTE')],[5,0,2,1]);
  assert.equal(u.pending.find(k=>k.id==='HASTE').potency,4);
  setAug(u,leg,0);g.endTurn();assert.deepEqual(g.displayKeywords(u)[leg],{potency:0,count:null});
  g.reset();assert.equal(g.kw(g.allies[0],arm),3);
});

test('증강 전환 유지, 재생성, 생성 카드 버림과 추첨 제외',()=>{
  const {g,u}=setup(),start=u.hand.find(c=>c.id===swap.id);
  g.endTurn();g.startTurn();
  assert.equal(u.hand.filter(c=>c.id===swap.id).length,1);
  assert.ok(u.hand.includes(start));
  act(g,u,'swap');
  g.resolveTurn();assert.equal(u.lastTurnUsed,0);g.nextTurn();
  assert.equal(u.hand.filter(c=>c.id===swap.id).length,1);
  const discarded=u.hand.find(c=>c.id===swap.id);
  g.discardCards(u,1,'CHOOSE',[discarded.uid]);
  assert.ok(u.exhaust.includes(discarded));
  while(u.hand.length<7)g.draw(u,1);
  const overflow=g.createCard(u,swap);
  assert.equal(g.discardHandOverflow(u),1);
  assert.ok(u.exhaust.includes(overflow));
  assert.ok(![...u.deck,...u.discard].some(c=>c.id===swap.id));
});

test('임전무퇴 경계, 가호 유지와 전투 내 신규 획득 차단',()=>{
  const {g,u,boss}=setup();
  g.apply(u,'BLESSING',{potency:1});
  g.apply(u,'ATTACK_UP',{potency:2,count:2});
  g.apply(u,'VULNERABLE',{potency:1,count:2});
  for(const [hp,step] of [[97,0],[96,1],[72,2],[48,3],[24,4]]){
    g.dealEffectDamage(boss,u,u.hp-hp,{ignoreMitigation:true});
    assert.deepEqual([g.kw(u,'ATTACK_UP'),g.kw(u,'VULNERABLE')],[2+step,1+step*2]);
  }
  assert.equal(g.kw(u,'BLESSING'),1);
  g.apply(u,'BLESSING',{potency:5});
  g.reserveKeyword(u,'BLESSING',9);
  g.modifyKeyword(u,'BLESSING',{potency:5});
  assert.equal(g.kw(u,'BLESSING'),1);
  assert.equal(u.pending.some(k=>k.id==='BLESSING'),false);
  heal(g,u,120);g.apply(u,'BLESSING');
  assert.deepEqual([g.kw(u,'ATTACK_UP'),g.kw(u,'VULNERABLE'),g.kw(u,'BLESSING')],[2,1,1]);
  g.endTurn();g.endTurn();
  assert.deepEqual([g.kw(u,'ATTACK_UP'),g.kw(u,'VULNERABLE')],[0,0]);
  g.reset();g.apply(g.allies[0],'BLESSING');assert.equal(g.kw(g.allies[0],'BLESSING'),1);
});

test('메가톤펀치의 합 승리 및 일방 공격 효과',()=>{
  const {g,u,boss}=setup();
  setAug(u,arm,5);
  assert.equal(g.finalPower(u,get('punch')),15);
  clash(g,u,get('punch'),strike(5));
  assert.equal(hits(g,'punch')[0].damage,18);
  assert.equal(g.kw(boss,'RUPTURE'),3);
  delete boss.keywords.RUPTURE;
  setAug(u,arm,0);
  g.dealAttack(u,boss,get('punch'));
  assert.equal(hits(g,'punch').at(-1).damage,8);
  assert.equal(g.kw(boss,'RUPTURE'),2);
});

test('원투는 합 승리 뒤 18를 분할하고 타격별 효과를 적용',()=>{
  const {g,u,boss}=setup();
  setAug(u,arm,4);
  clash(g,u,get('combo'),strike(5));
  assert.equal(matches(g,'CLASH')[0].allyPower,16);
  assert.deepEqual(hits(g,'combo').map(e=>[e.hitIndex,e.damage]),[[0,4],[1,4],[2,5],[3,7]]);
  assert.deepEqual(boss.keywords.RUPTURE,{potency:3,count:3});
  assert.equal(aug(u),5);
});

test('원투의 회피된 앞 타격, 사망으로 인한 잔여 타격 취소',()=>{
  const {g,u,boss}=setup();
  setAug(u,arm,5);
  g.apply(boss,'EVADE',{potency:4});
  g.dealAttack(u,boss,get('combo'));
  assert.deepEqual(hits(g,'combo').map(e=>e.hitIndex),[2,3]);
  assert.equal(matches(g,'ATTACK_EVADED','whitney-combo').length,2);
  boss.hp=1;const before=hits(g,'combo').length;
  g.dealAttack(u,boss,get('combo'));
  assert.equal(hits(g,'combo').length-before,1);
});

test('어퍼컷의 보정은 강화 합 승리 한 번에만 적용',()=>{
  for(const negated of [false,true]){
    const {g,u,boss}=setup();setAug(u,arm,5);
    if(negated)g.apply(boss,'BLESSING');
    clash(g,u,get('uppercut'),strike(1));
    assert.equal(matches(g,'CLASH')[0].allyPower,20);
    assert.equal(aug(u),negated?5:1);
    if(!negated)assert.equal(hits(g,'uppercut')[0].damage,33);
    setAug(u,arm,5);
    g.dealAttack(u,boss,get('uppercut'));
    assert.equal(hits(g,'uppercut').at(-1).damage,20);
    assert.equal(aug(u),5);
  }
});

test('반격 직전 보호막 및 카운터 후 증강 수치에 따른 추가 공격',()=>{
  for(const [id,initial,blocked,power,hasPunch,final] of [
    [arm,5,15,14,true,3],[arm,4,12,12,true,3],[arm,3,9,12,true,2],[leg,5,0,13,true,4]
  ]){
    const {g,u,boss}=setup();setAug(u,id,initial);
    g.activate(get('counter'),u,boss);
    const speed=u.slots.map(s=>s.speed);
    const piles=[u.hand.length,u.deck.length,u.discard.length,u.mana,u.usedThisTurn];
    const replay=g.capturePlayback(()=>g.dealAttack(boss,u,strike(20))).frames;
    assert.equal(matches(g,'HIT','strike')[0].blocked,blocked);
    assert.equal(hits(g,'counter')[0].damage,power);
    assert.equal(hits(g,'punch').length,Number(hasPunch));
    if(hasPunch)assert.ok(replay.findIndex(f=>f.event.type==='ADDITIONAL_READY')>replay.findIndex(f=>f.event.cardId===get('counter').id&&f.event.type==='HIT'));
    assert.deepEqual([u.hand.length,u.deck.length,u.discard.length,u.mana,u.usedThisTurn],piles);
    assert.deepEqual(u.slots.map(s=>s.speed),speed);
    assert.equal(aug(u),final);
  }
});

test('가호 무효 타격에도 즉시 반격하며 후속 타격에는 반격 보호막 없음',()=>{
  const {g,u,boss}=setup();setAug(u,arm,5);
  g.activate(get('counter'),u,boss);
  g.apply(u,'BLESSING');
  g.dealAttack(boss,u,strike(20,[],'MULTI_ATTACK',4));
  assert.equal(matches(g,'HIT_NEGATED','strike').length,1);
  assert.equal(matches(g,'COUNTER_TRIGGERED').length,1);
  assert.equal(g.log.filter(row=>row.text.includes('보호막 수치 0 → 15')).length,0);
  assert.deepEqual(matches(g,'HIT','strike').map(e=>e.blocked),[0,0,0]);
});

test('대상 사망으로 추가 공격이 취소되며 증강을 추가로 소모하지 않음',()=>{
  const {g,u,boss}=setup();
  g.activate(get('counter'),u,boss);boss.hp=1;
  g.dealAttack(boss,u,strike(8));
  assert.equal(hits(g,'counter').length,1);
  assert.equal(hits(g,'punch').length,0);
  assert.equal(aug(u),3);
});

test('회피 재계산, 회피 성공 다음의 추가 공격 및 신속 예약 1회',()=>{
  const {g,u,boss}=setup();setAug(u,leg,5);g.activate(get('stance'),u,boss);
  for(const [index,power] of [16,13,13,13].entries()){
    const frames=g.capturePlayback(()=>g.dealAttack(boss,u,strike(power))).frames;
    assert.ok(frames.some(f=>f.event.type==='ATTACK_EVADED'&&f.event.targetId===u.id));
    const react=frames.findIndex(f=>f.event.type==='ADDITIONAL_READY');
    if(index>0)assert.equal(react,-1);
    else assert.ok(react>frames.findIndex(f=>f.event.type==='ATTACK_EVADED'));
    assert.equal(aug(u),4);
  }
  assert.equal(u.pending.find(k=>k.id==='HASTE').potency,1);
  assert.equal(hits(g,'kick').length,1);
  assert.equal(g.displayKeywords(u).EVADE.potency,13);
  g.dealAttack(boss,u,strike(14));
  assert.equal(u.evadeSource,null);
});

test('무효화된 추가 공격은 증강을 소모하고 재귀를 일으키지 않음',()=>{
  const {g,u,boss}=setup();
  g.activate(get('stance'),u,boss);
  g.apply(boss,'EVADE',{potency:80});
  g.dealAttack(boss,u,strike(2));
  assert.equal(matches(g,'ATTACK_EVADED','whitney-kick').length,1);
  assert.equal(aug(u),2);
});

test('제트킥의 신속 피해 보정 제거와 원투인척발차기의 위력 및 파열',()=>{
  const {g,u,boss}=setup();setAug(u,leg,4);
  clash(g,u,get('kick'),strike(5));
  assert.equal(matches(g,'CLASH')[0].allyPower,15);
  assert.equal(hits(g,'kick')[0].damage,17);
  assert.deepEqual(boss.keywords.RUPTURE,{potency:1,count:2});
  delete boss.keywords.RUPTURE;
  g.dealAttack(u,boss,get('feint'));
  assert.deepEqual(boss.keywords.RUPTURE,{potency:1,count:3});
  assert.equal(hits(g,'feint')[0].damage,19);
});

test('스피어의 일방 20, 합 17→34, 기존 피해 완화와 무효화',()=>{
  for(const [kind,damage,selfDamage] of [['solo',20,10],['clash',34,17],['negated',0,0],['arm',16,8]]){
    const {g,u,boss}=setup();setAug(u,kind==='arm'?arm:leg,5);
    g.apply(u,'PROTECTION',{potency:9});
    const speeds=u.slots.map(s=>s.speed);
    if(kind==='negated')g.apply(boss,'BLESSING');
    if(kind==='clash'){
      clash(g,u,get('spear'),strike(7));
      assert.equal(matches(g,'CLASH')[0].allyPower,17);
      assert.equal(g.kw(u,'HASTE'),5);
    }else g.dealAttack(u,boss,get('spear'));
    assert.equal(hits(g,'spear')[0]?.damage??0,damage);
    assert.equal(u.hp,120-selfDamage);
    assert.equal(aug(u),damage?2:5);
    assert.deepEqual(u.slots.map(s=>s.speed),speeds);
    if(damage)assert.deepEqual(boss.keywords.RUPTURE,{potency:5,count:2});
  }
});

test('전력 질주와 회피 예약을 거친 실제 턴의 스피어 21→44, 자기 피해 22과 보호막',()=>{
  const {g,u,boss}=setup();setAug(u,leg,5);
  g.dealEffectDamage(boss,u,96,{ignoreMitigation:true});
  act(g,u,'sprint');
  g.activate(get('stance'),u,boss);
  // Blessing on the target makes the added attack miss, but still consumes augmentation.
  g.apply(boss,'BLESSING');
  g.dealAttack(boss,u,strike(1));
  assert.equal(aug(u),4);
  assert.equal(u.pending.filter(k=>k.id==='HASTE').reduce((sum,k)=>sum+k.potency,0),6);
  clash(g,u,get('kick'),strike(7));
  assert.equal(aug(u),5);
  delete boss.keywords.RUPTURE;
  g.endTurn();g.startTurn();
  assert.equal(g.kw(u,'HASTE'),8);
  g.apply(u,'SHIELD',{potency:10});
  clash(g,u,get('spear'),strike(7));
  assert.equal(matches(g,'CLASH').at(-1).allyPower,21);
  assert.equal(hits(g,'spear')[0].damage,44);
  const recoil=matches(g,'EFFECT_DAMAGE').filter(e=>e.ownerId===u.id&&e.targetId===u.id).at(-1);
  assert.deepEqual([recoil.damage,recoil.blocked,recoil.hpDamage,u.hp],[22,10,12,12]);
});

test('스피어 반동으로 사망과 전투 종료가 정상 처리됨',()=>{
  const {g,u,boss}=setup();setAug(u,leg,5);
  g.dealEffectDamage(boss,u,119,{ignoreMitigation:true});
  slot(u,g.createCard(u,get('spear')));
  boss.intents=[];
  g.resolveTurn();
  assert.equal(u.hp,0);
  assert.equal(g.status,'LOST');
});

test('공통 일방·타격 이벤트가 발동 구간과 타격 번호를 지킴',()=>{
  const {g,u,boss}=setup();
  const effects=[
    {trigger:'ON_UNILATERAL_ATTACK',action:'APPLY_KEYWORD',keyword:'PROTECTION',potency:1},
    {trigger:'ON_HIT',hitNumbers:[1,3],action:'APPLY_KEYWORD',keyword:'BLEED',target:'TARGET',potency:2,count:1}
  ];
  const c=strike(15,effects,'MULTI_ATTACK',4);
  assert.deepEqual(validateCard(c),[]);
  assert.ok(validateCard({...c,effects:[{...effects[1],hitNumbers:[5]}]}).length);
  g.dealAttack(u,boss,c);
  assert.equal(g.kw(u,'PROTECTION'),1);
  assert.deepEqual(boss.keywords.BLEED,{potency:4,count:2});
  clash(g,u,c,strike(15)); // Draw.
  clash(g,u,c,strike(16)); // Loss.
  clash(g,u,c,strike(14)); // Win.
  boss.hp=0;assert.equal(g.dealAttack(u,boss,c),false);
  assert.equal(g.kw(u,'PROTECTION'),1);
});

console.log('휘트니 신규 테스트 '+count+'개 통과');
