(function(root:any){
  const C:Record<string,CardDefinition>={
  "aroma": {
    "id": "abra-aroma",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "이상향(異狀香)",
    "description": "아브락사스의 공격 카드 사용 시 이상향을 보유하지 않은 무작위 적 1인에게 이상향 1을 부여함.\n이름에 '춤사위'가 들어가는 카드가 합을 승리하였다면 다음 턴 시작 시 전장에 '잔향'을 하나 생성함.\n-적용 대상:'매혹의 춤사위', '날렵한 춤사위', '우아한 춤사위'\n대상이 보유한 이상향의 수치당 가하는 피해량 +2%\n이상향의 수치가 4 이상인 대상과의 합에서 패배하였다면, 대상의 이상향 1 감소."
  },
  "princess": {
    "id": "abra-princess",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "하피 공주",
    "flavor": "\"일족의 부흥을 위해 악의 조직에 합류한 하피.\"",
    "description": "자신을 제외한 아군이 전장에 존재한다면 받는 피해량이 50% 감소함.(소환물 제외.)\n자신의 현재 체력이 최대 체력의 30% 이하라면 소환물 역시 아군에 포함됨."
  },
  "wings": {
    "id": "abra-wings",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "우아한 날갯짓",
    "flavor": "\"어때, 이 춤사위가? 그렇게 가만히 서있으면 내 깃털도 따라잡지 못할걸?\"",
    "description": "턴 시작 시 자신의 모든 슬롯의 속도가 3 이상이라면 비행을 얻음.\n\n비행 상태에서는 적의 공격, 연속 공격 카드로 인한 피해를 받지 않으며, 적중 시 효과를 무효화함.\n-공격 대상으로 지정된 자신의 슬롯보다 속도가 5 이상 높은 슬롯의 공격에는 이 효과가 적용되지 않음.\n비행 상태에서 피격 시 다음 턴 시작 시 속박을 1 얻음.\n\n자신의 현재 체력이 최대 체력의 30%이하라면 해당 턴 종료 시 '흩뿌리기'를 사용하며, 다음 턴 한정으로 속도에 상관 없이 즉시 비행 상태가 됨.(전투 당 1회)\n위 효과가 발동하였다면 전장의 '잔향'이 모두 제거되기 전까지 매 턴 자신의 모든 슬롯에 '웅크린 날개'를 장착함."
  },
  "sky": {
    "id": "abra-sky",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "하늘을 누비는 자",
    "description": "턴 시작 시 자신이 신속을 보유하고 있으며, 비행을 보유하고 있다면 방어력 증가 2를 얻음."
  },
  "struggle": {
    "id": "abra-struggle",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "격렬한 몸부림",
    "description": "턴 시작 시 체력이 최대 체력의 30% 이하라면 '잔향'의 최대 체력이 25가 됨."
  },
  "charm": {
    "id": "abra-charm",
    "type": "AREA_ATTACK",
    "power": 13,
    "effects": [],
    "name": "매혹의 춤사위",
    "description": "비행 상태라면 이 카드의 위력이 2 증가함.\n합을 진행하는 대상의 이상향 수치가 4 이상이라면 이 카드의 위력 2 증가.\n[합 패배 시] 모든 적의 이상향 1 감소.\n[합 승리 시] 모든 적에게 이상향 1 부여.\n[적중 시] 이상향 1 부여."
  },
  "swift": {
    "id": "abra-swift",
    "type": "ATTACK",
    "power": 14,
    "effects": [],
    "name": "날렵한 춤사위",
    "description": "[합 승리 시] 이상향 1 부여.\n[적중 시] 출혈 2 부여. 다음 턴 시작 시 신속 1 얻음."
  },
  "elegant": {
    "id": "abra-elegant",
    "type": "ATTACK",
    "power": 12,
    "effects": [],
    "name": "우아한 춤사위",
    "description": "이 카드를 장착한 슬롯의 속도가 6 이상이라면 이 카드의 위력이 1 증가함.\n[적중 시] 이상향 1, 속박 1 부여."
  },
  "invasion": {
    "id": "abra-invasion",
    "type": "ATTACK",
    "power": 13,
    "effects": [],
    "name": "침공 개시",
    "description": "신속의 수치만큼 이 카드의 위력이 증가함.(최대 2)\n[합 승리 시] 다음 턴 시작 시 신속 1 얻음.\n[적중 시] 출혈 3 부여."
  },
  "dive": {
    "id": "abra-dive",
    "type": "ATTACK",
    "power": 14,
    "effects": [],
    "name": "급강하",
    "description": "신속의 수치에 비례하여 이 카드의 피해량이 증가함.(수치당 5%, 최대 30%)\n[합 패배 시] 다음 턴 시작 시 속박 1 얻음\n[합 승리 시] 다음 턴 시작 시 신속 1 얻음.\n[적중 시] 이상향 1 부여."
  },
  "guard": {
    "id": "abra-guard",
    "type": "GUARD",
    "power": 12,
    "effects": [],
    "name": "날개 막기",
    "description": "자신의 체력이 40% 이하라면 이 카드의 피격 시 효과에 '무작위 적에게 이상향 1 부여.(턴 당 1회)'를 추가함.\n[피격 시] 다음 턴 시작 시 속박 1 얻음.(턴 당 1회)"
  },
  "escape": {
    "id": "abra-escape",
    "type": "EVADE",
    "power": 14,
    "effects": [],
    "name": "피신",
    "description": "이 카드는 비행 상태에서만 사용할 수 있음\n보유한 신속의 수치만큼 이 카드의 위력이 증가함.(최대 5)\n보유한 속박의 수치만큼 이 카드의 위력이 감소함.(최대 3)\n[회피 성공 시] 자신을 공격한 대상에게 이상향 1 부여.(턴 당 1회)\n[회피 성공 시] 다음 턴 시작 시 신속 1 얻음.(최대 2회)"
  },
  "scatter": {
    "id": "abra-scatter",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "흩뿌리기",
    "description": "[사용 시] 다음 턴 시작 시 전장에 '잔향'을 3개가 되도록 생성함."
  },
  "crouch": {
    "id": "abra-crouch",
    "type": "GUARD",
    "power": 20,
    "effects": [],
    "name": "웅크린 날개",
    "description": "[턴 종료 시] 이 카드를 슬롯에 장착하였다면 최대 체력의 1%만큼 체력을 회복함."
  },
  "scent": {
    "id": "abra-scent",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "향기",
    "description": "턴 종료 시 사망하지 않았다면 무작위 적에게 이상향을 1 부여."
  },
  "disperse": {
    "id": "abra-disperse",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "name": "흩어지는 향기",
    "description": "자신을 처치한 대상의 이상향이 2 감소함."
  },
  "spread": {
    "id": "abra-spread",
    "type": "GUARD",
    "power": 1,
    "effects": [],
    "name": "퍼지는 향기",
    "description": "[피격 시] 자신을 공격한 대상에게 이상향 1 부여. 적의 공격으로 사망하였다면 이 효과가 발동하지 않음."
  }
};
  const keywords={"IDEAL": {"name": "이상향", "flavor": "\"달콤한 향기지? 네 감각은 점점 무뎌지겠지만... 몸에 나쁘진 않으니까 너무 걱정하진마~\"", "tooltip": "-최댓값 10\n이 키워드의 수치에 따라 매 턴 시작 시 다음과 같은 효과를 얻음.\n-2:속박 1\n-4:공격력 감소 1, 속박 1\n-5:공격력 감소 1, 속박 2\n-7:공격력 감소 2, 속박 2, 화상 1\n-8:공격력 감소 2, 속박 2, 화상 2, 출혈 1\n-10:공격력 감소 2, 속박 3, 화상 2, 출혈 1, 마비 1"}, "FLIGHT": {"name": "비행", "flavor": "\"하늘을 거닐며, 우아하게 날갯짓한다.\"", "tooltip": "-최댓값 1\n공격 및 연속 공격 카드로 인한 피해를 받지 않으며, 적중 시 효과를 무효화함.\n공격 대상으로 지정된 자신의 슬롯보다 속도가 5 이상 높은 슬롯의 공격에는 이 효과가 적용되지 않음.\n이 키워드의 효과를 통해 무효화된 공격은 피격으로 인정되지 않음.\n피격 시 다음 턴 시작 시 속박 1 얻음.\n턴 종료 시 소멸함."}};
  const dances=[C.elegant,C.swift,C.charm];
  const normal=[...dances,C.invasion,C.dive,C.guard,C.escape];
  const clouds=(b:any):Combatant[]=>b.summons.filter(u=>u.summon.id==='scent'&&u.side==='ENEMY');
  const low=(b:any)=>b.boss.hp<=b.boss.maxHp*.3;
  const scent:SummonDefinition={id:'scent',name:'잔향',maxHp:10,speed:[1,1],limit:3,
    cards:[C.spread],passives:[C.scent,C.disperse],pattern:'매 턴 퍼지는 향기 장착 · 턴 종료 시 무작위 적에게 이상향 1 부여.'};
  const states=new WeakMap<Combatant,any>();
  function state(b:any){
    if(!states.has(b.boss))states.set(b.boss,{pending:0,heals:0});
    return states.get(b.boss);
  }
  const active=(b:any)=>b.encounter.onEffect===onEffect;
  function change(b:any,u:Combatant,n:number,src=b.boss){
    if(!u||u.hp<=0)return;
    const old=b.kw(u,'IDEAL');
    b.modifyKeyword(u,'IDEAL',{potency:n,sourceId:src.id});
    b.note(src.name+' → '+u.name+' 이상향 '+old+' → '+b.kw(u,'IDEAL'));
  }
  function random(b:any,src:Combatant,empty=false){
    const list=b.opponents(src).filter(u=>!empty||!b.kw(u,'IDEAL'));
    if(list.length)change(b,list[b.randint(0,list.length-1)],1,src);
    else b.note('이상향 · 유효 대상 없음');
  }
  function reserve(b:any){
    const s=state(b);
    if(!b.canSummon(b.boss,scent)){b.note('잔향 소환 제한 · 예약 포함');return false;}
    b.note('잔향 소환 예약 '+(++s.pending));return true;
  }
  function start(b:any){
    if(!active(b))return;
    const s=state(b);
    s.guard=s.guardIdeal=s.escape=s.haste=0;s.heals=0;
    if(low(b)&&!s.strong){
      s.strong=true;
      for(const u of clouds(b)){u.maxHp=25;u.hp+=15;b.note(u.id+" 잔향 강화 "+u.hp+"/25");}
      b.note('격렬한 몸부림 · 잔향 최대 체력 25');
    }
    while(s.pending>0){s.pending--;const unit=b.summon(b.boss,{...scent,maxHp:s.strong?25:10});if(unit){unit.firstAction=b.turn;b.note(unit.id+' 잔향 '+unit.hp+'/'+unit.maxHp);}}
    for(const u of b.opponents(b.boss)){
      const n=b.kw(u,'IDEAL');
      if(!n)continue;
      const tier=[10,8,7,5,4,2,1].find(x=>x<=n);
      b.note(u.name+' 이상향 '+n+' · '+tier+'단계');
      const effects={BIND:n>=10?3:n>=5?2:n>=2?1:0,ATTACK_DOWN:n>=7?2:n>=4?1:0,
        BURN:n>=8?2:n>=7?1:0,BLEED:+(n>=8),PARALYSIS:+(n>=10)};
      for(const [id,potency] of Object.entries(effects))if(potency)b.apply(u,id,{potency,immediate:true,sourceId:'boss'});
    }
  }
  function plan(b:any,speeds:number[]){
    const s=state(b),u=b.boss,fly=s.force||speeds.every(v=>v>=3);
    b.note('아브락사스 속도 '+speeds.join(' / ')+' · '+(s.force?'강제 비행':fly?'비행':'비행 불가'));
    s.force=false;delete u.keywords.FLIGHT;
    if(fly){
      b.apply(u,'FLIGHT',{potency:1});
      if(b.kw(u,'HASTE'))b.apply(u,'DEFENSE_UP',{potency:2});
    }
    if(s.locked&&clouds(b).length){
      s.heals=speeds.length;b.note('웅크린 날개 '+s.heals+'장 장착');return speeds.map(()=>C.crouch);
    }
    s.locked=false;
    const roll=b.rng(),cards=[dances[roll<.5?0:roll<.8?1:2]];
    b.note('춤사위 확정 추첨 · '+cards[0].name);
    while(cards.length<speeds.length){
      const pool=normal.filter(c=>(fly||c!==C.escape)&&(![C.charm,C.dive,C.guard].includes(c)||!cards.includes(c)));
      const chosen=pool[b.randint(0,pool.length-1)];
      b.note('일반 추첨 '+pool.length+'종 · '+chosen.name);cards.push(chosen);
    }
    return b.shuffle(cards);
  }
  function onEffect(b:any,c:CardDefinition,t:string,v:Combatant,x:any){
    const u=b.boss,s=state(b),id=c.id;
    const haste=()=>b.reserveKeyword(u,'HASTE',1);
    if(t==='ON_USE'){
      if(['ATTACK','AREA_ATTACK','MULTI_ATTACK'].includes(c.type))random(b,u,true);
      if(id===C.scatter.id){b.note('흩뿌리기 발동');while(reserve(b)){}}
    }
    if(t==='ON_CLASH_WIN'){
      if(dances.some(d=>d.id===id))reserve(b);
      if(id===C.charm.id)for(const a of b.opponents(u))change(b,a,1);
      if(id===C.swift.id)change(b,v,1);
      if([C.invasion.id,C.dive.id].includes(id))haste();
    }
    if(t==='ON_CLASH_LOSE'){
      const n=b.kw(v,'IDEAL');
      b.note('아브락사스 [이상향] 합 패배 · '+v.name+' '+n+' · '+(n>=4?'감소':'조건 미충족'));
      if(n>=4)change(b,v,-1);
      if(id===C.charm.id){
        b.note('[매혹의 춤사위] 전체 이상향 감소'+(n>=4?' · 패시브 중첩':''));
        for(const a of b.opponents(u))change(b,a,-1);
      }
      if(id===C.dive.id)b.reserveKeyword(u,'BIND',1);
    }
    if(t==='ON_HIT'){
      if([C.charm.id,C.elegant.id,C.dive.id].includes(id))change(b,v,1);
      if(id===C.elegant.id)b.reserveKeyword(v,'BIND',1);
      if(id===C.swift.id||id===C.invasion.id)b.apply(v,'BLEED',{potency:id===C.swift.id?2:3,sourceId:u.id});
      if(id===C.swift.id)haste();
    }
    if(t==='ON_EVADE_SUCCESS'&&id===C.escape.id){
      if(!s.escape++)change(b,x.attacker,1);
      if(s.haste++<2)haste();
    }
  }
  function end(b:any){
    if(!active(b)||b.boss.hp<=0)return;
    const u=b.boss,s=state(b);
    for(const a of clouds(b)){b.note(a.id+' 향기 발동');random(b,a);}
    if(s.heals){
      const old=u.hp;u.hp=Math.min(u.maxHp,u.hp+s.heals*Math.floor(u.maxHp*.01));
      b.note('웅크린 날개 '+s.heals+'장 회복 '+old+' → '+u.hp);s.heals=0;
    }
    if(!s.used&&low(b)){
      s.used=s.locked=s.force=true;
      b.note('특수 패턴 진입 · 다음 턴 강제 비행');
      b.activate(C.scatter,u,u);
    }
  }
  // Freeze only the opponent condition before the clash win changes every target's stacks.
  const clashBonus=new WeakMap<CardDefinition,number>();
  function lockClash(b:any,c:CardDefinition,v:Combatant){
    if(c.id!==C.charm.id)return;
    const n=b.kw(v,'IDEAL'),bonus=n>=4?2:0;
    clashBonus.set(c,bonus);
    b.note('[매혹의 춤사위] 비행 +'+(b.kw(b.boss,'FLIGHT')?2:0)+' · '+v.name+' 이상향 '+n+' → 위력 +'+bonus);
  }
  function power(b:any,c:CardDefinition,v:Combatant){
    const i=b.boss.intents.find(a=>a.card===c);
    if(c.id===C.charm.id){
      const opponent=i&&b.friendlySlots().find(a=>a.targetIntentId===i.id&&a.cardUid);
      const clashing=opponent&&['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(b.cardForSlot(opponent)?.type);
      const bonus=b.status==='PLANNING'&&clashing&&b.kw(b.getUnit(opponent.ownerId),'IDEAL')>=4;
      return (b.kw(b.boss,'FLIGHT')?2:0)+(clashBonus.get(c)??(bonus?2:0));
    }
    if(c.id===C.elegant.id&&i?.speed>=6)return 1;
    if(c.id===C.invasion.id)return Math.min(2,b.kw(b.boss,'HASTE'));
    if(c.id===C.escape.id)return Math.min(5,b.kw(b.boss,'HASTE'))-Math.min(3,b.kw(b.boss,'BIND'));
    return 0;
  }
  function blocked(b:any,a:Combatant,v:Combatant,c:CardDefinition){
    if(!b.kw(v,'FLIGHT')||!['ATTACK','MULTI_ATTACK'].includes(c.type))return false;
    const slot=a.slots?.find(z=>z.cardUid&&z.cardUid===c.uid);
    const i=v.intents?.find(z=>z.id===(slot?.targetIntentId||slot?.targetSlotId));
    const speed=i?.speed??(slot?.targetId===v.id&&slot?.targetSlotId?slot.targetSlotSpeed:undefined);
    const pass=speed!=null&&slot.speed-speed>=5;
    b.note('비행 · '+(slot?.speed??'—')+' / '+(speed??'본체')+' · '+(pass?'돌파':'공격 및 적중 무효'));
    return !pass;
  }
  function hit(b:any,a:Combatant,v:Combatant){
    if(v.summon?.id==='scent'&&v.hp>0){b.note(v.id+' 퍼지는 향기 · '+v.hp+'/'+v.maxHp);change(b,a,1,v);}
    if(v!==b.boss||!active(b))return;
    if(b.kw(v,'FLIGHT')){b.reserveKeyword(v,'BIND',1);b.note('비행 피격 · 속박 1 예약');}
    if(v.intents.some(i=>i.card.id===C.guard.id)){
      const s=state(b);if(!s.guard++)b.reserveKeyword(v,'BIND',1);
      if(v.hp<=v.maxHp*.4&&!s.guardIdeal++)random(b,v);
    }
  }
  function killed(b:any,v:Combatant,a:Combatant){
    if(v.summon?.id!=='scent')return;
    b.note(v.id+' 사망 · 퍼지는 향기 미발동 · 흩어지는 향기 · 처치자 '+(a?.id??'없음'));
    if(a&&a!==v)change(b,a,-2,v);
    if(!clouds(b).length&&state(b).locked&&!state(b).force){
      state(b).locked=false;b.note('잔향 전멸 · 다음 턴 일반 패턴 복귀');
    }
  }
  const mitigation=(b:any,v:Combatant)=>v===b.boss&&active(b)&&b.friends(v).some(a=>a!==v&&(!a.summon||low(b)))?0.5:0;
  const damage=(b:any,a:Combatant,v:Combatant,c:CardDefinition)=>a===b.boss&&active(b)?
    .02*b.kw(v,'IDEAL')+(c.id===C.dive.id?.05*Math.min(6,b.kw(a,'HASTE')):0):0;
  const omen:BossEncounter={name:'아브락사스',maxHp:624,speed:[4,7],fixedParty:['ts','reaper','skadi'],
    copyPreviewState(from,to){states.set(to,{...states.get(from)});},
    sprite:'assets/characters/idle/abraxas-idle.png',passives:[C.aroma,C.princess,C.wings,C.sky,C.struggle],
    moves:[...normal,C.scatter,C.crouch],onEffect};
  const api={entry:{name:omen.name,portrait:omen.sprite,encounters:{OMEN:omen}},keywords,C,scent,active,state,start,plan,end,lockClash,clashBonus,power,blocked,hit,killed,damage,mitigation};
  root.Abraxas=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
