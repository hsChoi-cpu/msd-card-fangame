(function(root:any){
const keywords={
  "HYPNOSIS": {
    "name": "최면",
    "flavor": "\"많은 분들이 이 시계로만 최면을 걸 수 있다고 착각하시더라고요.\"\n\"최면이라는 건, 일상에 존재하는 모든 물건을 매개로 이루어질 수 있답니다?\"",
    "tooltip": "-최댓값 10\n이 키워드의 수치에 따라 턴 시작 시 다음과 같은 효과를 얻음.\n-1~3:효과 없음\n-4~7:속박 1\n-8~9:속박 2\n-10:다음 턴 시작 시 최면 상태에 돌입함.\n수치가 최대치에 도달하였다면 해당 수치가 고정되며, 다음 턴 시작 시 이 키워드를 전부 제거하고 최면 상태를 얻음.\n량아 레하와의 합에서 승리하였다면 수치 1 감소.\n최면 상태를 보유하고 있다면 이 키워드를 얻을 수 없음."
  },
  "HYPNOTIZED": {
    "name": "최면 상태",
    "flavor": "\"가엾은 공주님. 이제 아무것도 생각하실 필요 없답니다.\"\n\"그저, 제 목소리에 귀를 기울여주시길.\"",
    "tooltip": "-최댓값 2\n이 키워드를 얻을 시 수치 2로 시작함.\n이 키워드를 보유한 대상은 량아 레하의 아군으로 취급됨.\n플레이어는 해당 대상의 행동을 지정할 수 없음.\n자신의 카드를 자동으로 사용하여 마법소녀 진영과 전투를 진행함.\n마법소녀 진영의 공격으로 자신의 최대 체력의 15% 이상의 누적 체력 피해를 받았다면 즉시 이 키워드가 제거됨.\n턴 종료 시 수치가 1 감소함.\n이 키워드가 제거되었다면 기존 진영으로 복귀함."
  },
  "STAGE": {
    "name": "표식-무대의 주인공",
    "flavor": "\"오늘 밤, 이 무대의 주인공은 바로 당신입니다!\"",
    "tooltip": "-최댓값 1\n량아 레하에게 받는 피해량 +10%\n량아 레하와의 합에서 승리하였다면 최면이 1 추가로 감소함.\n턴 종료 시 소멸함."
  }
}
const C:Record<string,CardDefinition>={
  "hyp": {
    "name": "최면술",
    "id": "reha-hyp",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "flavor": "\"하나, 둘, 셋. 지금부터 당신은 저의 것이랍니다.\"",
    "description": "특정 카드를 통해 적에게 최면을 부여함.\n최면의 수치가 최대치에 도달하였다면 다음 턴 시작 시 해당 대상이 최면 상태에 돌입함.\n량아 레하가 합에서 패배하였다면 합에서 승리한 대상의 최면이 1 감소함.\n소환물에게는 최면을 부여할 수 없음."
  },
  "prince": {
    "name": "무대 위의 왕자님",
    "id": "reha-prince",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "flavor": "\"수많은 관객들 중에서도 유독 아름답게 빛나는 분이 계시네요.\"\n\"자, 저와 함께 이 무대에 올라주시겠어요?\"",
    "description": "전투 시작 시 모든 적에게 최면 1 부여.\n턴 시작 시 최면을 가장 많이 보유한 적에게 표식-무대의 주인공을 부여함.\n(최면의 수치가 동일한 대상이 존재한다면 무작위로 선정함.)\n량아 레하는 표식-무대의 주인공을 보유한 대상을 더 자주 공격함.\n표식-무대의 주인공을 보유한 대상이 최면 상태에 돌입하였다면 체력 30 회복."
  },
  "ball": {
    "name": "꿈속의 무도회",
    "id": "reha-ball",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "description": "전장에 최면 상태를 보유한 마법소녀가 존재한다면 받는 피해량 -30%\n최면 상태를 보유한 마법소녀는 턴 시작 시 신속 2, 위력 증가 2를 얻음.\n최면 상태를 보유한 마법소녀가 존재한다면 매 턴 'Shall we dance?' 카드를 장착함."
  },
  "mind": {
    "name": "심리적 지배",
    "id": "reha-mind",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "description": "최면 상태를 보유한 마법소녀가 다른 마법소녀에게 공격을 적중시켰다면 공격을 받은 대상에게 최면 1 부여.(대상당 턴 당 최대 2회)"
  },
  "curtain": {
    "name": "커튼콜(Curtain Call)",
    "id": "reha-curtain",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "flavor": "\"이상으로 오늘의 공연을 마치겠습니다! 부디, 좋은 밤 되시기를.\"",
    "description": "생존한 모든 마법소녀가 최면 상태에 돌입하였다면 즉시 전투에서 승리함."
  },
  "opening": {
    "name": "무대의 시작",
    "id": "reha-opening",
    "type": "ATTACK",
    "power": 11,
    "effects": [],
    "description": "[합 승리 시] 최면 1 부여.\n[적중 시] 최면 1 부여.\n[적중 시] 다음 턴 시작 시 신속 1 얻음."
  },
  "rose": {
    "name": "장미 한 송이, 받아주시겠습니까?",
    "id": "reha-rose",
    "type": "ATTACK",
    "power": 13,
    "effects": [],
    "flavor": "\"이런, 가시를 미처 제거하지 못했군요.\"\n\"부디 저의 작은 실수를 용서해주시길.\"",
    "description": "대상이 표식-무대의 주인공을 보유하고 있다면 이 카드의 위력이 2 증가함.\n[적중 시] 출혈 위력 2, 출혈 횟수 2 부여.\n[적중 시] 최면 2 부여."
  },
  "tick": {
    "name": "째깍, 째깍.",
    "hitCount": 3,
    "id": "reha-tick",
    "type": "MULTI_ATTACK",
    "power": 14,
    "effects": [],
    "flavor": "\"제 목소리가 들리시나요?\"\n\"그렇다면 천천히, 아주 천천히 눈을 감아주세요.\"",
    "description": "[사용 시] 대상에게 최면 1 부여.\n1타&2타\n[적중 시] 다음 턴 시작 시 속박 1 부여.\n3타\n[적중 시] 최면 2 부여.\n[적중 시] 다음 턴 시작 시 사고 분산 1 부여."
  },
  "gaze": {
    "name": "눈을 떼지 말아주세요.",
    "id": "reha-gaze",
    "type": "ATTACK",
    "power": 12,
    "effects": [],
    "flavor": "\"이런, 그렇게 한눈을 파시면 곤란하답니다?\"",
    "description": "대상이 보유한 최면 2당 이 카드의 위력이 1 증가함.(최대 4)\n[합 승리 시] 최면 1 부여.\n[적중 시] 최면 2 부여.\n[적중 시] 대상의 최면이 8 이상이라면 다음 턴 시작 시 마비 1 부여."
  },
  "shower": {
    "name": "트럼프 샤워",
    "id": "reha-shower",
    "type": "AREA_ATTACK",
    "power": 15,
    "effects": [],
    "flavor": "\"자, 여러분께서 고르신 카드는...\"\n\"이 중에 있을까요?\"",
    "description": "[합 패배 시] 모든 적의 최면 1 감소.\n[합 승리 시] 모든 적에게 최면 1 부여.\n[적중 시] 출혈 2 부여.\n[적중 시] 최면 1 부여."
  },
  "hat": {
    "name": "실크햇 속에는?",
    "id": "reha-hat",
    "type": "COUNTER",
    "power": 11,
    "effects": [],
    "flavor": "\"토끼를 기대하셨나요?\"\n\"유감스럽게도 오늘은 휴가를 보내드렸답니다.\"",
    "description": "피격 직전 보호막 10 얻음.\n[적중 시] 다음 턴 시작 시 속박 2 부여.\n[적중 시] 최면 2 부여."
  },
  "trick": {
    "name": "눈속임",
    "id": "reha-trick",
    "type": "EVADE",
    "power": 14,
    "effects": [],
    "flavor": "\"어디를 보고 계시는 거죠? 저는 처음부터 이곳에 있었답니다.\"",
    "description": "자신을 공격한 대상이 최면을 5 이상 보유하고 있다면 이 카드의 위력이 2 증가함.\n[회피 성공 시] 자신을 공격한 대상에게 최면 1 부여.(턴 당 최대 3회)\n[회피 성공 시] 다음 턴 시작 시 신속 1 얻음.(턴 당 최대 2회)\n[회피 실패 시] 자신을 공격한 대상의 최면 2 감소."
  },
  "dark": {
    "name": "잠시 암전이 있겠습니다.",
    "reactiveGuard": true,
    "id": "reha-dark",
    "type": "GUARD",
    "power": 17,
    "effects": [],
    "flavor": "\"잠시 조명을 꺼주시겠습니까?\"\n\"마술사의 비밀은 지켜져야 하는 법이니까요.\"",
    "description": "[사용 시] 보호 1 얻음.\n[피격 시] 다음 턴 시작 시 자신을 공격한 대상에게 사고 분산 2 부여.(턴 당 최대 1회)\n[피격 시] 무작위 적 1인에게 최면 1 부여.(턴 당 최대 1회)"
  },
  "dance": {
    "name": "Shall we dance?",
    "id": "reha-dance",
    "type": "ATTACK",
    "power": 15,
    "effects": [],
    "flavor": "\"그럼, 아름다운 공주님.\"\n\"저와 한 곡 추시겠습니까?\"",
    "description": "전장에 최면 상태를 보유한 마법소녀가 존재해야 사용할 수 있음.\n최면 상태를 보유한 마법소녀 1인당 이 카드의 위력이 2 증가함.(최대 4)\n[합 승리 시] 최면 상태를 보유한 모든 마법소녀가 다음 턴 시작 시 공격력 증가 2를 얻음.\n[합 패배 시] 최면 상태를 보유한 모든 마법소녀의 최면 상태 수치 1 감소.\n[적중 시] 최면 2 부여."
  },
  "assist": {
    "name": "무대 뒤의 조력자",
    "id": "reha-assist",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "description": "전장에 최면 상태를 보유한 마법소녀가 존재해야 사용할 수 있음.\n[사용 시] 최면 상태를 보유한 모든 마법소녀에게 보호막 10, 피해량 증가 2 부여."
  }
}

const H='HYPNOSIS', D='HYPNOTIZED', S='STAGE'
const limits={HYPNOSIS:10,HYPNOTIZED:2,STAGE:1}
const active=b=>b.encounter.onEffect===onEffect
const controlled=b=>b.allies.filter(u=>u.hp>0&&u.side==='ENEMY')
const free=b=>b.allies.filter(u=>u.hp>0&&u.side==='ALLY')
const pick=(b,xs)=>xs.length?xs[b.randint(0,xs.length-1)]:undefined
const val=(u,k)=>u?.keywords[k]?.potency??0
const threshold=u=>Math.ceil(u.maxHp*.15)
function put(u,k,n){
  if(n>0)u.keywords[k]={potency:n,count:null,sourceId:'boss'}
  else delete u.keywords[k]
}
function hypnosis(b,u,n){
  if(!active(b)||!u||u.hp<=0||u.side!=='ALLY'||u.summon||u.lockedAt!=null)return
  const old=val(u,H),now=Math.max(0,Math.min(10,old+n))
  if(old===now)return
  put(u,H,now)
  b.note(u.name+' 최면 '+old+' → '+now)
  if(now===10){
    u.lockedAt=b.turn;u.wasStar=!!val(u,S)
    b.note(u.name+' 최면 고정 · 다음 턴 정신 지배 예약'+(u.wasStar?' · 무대의 주인공':''))
  }
}
function changeSide(b,u,side){
  for(const a of [u,...b.front.roster.filter(v=>v.summonerId===u.id)]){
    a.side=side;a.intents=[]
    if(a.summon)a.slots=[]
    if(side==='ALLY'){
      a.cancelledTurn=b.turn
      for(const slot of a.slots){
        if(slot.cardUid)b.note(a.name+' · 적대 행동 취소 '+slot.id)
        slot.cardUid=null;slot.targetIntentId=null;delete slot.targetId;delete slot.targetSlotId
      }
    }
    b.note(a.name+' 진영 이동 → '+(side==='ALLY'?'마법소녀':'량아 레하'))
  }
}
function curtain(b){
  if(!active(b)||!controlled(b).length||free(b).length||b.boss.hp<=0)return false
  if(!b.boss.curtain){
    b.boss.curtain=true;b.status='LOST';b.note('커튼콜 · 패배 '+C.curtain.flavor);b.emit('CURTAIN_CALL')
  }
  return true
}
function reduce(b,u,reason,force=false){
  if(!val(u,D))return
  put(u,D,force?0:val(u,D)-1)
  b.note(u.name+' · '+reason+' · 최면 상태 '+val(u,D))
  if(val(u,D))return
  u.wake=0;changeSide(b,u,'ALLY')
  if(!controlled(b).length)b.note('량아 레하 · 받는 피해 30% 감소 해제')
  b.emit('AWAKEN',{ownerId:u.id,reason})
}
function death(b,u){
  if(!active(b)||!b.allies.includes(u))return
  delete u.lockedAt;delete u.wasStar;put(u,H,0);put(u,S,0)
  reduce(b,u,'사망',true);curtain(b)
}
function damage(b,a,u,n){
  if(!active(b)||!(n>0)||!u.hp||a?.side!=='ALLY'||!val(u,D))return
  u.wake+=n;b.note(u.name+' 강제 각성 '+u.wake+' / '+threshold(u))
  b.emit('AWAKEN_PROGRESS',{ownerId:u.id,amount:n})
  if(u.wake>=threshold(u))reduce(b,u,'강제 각성',true)
}
function init(b){
  if(!active(b))return
  b.allies.forEach((u,i)=>{u.originalSide=u.side;u.formationIndex=i;u.wake=0;hypnosis(b,u,1)})
}
function start(b){
  if(!active(b))return
  const boss=b.boss
  boss.show=[];boss.evades=0;boss.hasteCount=0;boss.dark=false
  for(const u of b.allies){
    u.intents=[];u.mindHits=0
    if(u.hp<=0||u.lockedAt==null||u.lockedAt>=b.turn)continue
    delete u.lockedAt;put(u,H,0);put(u,D,2);u.wake=0
    changeSide(b,u,'ENEMY')
    if(controlled(b).length===1)b.note('량아 레하 · 받는 피해 30% 감소 적용')
    b.note(u.name+' 정신 지배 · 최면 상태 2')
    boss.show.push({id:u.id,text:'정신 지배 · 최면 상태 2',clock:true})
    if(u.wasStar){
      const heal=Math.min(30,boss.maxHp-boss.hp)
      boss.hp+=heal;b.note('무대 위의 왕자님 · '+u.name+' 전환 · 량아 레하 체력 +'+heal)
    }
    delete u.wasStar
  }
  if(curtain(b))return true
  for(const u of controlled(b))for(const k of ['HASTE','POWER_UP'])b.apply(u,k,{potency:2,immediate:true,sourceId:'boss'})
  const girls=free(b),max=Math.max(...girls.map(u=>val(u,H)))
  const star=pick(b,girls.filter(u=>val(u,H)===max))
  if(star){put(star,S,1);b.note('표식-무대의 주인공 · '+star.name)}
  for(const u of girls)if(val(u,H)>=4)b.apply(u,'BIND',{potency:val(u,H)>=8?2:1,immediate:true,sourceId:'boss'})
}
function end(b){
  if(!active(b))return
  for(const u of b.allies){put(u,S,0);reduce(b,u,'턴 종료')}
}
function planMoves(b,n){
  const cards=[controlled(b).length?C.dance:pick(b,[C.tick,C.gaze])]
  const defense=c=>[C.hat,C.trick,C.dark].includes(c)
  while(cards.length<n){
    const pool=normal.filter(c=>(c===C.opening||c===C.rose||!cards.includes(c))&&(!defense(c)||cards.filter(defense).length<2))
    cards.push(pick(b,pool))
  }
  return b.shuffle(cards)
}
function power(b,c,t){
  switch(c.id){
    case C.rose.id:return val(t,S)?2:0
    case C.gaze.id:return Math.min(4,Math.floor(val(t,H)/2))
    case C.trick.id:return val(t,H)>=5?2:0
    case C.dance.id:return Math.min(4,2*controlled(b).length)
    default:return 0
  }
}
function onEffect(b,c,tr,t,x){
  const id=c.id,boss=b.boss
  const add=(v,k,n,count?)=>b.apply(v,k,{potency:n,count,sourceId:'boss'})
  const later=(v,k,n)=>b.queueKeyword(v,k,{potency:n,sourceId:'boss'})
  if(tr==='ON_USE'){
    if(id===C.tick.id)hypnosis(b,t,1)
    if(id===C.dark.id)add(boss,'PROTECTION',1)
    if(id===C.assist.id)for(const u of controlled(b)){add(u,'SHIELD',10);add(u,'DAMAGE_UP',2)}
  }
  if(tr==='ON_CLASH_WIN'){
    if([C.opening.id,C.gaze.id].includes(id))hypnosis(b,t,1)
    if(id===C.shower.id)free(b).forEach(v=>hypnosis(b,v,1))
    if(id===C.dance.id)controlled(b).forEach(v=>later(v,'ATTACK_UP',2))
  }
  if(tr==='ON_CLASH_LOSE'){
    hypnosis(b,t,val(t,S)?-2:-1)
    if(id===C.shower.id)free(b).forEach(v=>hypnosis(b,v,-1))
    if(id===C.dance.id)controlled(b).forEach(v=>reduce(b,v,c.name))
  }
  if(tr==='ON_HIT'){
    switch(id){
      case C.opening.id:hypnosis(b,t,1);later(boss,'HASTE',1);break
      case C.rose.id:add(t,'BLEED',2,2);hypnosis(b,t,2);break
      case C.tick.id:
        if(x.hitIndex<2)later(t,'BIND',1)
        else {hypnosis(b,t,2);later(t,'DISTRACTION',1)}
        break
      case C.gaze.id:hypnosis(b,t,2);if(val(t,H)>=8)later(t,'PARALYSIS',1);break
      case C.shower.id:add(t,'BLEED',2);hypnosis(b,t,1);break
      case C.hat.id:later(t,'BIND',2);hypnosis(b,t,2);break
      case C.dance.id:hypnosis(b,t,2);break
    }
  }
  if(id===C.trick.id){
    if(tr==='ON_EVADE_SUCCESS'){
      if(!x.attacker?.summon&&boss.evades++<3)hypnosis(b,x.attacker,1)
      if(boss.hasteCount++<2)later(boss,'HASTE',1)
    }
    if(tr==='ON_EVADE_FAIL')hypnosis(b,x.attacker,-2)
  }
  if(id===C.hat.id&&tr==='BEFORE_COUNTER_HIT')add(boss,'SHIELD',10)
  if(id===C.dark.id&&tr==='ON_HIT_TAKEN'&&!boss.dark){
    boss.dark=true;later(t,'DISTRACTION',2);hypnosis(b,pick(b,free(b)),1)
  }
}
function snapshot(b){
  return b.units().map(({id,hp,maxHp,horseHp,mana,keywords,wake})=>({id,hp,maxHp,horseHp,mana,keywords:structuredClone(keywords),wake}))
}
function specials(b){
  if(!active(b)||!controlled(b).length)return
  const boss=b.boss
  if(b.rng()<.3){
    const before=snapshot(b)
    b.activate(C.assist,boss,boss)
    boss.show.push({before,after:snapshot(b),id:'boss',text:C.assist.name+' · 보호막 +10 · 피해량 증가 +2',targets:controlled(b).map(u=>u.id)})
  }
  for(const u of controlled(b)){
    const possible=u.hand.filter(c=>c.type==='SPECIAL'&&!b.useError(u,c)&&b.manaCost(u,c)<=u.mana)
      .map(c=>({c,targets:c.id==='v610-repaint'?root.City.choices(u):
        (c.specialTarget==='ENEMY'?b.opponents(u):c.specialTarget==='ALLY'?b.friends(u):[u]).filter(t=>b.validTarget(u,c,t)).map(t=>t.id)}))
      .filter(p=>p.targets.length)
    const option=pick(b,possible)
    if(!option)continue
    const {c,targets}=option,target=pick(b,targets),mana=u.mana
    const label=b.getUnit(target)?.name??b.keywordLabel(target)
    const cost=b.manaCost(u,c)
    const before=snapshot(b)
    if(b.playSpecial(u.id,c.uid,target).ok){
      const text=c.name+' · 마력 '+cost+' → '+label
      boss.show.push({before,after:snapshot(b),id:u.id,text,targets:[target],detail:'마력 '+mana+' → '+u.mana+' · '+c.description})
      b.note(u.name+' · 자동 사용 '+text)
      if(c.id==='montre-stop')stopTime(b,u)
    }
  }
}
// A controlled Montre plans and releases the time stop without waiting for the player.
function stopTime(b,u){
  const M=root.Montre,boss=b.boss
  if(M.frozen(b)!==u)return
  const last=boss.show[boss.show.length-1]
  last.time='stop'
  const plan={id:u.id,text:'행동 예약',detail:'',time:'go'}
  boss.show.push(plan)
  const list=M.auto(b,(r,run)=>{
    const before=snapshot(b),t=b.getUnit(r.targetId)
    run()
    boss.show.push({before,after:snapshot(b),id:u.id,text:M.timeCards.find(c=>c.id===r.cardId).name+(t?' → '+t.name:''),targets:t?[t.id]:[],detail:'초침 '+r.cost+' 소모'})
  })
  plan.detail=list.map((r,i)=>(i+1)+'. '+M.timeCards.find(c=>c.id===r.cardId).name).join('\n')
}
function intents(b){
  for(const u of controlled(b)){
    u.intents=[]
    const targets=b.attackTargets(u).flatMap(v=>v.slots)
    for(const slot of u.slots){
      const card=b.cardForSlot(slot)
      if(!card)continue
      const t=pick(b,targets)
      if(!t)continue
      slot.targetId=t.ownerId;slot.targetSlotId=t.id
      u.intents.push({id:slot.id,ownerId:u.id,speed:slot.speed,card,targetId:t.ownerId,targetSlotId:t.id,sourceSlot:slot})
      b.note(u.name+' 자동 행동 ['+card.name+'] → '+b.getUnit(t.ownerId).name+' · 속도 '+slot.speed)
    }
  }
}
const normal=[C.opening,C.rose,C.tick,C.gaze,C.shower,C.hat,C.trick,C.dark]
const omen:BossEncounter={name:'량아 레하',speed:[3,6],maxHp:720,fixedParty:['quixote','pavel','ousia'],
  sprite:'assets/characters/idle/RyangA_Reha_Idle.webp',moves:[...normal,C.dance,C.assist],
  passives:[C.hyp,C.prince,C.ball,C.mind,C.curtain],planMoves,onEffect,outcome:b=>b.boss.curtain?'LOST':undefined}
const api={entry:{name:omen.name,portrait:omen.sprite,encounters:{OMEN:omen}},C,keywords,limits,controlled,free,active,init,start,end,death,damage,power,hypnosis,threshold,specials,intents}
root.Reha=api
if(typeof module!=='undefined'&&module.exports)module.exports=api
})(typeof window!=='undefined'?window:globalThis)
