const assert=require('node:assert/strict');
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js');
require('../.test-dist/abaddon.js');
const campaign=require('../.test-dist/raid.js');
const definition=HEROES.find(hero=>hero.id==='ts');
const [GEAR,AMMO]=['TS_GEAR','TS_AMMO'];
const template=name=>definition.deck.find(card=>card.id==='ts-'+name);
const card=name=>structuredClone(template(name));
const attack={id:'test-attack',name:'시험 공격',type:'ATTACK',power:1,effects:[]};
const encounter={name:'시험 표적',maxHp:10000,speed:[1,1],moves:[attack]};
function battle(random=.4){
  const b=new RaidBattle(()=>random,{partyIds:['ts'],encounter});
  return {b,u:b.allies[0],target:b.boss};
}
function setGear(u,level){u.keywords[GEAR].potency=level;u.speed=[level*5,level*5+3];}
function setAmmo(u,count){u.keywords[AMMO].potency=count;}
const events=(b,type,cardId)=>b.events.filter(ev=>ev.type===type&&(!cardId||ev.cardId===cardId));
const queued=(u,id)=>u.pending.filter(effect=>effect.id===id).reduce((total,effect)=>total+effect.potency,0);
function play(b,u,target,c,speed=0){b.activate(c,u,target,false,speed);return b.dealAttack(u,target,c);}
let count=0;
function test(name,fn){try{fn();count++;}catch(error){console.error(name);throw error;}}

test('티에스 기본 능력치, 고정 덱, 패시브, 보유 상태, 전투 재시작',()=>{
  const {b,u}=battle();
  assert.deepEqual([u.maxHp,u.maxMana,u.manaRegen,u.speed,u.hand.length],[110,27,3,[5,8],3]);
  assert.deepEqual(u.passives.map(p=>p.name),['가속','피스메이커(Peacemaker)','자기 혐오']);
  const counts={aimed:3,rapid:2,barrage:1,headshot:1,piercing:1,maneuver:2};
  for(const [name,quantity] of Object.entries(counts)){
    assert.equal(definition.deck.filter(c=>c.id===template(name).id).length,quantity);
    assert.deepEqual(validateCard(template(name)),[]);
  }
  assert.equal(definition.deck.length,10);
  assert.deepEqual([b.kw(u,GEAR),b.kw(u,AMMO)],[1,6]);
  for(const p of [campaign.readProgress(null),campaign.readProgress({developerUnlock:true})])assert.equal(campaign.isHeroUnlocked(p,'ts'),false);
  setGear(u,4);setAmmo(u,1);
  b.reset();
  assert.deepEqual([b.kw(b.allies[0],GEAR),b.kw(b.allies[0],AMMO)],[1,6]);
});

test('기어 단계별 문턱을 넘으면 여러 슬롯이 있어도 1단계 상승, 확정 속도 유지',()=>{
  for(const [level,threshold,intrinsic] of [[1,10,0],[2,20,3],[3,35,6],[4,45,9]]){
    const {b,u}=battle();
    setGear(u,level);
    b.rng=()=>0;
    const base=level*5;
    b.apply(u,'HASTE',{potency:threshold-base-intrinsic,immediate:true,unscaledHaste:true});
    b.startTurn();
    assert.equal(b.kw(u,GEAR),level+1);
    assert.deepEqual(u.slots.map(s=>s.speed),[threshold,threshold]);
    assert.deepEqual(u.speed,[base+5,base+8]);
    const expected=level===4?99:u.keywords.HASTE.count;
    assert.equal(u.keywords.HASTE.count,expected);
    assert.equal(b.speedFor(u),(base+5)+b.kw(u,'HASTE'));
    if(level===4){
      b.endTurn();b.startTurn();
      assert.equal(u.keywords.HASTE.count,99);
      assert.equal(b.log.filter(entry=>entry.text.includes('최초 기어 5 도달')).length,1);
    }
  }
});

test('기어 3 신속 즉시·예약 배수와 자체 6 획득, 위력 및 횟수 상한',()=>{
  const {b,u}=battle();
  b.apply(u,'HASTE',{potency:2,count:2});
  setGear(u,3);
  assert.equal(queued(u,'HASTE'),2);
  b.activatePending(u);
  assert.deepEqual(u.keywords.HASTE,{potency:6,count:2});
  b.apply(u,'HASTE',{potency:2,count:2,immediate:true});
  assert.deepEqual(u.keywords.HASTE,{potency:12,count:4});
  b.startTurn();
  assert.equal(b.kw(u,'HASTE'),18);
  assert.match(b.fullLog(),/신속 \+6 · 배수 제외/);
  b.apply(u,'HASTE',{potency:80,count:120,immediate:true});
  assert.deepEqual(u.keywords.HASTE,{potency:99,count:99});
});

test('외부 효과로 자원 임의 수정 불가, 탄환 0 표시용 데이터 유지',()=>{
  const {b,u}=battle();
  setAmmo(u,0);
  b.apply(u,AMMO,{potency:3});b.modifyKeyword(u,GEAR,{potency:-1});b.reserveKeyword(u,AMMO,4);
  b.endTurn();
  assert.equal(b.kw(u,GEAR),1);
  assert.equal(b.displayKeywords(u)[AMMO].potency,0);
  assert.equal(queued(u,AMMO),0);
});

test('지향 사격 위력 상한, 탄환 1 소모, 화상과 즉시 배수 신속',()=>{
  const {b,u,target}=battle();
  setGear(u,4);
  b.apply(u,'HASTE',{potency:7,immediate:true,unscaledHaste:true});
  const c=card('aimed');
  assert.equal(b.previewPower(u,c,target),17);
  play(b,u,target,c);
  assert.equal(b.kw(u,AMMO),5);
  assert.equal(b.kw(u,'BURN'),1);
  assert.equal(b.kw(target,'BURN'),2);
  assert.equal(b.kw(u,'HASTE'),11);
});

test('속사는 탄환을 한 번 소비하고 1타의 조건은 장착 슬롯 속도만 검사',()=>{
  for(const speed of [14,15]){
    const {b,u,target}=battle();
    setGear(u,5);setAmmo(u,3);
    b.apply(u,'HASTE',{potency:14,immediate:true,unscaledHaste:true});
    const c=card('rapid');
    u.slots[0].speed=100;
    play(b,u,target,c,speed);
    assert.equal(b.kw(u,AMMO),1);
    assert.equal(events(b,'TS_AMMO_SPENT',c.id).length,1);
    assert.deepEqual(events(b,'HIT',c.id).map(e=>e.power),[14,14]);
    assert.equal(queued(u,'HASTE'),1);
    assert.deepEqual([b.kw(u,'BURN'),u.keywords.BURN.count],[3,2]);
    assert.equal(queued(target,'VULNERABLE'),speed===15?2:1);
    assert.equal(queued(target,'BURN'),speed===15?2:0);
    b.activatePending(target);
    assert.deepEqual(target.keywords.BURN,{potency:speed===15?3:1,count:1});
  }
});

test('속사 예약 화상은 기존 화상이 사라졌어도 다음 턴에 발동 가능',()=>{
  const {b,u,target}=battle();
  play(b,u,target,card('rapid'),20);
  b.endTurn();
  assert.equal(b.kw(target,'BURN'),0);
  b.startTurn();
  assert.deepEqual(target.keywords.BURN,{potency:2,count:1});
});

test('고갈 즉시 재장전, 마력 부족 시 실패, 충분한 실제 회복 후 한 번만 재시도',()=>{
  for(const startingMana of [4,10]){
    const {b,u,target}=battle();
    setAmmo(u,1);u.mana=startingMana;
    play(b,u,target,card('aimed'));
    if(startingMana===4){
      assert.equal(b.kw(u,AMMO),0);
      assert.equal(u.mana,4);
      assert.equal(b.restoreMana(u,1),1);
      assert.equal(b.kw(u,AMMO),0);
      assert.equal(b.restoreMana(u,2),2);
      assert.equal(u.mana,1);
    }else assert.equal(u.mana,4);
    assert.equal(b.kw(u,AMMO),6);
    assert.deepEqual(events(b,'TS_RELOADED').map(e=>e.cost),[6]);
  }
});

test('탄환 부족은 장착 제한에 적용하고 이미 장착한 슬롯의 합 승리는 유지',()=>{
  const {b,u,target}=battle();
  b.startTurn();
  const one=b.createCard(u,template('aimed')), two=b.createCard(u,template('rapid'));
  const [first,second]=u.slots;
  first.speed=20;second.speed=10;
  const intent={id:'incoming',speed:2,card:attack,targetId:u.id,targetSlotId:second.id};
  target.intents=[intent];
  setAmmo(u,1);
  assert.match(b.assignCard(second.id,two.uid,intent.id).reason,/탄환 부족/);
  setAmmo(u,2);u.mana=5;
  assert.equal(b.assignCard(first.id,one.uid).ok,true);
  assert.equal(b.assignCard(second.id,two.uid,intent.id).ok,true);
  b.resolveTurn();
  assert.ok(b.log.some(e=>e.text.includes('[속사]')&&e.text.includes('공격 취소')));
  assert.ok(events(b,'CLASH').some(e=>e.winner==='ALLY'||e.result==='ALLY')||b.log.some(e=>e.text.includes('합 결과')&&e.text.includes('티에스')));
  assert.equal(events(b,'HIT',two.id).length,0);
  assert.equal(events(b,'TS_AMMO_SPENT',two.id).length,0);
  assert.equal(b.kw(u,AMMO),1);
});

test('난사 1~6타 위력 분할 및 실제 슬롯 속도 배율, 소비당 1발',()=>{
  const expected=[[25],[13,13],[9,9,9],[7,7,7,7],[5,5,6,6,6],[4,4,5,5,5,5]];
  for(let ammo=1;ammo<=6;ammo++){
    const {b,u,target}=battle();
    b.apply(u,'HASTE',{potency:16,immediate:true});
    setAmmo(u,ammo);
    const c=card('barrage');
    assert.equal(b.cardHitCount(u,c),ammo);
    assert.equal(b.previewPower(u,c,target),24+Math.min(ammo,4));
    play(b,u,target,c,35);
    assert.equal(b.cardHitCount(u,c),ammo);
    const hits=events(b,'HIT',c.id);
    assert.deepEqual(hits.map(e=>e.power),expected[ammo-1]);
    assert.deepEqual(hits.map(e=>e.damage),expected[ammo-1].map(power=>Math.floor(power*1.35+1e-9)));
    assert.deepEqual(events(b,'TS_AMMO_SPENT',c.id).map(e=>e.cost),Array(ammo).fill(1));
    assert.deepEqual(events(b,'TS_RELOADED').map(e=>e.cost),[6]);
    assert.equal(b.kw(u,AMMO),6);
    assert.equal(queued(u,'HASTE'),2);
  }
});

test('난사 재장전은 적 처치 시 부족한 만큼만 소비하고 공격 종료 시 추가 마력 0',()=>{
  const {b,u,target}=battle();
  target.hp=1;setAmmo(u,3);
  const c=card('barrage');
  play(b,u,target,c);
  assert.equal(events(b,'HIT',c.id).length,1);
  assert.equal(events(b,'TS_AMMO_SPENT',c.id).length,1);
  assert.deepEqual(events(b,'TS_RELOADED').map(e=>e.cost),[4]);
  assert.equal(u.mana,23);
  assert.equal(queued(u,'HASTE'),2);
  assert.match(b.fullLog(),/공격 종료 · 성공 · 탄환 6 → 6 · 필요 및 소비 마력 0/);
});

test('난사 타격이 가호로 무효화되어도 탄환 소비, 기어 자해는 적중 시만',()=>{
  const {b,u,target}=battle();
  setGear(u,5);setAmmo(u,3);
  b.apply(target,'BLESSING',{potency:1});
  b.apply(u,'SHIELD',{potency:1});
  b.apply(u,'PROTECTION',{potency:9});b.apply(u,'VULNERABLE',{potency:9});
  play(b,u,target,card('barrage'),60);
  const recoil=events(b,'EFFECT_DAMAGE').filter(e=>e.label==='난사 · 적중 자해');
  assert.deepEqual([events(b,'TS_AMMO_SPENT').length,events(b,'HIT_NEGATED').length],[3,1]);
  assert.deepEqual(recoil.map(({damage,blocked,hpDamage})=>[damage,blocked,hpDamage]),[[1,1,0],[1,0,1]]);
  assert.equal(u.hp,109);
  assert.equal(events(b,'HIT','ts-barrage')[0].damage,Math.floor(4*1.8+1e-9));
  assert.doesNotMatch(b.fullLog(),/50% 판정/);
});

test('난사 자해 사망 이후 남은 타격은 취소',()=>{
  const {b,u,target}=battle();
  setGear(u,5);u.hp=1;
  play(b,u,target,card('barrage'));
  assert.equal(u.hp,0);
  assert.equal(events(b,'TS_AMMO_SPENT').length,1);
});

test('헤드샷은 17.5% 보정과 파열 및 취약 예약',()=>{
  const {b,u,target}=battle();
  b.apply(u,'HASTE',{potency:11,immediate:true});
  play(b,u,target,card('headshot'),35);
  const [hit]=events(b,'HIT','ts-headshot');
  assert.deepEqual([hit.power,hit.damage],[24,28]);
  assert.equal(b.kw(target,'RUPTURE'),5);
  assert.equal(queued(target,'VULNERABLE'),1);
});

test('관통탄은 보호만 무시하고 취약과 보호막은 적용',()=>{
  const {b,u,target}=battle();
  setGear(u,3);
  b.apply(target,'PROTECTION',{potency:8});
  b.apply(target,'VULNERABLE',{potency:2});
  b.apply(target,'SHIELD',{potency:4});
  play(b,u,target,card('piercing'));
  const [hit]=events(b,'HIT','ts-piercing');
  assert.deepEqual([hit.power,hit.damage,hit.blocked],[18,21,4]);
  assert.equal(b.kw(target,'PROTECTION'),8);
  assert.equal(queued(target,'VULNERABLE'),3);
  assert.equal(queued(u,'HASTE'),1);
});

test('회피 기동 개별 사용당 3회 상한, 이후에도 회피 성공, 화상과 신속 예약 유지',()=>{
  const {b,u,target}=battle();
  setGear(u,4);
  for(let i=1;i<=2;i++){
    b.activate(card('maneuver'),u,target,false,20);
    for(let j=0;j<5;j++)assert.equal(b.evade(u,3,target),true);
    assert.deepEqual([queued(u,'HASTE'),queued(u,'DAMAGE_UP')],[5*i,3*i]);
    assert.deepEqual([b.kw(u,'BURN'),u.keywords.BURN.count],[5*i,3*i]);
  }
  assert.equal(b.kw(u,AMMO),6);
});

test('자기 혐오 확률 판정은 첫 턴에도 한 번, 성공 시 두 디버프 동시 부여',()=>{
  for(const probability of [.29,.30]){
    const {b,u}=battle(probability);
    const expected=probability<.3?1:0;
    assert.deepEqual([b.kw(u,'DAMAGE_DOWN'),b.kw(u,'DEFENSE_DOWN')],[expected,expected]);
    assert.equal(b.log.filter(e=>e.text.includes('턴 시작 30%')).length,1);
  }
});

test('화상 부여 또는 보호막으로 막힌 피해는 미발동, 강제 화상 체력 피해 시 현재 화상 위력만 변경',()=>{
  const {b,u}=battle();
  b.rng=()=>.49;
  b.apply(u,'BURN',{potency:3,count:3});
  assert.doesNotMatch(b.fullLog(),/50% 판정/);
  b.apply(u,'SHIELD',{potency:3});
  b.triggerBurn(u);
  assert.equal(b.kw(u,'BURN'),3);
  assert.doesNotMatch(b.fullLog(),/50% 판정/);
  b.triggerBurn(u,true);
  assert.equal(u.hp,107);
  assert.deepEqual(u.keywords.BURN,{potency:4,count:2});
});

test('기어 5 턴 종료 자해는 신속의 절반 버림, 보호막·보호·취약을 무시',()=>{
  const {b,u}=battle();
  setGear(u,5);
  b.apply(u,'HASTE',{potency:35,immediate:true,unscaledHaste:true});
  b.apply(u,'PROTECTION',{potency:20});b.apply(u,'VULNERABLE',{potency:10});
  b.apply(u,'SHIELD',{potency:90});
  b.endTurn();
  const recoil=events(b,'EFFECT_DAMAGE').find(e=>e.label==='기어 5 · 턴 종료');
  assert.deepEqual([recoil.damage,recoil.blocked,recoil.hpDamage,u.hp],[17,0,17,93]);
  assert.doesNotMatch(b.fullLog(),/50% 판정/);
});

test('붉은 사슬은 티에스 자원과 패시브를 봉인하며 저장한 수치를 지우지 않음',()=>{
  const {b,u}=battle();
  setGear(u,5);setAmmo(u,0);
  u.keywords.EDEN_CHAIN={potency:1,count:null,sourceId:'boss'};
  assert.ok(u.passives.every(p=>b.passiveSealed(u,p)));
  assert.deepEqual([b.kw(u,GEAR),b.kw(u,AMMO),b.displayKeywords(u)[GEAR].potency],[0,0,5]);
  b.rng=()=>0;
  b.apply(u,'HASTE',{potency:4,immediate:true});
  b.apply(u,'BURN',{potency:2,count:2});
  assert.equal(b.kw(u,'HASTE'),4);
  assert.equal(b.speedFor(u),9);
  u.mana=4;b.restoreMana(u,3);
  b.endTurn();b.startTurn();
  assert.equal(u.hp,108);
  assert.equal(u.keywords[AMMO].potency,0);
  assert.equal(b.log.filter(e=>e.text.includes('턴 시작 30%')).length,1);
  delete u.keywords.EDEN_CHAIN;
  assert.equal(b.kw(u,GEAR),5);
  assert.equal(b.speedFor(u),25);
});
console.log(`V6.8.8 티에스 전투 테스트 ${count}개 통과.`);
