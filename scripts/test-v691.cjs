const assert=require('node:assert/strict'),eq=assert.deepEqual,ok=assert.ok;
const {RaidBattle,SPIRITS}=require('../.test-dist/engine.js');
const A=require('../.test-dist/abraxas.js'),{C}=A;
const raid=require('../.test-dist/raid.js'),encounter=raid.bosses[2].encounters.OMEN;
const make=(rng=()=>.45)=>new RaidBattle(rng,{encounter});
const atk={id:'test',name:'테스트',type:'ATTACK',power:8,effects:[{trigger:'ON_HIT',target:'TARGET',action:'APPLY_KEYWORD',keyword:'BLEED',potency:1}]};
const ideal=(g,u,n)=>g.apply(u,'IDEAL',{potency:n});
const pending=(u,k)=>u.pending.filter(p=>p.id===k).length;
let count=0;
function test(name,run){try{run();count++}catch(error){console.error(name);throw error}}
test('편성과 해금',()=>{
 const g=make();eq(g.allies.map(u=>u.id),['ts','reaper','skadi']);eq(g.boss.hp,624);
 assert.throws(()=>new RaidBattle(()=>.5,{partyIds:['ts'],encounter}));
 eq(Object.keys(raid.bosses[2].encounters),['OMEN','CALAMITY']);
 const p=raid.readProgress({regularClears:4});ok(raid.isUnlocked(p,2,'OMEN'));
 for(const id of encounter.fixedParty){ok(!raid.isHeroUnlocked(p,id));ok(raid.isHeroUnlocked(raid.recordClear(p,2,'OMEN'),id));}
});
test('비행 조건과 신속',()=>{
 const g=make();g.apply(g.boss,'HASTE',{potency:1,immediate:true});
 A.plan(g,[2,7]);eq(g.kw(g.boss,'FLIGHT'),0);
 A.plan(g,[3,4]);eq(g.kw(g.boss,'FLIGHT'),1);eq(g.kw(g.boss,'DEFENSE_UP'),2);
 g.endTurn();eq(g.kw(g.boss,'FLIGHT'),0);
});
for(const speed of [8,9])for(const type of ['ATTACK','MULTI_ATTACK','AREA_ATTACK','COUNTER'])test(type+' 속도 '+speed,()=>{
 const g=make(),b=g.boss,a=g.allies[2],s=a.slots[0],i=b.intents[1];
 g.apply(b,'RUPTURE',{potency:2,count:3});g.apply(b,'SHIELD',{potency:100});
 const c=g.createCard(a,{...atk,type,hitCount:type==='MULTI_ATTACK'?2:1});s.speed=speed;i.speed=4;
 b.intents[0].speed=2;b.intents[2].speed=7;s.cardUid=c.uid;s.targetSlotId=i.id;
 g.dealAttack(a,b,c);
 const n=speed===8&&['ATTACK','MULTI_ATTACK'].includes(type)?0:c.hitCount;
 eq(pending(b,'BIND'),n);eq(g.kw(b,'BLEED'),n);eq(b.keywords.RUPTURE.count,3-n);eq(b.hp,624);
});
test('저격 자세와 회피 우선순위',()=>{
 const g=make(),b=g.boss,u=g.allies[2],s=u.slots[0],i=b.intents[0];
 g.activate(C.escape,b,u);g.dealAttack(u,b,atk);eq(g.kw(u,'IDEAL'),1);eq(pending(b,'HASTE'),1);
 g.dealAttack(u,b,atk);g.dealAttack(u,b,atk);eq(g.kw(u,'IDEAL'),1);eq(pending(b,'HASTE'),2);
 ok(g.playSpecial(u.id,u.hand.find(c=>c.id==='skadi-ready').uid,'boss').ok);
 const c=g.createCard(u,atk);ok(g.assignCard(s.id,c.uid).ok);ok(g.aimAtSlot(s.id,i.id));
 s.speed=i.speed+4;g.dealAttack(u,b,c);eq(b.hp,624);s.speed++;g.dealAttack(u,b,c);ok(b.hp<624);ok(g.kw(b,'EVADE'));
});
test('춤사위 합 승리와 패배',()=>{
 for(const won of [true,false]){
  const g=make(),u=g.allies[1],s=u.slots[0],i=g.boss.intents[0];i.card=structuredClone(C.charm);i.speed=4;s.speed=9;
  for(const a of g.allies)ideal(g,a,4);
  const c=g.createCard(u,{...atk,power:won?3:30});ok(g.assignCard(s.id,c.uid,i.id).ok);
  eq(g.finalPower(g.boss,i.card,0,u),17);
  g.resolveLinked(s,i);eq(A.state(g).pending,+won);
  eq(g.kw(u,'IDEAL'),won?6:2);
 }
});
test('단계별 이상향과 상한',()=>{
 const rows=[[0,0,0,0,0],[0,0,0,0,0],[1,0,0,0,0],[1,0,0,0,0],[1,1,0,0,0],[2,1,0,0,0],[2,1,0,0,0],[2,2,1,0,0],[2,2,2,1,0],[2,2,2,1,0],[3,2,2,1,1]];
 for(const [n,expected] of rows.entries()){
  const g=make(),a=g.allies[1];ideal(g,a,n===10?99:n);g.endTurn();g.startTurn();eq(g.kw(a,'IDEAL'),n);
  eq(['BIND','ATTACK_DOWN','BURN','BLEED','PARALYSIS'].map(k=>g.kw(a,k)),expected);
  g.modifyKeyword(a,'IDEAL',{potency:-20});ok(!a.keywords.IDEAL);
 }
});
test('광역 한 번 부여와 개별 피해',()=>{
 const g=make(),u=g.boss;
 for(let n=0;n<5;n++)g.activate(C.charm,u,g.allies[0]);
 eq(g.allies.map(a=>g.kw(a,'IDEAL')),[1,1,1]);
 ideal(g,g.allies[1],9);g.dealAttack(u,g.allies[0],C.charm);
 eq(g.events.filter(e=>e.type==='HIT').map(e=>e.damage),[15,18,15]);
});
test('확정 추첨 분포와 제한',()=>{
 const g=make(),tot={};
 for(let i=0;i<100;i++){
  g.rng=()=>i/100;
  const one=A.plan(g,[3])[0].name;tot[one]=(tot[one]||0)+1;
  const pool=A.plan(g,[2,3,4,5,6,7]);ok(pool.some(c=>c.name.includes('춤사위')));
  for(const card of [C.charm,C.guard,C.dive])ok(pool.filter(c=>c===card).length<=1);
  ok(!pool.some(c=>[C.escape,C.crouch,C.scatter].includes(c)));
 }
 eq(tot,{'우아한 춤사위':50,'날렵한 춤사위':30,'매혹의 춤사위':20});
});
test('특수 패턴, 기존 개체, 예약, 강제 비행과 회복',()=>{
 const g=make(),b=g.boss,u=g.summon(b,A.scent);u.hp=6;b.hp=188;g.endTurn();ok(!A.state(g).used);
 g.startTurn();b.hp=187;g.runEffects(C.swift,'ON_CLASH_WIN',b,g.allies[1]);g.endTurn();eq(A.state(g).pending,2);
 g.apply(b,'LOCKDOWN',{potency:1});g.startTurn();eq(g.summons.length,3);ok(g.summons.every(x=>x.intents.length===1));eq(u.hp,21);eq(g.summons.map(x=>x.maxHp),[25,25,25]);
 eq(g.kw(b,'FLIGHT'),1);ok(b.intents.every(i=>i.speed===1&&i.card.id===C.crouch.id));
 eq(A.mitigation(g,b),.5);const n=b.intents.length;b.intents=[];g.endTurn();eq(b.hp,187+6*n);eq(A.mitigation(g,b),0);
 g.apply(b,'LOCKDOWN',{potency:1});g.startTurn();eq(g.kw(b,'FLIGHT'),0);ok(g.summons.every(a=>a.intents[0].card.id===C.spread.id));
 for(const x of g.summons)g.dealEffectDamage(g.allies[0],x,100);
 ok(!A.state(g).locked);ok(b.intents.every(i=>i.card.id===C.crouch.id));b.hp=50;g.endTurn();g.startTurn();
 eq(g.summons.length,0);ok(b.intents.some(i=>i.card.name.includes('춤사위')));
});
test('잔향 사망, 보호막과 처치자',()=>{
 const g=make(),a=g.allies[2],v=g.summon(g.boss,A.scent);
 g.apply(v,'SHIELD',{potency:10});ideal(g,a,3);g.dealAttack(a,v,atk);eq(g.kw(a,'IDEAL'),4);eq(v.hp,10);
 g.dealAttack(a,v,{...atk,power:20});eq(g.kw(a,'IDEAL'),2);eq(v.hp,0);
 const w=g.summon(g.boss,A.scent);g.apply(w,'BURN',{potency:12,sourceId:a.id});g.triggerBurn(w);eq(g.kw(a,'IDEAL'),0);
});
test('소환 제한과 잔향별 턴 종료, 보스 사망',()=>{
 const g=make(),b=g.boss;
 for(let j=0;j<5;j++)g.runEffects(C.swift,'ON_CLASH_WIN',b,g.allies[0]);
 eq(A.state(g).pending,3);ok(!g.canSummon(b,A.scent));g.endTurn();g.startTurn();g.endTurn();eq(g.kw(g.allies[1],'IDEAL'),3);
 g.dealEffectDamage(g.allies[0],b,9999);g.resolveTurn();eq(g.status,'WON');
});
test('날개 막기 조건별 독립적인 횟수',()=>{
 const g=make(),b=g.boss;b.intents=[{card:C.guard}];delete b.keywords.FLIGHT;
 A.hit(g,g.allies[0],b);b.hp=245;A.hit(g,g.allies[0],b);A.hit(g,g.allies[0],b);
 eq(pending(b,'BIND'),1);eq(g.kw(g.allies[1],'IDEAL'),1);
});
console.log('V6.9.1 전투 시나리오 '+count+'개 통과');
