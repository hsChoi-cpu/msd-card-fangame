const assert=require('node:assert/strict');
const {RaidBattle,HEROES,SPIRITS}=require(process.cwd()+'/.test-dist/engine.js');
require(process.cwd()+'/.test-dist/abaddon.js');
const {bosses}=require(process.cwd()+'/.test-dist/raid.js');
let turns=0;
for(let i=0;i<42;i++){
 let seed=i+1;
 const rng=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 const encounter={...bosses[i%2].encounters.OMEN,fixedParty:undefined};
 const g=new RaidBattle(rng,{encounter,partyIds:['skadi','reaper',HEROES[i%7].id]});
 for(let j=0;j<10&&g.status==='PLANNING';j++){
   for(const d of SPIRITS)if(g.canSummon(g.boss,d))g.summon(g.boss,d);
   const [s,r]=g.allies;
   for(const h of [s,r])for(const c of h.hand.slice())if(['skadi-ready','reaper-summon'].includes(c.id))g.playSpecial(h.id,c.uid,h===s?'boss':r.id);
   g.autoAssign();g.resolveTurn();turns++;
   for(const u of g.units())assert(Number.isFinite(u.hp)&&u.hp>=0&&u.hp<=u.maxHp);
   if(g.status==='REVIEW')g.nextTurn();
 }
}
console.log('42 전투',turns,'턴 검증 통과');
