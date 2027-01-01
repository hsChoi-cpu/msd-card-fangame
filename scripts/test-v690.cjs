const assert=require('node:assert/strict');
const {RaidBattle,SPIRITS,HEROES,validateCard}=require('../.test-dist/engine.js');
const {cards:C}=require('../.test-dist/v690-data.js');
const rules=require('../.test-dist/skadi-reaper.js');
const [bow,sword]=SPIRITS;
const attack={id:'hit',name:'검증',type:'ATTACK',power:4,effects:[]};
const fight=(ids=['skadi','reaper'],roll=.95)=>new RaidBattle(()=>roll,{partyIds:ids,
  encounter:{name:'검증 표적',maxHp:1000,speed:[1,1],moves:[attack]}});
const get=(g,id)=>g.getUnit(id);
const give=(g,u,c)=>g.createCard(u,c);
const play=(g,u,c,t=u)=>g.playSpecial(u.id,give(g,u,c).uid,t.id);
const snipe=(g)=>{const u=get(g,'skadi');return g.playSpecial(u.id,u.hand.find(c=>c.id===C.ready.id).uid,'boss');};
const lethal=(g,u)=>g.dealEffectDamage(g.boss,u,9999,{exact:true,ignoreShield:true,noShare:true});
const hit=(g,u,v,c)=>{g.activate(c,u,v);return g.dealAttack(u,v,c);};
const kw=(g,u,k)=>g.kw(u,k);
const soul=(g)=>g.kw(get(g,'reaper'),'REAPER_SOUL');
const eq=assert.deepEqual,ok=assert.ok;
const stats=(g,id)=>g.events.filter(e=>e.type==='HIT'&&e.cardId===id);
const troops=(i)=>({...bow,id:'test-'+i,chooseTarget:undefined,onDeath:undefined,followDeath:false,limit:4});
let count=0;
function test(title,run){try{run();count++;}catch(e){console.error(title);throw e;}}

test('신규 데이터 및 동명 카드 식별',()=>{
  for(const c of Object.values(C))eq(validateCard(c),[]);
  for(const id of ['skadi','reaper']){
    const h=HEROES.find(h=>h.id===id);
    eq(h.deck.length,10);eq(h.passives.length,3);ok(!h.generatedCards.some(c=>h.deck.includes(c)));
  }
  eq(HEROES.find(h=>h.id==='skadi').deck.filter(c=>c.id===C.close.id).length,3);
  ok(C.evade.id!==HEROES.find(h=>h.id==='ts').deck.find(c=>c.name===C.evade.name).id);
  eq(new Set(Object.values(C).map(c=>c.id)).size,19);
});
test('양측 4개체 및 종류 제한, 독립 ID, 예약 포함',()=>{
  const g=fight(),r=get(g,'reaper');
  for(const owner of [r,g.boss]){
    ok(g.reserveSummon(owner,bow));ok(!g.canSummon(owner,bow));
    for(let i=0;i<3;i++)ok(g.summon(owner,troops(1)));
    ok(!g.reserveSummon(owner,sword));ok(!g.summon(owner,troops(4)));
  }
  g.endTurn();eq(g.summons.length,8);eq(new Set(g.summons.map(u=>u.id)).size,8);
  eq(g.resolveEffectTargets('ALLIED_SUMMONS',r).length,4);eq(g.resolveEffectTargets('ENEMY_SUMMONS',r).length,4);
  eq(g.resolveEffectTargets('ALL_UNITS',r).length,11);eq(g.resolveEffectTargets('ENEMY_GIRLS',g.boss).length,2);
  eq(g.resolveEffectTargets('SUMMONER',g.summons[0]),[r]);eq(g.resolveEffectTargets('BOSS',r),[g.boss]);
  g.reset();eq(g.summons.length,0);
});
test('동일 턴 중복 없는 강령술, 균등 추첨, 자원 보존과 첫 행동',()=>{
  for(const roll of [.499,.5]){
    const g=fight(['reaper'],roll),r=g.allies[0];
    eq(soul(g),10);ok(play(g,r,C.summon).ok);eq([r.mana,soul(g)],[20,6]);
    ok(play(g,r,C.summon).ok);eq([r.mana,soul(g)],[16,2]);
    rules.soul(g,r,10,'검증');ok(!play(g,r,C.summon).ok);eq([r.mana,soul(g)],[16,12]);
    eq(g.summons.length,0);g.endTurn();eq(g.summons.map(u=>u.summon.id),roll<.5?['archer','soldier']:['soldier','archer']);
    ok(g.summons.every(u=>!u.slots.length));g.startTurn();eq(g.kw(r,'DAMAGE_DOWN'),1);
    ok(g.summons.every(u=>u.slots.length===1&&u.slots[0].speed>=u.speed[0]&&u.slots[0].speed<=u.speed[1]));
    ok(!play(g,r,C.summon).ok);
  }
});
test('강령술 마력 및 혼령 부족',()=>{
  const g=fight(['reaper']),r=g.allies[0];
  r.mana=3;ok(!play(g,r,C.summon).ok);eq(soul(g),10);
  r.mana=24;rules.soul(g,r,-7,'검증');ok(!play(g,r,C.summon).ok);eq(r.mana,24);eq(soul(g),3);
});
test('마법소녀 6명 및 양측 소환물 8, 기본 슬롯·추가 드로우 불변',()=>{
  const g=fight(['skadi','reaper','whitney','veronica','xenia','yvonne']);
  const before=g.allies.map(u=>u.hand.length);
  for(const o of [g.allies[0],g.boss])for(let i=0;i<4;i++)g.summon(o,troops(i));
  g.startTurn();eq(g.friendlySlots().length,10);eq(g.allIntents().length,10);
  eq(g.boss.intents.length,6);eq(g.allies.map(u=>u.slots.length),[1,1,1,1,1,1]);
  eq(g.allies.map(u=>u.hand.length),before);
  const targets=g.friendlySlots().map(s=>s.targetIntentId).filter(Boolean);
  eq(new Set(targets).size,targets.length);
  const {frames}=g.capturePlayback(()=>g.resolveTurn());
  ok(frames.some(f=>f.units.length===15));ok(frames.some(f=>f.event.type==='CLASH'));
});
test('소환물 가로채기 및 수동 조작 차단, 원래 공격 보존',()=>{
  const g=fight(['reaper']),r=g.allies[0],a=g.summon(r,bow);
  g.startTurn();const s=a.slots[0],card=g.cardForSlot(s),intent=s.targetIntentId;
  ok(intent);ok(!g.assignCard(s.id,card.uid).ok);g.unassign(s.id);eq(g.cardForSlot(s),card);
  ok(!g.linkIntent(s.id,intent).ok);
  const slot=r.slots[0];slot.speed=8;ok(g.assignCard(slot.id,give(g,r,C.harvest).uid,intent).ok);
  eq(s.targetIntentId,null);eq(s.targetId,'boss');eq(g.cardForSlot(s),card);
  g.resolveTurn();eq(stats(g,C.arrow.id).length,1);eq(stats(g,C.arrow.id)[0].targetId,'boss');
});
test('자동 지정이 소환물 카드와 행동을 제거하지 않음',()=>{
  const g=fight(),a=g.summon(g.allies[1],sword);g.startTurn();
  const s=a.slots[0],uid=s.cardUid;g.autoAssign();eq(s.cardUid,uid);
  ok(g.cardForSlot(s));g.resolveTurn();eq(stats(g,C.sword.id).length,1);
});
test('체력 절댓값 최저/최고와 적 소환물 행동, 속도 및 합 불가',()=>{
  const g=fight(['reaper','yvonne']),[r,y]=g.allies;
  const a=g.summon(g.boss,bow),d=g.summon(g.boss,sword);
  r.hp=100;y.hp=102;g.startTurn();
  eq(a.intents[0].targetId,r.id);eq(d.intents[0].targetId,y.id);
  g.boss.intents=[];g.resolveTurn();eq(stats(g,C.arrow.id)[0].attackerId,a.id);
  eq(stats(g,C.sword.id)[0].targetId,y.id);
  const b=fight(['reaper']);b.encounter.moves=[{...attack,unclashable:true}];
  const x=b.summon(b.allies[0],bow);b.startTurn();eq(x.slots[0].targetIntentId,null);
});
test('소환물 키워드, 광역, 사망 시 유언 및 다음 턴 속박 1회',()=>{
  const g=fight(),r=get(g,'reaper'),a=g.summon(r,bow),d=g.summon(r,sword);
  g.apply(d,'SHIELD',{potency:5});g.dealAttack(g.boss,r,{...attack,type:'AREA_ATTACK',power:10});
  eq(a.hp,0);eq(d.hp,12);eq(soul(g),10);eq(g.kw(g.boss,'BIND'),0);
  lethal(g,a);lethal(g,d);lethal(g,d);eq(g.kw(g.boss,'DAMAGE_DOWN'),1);eq(g.deferred.length,1);
  eq(g.events.filter(e=>e.type==='SUMMON_DEATH').length,2);
  g.startTurn();eq(g.kw(g.boss,'BIND'),2);eq(g.deferred.length,0);
});
test('소환자 실제 사망, 예약 취소 및 동반 사망',()=>{
  const g=fight(),r=get(g,'reaper'),a=g.summon(r,bow);ok(play(g,r,C.summon).ok);
  lethal(g,r);eq(g.kw(r,'REAPER_WILL'),1);eq(g.front.pending.length,1);
  g.forceDeath(r,'검증');eq(g.front.pending.length,0);ok(a.hp>0);
  g.endTurn();eq(a.hp,0);eq(g.deferred.length,1);eq(g.summons.length,0);
});
test('소환물 제외 승패',()=>{
  for(const win of [true,false]){
    const g=fight(['yvonne']),y=g.allies[0];g.summon(win?g.boss:y,troops(0));
    lethal(g,win?g.boss:y);g.resolveTurn();eq(g.status,win?'WON':'LOST');eq(g.summons.length,1);
  }
});
test('씨앗·꽃·기도·보호 대상에 소환물 포함',()=>{
  const g=fight(['yvonne','xenia','veronica']),[y,x,v]=g.allies;
  const a=g.summon(y,bow),d=g.summon(g.boss,sword);
  ok(play(g,y,HEROES[1].deck.at(-1)).ok);eq(g.kw(a,'YVONNE_SEED'),1);eq(g.kw(d,'YVONNE_SEED'),1);
  a.hp=4;g.startTurn();eq(g.kw(a,'BLESSING'),1);
  const card=HEROES.find(h=>h.id==='veronica').deck.find(c=>c.id==='veronica-protect');
  ok(play(g,v,card,a).ok);eq(g.kw(a,'VERONICA_WARD'),1);
  g.apply(d,'BURN',{potency:2,count:1});g.triggerBurn(d);ok(d.hp<d.maxHp);
  d.keywords.YVONNE_SEED.potency=4;g.endTurn();ok(Object.keys(d.keywords).some(k=>k.startsWith('YVONNE_')&&k!=='YVONNE_SEED'));
});
test('자세 전환 카드 생성 중복·마력·집계·반환 및 방어 해제',()=>{
  const g=fight(),[u,r]=g.allies;
  g.startTurn();eq(u.hand.filter(c=>c.id===C.ready.id).length,1);
  const s=u.slots[0],v=give(g,u,C.evade),a=give(g,u,C.close);
  ok(g.assignCard(s.id,v.uid).ok);const i=g.boss.intents[0];i.targetId=u.id;i.targetSlotId=s.id;
  const other=g.boss.intents[1];r.slots[0].speed=20;ok(g.assignCard(r.slots[0].id,give(g,r,C.harvest).uid,other.id).ok);
  const original=i.card;ok(snipe(g).ok);
  eq(s.cardUid,null);eq(i.card,original);eq(i.targetId,r.id);eq(r.slots[0].targetIntentId,other.id);
  ok(!g.assignCard(s.id,v.uid).ok);ok(g.assignCard(s.id,a.uid).ok);ok(!g.linkIntent(s.id,i.id).ok);
  eq(u.usedThisTurn,0);eq(u.discard.length,0);eq(u.mana,24);eq(u.hand.filter(c=>c.id===C.return.id).length,0);
  g.endTurn();g.startTurn();eq(g.kw(u,'HASTE'),5);eq(g.kw(u,'DAMAGE_UP'),2);
  const targets=g.boss.intents.map(i=>i.targetSlotId);ok(g.playSpecial(u.id,u.hand.find(c=>c.id===C.return.id).uid).ok);
  eq(g.boss.intents.map(i=>i.targetSlotId),targets);
  eq([g.kw(u,'SKADI_STANCE'),g.kw(u,'SKADI_AIM'),g.kw(g.boss,'SKADI_MARK')],[0,0,0]);
});
test('단독 생존 강제 복귀 및 소환물 제외',()=>{
  const g=fight(),[u,r]=g.allies;g.summon(u,troops(1));ok(snipe(g).ok);
  lethal(g,r);g.forceDeath(r,'검증');g.startTurn();eq(g.kw(u,'SKADI_STANCE'),0);eq(g.kw(u,'HASTE'),0);
  eq(u.usedThisTurn,0);eq(u.mana,24);ok(!snipe(g).ok);eq(g.kw(g.boss,'SKADI_MARK'),0);
});
test('저격 자세 광역·일방·소환물 제외, 화상은 적용',()=>{
  const g=fight(),[u,r]=g.allies;ok(snipe(g).ok);
  const d=g.summon(g.boss,bow);g.startTurn();eq(d.intents[0].targetId,r.id);
  g.dealAttack(g.boss,u,attack);g.dealAttack(g.boss,u,{...attack,type:'AREA_ATTACK'});
  eq(u.hp,115);eq(r.hp,100);g.apply(u,'BURN',{potency:2});g.triggerBurn(u);eq(u.hp,113);
});
test('저격 수비 무시와 기존 보호막, 가호 및 후속 일반 공격',()=>{
  const g=fight(),[u,r]=g.allies,v=g.boss;snipe(g);
  g.activate(C.counter,v,u);g.activate({...C.evade,power:99},v,u);
  g.apply(v,'SHIELD',{potency:5});g.apply(v,'BLESSING',{potency:1});
  hit(g,u,v,C.long);eq(v.hp,1000);eq(g.kw(v,'BLESSING'),0);
  hit(g,u,v,C.long);ok(v.hp<1000);eq(g.kw(v,'SHIELD'),0);eq(g.kw(v,'EVADE'),99);eq(v.counter.remaining,1);
  g.dealAttack(r,v,attack);eq(v.counter,null);ok(g.events.some(e=>e.type==='EVADE_SUCCESS'));
});
test('조준 상한·전체 영역 변환·강화 사용 직전 스냅샷과 다음 슬롯 복귀',()=>{
  for(const n of [3,4]){
    const g=fight(),[u]=g.allies;ok(snipe(g).ok);const ids=()=>[...u.hand,...u.discard,...u.deck].filter(c=>!c.generated).map(c=>c.uid).sort();
    const before=ids();g.endTurn();eq(g.kw(u,'SKADI_AIM'),1);
    for(let k=2;k<=n;k++){g.startTurn();g.endTurn();}
    eq(g.kw(u,'SKADI_AIM'),n);eq(ids(),before);
    const shots=[...u.hand,...u.deck,...u.discard].filter(c=>c.id===C.pierce.id);eq(shots.length,3);
    u.hand=shots.slice(0,2);u.deck=[];u.discard=[shots[2]];
    g.startTurn();g.boss.intents=[];u.slots[0].speed=10;u.slots[1].speed=9;
    eq(g.finalPower(u,shots[0]),20+n*4);ok(g.assignCard(u.slots[0].id,shots[0].uid).ok);ok(g.assignCard(u.slots[1].id,shots[1].uid).ok);
    const mana=u.mana;g.resolveTurn();
    const e=stats(g,C.pierce.id)[0];eq(e.power,20+n*4);eq(stats(g,C.long.id).length,1);
    eq(e.damage,Math.floor((20+4*n)*(1+.2+.1+.05*n+(n===4?.2:0))*(n===4?1.2:1)+1e-8));
    eq(u.mana,mana-4+2);eq(g.kw(u,'SKADI_AIM'),1);eq(shots.map(c=>c.id),[C.long.id,C.long.id,C.long.id]);
  }
});
test('조준 4 드로우 덱 실물 이동 및 버림 더미 제외',()=>{
  for(const inDeck of [true,false]){
    const g=fight(),u=g.allies[0];snipe(g);u.keywords.SKADI_AIM.potency=4;
    const shot=structuredClone(C.close);shot.uid='one';
    u.hand=[1,2,3].map(i=>({...C.multi,uid:'m'+i}));u.deck=inDeck?[shot]:[];u.discard=inDeck?[]:[shot];
    rules.skadi.rules.onTurnHand(g,u);
    eq(u.hand.includes(shot),inDeck);eq(shot.id,C.pierce.id);eq(u.deck.includes(shot),false);
    eq(u.discard.includes(shot),!inDeck);
  }
});
test('대칭 강박 단일 수치 제외·중복 차단·연사 매 타격',()=>{
  const g=fight(),[u]=g.allies,v=g.boss;
  g.apply(u,'PARALYSIS',{potency:2});g.startTurn();eq(g.kw(u,'DISTRACTION'),0);delete u.keywords.PARALYSIS;
  for(const id of ['BURN','BLEED'])g.apply(u,id,{potency:3,count:1});
  g.startTurn();eq(g.kw(u,'DISTRACTION'),3);delete u.keywords.DISTRACTION;
  g.apply(v,'BLEED',{potency:2,count:1});hit(g,u,v,C.burst);
  eq([v.keywords.BLEED.potency,v.keywords.BLEED.count],[3,5]);
});
test('대칭 강박 광역 대상별 판정 및 카드 자체 출혈 부여 전 기준',()=>{
  const g=fight(),u=g.allies[0],a=g.summon(g.boss,{...troops(1),maxHp:200});
  g.apply(a,'BLEED',{potency:1,count:3});g.dealAttack(u,g.boss,C.multi);
  eq([a.keywords.BLEED.potency,a.keywords.BLEED.count],[4,3]);
  eq([g.boss.keywords.BLEED.potency,g.boss.keywords.BLEED.count],[2,1]);
});
test('리퍼 마력 회복량, 상한 및 역류',()=>{
  for(const n of [0,9,20,25]){
    const g=fight(['reaper']),r=g.allies[0];r.mana=0;rules.soul(g,r,n-10,'테스트');g.endTurn();
    eq(r.mana,Math.min(20,n));eq(soul(g),r.mana);g.apply(r,'MANA_BACKFLOW',{potency:1});r.mana=1;g.endTurn();eq(r.mana,1);
  }
});
test('죽음의 손길 2/3/5 경계 및 실시간 위력',()=>{
  for(const n of [2,3,5,7]){
    const g=fight(['reaper']),r=g.allies[0];rules.soul(g,r,n-10,'검증');
    eq(g.finalPower(r,C.touch),n>=5?15:13);hit(g,r,g.boss,C.touch);
    eq(stats(g,C.touch.id)[0].power,n>=7?15:13);
    eq(soul(g),n>=3?n-2:n);eq(g.kw(g.boss,'DEFENSE_DOWN'),n>=3?2:1);
    eq(g.boss.pending.map(p=>p.id),['VULNERABLE','BIND']);
  }
});
test('영혼 수확 합 승리·적중 독립, 취약 횟수 최초 부여',()=>{
  const g=fight(['reaper']),r=g.allies[0];
  ok(g.assignCard(r.slots[0].id,give(g,r,C.harvest).uid,g.boss.intents[0].id).ok);
  g.resolveTurn();eq(soul(g),12);eq(g.kw(g.boss,'VULNERABLE'),1);eq(g.boss.keywords.VULNERABLE.count,1);
});
test('안식을 위한 기도 전후 피격과 상한',()=>{
  const g=fight(['reaper']),r=g.allies[0];
  for(let i=0;i<4;i++){if(i===2)g.activate(C.prayer,r,r);g.dealAttack(g.boss,r,attack);}
  g.endTurn();eq(soul(g),13);
});
test('반격 보호막 1회·혼령 보존 및 방어 계열 위력 보정',()=>{
  const g=fight(['reaper']),r=g.allies[0];g.apply(r,'ATTACK_UP',{potency:5});g.apply(r,'DEFENSE_UP',{potency:3});
  g.activate(C.split,r,g.boss);g.dealAttack(g.boss,r,attack);eq(g.kw(r,'SHIELD'),16);
  g.dealAttack(g.boss,r,attack);eq(g.kw(r,'SHIELD'),12);eq(stats(g,C.split.id).map(h=>h.power),[18]);
  eq(soul(g),10);eq(g.kw(g.boss,'DEFENSE_DOWN'),2);
});
test('온기 의지 · 해제 후 생존 및 1회 한정',()=>{
  const g=fight(),r=get(g,'reaper');
  g.apply(r,'BLEED',{potency:10,count:3});g.apply(r,'CORROSION',{potency:5});
  lethal(g,r);eq([r.hp,soul(g),g.kw(r,'REAPER_WILL'),g.kw(r,'BLEED'),g.kw(r,'CORROSION')],[1,20,1,0,0]);
  eq(r.will.reason,'온기');g.endTurn();g.startTurn();eq(g.kw(r,'DAMAGE_UP'),3);
  lethal(g,r);eq(r.hp,1);g.endTurn();eq(g.kw(r,'REAPER_WILL'),0);eq(r.hp,1);lethal(g,r);eq(r.hp,0);
});
test('회상 · 슬롯 보존, 피격, 의지 만료 강제 사망, 진혼곡',()=>{
  const g=fight(),[u,r]=g.allies;u.mana=1;const slot=u.slots[0];lethal(g,u);lethal(g,u);
  eq([soul(g),u.hp,u.mana],[5,1,26]);eq(u.will.turn,1);eq(u.slots[0],slot);eq(g.finalPower(r,C.dirge),15);
  g.endTurn();eq(g.kw(u,'REAPER_WILL'),1);g.startTurn();eq(g.kw(u,'DAMAGE_UP'),3);
  g.dealAttack(g.boss,u,attack);eq(u.hp,1);eq(stats(g,attack.id)[0].hpDamage,0);
  g.executeEffectAction({action:'HEAL',value:90},u,u);g.endTurn();
  eq(u.hp,0);eq(soul(g),9);eq(g.finalPower(r,C.dirge),20);eq(g.events.filter(e=>e.type==='FORCED_DEATH').length,1);
});
test('동시 전투 불능과 혼령 부족 재판정',()=>{
  const g=fight(['reaper','yvonne','skadi','whitney']),[r,y,s,w]=g.allies;
  lethal(g,y);lethal(g,s);lethal(g,w);eq([y.hp,s.hp,w.hp,soul(g)],[1,1,0,4]);eq(g.finalPower(r,C.dirge),20);
  g.endTurn();g.startTurn();g.endTurn();eq([y.hp,s.hp,soul(g)],[0,0,12]);eq(g.finalPower(r,C.dirge),20);
});
test('망념 · 소환물만 생존, 마력 최대, 혼령 획득 차단·감소 주체 및 종료',()=>{
  const g=fight(['reaper']),r=g.allies[0],a=g.summon(r,bow);r.mana=0;
  lethal(g,r);eq([r.hp,r.mana,soul(g),g.kw(r,'REAPER_DELUSION')],[1,24,20,1]);
  r.mana=0;g.endTurn();eq([soul(g),r.mana],[16,16]);g.startTurn();
  eq(['POWER_UP','HASTE','DAMAGE_UP'].map(k=>g.kw(r,k)),[4,4,4]);
  g.dealAttack(a,g.boss,C.arrow);eq(soul(g),16);
  hit(g,r,g.boss,C.harvest);eq(soul(g),14);rules.soul(g,r,20,'검증');eq(soul(g),14);
  for(let i=0;i<3;i++){g.endTurn();g.startTurn();lethal(g,r);eq(r.hp,1);}
  g.endTurn();eq([r.hp,soul(g),a.hp],[0,0,0]);
});
test('전용 진혼곡 다중 대상, 피해 경감 선택 무시, 합·드로우·사망 시점',()=>{
  const g=fight(['reaper']),r=g.allies[0],a=g.summon(g.boss,{...troops(1),maxHp:100});
  const immune=g.summon(g.boss,troops(2));g.apply(immune,'BLESSING',{potency:1});
  lethal(g,r);const c=r.hand.find(c=>c.id===C.final.id);ok(c.freeHand);eq(g.manaCost(r,c),20);
  const slot=r.slots[0];ok(!g.assignCard(slot.id,c.uid,g.boss.intents[0].id).ok);ok(g.assignCard(slot.id,c.uid).ok);
  ok(!g.linkIntent(slot.id,g.boss.intents[0].id).ok);
  g.apply(r,'DAMAGE_DOWN',{potency:6});g.apply(a,'PROTECTION',{potency:8});g.apply(a,'SHIELD',{potency:7});
  g.boss.intents=[];const {frames}=g.capturePlayback(()=>g.resolveTurn());
  eq(a.hp,67);eq(immune.hp,10);eq(stats(g,c.id).length,2);
  ok(g.log.some(l=>l.text.includes('마비')));eq(g.kw(g.boss,'PARALYSIS'),0);eq(g.kw(g.boss,'DAMAGE_DOWN'),4);eq(g.boss.keywords.DAMAGE_DOWN.count,3);
  ok(g.boss.pending.some(k=>k.id==='LOCKDOWN'));
  eq(r.hp,0);eq(r.lastTurnUsed,0);ok(!r.discard.includes(c));eq(g.status,'LOST');
  const atHit=frames.find(f=>f.event.type==='HIT').units.find(u=>u.id===r.id);
  eq(atHit.hp,1);ok(!atHit.keywords.REAPER_SOUL);
});
test('전용 진혼곡은 활성 회피를 무시하지 않음',()=>{
  const g=fight(['reaper']),r=g.allies[0];lethal(g,r);
  g.apply(g.boss,'EVADE',{potency:50});hit(g,r,g.boss,C.final);eq(g.boss.hp,1000);eq(r.hp,1);eq(soul(g),0);
});
test('붉은 사슬 출처와 보존',()=>{
  const g=fight(),[s,r]=g.allies;snipe(g);lethal(g,s);
  s.keywords.EDEN_CHAIN={potency:1,count:null};eq(g.kw(g.boss,'SKADI_MARK'),0);eq(g.kw(s,'REAPER_WILL'),1);
  delete s.keywords.EDEN_CHAIN;r.keywords.EDEN_CHAIN={potency:1,count:null};
  eq(g.kw(g.boss,'SKADI_MARK'),1);eq(g.kw(s,'REAPER_WILL'),0);eq(soul(g),0);
  delete r.keywords.EDEN_CHAIN;eq(soul(g),5);eq(g.kw(s,'REAPER_WILL'),1);
});
test('스카디 집중 예약과 회피 기동 개별 위력·성공 보상',()=>{
  const g=fight(),u=g.allies[0];
  ok(play(g,u,C.focus).ok);eq(u.mana,24);eq(g.kw(u,'BREATH'),0);eq(g.kw(u,'FOCUS'),0);
  g.endTurn();g.startTurn();eq([g.kw(u,'BREATH'),u.keywords.BREATH.count,g.kw(u,'BIND')],[3,2,1]);
  g.apply(u,'BREATH',{potency:2});g.apply(u,'HASTE',{immediate:true,potency:1});
  eq(g.finalPower(u,C.evade),17);
  g.activate(C.evade,u,g.boss);g.dealAttack(g.boss,u,attack);eq(u.hp,115);eq(g.kw(u,'BREATH'),6);
  ok(u.pending.some(k=>k.id==='HASTE'));
});
test('조준 획득 후 소모해도 같은 턴에는 재획득 불가',()=>{
  const g=fight(),u=g.allies[0];ok(snipe(g).ok);
  g.apply(u,'SKADI_AIM',{potency:9});eq(g.kw(u,'SKADI_AIM'),1);
  delete u.keywords.SKADI_AIM;rules.gainAim(g,u);g.endTurn();eq(g.kw(u,'SKADI_AIM'),0);
  g.startTurn();eq(g.kw(u,'SKADI_AIM'),1);
});
test('적 소환물의 지정 슬롯에 공격 장착 시 자동 합, 직접 공격으로 변경',()=>{
  const g=fight(['reaper']),r=g.allies[0],v=g.summon(g.boss,sword);
  g.startTurn();const i=v.intents[0],s=r.slots.find(x=>x.id===i.targetSlotId);
  ok(g.assignCard(s.id,give(g,r,C.harvest).uid).ok);eq(s.targetIntentId,i.id);
  ok(g.targetUnit(s.id,v.id));eq(s.targetIntentId,null);eq(s.targetId,v.id);
  g.resolveTurn();eq(stats(g,C.harvest.id)[0].targetId,v.id);
});
test('적 전열 사망 시 잘못된 본체 공격 차단 및 광역 행동 유지',()=>{
  for(const card of [C.harvest,C.dirge]){
    const g=fight(),[u,r]=g.allies,v=g.summon(g.boss,troops(1));
    g.startTurn();g.boss.intents=[];const s=u.slots[0],t=r.slots[0];s.speed=12;t.speed=10;
    ok(g.assignCard(s.id,give(g,u,C.close).uid).ok);ok(g.targetUnit(s.id,v.id));
    ok(g.assignCard(t.id,give(g,r,card).uid,v.intents[0].id).ok);
    g.resolveTurn();eq(v.hp,0);eq(t.targetIntentId,null);
    eq(stats(g,card.id).map(e=>e.targetId),card===C.dirge?['boss']:[]);
    eq(stats(g,C.arrow.id).length,0);
  }
});
console.log('V6.9.0 신규 전투 시나리오 '+count+'개 통과.');
