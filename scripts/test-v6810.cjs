const assert=require('node:assert/strict');
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js');
const abaddon=require('../.test-dist/abaddon.js').encounters.OMEN;
const eden=require('../.test-dist/raid.js').bosses[1].encounters.OMEN;
const basic={id:'test-strike',name:'검증 공격',type:'ATTACK',power:1,effects:[]};
const guard={...basic,id:'test-defense',type:'GUARD',power:50};
const targetEncounter={name:'검증 표적',maxHp:10000,speed:[1,1],moves:[basic]};
const setup=(id,encounter=targetEncounter)=>{
  const g=new RaidBattle(()=>.999,{partyIds:[id],encounter});
  return [g,g.allies[0],g.boss];
};
const fixtureAbaddon={...abaddon,fixedParty:undefined};
const hero=id=>HEROES.find(h=>h.id===id);
const card=(id)=>structuredClone(HEROES.flatMap(h=>[...h.deck,...h.passives,...(h.generatedCards??[])]).find(c=>c.id===id));
const bossCard=(encounter,id)=>structuredClone(encounter.moves.find(c=>c.id===id));
const events=(g,name,id)=>g.events.filter(e=>e.type===name&&(id===undefined||id===e.cardId));
const hits=(g,id)=>events(g,'HIT',id);
const replenish=(g,id,amount)=>g.setBossResource(id,amount);
const hunger='ABADDON_HUNGER', satiety='ABADDON_SATIETY', frustration='ABADDON_FRUSTRATION';
const arm='WHITNEY_ARM',leg='WHITNEY_LEG';
function setAug(u,key,n){
  delete u.keywords[arm];delete u.keywords[leg];
  u.keywords[key]={potency:n,count:null};
}
function link(g,u,ally,boss){
  const slot=u.slots[0], c=g.createCard(u,ally);
  const intent={id:'test-intent',card:boss,targetId:u.id,targetSlotId:slot.id,speed:1};
  g.boss.intents=[intent];
  assert.equal(g.assignCard(slot.id,c.uid,intent.id).ok,true);
  g.resolveTurn();
}
let count=0;
function test(name,fn){try{fn();count++;}catch(error){console.error(name);throw error;}}

test('실제 합의 포식은 허기 1~5 소모 전 보정과 소모 보정을 한 번 적용',()=>{
  for(let level=1;level<=5;level++){
    const [g,u,b]=setup('zeta',fixtureAbaddon);
    replenish(g,hunger,level);
    const c=bossCard(abaddon,'abaddon-devour');
    link(g,u,basic,c);
    assert.equal(g.kw(b,hunger),1);
    const power=18+Number(level===5);
    assert.equal(events(g,'CLASH')[0].bossPower,power);
    assert.equal(hits(g,c.id)[0].damage,Math.floor(power*(1+(level-1)*.14)+1e-9));
    assert.equal(g.finalPower(b,bossCard(abaddon,'abaddon-cut')),8);
    assert.equal(g.finalPower(b,c),18);
    assert.equal(g.log.filter(l=>l.text.includes('[포식] 합 시작 전 효과 발동')).length,1);
  }
});

test('강화 포식 합 패배도 허기를 소모하고 취약 및 허기 보정을 예약',()=>{
  const [g,u,b]=setup('zeta',fixtureAbaddon);
  replenish(g,hunger,5);replenish(g,frustration,3);
  const c={...bossCard(abaddon,'abaddon-devour'),enhanced:true,power:23};
  link(g,u,{...basic,power:50},c);
  assert.equal(events(g,'CLASH')[0].bossPower,24);
  assert.equal(g.kw(b,hunger),1);
  assert.equal(g.kw(b,frustration),0);
  assert.equal(hits(g,c.id).length,0);
  g.nextTurn();
  assert.deepEqual([g.kw(b,hunger),g.kw(b,'VULNERABLE')],[3,3]);
});

test('일방 공격은 일반·강화 포식의 허기 5를 유지하고 다음 턴 한 장만 재예약',()=>{
  for(const enhanced of [false,true]){
    const [g,u,b]=setup('zeta',fixtureAbaddon);
    replenish(g,hunger,5);replenish(g,frustration,enhanced?3:0);
    u.hp=1;
    const c={...bossCard(abaddon,'abaddon-devour'),enhanced,power:enhanced?23:18};
    g.resolveBoss({...b.intents[0],card:c});
    assert.equal(g.kw(b,hunger),5);
    assert.equal(hits(g,c.id)[0].damage,enhanced?33:26);
    assert.equal(g.kw(b,satiety),10);
    assert.equal(g.kw(b,frustration),enhanced?3:0);
    assert.equal(events(g,'CLASH').length,0);
    assert.match(g.fullLog(),/일방 공격 · 허기 소모 없음/);
    u.hp=u.maxHp;
    g.endTurn();g.startTurn();
    const planned=b.intents.filter(i=>i.card.id===c.id||i.card.id==='abaddon-eat');
    assert.deepEqual(planned.map(i=>[i.card.id,!!i.card.enhanced]),[[c.id,enhanced]]);
  }
});

test('방어 연결은 기존 일방 판정을 유지하며 포식의 허기를 소모하지 않음',()=>{
  const [g,u,b]=setup('zeta',fixtureAbaddon);
  replenish(g,hunger,5);
  link(g,u,guard,bossCard(abaddon,'abaddon-devour'));
  assert.equal(events(g,'CLASH').length,0);
  assert.equal(g.kw(b,hunger),5);
  assert.equal(hits(g,'abaddon-devour')[0].blocked,26);
});

test('에덴의 속박은 사슬 부여 다음 턴의 슬롯 속도에 적용되고 해제 후 기존 속박만 남음',()=>{
  const g=new RaidBattle(()=>.999,{encounter:eden});
  const b=g.boss,u=g.allies[0];
  assert.ok(b.intents.every(slot=>slot.speed===4));
  assert.equal(b.keywords.BIND,undefined);
  delete b.keywords.UNION_ATTACHMENT;
  g.dealAttack(b,u,bossCard(eden,'eden-chain'));
  assert.equal(g.kw(u,'EDEN_CHAIN'),1);
  assert.equal(g.kw(b,'BIND'),0);
  g.reserveKeyword(b,'BIND',1,2);
  g.endTurn();g.startTurn();
  assert.deepEqual(b.keywords.BIND,{potency:5,count:2});
  assert.ok(b.intents.every(slot=>slot.speed===1));
  assert.deepEqual([g.kw(u,'LOCKDOWN'),g.kw(u,'POWER_DOWN')],[1,2]);
  g.runEffects(bossCard(eden,'eden-fury'),'ON_CLASH_LOSE',b,u);
  assert.equal(g.kw(u,'EDEN_CHAIN'),0);
  assert.equal(g.kw(b,'BIND'),5);
  g.endTurn();g.startTurn();
  assert.deepEqual(b.keywords.BIND,{potency:5,count:1});
  g.endTurn();g.startTurn();
  assert.equal(g.kw(b,'BIND'),0);
  assert.ok(b.intents.every(slot=>slot.speed===5));
  assert.equal(g.log.filter(l=>l.text.includes('[합리적 업무 수행] 속박 4 부여')).length,1);
});

function retaliate(g,u,b,kind){
  if(kind==='counter'){delete u.keywords.EVADE;u.evadeSource=null;}
  g.activate(card(kind==='counter'?'whitney-counter':'whitney-stance'),u,b);
  g.dealAttack(b,u,basic);
}

test('휘트니 회피와 반격은 순서에 관계없이 턴당 한 번 공유, 새 턴에 초기화',()=>{
  for(const first of ['counter','evade']){
    const [g,u,b]=setup('whitney');
    setAug(u,arm,5);
    const second=first==='counter'?'evade':'counter';
    const saved=[u.mana,u.hand.length,u.slots.length];
    retaliate(g,u,b,first);retaliate(g,u,b,second);
    assert.equal(hits(g,'whitney-punch').length,Number(first==='counter'));
    assert.equal(hits(g,'whitney-kick').length,Number(first==='evade'));
    assert.equal(g.kw(u,arm),first==='counter'?3:4);
    assert.deepEqual([u.mana,u.hand.length,u.slots.length],saved);
    assert.match(g.fullLog(),/턴당 발동 횟수 소진/);
    g.endTurn();g.startTurn();
    retaliate(g,u,b,second);
    assert.equal(hits(g,'whitney-punch').length,1);
    assert.equal(hits(g,'whitney-kick').length,1);
  }
});

test('부분증강 부족은 휘트니의 턴 발동 기회를 소모하지 않음',()=>{
  const [g,u,b]=setup('whitney');
  setAug(u,leg,2);
  retaliate(g,u,b,'evade');
  assert.equal(hits(g,'whitney-kick').length,0);
  assert.equal(g.kw(u,leg),2);
  assert.match(g.fullLog(),/부분증강 부족/);
  setAug(u,leg,3);
  retaliate(g,u,b,'evade');
  assert.equal(hits(g,'whitney-kick').length,1);
  assert.equal(g.kw(u,leg),2);
});

test('반격 자체 강화는 팔 5만, 부분증강 1 소모 후 패시브 추가 공격',()=>{
  for(const [mode,n,expected] of [[arm,4,2],[arm,5,4],[leg,5,2]]){
    const [g,u,b]=setup('whitney');
    setAug(u,mode,n);
    const c=card('whitney-counter');
    g.apply(u,'ATTACK_UP',{potency:20});
    assert.equal(g.finalPower(u,c),mode===arm&&n===5?14:mode===leg?13:12);
    g.runEffects(c,'ON_HIT',u,b);
    assert.deepEqual(b.keywords.RUPTURE,{potency:expected,count:expected===4?2:1});
    assert.equal(g.kw(u,mode),n-Number(expected===4));
    g.runEffects(c,'AFTER_COUNTER',u,b);
    assert.equal(g.kw(u,mode),n-Number(expected===4)-1);
  }
});

test('유니온의 기본 속도 상한 5, 작은 별 비용·파열과 아주 작은 별 분리',()=>{
  const [g,u,b]=setup('union');
  assert.deepEqual(u.speed,[1,5]);assert.equal(u.slots[0].speed,5);
  const small=card('union-small'),tiny=card('union-tiny'),meteor=card('union-meteor');
  assert.deepEqual([small.power,small.manaCost,tiny.power,tiny.manaCost,meteor.power,meteor.manaCost],[5,1,2,0,13,3]);
  for(const c of [small,tiny,meteor])assert.deepEqual(validateCard(c),[]);
  delete b.keywords.UNION_ATTACHMENT;
  const end=(initial)=>{
    if(initial)b.keywords.RUPTURE={potency:4,count:3};
    const before=b.hp;
    g.dealAttack(u,b,small,{additional:true});
    assert.equal(before-b.hp,initial?9:5);
    assert.deepEqual(b.keywords.RUPTURE,initial?{potency:4,count:3}:{potency:1,count:1});
  };
  end(false);end(true);
  assert.match(g.fullLog(),/최초 부여 기본 위력 1/);
  assert.match(g.fullLog(),/기존 위력 유지/);
});

test('슈팅 스타는 작은 별 실비 지불, 마력 보정 및 애니메이션 비용 반영, 재귀 없음',()=>{
  for(const [keyword,potency,cost] of [[undefined,0,1],['MANA_LEAK',2,3],['MANA_EFFICIENCY',1,0]]){
    const [g,u,b]=setup('union'),start=u.mana;
    if(keyword)g.apply(u,keyword,{potency});
    const {frames}=g.capturePlayback(()=>g.dealAttack(u,b,basic));
    assert.equal(u.mana,start-cost);
    assert.equal(hits(g,'union-small').length,1);
    assert.equal(g.kw(u,'UNION_OBSERVATION'),1);
    assert.equal(frames.find(f=>f.event.type==='ADDITIONAL_READY').event.card.cost,cost);
    assert.match(g.fullLog(),new RegExp('작은 별.*실제 비용 '+cost));
  }
});

test('작은 별 부족 마력은 체력으로 지급하고 사망하면 발동하지 않음',()=>{
  for(const [hp,expected] of [[10,8],[1,0]]){
    const [g,u,b]=setup('union');
    u.hp=hp;u.mana=0;
    g.apply(u,'MANA_LEAK',{potency:2});
    g.dealAttack(u,b,basic);
    assert.equal(u.hp,expected);
    assert.equal(events(g,'HP_COST_PAID','union-small')[0].requested,3);
    assert.equal(hits(g,'union-small').length,Number(expected>0));
  }
});

test('신규 효과 설명과 유니온의 검열 문구가 같은 전투 데이터를 참조',()=>{
  const devour=bossCard(abaddon,'abaddon-devour');
  assert.match(devour.description,/\[합 시작 전\]/);
  assert.doesNotMatch(devour.description,/\[사용 시\]/);
  assert.match(eden.passives.find(p=>p.id==='eden-pattern').description,/존재한다면 속박 4를 얻음/);
  assert.match(card('whitney-follow-up').description,/턴 당 최대 1회/);
  assert.match(card('whitney-counter').description,/수치가 5라면 1 소모/);
  const unstable=hero('union').passives.find(p=>p.id==='union-unstable');
  assert.equal(unstable.flavor.split('\n').length,2);
  assert.match(unstable.flavor,/혈마법은 그 효율이 매우 저열/);
  assert.match(unstable.flavor,/■■■■/);
  assert.doesNotMatch(unstable.description,/혈마법|■■■■/);
});
console.log(`V6.8.10 신규 회귀 시나리오 ${count}개 통과.`);
