(function(root:any){
const CLOUD='MARIAN_CLOUD',SLEEP='MARIAN_SLEEP',EROSION='MARIAN_EROSION',ETERNAL='MARIAN_ETERNAL',LAND='MARIAN_LAND'
const limits={[CLOUD]:10,[SLEEP]:1,[EROSION]:3,[ETERNAL]:1,[LAND]:1}
const keywords={
  [CLOUD]:{name:'꿈구름',
    flavor:'"반짝이는 별빛을 머금은 안개."\n"어쩐지 눈꺼풀이 무거워지는 것 같다."',
    tooltip:'-최댓값 10\n이 키워드의 수치에 따라 매 턴 시작 시 다음과 같은 효과를 얻음.\n-1~3:효과 없음\n-4~6:속박 1\n-7~9:속박 2, 사고 분산 1\n-10:수면 상태에 돌입함.\n수치가 최대치에 도달하였다면 더 이상 감소하지 않음.\n수치가 최대치에 도달하였다면 다음 턴 시작 시 이 키워드를 전부 제거하고 수면을 얻음.\n수면을 보유하고 있다면 이 키워드를 얻을 수 없음.'},
  [SLEEP]:{name:'수면',
    flavor:'"새근... 새근..."',
    tooltip:'-최댓값 1\n이 키워드를 얻었다면 즉시 행동 불능을 얻음.\n이 키워드를 보유하고 있는 동안 꿈구름을 얻을 수 없음.\n턴 종료 시 이 키워드와 이 키워드의 효과로 얻은 행동 불능이 제거됨.'},
  [EROSION]:{name:'몽식(夢蝕)',
    flavor:'"깨어있는 시간이 점점 짧아진다."\n"정말로, 지금은 깨어있는 게 맞을까?"',
    tooltip:'-최댓값 3\n이 키워드는 외부 효과로 인해 제거되지 않음.\n수면 상태에 돌입할 때마다 수치 1 증가.\n수치가 최대치에 도달하였다면 영원한 꿈을 얻음.'},
  [ETERNAL]:{name:'영원한 꿈',
    flavor:'"꿈속에서는 뭐든지 할 수 있어."',
    tooltip:'-최댓값 1\n이 키워드는 외부 효과로 인해 제거되지 않음.\n이 키워드를 보유한 대상은 이번 전투에서 영구적으로 이탈함.\n이 효과로 전투에서 이탈한 대상은 사망한 것으로 취급하지 않음.'},
  [LAND]:{name:'꿈나라',
    tooltip:'-최댓값 1\n메리앤이 만들어낸 꿈을 꾸고 있는 상태.\n수면 상태에서 벗어날 시 현재 꾸고 있는 꿈의 효과가 발동하며 이 키워드가 제거됨.'}
}
const passive=(id:string,name:string,description:string,flavor?:string):CardDefinition=>
  ({id:'marian-'+id,name,type:'SPECIAL',power:0,effects:[],description,...(flavor?{flavor}:{})})
const card=(id:string,name:string,type:CardType,power:number,description:string,extra:Partial<CardDefinition>={}):CardDefinition=>
  ({id:'marian-'+id,name,type,power,effects:[],description,...extra})
const passives=[
  passive('cloud','꿈구름','전투 시작 시 모든 적에게 꿈구름 1 부여.\n매 턴 종료 시 모든 적에게 꿈구름 1 부여.\n자신의 공격 카드 적중 시 대상에게 꿈구름 1 추가 부여.\n꿈구름의 수치가 최대치에 도달하였다면 더 이상 감소하지 않음.\n꿈구름의 수치가 최대치에 도달하였다면 다음 턴 시작 시 해당 대상이 수면을 얻음.\n수면을 보유한 대상에게는 꿈구름을 부여하지 않음.',
    '"몽실몽실~ 폭신폭신~"'),
  passive('play','꿈놀이','적이 수면 상태에 돌입하였다면 해당 대상에게 꿈나라를 부여함.\n꿈나라를 부여하였다면 다음 꿈 중 무작위로 하나를 선정함.\n-과자로 만든 집\n-구름 위의 소풍\n-다시 만난 사람\n-끝없는 추락\n-길 잃은 아이\n-침대 밑의 괴물\n해당 꿈의 효과는 수면 상태가 해제되었을 때 발동함.\n메리앤의 감소한 체력 비율만큼 악몽이 선정될 확률이 증가함.',
    '"오늘은 무슨 꿈을 꾸게 해줄까?"\n"맛있는 과자가 잔뜩 있는 꿈? 아니면..."\n"무서운 괴물이 쫓아오는 꿈!"'),
  passive('awake','정신 각성',"매 턴 시작 시 모든 마법소녀의 손패에 '정신 차려!'를 생성함.\n꿈구름을 보유한 대상이 체력 피해를 입었다면 꿈구름이 1 감소함.\n꿈구름의 수치가 5 이상인 대상이 메리앤과의 합에서 승리하였다면 꿈구름이 1 감소함."),
  passive('hush','쉿! 깨버리잖아!','수면을 보유한 적에게 공격을 지정하지 않음.\n수면을 보유한 적이 존재한다면 턴 시작 시 보호 2, 재생 3을 얻음.\n자신이 사용하는 광역 공격 카드의 효과가 수면 상태를 보유한 대상에게 적용되지 않음.',
    '"쉿! 이제 겨우 잠들었단 말이야!"\n"깨워버리면 메리앤이 화낼 거야!"'),
  passive('deep','깊은 잠','적이 수면 상태에 돌입할 때마다 해당 대상에게 몽식(夢蝕)을 1 부여함.\n몽식(夢蝕)의 수치가 최대치에 도달하였다면 해당 대상에게 영원한 꿈을 부여함.\n전장에 존재하는 모든 생존 마법소녀가 영원한 꿈을 보유하고 있다면 즉시 전투에서 승리함.',
    '"그리고 모두모두 행복하게 살았답니다."')
]
const C={
  butt:card('butt','메리메리 박치기!','ATTACK',13,'[사용 시] 대상에게 꿈구름 1 부여.\n[적중 시] 다음 턴 시작 시 속박 1 부여.'),
  barrage:card('barrage','탄막 놀이','ATTACK',11,'[사용 시] 대상에게 꿈구름 1 부여.\n[적중 시] 대상이 보유한 꿈구름의 수치가 5 이상이라면 다음 턴 시작 시 마비 1 부여.',
    {flavor:'"반짝반짝~ 별님들이 쏟아져요!"'}),
  sheep:card('sheep','양떼가 몰려온다!','MULTI_ATTACK',12,'1타&2타&3타\n[적중 시] 꿈구름 1 부여.',{hitCount:3}),
  blanket:card('blanket','이불 덮어줄게!','ATTACK',10,'대상이 보유한 꿈구름의 수치당 이 카드의 위력이 1 증가함.(최대 6)\n[합 승리 시] 꿈구름 2 부여.\n[합 패배 시] 대상의 꿈구름 2 감소.\n[적중 시] 꿈구름 1 부여.',
    {flavor:'"이제 다같이 코~ 하고 자는 거야?"'}),
  lullaby:card('lullaby','별빛 자장가','AREA_ATTACK',14,'[사용 시] 모든 적에게 꿈구름 1 부여.\n[합 패배 시] 모든 적의 꿈구름 1 감소.\n[적중 시] 다음 턴 시작 시 사고 분산 1 부여.',
    {flavor:'"잘 자라~ 우리 아가~ 앞뜰과 뒷동산에~"'}),
  cushion:card('cushion','푹신푹신!','GUARD',19,'[피격 시] 자신을 공격한 대상에게 꿈구름 1 부여.(턴 당 최대 2회)',{reactiveGuard:true}),
  dodge:card('dodge','우와앗!','EVADE',15,'[회피 성공 시] 자신을 공격한 대상에게 꿈구름 1 부여.(턴 당 최대 3회)\n[회피 실패 시] 다음 턴 시작 시 방어력 감소 2 얻음.',
    {flavor:'"으으... 메리 때리지 마세요!"'})
}
const moves:CardDefinition[]=Object.values(C)
// Copies Marian may equip in one turn.
const copies:Record<string,number>={[C.sheep.id]:1,[C.blanket.id]:1,[C.lullaby.id]:1,[C.cushion.id]:2,[C.dodge.id]:1}
const wakeCard:CardDefinition=card('wake','정신 차려!','SPECIAL',0,
  '자신을 제외한 아군 마법소녀를 대상으로만 사용할 수 있음.\n이 카드는 손패의 카드 수를 차지하지 않음.\n이 카드는 사용 시 카드 버림 목록으로 가지 않음.\n이 카드는 턴 종료 시 소멸함.\n[사용 시] 지정한 대상의 꿈구름 3 감소.\n[사용 시] 지정한 대상이 수면을 보유하고 있다면 대신 수면 및 수면에 의해 부여된 행동 불능을 제거함.',
  {manaCost:3,specialTarget:'ALLY',otherAlly:true,freeHand:true,expiresAtTurnEnd:true})

interface Dream {id:string;name:string;nightmare:boolean;description:string;flavor?:string;run:(b:any,u:Combatant)=>void}
const later=(b,u,id,potency)=>b.queueKeyword(u,id,{potency,sourceId:'boss'})
const dreams:Dream[]=[
  {id:'marian-dream-candy',name:'과자로 만든 집',nightmare:false,description:'자신의 체력을 20 회복함.\n꿈구름 3 얻음.',
    flavor:'"벽도 과자고, 지붕도 과자고, 창문도 과자야!"\n"전부 먹어도 괜찮아!"',
    run:(b,u)=>{b.executeEffectAction({action:'HEAL',target:'TARGET',value:20},b.boss,u);cloud(b,u,3)}},
  {id:'marian-dream-picnic',name:'구름 위의 소풍',nightmare:false,description:'자신의 마력을 6 회복함.\n꿈구름 3 얻음.',
    run:(b,u)=>{b.executeEffectAction({action:'RESTORE_MANA',target:'TARGET',value:6},b.boss,u);cloud(b,u,3)}},
  {id:'marian-dream-reunion',name:'다시 만난 사람',nightmare:false,description:'다음 턴 시작 시 위력 증가 2 얻음.\n꿈구름 4 얻음.',
    run:(b,u)=>{later(b,u,'POWER_UP',2);cloud(b,u,4)}},
  {id:'marian-dream-fall',name:'끝없는 추락',nightmare:true,description:'자신의 최대 체력의 10%만큼 고정 피해를 입음.\n다음 턴 시작 시 신속 3 얻음.',
    run:(b,u)=>{b.dealEffectDamage(u,u,Math.floor(u.maxHp*.1),{exact:true,kind:'KEYWORD',label:'끝없는 추락'});later(b,u,'HASTE',3)}},
  {id:'marian-dream-lost',name:'길 잃은 아이',nightmare:true,description:'다음 턴 시작 시 사고 분산 3, 취약 2를 얻음.',
    run:(b,u)=>{later(b,u,'DISTRACTION',3);later(b,u,'VULNERABLE',2)}},
  {id:'marian-dream-monster',name:'침대 밑의 괴물',nightmare:true,description:'다음 턴 시작 시 마비 2, 공격력 증가 2를 얻음.',
    run:(b,u)=>{later(b,u,'PARALYSIS',2);later(b,u,'ATTACK_UP',2)}}
]
const kindOf=(d:Dream)=>d.nightmare?'악몽':'달콤한 꿈'
const dreamOf=(u:Combatant|undefined)=>dreams.find(d=>d.id===u?.dream)
const val=(u:Combatant|undefined,k:string)=>u?.keywords[k]?.potency??0
// Every difficulty of Marian shares this effect handler.
const active=b=>b.encounter.onEffect===onEffect
const asleep=(u:Combatant|undefined)=>val(u,SLEEP)>0
const girls=b=>b.allies.filter(u=>u.hp>0)
const put=(u:Combatant,k:string,n:number)=>{u.keywords[k]={potency:n,count:null,sourceId:'boss'}}
const nightmareChance=b=>Math.max(0,Math.min(1,1-b.boss.hp/b.boss.maxHp))

/** Returns whether the value changed, so "per turn" triggers only count real gains. */
function cloud(b,u:Combatant|undefined,n:number,label?:string):boolean {
  if(!u||u.hp<=0||!b.allies.includes(u)||asleep(u))return false
  const old=val(u,CLOUD)
  // At the maximum the sleep can no longer be averted.
  if(n<0&&old>=limits[CLOUD]){b.note(u.name+': 꿈구름 최대치 · 감소하지 않음'+(label?' ('+label+')':''));return false}
  const now=Math.max(0,Math.min(limits[CLOUD],old+n))
  if(now===old)return false
  const run=()=>{if(now)put(u,CLOUD,now);else delete u.keywords[CLOUD]}
  if(label)b.auditEffect(b.boss,label,run);else run()
  return true
}
function init(b){
  if(active(b))for(const u of girls(b))cloud(b,u,1,'꿈구름 · 전투 시작')
}
function fallAsleep(b,u:Combatant){
  const note=(s:string)=>b.note(u.name+': '+s)
  b.auditEffect(b.boss,'수면 돌입',()=>{
    delete u.keywords[CLOUD]
    put(u,SLEEP,1)
    // Only an incapacity that the sleep itself caused ends with the sleep.
    const own=!val(u,'INCAPACITATED')
    u.sleep={own}
    if(own)b.apply(u,'INCAPACITATED',{potency:1,count:1,sourceId:'boss'})
    note('수면 돌입 · 꿈구름 전부 제거')
    put(u,EROSION,Math.min(limits[EROSION],val(u,EROSION)+1))
  })
  note('몽식(夢蝕) '+val(u,EROSION)+'/'+limits[EROSION])
  if(val(u,EROSION)>=limits[EROSION]){
    clearSleep(b,u)
    b.auditEffect(b.boss,'깊은 잠',()=>put(u,ETERNAL,1))
    note('영원한 꿈 획득 · 이번 전투에서 영구 이탈 (체력 '+u.hp+'/'+u.maxHp+' 유지)')
    b.depart(u)
    return
  }
  const chance=nightmareChance(b),nightmare=b.rng()<chance
  const options=dreams.filter(d=>d.nightmare===nightmare),dream=options[b.randint(0,options.length-1)]
  u.dream=dream.id
  b.auditEffect(b.boss,'꿈놀이',()=>put(u,LAND,1))
  note('꿈 선정 · 악몽 확률 '+(chance*100).toFixed(1)+'% (메리앤 체력 '+b.boss.hp+'/'+b.boss.maxHp+') → '+kindOf(dream)+' · '+dream.name)
}
function clearSleep(b,u:Combatant){
  delete u.keywords[SLEEP]
  if(u.sleep?.own&&val(u,'INCAPACITATED'))(root.RaidExpansion??require('./expansion.js')).endIncapacity(b,u)
  delete u.sleep
}
/** A girl who dies in her sleep never sees the dream through. */
function death(u:Combatant){
  delete u.keywords[SLEEP];delete u.keywords[LAND];delete u.sleep;delete u.dream
}
function wake(b,u:Combatant,reason:string){
  if(!asleep(u))return
  const dream=dreamOf(u)
  b.auditEffect(b.boss,'수면 해제 · '+reason,()=>clearSleep(b,u))
  b.note(u.name+': 수면 해제 · '+reason+(val(u,'INCAPACITATED')?' · 다른 효과의 행동 불능 유지':''))
  if(dream){
    b.note(u.name+': 꿈의 효과 발동 · '+kindOf(dream)+' · '+dream.name+' · '+dream.description.replace('\n',' '))
    b.auditEffect(b.boss,'꿈나라 · '+dream.name,()=>dream.run(b,u))
  }
  b.auditEffect(b.boss,'꿈나라 종료',()=>{delete u.keywords[LAND]})
  delete u.dream
}
/** Turn start, before speeds, slots and attack targets. True when every surviving girl is gone. */
function start(b):boolean {
  if(!active(b))return false
  const boss=b.boss
  boss.cushions=0;boss.dodges=0
  for(const u of girls(b)){
    const n=val(u,CLOUD)
    if(n>=limits[CLOUD])fallAsleep(b,u)
    else if(n>=4)b.auditEffect(boss,'꿈구름 '+n+' · 턴 시작',()=>{
      b.apply(u,'BIND',{potency:n>=7?2:1,sourceId:'boss',immediate:true})
      if(n>=7)b.apply(u,'DISTRACTION',{potency:1,sourceId:'boss',immediate:true})
    })
  }
  if(!girls(b).length&&b.departed.some(u=>!u.summon)){
    b.note('깊은 잠 · 모든 생존 마법소녀가 영원한 꿈을 보유 → 메리앤의 승리')
    return true
  }
  if(girls(b).some(asleep))b.auditEffect(boss,passives[3].name,()=>{
    b.apply(boss,'PROTECTION',{potency:2,sourceId:'boss',immediate:true})
    b.apply(boss,'REGEN',{potency:3,sourceId:'boss',immediate:true})
  })
  return false
}
function hand(b,u:Combatant){
  if(active(b))b.createCard(u,wakeCard)
}
function end(b){
  if(!active(b))return
  const sleeping=girls(b).filter(asleep)
  // Marian is already defeated: everyone simply wakes up and no dream comes true.
  if(b.boss.hp<=0){
    for(const u of sleeping)b.auditEffect(b.boss,'메리앤 격파',()=>{clearSleep(b,u);death(u)})
    return
  }
  for(const u of girls(b))cloud(b,u,1,'꿈구름 · 턴 종료')
  for(const u of sleeping)wake(b,u,'턴 종료')
}
/** Any real health loss, whatever caused it. Paying health as a cost never comes here. */
function hurt(b,u:Combatant,label:string){
  if(active(b)&&val(u,CLOUD))cloud(b,u,-1,'정신 각성 · 체력 피해('+label+')')
}
function won(b,winner:Combatant,loser:Combatant){
  if(active(b)&&loser===b.boss&&val(winner,CLOUD)>=5)cloud(b,winner,-1,'정신 각성 · 합 승리')
}
function planMoves(b,n:number):CardDefinition[] {
  // A summon without a slot of its own cannot be picked as an attack target either.
  const reachable=b.attackTargets(b.boss).some(t=>t.slots?.length)
  const attacks=(c:CardDefinition)=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(c.type)
  const pick=(pool:CardDefinition[])=>pool[b.randint(0,pool.length-1)]
  const plan:CardDefinition[]=[]
  if(reachable&&n>0)plan.push(pick(moves.filter(c=>c.type==='ATTACK'||c.type==='MULTI_ATTACK')))
  else b.note('메리앤: 공격 가능한 대상 없음 · 공격 카드 장착 안 함')
  while(plan.length<n){
    const pool=moves.filter(c=>(reachable||!attacks(c))&&plan.filter(x=>x===c).length<(copies[c.id]??Infinity))
    if(!pool.length)break
    plan.push(pick(pool))
  }
  return b.shuffle(plan)
}
function power(b,c:CardDefinition,t?:Combatant):number {
  return c.id===C.blanket.id?Math.min(6,val(t,CLOUD)):0
}
function onEffect(b,c:CardDefinition,tr:EffectTrigger,t:Combatant,x:any){
  const boss=b.boss,id=c.id,all=(n:number)=>{for(const u of girls(b))cloud(b,u,n)}
  switch(tr){
    case 'ON_USE':
      if(id===C.butt.id||id===C.barrage.id)cloud(b,t,1)
      if(id===C.lullaby.id)all(1)
      break
    case 'ON_CLASH_WIN':
      if(id===C.blanket.id)cloud(b,t,2)
      break
    case 'ON_CLASH_LOSE':
      if(id===C.blanket.id)cloud(b,t,-2)
      if(id===C.lullaby.id)all(-1)
      break
    case 'ON_HIT':
      if(!t||t.hp<=0)break
      if(id===C.sheep.id||id===C.blanket.id)cloud(b,t,1)
      if(id===C.butt.id)later(b,t,'BIND',1)
      if(id===C.lullaby.id)later(b,t,'DISTRACTION',1)
      if(id===C.barrage.id&&val(t,CLOUD)>=5)later(b,t,'PARALYSIS',1)
      // The engine reports each hit once for the card and then once for every passive.
      if(c.id===passives[0].id)cloud(b,t,1)
      break
    case 'ON_HIT_TAKEN':
      if(id===C.cushion.id&&boss.cushions<2&&cloud(b,t,1))boss.cushions++
      break
    case 'ON_EVADE_SUCCESS':
      if(id===C.dodge.id&&boss.dodges<3&&cloud(b,x.attacker,1))boss.dodges++
      break
    case 'ON_EVADE_FAIL':
      if(id===C.dodge.id)later(b,boss,'DEFENSE_DOWN',2)
  }
}
/** The girls' own "정신 차려!". */
function heroEffect(b,owner:Combatant,c:CardDefinition,tr:EffectTrigger,t:Combatant){
  if(c.id!==wakeCard.id||tr!=='ON_USE'||!t)return
  b.note(owner.name+' → '+t.name+': 정신 차려! · '+(asleep(t)?'수면 해제':val(t,CLOUD)>=limits[CLOUD]?'꿈구름 최대치 · 효과 없음':'꿈구름 '+val(t,CLOUD)+' → '+Math.max(0,val(t,CLOUD)-3)))
  if(asleep(t))wake(b,t,wakeCard.name)
  else cloud(b,t,-3)
}
const marian:BossEncounter={name:'메리앤',speed:[1,5],maxHp:580,fixedParty:['noctua','montre'],
  sprite:'assets/characters/idle/marian-idle.webp',moves,passives,planMoves,onEffect}
const api={entry:{name:marian.name,portrait:marian.sprite,encounters:{OMEN:marian}},C,copies,keywords,limits,dreams,dreamOf,kindOf,wakeCard,
  active,asleep,nightmareChance,cloud,wake,death,init,start,hand,end,hurt,won,power,heroEffect,protectedKeyword:(id:string)=>id in limits}
root.Marian=api
if(typeof module!=='undefined'&&module.exports)module.exports=api
})(typeof window!=='undefined'?window:globalThis)
