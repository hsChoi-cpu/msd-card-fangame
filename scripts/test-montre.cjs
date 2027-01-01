const {deepStrictEqual:eq,ok}=require('node:assert');
const {RaidBattle,TRAINING_ENCOUNTER,HEROES,validateCard}=require('../.test-dist/engine.js');
const M=require('../.test-dist/montre.js'),{cards:C,SEC,STOP}=M;
const reha=require('../.test-dist/reha.js');
let n=0;
function test(name,f){try{f();n++}catch(e){console.error('✗ '+name);throw e}}
const make=({rng=()=>.99,ids=['montre'],hp=5000}={})=>{
 const g=new RaidBattle(rng,{partyIds:ids,encounter:{...TRAINING_ENCOUNTER,maxHp:hp}});
 const u=g.getUnit('montre');g.boss.keywords={};return {g,u,b:g.boss};
};
const sec=(u,v)=>{if(v!==undefined)u.keywords[SEC]={potency:v,count:null,sourceId:u.id};return M.seconds(u)};
const freeze=(x,s=12)=>{sec(x.u,s);const c=x.u.hand.find(c=>c.id===C.stop.id);const r=x.g.playSpecial('montre',c.uid);ok(r.ok,r.reason);return x};
const put=(x,...list)=>list.map(([c,t])=>{const r=M.reserve(x.g,c.id,t);ok(r.ok,c.name+': '+r.reason);return r.uid});
const hits=x=>x.g.events.filter(e=>e.type==='HIT'&&e.attackerId==='montre');
const kw=(u,k)=>[u.keywords[k]?.potency??0,u.keywords[k]?.count??0];
const due=(u,k)=>u.pending.filter(p=>p.id===k).reduce((s,p)=>s+p.potency,0);
const enemy=(x,...list)=>{x.b.intents=list.map((o,i)=>({id:'i'+i,ownerId:'boss',speed:3,targetId:'montre',targetSlotId:x.u.slots[0].id,...o,card:{id:'m'+i,name:'모의'+i,type:'ATTACK',power:10,effects:[],...o.card}}))};
const equip=(x,card,intent,slot=0)=>{const c=x.g.createCard(x.u,card);const r=x.g.assignCard(x.u.slots[slot].id,c.uid,intent);ok(r.ok,r.reason);return c};

test('능력치, 덱 10장, 카드 검증',()=>{
 const h=HEROES.find(x=>x.id==='montre');
 eq([h.maxHp,h.maxMana,h.manaRegen,h.speed,h.deck.length],[120,29,3,[2,5],10]);
 const count={};for(const c of h.deck)count[c.name]=(count[c.name]??0)+1;
 eq(count,{'마력탄':2,'예견된 결말':2,'사건 종결':1,'현장 분석':1,'용의자 관찰':1,'증거 수집':1,'긴급 체포':1,'함정 수사':1});
 for(const c of [...h.deck,...h.generatedCards])eq(validateCard(c),[]);
 eq(M.timeCards.map(c=>[c.name,c.seconds,c.uses]),[['사각으로',2,1],['^딸깍회피^',3,1],['반격 준비',3,1],['정지된 탄환',3,4],['결정적 증거',4,1],['체크메이트',6,1]]);
});
test('초침 6으로 시작, 2턴부터 +2, 최대 12',()=>{
 const x=make(),{g,u}=x;eq(sec(u),6);x.b.intents=[];
 g.resolveTurn();g.nextTurn();eq(sec(u),8);sec(u,11);x.b.intents=[];g.resolveTurn();g.nextTurn();eq(sec(u),12);
});
test('스탑: 매 턴 1장, 손패 수·버림·드로우 집계 제외, 조건과 비용',()=>{
 const x=make(),{g,u}=x;
 const stop=()=>u.hand.filter(c=>c.id===C.stop.id);
 eq(stop().length,1);eq(g.handSize(u),u.hand.length-1);
 sec(u,3);ok(!g.playSpecial('montre',stop()[0].uid).ok);eq(u.mana,29);
 const turn=g.turn,hand=JSON.stringify(u.hand.filter(c=>c.id!==C.stop.id));
 freeze(x,4);eq([u.mana,g.turn,kw(u,STOP)[0],sec(u)],[27,turn,1,4]);
 eq(stop().length,0);eq(JSON.stringify(u.hand),hand);ok(!u.discard.some(c=>c.id===C.stop.id));eq(u.usedThisTurn,0);
 ok(M.go(g).ok);eq(kw(u,STOP)[0],0);eq(JSON.stringify(u.hand),hand);eq(g.status,'PLANNING');
 const again=g.createCard(u,C.stop);sec(u,12);ok(!g.playSpecial('montre',again.uid).ok);
 x.b.intents=[];g.resolveTurn();g.nextTurn();eq(stop().length,1);
});
test('정지 중에는 초침 획득, 다른 카드, 장착, 지정, 자동 지정, 전투 시작이 모두 차단',()=>{
 const x=make({ids:['montre','zeta']}),{g,u}=x;enemy(x,{});
 const c=equip(x,C.bolt,'i0'),s=u.slots[0],z=g.getUnit('zeta');
 freeze(x,8);const before=JSON.stringify([s,x.b.intents,z.slots]);
 M.won(g,u,x.b);eq(sec(u),8);
 ok(!g.assignCard(z.slots[0].id,z.hand[0].uid).ok);ok(!g.manualTarget(s.id,'i0').ok);ok(!g.targetUnit(s.id,'boss'));
 g.unassign(s.id);g.unlink(s.id);ok(!g.autoAssign());g.resolveTurn();eq(g.status,'PLANNING');
 ok(!g.playSpecial('montre',g.createCard(u,C.watch).uid,'boss').ok);ok(!g.drawTrainingCard('montre-bolt','montre').ok);
 eq(JSON.stringify([s,x.b.intents,z.slots]),before);
 M.go(g);eq([s.cardUid,s.targetIntentId],[c.uid,'i0']);
});
test('예약: 비용, 횟수, 부족, 무효 대상은 소모 없음, 예약만으로 전투 효과 없음',()=>{
 const x=freeze(make()),{g,u,b}=x,hp=b.hp;
 ok(!M.reserve(g,C.bullet.id,'montre').ok);ok(!M.reserve(g,C.bullet.id).ok);eq(sec(u),12);
 put(x,[C.bullet,'boss'],[C.bullet,'boss'],[C.bullet,'boss'],[C.bullet,'boss']);
 eq([sec(u),M.usesLeft(u,C.bullet),b.hp,u.mana],[0,0,hp,27]);
 eq(M.blocked(g,u,C.angle),'초침이 부족합니다.');ok(/횟수/.test(M.blocked(g,u,C.bullet)));
 const one=freeze(make());put(one,[C.angle]);ok(!M.reserve(one.g,C.angle.id).ok);eq(sec(one.u),10);
});
test('취소는 고른 예약만, 초침·횟수 복원, 초기화, 순서 변경은 비용 없음, 0에서도 가능',()=>{
 const x=freeze(make()),{g,u}=x,ids=put(x,[C.bullet,'boss'],[C.bullet,'boss'],[C.bullet,'boss'],[C.bullet,'boss']);
 eq(sec(u),0);M.move(g,ids[3],0);eq(M.queue(u).map(r=>r.uid),[ids[3],ids[0],ids[1],ids[2]]);eq(sec(u),0);
 ok(M.cancel(g,ids[0]).ok);ok(!M.cancel(g,ids[0]).ok);eq([sec(u),M.usesLeft(u,C.bullet)],[3,1]);
 eq(M.queue(u).map(r=>r.uid),[ids[3],ids[1],ids[2]]);
 const mana=u.mana;M.clear(g);M.clear(g);eq([sec(u),M.queue(u).length,M.usesLeft(u,C.bullet),u.mana,kw(u,STOP)[0]],[12,0,4,mana,1]);
});
test('변경된 순서대로 실행: 사각으로는 뒤의 첫 공격에만, 증거는 이후 공격에 반영',()=>{
 const x=freeze(make()),{g,b}=x,ids=put(x,[C.mate,'boss'],[C.evidence,'boss'],[C.angle]);
 M.move(g,ids[0],2);eq(M.preview(x.u),{spent:12,left:0,kinds:3,power:6,speed:4,protection:0});
 M.go(g);const [h]=hits(x);
 // 22 + 종류 3 x 2 + 사각 3 = 31, x1.2, 취약 2 x1.2
 eq([h.power,h.damage],[31,Math.floor(31*1.2*1.2)]);eq(kw(b,'DEFENSE_DOWN')[0],2);eq(due(b,'PARALYSIS'),2);
 const y=freeze(make());put(y,[C.bullet,'boss'],[C.angle],[C.bullet,'boss'],[C.bullet,'boss']);M.go(y.g);
 eq(hits(y).map(h=>h.power),[12,15,12]);
});
test('정지된 탄환 4회는 독립된 마력탄 4회, 마력과 손패를 쓰지 않음',()=>{
 const x=freeze(make()),{g,u,b}=x,hand=u.hand.map(c=>c.uid),mana=u.mana,hp=b.hp;
 put(x,...Array(4).fill([C.bullet,'boss']));M.go(g);
 eq(hits(x).length,4);eq([u.mana,u.hand.map(c=>c.uid),u.discard.length,u.usedThisTurn],[mana,hand,0,0]);
 // 파열은 매번 발동하고 다시 부여된다.
 eq(hp-b.hp,48+1+1+1);M.go(g);eq(hits(x).length,4);
});
test('준비한 공격은 수비 카드를 발동시키지 않음',()=>{
 const x=freeze(make()),{g,b}=x;b.keywords.EVADE={potency:99,count:null};b.evadeSource={card:{id:'e',name:'e',type:'EVADE',power:99,effects:[]},ownerId:'boss'};
 b.counter={card:{id:'c',name:'c',type:'COUNTER',power:9,effects:[]},remaining:1,oneTimePower:0};
 put(x,[C.mate,'boss']);M.go(g);eq(hits(x).length,1);ok(b.counter&&b.keywords.EVADE);eq(x.u.hp,120);
});
test('사건 종결: 종류 수, 중복·취소 제외, 슬롯 카드에도 적용, 턴 종료 초기화, 보호 무시',()=>{
 const a=freeze(make());put(a,...Array(4).fill([C.bullet,'boss']));eq(M.preview(a.u).power,2);M.go(a.g);
 const c=a.g.createCard(a.u,C.closed);eq(a.g.finalPower(a.u,c),24);
 const x=make(),{g,u,b}=x;enemy(x,{});freeze(x);const ids=put(x,[C.angle],[C.dodge,'i0'],[C.ready],[C.evidence,'boss']);
 eq(M.preview(u).power,8);M.cancel(g,ids[2]);eq(M.preview(u).kinds,3);put(x,[C.ready]);M.go(g);
 u.angle=u.riposte=undefined;const d=g.createCard(u,C.closed);eq(g.finalPower(u,d),30);
 b.keywords={PROTECTION:{potency:5,count:3}};b.intents=[];ok(g.assignCard(u.slots[0].id,d.uid).ok);g.resolveTurn();
 eq(hits(x).at(-1).damage,30);g.nextTurn();eq(g.finalPower(u,g.createCard(u,C.closed)),22);
});
test('완벽한 알리바이: 슬롯 속도 즉시 증가, 나머지 버림, 공격 준비 여부, 봉쇄는 1 유지',()=>{
 const run=(setup,...list)=>{const x=make();enemy(x,{});freeze(x);setup?.(x);put(x,...list);const was=x.u.slots[0].speed;M.go(x.g);return [x.u.slots[0].speed-was,kw(x.u,'PROTECTION')[0],kw(x.u,'HASTE')[0]]};
 eq(run(null),[0,2,0]);eq(run(null,[C.angle]),[0,0,0]);
 eq(run(null,[C.dodge,'i0'],[C.ready],[C.evidence,'boss']),[3,2,0]);
 eq(run(null,[C.bullet,'boss'],[C.bullet,'boss'],[C.mate,'boss']),[4,0,0]);
 eq(run(x=>{x.u.keywords.LOCKDOWN={potency:1,count:null}},[C.mate,'boss']),[0,0,0]);
});
test('함정 수사: 돌입한 턴에만 위력 +3과 보호막 8',()=>{
 const run=stop=>{const x=make();enemy(x,{card:{power:20}});if(stop){freeze(x);M.go(x.g);}delete x.u.keywords.PROTECTION;equip(x,C.trap);x.g.resolveTurn();return [120-x.u.hp,hits(x)[0].power,kw(x.b,'RUPTURE'),due(x.b,'BIND')]};
 eq(run(false),[20,13,[2,2],1]);eq(run(true),[12,16,[2,2],1]);
});
test('^딸깍회피^: 지정한 공격만, 연속 공격 전 타격, 광역은 몽트르만',()=>{
 const x=make({ids:['montre','zeta']}),{g,u}=x,z=g.getUnit('zeta');
 enemy(x,{card:{type:'AREA_ATTACK',power:20}},{card:{type:'MULTI_ATTACK',hitCount:3,power:12}},{targetId:'zeta',targetSlotId:z.slots[0].id},{card:{type:'GUARD'}});
 freeze(x);eq(M.choices(g,u,C.dodge),['i0','i1']);put(x,[C.dodge,'i0']);M.go(g);delete u.keywords.PROTECTION;
 const hp=z.hp;g.resolveTurn();eq(u.hp,120-12);eq(z.hp,hp-30);
 const y=make();enemy(y,{card:{type:'MULTI_ATTACK',hitCount:3,power:12}},{});freeze(y);put(y,[C.dodge,'i0']);M.go(y.g);delete y.u.keywords.PROTECTION;y.g.resolveTurn();eq(y.u.hp,110);
 const e=make();enemy(e,{card:{type:'GUARD'}});freeze(e);ok(/공격이 존재하지/.test(M.blocked(e.g,e.u,C.dodge)));
});
test('^딸깍회피^와 합: 합은 진행, 패배해도 피격 없음, 반격 카드와 회피 성공도 발동하지 않음',()=>{
 const x=make(),{g,u}=x;enemy(x,{speed:1,card:{power:50}});equip(x,C.bolt,'i0');freeze(x);put(x,[C.dodge,'i0']);M.go(g);g.resolveTurn();
 eq(g.events.find(e=>e.type==='CLASH').result,'LOSE');eq(u.hp,120);
 const y=make();enemy(y,{});equip(y,C.trap);freeze(y);put(y,[C.dodge,'i0']);M.go(y.g);y.g.resolveTurn();eq([y.u.hp,hits(y).length],[120,0]);
});
test('반격 준비: 첫 공격자에게 한 번, 공격 카드 보정 적용, 기존 반격과 독립',()=>{
 const x=make(),{g,u,b}=x;enemy(x,{},{});freeze(x);put(x,[C.ready]);M.go(g);delete u.keywords.PROTECTION;u.keywords.ATTACK_UP={potency:2,count:1};g.resolveTurn();
 eq(hits(x).map(h=>h.power),[18]);eq(due(b,'ATTACK_DOWN')+kw(b,'ATTACK_DOWN')[0],1);ok(!u.riposte);
 const y=make();enemy(y,{});equip(y,C.trap);freeze(y);put(y,[C.ready]);M.go(y.g);y.g.resolveTurn();eq(hits(y).map(h=>h.cardId).sort(),['montre-ending','montre-trap']);
 const z=make();enemy(z,{});freeze(z);put(z,[C.dodge,'i0'],[C.ready]);M.go(z.g);z.g.resolveTurn();eq([z.u.hp,hits(z).length],[120,1]);
 const w=make();enemy(w,{speed:1,card:{power:1}});equip(w,C.bolt,'i0');freeze(w);put(w,[C.ready]);M.go(w.g);w.g.resolveTurn();eq(hits(w).map(h=>h.cardId),['montre-bolt']);
 w.g.nextTurn();w.b.intents=[];eq(w.u.riposte?.turn===w.g.turn,false);
});
test('사각으로가 남으면 그 턴의 다음 공격 카드에, 미사용이면 턴 종료 소멸',()=>{
 const x=make(),{g,u}=x;x.b.intents=[];const c=equip(x,C.ending);freeze(x);put(x,[C.angle]);M.go(g);eq(g.previewPower(u,c,x.b),19);g.resolveTurn();eq(hits(x).map(h=>[h.power,h.damage]),[[19,22]]);
 const y=make();y.b.intents=[];freeze(y);put(y,[C.angle]);M.go(y.g);y.g.resolveTurn();y.g.nextTurn();y.b.intents=[];eq(y.g.previewPower(y.u,equip(y,C.bolt),y.b),12);
});
test('스톱워치 합 승리 턴 당 2회, 명탐정은 동일 대상 2승에 한 번',()=>{
 const x=make(),{g,u,b}=x;sec(u,0);u.mana=10;
 M.won(g,u,b);eq([sec(u),u.mana],[1,10]);M.won(g,u,b);eq([sec(u),u.mana],[4,12]);M.won(g,u,b);M.won(g,u,b);eq([sec(u),u.mana],[4,12]);
 const y=make();enemy(y,{speed:1,card:{power:1}});equip(y,C.bolt,'i0');y.g.resolveTurn();eq(sec(y.u),7);
});
test('일반 카드 효과: 증거 수집, 긴급 체포, 현장 분석, 용의자 관찰',()=>{
 const x=make(),{g,u,b}=x;b.intents=[];equip(x,C.collect);g.resolveTurn();eq([sec(u),hits(x).length],[8,2]);
 const y=make();y.b.intents=[];y.b.keywords.BIND={potency:1,count:1};equip(y,C.arrest);y.g.resolveTurn();eq(hits(y)[0].power,18);eq([kw(y.b,'PARALYSIS')?.[0]??0,due(y.b,'BIND'),due(y.b,'DAMAGE_DOWN')],[0,2,1]);
 const z=make();enemy(z,{},{});equip(z,C.scene);z.g.resolveTurn();eq([sec(z.u),z.u.hp,due(z.u,'HASTE')],[7,120,1]);
 const w=make(),c=w.g.createCard(w.u,C.watch);ok(!w.g.playSpecial('montre',c.uid,'montre').ok);ok(w.g.playSpecial('montre',c.uid,'boss').ok);eq([due(w.b,'VULNERABLE'),due(w.b,'BIND')],[1,1]);
});
test('앞선 행동으로 보스가 쓰러지면 나머지 중단, 승리 처리, 초침 미반환',()=>{
 const x=freeze(make({hp:20})),{g,u}=x;put(x,...Array(4).fill([C.bullet,'boss']));M.go(g);
 eq([g.status,hits(x).length,sec(u),kw(u,STOP)[0]],['WON',2,0,0]);ok(!M.frozen(g));ok(/전투 종료/.test(g.fullLog()));
});
test('몽트르가 도중에 쓰러지면 남은 예약 취소',()=>{
 const x=freeze(make({ids:['montre','zeta']})),{g,u}=x;u.hp=1;u.keywords.BLEED={potency:5,count:5};put(x,[C.bullet,'boss'],[C.bullet,'boss']);M.go(g);
 eq([u.hp,hits(x).length,g.status],[0,0,'PLANNING']);ok(!M.frozen(g));
});
test('재시작하면 정지 상태와 예약이 남지 않음',()=>{
 const x=freeze(make()),{g}=x;put(x,[C.angle]);g.reset();const u=g.getUnit('montre');ok(!M.frozen(g)&&!u.keywords[STOP]);eq(sec(u),6);
});
test('붉은 사슬: 스탑 사용·생성 불가, 초침 고정',()=>{
 const x=make(),{g,u}=x;u.keywords.EDEN_CHAIN={potency:1,count:null,sourceId:'boss'};
 ok(g.useError(u,C.stop));M.won(g,u,x.b);eq(u.keywords[SEC].potency,6);eq(g.kw(u,SEC),0);
 u.hand=[];HEROES.find(h=>h.id==='montre').rules.onTurnHand(g,u);eq(u.hand.length,0);
});
test('재생 정보: 예약 행동마다 독립된 구간, 미리보기와 결과 일치',()=>{
 const x=freeze(make()),{g,b}=x;put(x,[C.evidence,'boss'],[C.angle],[C.mate,'boss']);
 const {frames}=g.capturePlayback(()=>M.go(g));
 eq(frames.filter(f=>f.event.type==='ACTION_START').map(f=>f.event.reservation.name),['결정적 증거','사각으로','체크메이트']);
 eq(frames.filter(f=>f.event.type==='ACTION_END').length,3);
 const last=frames.at(-1).units.find(v=>v.id==='boss');eq(last.hp,b.hp);
});
test('최면 상태: 초침별 자동 행동, 입력 대기 없음',()=>{
 const omen={...reha.entry.encounters.OMEN,fixedParty:undefined};
 for(const [s,names] of [[12,['결정적 증거','사각으로','체크메이트']],[10,['결정적 증거','체크메이트']],[9,['사각으로','체크메이트']],[6,['체크메이트']],[5,['사각으로','정지된 탄환']],[4,['결정적 증거']]]){
  const g=new RaidBattle(()=>.5,{partyIds:['montre','zeta','xenia'],encounter:omen});
  const u=g.getUnit('montre');u.side='ENEMY';u.keywords.HYPNOTIZED={potency:2,count:null,sourceId:'boss'};
  u.hand=[];g.createCard(u,C.stop);sec(u,s);g.boss.show=[];
  g.directing=true;try{reha.specials(g)}finally{g.directing=false}
  ok(!M.frozen(g));eq(g.status,'PLANNING');const show=g.boss.show;
  eq(show.find(e=>e.time==='go').detail.split('\n').map(t=>t.slice(3)),names);
  eq(show.filter(e=>/^초침/.test(e.detail??'')).length,names.length);ok(show.some(e=>e.time==='stop'));
  ok(g.events.filter(e=>e.type==='HIT'&&e.attackerId==='montre').every(e=>['zeta','xenia'].includes(e.targetId)));
 }
});
test('무작위 전투에서 정지 상태가 남지 않고 끝까지 진행',()=>{
 let seed=7;const rng=()=>(seed=seed*16807%2147483647)/2147483647;
 for(let k=0;k<25;k++){
  const g=new RaidBattle(rng,{partyIds:['montre','noctua','zeta'],encounter:{...TRAINING_ENCOUNTER,maxHp:900}}),u=g.getUnit('montre');
  for(let t=0;t<25&&g.status==='PLANNING';t++){
   const stop=u.hand.find(c=>c.id===C.stop.id);
   if(stop&&u.hp>0&&g.playSpecial('montre',stop.uid).ok&&M.frozen(g)){
    for(let i=0;i<9;i++){const c=M.timeCards[Math.floor(rng()*6)],o=M.choices(g,u,c);M.reserve(g,c.id,o[Math.floor(rng()*o.length)]);if(rng()<.2&&M.queue(u)[0])M.cancel(g,M.queue(u)[0].uid);}
    const p=M.preview(u);ok(p.spent+p.left<=12);M.go(g);
   }
   ok(!M.frozen(g));if(g.status!=='PLANNING')break;g.autoAssign();g.resolveTurn();g.nextTurn();ok(sec(u)>=0&&sec(u)<=12);
  }
 }
});
// Montre's 긴급 체포 is the only card that inflicts paralysis within a clash, so the shared rule is tested here.
test('마비: 합의 승패와 관계없이 사용한 카드마다 1 소모',()=>{
 const clashes=x=>x.g.events.filter(e=>e.type==='CLASH').map(e=>[e.allyPower,e.bossPower,e.result]);
 const card=(type,power)=>({id:'t'+type+power,name:'모의 '+type,type,power,manaCost:0,effects:[]});
 const clash=(type,mine,theirs,{boss=0,hero=0}={})=>{
  const x=make();enemy(x,{card:{power:theirs}});x.b.intents[0].targetId='montre';equip(x,card(type,mine),'i0');
  if(boss)x.b.keywords.PARALYSIS={potency:boss,count:null};if(hero)x.u.keywords.PARALYSIS={potency:hero,count:null};
  x.g.resolveLinked(x.u.slots[0],x.b.intents[0]);
  return [clashes(x)[0],kw(x.b,'PARALYSIS')[0],kw(x.u,'PARALYSIS')[0]];
 };
 // The enemy loses, wins and draws.
 eq(clash('ATTACK',15,20,{boss:2}),[[15,10,'WIN'],1,0]);
 eq(clash('ATTACK',15,40,{boss:2}),[[15,30,'LOSE'],1,0]);
 eq(clash('ATTACK',15,25,{boss:2}),[[15,15,'DRAW'],1,0]);
 // So does the girl.
 eq(clash('ATTACK',20,15,{hero:2}),[[10,15,'LOSE'],0,1]);
 eq(clash('ATTACK',40,15,{hero:2}),[[30,15,'WIN'],0,1]);
 eq(clash('ATTACK',20,15,{hero:1,boss:1}),[[10,5,'WIN'],0,0]);
 // An attack that runs into a guard is a used card as well.
 eq(clash('GUARD',30,15,{hero:2,boss:2}),[undefined,1,1]);
 // Only the next card is weakened, not every card of the turn.
 const x=make();enemy(x,{speed:5,card:{power:20}},{speed:1,card:{power:20}});x.b.keywords.PARALYSIS={potency:1,count:null};
 x.u.slots.push({...x.u.slots[0],id:'extra',cardUid:null});
 equip(x,card('ATTACK',15),'i0',0);equip(x,card('ATTACK',15),'i1',x.u.slots.length-1);x.g.resolveTurn();
 eq(clashes(x),[[15,10,'WIN'],[15,20,'LOSE']]);
 // Paralysis inflicted by winning the clash waits for the next card.
 const y=make();enemy(y,{card:{power:5}});equip(y,C.arrest,'i0');y.g.resolveLinked(y.u.slots[0],y.b.intents[0]);
 eq([clashes(y)[0][2],kw(y.b,'PARALYSIS')[0]],['WIN',1]);
});
test('집중과 사고 분산: 적도 합에서 카드를 쓰면 승패와 관계없이 소멸',()=>{
 const card=(power,type='ATTACK')=>({id:'t'+type+power,name:'모의',type,power,manaCost:0,effects:[]});
 const clash=(mine,theirs,status,type='ATTACK')=>{
  const x=make();enemy(x,{card:{power:theirs}});equip(x,card(mine,type),'i0');
  for(const [k,v] of Object.entries(status))x.b.keywords[k]={potency:v,count:null};
  x.g.resolveLinked(x.u.slots[0],x.b.intents[0]);
  const e=x.g.events.find(e=>e.type==='CLASH');
  return [e?.bossPower,e?.result,kw(x.b,'FOCUS')[0],kw(x.b,'DISTRACTION')[0]];
 };
 eq(clash(15,14,{DISTRACTION:2}),[12,'WIN',0,0]);
 eq(clash(15,20,{DISTRACTION:2}),[18,'LOSE',0,0]);
 eq(clash(15,17,{DISTRACTION:2}),[15,'DRAW',0,0]);
 eq(clash(15,10,{FOCUS:3}),[13,'WIN',0,0]);
 eq(clash(15,14,{FOCUS:3}),[17,'LOSE',0,0]);
 eq(clash(30,14,{FOCUS:3,DISTRACTION:1},'GUARD'),[undefined,undefined,0,0]);
 // Only the first of two clashes in a turn is affected.
 const x=make();enemy(x,{speed:5,card:{power:16}},{speed:1,card:{power:16}});x.b.keywords.DISTRACTION={potency:2,count:null};
 x.u.slots.push({...x.u.slots[0],id:'extra',cardUid:null});
 equip(x,card(15),'i0',0);equip(x,card(15),'i1',x.u.slots.length-1);x.g.resolveTurn();
 eq(x.g.events.filter(e=>e.type==='CLASH').map(e=>[e.bossPower,e.result]),[[14,'WIN'],[16,'LOSE']]);
});
console.log('몽트르 '+n+'개 통과');
