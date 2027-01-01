const assert=require('node:assert/strict');
const {RaidBattle,HEROES,K,PLAYER_KEYWORDS,COUNTED_KEYWORDS,SINGLE_KEYWORDS}=require('../.test-dist/engine.js');
require('../.test-dist/abaddon.js');
const {bosses}=require('../.test-dist/raid.js');
const abaddon=bosses[0].encounters.OMEN,eden=bosses[1].encounters.OMEN;
const template=(id)=>HEROES.flatMap(h=>[...h.deck,...h.passives,...(h.generatedCards??[])]).find(c=>c.id===id);
const bossCard=(e,id)=>structuredClone(e.moves.find(c=>c.id===id));
const attack={id:'test',name:'검증 공격',type:'ATTACK',power:1,effects:[]};
const training={name:'검증',maxHp:10000,speed:[1,1],moves:[attack]};
const battle=(ids=['zeta'],encounter=training,rng=()=>.9)=>new RaidBattle(rng,{partyIds:ids,encounter});
const value=(g,u,id)=>g.kw(u,id);
const put=(u,id,potency,sourceId)=>u.keywords[id]={potency,count:null,sourceId};
const hits=(g,id)=>g.events.filter(e=>e.type==='HIT'&&e.cardId===id);
const pending=(u,id)=>u.pending.filter(k=>k.id===id);
const fixedFree=(e)=>({...e,fixedParty:undefined});
let count=0;
function test(name,fn){try{fn();count++;}catch(error){console.error(name);throw error;}}

test('84종 등록과 수치 구조 17/16/51',()=>{
  const common=[...COUNTED_KEYWORDS,...SINGLE_KEYWORDS];
  const unique=[...new Set([...Object.keys(PLAYER_KEYWORDS),...Object.keys(abaddon.resources),...Object.keys(eden.resources)])].filter(id=>!common.includes(id));
  assert.deepEqual([COUNTED_KEYWORDS.length,SINGLE_KEYWORDS.length,new Set(common).size,unique.length],[17,16,33,51]);
  assert.ok(common.every(id=>K[id]));
  assert.ok(SINGLE_KEYWORDS.includes('MARK')&&SINGLE_KEYWORDS.includes('INCAPACITATED'));
  assert.ok(COUNTED_KEYWORDS.includes('BREATH'));
});

test('부여와 증가가 같은 최초·중첩을 수행하며 수치 감소는 미보유 대상에 생성하지 않음',()=>{
  const g=battle(), a=g.allies[0], b=g.boss;
  g.apply(a,'BURN',{count:3});
  g.modifyKeyword(b,'BURN',{count:3});
  assert.deepEqual(a.keywords.BURN,{potency:1,count:3});
  assert.deepEqual(b.keywords.BURN,a.keywords.BURN);
  g.apply(a,'BURN',{potency:4});g.modifyKeyword(b,'BURN',{potency:4});
  g.apply(a,'BURN',{count:2});g.modifyKeyword(b,'BURN',{count:2});
  assert.deepEqual(a.keywords.BURN,{potency:5,count:5});
  assert.deepEqual(b.keywords.BURN,a.keywords.BURN);
  g.modifyKeyword(a,'POISON',{count:-5});g.modifyKeyword(a,'BLESSING',{potency:-1});
  assert.equal(a.keywords.POISON,undefined);assert.equal(a.keywords.BLESSING,undefined);
});

test('보유 조건이 있는 증가 효과는 부여·증가 통합 이후에도 미보유 대상에 적용되지 않음',()=>{
  const g=battle(),u=g.allies[0];
  const effect={trigger:'ON_USE',action:'MODIFY_KEYWORD',keyword:'BURN',count:2,conditions:[{kind:'HAS_KEYWORD',keyword:'BURN'}]};
  const c={...attack,effects:[effect]};
  g.activate(c,u,g.boss);assert.equal(u.keywords.BURN,undefined);
  g.apply(u,'BURN',{potency:2});g.activate(c,u,g.boss);
  assert.deepEqual(u.keywords.BURN,{potency:2,count:3});
});

test('명시한 0 및 위력·횟수 소진은 즉시 제거',()=>{
  const g=battle(),u=g.allies[0];
  for(const [id,field] of [['BURN','potency'],['BLEED','count']]){
    g.apply(u,id,{[field]:0});assert.equal(u.keywords[id],undefined);
    g.reserveKeyword(u,id,field==='potency'?0:2,field==='count'?0:2);
    g.activatePending(u);assert.equal(u.keywords[id],undefined);
    g.modifyKeyword(u,id,{potency:2,count:2});
    g.modifyKeyword(u,id,{[field]:-2});assert.equal(u.keywords[id],undefined);
  }
  g.apply(u,'PROTECTION',{potency:1});
  g.endTurn();assert.equal(u.keywords.PROTECTION,undefined);
});

test('예약 효과는 순서대로 발동하며 생략한 값을 보존',()=>{
  const g=battle(),u=g.allies[0];
  g.reserveKeyword(u,'BURN',3);
  g.reserveKeyword(u,'BURN',3);
  g.reserveKeyword(u,'BURN',undefined,2);
  g.reserveKeyword(u,'LOCKDOWN',9);
  g.reserveKeyword(u,'BLESSING',2,5);
  assert.deepEqual(pending(u,'BURN'),[{id:'BURN',potency:3},{id:'BURN',potency:3},{id:'BURN',count:2}]);
  assert.deepEqual(pending(u,'LOCKDOWN'),[{id:'LOCKDOWN',potency:9}]);
  assert.deepEqual(pending(u,'BLESSING'),[{id:'BLESSING',potency:2}]);
  g.endTurn();assert.equal(u.pending.length,5);
  g.activatePending(u);
  assert.deepEqual(u.keywords.BURN,{potency:6,count:3});
  assert.deepEqual(u.keywords.LOCKDOWN,{potency:1,count:null});
  assert.deepEqual(u.keywords.BLESSING,{potency:2,count:null});
  g.apply(u,'HASTE',{potency:2,count:2,immediate:true});
  g.modifyKeyword(u,'HASTE',{potency:4});
  assert.deepEqual(u.keywords.HASTE,{potency:2,count:2});
  g.activatePending(u);assert.deepEqual(u.keywords.HASTE,{potency:6,count:2});
});

test('단일 표식은 부여자별 합산, 타겟 제거와 턴 종료 소멸',()=>{
  const g=battle(['zeta','yvonne']),[a,b]=g.allies;
  g.apply(g.boss,'MARK',{sourceId:a.id,potency:2,count:20});
  g.executeEffectAction({action:'MODIFY_KEYWORD',target:'TARGET',keyword:'MARK',potency:3},a,g.boss);
  g.apply(g.boss,'MARK',{sourceId:b.id,potency:6});
  assert.deepEqual(g.boss.keywords['MARK:zeta'],{potency:5,count:null,sourceId:a.id});
  assert.deepEqual(g.boss.keywords['MARK:yvonne'],{potency:6,count:null,sourceId:b.id});
  g.executeEffectAction({action:'REMOVE_KEYWORD',target:'TARGET',keyword:'MARK'},a,g.boss);
  assert.equal(g.boss.keywords['MARK:zeta'],undefined);
  g.endTurn();assert.equal(g.boss.keywords['MARK:yvonne'],undefined);
});

test('임의 행동 불능은 현재·예약 행동을 중단하고 단일 수치로 표시',()=>{
  const g=battle(),a=g.allies[0],b=g.boss;
  const stop={...attack,effects:[{trigger:'ON_HIT_START',action:'APPLY_KEYWORD',keyword:'INCAPACITATED',potency:1}]};
  g.apply(a,'EVADE',{potency:5});
  assert.equal(g.dealAttack(a,b,stop),true);
  assert.equal(hits(g,stop.id).length,0);
  assert.equal(g.kw(a,'EVADE'),0);
  assert.equal(g.dealAttack(a,b,attack),false);
  assert.equal(g.executeAdditionalAttack(a,b,attack),false);
  assert.deepEqual(a.keywords.INCAPACITATED,{potency:1,count:null,sourceId:a.id});
  g.endTurn();assert.equal(a.keywords.INCAPACITATED,undefined);
});

test('유니온 행동 불능은 다음 턴 종료까지 지속하고 멘탈 붕괴 5 감소',()=>{
  const g=battle(['union']),u=g.allies[0];
  put(u,'UNION_MENTAL',9);
  g.endTurn();
  assert.deepEqual([g.kw(u,'UNION_MENTAL'),u.keywords.INCAPACITATED.count],[10,null]);
  g.startTurn();
  assert.equal(g.kw(u,'INCAPACITATED'),1);
  g.executeEffectAction({action:'REMOVE_KEYWORD',keyword:'INCAPACITATED'},u,u);
  assert.equal(g.kw(u,'INCAPACITATED'),1);
  g.endTurn();
  assert.deepEqual([g.kw(u,'INCAPACITATED'),g.kw(u,'UNION_MENTAL')],[0,5]);
});

test('출혈·파열·호흡은 턴 종료 자연 감소 제외, 호흡은 치명타 때만 소모',()=>{
  const g=battle(),u=g.allies[0];
  for(const id of ['BLEED','RUPTURE','BREATH'])g.apply(u,id,{potency:10,count:3});
  g.endTurn();
  assert.deepEqual(['BLEED','RUPTURE','BREATH'].map(id=>u.keywords[id].count),[3,3,3]);
  g.dealAttack(u,g.boss,attack);assert.equal(u.keywords.BREATH.count,3);
  g.rng=()=>0;g.dealAttack(u,g.boss,attack);assert.equal(u.keywords.BREATH.count,2);
  assert.equal(hits(g,attack.id).at(-1).critical,true);
});

test('티에스 예약 신속은 발동 시점에만 배수, 활성 신속의 횟수는 유지',()=>{
  const g=battle(['ts']),u=g.allies[0];
  g.apply(u,'HASTE',{potency:2,count:3,immediate:true});
  g.reserveKeyword(u,'HASTE',2);
  put(u,'TS_GEAR',3);
  g.activatePending(u);
  assert.deepEqual(u.keywords.HASTE,{potency:8,count:3});
  g.apply(u,'HASTE',{potency:0,count:99,immediate:true});
  assert.deepEqual(u.keywords.HASTE,{potency:8,count:99});
});

test('성화는 보호막에 완전히 막힌 화상 위력 10에도 천운 20 회복',()=>{
  const g=battle(['xenia']),u=g.allies[0],b=g.boss;
  put(u,'XENIA_LUCK',500);
  g.apply(b,'SHIELD',{potency:40});g.apply(b,'BURN',{potency:10,count:6});
  g.triggerBurn(b);
  assert.equal(g.kw(u,'XENIA_LUCK'),520);assert.equal(b.hp,b.maxHp);
  g.activate(template('xenia-absolution'),u,b);
  assert.equal(g.kw(u,'XENIA_LUCK'),580);
  assert.equal(b.hp,b.maxHp);
  put(u,'XENIA_DEPLETION',2);g.triggerBurn(b);assert.equal(g.kw(u,'XENIA_LUCK'),580);
});

test('성녀의 기도 60% 경계 및 기존 가장 낮은 체력 판정',()=>{
  const g=battle(['xenia','zeta','ts']),[x,z,t]=g.allies;
  z.hp=58;t.hp=67;g.startTurn();
  assert.deepEqual([g.kw(x,'BLESSING'),g.kw(z,'BLESSING'),g.kw(t,'BLESSING')],[0,0,0]);
  z.hp=57;t.hp=66;g.startTurn();
  assert.deepEqual([g.kw(z,'BLESSING'),g.kw(t,'BLESSING')],[1,0]);
  z.hp=58;g.startTurn();assert.equal(g.kw(t,'BLESSING'),1);
});

test('강박적 스토킹은 4타 5/5/5/5 및 두 예약·즉시 취약·방어력 감소·공격 종료 버프',()=>{
  const g=battle(['union']),u=g.allies[0],b=g.boss;
  delete b.keywords.UNION_ATTACHMENT;
  const c=template('union-stalk');
  g.activate(c,u,b);g.dealAttack(u,b,c);
  assert.deepEqual(hits(g,c.id).map(e=>e.power),[5,5,5,5]);
  assert.deepEqual(pending(b,'VULNERABLE'),[{id:'VULNERABLE',potency:1,count:1},{id:'VULNERABLE',potency:1,count:1}]);
  assert.deepEqual(b.keywords.VULNERABLE,{potency:2,count:1});
  assert.deepEqual(pending(b,'DEFENSE_DOWN'),[{id:'DEFENSE_DOWN',potency:2}]);
  assert.deepEqual(pending(b,'BIND'),[{id:'BIND',potency:4}]);
  assert.deepEqual(u.keywords.ATTACK_UP,{potency:1,count:2});
});

test('유니온 관찰 상한 이후에도 추가 유성우 발동, 반짝반짝 조건부 위력 1',()=>{
  const g=battle(['union']),u=g.allies[0],b=g.boss,c=template('union-twinkle');
  put(b,'UNION_OBSESSION',1,u.id);u.mana=99;
  assert.equal(c.power,11);assert.equal(template('union-meteor').power,13);
  for(let i=0;i<4;i++)g.dealAttack(u,b,c);
  assert.equal(g.kw(u,'UNION_OBSERVATION'),5);
  assert.deepEqual(hits(g,c.id).slice(0,3).map(e=>e.power),[4,4,4]);
  assert.equal(hits(g,'union-meteor').length,12);
  assert.ok(hits(g,'union-meteor').every(e=>e.power===13));
  assert.match(g.fullLog(),/관찰.*5 → 5.*최대치 5/);
  g.endTurn();assert.equal(g.kw(u,'UNION_OBSERVATION'),0);
});

test('휘트니 팔 3~5 및 다리 5 보정, 제트킥은 높은 신속에도 추가 피해 없음',()=>{
  const g=battle(['whitney']),u=g.allies[0],b=g.boss;
  for(const [level,atk] of [[3,0],[4,1],[5,2]]){
    put(u,'WHITNEY_ARM',level);
    assert.deepEqual([g.kw(u,'ATTACK_UP'),g.kw(u,'DEFENSE_UP'),g.kw(u,'HASTE')],[atk,0,1]);
  }
  delete u.keywords.WHITNEY_ARM;put(u,'WHITNEY_LEG',5);
  assert.deepEqual([g.kw(u,'HASTE'),g.kw(u,'DEFENSE_UP')],[2,1]);
  g.apply(u,'HASTE',{potency:25,immediate:true});
  g.activate(template('whitney-stance'),u,b);
  g.dealAttack(b,u,attack);
  const [kick]=hits(g,'whitney-kick');
  assert.deepEqual([kick.power,kick.damage],[17,17]);
});

test('에덴 계약의 위반 1~3의 공격력·취약, 일반 12와 강화 15/최종 18, 반격 제외',()=>{
  for(const n of [1,2,3]){
    const g=battle(['whitney','veronica','union'],eden),b=g.boss;
    g.setBossResource('EDEN_BREACH',n);g.startTurn();
    assert.deepEqual([g.kw(b,'ATTACK_UP'),g.kw(b,'VULNERABLE')],[n,n]);
    const chain=b.intents.find(i=>i.card.id==='eden-chain').card;
    assert.equal(chain.power,n===3?15:12);
    assert.equal(g.finalPower(b,chain),n===3?18:12+n);
    assert.equal(g.finalPower(b,bossCard(eden,'eden-ambush')),10);
    assert.equal(bossCard(eden,'eden-begin').power,11);
    assert.equal(bossCard(eden,'eden-sweep').power,15);
  }
});

test('붉은 사슬에 봉인된 티에스의 자원은 동결되고 대상에 공용 위력 감소 2 부여',()=>{
  const g=battle(['ts']),u=g.allies[0],b=g.boss;
  g.encounter=eden;
  g.dealAttack(b,u,bossCard(eden,'eden-chain'));
  assert.equal(g.kw(u,'EDEN_CHAIN'),1);
  g.startTurn();
  assert.deepEqual([g.kw(u,'LOCKDOWN'),g.kw(u,'MANA_BACKFLOW'),g.kw(u,'POWER_DOWN')],[1,1,2]);
  g.activate(template('ts-barrage'),u,b);
  g.dealAttack(u,b,template('ts-barrage'));
  assert.equal(u.keywords.TS_AMMO.potency,6);
  assert.equal(g.kw(u,'TS_GEAR'),0);
});

test('섭취가 계속 합 패배하면 3턴 시작 즉시 예약, 첫 실제 포식은 4턴',()=>{
  const g=battle(['zeta'],fixedFree(abaddon)),b=g.boss,u=g.allies[0];
  const required=()=>b.intents.filter(i=>['abaddon-eat','abaddon-devour'].includes(i.card.id));
  for(let turn=1;turn<=3;turn++){
    assert.deepEqual(required().map(i=>i.card.id),['abaddon-eat']);
    g.runEffects(required()[0].card,'ON_CLASH_LOSE',b,u);
    if(turn===3)assert.match(g.fullLog(),/허기 최대치 5 · 4턴 포식 예약/);
    g.endTurn();g.startTurn();
  }
  assert.deepEqual(required().map(i=>i.card.id),['abaddon-devour']);
});

test('허기 5 예약 잠금, 포만감 10 유지, 포식 보정 19 / +56%',()=>{
  const g=battle(['zeta'],fixedFree(abaddon)),b=g.boss,u=g.allies[0];
  g.setBossResource('ABADDON_HUNGER',4);
  g.runEffects(bossCard(abaddon,'abaddon-eat'),'ON_CLASH_LOSE',b,u);
  g.runEffects(bossCard(abaddon,'abaddon-eat'),'ON_CLASH_WIN',b,u,{paidMana:10});
  g.endTurn();
  assert.deepEqual([g.kw(b,'ABADDON_HUNGER'),g.kw(b,'ABADDON_SATIETY')],[5,10]);
  g.startTurn();
  const devour=b.intents.find(i=>i.card.id==='abaddon-devour').card;
  g.activate(devour,b,u);
  g.runEffects(devour,'BEFORE_CLASH',b,u);
  assert.deepEqual([g.kw(b,'ABADDON_HUNGER'),g.finalPower(b,devour)],[1,19]);
  g.dealAttack(b,u,devour,{clashed:true});
  assert.equal(hits(g,devour.id)[0].damage,29);
  assert.match(g.fullLog(),/소모 전 위력 \+1, 피해량 \+40% · 소모 보정 \+16%/);
});

test('강화 포식 우선, 강화 패배 시 좌절감 제거와 다음 턴 허기 최소 3 및 취약 3',()=>{
  const g=battle(['zeta'],fixedFree(abaddon)),b=g.boss,u=g.allies[0];
  g.setBossResource('ABADDON_HUNGER',5);g.setBossResource('ABADDON_FRUSTRATION',2);
  g.runEffects(bossCard(abaddon,'abaddon-devour'),'ON_CLASH_LOSE',b,u);
  assert.equal(g.kw(b,'ABADDON_FRUSTRATION'),3);
  g.endTurn();g.startTurn();
  const devours=b.intents.filter(i=>i.card.id==='abaddon-devour');
  assert.equal(devours.length,1);
  const [{card:c}]=devours;
  assert.equal(c.enhanced,true);
  g.activate(c,b,u);g.runEffects(c,'BEFORE_CLASH',b,u);assert.equal(g.finalPower(b,c),24);
  g.runEffects(c,'ON_CLASH_LOSE',b,u);
  assert.equal(g.kw(b,'ABADDON_FRUSTRATION'),0);
  g.endTurn();g.startTurn();
  assert.deepEqual([g.kw(b,'ABADDON_HUNGER'),g.kw(b,'VULNERABLE')],[3,3]);
});

test('섭취 승리의 포만감은 체력으로 대납한 값을 포함하지 않음',()=>{
  const g=battle(['union'],fixedFree(abaddon)),u=g.allies[0],b=g.boss;
  u.mana=2;
  const slot=u.slots[0], ally=g.createCard(u,{...attack,manaCost:5});
  const intent={id:'eat',card:bossCard(abaddon,'abaddon-eat'),targetId:u.id,targetSlotId:slot.id,speed:1};
  b.intents=[intent];
  assert.equal(g.assignCard(slot.id,ally.uid,intent.id).ok,true);
  assert.equal(g.consumeAction(slot),true);
  assert.equal(u.hp,97);
  g.resolveLinked(slot,intent);
  assert.equal(g.kw(b,'ABADDON_SATIETY'),2);
});

test('플레이버 원문은 별도 필드에 보존하고 설명의 이름 인용은 유지',()=>{
  const cases=[
    [template('veronica-chivalry'),/키호테경/],
    [template('union-shooting'),/루나랑 오래오래/],
    [template('whitney-spear'),/돌진-/],
    [bossCard(eden,'eden-begin'),/계약에 따라/],
    [PLAYER_KEYWORDS.EDEN_BREACH,/그건 용납할 수 없지/],
    [abaddon.resources.ABADDON_SATIETY,/순간의 만족/]
  ];
  for(const [item,expected] of cases){
    assert.match(item.flavor,expected);assert.doesNotMatch(item.description??item.tooltip,expected);
  }
  assert.equal(template('veronica-chivalry').flavor.split('\n').length,2);
  assert.match(template('union-shooting').description,/'작은 별'/);
  assert.equal(template('union-stalk').flavor,undefined);
});
console.log(`V6.8.9 신규 회귀 시나리오 ${count}개 통과.`);
