const {HEROES,PASSIVES}=require('../.test-dist/engine.js');
const ids=Array.from({length:6},(_,i)=>`test-unit-${i+1}`);
const deck=Array.from({length:10},(_,i)=>({
  id:`test-card-${i%6}`,name:`Test card ${i%6}`,type:'ATTACK',power:10,manaCost:2,effects:[]
}));
for(const id of ids)HEROES.push({
  id,name:id,role:'test',symbol:'',color:'#fff',maxHp:100,
  maxMana:14,manaRegen:4,speed:[2,6],deck
});
const manaPassive=(value,trigger)=>({
  id:`test-mana-${value}`,name:'Fixture mana',type:'SPECIAL',power:0,effects:[
    {trigger,action:'RESTORE_MANA',value}
  ]
});
PASSIVES[ids[2]]=manaPassive(1,'ON_CLASH_WIN');
PASSIVES[ids[5]]=manaPassive(1,'ON_TURN_START');
module.exports=ids;
