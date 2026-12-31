(function (root: any) {
  const HUNGER = 'ABADDON_HUNGER';
  const SATIETY = 'ABADDON_SATIETY';
  const FRUSTRATION = 'ABADDON_FRUSTRATION';
  const hungerBonuses: readonly BossCardModifiers[] = [
    {}, {}, {damage:.1}, {damage:.2}, {damage:.3}, {damage:.4,power:1}
  ];
  const resources: Record<string,BossResource> = {
    [HUNGER]: {name:'채워지지 않는 허기', aliases:['허기'], min:1,max:5,
      tooltip:"-최솟값 1, 최댓값 5\n이 키워드는 외부 효과로 제거되지 않음.\n수치에 따라 아바돈이 아래와 같은 효과를 얻음.\n-1:효과 없음\n-2:피해량 증가 1\n-3:피해량 증가 2\n-4:피해량 증가 3\n-5:피해량 증가 4, 위력 증가 1, 턴 종료시 강력한 스킬을 사용."},
    [SATIETY]: {name:'포만감', min:0,max:10,
      tooltip:"-최댓값 10\n턴 종료 시 최대 체력의 수치% 만큼 아바돈이 체력을 회복함.\n이번 턴에 포만감을 획득하지 못했다면 수치 1 감소.",
      flavor:'"순간의 만족. 영원하지 않을 채워짐."'},
    [FRUSTRATION]: {name:'좌절감', min:0,max:3,
      tooltip:"-최댓값 3\n-턴 종료시 수치가 3이라면 '채워지지 않는 허기'의 효과를 무시하고 '포식'을 다음 턴에 즉시 사용."}
  };

  const cut:CardDefinition = {id:'abaddon-cut',name:'잘라내기',type:'ATTACK',power:8,
    description:"[적중 시] 출혈 3, 횟수 2 부여",
    effects:[{trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BLEED',potency:3,count:2}]};
  const mince:CardDefinition = {id:'abaddon-mince',name:'다지기',type:'ATTACK',power:9,
    description:"[적중 시] 다음 턴 시작 시 취약 1 부여\n[적중 시] 출혈 2, 횟수 1 부여",
    effects:[{trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BLEED',potency:2,count:1}]};
  const tear:CardDefinition = {id:'abaddon-tear',name:'뜯어먹기',type:'COUNTER',power:6,
    description:"[적중 시] 다음 턴 시작시 취약 1 부여\n[적중 시] 출혈 횟수 3 부여\n[적중 시] 체력 1~5 회복",
    effects:[{trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BLEED',count:3}]};
  const eat:CardDefinition = {id:'abaddon-eat',name:'섭취',type:'ATTACK',power:11,
    description:"포만감을 보유하고 있지 않다면 이 카드의 위력 +2\n[합 패배 시]\t 채워지지 않는 허기 1 증가.\n[합 승리 시]\t 합에서 패배한 카드의 소모 마력 만큼 포만감을 얻음\n[적중 시] 출혈 2, 횟수 2 부여.",
    effects:[{trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword:'BLEED',potency:2,count:2}]};
  const devour:CardDefinition = {id:'abaddon-devour',name:'포식',type:'ATTACK',power:18,
    description:"좌절감의 효과로 이 카드가 발동되었다면 이 카드의 위력 +5\n[합 시작 전] 자신의 채워지지 않는 허기를 모두 소모함(최대 4), 소모한 채워지지 않는 허기에 비례하여 이 카드의 피해량이 증가함.(수치 당 +4%)\n[합 패배 시] 좌절감 1 얻음. 다음 턴 시작시 채워지지 않는 허기의 수치가 3이 되도록 채워지지 않는 허기를 얻음. 이 카드가 좌절감의 효과로 발동되었다면 대신 좌절감을 모두 제거한 뒤, 다음 턴 시작시 취약 3을 얻음.\n[합 승리 시] 좌절감을 보유하고 있다면 좌절감을 전부 제거하고 다음 턴 시작 시 공격력 증가 1, 신속 1을 얻음.\n[적중 시] 포만감을 5 얻음\n[적중 시] 출혈 위력 4, 출혈 횟수 2 증가.\n[적중 시] 공격력 감소 위력 1, 횟수 2 증가.\n[적 처치 시] 포만감을 5 얻음.",
    effects:[{trigger:'ON_HIT',actions:[
      {action:'APPLY_KEYWORD',target:'TARGET',keyword:'BLEED',potency:4,count:2},
      {action:'APPLY_KEYWORD',target:'TARGET',keyword:'ATTACK_DOWN',potency:1,count:2}
    ]}]};
  const normalMoves = [cut,mince,tear];

  const [beelzebub, starving, letMeEat]:CardDefinition[] = [
    {id:'abaddon-beelzebub',name:'벨제부브',type:'SPECIAL',power:0,effects:[],
      description:"전투 시작 시, 채워지지 않는 허기를 1 얻음.\n2번째 턴부터, 매 턴 시작시 채워지지 않는 허기를 1 얻음.\n채워지지 않는 허기의 수치가 최대치에 도달하였다면 포만감에 의해 수치가 변동되지 않고, 다음 턴에 강력한 카드 '포식'을 사용함.\n턴 종료 시, 포만감을 보유하고 있다면 채워지지 않는 허기가 1 감소."},
    {id:'abaddon-starving',name:'배... 고파...',type:'SPECIAL',power:0,effects:[],
      description:"매 턴 '섭취' 카드를 사용함.\n'섭취' 카드가 합에서 승리하면 포만감을 얻음.\n'섭취' 카드가 합에서 패배하면 채워지지 않는 허기를 얻음.\n턴 종료 시 보유하고 있는 포만감에 비례하여 체력을 회복.\n다음 턴에 '포식'을 사용할 예정이라면 '섭취'를 대신하여 '포식'을 사용."},
    {id:'abaddon-let-me-eat',name:'먹게... 해줘...',type:'SPECIAL',power:0,effects:[],
      description:"'포식'의 합 패배시 '좌절감'을 얻음.\n턴 종료시 좌절감의 수치가 3이라면 강화된 '포식'을 사용.\n강화된 '포식'의 합 패배시, 아바돈이 다음 턴 시작시 취약 3을 얻음."}
  ];

  interface AbaddonState {
    gainedSatiety: boolean;
    hungerFloor: boolean;
    normalTurn?:number;
    enhancedTurn?:number;
    devourBonuses: WeakMap<CardDefinition,BossCardModifiers>;
  }
  const states = new WeakMap<Combatant,AbaddonState>();
  const value = (battle:BossBattleContext,id:KeywordId) => battle.kw(battle.boss,id);
  const hungerBonus = (battle:BossBattleContext) => hungerBonuses[value(battle,HUNGER)];

  function reserveDevour(battle:BossBattleContext,state:AbaddonState):void {
    if(value(battle,HUNGER)!==5||state.normalTurn!==undefined)return;
    state.normalTurn=battle.turn+1;
    battle.note(`아바돈: 허기 최대치 5 · ${state.normalTurn}턴 포식 예약`);
  }
  function changeHunger(battle:BossBattleContext,state:AbaddonState,delta:number,reason:string):void {
    const before=value(battle,HUNGER);
    battle.setBossResource(HUNGER,before+delta);
    battle.note(`아바돈: ${reason} · 허기 ${before} → ${value(battle,HUNGER)}`);
    reserveDevour(battle,state);
  }

  function gainSatiety(battle:BossBattleContext,state:AbaddonState,amount:number):void {
    if(amount<=0)return;
    state.gainedSatiety=true;
    const before=value(battle,SATIETY);
    battle.setBossResource(SATIETY,before+amount);
    battle.note(`아바돈: 포만감 획득 요청 +${amount} · ${before} → ${value(battle,SATIETY)}`);
  }

  function onEffect(battle:BossBattleContext,card:CardDefinition,trigger:EffectTrigger,target:Combatant,extra:BossEffectContext):void {
    if(card.id===beelzebub.id&&trigger==='ON_BATTLE_START'){
      states.set(battle.boss,{gainedSatiety:false,hungerFloor:false,devourBonuses:new WeakMap()});
      for(const [id,resource] of Object.entries(resources))battle.setBossResource(id,resource.min);
      return;
    }
    const state=states.get(battle.boss);
    switch(card.id){
      case beelzebub.id:
        if(trigger==='ON_TURN_START'&&battle.turn>1){
          const hunger=value(battle,HUNGER);
          changeHunger(battle,state,Math.max(state.hungerFloor?3:1,hunger+1)-hunger,state.hungerFloor?'턴 시작 자연 증가 및 포식 합 패배 하한':'턴 시작 자연 증가');
          state.hungerFloor=false;
        }
        if(trigger==='ON_TURN_END'){
          const before=value(battle,SATIETY);
          if(!state.gainedSatiety)battle.setBossResource(SATIETY,before-1);
          const satiety=value(battle,SATIETY);
          battle.note(`아바돈: 포만감 ${state.gainedSatiety?'획득':'미획득'} · 자연 감소 ${before-satiety}`);
          state.gainedSatiety=false;
          if(satiety>0){
            battle.executeEffectAction({action:'HEAL',value:Math.floor(battle.boss.maxHp*satiety/100)},battle.boss,battle.boss);
            if(value(battle,HUNGER)===5)battle.note('아바돈: 허기 최대치 · 포식 사용 전까지 포만감에 의한 허기 감소 생략');
            else changeHunger(battle,state,-1,'포만감');
          }
          reserveDevour(battle,state);
          if(value(battle,FRUSTRATION)===3){
            state.enhancedTurn=battle.turn+1;
            battle.note(`아바돈: 좌절감 3 · ${state.enhancedTurn}턴 강화 포식 예약`);
          }
        }
        break;
      case mince.id:
      case tear.id:
        if(trigger==='ON_HIT'){
          battle.reserveKeyword(target,'VULNERABLE',1);
          if(card.id===tear.id)battle.executeEffectAction({action:'HEAL',value:battle.randint(1,5)},battle.boss,target);
        }
        break;
      case eat.id:
        if(trigger==='ON_CLASH_LOSE')changeHunger(battle,state,1,'[섭취] 합 패배');
        if(trigger==='ON_CLASH_WIN'){battle.note(`${battle.boss.name}: [섭취] 합 승리 · 상대 실제 비용 ${extra.paidMana??0}`);gainSatiety(battle,state,extra.paidMana??0);}
        break;
      case devour.id:
        if(trigger==='BEFORE_CLASH'&&!state.devourBonuses.has(card)){
          battle.note(`${battle.boss.name}: [${card.name}] 합 시작 전 효과 발동`);
          const hunger=value(battle,HUNGER);
          const spent=hunger-1;
          const bonus=hungerBonus(battle);
          state.devourBonuses.set(card,{...bonus,damage:(bonus.damage??0)+spent*.04});
          state.normalTurn=undefined;
          battle.setBossResource(HUNGER,hunger-spent);
          battle.note(`${battle.boss.name}: [${card.name}] 허기 ${hunger} → ${hunger-spent} · ${spent} 소모 · 소모 전 위력 +${bonus.power??0}, 피해량 +${Math.round((bonus.damage??0)*100)}% · 소모 보정 +${spent*4}%`);
        }
        if(trigger==='ON_UNILATERAL_ATTACK'){
          state.devourBonuses.delete(card);
          battle.note(`${battle.boss.name}: [${card.name}] 일방 공격 · 허기 소모 없음 · 허기 ${value(battle,HUNGER)} 유지`);
        }
        if(trigger==='ON_CLASH_DRAW'||trigger==='ON_ATTACK_END')state.devourBonuses.delete(card);
        if(trigger==='ON_CLASH_LOSE'){
          state.devourBonuses.delete(card);
          state.hungerFloor=true;
          battle.note(`${battle.boss.name}: [${card.name}] 합 패배 · 다음 턴 허기 하한 3 예약`);
          if(card.enhanced){
            battle.note('아바돈: 강화 포식 합 패배 · 좌절감 제거');
            battle.setBossResource(FRUSTRATION,0);
            battle.reserveKeyword(battle.boss,'VULNERABLE',3);
          }else battle.setBossResource(FRUSTRATION,value(battle,FRUSTRATION)+1);
        }
        if(trigger==='ON_CLASH_WIN'&&value(battle,FRUSTRATION)>0){
          battle.note('아바돈: 포식 합 승리 · 좌절감 제거');
          battle.setBossResource(FRUSTRATION,0);
          battle.reserveKeyword(battle.boss,'ATTACK_UP',1);
          battle.reserveKeyword(battle.boss,'HASTE',1);
        }
        if(trigger==='ON_HIT')gainSatiety(battle,state,5);
        if(trigger==='ON_KILL'&&extra.defeatedByHit)gainSatiety(battle,state,5);
        break;
    }
  }

  const encounter:BossEncounter = {
    copyPreviewState(from,to){states.set(to,{...states.get(from),devourBonuses:new WeakMap()});},
    fixedParty:['zeta','yvonne','xenia'],
    name:'아바돈',maxHp:559,speed:[2,5],moves:[...normalMoves,eat,devour],
    passives:[beelzebub,starving,letMeEat],resources,onEffect,
    cardModifiers(battle,card){
      const bonus=states.get(battle.boss).devourBonuses.get(card)??hungerBonus(battle);
      if(card.id===eat.id&&value(battle,SATIETY)===0)return {...bonus,power:(bonus.power??0)+2};
      return bonus;
    },
    planMoves(battle,count){
      const state=states.get(battle.boss);
      const enhanced=(state.enhancedTurn??Infinity)<=battle.turn;
      const normal=(state.normalTurn??Infinity)<=battle.turn;
      if(enhanced)state.enhancedTurn=undefined;
      if(normal)state.normalTurn=undefined;
      const moves=[enhanced?{...devour,power:devour.power+5,enhanced:true}:normal?devour:eat];
      let counters=0;
      while(moves.length<count){
        const move=normalMoves[battle.randint(0,counters<2?2:1)];
        moves.push(move);
        if(move===tear)counters++;
      }
      for(let i=moves.length-1;i>0;i--){
        const other=battle.randint(0,i);
        [moves[i],moves[other]]=[moves[other],moves[i]];
      }
      return moves;
    }
  };

  const entry:RaidBossEntry={name:encounter.name,encounters:{OMEN:encounter}};
  if(typeof module!=='undefined'&&module.exports)module.exports=entry;
  root.AbaddonRaid=entry;
})(typeof window!=='undefined'?window:globalThis);
