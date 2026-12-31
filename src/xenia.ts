(function(root:any){
  const LUCK='XENIA_LUCK', DEPLETION='XENIA_DEPLETION';
  const protectedKeyword=(id:string)=>id===LUCK||id===DEPLETION;
  const kw=(unit:Combatant,id:string)=>unit.keywords[id]?.potency??0;
  const pending=new WeakSet<Combatant>();
  const endedAt=new WeakMap<Combatant,number>();
  const evasion=new WeakMap<CardDefinition,{turn:number;count:number;bonus:number}>();
  const isXenia=(unit?:Combatant)=>unit?.id==='xenia';
  const canSpend=(unit:Combatant)=>unit.hp>0&&!unit.keywords.EDEN_CHAIN&&!pending.has(unit)&&!kw(unit,DEPLETION)&&kw(unit,LUCK)>0;

  function setLuck(unit:Combatant,value:number) {
    unit.keywords[LUCK]={potency:Math.max(0,Math.min(1000,value)),count:null};
  }
  function spend(b:HeroBattleContext,unit:Combatant,cost:number,partial=false):boolean {
    const value=kw(unit,LUCK);
    if(!canSpend(unit)||(!partial&&value<cost))return false;
    const paid=Math.min(value,cost);
    setLuck(unit,value-paid);
    b.note(`${unit.name}: 천운 소모 ${paid}/${cost} (${value} → ${kw(unit,LUCK)})`);
    if(kw(unit,LUCK)===0){
      pending.add(unit);b.note(`${unit.name}: 다음 턴 천운 고갈 예약`);
      b.emit('XENIA_DEPLETION_RESERVED',{ownerId:unit.id});
    }
    return true;
  }
  const evasions=new Set(['xenia-glory','xenia-baptism']);
  const isEvasion=(unit:Combatant,card?:CardDefinition)=>isXenia(unit)&&!!card&&evasions.has(card.id);
  const evadeBonus=(b:HeroBattleContext,unit:Combatant,card:CardDefinition)=>{
    const state=evasion.get(card);
    return isEvasion(unit,card)&&state?.turn===b.turn?state.bonus:0;
  };
  function evadeEnhance(b:HeroBattleContext,unit:Combatant,card:CardDefinition,incoming:number) {
    const current=unit.keywords.EVADE;
    if(!current)return;
    const difference=incoming-current.potency;
    const previous=evasion.get(card);
    const state=previous?.turn===b.turn?previous:{turn:b.turn,count:0,bonus:0};
    if(difference<=0)return;
    if(state.count>=2||!spend(b,unit,difference*4)){
      b.note(`${unit.name}: [${card.name}] 회피 강화 실패 · ${state.count>=2?'강화 횟수 소진':'천운 부족 또는 봉인'}`);
      return;
    }
    state.count++;
    state.bonus+=difference;
    evasion.set(card,state);
    current.potency+=difference;
    b.note(`${unit.name}: [${card.name}] 회피 위력 ${current.potency-difference} → ${current.potency} · 남은 강화 ${2-state.count}회`);
  }
  const burn=(b:HeroBattleContext,target:Combatant,potency?:number,count?:number)=>
    b.apply(target,'BURN',{potency,count});
  const passives:CardDefinition[]=[
    {id:'xenia-luck',name:"천운",type:'SPECIAL',power:0,effects:[],description:"전투 시작시, '천운' 1000을 얻음.\n적에게 공격을 받을 시, 해당 카드의 공격 위력 x 7만큼 천운을 소모하고 해당 카드를 무효화 함.\n(해당 카드의 [적중 시] 효과를 발동하지 않음.)\n전투 중 '천운'의 수치가 0이 될 경우, 다음 턴 시작 시 '천운 고갈'을 얻음.\n다음 턴 시작시 '천운 고갈'을 얻을 예정이라면 '천운', '성화(聖火)'가 비활성화됨."},
    {id:'xenia-sacred-fire',name:"성화(聖火)",type:'SPECIAL',power:0,effects:[],description:"전장의 화상 키워드 발동 시, 화상 위력x2만큼 즉시 천운을 회복함.(아군, 적군 모두 포함)\n-인위적으로 화상을 발동시키는 임의의 카드 효과로 대상이 입은 피해 역시 적용됨."},
    {id:'xenia-blue-flame',name:"청염",type:'SPECIAL',power:0,effects:[],description:"'천운'의 수치가 0이 아니라면, 제니아의 공격 카드 적중 시 화상 위력 1을 추가로 부여함.\n턴 시작시, 화상 위력이 19 이상이고 화상 횟수가 24 이상인 모든 적군에게 위력 감소 1 부여.",flavor:"\"유황과 불을 비와 같이 내리소사.\""},
    {id:'xenia-prayer',name:"성녀의 기도",type:'SPECIAL',power:0,effects:[],description:"턴 시작시 자신을 제외하고 현재 체력이 최대 체력의 60% 이하인 아군 중 가장 체력 수치가 낮은 아군에게 '가호' 1 부여.\n현재 체력이 최대 체력의 60% 이하인 아군이 없다면 발동하지 않음.",flavor:"\"마나티의 이름으로.\""},
  ];
  const keywords={
    [LUCK]:{name:"천운",tooltip:"-최댓값 1000\n해당 키워드의 수치가 0이 아니라면 적이 자신을 공격할 확률이 10% 증가함.\n수치가 0이 되면 다음 턴 시작시 '천운 고갈'을 얻음",flavor:"\"하늘이 하사한 절대적인 행운. 그 행운은 인과마저 비트나 ■■■■■■■■■■■■■■■■■■\""},
    [DEPLETION]:{name:"천운 고갈",tooltip:"-최댓값 2\n해당 키워드를 얻을 시 수치 2로 시작함.\n이 키워드는 외부 효과로 인해 수치가 변동하지 않음.\n이 키워드를 보유하고 있는 동안 제니아가 다음과 같은 효과를 얻음.\n-받는 피해량 +30%\n-속도 -2\n-방어력 -4\n-패시브 '천운', '성화(聖火)', '청염'이 비활성화됨\n턴 종료시 1 감소.\n이 키워드의 수치가 0이 되면 즉시 제거하고 제니아가 '천운'을 777얻음.",flavor:"\"잠시 운이 다하였을뿐.\""},
  };
  const fireball:CardDefinition={id:'xenia-fireball',name:"파이어볼",type:'ATTACK',power:11,manaCost:2,description:"[적중 시] 화상 2 부여.",effects:[]};
  const holyName:CardDefinition={id:'xenia-name',name:"주의 이름으로...",type:'ATTACK',power:11,manaCost:2,description:"[합 시작 전] 천운을 소모할 수 있다면 천운을 20 소모하여 이 카드의 위력 3 증가.\n[적중 시] 화상 위력 1, 화상 횟수 2 증가.",effects:[]};
  const wave:CardDefinition={id:'xenia-wave',name:"플레임 웨이브",type:'AREA_ATTACK',power:15,manaCost:3,description:"[적중 시] 화상 위력 3, 화상 횟수 2 증가.\n[적중 시] 화상 위력이 15 이상인 대상 1인 당 마력 1 회복(최대 3)",effects:[]};
  const glory:CardDefinition={id:'xenia-glory',name:"마나티의 이름 아래 영광 있으리라!",type:'EVADE',power:14,manaCost:0,description:"[회피 판정 전] 대상의 공격 위력이 이 카드의 위력보다 높다면 그 차이만큼 위력을 증가시키고 증가한 위력x4만큼 천운이 감소함.(턴 당 최대 2회)\n천운을 소모할 수 없다면 위 효과는 발동하지 않음.",effects:[]};
  const baptism:CardDefinition={id:'xenia-baptism',name:"세례",type:'EVADE',power:12,manaCost:0,description:"[회피 판정 전] 대상의 공격 위력이 이 카드의 위력보다 높다면 그 차이만큼 위력을 증가시키고 증가한 위력x4만큼 천운이 감소함.(턴 당 최대 2회)\n천운을 소모할 수 없다면 위 효과는 발동하지 않음.\n[회피 성공 시] 대상이 화상을 보유하고 있다면 화상 횟수 1 증가.",effects:[]};
  const blessing:CardDefinition={id:'xenia-blessing',name:"마나티의 가호",type:'SPECIAL',power:0,manaCost:2,description:"[사용 시] 대상에게 가호 1, 보호막 20, 화상 횟수 3을 부여함.",effects:[],specialTarget:'ANY'};
  const absolution:CardDefinition={id:'xenia-absolution',name:"세죄(洗罪)",type:'SPECIAL',power:0,manaCost:4,description:"[사용 시] 대상의 화상 횟수가 5 이상이라면 즉시 화상을 3회 발동시킴.\n[사용 시] 화상 위력 2, 화상 횟수 3 부여.",effects:[],specialTarget:'ANY'};

  const hero:PlayableHero={
    id:'xenia',name:'제니아',realName:'케르테',role:'회피 탱커',symbol:'✧',color:'#ee8c89',
    maxHp:102,maxMana:18,manaRegen:2,recoverAtEnd:true,speed:[3,6],
    deck:[fireball,fireball,holyName,holyName,wave,glory,glory,baptism,blessing,absolution],
    passives,keywords:[LUCK,DEPLETION,'BURN','BLESSING','SHIELD','POWER_DOWN'],
    rules:{
      onEffect(b,owner,card,event,target,extra){
        if(card.id==='xenia-luck'&&event==='ON_BATTLE_START'&&!owner.keywords[LUCK])setLuck(owner,1000);
        if(card.id==='xenia-prayer'&&event==='ON_TURN_START'){
          const candidates=b.friends(owner).filter(ally=>ally!==owner&&ally.hp>0&&ally.hp*10<=ally.maxHp*6);
          if(candidates.length){
            const lowest=Math.min(...candidates.map(ally=>ally.hp));
            const tied=candidates.filter(ally=>ally.hp===lowest);
            const recipient=tied[tied.length===1?0:b.randint(0,tied.length-1)];
            b.note(`${owner.name}: [성녀의 기도] 체력 60% 이하 ${candidates.length}명 · ${recipient.name} 선택 (${recipient.hp}/${recipient.maxHp})`);
            b.apply(recipient,'BLESSING',{potency:1});
          }else b.note(`${owner.name}: [성녀의 기도] 체력 60% 이하의 다른 아군 없음`);
        }
        if(card.id==='xenia-blue-flame'&&event==='ON_TURN_START'&&!kw(owner,DEPLETION))for(const enemy of b.opponents(owner))if(b.kw(enemy,'BURN')>=19&&(enemy.keywords.BURN?.count??0)>=24){
          b.apply(enemy,'POWER_DOWN',{potency:1});
        }
        if(card.id===holyName.id&&event==='BEFORE_CLASH'&&spend(b,owner,20))extra.powerBonus=(extra.powerBonus??0)+3;
        if(evasions.has(card.id)&&event==='BEFORE_EVADE')evadeEnhance(b,owner,card,extra.incomingPower);
        if(card.id===baptism.id&&event==='ON_EVADE_SUCCESS'&&extra.attacker?.keywords.BURN)
          b.modifyKeyword(extra.attacker,'BURN',{count:1});
        if(event==='ON_USE'&&card.id===blessing.id){
          b.apply(target,'BLESSING',{potency:1});
          b.apply(target,'SHIELD',{potency:20});
          burn(b,target,undefined,3);
        }
        if(event==='ON_USE'&&card.id===absolution.id){
          if((target.keywords.BURN?.count??0)>=5){
            b.note(`${owner.name}: [${card.name}] ${target.name}의 화상 강제 발동 · 최대 3회`);
            for(let i=0;i<3;i++)if(!b.triggerBurn(target,true))break;
          }
          burn(b,target,2,3);
        }
        if(event==='ON_HIT'&&target.hp>0){
          if(card.id===fireball.id)burn(b,target,2);
          if(card.id===holyName.id)burn(b,target,1,2);
          if(card.id===wave.id)burn(b,target,3,2);
        }
        if(event==='ON_HIT'&&card.id===wave.id&&extra.burnAtHit>=15&&extra.attackUse&&extra.attackUse.manaRecovered<3){
          extra.attackUse.manaRecovered+=b.restoreMana(owner,1);
        }
      }
    }
  };
  const rules={
    hero,keywords,LUCK,DEPLETION,protectedKeyword,isEvasion,evadeBonus,
    clashBonus:(u:Combatant,c:CardDefinition)=>c.id===holyName.id&&canSpend(u)&&kw(u,LUCK)>=20?3:0,
    depletion:(unit:Combatant)=>kw(unit,DEPLETION),
    luck:(unit:Combatant)=>kw(unit,LUCK),
    depletionReserved:(unit:Combatant)=>pending.has(unit),
    beginTurn(unit?:Combatant){
      if(unit?.hp>0&&pending.delete(unit))unit.keywords[DEPLETION]={potency:2,count:null};
    },
    endTurn(b:HeroBattleContext,unit?:Combatant){
      if(!unit||!kw(unit,DEPLETION)||endedAt.get(unit)===b.turn)return;
      endedAt.set(unit,b.turn);
      if(--unit.keywords[DEPLETION].potency===0){
        delete unit.keywords[DEPLETION];
        setLuck(unit,777);
      }
    },
    negate(b:HeroBattleContext,unit:Combatant,power:number,attacker?:Combatant,card?:CardDefinition){
      if(!isXenia(unit)||!canSpend(unit))return false;
      b.note(`${unit.name}: [천운] ${attacker?.name??'공격자'}의 [${card?.name??'공격'}] · ${power} × 7 = ${power*7}`);
      return spend(b,unit,power*7,true);
    },
    onBurn(b:HeroBattleContext,unit:Combatant|undefined,power:number,target:Combatant){
      if(!unit||!canSpend(unit))return;
      const before=kw(unit,LUCK);
      setLuck(unit,before+power*2);
      if(before!==kw(unit,LUCK))b.note(`${unit.name}: [성화(聖火)] ${target.name}의 화상 위력 ${power} × 2 · 천운 ${before} → ${kw(unit,LUCK)}`);
    },
    onAttackHit(b:HeroBattleContext,attacker:Combatant,target:Combatant,card:CardDefinition){
      if(isXenia(attacker)&&kw(attacker,LUCK)>0&&!kw(attacker,DEPLETION)&&
         ['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(card.type))burn(b,target,1);
    }
  };
  if(typeof module!=='undefined'&&module.exports)module.exports=rules;
  root.Xenia=rules;
})(typeof window!=='undefined'?window:globalThis);
