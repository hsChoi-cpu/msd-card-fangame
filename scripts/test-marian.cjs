const assert=require('node:assert/strict');
require('../.test-dist/abaddon.js');
const {bosses,partyLimit,readProgress,recordClear,isUnlocked,isHeroUnlocked}=require('../.test-dist/raid.js');
const {RaidBattle,HEROES,validateCard}=require('../.test-dist/engine.js');
const M=require('../.test-dist/marian.js'),montre=globalThis.Montre;
const {OMEN,CALAMITY}=bosses[4].encounters;
const CLOUD='MARIAN_CLOUD',SLEEP='MARIAN_SLEEP',EROSION='MARIAN_EROSION',ETERNAL='MARIAN_ETERNAL',LAND='MARIAN_LAND';
let count=0;
const test=(name,run)=>{try{run();count++}catch(error){console.error('실패 · '+name);throw error}};
const seeded=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
const make=(ids=['noctua','montre'],encounter=OMEN,rng=seeded(7))=>new RaidBattle(rng,{partyIds:ids,maxPartySize:partyLimit(4,encounter===OMEN?'OMEN':'CALAMITY'),encounter});
const val=(u,id)=>u.keywords[id]?.potency??0;
const set=(u,n)=>{if(n)u.keywords[CLOUD]={potency:n,count:null,sourceId:'boss'};else delete u.keywords[CLOUD]};
const calm=g=>{g.boss.intents=[]};
// Ends the turn without any boss action, then starts the next one.
const pass=g=>{calm(g);for(const u of g.allies)for(const s of u.slots)s.cardUid=null;g.resolveTurn();if(g.status==='REVIEW')g.nextTurn()};
const sleep=(g,...ids)=>{for(const id of ids)set(g.getUnit(id),9);pass(g)};
const strike=(g,u,c,targets=u)=>{g.activate(c,g.boss,targets);g.dealAttack(g.boss,targets,c)};
const wakeCard=u=>u.hand.find(c=>c.id===M.wakeCard.id);
const has=(g,text)=>g.log.some(l=>l.text.includes(text));

test('등록 · 고정 편성 · 해금',()=>{
  assert.equal(bosses[4].name,'메리앤');
  assert.deepEqual([OMEN.maxHp,OMEN.speed,OMEN.fixedParty],[580,[1,5],['noctua','montre']]);
  assert.equal(partyLimit(4,'OMEN'),2);
  assert.deepEqual(make(['montre','noctua']).allies.map(u=>u.id),['montre','noctua']);
  assert.throws(()=>make(['noctua','zeta']));assert.throws(()=>make(['noctua']));
  for(const c of [...OMEN.moves,M.wakeCard])assert.deepEqual(validateCard(c),[]);
  let p=readProgress({regularClears:8});
  assert.ok(isUnlocked(p,4,'OMEN')&&!isHeroUnlocked(p,'montre'));
  p=recordClear(p,4,'OMEN');assert.ok(isHeroUnlocked(p,'montre')&&isHeroUnlocked(p,'noctua')&&isUnlocked(p,4,'CALAMITY'));
  assert.ok(isUnlocked(readProgress({developerUnlock:true}),4,'OMEN'));
});
test('꿈구름 단계별 효과와 최대치',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  assert.deepEqual([val(u,CLOUD),val(v,CLOUD)],[1,1]);
  // One more arrives at each turn end.
  for(const [before,bind,scatter] of [[2,0,0],[3,1,0],[5,1,0],[6,2,1],[8,2,1]]){
    set(u,before);set(v,0);pass(g);
    assert.deepEqual([val(u,CLOUD),val(u,'BIND'),val(u,'DISTRACTION')],[before+1,bind,scatter],String(before));
  }
  // At 9 it can still be lowered. At the maximum nothing lowers it any more.
  set(u,9);set(v,0);calm(g);g.dealEffectDamage(g.boss,u,1,{exact:true});assert.equal(val(u,CLOUD),8);
  M.cloud(g,u,5);assert.equal(val(u,CLOUD),10);
  const hp=u.hp;g.dealEffectDamage(g.boss,u,1,{exact:true});assert.deepEqual([u.hp,val(u,CLOUD)],[hp-1,10]);
  M.won(g,u,g.boss);assert.equal(val(u,CLOUD),10);
  M.heroEffect(g,v,M.wakeCard,'ON_USE',u);assert.equal(val(u,CLOUD),10);
  for(const c of [M.C.blanket,M.C.lullaby])OMEN.onEffect(g,c,'ON_CLASH_LOSE',u,{});
  assert.equal(val(u,CLOUD),10);assert.ok(has(g,'꿈구름 최대치 · 감소하지 않음')&&has(g,'꿈구름 최대치 · 효과 없음'));
  pass(g);assert.ok(val(u,SLEEP)&&!val(u,CLOUD)&&val(u,'INCAPACITATED'));
});
test('체력 피해와 보호막',()=>{
  const g=make(),u=g.getUnit('noctua');
  set(u,5);u.keywords.SHIELD={potency:10,count:null};
  g.dealEffectDamage(g.boss,u,10,{exact:true});assert.equal(val(u,CLOUD),5);
  g.dealEffectDamage(g.boss,u,3,{exact:true});assert.equal(val(u,CLOUD),4);
  g.apply(u,'BURN',{potency:2,count:1});g.triggerBurn(u);assert.equal(val(u,CLOUD),3);
  g.apply(u,'CORROSION',{potency:5});g.tickStartKeywords();assert.equal(val(u,CLOUD),2);
  // Health paid in place of mana is not damage.
  g.setHealth(u,u.hp-5);assert.equal(val(u,CLOUD),2);
  assert.ok(has(g,'정신 각성 · 체력 피해'));
});
test('연속 공격은 타격마다',()=>{
  const g=make(),u=g.getUnit('noctua');
  set(u,0);u.hp=u.maxHp;strike(g,u,structuredClone(M.C.sheep));
  // +2 for each hit; from the second hit on, its health loss first takes 1.
  assert.equal(val(u,CLOUD),4);
  set(u,0);u.keywords.SHIELD={potency:99,count:null};strike(g,u,structuredClone(M.C.sheep));
  assert.equal(val(u,CLOUD),6);
});
test('공격 카드 효과',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  const shielded=(c,n)=>{set(u,n);set(v,n);u.pending=[];v.pending=[];for(const x of [u,v])x.keywords.SHIELD={potency:99,count:null};strike(g,u,structuredClone(c))};
  const queued=(x,id)=>x.pending.filter(p=>p.id===id).reduce((n,p)=>n+(p.potency??0),0);
  shielded(M.C.butt,0);assert.deepEqual([val(u,CLOUD),queued(u,'BIND'),val(v,CLOUD)],[2,1,0]);
  shielded(M.C.barrage,3);assert.deepEqual([val(u,CLOUD),queued(u,'PARALYSIS')],[5,0]);
  shielded(M.C.barrage,4);assert.deepEqual([val(u,CLOUD),queued(u,'PARALYSIS')],[6,1]);
  shielded(M.C.blanket,0);assert.equal(val(u,CLOUD),2);
  shielded(M.C.lullaby,0);assert.deepEqual([val(u,CLOUD),val(v,CLOUD),queued(u,'DISTRACTION'),queued(v,'DISTRACTION')],[2,2,1,1]);
  for(const [n,power] of [[0,10],[4,14],[9,16]]){set(u,n);assert.equal(g.finalPower(g.boss,M.C.blanket,0,u),power);}
});
test('합 승패에 따른 꿈구름',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  const clash=(mine,card,n)=>{
    set(u,n);set(v,n);u.hp=u.maxHp;
    const slot=u.slots[0],attack={id:'t',name:'시험',type:'ATTACK',power:mine,manaCost:0,effects:[],uid:'t'+mine};
    u.hand.push(attack);Object.assign(slot,{cardUid:attack.uid,speed:9});
    const intent={id:'i',ownerId:'boss',speed:1,card:structuredClone(card),targetId:u.id,targetSlotId:slot.id};
    g.boss.intents=[intent];slot.targetIntentId='i';g.resolveLinked(slot,intent);slot.cardUid=null;u.hand.pop();
    return [val(u,CLOUD),val(v,CLOUD)];
  };
  assert.deepEqual(clash(60,M.C.sheep,5),[4,5]);
  assert.deepEqual(clash(60,M.C.sheep,4),[4,4]);
  // Passive -1 and card -2 both apply.
  assert.deepEqual(clash(60,M.C.blanket,5),[2,5]);
  // +1 on use, then -1 from the passive for the winner and -1 from the card for everyone.
  assert.deepEqual(clash(60,M.C.lullaby,5),[4,5]);
  // Win +2, health loss -1, hit +1, passive +1.
  assert.deepEqual(clash(0,M.C.blanket,2),[5,2]);
});
test('방어와 회피의 반응 횟수',()=>{
  const g=make(),u=g.getUnit('noctua');
  const hit=power=>g.dealAttack(u,g.boss,{id:'t',name:'시험',type:'ATTACK',power,effects:[]});
  set(u,0);g.activate(structuredClone(M.C.cushion),g.boss,g.boss);
  for(let i=0;i<4;i++)hit(1);
  assert.equal(val(u,CLOUD),2);
  const h=make(),w=h.getUnit('noctua');
  set(w,0);h.activate(structuredClone(M.C.dodge),h.boss,w);
  const swing=power=>h.dealAttack(w,h.boss,{id:'t',name:'시험',type:'ATTACK',power,effects:[]});
  for(let i=0;i<5;i++)swing(1);
  assert.equal(val(w,CLOUD),3);
  swing(90);assert.ok(h.boss.pending.some(p=>p.id==='DEFENSE_DOWN'&&p.potency===2));
});
test('악몽 확률과 꿈 선정',()=>{
  const g=make();
  for(const [hp,chance] of [[580,0],[435,.25],[290,.5],[58,.9]]){g.boss.hp=hp;assert.ok(Math.abs(M.nightmareChance(g)-chance)<1e-9);}
  const tally=hp=>{
    const seen={};
    for(let i=1;i<=240;i++){
      const b=make(['noctua','montre'],OMEN,seeded(i*9973));b.boss.hp=hp;
      const u=b.getUnit('noctua');sleep(b,'noctua');
      assert.ok(M.dreamOf(u)&&val(u,LAND));seen[u.dream]=(seen[u.dream]??0)+1;
      if(i===1)assert.ok(has(b,'악몽 확률 '+((1-b.boss.hp/580)*100).toFixed(1)+'%')||has(b,'악몽 확률'));
    }
    const bad=M.dreams.filter(d=>d.nightmare).reduce((n,d)=>n+(seen[d.id]??0),0)/240;
    return {seen,bad};
  };
  const full=tally(580);assert.equal(full.bad,0);assert.equal(Object.keys(full.seen).length,3);
  const low=tally(145);assert.ok(low.bad>.64&&low.bad<.86,String(low.bad));assert.equal(Object.keys(low.seen).length,6);
});
test('꿈 6종',()=>{
  const dream=id=>{
    const g=make(),u=g.getUnit('noctua');sleep(g,'noctua');
    u.dream='marian-dream-'+id;u.hp=50;u.mana=5;u.pending=[];
    M.wake(g,u,'시험');
    assert.ok(!val(u,SLEEP)&&!val(u,LAND)&&!u.dream&&!val(u,'INCAPACITATED'));
    return [u.hp,u.mana,val(u,CLOUD),Object.fromEntries(u.pending.map(p=>[p.id,p.potency]))];
  };
  assert.deepEqual(dream('candy'),[70,5,3,{}]);
  assert.deepEqual(dream('picnic'),[50,11,3,{}]);
  assert.deepEqual(dream('reunion'),[50,5,4,{POWER_UP:2}]);
  assert.deepEqual(dream('fall'),[50-13,5,0,{HASTE:3}]);
  assert.deepEqual(dream('lost'),[50,5,0,{DISTRACTION:3,VULNERABLE:2}]);
  assert.deepEqual(dream('monster'),[50,5,0,{PARALYSIS:2,ATTACK_UP:2}]);
});
test('수면 중 공격 대상 · 보호와 재생 · 턴 종료 해제',()=>{
  for(let seed=1;seed<=40;seed++){
    const g=make(['noctua','montre'],OMEN,seeded(seed*101)),u=g.getUnit('noctua'),v=g.getUnit('montre');
    set(v,0);g.boss.hp=400;sleep(g,'noctua');
    assert.ok(val(u,SLEEP)&&u.slots.length&&u.hand.length);
    assert.equal(val(g.boss,'PROTECTION'),2);assert.equal(val(g.boss,'REGEN'),2);assert.equal(g.boss.hp,400+Math.floor(580*.03));
    assert.ok(!g.attackTargets(g.boss).includes(u));
    for(const i of g.boss.intents)if(['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(i.card.type))assert.equal(i.targetId,'montre');
    assert.match(g.assignCard(u.slots[0].id,u.hand.find(c=>c.type!=='SPECIAL').uid).reason,/행동 불능/);
    const hp=u.hp;strike(g,v,structuredClone(M.C.lullaby));assert.ok(u.hp===hp&&!val(u,CLOUD)&&!u.pending.length&&v.hp<v.maxHp);
    u.dream='marian-dream-candy';calm(g);g.resolveTurn();
    // The sleeper is skipped by the turn-end cloud, so only the dream's 3 remain.
    assert.ok(!val(u,SLEEP)&&!val(u,'INCAPACITATED')&&val(u,CLOUD)===3&&val(u,EROSION)===1);
  }
});
test('정신 차려!',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  assert.ok(wakeCard(u)&&wakeCard(v));
  assert.equal(g.handSize(v),g.handSize({hand:v.hand.filter(c=>c!==wakeCard(v))}));
  set(u,5);v.mana=20;
  assert.ok(!g.playSpecial('montre',wakeCard(v).uid,'montre').ok&&!g.playSpecial('montre',wakeCard(v).uid,'boss').ok);
  assert.ok(g.playSpecial('montre',wakeCard(v).uid,'noctua').ok);
  assert.deepEqual([val(u,CLOUD),v.mana,v.usedThisTurn],[2,17,0]);
  assert.ok(!wakeCard(v)&&!v.discard.some(c=>c.id===M.wakeCard.id));
  const old=wakeCard(u).uid;set(v,0);sleep(g,'noctua');
  assert.ok(wakeCard(u).uid!==old&&u.hand.filter(c=>c.id===M.wakeCard.id).length===1);
  assert.ok(!g.playSpecial('noctua',wakeCard(u).uid,'montre').ok);
  u.dream='marian-dream-picnic';u.mana=5;v.mana=20;
  const slots=u.slots.map(s=>s.id);
  assert.ok(g.playSpecial('montre',wakeCard(v).uid,'noctua').ok);
  assert.ok(!val(u,SLEEP)&&!val(u,'INCAPACITATED')&&!val(u,LAND)&&val(u,EROSION)===1);
  assert.deepEqual([u.mana,val(u,CLOUD),u.slots.map(s=>s.id)],[11,3,slots]);
  u.mana=24;const c=u.hand.find(x=>x.type!=='SPECIAL'&&!g.useError(u,x));assert.ok(g.assignCard(u.slots[0].id,c.uid).ok);
  calm(g);u.slots[0].cardUid=null;g.resolveTurn();
  // Woken early: the turn-end cloud applies and the dream does not fire twice.
  assert.deepEqual([val(u,CLOUD),g.log.filter(l=>l.text.includes('꿈의 효과 발동')).length],[4,1]);
});
test('다른 원인의 행동 불능은 남는다',()=>{
  const g=make(),u=g.getUnit('noctua');sleep(g,'noctua');
  g.apply(u,'INCAPACITATED',{potency:1,count:2});u.dream='marian-dream-candy';
  M.wake(g,u,'시험');assert.ok(!val(u,SLEEP)&&val(u,'INCAPACITATED'));
  calm(g);g.resolveTurn();assert.ok(val(u,'INCAPACITATED'));g.nextTurn();pass(g);assert.ok(!val(u,'INCAPACITATED'));
});
test('몽식 1씩 · 세 번째 수면에서 영구 이탈',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  for(let n=1;n<=2;n++){set(v,0);sleep(g,'noctua');assert.equal(val(u,EROSION),n);M.wake(g,u,'시험');}
  const dreams=()=>g.log.filter(l=>/꿈 선정|꿈의 효과 발동/.test(l.text)).length,before=dreams(),deaths=g.events.length;
  u.hp=77;set(v,0);sleep(g,'noctua');
  assert.ok(g.status==='PLANNING'&&!g.allies.includes(u)&&g.departed[0]===u);
  assert.deepEqual([u.hp,val(u,EROSION),val(u,ETERNAL),val(u,LAND),val(u,SLEEP),u.dream,u.slots.length],[77,3,1,0,0,undefined,0]);
  assert.equal(dreams(),before);assert.ok(!u.deathTurn&&!g.girlDied&&!has(g,'녹투아 전투 불능')&&!has(g,'녹투아 사망'));
  // Slots follow the rule for the fallen: the party's total moves to the survivor.
  assert.equal(v.slots.length,Math.min(6,2+g.turn-1));
  assert.ok(!g.units().includes(u)&&!g.validTarget(v,wakeCard(v),g.getUnit('noctua')));
  assert.ok(g.boss.intents.every(i=>i.targetId!=='noctua'));
  for(let i=0;i<4&&g.status==='PLANNING';i++){set(v,0);pass(g);}
  assert.equal(u.hp,77);
  // The last girl standing falls in battle: an ordinary defeat.
  g.setHealth(v,0);g.settle();assert.equal(g.status,'LOST');
});
test('전원 일시 수면과 전원 영구 이탈',()=>{
  const g=make(),all=()=>['noctua','montre'].map(id=>g.getUnit(id));
  for(let n=1;n<=2;n++){
    g.boss.keywords.SHIELD={potency:1,count:null};sleep(g,'noctua','montre');
    assert.equal(g.status,'PLANNING');assert.ok(all().every(u=>val(u,SLEEP)));
    assert.ok(g.boss.intents.every(i=>['GUARD','EVADE'].includes(i.card.type))&&g.boss.intents.length<=3);
    for(const u of all())u.dream='marian-dream-candy';
    g.resolveTurn();assert.equal(g.status,'REVIEW');assert.ok(all().every(u=>!val(u,SLEEP)));g.nextTurn();
  }
  sleep(g,'noctua','montre');
  assert.equal(g.status,'LOST');assert.equal(g.allies.length,0);assert.ok(has(g,'깊은 잠 · 모든 생존 마법소녀')&&has(g,'패배 · 깊은 잠'));
});
test('영구 이탈과 소환물 · 사망 패시브',()=>{
  const g=make(['reaper','veronica','ousia'],CALAMITY),r=g.getUnit('reaper'),o=g.getUnit('ousia'),w=g.getUnit('veronica');
  const spirit=globalThis.RaidEngine.SPIRITS[0],own=g.front.spawn(r,spirit);
  const soul=val(r,'REAPER_SOUL');
  const golden=val(w,'VERONICA_GOLDEN');assert.ok(golden);
  // Clouds never reach summons, and "정신 차려!" cannot point at one.
  M.cloud(g,own,3);assert.ok(!val(own,CLOUD)&&!g.validTarget(o,wakeCard(o),own));
  g.depart(o);assert.equal(val(r,'REAPER_SOUL'),soul);assert.ok(!g.girlDied);
  delete w.keywords.VERONICA_GOLDEN;r.keywords.VERONICA_GOLDEN={potency:1,count:null,sourceId:'veronica'};
  g.depart(r);
  assert.ok(val(w,'VERONICA_GOLDEN')&&!g.summons.length&&g.departed.includes(own)&&own.hp>0);
  assert.ok(!g.events.some(e=>e.type==='SUMMON_DEATH'));
});
test('카드별 최대 장착 수량',()=>{
  const g=make(),seen=new Set();
  for(let i=0;i<4000;i++){
    const n=1+i%6,plan=OMEN.planMoves(g,n),has=id=>plan.filter(c=>c.id===id).length;
    assert.equal(plan.length,n);assert.ok(plan.some(c=>['ATTACK','MULTI_ATTACK'].includes(c.type)));
    for(const [id,max] of Object.entries({'marian-sheep':1,'marian-blanket':1,'marian-lullaby':1,'marian-cushion':2,'marian-dodge':1}))assert.ok(has(id)<=max);
    plan.forEach(c=>seen.add(c.id));
  }
  assert.equal(seen.size,7);
});
test('몽트르의 시간 정지와 녹투아의 도발',()=>{
  const g=make(),u=g.getUnit('noctua'),v=g.getUnit('montre');
  // Taunt never points Marian at a sleeper.
  set(v,0);sleep(g,'noctua');g.boss.keywords.TAUNT={potency:1,count:null,sourceId:'noctua'};set(v,0);
  M.wake(g,u,'시험');set(u,9);g.boss.pending.push({id:'TAUNT',potency:1,sourceId:'noctua'});pass(g);
  assert.ok(val(u,SLEEP));
  for(const i of g.boss.intents)if(['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(i.card.type))assert.equal(i.targetId,'montre');
  v.keywords.MONTRE_SECOND={potency:12,count:null,sourceId:'montre'};v.mana=29;
  const stop=g.createCard(v,v.deck.concat(v.hand,v.discard).find(c=>c.id==='montre-stop'));
  assert.ok(g.playSpecial('montre',stop.uid).ok&&montre.frozen(g));
  // Stopped time accepts only its own cards.
  assert.ok(!g.playSpecial('montre',wakeCard(v).uid,'noctua').ok&&val(u,SLEEP));
  montre.auto(g);assert.ok(!montre.frozen(g)&&val(u,SLEEP));
  v.mana=29;assert.ok(g.playSpecial('montre',wakeCard(v).uid,'noctua').ok&&!val(u,SLEEP));
  // Taunt whose giver left for good is void.
  const h=make(),x=h.getUnit('noctua');h.boss.pending.push({id:'TAUNT',potency:1,sourceId:'noctua'});
  x.keywords[EROSION]={potency:2,count:null};set(h.getUnit('montre'),0);sleep(h,'noctua');
  assert.ok(h.departed.includes(x)&&!h.boss.keywords.TAUNT);
  // A sleeping Montre cannot stop time.
  const k=make(),m=k.getUnit('montre');set(k.getUnit('noctua'),0);sleep(k,'montre');m.keywords.MONTRE_SECOND={potency:12,count:null};
  assert.ok(!k.playSpecial('montre',k.createCard(m,stop).uid).ok);
});
test('재시작 초기화',()=>{
  const g=make(),u=g.getUnit('noctua');u.keywords[EROSION]={potency:2,count:null};sleep(g,'noctua','montre');
  assert.ok(g.departed.length);g.reset();
  assert.ok(!g.departed.length&&g.allies.length===2&&g.status==='PLANNING');
  for(const x of g.allies){assert.equal(val(x,CLOUD),1);for(const id of [SLEEP,EROSION,ETERNAL,LAND])assert.ok(!x.keywords[id]);assert.ok(!x.dream&&!x.sleep&&!x.gone);}
  assert.ok(!OMEN.moves.some(c=>c.uid||c.generated)&&!M.wakeCard.uid);
});
test('다른 보스에는 영향 없음',()=>{
  const g=new RaidBattle(seeded(3),{partyIds:['zeta','yvonne','xenia'],maxPartySize:3,encounter:bosses[0].encounters.OMEN});
  assert.ok(g.allies.every(u=>!val(u,CLOUD)&&!wakeCard(u)));
});
test('자유 편성 완주',()=>{
  const ids=HEROES.map(h=>h.id);
  for(let seed=1;seed<=45;seed++){
    const r=seeded(seed*7919),free=seed%3>0,party=free?ids.map(id=>[r(),id]).sort((a,b)=>a[0]-b[0]).slice(0,1+seed%4).map(x=>x[1]):['noctua','montre'];
    const g=make(party,free?CALAMITY:OMEN,seeded(seed));
    const discard=()=>{while(g.pendingDiscards.length){const q=g.pendingDiscards[0];assert.ok(g.chooseDiscard(q.ownerId,g.getUnit(q.ownerId).hand[0].uid).ok);}};
    for(let i=0;i<50&&g.status==='PLANNING';i++){
      for(const u of [...g.allies])if(wakeCard(u)&&r()<.3){const t=g.allies.find(x=>x!==u&&x.hp>0);if(t&&g.status==='PLANNING')g.playSpecial(u.id,wakeCard(u).uid,t.id);}
      discard();if(g.status!=='PLANNING')break;
      for(const x of g.boss.intents)if(x.card.type.endsWith('ATTACK'))assert.ok(g.getUnit(x.targetId)?.hp>0);
      g.autoAssign();g.resolveTurn();discard();
      for(const u of g.allies)if(u.hp>0)assert.ok(!val(u,SLEEP)&&!u.dream&&val(u,CLOUD)<=10);
      if(g.status==='REVIEW')g.nextTurn();
    }
    assert.ok(['WON','LOST','PLANNING'].includes(g.status));
  }
});
console.log('메리앤',count,'개 항목 통과');
