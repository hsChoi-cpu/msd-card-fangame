const assert=require('node:assert/strict');
const {RaidBattle}=require('../.test-dist/engine.js');
const {encounters}=require('../.test-dist/abaddon.js');
const seed=()=>{let x=1234;return ()=>((x=(1664525*x+1013904223)>>>0)/2**32);};
const prep=()=>{
  const g=new RaidBattle(seed(),{encounter:encounters.OMEN,partyIds:['zeta','yvonne','xenia']});
  for(const ally of g.allies){
    const card=ally.hand.find(c=>c.type!=='SPECIAL'&&g.manaCost(ally,c)<=ally.mana);
    if(card)g.assignCard(ally.slots[0].id,card.uid);
  }
  const intent=g.boss.intents.find(item=>item.card.type==='ATTACK');
  if(intent)g.linkIntent(intent.targetSlotId,intent.id);
  return g;
};
const enabled=prep(),disabled=prep();
const {frames}=enabled.capturePlayback(()=>enabled.resolveTurn());
disabled.resolveTurn();
assert.deepEqual(enabled.events,disabled.events);
assert.deepEqual(enabled.log,disabled.log);
assert.deepEqual(enabled.allies,disabled.allies);
assert.deepEqual(enabled.boss,disabled.boss);
assert.equal(enabled.status,disabled.status);
assert.equal(frames[0].event.type,'PLAYBACK_START');
assert.equal(frames.at(-1).event.type,'PLAYBACK_END');
const actionStarts=frames.filter(frame=>frame.event.type==='ACTION_START').map(frame=>frame.event.speed);
assert.deepEqual(actionStarts,[...actionStarts].sort((a,b)=>b-a));
assert.equal(frames.filter(frame=>frame.event.type==='ACTION_END').length,actionStarts.length);
assert.equal(frames.filter(frame=>frame.event.type==='TURN_END').length,1);
assert.equal(frames.filter(frame=>frame.event.type==='HIT').length,enabled.events.filter(event=>event.type==='HIT').length);
for(const frame of frames.filter(frame=>frame.event.type==='CARD_READY')){
  assert.ok(frame.event.card.name);
  assert.ok(Number.isFinite(frame.event.card.power));
}
const before=structuredClone(frames[0].units);
enabled.nextTurn();disabled.nextTurn();
assert.deepEqual(enabled.allies,disabled.allies);
assert.deepEqual(enabled.boss,disabled.boss);
assert.deepEqual(frames[0].units,before);

const terminal=prep();
const target=terminal.allies[0],attacker=terminal.boss;
for(const ally of terminal.allies)if(ally!==target)ally.hp=0;
target.hp=1;
delete target.keywords.SHIELD;
const targetSlot=target.slots[0];
targetSlot.cardUid=null;
attacker.intents=[{id:'lethal',card:{id:'test',name:'시험 공격',type:'ATTACK',power:999,effects:[]},
  ownerId:'boss',targetId:target.id,targetSlotId:targetSlot.id,speed:99}];
const history=terminal.capturePlayback(()=>terminal.resolveTurn()).frames;
assert.equal(history[0].units.find(unit=>unit.id===target.id).hp,1);
assert.equal(history.find(frame=>frame.event.type==='HIT').units.find(unit=>unit.id===target.id).hp,0);
assert.equal(terminal.status,'LOST');
terminal.nextTurn();
assert.equal(terminal.turn,1);
console.log('PASS V6.8.2 playback: speed order, immutable snapshots, death, terminal state and identical combat with recording enabled or disabled');
