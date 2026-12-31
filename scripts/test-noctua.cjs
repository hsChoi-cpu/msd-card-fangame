const {deepStrictEqual:eq,ok}=require('node:assert');
const {RaidBattle,TRAINING_ENCOUNTER,HEROES,validateCard}=require('../.test-dist/engine.js');
const {cards:C,HEM}=require('../.test-dist/noctua.js');
let n=0;
function test(name,f){try{f();n++}catch(e){console.error('✗ '+name);throw e}}
const make=(rng=()=>.99,ids=['noctua'])=>{
 const g=new RaidBattle(rng,{partyIds:ids,encounter:{...TRAINING_ENCOUNTER,maxHp:5000}});
 const u=g.getUnit('noctua');u.hand=[];u.mana=u.maxMana;g.boss.keywords={};return {g,u,b:g.boss};
};
const hem=(t,k)=>{t.keywords[HEM]={potency:k,count:null,sourceId:'noctua'}};
const bleed=(t,p,c)=>{t.keywords.BLEED={potency:p,count:c}};
// One ally slot against one enemy attack.
function duel(card,{own=5,foe=3,power=1,clash=true,rng,setup}={}){
 const x=make(rng),{g,u,b}=x,c=g.createCard(u,card),s=u.slots[0];u.slots=[s];s.speed=own;
 b.intents=[{id:'i',ownerId:'boss',speed:foe,targetId:u.id,targetSlotId:s.id,card:{id:'m',name:'모의',type:'ATTACK',power,effects:[]}}];
 setup?.(x);
 if(!clash)b.intents=[];
 ok(g.assignCard(s.id,c.uid,clash?'i':undefined).ok);
 x.preview=g.previewPower(u,c,b,clash?b.intents[0]:undefined);
 g.resolveTurn();
 x.clash=g.events.find(e=>e.type==='CLASH');x.hits=g.events.filter(e=>e.type==='HIT'&&e.attackerId===u.id);
 return x;
}
test('능력치와 덱',()=>{
 const h=HEROES.find(x=>x.id==='noctua');
 eq([h.maxHp,h.maxMana,h.manaRegen,h.speed,h.deck.length],[138,24,2,[3,6],10]);
 ok(!h.deck.some(c=>c.id===C.flesh.id));
 const count={};for(const c of h.deck)count[c.name]=(count[c.name]??0)+1;
 eq(count,{'발도-殺':2,'쾌검':2,'첨검':1,'절명(絶命)':1,'시산혈하(尸山血河)':1,'본녀에게 오시게나':1,'꺄하하하하-!!':2});
 for(const c of [...h.deck,...h.generatedCards])eq(validateCard(c),[]);
});
test('과다출혈: 출혈 횟수 유지, 위력 증가, 마지막 횟수도 유지',()=>{
 const {g,b}=make();bleed(b,4,1);hem(b,2);const hp=b.hp;
 g.triggerUseStatuses(b);eq(b.hp,hp-4);eq([b.keywords.BLEED.potency,b.keywords.BLEED.count],[5,1]);
 delete b.keywords[HEM];g.triggerUseStatuses(b);ok(!b.keywords.BLEED);
 hem(b,1);g.endTurn();ok(!b.keywords[HEM]);
});
test('희열: 위력 5회·횟수 3회 제한, 아군 출혈 제외, 흡혈 예약',()=>{
 const {g,u,b}=make();bleed(b,1,50);hem(b,5);
 for(let i=0;i<8;i++)g.triggerUseStatuses(b);
 eq([u.keywords.BREATH.potency,u.keywords.BREATH.count],[5,4]);
 delete u.keywords.BREATH;g.turn++;bleed(u,1,5);g.triggerUseStatuses(u);ok(!u.keywords.BREATH);
 delete b.keywords[HEM];g.triggerUseStatuses(b);eq([u.keywords.BREATH.potency,u.keywords.BREATH.count],[1,1]);
 bleed(b,30,5);bleed(u,2,2);g.endTurn();ok(!u.pending.some(p=>p.id==='LIFESTEAL'));
 bleed(u,2,3);g.endTurn();eq(u.pending.filter(p=>p.id==='LIFESTEAL').map(p=>p.potency),[3]);
 g.activatePending(u);eq(u.keywords.LIFESTEAL.potency,3);
});
test('초감각과 발도술: 합 위력과 이후 공격, 미리보기 일치',()=>{
 const slow=duel(C.draw,{own:3,foe:6});eq([slow.preview,slow.clash.allyPower,slow.hits[0].power],[19,19,19]);
 const same=duel(C.draw,{own:5,foe:5});eq([same.preview,same.clash.allyPower,same.hits[0].power],[17,17,17]);
 eq(slow.u.keywords.BREATH.potency,2);eq([slow.b.keywords.BLEED.potency,slow.b.keywords.BLEED.count],[1,2]);
});
test('발도술: 먼저 사용하는 공격 한 장, 합 패배도 소모',()=>{
 const {g,u,b}=make();b.intents=[];g.turn=9;
 u.slots=[8,4].map((speed,i)=>({id:'s'+i,ownerId:u.id,speed,cardUid:null,targetIntentId:null}));
 const [a,z]=[g.createCard(u,C.draw),g.createCard(u,C.draw)];
 eq(g.previewPower(u,z,b),17);
 g.assignCard('s0',a.uid);g.assignCard('s1',z.uid);
 eq([g.previewPower(u,a,b),g.previewPower(u,z,b)],[17,14]);
 g.resolveTurn();eq(g.events.filter(e=>e.type==='HIT').map(e=>e.power),[17,14]);
 const lost=duel(C.draw,{power:90});eq(lost.hits.length,0);eq(lost.u.iaiTurn,1);
});
test('발도술 치명타와 치명타 피해량 1.4배',()=>{
 const x=duel(C.draw,{clash:false,rng:()=>0,setup:({u})=>{u.keywords.BREATH={potency:1,count:3}}});
 ok(x.hits[0].critical);eq(x.b.events,undefined);eq(x.hits[0].damage,Math.floor(17*1.2));
 const y=duel(C.draw,{clash:false,rng:()=>0,setup:({u,b})=>{u.keywords.BREATH={potency:1,count:3};hem(b,2)}});
 eq(y.hits[0].damage,Math.floor(17*1.4*1.1));eq(y.b.keywords[HEM].potency,2);
});
test('출혈 위력당 피해량, 30% 상한',()=>{
 for(const [p,rate] of [[5,1.1],[40,1.3]])eq(duel(C.draw,{clash:false,setup:({b})=>bleed(b,p,1)}).hits[0].damage,Math.floor(17*rate+1e-9));
});
test('쾌검',()=>{
 const x=duel(C.quick,{own:3,foe:6});eq([x.u.keywords.BREATH.potency,x.u.keywords.BREATH.count],[2,2]);ok(!x.b.keywords[HEM]);
 eq(x.u.pending.map(p=>[p.id,p.potency]),[['HASTE',1]]);
 const y=duel(C.quick,{own:8,foe:6});eq(y.u.keywords.BREATH.potency,1);eq(y.b.keywords.BLEED.count,2);
 ok(y.g.log.some(l=>l.text.includes('과다출혈 1 부여')));
});
test('첨검과 절명',()=>{
 const x=duel(C.thrust,{clash:false,setup:({u})=>{u.keywords.HASTE={potency:1,count:1}}});
 eq(x.hits[0].power,19);eq(x.u.keywords.BREATH.count,2);eq(x.b.keywords.BLEED.potency,1);
 const y=duel(C.sever,{clash:false,setup:({b})=>{bleed(b,5,5);b.hp=2000}});
 eq(y.hits[0].power,24);eq(y.hits[0].damage,Math.floor(24*1.5+1e-9));eq(y.b.keywords.BLEED.potency,7);
 const z=duel(C.sever,{clash:false,setup:({b})=>{b.hp=2001;bleed(b,4,5)}});eq(z.hits[0].damage,Math.floor(20*1.08));
 const k=duel(C.sever,{setup:({b})=>{b.hp=1}});eq(k.u.keywords.BREATH.potency,7);ok(k.u.pending.some(p=>p.id==='ATTACK_UP'&&p.potency===2));
});
test('시산혈하: 합에서만 위력 +5, 최대치면 광역 1회 재사용',()=>{
 const x=duel(C.carnage,{setup:({b})=>hem(b,5)});
 eq([x.preview,x.clash.allyPower],[23,23]);eq(x.hits.map(h=>h.power),[23,15]);
 eq([x.b.keywords.BLEED.potency,x.b.keywords.BLEED.count],[6,4]);eq(x.u.mana,23);
 eq(duel(C.carnage,{clash:false,setup:({b})=>hem(b,4)}).hits.map(h=>h.power),[18]);
});
test('시산혈하 재사용은 모든 적을 다시 공격',()=>{
 const x=duel(C.carnage,{clash:false,setup:({g,b})=>{
  g.front.roster.push({id:'x',name:'잡병',side:'ENEMY',summon:{id:'x',cards:[],passives:[]},hp:500,maxHp:500,speed:[1,1],keywords:{},pending:[],slots:[],intents:[],passives:[],bornTurn:0,firstAction:9});
  hem(b,5)}});
 eq(x.hits.map(h=>h.targetId),['boss','x','boss','x']);
});
test('본녀에게 오시게나: 즉시 도발, 합 재판정, 육참골단 생성과 소멸',()=>{
 const {g,u,b}=make(()=>.5,['zeta','noctua']),z=g.getUnit('zeta');
 z.hand=[];z.slots=[{id:'z',ownerId:'zeta',speed:2,cardUid:null,targetIntentId:null}];
 const m={id:'m',name:'모의',type:'ATTACK',power:1,effects:[]};
 b.intents=[0,1].map(i=>({id:'i'+i,ownerId:'boss',speed:5-i*4,targetId:'zeta',targetSlotId:'z',card:{...m}}));
 b.intents.push({id:'g',ownerId:'boss',speed:3,targetId:'boss',card:{...m,type:'GUARD'}});
 const a=g.createCard(z,{...m,id:'za',manaCost:0});ok(g.assignCard('z',a.uid,'i0').ok);
 const c=g.createCard(u,C.lure);
 eq(g.validTarget(u,c,z),false);ok(g.playSpecial('noctua',c.uid,'boss').ok);
 eq(b.keywords.TAUNT.sourceId,'noctua');eq(g.keywordLabel('TAUNT','noctua'),'도발-녹투아');eq(g.keywordLabel('TAUNT'),'도발');
 eq(b.intents.map(i=>i.targetId),['noctua','noctua','boss']);ok(b.intents.slice(0,2).every(i=>u.slots.some(s=>s.id===i.targetSlotId)));
 const s=z.slots[0];eq([s.targetIntentId,s.targetId,s.targetSlotId],[null,'boss','i0']);
 eq([u.keywords.VULNERABLE.potency,u.mana],[4,22]);eq(u.hand.map(x=>x.id),[C.flesh.id]);
 g.resolveTurn();ok(!u.hand.length&&!b.keywords.TAUNT);eq(g.events.filter(e=>e.type==='HIT'&&e.attackerId==='boss').map(e=>e.targetId),['noctua','noctua']);
});
test('더 빠른 슬롯의 합은 도발 뒤에도 유지',()=>{
 const {g,u,b}=make(()=>.5,['zeta','noctua']),z=g.getUnit('zeta');
 z.hand=[];z.slots=[{id:'z',ownerId:'zeta',speed:9,cardUid:null,targetIntentId:null}];
 b.intents=[{id:'i',ownerId:'boss',speed:5,targetId:'zeta',targetSlotId:'z',card:{id:'m',name:'m',type:'ATTACK',power:1,effects:[]}}];
 const a=g.createCard(z,{id:'za',name:'za',type:'ATTACK',power:5,manaCost:0,effects:[]});g.assignCard('z',a.uid,'i');
 g.provoke(b,u);eq([z.slots[0].targetIntentId,b.intents[0].targetId],['i','noctua']);
});
test('육참골단: 받는 피해, 확정 치명타, 도발 위력, 호흡 미소모',()=>{
 const run=setup=>duel(C.flesh,{power:20,setup});
 const x=run(({g,b,u})=>{g.provoke(b,u);u.keywords.BREATH={potency:3,count:2}});
 eq(x.g.events.find(e=>e.type==='HIT'&&e.targetId==='noctua').damage,22);
 eq([x.hits[0].power,x.hits[0].damage,x.hits[0].critical],[25,30,true]);eq(x.u.keywords.BREATH.count,2);
 eq(x.b.keywords.BLEED.potency,2);eq(x.b.pending.map(p=>[p.id,p.potency]),[['PARALYSIS',3],['DAMAGE_DOWN',2]]);
 const y=run();eq([y.hits[0].power,y.hits[0].damage],[20,24]);
});
test('꺄하하하하: 피격 예약과 과다출혈',()=>{
 const x=duel(C.laugh,{power:5});
 eq(x.u.pending.map(p=>[p.id,p.potency]),[['VULNERABLE',1],['DAMAGE_UP',1],['HASTE',2]]);eq(x.hits[0].power,14);
 ok(x.g.log.some(l=>l.text.includes('과다출혈 1 부여')));eq(x.u.iaiTurn,undefined);
});
test('봉인: 맹인만 활성, 속도 1, 고유 효과 정지',()=>{
 const {g,u,b}=make();u.keywords.EDEN_CHAIN={potency:1,count:null};u.keywords.HASTE={potency:9,count:1};
 eq(g.speedFor(u),1);eq(u.passives.map(p=>g.passiveSealed(u,p)),[true,true,true,false]);
 hem(b,3);bleed(b,2,2);eq(g.kw(b,HEM),0);g.triggerUseStatuses(b);eq(b.keywords.BLEED.count,1);ok(!u.keywords.BREATH);
 g.endTurn();eq(b.keywords[HEM].potency,3);
 delete u.keywords.EDEN_CHAIN;u.keywords.HASTE={potency:9,count:1};ok(g.speedFor(u)>=12);
});
test('무작위 전투 150회 완주',()=>{
 for(let k=0;k<150;k++){
  let s=k+1;const g=new RaidBattle(()=>(s=s*48271%2147483647)/2147483647,{partyIds:k%2?['noctua']:['noctua','pavel','yvonne'],encounter:TRAINING_ENCOUNTER});
  for(let t=0;t<12&&g.status==='PLANNING';t++){
   for(const u of g.allies)for(const c of [...u.hand])if(c.id===C.lure.id)g.playSpecial(u.id,c.uid,'boss');
   g.autoAssign();g.resolveTurn();g.pendingDiscards=[];g.nextTurn();
   ok((g.boss.keywords[HEM]?.potency??0)<=5);
  }
  ok(!g.events.some(e=>e.type==='EFFECT_LIMIT'||e.type==='INVALID_EFFECT_ACTION'));
 }
});
console.log('녹투아',n,'개 통과');
