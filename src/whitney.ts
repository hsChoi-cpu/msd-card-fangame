(function(root:any){
  const descriptions: Record<string,string> = {
    "부분증강": "다음 키워드를 통들어 부분증강이라 명명함.\n-부분증강-팔\n-부분증강-다리\n전투 시작 시 부분증강-팔을 3 얻음.\n매 턴 손패에 '증강 전환' 카드가 들어옴.\n부분증강-팔을 보유한 상태에서 증강 전환 사용 시 부분증강-팔이 부분증강-다리로 전환됨.\n부분증강-다리를 보유한 상태에서 증강 전환 사용 시 부분증강-다리가 부분증강-팔로 전환됨.\n부분증강의 상태가 변경되어도 수치는 그대로 연동됨.\n('증강 전환'은 사용 시 카드 버림 목록으로 가지 않으며, 손패에 1장만 보유하고 있을 수 있음.)\n부분증강의 수치에 비례하여 각 부위에 대응하는 카드가 강화됨.\n부분증강-팔과 부분증강-다리는 동시에 보유할 수 없음.\n증강 전환\n타입:특수\n소모 마력:1\n[사용 시] 부분증강이 1 증가하고 부분증강의 상태를 변경함.",
    "임전무퇴": "잃은 체력 20% 당 취약 2, 공격력 증가 1을 얻음.\n해당 패시브가 발동하였다면 '가호'을 얻을 수 없음.",
    "맞고때리고피하고때리고그냥때리기!": "휘트니의 반격 카드 발동 시 '메가톤펀치!'로 자신을 공격한 대상을 일방 공격함.\n휘트니의 회피 카드 발동 시, 회피에 성공하였다면 '제트킥!!!'으로 자신을 공격한 대상을 일방 공격함.\n해당 패시브가 발동하였다면 부분증강이 1 감소함.\n(이 패시브는 턴 당 최대 1회 발동함.)\n부분증강이 3 미만이라면 해당 패시브는 비활성화됨.",
    "부분증강-팔": "-최댓값:5\n이 키워드의 수치에 따라 다음과 같은 효과를 얻음.\n-1, 2:효과 없음\n-3:신속 1\n-4:공격력 증가 1, 신속 1\n-5:공격력 증가 2, 신속 1, 휘트니가 사용하는 반격 카드의 위력 2 증가",
    "부분증강-다리": "-최댓값:5\n이 키워드의 수치에 따라 다음과 같은 효과를 얻음\n-1, 2:효과 없음\n-3:신속 1\n-4:방어력 증가 1, 신속 2\n-5:공격력 증가 1, 방어력 증가 1, 신속 2, 휘트니가 사용하는 회피 카드의 위력 3 증가",
    "메가톤펀치!": "부분증강-팔의 수치만큼 이 카드의 위력이 증가함.\n[합 승리시] 부분증강-팔의 수치x5%만큼 이 카드가 가하는 피해량이 증가함.\n[적중 시] 파열 2 부여. 부분증강-팔을 보유하고 있다면 대신 파열 3을 부여.",
    "원투!원투!": "부분증강-팔의 수치만큼 이 카드의 위력이 증가함.\n[합 승리 시] 부분증강 1 증가.\n1타&2타\n[적중 시] 파열 횟수 1 증가.\n3타\n[적중 시] 파열 위력 1, 파열 횟수 2 증가.\n4타\n[타격 시작 시] 부분증강-팔의 수치가 3이상이라면, 이 타격의 위력 2 증가.\n[적중 시] 파열 2 부여. 부분증강-팔을 보유하고 있다면 파열 횟수 2 추가 부여.",
    "어퍼커어엇-!!!": "부분증강-팔의 수치만큼 이 카드의 위력이 증가함.\n[합 승리 시] 부분증강-팔의 수치가 5라면 이 카드의 피해량이 50%, 위력이 2 증가하며, 이 카드의 [적중 시] 효과에 '자신의 부분증강 수치를 1로 만듬.'을 추가함.\n[적중 시] 파열 위력 2, 파열 횟수 1 부여.",
    "날때리면네가더아플걸?": "부분증강-팔을 보유하고 있다면 피격 직전, 수치x3만큼 보호막을 얻음.\n[적중 시] 파열 2 부여. 부분증강-팔의 수치가 5라면 1 소모하여 파열 위력 2, 파열 횟수 1 추가 부여.",
    "제트킥!!!": "부분증강-다리의 수치만큼 이 카드의 위력이 증가함.\n[합 승리시] 부분증강 1 증가.\n[적중 시] 파열 횟수 2 증가.",
    "원투...인척발차기!": "부분증강-다리의 수치 만큼 이 카드의 위력이 증가함.\n[적중 시] 파열 위력 1, 파열 횟수 3 증가.",
    "전력 질주": "[사용 시] 부분증강-다리의 수치만큼 다음 턴 시작 시 신속을 얻음. 현재 상태가 부분증강-팔이라면 이 효과는 발동하지 않음.\n[사용 시] 부분증강이 1 증가함.",
    "회피 태세": "부분증강-다리의 수치만큼 이 카드의 위력이 증가함.(최대 3)\n자신이 신속을 보유하고 있다면 이 카드의 위력이 2 증가함.\n[회피 성공 시] 다음 턴 시작 시 신속 1 얻음.(최초 1회 한정)",
    "필~살!스피어!!!": "[일방 공격 시] 이 카드의 위력이 부분증강-다리의 수치만큼 증가함. 부분증강의 수치가 5라면 위력이 추가로 3 증가.\n[합 시작 전] 부분증강-다리의 수치 만큼 신속을 얻으며, 이 카드의 위력이 부분증강-다리의 수치만큼 증가함.\n[합 승리 시] 이 카드의 위력이 자신이 보유한 신속+부분증강의 수치만큼 증가. 부분증강의 수치가 5라면 위력이 추가로 5 증가.\n[적중 시] 파열 위력 5, 파열 횟수 2 부여. 부분증강 3 감소. 이 카드의 최종 위력/2 만큼 고정 피해를 입음.",
    "증강 전환": "[사용 시] 부분증강이 1 증가하고 부분증강의 상태를 변경함."
  };
  const flavors:Partial<Record<string,string>>={
  "임전무퇴": "\"내몸을믿고사즉생생즉사의마음가짐으로싸운다!!!\"",
  "부분증강-팔": "\"강철도부수는원투펀치스트라이크!!!\"",
  "부분증강-다리": "\"간다철문도부수는슈퍼울트라캡숑제트킥!!!\"",
  "필~살!스피어!!!": "\"이건마치내가총알이된기분이야!돌진-!!!\""
};

  const arm='WHITNEY_ARM', leg='WHITNEY_LEG';
  const keywords={
    [arm]:{name:'부분증강-팔',tooltip:descriptions['부분증강-팔'],flavor:flavors['부분증강-팔'],color:'#e3aa72',aliases:[]},
    [leg]:{name:'부분증강-다리',tooltip:descriptions['부분증강-다리'],flavor:flavors['부분증강-다리'],color:'#8ec8ff',aliases:[]}
  };
  function card(id:string,name:string,type:CardType,power:number,manaCost:number,options:Partial<CardDefinition>={}):CardDefinition {
    return {id:'whitney-'+id,name,type,power,manaCost,description:descriptions[name],flavor:flavors[name],effects:[],...options};
  }
  const hit=(hitNumbers:number[],potency?:number,count?:number):CardEffect=>
    ({trigger:'ON_HIT',hitNumbers,action:'APPLY_KEYWORD',target:'TARGET',keyword:'RUPTURE',potency,count});
  const punch=card('punch','메가톤펀치!','ATTACK',8,0);
  const combo=card('combo','원투!원투!','MULTI_ATTACK',11,2,{hitCount:4,effects:[
    hit([1,2],undefined,1),hit([3],1,2),hit([4],2),
    {...hit([4],undefined,2),conditions:[{kind:'HAS_KEYWORD',keyword:arm}]}
  ]});
  const uppercut=card('uppercut','어퍼커어엇-!!!','ATTACK',13,3);
  const counter=card('counter','날때리면네가더아플걸?','COUNTER',12,1);
  const kick=card('kick','제트킥!!!','ATTACK',11,1);
  const feint=card('feint','원투...인척발차기!','ATTACK',13,2,{effects:[hit([1],1,3)]});
  const sprint=card('sprint','전력 질주','SPECIAL',0,3,{specialTarget:'SELF'});
  const stance=card('stance','회피 태세','EVADE',8,1);
  const spear=card('spear','필~살!스피어!!!','ATTACK',11,4);
  const swap=card('swap','증강 전환','SPECIAL',0,1,{specialTarget:'SELF'});
  const augmentation=card('augmentation','부분증강','SPECIAL',0,0);
  const morale=card('morale','임전무퇴','SPECIAL',0,0);
  const followUp=card('follow-up','맞고때리고피하고때리고그냥때리기!','SPECIAL',0,0);

  const levels=new WeakMap<Combatant,number>();
  const blessingLocked=new WeakSet<Combatant>();
  const reservedStances=new WeakSet<object>();
  const mode=(u:Combatant)=>u.keywords[leg]?leg:arm;
  const limb=(u:Combatant,id:KeywordId)=>u.keywords[id]?.potency??0;
  const amount=(u:Combatant)=>limb(u,mode(u));
  const level=(u:Combatant)=>u.hp>0?Math.min(4,Math.floor((u.maxHp-u.hp)*5/u.maxHp)):0;
  function augmentationBonuses(u:Combatant){
    const a=u.keywords.EDEN_CHAIN?0:limb(u,arm),l=u.keywords.EDEN_CHAIN?0:limb(u,leg);
    return {ATTACK_UP:Math.max(0,a-3)+Number(l===5),DEFENSE_UP:Number(l>=4),
      HASTE:Number(a>=3)+Math.min(2,Math.max(0,l-2))};
  }
  function noteAugmentation(b:HeroBattleContext,u:Combatant):void {
    const bonus=augmentationBonuses(u);
    b.note(`${u.name}: [${keywords[mode(u)].name}] 단계 ${amount(u)} · 공격력 증가 ${bonus.ATTACK_UP} · 방어력 증가 ${bonus.DEFENSE_UP} · 신속 ${bonus.HASTE}`);
  }
  function setAugmentation(b:HeroBattleContext,u:Combatant,id:KeywordId,potency:number):void {
    if(!b.keywordActive(u,id))return;
    const value=Math.min(5,Math.max(0,potency));
    if(u.keywords[id]?.potency===value)return;
    const previous=mode(u),old=amount(u);
    delete u.keywords[arm];delete u.keywords[leg];
    u.keywords[id]={potency:value,count:null};
    if(previous!==id)b.note(`${u.name}: 증강 전환 · ${keywords[previous].name} ${old} → ${keywords[id].name} ${value}`);
    noteAugmentation(b,u);
    b.emit('AUGMENTATION_CHANGED',{ownerId:u.id,keyword:id,potency:value});
  }
  const change=(b:HeroBattleContext,u:Combatant,delta:number)=>setAugmentation(b,u,mode(u),amount(u)+delta);
  function updateMorale(b:HeroBattleContext,u:Combatant):void {
    if(u.hp<=0)return;
    const step=level(u);
    if(step>0&&!blessingLocked.has(u)){
      blessingLocked.add(u);
      b.note(`${u.name}: 임전무퇴 발동 · 이번 전투에서 가호 획득 불가`);
    }
    if((levels.get(u)??0)===step)return;
    const old=levels.get(u)??0;
    levels.set(u,step);
    b.note(`${u.name}: 임전무퇴 ${old} → ${step}단계 (공격력 증가 ${step}, 취약 ${step*2})`);
  }
  const extraAttackTurn=new WeakMap<Combatant,number>();
  function extraAttack(b:HeroBattleContext,u:Combatant,target:Combatant|undefined,c:CardDefinition,extra:HeroEffectContext):void {
    if(extra.additional||u.hp<=0||!target||target.hp<=0||!b.keywordActive(u,mode(u)))return;
    if(extraAttackTurn.get(u)===b.turn){
      b.note(`${u.name}: 추가 공격 미발동 · 턴당 발동 횟수 소진 (1/1)`);
      return;
    }
    if(amount(u)<3){
      b.note(`${u.name}: 추가 공격 미발동 · 부분증강 부족 (${amount(u)}/3) · 발동 횟수 0/1`);
      return;
    }
    extraAttackTurn.set(u,b.turn);
    if(!b.executeAdditionalAttack(u,target,c)){
      extraAttackTurn.delete(u);
      return;
    }
    b.note(`${u.name}: 맞고때리고피하고때리고그냥때리기! → [${c.name}] 추가 공격 · 기본 위력 ${c.power} · 발동 횟수 1/1 · 부분증강 1 소모`);
    change(b,u,-1);
  }
  const rules:HeroRules={
    keywordBonuses(u){
      const bonus=augmentationBonuses(u),step=level(u);
      return {...bonus,ATTACK_UP:bonus.ATTACK_UP+step,VULNERABLE:step*2};
    },
    onHealthChange:updateMorale,
    canGainKeyword(b,u,id){
      if(id!=='BLESSING')return true;
      updateMorale(b,u);
      return !blessingLocked.has(u);
    },
    onTurnHand(b,u){
      if(!u.hand.some(c=>c.id===swap.id)){
        b.createCard(u,swap);
        b.note(`${u.name}: [${swap.name}] 손패에 생성`);
        return true;
      }
    },
    dynamicEvade:c=>c.id===stance.id,
    cardPower(b,u,c){
      const a=b.kw(u,arm), l=b.kw(u,leg);
      switch(c.id){
        case punch.id:case combo.id:case uppercut.id:return a;
        case kick.id:case feint.id:return l;
        // The stance's specified 13/16 totals already define its leg-stage bonuses.
        case stance.id:return Math.min(l,3)+(b.kw(u,'HASTE')>0?2:0)+(l===5?3:0)-Number(l>=4);
        case counter.id:return a===5?2:0;
        default:return 0;
      }
    },
    onEffect(b,u,c,event,target,extra){
      const a=b.kw(u,arm), l=b.kw(u,leg), total=a+l, use=extra.attackUse;
      const rupture=(potency?:number,count?:number)=>b.apply(target,'RUPTURE',{potency,count});
      if(event==='ON_BATTLE_START'&&c.id===augmentation.id)setAugmentation(b,u,arm,3);
      if(event==='ON_USE'){
        if(c.id===swap.id)setAugmentation(b,u,mode(u)===arm?leg:arm,total+1);
        if(c.id===sprint.id){
          if(l)b.apply(u,'HASTE',{potency:l,count:1});
          change(b,u,1);
        }
      }
      if(event==='BEFORE_CLASH'&&c.id===spear.id&&l){
        b.apply(u,'HASTE',{potency:l,count:1,immediate:true});
        extra.powerBonus=(extra.powerBonus??0)+l;
        b.note(`${u.name}: [${c.name}] 합 시작 전 신속 +${l}, 위력 +${l}`);
      }
      if(event==='ON_UNILATERAL_ATTACK'&&c.id===spear.id&&use){
        use.powerBonus=l+(total===5?3:0);
        if(use.powerBonus)b.note(`${u.name}: [${c.name}] 일방 공격 위력 +${use.powerBonus}`);
      }
      if(event==='ON_ATTACK'&&c.id===kick.id)b.note(`${u.name}: [제트킥!!!] 신속 비례 피해량 보정 없음`);
      if(event==='ON_CLASH_WIN'&&use){
        if(c.id===punch.id)use.damageBonus=a*.05;
        if(c.id===combo.id||c.id===kick.id)change(b,u,1);
        if(c.id===uppercut.id&&a===5){
          use.powerBonus=2;use.damageBonus=.5;
          b.note(`${u.name}: [${c.name}] 합 승리 강화 · 위력 +2, 피해량 +50%`);
        }
        if(c.id===spear.id){
          use.powerBonus=b.kw(u,'HASTE')+total+(total===5?5:0);
          if(use.powerBonus)b.note(`${u.name}: [${c.name}] 합 승리 위력 +${use.powerBonus}`);
        }
      }
      if(event==='ON_HIT_START'&&c.id===combo.id&&extra.hitIndex===3&&a>=3){
        extra.hitPowerBonus=2;
        b.note(`${u.name}: [${c.name}] 4타 위력 +2`);
      }
      if(event==='ON_HIT'){
        switch(c.id){
          case punch.id:rupture(a>0?3:2);break;
          case uppercut.id:
            rupture(2,1);
            if(use?.damageBonus===.5)setAugmentation(b,u,mode(u),1);
            break;
          case counter.id:
            rupture(2);
            if(a===5){
              change(b,u,-1);
              rupture(2,1);
              b.note(`${u.name}: [${c.name}] 강화 적중 · 부분증강-팔 5 → 4 · 파열 위력 +2, 횟수 +1`);
            }else b.note(`${u.name}: [${c.name}] 강화 미발동 · 부분증강-팔 ${a}/5`);
            break;
          case kick.id:rupture(undefined,2);break;
          case spear.id:
            rupture(5,2);change(b,u,-3);
            b.dealEffectDamage(u,u,Math.floor((extra.damagePower??0)/2),{ignoreMitigation:true,kind:'RECOIL',label:'필~살!스피어!!! 반동'});
            break;
        }
      }
      if(c.id===counter.id){
        if(event==='BEFORE_COUNTER_HIT'&&a>0)b.apply(u,'SHIELD',{potency:a*3});
        if(event==='AFTER_COUNTER')extraAttack(b,u,target,punch,extra);
      }
      if(c.id===stance.id&&event==='ON_EVADE_SUCCESS'&&extra.evadeSource&&!reservedStances.has(extra.evadeSource)){
        reservedStances.add(extra.evadeSource);
        b.apply(u,'HASTE',{potency:1,count:1});
      }
      if(c.id===stance.id&&event==='AFTER_EVADE')extraAttack(b,u,extra.attacker,kick,extra);
    }
  };
  const hero:PlayableHero={
    id:'whitney',name:'휘트니',role:'공격 · 파열 · 추가 공격',symbol:'✦',color:'#8ec8ff',
    maxHp:120,maxMana:20,manaRegen:2,recoverAtEnd:true,speed:[3,6],
    deck:[punch,punch,combo,uppercut,counter,kick,feint,sprint,stance,spear],
    generatedCards:[swap],passives:[augmentation,morale,followUp],keywords:[arm,leg],rules
  };
  const api={remaining:(b:any,u:any)=>Number(extraAttackTurn.get(u)!==b.turn),hero,keywords,noteAugmentation,protectedKeyword:(id:KeywordId)=>id===arm||id===leg};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.Whitney=api;
})(typeof window!=='undefined'?window:globalThis);
