const assert=require('node:assert/strict');
const {RaidBattle,HEROES}=require('../.test-dist/engine.js');
require('../.test-dist/abaddon.js');
const {bosses,difficulties,isCleared,isUnlocked,isHeroUnlocked,readProgress,recordClear}=require('../.test-dist/raid.js');
const move=(id,type='ATTACK',power=6,effects=[])=>({id,name:id,type,power,effects,manaCost:0});
const heroCard=id=>HEROES.flatMap(h=>h.deck).find(c=>c.id===id);
const battle=(ids=['zeta'],rng=()=>.4,encounter)=>new RaidBattle(rng,{partyIds:ids,encounter});
const events=(g,type,id)=>g.events.filter(e=>e.type===type&&(!id||e.cardId===id));
const setupCounter=(g,card=move('반격','COUNTER'),target=g.boss)=>{
  const u=g.allies[0];g.activate(card,u,target);g.consumePowerStatuses(u,card);return u;
};
const effect=(trigger,keyword,potency,target='SELF')=>({trigger,action:'APPLY_KEYWORD',target,keyword,potency});
let count=0;
function test(name,fn){try{fn();count++;}catch(e){console.error(name);throw e;}}

test('반격 지연 발동 시 방어력·위력 증가/감소 적용, 공격력 증감 제외',()=>{
  for(const [type,expected] of [['UP',9],['DOWN',3]]){
    const g=battle(),u=setupCounter(g);
    g.apply(u,'ATTACK_'+type,{potency:3});
    g.apply(u,'DEFENSE_'+type,{potency:2});
    g.apply(u,'POWER_'+type,{potency:1});
    const frames=g.capturePlayback(()=>g.dealAttack(g.boss,u,move('타격'))).frames;
    assert.equal(events(g,'HIT','반격')[0].power,expected);
    assert.equal(frames.find(f=>f.event.type==='COUNTER_READY').event.card.power,expected);
    assert.equal(u.counter,null);
  }
});

test('피격 과정에서 부여된 지속 보정은 실시간, 사용 때 소비한 효과는 한 번만',()=>{
  const g=battle(),u=g.allies[0];
  g.apply(u,'FOCUS',{potency:5});
  g.apply(u,'DISTRACTION',{potency:1});
  g.apply(u,'PARALYSIS',{potency:1});
  setupCounter(g,move('지연반격','COUNTER',12,[
    effect('ON_ATTACKED','POWER_UP',3),effect('ON_HIT_TAKEN','DEFENSE_UP',2)
  ]));
  assert.equal(g.kw(u,'PARALYSIS'),0);
  assert.equal(g.kw(u,'FOCUS'),0);
  g.apply(u,'FOCUS',{potency:8});
  g.dealAttack(g.boss,u,move('타격'));
  assert.equal(events(g,'HIT','지연반격')[0].power,11); // 12 + 5 - 1 - 10 + 3 + 2.
  assert.equal(g.kw(u,'FOCUS'),8); // A new one-time effect belongs to the next use.
});

test('배치한 제타 반격은 최초 가호 무효 타격에서 [공격받을 시] 위력을 읽음',()=>{
  const g=battle(),u=g.allies[0];
  const c=g.createCard(u,heroCard('zeta-cast-defense'),{recycleGenerated:true});
  Object.assign(c,{type:'COUNTER',power:2,manaCost:4,cast:{turn:g.turn,trigger:'ON_ATTACKED',keyword:'POWER_UP',target:'SELF',potency:3,count:3}});
  const slot=u.slots[0];slot.speed=10;
  g.assignCard(slot.id,c.uid);
  g.apply(u,'BLESSING');
  g.boss.intents=[{id:'slow',speed:1,card:move('타격', 'ATTACK',10),targetId:u.id,targetSlotId:slot.id}];
  const before=u.mana;
  const frames=g.capturePlayback(()=>g.resolveTurn()).frames;
  assert.equal(events(g,'HIT_NEGATED').length,1);
  assert.equal(events(g,'HIT',c.id)[0].power,5);
  assert.equal(frames.find(f=>f.event.type==='COUNTER_READY').event.card.power,5);
  assert.equal(events(g,'CARD_USED',c.id).length,1);
  assert.equal(u.lastTurnUsed,1);
  assert.equal(u.mana,before-4+4);
  assert.equal(u.discard.filter(item=>item.uid===c.uid).length,1);
});

test('휘트니 반격에 공격력 증감을 배제하고 팔 증강 5단계 카드 보정 유지',()=>{
  const g=battle(['whitney']),u=g.allies[0];
  u.keywords.WHITNEY_ARM.potency=5;
  g.apply(u,'ATTACK_UP',{potency:7});
  g.apply(u,'ATTACK_DOWN',{potency:2});
  g.apply(u,'DEFENSE_UP',{potency:2});
  setupCounter(g,heroCard('whitney-counter'));
  g.dealAttack(g.boss,u,move('타격'));
  assert.equal(events(g,'HIT','whitney-counter')[0].power,16);
  assert.equal(events(g,'HIT','whitney-punch').length,1);
});

test('반격 위력 이후 피해 보정, 실제 체력 피해 및 흡혈 상한',()=>{
  const g=battle(),u=setupCounter(g,move('회복 반격','COUNTER',20));
  u.hp=25;g.boss.hp=6;
  g.apply(u,'DAMAGE_UP',{potency:2});
  g.apply(u,'LIFESTEAL',{potency:10});
  g.apply(g.boss,'PROTECTION',{potency:2});
  g.apply(g.boss,'SHIELD',{potency:4});
  g.dealAttack(g.boss,u,move('타격','ATTACK',2));
  const hit=events(g,'HIT','회복 반격')[0];
  assert.deepEqual([hit.power,hit.damage,hit.blocked,hit.hpDamage,hit.overkill],[20,19,4,6,9]);
  assert.equal(u.hp,29); // 25 - 2 + 6.
  assert.match(g.fullLog(),/체력 -6 \(6 → 0\) · 초과 피해 9/);
  assert.match(g.fullLog(),/흡혈.*실제 체력 피해 6/);
});

test('화상·출혈·파열·독·부식의 원인과 실제 체력 피해',()=>{
  for(const [id,label] of [['BURN','화상'],['BLEED','출혈'],['RUPTURE','파열'],['POISON','독'],['CORROSION','부식']]){
    const g=battle();const b=g.boss;
    b.hp=5;
    g.apply(b,id,{potency:25,count:1});
    if(id==='BURN')g.triggerBurn(b,true);
    if(id==='BLEED')g.triggerUseStatuses(b);
    if(id==='RUPTURE')g.dealAttack(g.allies[0],b,move('타격','ATTACK',1));
    if(id==='POISON')g.tickEndKeywords();
    if(id==='CORROSION')g.tickStartKeywords();
    const e=g.events.find(e=>e.label===label||e.type==='CORROSION_DAMAGE');
    assert.ok(e,label);assert.equal(e.hpDamage,id==='RUPTURE'?4:5,label);
    assert.ok(e.overkill>0,label);assert.match(g.fullLog(),new RegExp('\\['+label+'\\].*초과 피해'));
  }
});

test('키워드 변동에 부여자·카드·예약 활성화·소진 및 봉인 기록',()=>{
  const g=battle(['zeta','yvonne','xenia']),[z,y]=g.allies;
  g.runEffects(move('추적 카드','ATTACK',2,[
    effect('ON_HIT','BURN',2,'TARGET'),effect('ON_HIT','HASTE',3)
  ]),'ON_HIT',z,g.boss);
  assert.match(g.fullLog(),/화상 위력 0 → 2.*추적 카드/);
  g.activatePending(z);assert.match(g.fullLog(),/신속 위력 0 → 3.*예약 활성화/);
  g.modifyKeyword(g.boss,'BURN',{count:-1});assert.match(g.fullLog(),/화상 횟수 1 → 0/);
  y.keywords.EDEN_CHAIN={potency:1,count:null,sourceId:'boss'};
  g.note('봉인 점검');
  assert.match(g.fullLog(),/씨앗 봉인 · 수치 고정 · 부여자 이본느/);
  delete y.keywords.EDEN_CHAIN;
  g.note('해제 점검');
  assert.match(g.fullLog(),/씨앗 재활성화 · 수치 고정 해제/);
});

test('랜덤 캐스트 기록에서 추첨 결과와 타격 수를 확인하며 난수 재추첨 없음',()=>{
  let rolls=0;
  const g=battle(['zeta'],()=>{rolls++;return .1;}),u=g.allies[0];
  const c=g.createCard(u,heroCard('zeta-cast-multi'));
  const before=rolls;
  g.runEffects(c,'ON_HIT',u,g.boss,{hitIndex:0});
  assert.equal(rolls-before,5); // 한 번의 발동 판정과 기존 키워드·대상·위력·횟수 추첨.
  assert.match(g.fullLog(),/랜덤 캐스트-연속 공격.*추첨.*소모 마력.*타/);
  assert.match(g.fullLog(),/랜덤 캐스트-연속 공격.*1타 추첨/);
});

test('생성 카드 사용 제외, 턴 종료와 전체 복사 원본 120줄 이상',()=>{
  const g=battle(),u=g.allies[0];
  const breath=g.createCard(u,HEROES[0].generatedCards[0]);
  g.playSpecial(u.id,breath.uid,u.id);
  for(let i=0;i<125;i++)g.note('검증 로그 '+i);
  g.boss.hp=0;g.resolveTurn();
  const lines=g.fullLog().split('\n');
  assert.match(lines[0],/전투 시작/);
  assert.match(g.fullLog(),/숨 고르기.*기본 드로우 집계 제외/);
  assert.match(g.fullLog(),/다음 턴 기본 드로우 예정 0장/);
  assert.match(g.fullLog(),/전투 종료 · 승리/);
  assert.ok(lines.length>125);
});

test('새 저장에서 첫 OMEN만 접근, 캐릭터 미보유 및 고정 편성 진입',()=>{
  const fresh=readProgress(null);
  for(let i=0;i<12;i++)for(const level of difficulties){
    assert.equal(isCleared(fresh,i,level),false);
    assert.equal(isUnlocked(fresh,i,level),i===0&&level==='OMEN');
  }
  assert.equal(fresh.developerUnlock,undefined);
  for(const h of HEROES)assert.equal(isHeroUnlocked(fresh,h.id),false);
  const g=new RaidBattle(()=>.4,{encounter:bosses[0].encounters.OMEN});
  assert.deepEqual(g.allies.map(u=>u.id),['zeta','yvonne','xenia']);
});

test('실제 OMEN 클리어만 캐릭터 해금, 정상 저장과 개발 해금 복원',()=>{
  let p=readProgress({developerUnlock:true});
  for(const id of HEROES.map(h=>h.id))assert.equal(isHeroUnlocked(p,id),false);
  p=recordClear(p,1,'OMEN');
  assert.equal(isHeroUnlocked(p,'whitney'),true);assert.equal(isHeroUnlocked(p,'zeta'),false);
  p=recordClear(p,0,'OMEN');
  for(const hero of HEROES)assert.equal(isHeroUnlocked(p,hero.id),!['ts','skadi','reaper','quixote','pavel','ousia','noctua','montre','lapucelle'].includes(hero.id));
  p=recordClear(p,3,'OMEN');
  for(const id of ['quixote','pavel','ousia'])assert.equal(isHeroUnlocked(p,id),true);
  assert.equal(isHeroUnlocked(p,'ts'),false);
  assert.deepEqual(readProgress(JSON.parse(JSON.stringify(p))),p);
  const normal=readProgress({regularClears:1});
  assert.equal(isHeroUnlocked(normal,'xenia'),true);
  assert.equal(isHeroUnlocked(normal,'whitney'),false);
  assert.equal(isUnlocked(normal,0,'CALAMITY'),true);
  assert.equal(isUnlocked(normal,1,'OMEN'),false);
});

console.log(`V6.8.7 신규 시나리오 ${count}개 통과`);
