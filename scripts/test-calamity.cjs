const assert=require('node:assert/strict');
require('../.test-dist/abaddon.js');
const {bosses,partyLimit,readProgress,recordClear,isUnlocked,isHeroUnlocked}=require('../.test-dist/raid.js');
const {RaidBattle,HEROES}=require('../.test-dist/engine.js');

// The same data as OMEN, except for the party. Marian's free party is covered in test-marian.cjs.
for(const boss of bosses.slice(0,4)){
  const {OMEN,CALAMITY}=boss.encounters,{fixedParty,...shared}=OMEN;
  assert.equal(fixedParty.length,3);
  assert.deepEqual(CALAMITY,shared);
  assert.ok(!('fixedParty' in CALAMITY));
}
for(let i=0;i<4;i++)assert.equal(partyLimit(i,'CALAMITY'),3);

// Normal progress now runs through the first four bosses, and heroes still come from OMEN only.
let p=readProgress(null);
for(let i=0;i<4;i++){
  const id=bosses[i].encounters.OMEN.fixedParty[0];
  assert.ok(isUnlocked(p,i,'OMEN')&&!isUnlocked(p,i,'CALAMITY')&&!isHeroUnlocked(p,id));
  p=recordClear(p,i,'OMEN');assert.ok(isUnlocked(p,i,'CALAMITY')&&isHeroUnlocked(p,id));
  p=recordClear(p,i,'CALAMITY');
}
assert.equal(p.regularClears,8);

const rng=seed=>()=>(seed=seed*16807%2147483647)/2147483647;
const play=(level,index,ids,seed)=>{
  const g=new RaidBattle(rng(seed),{partyIds:ids,maxPartySize:3,encounter:bosses[index].encounters[level]});
  for(let i=0;i<45&&g.status==='PLANNING';i++){
    while(g.pendingDiscards.length){const r=g.pendingDiscards[0],u=g.getUnit(r.ownerId);assert.ok(g.chooseDiscard(r.ownerId,u.hand[0].uid).ok);}
    g.autoAssign();g.resolveTurn();
    while(g.pendingDiscards.length){const r=g.pendingDiscards[0];assert.ok(g.chooseDiscard(r.ownerId,g.getUnit(r.ownerId).hand[0].uid).ok);}
    if(g.status==='REVIEW')g.nextTurn();
  }
  return g;
};
// Identical fights with the OMEN party: no boss rule may depend on the difficulty.
for(let index=0;index<4;index++)for(const seed of [3,11,29]){
  const ids=bosses[index].encounters.OMEN.fixedParty;
  const [a,b]=['OMEN','CALAMITY'].map(level=>play(level,index,[...ids],seed));
  assert.deepEqual([b.turn,b.status,b.boss.hp,b.log],[a.turn,a.status,a.boss.hp,a.log],bosses[index].name);
}
// Any party of one to three heroes can play against every boss.
let fights=0;
const pick=rng(77);
for(let index=0;index<4;index++)for(let n=0;n<30;n++){
  const pool=HEROES.map(h=>h.id),ids=[];
  while(ids.length<1+n%3)ids.push(pool.splice(Math.floor(pick()*pool.length),1)[0]);
  const g=play('CALAMITY',index,ids,100+n);
  assert.ok(g.turn>1||g.status!=='PLANNING',ids.join());
  assert.ok(Number.isFinite(g.boss.hp)&&g.allies.every(u=>Number.isFinite(u.hp)&&u.hp>=0),ids.join());
  fights++;
}
console.log(`PASS CALAMITY: shared data, progress, identical rules and ${fights} free parties`);
