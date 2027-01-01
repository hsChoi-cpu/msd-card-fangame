const {deepStrictEqual:eq,ok}=require('node:assert');
const {RaidBattle,TRAINING_ENCOUNTER,HEROES,PASSIVES,validateCard}=require('../.test-dist/engine.js');
const L=require('../.test-dist/lapucelle.js'),{cards:C}=L;
let n=0;
function test(name,f){try{f();n++}catch(e){console.error('✗ '+name);throw e}}
const make=({rng=()=>.99,ids=['lapucelle','zeta'],hp=5000,difficulty}={})=>{
 const g=new RaidBattle(rng,{partyIds:ids,difficulty,encounter:{...TRAINING_ENCOUNTER,maxHp:hp}});
 const u=g.getUnit('lapucelle');for(const a of g.allies)a.keywords={};g.boss.keywords={};return {g,u,b:g.boss,z:g.getUnit('zeta')};
};
const kw=(u,k)=>[u.keywords[k]?.potency??0,u.keywords[k]?.count??0];
const due=(u,k)=>u.pending.filter(p=>p.id===k).reduce((s,p)=>s+(p.potency??0),0);
const hit=(x,card,target=x.b)=>{const c=x.g.createCard(x.u,card);x.g.activate(c,x.u,target);x.g.dealAttack(x.u,target,c);return x.g.events.filter(e=>e.type==='HIT'&&e.attackerId==='lapucelle').at(-1)};
const clash=(x,card,power)=>{
 const {g,u}=x,c=g.createCard(u,card);u.mana=37;
 x.b.intents=[{id:'i',ownerId:'boss',speed:3,targetId:u.id,targetSlotId:u.slots[0].id,card:{id:'m',name:'모의',type:'ATTACK',power,effects:[]}}];
 const r=g.assignCard(u.slots[0].id,c.uid,'i');ok(r.ok,r.reason);g.resolveTurn();return c;
};
const event=(x,t)=>x.g.events.filter(e=>e.type===t);
const fell=(x,hp=40)=>{x.g.forceDeath(x.z,'시험');x.u.hp=hp;x.g.emit('시험')};
const saint=(o={})=>{const x=make({difficulty:'CALAMITY',...o});fell(x);ok(x.u.saint);return x};

test('능력치, 덱, 카드 수치, 숨겨진 패시브와 카드는 목록에 드러나지 않음',()=>{
 const h=HEROES.find(x=>x.id==='lapucelle');
 eq([h.maxHp,h.maxMana,h.manaRegen,h.recoverAtEnd,h.speed],[143,37,4,true,[3,7]]);
 const count={};for(const c of h.deck)count[c.name]=(count[c.name]??0)+1;
 eq(count,{'칼등치기':3,'무장해제':2,'흘려내기':2,'맞대응':1,'치유해드릴게요!':1,'구원의 손길':1});
 eq(Object.values(C).map(c=>[c.type,c.power,c.manaCost]),[['ATTACK',15,1],['ATTACK',16,1],['EVADE',15,1],['COUNTER',14,2],['SPECIAL',0,2],['SPECIAL',0,3],['AREA_ATTACK',20,5]]);
 for(const c of [...Object.values(C),...h.passives,L.saint])eq(validateCard(c),[]);
 eq(PASSIVES.lapucelle.map(p=>p.name),['치유의 빛','화합의 가능성','긴급 치유','누구도 포기하지 않을게요','■■-潛蕾']);
 eq(PASSIVES.lapucelle[4].description,'???');ok(!h.generatedCards);
});
test('전투 시작: 모든 아군 재생 3이 1턴 시작에 한 번 작동해 2가 남음',()=>{
 const g=new RaidBattle(()=>.99,{partyIds:['lapucelle','zeta']});
 eq(g.allies.map(a=>kw(a,'REGEN')[0]),[2,2]);
});
test('모든 카드 위력 +2, 특수 카드는 제외, 붉은 사슬이면 사라짐',()=>{
 const {g,u}=make(),p=c=>g.finalPower(u,g.createCard(u,c));
 eq([C.flat,C.disarm,C.parry,C.answer].map(p),[17,18,17,16]);
 u.keywords.EDEN_CHAIN={potency:1,count:null};eq([C.flat,C.answer].map(p),[15,14]);eq(L.damage(u,g.boss),0);
});
test('피해 감소 40%, 절반 미만이면 합산 60%',()=>{
 const x=make();eq(hit(x,C.flat).damage,Math.floor(17*.6));
 x.b.hp=2500;eq(hit(x,C.disarm).damage,Math.floor(18*.6));
 x.b.hp=2499;x.b.keywords={};eq(hit(x,C.disarm).damage,Math.floor(18*.4));
});
test('합 승리: 위력 -5는 그 공격에만, 모든 아군 재생 1, 칼등치기는 다른 아군 1명에게 재생 1',()=>{
 const x=make(),c=clash(x,C.flat,5);
 const e=event(x,'HIT')[0];eq([e.power,e.damage],[12,7]);eq(c.power,15);
 eq([kw(x.u,'REGEN')[0],kw(x.z,'REGEN')[0]],[1,2]);
 const y=make();y.b.intents=[];eq(hit(y,C.flat).power,17);
});
test('적중: 칼등치기 2씩, 치유의 빛은 비율이 가장 낮은 아군 3, 무장해제 예약',()=>{
 const x=make();x.u.hp=100;x.z.hp=60;hit(x,C.flat);eq([x.u.hp,x.z.hp],[102,65]);eq(kw(x.u,'BREATH'),[1,1]);
 x.u.hp=80;x.z.hp=90;hit(x,C.disarm);eq([x.u.hp,x.z.hp],[83,90]);
 eq([kw(x.b,'BLEED'),due(x.b,'ATTACK_DOWN'),due(x.u,'HASTE')],[[1,1],2,1]);
});
test('긴급 치유: 50% 미만 +20%, 25% 미만은 대신 +60%, 경계값은 적용 안 함, 재생은 그대로',()=>{
 const gain=hp=>{const x=make();x.z.hp=hp;x.z.maxHp=100;const c=x.g.createCard(x.u,C.rescue);ok(x.g.playSpecial('lapucelle',c.uid,'lapucelle').ok);eq(kw(x.z,'REGEN')[0],2);eq(x.u.hp,143);return x.z.hp-hp};
 eq([51,50,49,25,24].map(gain),[0,10,12,12,16]);
 const x=make();x.z.maxHp=100;x.z.hp=20;x.z.keywords.REGEN={potency:5,count:null};x.b.intents=[];x.g.tickStartKeywords();eq(x.z.hp,25);
});
test('치유해드릴게요!: 15+잃은 체력 20%, 아군만 지정, 모든 아군 재생 1',()=>{
 const x=make(),c=x.g.createCard(x.u,C.mend);x.z.maxHp=100;x.z.hp=60;
 eq([x.g.validTarget(x.u,c,x.b),x.g.validTarget(x.u,c,x.z),x.g.validTarget(x.u,c,x.u)],[false,true,true]);
 ok(!x.g.playSpecial('lapucelle',c.uid,'boss').ok);ok(x.g.playSpecial('lapucelle',c.uid,'zeta').ok);
 eq([x.z.hp,x.u.mana,kw(x.z,'REGEN')[0],kw(x.u,'REGEN')[0]],[83,35,1,1]);
});
test('흘려내기: 회피 성공 시 신속 1, 호흡 2 예약',()=>{
 const x=make(),c=x.g.createCard(x.u,C.parry);x.g.activate(c,x.u,x.b);
 x.g.dealAttack(x.b,x.u,{id:'m',name:'모의',type:'ATTACK',power:17,effects:[]});
 eq([x.u.hp,due(x.u,'HASTE'),due(x.u,'BREATH')],[143,1,2]);
});
test('맞대응: 피격 직전 보호막 10, 위력 +2는 그 사용에만, 피해량 감소 예약, 자신 제외 회복 5',()=>{
 const x=make(),c=x.g.createCard(x.u,C.answer);x.z.hp=80;x.u.hp=70;
 const strike=()=>x.g.dealAttack(x.b,x.u,{id:'m',name:'모의',type:'ATTACK',power:14,effects:[]});
 x.g.activate(c,x.u,x.b);strike();
 eq(event(x,'HIT').map(e=>[e.power,e.damage,e.blocked]),[[14,14,10],[18,10,0]]);
 eq([x.u.hp,x.z.hp,due(x.b,'DAMAGE_DOWN')],[66,85,1]);
 x.g.activate(c,x.u,x.b);eq(x.g.finalPower(x.u,c),16);strike();eq(event(x,'HIT').at(-1).power,18);
});
test('공격과 반격은 체력 1에서 정지, 출혈은 처치 가능, 유일한 마법소녀면 정지하지 않음',()=>{
 let x=make();x.b.hp=3;let e=hit(x,C.flat);eq([x.b.hp,e.hpDamage],[1,2]);e=hit(x,C.flat);eq([x.b.hp,e.hpDamage],[1,0]);
 x.g.activate(x.g.createCard(x.u,C.answer),x.u,x.b);x.g.dealAttack(x.b,x.u,{id:'m',name:'모의',type:'ATTACK',power:1,effects:[]});eq(x.b.hp,1);
 x.b.keywords.BLEED={potency:3,count:2};x.g.triggerUseStatuses(x.b);eq(x.b.hp,0);
 x=make();x.b.hp=3;x.g.forceDeath(x.z,'시험');hit(x,C.flat);eq(x.b.hp,0);
 x=make({ids:['lapucelle']});x.b.hp=3;hit(x,C.flat);eq(x.b.hp,0);
});
test('턴 종료: 자신 4 회복, 20% 미만 아군 1명만 마력 5로 회복, 마력 회복 전에 지불',()=>{
 const run=(mana,setup)=>{const x=make({ids:['lapucelle','zeta','xenia']});x.b.intents=[];x.x=x.g.getUnit('xenia');x.u.hp=100;x.u.mana=mana;setup(x);x.g.resolveTurn();return x};
 let x=run(10,x=>{x.z.maxHp=x.x.maxHp=100;x.z.hp=19;x.x.hp=10});
 eq([x.u.hp,x.z.hp,x.x.hp,x.u.mana],[104,19,42,9]);
 x=run(4,x=>{x.z.maxHp=100;x.z.hp=10});eq([x.z.hp,x.u.mana],[10,8]);
 x=run(10,x=>{x.z.maxHp=100;x.z.hp=20});eq([x.z.hp,x.u.mana],[20,14]);
 x=run(10,x=>{x.u.hp=10});eq([x.u.hp,x.u.mana],[16,14]);
});
test('검성 조건: CALAMITY 이상, 2명 이상 편성, 홀로 생존, 체력 30% 미만',()=>{
 const woke=(o,f)=>{const x=make(o);(f??fell)(x);return !!x.u.saint};
 eq([undefined,'OMEN','CALAMITY','OBLIVION'].map(difficulty=>woke({difficulty})),[false,false,true,true]);
 const d={difficulty:'CALAMITY'};
 eq(woke({...d,ids:['lapucelle']},x=>{x.u.hp=10;x.g.emit('시험')}),false);
 eq(woke(d,x=>{x.u.hp=10;x.g.emit('시험')}),false);
 eq([43,42].map(hp=>woke(d,x=>fell(x,hp))),[false,true]);
 eq(woke(d,x=>{x.u.hp=10;x.g.depart(x.z)}),true);
 eq(woke(d,x=>{x.u.keywords.EDEN_CHAIN={potency:1,count:null};fell(x)}),false);
});
test('검성: 피격 즉시 활성화, 패시브 교체는 이 전투에만, 회복해도 유지',()=>{
 const x=make({difficulty:'CALAMITY'});x.g.forceDeath(x.z,'시험');x.u.hp=45;
 x.g.dealAttack(x.b,x.u,{id:'m',name:'모의',type:'ATTACK',power:10,effects:[]});
 ok(x.u.saint);const types=x.g.events.map(e=>e.type);eq(types.indexOf('SAINT_AWAKENED'),types.indexOf('HIT')+1);
 eq(x.u.passives.map(p=>p.name).at(-1),'검성-潛蕾');eq(PASSIVES.lapucelle.at(-1).name,'■■-潛蕾');
 x.u.hp=143;x.g.emit('시험');ok(x.u.saint);eq(event(x,'SAINT_AWAKENED').length,1);
 x.g.reset();const u=x.g.getUnit('lapucelle');ok(!u.saint);eq(u.passives.at(-1).name,'■■-潛蕾');
});
test('검성: 위력 +5, 피해 +50%, 합 승리 위력 감소 없음',()=>{
 const x=saint();eq([C.flat,C.sever].map(c=>x.g.finalPower(x.u,x.g.createCard(x.u,c))),[20,25]);
 x.b.hp=100;clash(x,C.flat,5);eq(event(x,'HIT').at(-1).power,20);eq(event(x,'HIT').at(-1).damage,30);
});
test('공간참: 다음 턴 시작에 한 번 생성되고 이후 덱을 순환',()=>{
 const x=saint();x.b.intents=[];const own=()=>[...x.u.hand,...x.u.deck,...x.u.discard,...x.u.exhaust].filter(c=>c.id===C.sever.id);
 eq(own().length,0);x.g.resolveTurn();x.g.nextTurn();
 ok(x.u.hand.some(c=>c.id===C.sever.id));x.b.intents=[];x.g.resolveTurn();x.g.nextTurn();eq(own().length,1);
 const c=own()[0];x.u.mana=37;if(!x.u.hand.includes(c))return;
 x.b.intents=[];ok(x.g.assignCard(x.u.slots[0].id,c.uid).ok);x.g.targetUnit(x.u.slots[0].id,'boss');x.g.resolveTurn();
 eq(x.u.mana,36);ok(x.u.discard.includes(c));eq(x.u.exhaust.length,0);eq(x.u.lastTurnUsed,1);
});
test('공간참: 보호와 보호막 무시, 확정 치명타, 고정 피해 20%, 회복은 긴급 치유 적용',()=>{
 const x=saint();x.b.keywords={PROTECTION:{potency:5,count:3},SHIELD:{potency:99,count:null}};x.u.keywords.BREATH={potency:1,count:1};
 const hp=x.b.hp,e=hit(x,C.sever);eq([e.critical,e.damage,e.blocked],[true,45,0]);eq(hp-x.b.hp,50);
 eq([kw(x.b,'SHIELD')[0],kw(x.u,'BREATH')],[99,[1,1]]);eq(x.u.hp,40+24+3*1.2-.6);
});
test('공간참: 합 승리 취약 1 즉시, 합 패배 취약 5와 마비 1 예약',()=>{
 let x=saint();clash(x,C.sever,5);eq(event(x,'HIT').at(-1).damage,Math.floor(25*1.5*1.2*1.1));
 x=saint();x.u.hp=42;clash(x,C.sever,30);eq([due(x.u,'VULNERABLE'),due(x.u,'PARALYSIS')],[5,1]);
});
console.log(`La Pucelle: ${n} tests passed`);
