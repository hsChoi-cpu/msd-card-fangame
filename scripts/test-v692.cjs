const {deepStrictEqual:eq,ok}=require('node:assert');
const {RaidBattle}=require('../.test-dist/engine.js');
const A=require('../.test-dist/abraxas.js'),{C}=A;
const ts=require('../.test-dist/ts-character.js');
const make=()=>new RaidBattle(()=>.55,{encounter:A.entry.encounters.OMEN});
const move=(type='ATTACK',power=25)=>({id:type,name:type,type,power,manaCost:1,effects:[]});
function mount(g,u,type='ATTACK',power=25){
 const s=u.slots[0];s.speed=20;
 const c=g.createCard(u,move(type,power));ok(g.assignCard(s.id,c.uid).ok);return s;
}
let n=0;
function test(name,f){try{f();n++}catch(e){console.error(name);throw e}}
test('기어 고유 신속, 지향 사격, 예약 횟수',()=>{
 const g=make(),u=g.allies[0];
 u.keywords.TS_GEAR.potency=2;
 u.keywords.HASTE={potency:2,count:1};
 ts.beforeSlots(g,u);eq(u.keywords.HASTE,{potency:5,count:1});
 u.keywords.HASTE={potency:15,count:1};ts.beforeSlots(g,u);eq(u.keywords.HASTE,{potency:18,count:1});
 u.keywords.TS_GEAR.potency=3;u.keywords.HASTE.count=2;
 g.runEffects(u.deck.find(c=>c.id==='ts-aimed')||ts.hero.deck.find(c=>c.id==='ts-aimed'),'ON_HIT',u,g.boss);
 eq(u.keywords.HASTE,{potency:21,count:2});
 delete u.keywords.HASTE;
 g.apply(u,'HASTE',{potency:2,immediate:true});eq(u.keywords.HASTE,{potency:6,count:1});
 g.reserveKeyword(u,'HASTE',2);g.reserveKeyword(u,'HASTE',1);g.activatePending(u);
 eq(u.keywords.HASTE,{potency:15,count:1});
 g.endTurn();ok(!u.keywords.HASTE);
});
test('명시한 횟수만 합산',()=>{
 const g=make(),u=g.allies[0];u.keywords.TS_GEAR.potency=4;
 u.keywords.HASTE={potency:8,count:1};
 for(let i=0;i<2;i++)g.apply(u,'HASTE',{potency:1,immediate:true});
 eq(u.keywords.HASTE,{potency:16,count:1});
 u.keywords.TS_GEAR.potency=3;u.keywords.HASTE.potency=8;
 g.apply(u,'HASTE',{potency:2,count:2,immediate:true});eq(u.keywords.HASTE,{potency:14,count:3});
});
for(const flight of [false,true])for(const stacks of [3,4,10])test('매혹의 춤사위 '+flight+stacks,()=>{
 const g=make(),b=g.boss,[a,r,k]=g.allies,s=mount(g,a),i=b.intents[0];
 i.card=structuredClone(C.charm);i.targetId=k.id;i.targetSlotId=k.slots[0].id;i.speed=5;
 if(!flight)delete b.keywords.FLIGHT;
 for(const [u,potency] of [[a,stacks],[r,2],[k,5]])g.apply(u,'IDEAL',{potency});
 const preview=()=>g.previewPower(b,i.card,k);
 eq(preview(),flight?15:13);ok(g.manualTarget(s.id,i.id).clash);
 eq(preview(),13+2*flight+2*(stacks>=4));s.speed=9;g.resolveLinked(s,i);
 eq(g.allies.map(u=>g.kw(u,'IDEAL')),[stacks-1-Number(stacks>=4),1,4]);
 if(flight)eq(b.hp,624);eq(C.charm.power,13);eq(C.dive.power,14);
});
for(const stacks of [3,4,10])test('일반 카드 패배 '+stacks,()=>{
 const g=make(),u=g.allies[1],s=mount(g,u),i=g.boss.intents[0];i.card=structuredClone(C.dive);
 g.apply(u,'IDEAL',{potency:stacks});ok(g.manualTarget(s.id,i.id).clash);
 g.resolveLinked(s,i);eq(g.kw(u,'IDEAL'),stacks-Number(stacks>=4));
});
for(const type of ['GUARD','EVADE','COUNTER','AREA_ATTACK','MULTI_ATTACK','ATTACK'])test('합 교체 '+type,()=>{
 const g=make(),[a,r,k]=g.allies,[s,t,u]=[mount(g,a,type),mount(g,r),mount(g,k)];
 const [i,j]=g.boss.intents;i.card=move();j.card=move();i.targetSlotId=s.id;
 const assign=(z,x=i)=>g.manualTarget(z.id,x.id);
 ok(assign(s).clash);ok(assign(t,j).clash);t.speed=1;ok(assign(t).ok);eq(t.targetSlotId,i.id);eq(s.targetIntentId,i.id);
 t.speed=20;ok(assign(t,j).clash);ok(assign(t).clash);eq(s.targetIntentId,null);
 eq(s.targetSlotId,['ATTACK','AREA_ATTACK','MULTI_ATTACK'].includes(type)?i.id:undefined);
 ok(s.cardUid);ok(assign(u).clash);ok(assign(t).clash);
 eq(u.targetSlotId,i.id);eq(t.targetIntentId,i.id);eq(t.targetSlotId,undefined);
 eq(g.friendlySlots().filter(z=>z.targetIntentId).length,1);
 ok(!g.manualTarget(u.id,'invalid').ok);eq(u.targetSlotId,i.id);
 eq(g.allies.map(x=>x.usedThisTurn),[0,0,0]);
});
for(const type of ['GUARD','COUNTER','EVADE'])test('수비 직접 지정 '+type,()=>{
 const g=make(),b=g.boss,i=b.intents[0];b.intents=[i];i.card=move(type,1);i.speed=7;
 delete b.keywords.FLIGHT;
 for(const u of g.allies){
   const s=mount(g,u);s.speed=2;ok(g.manualTarget(s.id,i.id).ok);
   eq([s.targetIntentId,s.targetSlotId,s.targetId,s.targetSlotSpeed],[null,i.id,b.id,7]);
 }
 g.resolveTurn();eq(g.events.filter(e=>e.type==='CLASH').length,0);
 eq(g.events.filter(e=>e.type==='COUNTER_TRIGGERED').length,Number(type==='COUNTER'));
 eq(g.allies.map(u=>u.lastTurnUsed),[1,1,1]);
});
test('소비한 수비 슬롯의 확정 속도 보존',()=>{
 const g=make(),u=g.allies[2],s=mount(g,u),b=g.boss,i=b.intents[0];i.speed=5;i.card=C.escape;
 ok(g.manualTarget(s.id,i.id).ok);b.intents=[];
 s.speed=9;g.resolveAlly(s);eq(b.hp,624);
 s.speed=10;g.resolveAlly(s);ok(b.hp<624);
});
test('잔향의 방어 슬롯',()=>{
 const g=make(),d=g.summon(g.boss,A.scent);g.startTurn();
 const s=mount(g,g.allies[0],'ATTACK',2);
 ok(g.manualTarget(s.id,d.intents[0].id).ok);eq(s.targetId,d.id);
 g.resolveAlly(s);eq(d.hp,8);eq(g.kw(g.allies[0],'IDEAL'),1);
});
test('무승부와 일방 공격은 이상향 유지',()=>{
 const g=make(),u=g.allies[1],s=mount(g,u,'ATTACK',14),i=g.boss.intents[0];
 i.card=structuredClone(C.dive);g.apply(u,'IDEAL',{potency:4});
 ok(g.manualTarget(s.id,i.id).clash);g.resolveLinked(s,i);
 eq(g.events.find(e=>e.type==='CLASH').result,'DRAW');eq(g.kw(u,'IDEAL'),4);
 g.aimAtSlot(s.id,i.id);g.resolveAlly(s);eq(g.kw(u,'IDEAL'),4);
});
test('원호 할인 상실 시 초과 예약 거절, 유효한 교체 후 비용 복원',()=>{
 const g=new RaidBattle(()=>.5,{partyIds:['veronica','whitney'],encounter:{name:'표적',maxHp:200,speed:[3,3],moves:[move()]}});
 const [v,w]=g.allies,i=g.boss.intents[0],s=v.slots[0],t=mount(g,w);
 i.targetId=w.id;i.targetSlotId=t.id;
 w.keywords.VERONICA_WARD={potency:1,count:null,sourceId:v.id};
 const c=g.createCard(v,{...move('GUARD',22),id:'veronica-support',manaCost:3});
 ok(g.assignCard(s.id,c.uid).ok);ok(g.manualTarget(s.id,i.id).clash);eq(g.totalPlannedMana(v),2);
 v.mana=2;ok(!g.manualTarget(t.id,i.id).ok);eq(s.targetIntentId,i.id);eq(t.targetIntentId,null);
 v.mana=3;ok(g.manualTarget(t.id,i.id).clash);eq(g.totalPlannedMana(v),3);eq(s.targetIntentId,null);
});
test('합 불가 공격과 수비 카드의 기존 합 보호',()=>{
 const g=make(),i=g.boss.intents[0],a=mount(g,g.allies[0]),r=mount(g,g.allies[1]),k=mount(g,g.allies[2],'GUARD');
 i.card=move();i.targetSlotId=a.id;
 ok(g.manualTarget(a.id,i.id).clash);g.cardForSlot(r).unclashable=true;
 ok(g.manualTarget(r.id,i.id).ok);eq(r.targetSlotId,i.id);
 k.speed=1;ok(!g.manualTarget(k.id,i.id).ok);eq(a.targetIntentId,i.id);
});
test('매혹 승리 후 3에서 4로 상승해도 이미 정한 합 보너스 유지',()=>{
 const g=make(),b=g.boss,u=g.allies[1],s=mount(g,u,'ATTACK',1),i=b.intents[0];
 g.allies.forEach(x=>g.apply(x,'IDEAL',{potency:3}));
 i.card=structuredClone(C.charm);ok(g.manualTarget(s.id,i.id).clash);
 g.resolveLinked(s,i);eq(g.events.find(e=>e.type==='CLASH').bossPower,15);
 eq(g.events.filter(e=>e.type==='HIT').map(e=>e.damage),[16,16,16]);
});
console.log('V6.9.2',n,'시나리오 통과');
