const assert=require('node:assert/strict');
const {RaidBattle,partySizeError,HEROES}=require('../.test-dist/engine.js');
const {partyLimit,difficulties,bosses}=require('../.test-dist/raid.js');
const fixtures=require('./test-fixtures.cjs');

const expected=[
  [3,3,6],[3,3,6],[3,3,6],[3,3,6],
  [2,4,6],[2,4,6],[2,4,6],[2,5,6],[3,5,6],[2,6,6],[1,6,6],[1,6,6]
];
const init=(n,limit=6)=>new RaidBattle(()=>.4,{partyIds:fixtures.slice(0,n),maxPartySize:limit});
assert.equal(bosses.length,expected.length);
for(const [index,row] of expected.entries()){
  for(const [column,difficulty] of difficulties.entries()){
    const limit=partyLimit(index,difficulty);
    assert.equal(limit,row[column],`Boss ${index+1} · ${difficulty}`);
    assert.throws(()=>init(0,limit),/최소 1명/);
    assert.equal(partySizeError(1,limit),'');
    assert.equal(partySizeError(limit,limit),'');
    assert.throws(()=>new RaidBattle(()=>0,{
      partyIds:[...fixtures,'test-extra'].slice(0,limit+1),maxPartySize:limit
    }),new RegExp(`최대 ${limit}명`));
    for(let n=1;n<=limit;n++){
      const g=init(n,limit);
      assert.equal(g.allies.length,n);
      assert.equal(g.boss.intents.length,n);
      assert.ok(g.allies.every(ally=>ally.slots.length===1&&ally.hand.length===3));
    }
  }
}
assert.throws(()=>partyLimit(-1,'OMEN'),RangeError);
assert.throws(()=>partyLimit(12,'OMEN'),RangeError);
assert.throws(()=>partyLimit(1.5,'OMEN'),RangeError);
assert.throws(()=>partyLimit(0,'UNKNOWN'),RangeError);
assert.equal(partySizeError(2,partyLimit(9,'CALAMITY')),'');
assert.match(partySizeError(2,partyLimit(10,'OMEN')),/최대 1명/);

const bonus=(g)=>g.events.filter(e=>e.type==='SLOT_BONUS_DRAW'&&e.turn===g.turn);
for(let n=1;n<=6;n++){
  const g=init(n,n);
  assert.deepEqual(bonus(g),[]);
  for(let turn=2;turn<=8;turn++){
    const previous=new Map(g.allies.map(ally=>[ally.id,ally.hand.map(card=>card.uid)]));
    const expectedReceiver=turn<=7-n?g.allies[(turn-2)%n].id:null;
    const expectedCard=expectedReceiver?g.getUnit(expectedReceiver).deck.at(-1).uid:null;
    g.endTurn();
    g.startTurn();
    const total=Math.min(6,n+turn-1);
    assert.equal(g.boss.intents.length,total);
    assert.deepEqual(g.allies.map(u=>u.slots.length),Array.from({length:n},(_,i)=>
      Math.floor(total/n)+(i<total%n?1:0)));
    assert.deepEqual(bonus(g).map(e=>[e.ownerId,e.slotsGained,e.count]),expectedReceiver?[[expectedReceiver,1,1]]:[]);
    for(const u of g.allies){
      const hand=u.hand.map(card=>card.uid);
      const wanted=previous.get(u.id);
      // One-person raids can reach eight cards before the existing overflow rule applies.
      if(wanted.length<7||u.id!==expectedReceiver)
        assert.deepEqual(hand,u.id===expectedReceiver?[...wanted,expectedCard]:wanted);
      else assert.equal(hand.length,7);
      assert.ok(u.hand.every(card=>card.uid.startsWith(u.id+'-')));
    }
  }
}
{
  const g=init(2,3),[first,second]=g.allies;
  const swapIn=first.deck.at(-1);
  first.lastTurnUsed=2;second.lastTurnUsed=1;
  const hand=[first.hand.length,second.hand.length];
  g.startTurn();
  assert.deepEqual([first.hand.length,second.hand.length],[hand[0]+3,hand[1]+1]);
  assert.ok(first.hand.includes(swapIn));
  const before=first.hand.slice();
  const slots=first.slots.slice();
  g.prepareAlliedSlots(g.allies);
  assert.deepEqual(first.hand,before);
  assert.deepEqual(first.slots,slots);
  assert.equal(bonus(g).length,1);
  g.reset();
  assert.equal(g.turn,1);
  assert.deepEqual(bonus(g),[]);
}
{
  const g=init(2),[first,second]=g.allies;
  first.hp=0;
  g.startTurn();
  assert.equal(second.slots.length,3);
  assert.deepEqual(bonus(g).map(e=>[e.ownerId,e.count]),[[second.id,1]]);
  g.startTurn();g.startTurn();g.startTurn();
  assert.equal(second.slots.length,6);
  g.startTurn();assert.deepEqual(bonus(g),[]);
}
{
  const g=init(3),[first,second,third]=g.allies;
  g.startTurn();
  g.allies=[second,first,third];
  g.startTurn();
  assert.deepEqual(bonus(g).map(e=>e.ownerId),[second.id]);
  assert.deepEqual(g.allies.map(u=>u.slots.length),[2,2,1]);
}
{
  const g=init(2),[first,second]=g.allies;
  first.deck=[];
  first.discard=[{...first.hand[0],uid:'recycle-from-own-discard'}];
  second.deck.push({...second.hand[0],uid:'untouched'});
  g.startTurn();
  assert.equal(first.hand.at(-1).uid,'recycle-from-own-discard');
  assert.equal(second.deck.at(-1).uid,'untouched');
  second.discard=[];second.deck=[];
  g.startTurn();
  assert.deepEqual(bonus(g).map(e=>[e.ownerId,e.count]),[[second.id,0]]);
  assert.equal(second.hand.length,3);
}
{
  const g=init(2),[first]=g.allies;
  first.hand.splice(1);
  const mana=first.mana;
  g.startTurn();
  assert.equal(first.hand.length,3);
  assert.equal(first.mana,mana-1);
  assert.equal(bonus(g)[0].count,1);
  assert.ok(g.events.some(e=>e.type==='HAND_REPLENISHED'&&e.ownerId===first.id&&e.count===1));
}
{
  const g=new RaidBattle(()=>.2,{partyIds:['zeta','yvonne'],maxPartySize:3});
  const zeta=g.getUnit('zeta');
  const original=HEROES[0].deck.find(card=>card.id==='zeta-cast-attack');
  zeta.deck.push({...structuredClone(original),uid:'bonus-cast'});
  const length=zeta.hand.length;
  g.startTurn();
  const drawn=zeta.hand.find(card=>card.uid==='bonus-cast');
  assert.ok(drawn);
  assert.equal(drawn.cast.turn,g.turn);
  assert.ok(drawn.cast.trigger&&drawn.cast.keyword);
  assert.equal(zeta.hand.length,length+1);
  assert.equal(original.cast,undefined);
}
console.log('PASS V6.7.1: all 36 raid party limits and slot draw regressions');
