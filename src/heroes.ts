(function(root:any){
  function card(id:string,name:string,type:CardType,power:number,manaCost:number,description:string,effects:CardEffect[]=[]):CardDefinition{
    return {id,name,type,power,manaCost,description,effects};
  }
  const passive=(id:string,name:string,description:string)=>card(id,name,'SPECIAL',0,0,description);
  const apply=(trigger:EffectTrigger,keyword:KeywordId,potency:number,target:EffectTarget='SELF'):CardEffect=>
    ({trigger,action:'APPLY_KEYWORD',keyword,potency,target});

  const triggers:Partial<Record<EffectTrigger,string>>={
    ON_USE:'사용 시',ON_CLASH_START:'합 시작 시',ON_CLASH_WIN:'합 승리 시',
    ON_CLASH_LOSE:'합 패배 시',ON_CLASH_DRAW:'합 무승부 시',ON_ATTACK:'공격 시',
    BEFORE_ATTACK:'공격 전',ON_HIT:'적중 시',ON_ATTACK_END:'공격 종료 시',
    ON_KILL:'적 처치 시',ON_ATTACKED:'공격받을 시',ON_HIT_TAKEN:'피격 시',
    ON_DAMAGED:'피해를 받을 시',ON_EVADE_SUCCESS:'회피 성공 시',ON_EVADE_FAIL:'회피 실패 시'
  };
  const attackEvents:EffectTrigger[]=['ON_USE','ON_CLASH_START','ON_CLASH_WIN','ON_CLASH_LOSE',
    'ON_CLASH_DRAW','ON_ATTACK','BEFORE_ATTACK','ON_HIT','ON_ATTACK_END','ON_KILL'];
  const guardEvents:EffectTrigger[]=['ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED'];
  const defenseEvents={GUARD:guardEvents,EVADE:[...guardEvents,'ON_EVADE_SUCCESS','ON_EVADE_FAIL'] as EffectTrigger[],
    COUNTER:[...guardEvents,'ON_HIT'] as EffectTrigger[]};
  const castPool:KeywordId[]=['BURN','BLEED','RUPTURE','POISON','ATTACK_UP','ATTACK_DOWN','DEFENSE_UP',
    'DEFENSE_DOWN','POWER_UP','POWER_DOWN','HASTE','BIND','PROTECTION','VULNERABLE','DAMAGE_UP',
    'DAMAGE_DOWN','DISTRACTION','FOCUS'];
  const uncounted=new Set<KeywordId>(['DISTRACTION','FOCUS']);
  function sample<T>(b:HeroBattleContext,items:readonly T[]):T{return items[b.randint(0,items.length-1)];}
  function rollKeyword(b:HeroBattleContext):Pick<NonNullable<CardDefinition['cast']>,'keyword'|'target'|'potency'|'count'>{
    const keyword=sample(b,castPool);
    return {keyword,target:b.randint(0,1)===0?'SELF':'ENEMY',potency:b.randint(1,5),
      count:uncounted.has(keyword)?undefined:b.randint(1,5)};
  }

  const manaBolt=card('zeta-bolt',"마력탄",'ATTACK',11,1,"효과 없음");
  const fireball=card('zeta-fireball',"파이어볼",'ATTACK',13,2,"[적중 시] 화상 2 부여.",[apply('ON_HIT','BURN',2,'TARGET')]);
  const barrier=card('zeta-barrier',"공용 마법-배리어",'GUARD',15,3,"[사용 시] 보호 2 얻음.",[apply('ON_USE','PROTECTION',2)]);
  const veil={...card('zeta-veil',"공용 마법-장막",'GUARD',14,1,"[피해를 받을 시] 다음 턴 시작시 취약 1 얻음"),reactiveGuard:true};
  const evade=card('zeta-evade',"우왓...!",'EVADE',10,0,"[회피 성공시] 다음 턴 시작시 공격력 증가 1 얻음");
  const breath={...card('zeta-breath','숨 고르기','SPECIAL',0,0,"이 카드는 덱으로 들어가지 않음.\n[사용 시] 자신의 마력 1~3 회복"),expiresAtTurnEnd:true};
  const castAttack={...card('zeta-cast-attack',"랜덤 캐스트-공격",'ATTACK',0,1,"이 카드는 턴 시작 시 위력, 소모 마력이 무작위로 결정된다.\n위력:0~20\n소모 마력:1~20"),randomCast:'attack' as const};
  const castMulti={...card('zeta-cast-multi',"랜덤 캐스트-연속 공격",'MULTI_ATTACK',1,1,"이 카드는 턴 시작 시 위력, 소모 마력, 타격 횟수가 무작위로 결정된다.\n위력:1~30\n소모 마력:1~25\n타격 횟수:1~10\n부여 키워드 위력:1~5\n부여 키워드 횟수:1~5"),hitCount:1,randomCast:'multi' as const};
  const castDefense={...card('zeta-cast-defense',"랜덤 캐스트-수비",'GUARD',0,0,"이 카드는 턴 시작 시 위력, 소모 마력, 타입이 무작위로 결정된다.\n위력:0~30\n소모 마력:0~15\n타입:방어, 회피, 반격"),randomCast:'defense' as const,reactiveGuard:true};
  const casts=passive('zeta-random-cast',"랜덤 캐스트","다음 카드를 통틀어 '랜덤 캐스트'라고 지칭함.\n-랜덤 캐스트-공격\n-랜덤 캐스트-연속 공격\n-랜덤 캐스트-수비\n\n'랜덤 캐스트' 카드는 다음과 같은 효과가 적용됨.\n-턴 시작시, 위력과 소모 마력, 이벤트, 키워드가 무작위로 지정됨.\n-각 키워드 별 확률과 이벤트 별 확률은 모두 동일하게 분산되어 있음.\n-단, '랜덤 캐스트-연속 공격'은 각 타격별 [적중 시] 이벤트의 발동 여부만 판단함.");
  const pause=passive('zeta-pause',"자... 잠깐만요...","이번 턴에 '랜덤 캐스트'를 발동한 횟수 만큼 다음 턴 시작시 손 패에 '숨 고르기' 카드를 얻음\n'숨 고르기' 카드는 턴 종료시 사용되지 않았다면 손패에서 자동으로 소멸한다.");
  const castCounts=new WeakMap<Combatant,number>();

  function rollCast(b:HeroBattleContext,owner:Combatant,item:CardDefinition):void{
    if(!item.randomCast||item.cast?.turn===b.turn)return;
    if(item.randomCast==='multi'){
      item.power=b.randint(1,30);item.manaCost=b.randint(1,25);item.hitCount=b.randint(1,10);
      item.cast={turn:b.turn};
      b.note(`${owner.name}: [${item.name}] 추첨 · 연속 공격 · 위력 ${item.power} · 소모 마력 ${item.manaCost} · ${item.hitCount}타 · 타격별 추가 효과 확률 20%`);
      return;
    }
    const defense=item.randomCast==='defense';
    if(defense)item.type=sample(b,['GUARD','EVADE','COUNTER'] as const);
    item.power=b.randint(0,defense?30:20);
    item.manaCost=b.randint(defense?0:1,defense?15:20);
    const events=defense?defenseEvents[item.type]:attackEvents;
    item.cast={turn:b.turn,trigger:sample(b,events),...rollKeyword(b)};
    const roll=item.cast;
    const types={ATTACK:'공격',GUARD:'방어',EVADE:'회피',COUNTER:'반격'};
    const target=roll.target==='SELF'?owner:owner.side==='ALLY'?b.boss:b.opponents(owner)[0]??owner;
    b.note(`${owner.name}: [${item.name}] 추첨 · ${types[item.type]} · 위력 ${item.power} · 소모 마력 ${item.manaCost} · [${triggers[roll.trigger]}] ${target.name}에게 ${b.keywordLabel(roll.keyword)} 위력 ${roll.potency}${roll.count===undefined?'':` · 횟수 ${roll.count}`}`);
  }
  const zeta:PlayableHero={
    id:'zeta',name:'제타',role:'랜덤 캐스트',symbol:'✦',color:'#a5a2e5',
    maxHp:95,maxMana:40,manaRegen:4,recoverAtEnd:true,speed:[1,5],
    deck:[manaBolt,manaBolt,fireball,fireball,barrier,veil,evade,castAttack,castMulti,castDefense],
    keywords:castPool,generatedCards:[breath],
    passives:[casts,pause,passive('zeta-unknown','???','???')],
    rules:{
      onDeal:rollCast,
      onSealedTurn(owner){castCounts.delete(owner);},
      onTurnHand(b,owner){
        const count=castCounts.get(owner)??0;
        if(count)b.note(`${owner.name}: [${pause.name}] 숨 고르기 ${count}장 생성`);
        for(let i=0;i<count;i++)b.createCard(owner,breath);
        castCounts.set(owner,0);
        for(const item of owner.hand)rollCast(b,owner,item);
      },
      onEffect(b,owner,item,event,target,extra){
        if(item.id===veil.id&&event==='ON_DAMAGED')b.reserveKeyword(owner,'VULNERABLE',1);
        if(item.id===evade.id&&event==='ON_EVADE_SUCCESS')b.reserveKeyword(owner,'ATTACK_UP',1);
        if(item.id===breath.id&&event==='ON_USE')b.executeEffectAction({action:'RESTORE_MANA',value:b.randint(1,3)},owner,owner);
        if(!item.randomCast)return;
        const opponent=extra.attacker&&extra.attacker.side!==owner.side?extra.attacker:target&&target.side!==owner.side?target:owner.side==='ALLY'?b.boss:b.opponents(owner)[0]??owner;
        if(event==='ON_USE'){
          const count=(castCounts.get(owner)??0)+1;
          castCounts.set(owner,count);
          b.note(`${owner.name}: [${pause.name}] 다음 턴 숨 고르기 ${count}장 예약`);
        }
        const rolled=item.randomCast==='multi'
          ?event==='ON_HIT'&&b.rng()<.2?rollKeyword(b):undefined
          :item.cast?.trigger===event?item.cast:undefined;
        if(item.randomCast==='multi'&&event==='ON_HIT'){
          const selected=rolled?.keyword?`${(rolled.target==='SELF'?owner:opponent).name}에게 ${b.keywordLabel(rolled.keyword)} 위력 ${rolled.potency}${rolled.count===undefined?'':` · 횟수 ${rolled.count}`}`:'추가 효과 없음';
          b.note(`${owner.name}: [${item.name}] ${(extra.hitIndex??0)+1}타 추첨 · ${selected}`);
        }
        if(rolled?.keyword){
          b.apply(rolled.target==='SELF'?owner:opponent,rolled.keyword,
            {potency:rolled.potency,count:rolled.count,sourceId:owner.id});
        }
      }
    }
  };

  const SEED='YVONNE_SEED', SHIELD_FLOWER='YVONNE_SCUTARIA', HEAL_FLOWER='YVONNE_RIGENERIA';
  const CACTUS='YVONNE_COLTELLIA', VINE='YVONNE_VITE', LILY='YVONNE_ARDENTE', BALSAM='YVONNE_ESPLOSIA';
  const allyFlowers=[SHIELD_FLOWER,HEAL_FLOWER,CACTUS], enemyFlowers=[VINE,LILY,BALSAM];
  const plantKeywords:Record<string,{name:string;aliases?:string[];tooltip:string;flavor?:string}>={
    [SEED]:{name:"씨앗",aliases:[],tooltip:"-최댓값 5\n턴 종료 시 수치가 1 증가함.\n턴 종료 시 최댓값이라면 무작위 꽃으로 피어남."},
    [SHIELD_FLOWER]:{name:"스쿠타니아 프로테기아",aliases:["방패꽃"],tooltip:"Scutaria protegia\n이 키워드를 보유한 대상이 받는 피해량 -30%",flavor:"\"방패꽃, 아주 단단한 꽃과 잎사귀로 아군을 보호한다.\""},
    [HEAL_FLOWER]:{name:"리게넬리아 페르페투아",aliases:["재생꽃"],tooltip:"Rigeneria perpetua\n턴 종료시 체력 4 회복",flavor:"\"재생꽃, 치유 효과가 있는 성분을 퍼뜨려 아군을 지속적으로 치료해준다.\""},
    [CACTUS]:{name:"콜텔리아 페로칵투스",aliases:["콜텔리아 페로칵투스", "칼날 선인장"],tooltip:"가하는 피해량 +10%, 공격 적중시 출혈 위력 1, 출혈 횟수 1 부여.",flavor:"\"가시를 대신하여 자라난 날카로운 칼날은 언제나 적을 향한다.\""},
    [VINE]:{name:"비테 스피노조",aliases:["비테 스피노조", "가시 덩쿨", "가시 덩굴"],tooltip:"턴 시작시 속박 2, 파열 3, 파열 횟수 3 얻음.",flavor:"\"가시 덩굴, 눈 앞의 적들을 따갑게 조여온다.\""},
    [LILY]:{name:"아르덴테 릴리움",aliases:["아르덴테 릴리움", "홍백화"],tooltip:"턴 시작시 취약 1, 화상 2 얻음.",flavor:"\"공기와 마찰하여 발생하는 열로 적들을 조금씩 불태운다.\""},
    [BALSAM]:{name:"에스플로시아 발사미나",aliases:["에스플로시아 발사미나", "폭발 봉선화"],tooltip:"피격 시, 50% 확률로 5의 추가 피해를 입음.",flavor:"\"피부에 뿌리를 내린 뒤, 외부의 충격에 반응하여 폭발하여 피해를 입힌다.\""}
  };
  const isFlower=(id:KeywordId)=>allyFlowers.includes(id)||enemyFlowers.includes(id);
  const availableFlowers=(b:HeroBattleContext,u:Combatant)=>(u.side!==(b.getUnit('yvonne')?.side??'ALLY')?enemyFlowers:allyFlowers).filter(id=>!u.keywords[id]);
  const flowerCount=(b:HeroBattleContext,u:Combatant)=>allyFlowers.filter(id=>b.kw(u,id)>0).length;
  function seed(b:HeroBattleContext,u:Combatant,amount:number):void{
    if(!u||u.hp<=0||!b.keywordActive(u,SEED))return;
    if(!availableFlowers(b,u).length){b.note(`${u.name}: 꽃 3종 보유 · 씨앗 부여 제한`);return;}
    const before=b.kw(u,SEED);
    if(before<5&&u.side===b.getUnit("yvonne")?.side)b.support?.(u,b.getUnit("yvonne"));
    u.keywords[SEED]={potency:Math.min(5,before+amount),count:null,sourceId:'yvonne'};
    if(before<5&&u.keywords[SEED].potency===5)b.note(`${u.name}: 씨앗 최대치 5 도달`);
  }
  const living=(b:HeroBattleContext)=>b.units().filter(u=>u.hp>0);
  const heal=(b:HeroBattleContext,u:Combatant,value:number)=>b.executeEffectAction({action:'HEAL',value},u,u);
  const roots=card('yvonne-roots',"뿌리 공격",'ATTACK',12,2,"[적중 시] 다음 턴 시작시 속박 2 부여.",[apply('ON_HIT','BIND',2,'TARGET')]);
  const sow=card('yvonne-sow',"\"씨\"뿌리기",'ATTACK',12,2,"[사용 시] 무작위 아군에게 씨앗 2 부여.\n[합 승리 시] 대상에게 씨앗 1 부여.\n[적중 시] 대상에게 씨앗 1 부여.");
  const water=card('yvonne-water',"물주기",'ATTACK',11,1,"[사용 시] 대상에게 씨앗 1 부여.\n[합 승리시] 모든 아군에게 씨앗 1 부여.\n[적중 시] 다음 턴 시작시 속박 1 부여.",[apply('ON_HIT','BIND',1,'TARGET')]);
  const guard={...card('yvonne-guard',"흐읏...!",'GUARD',12,1,"[사용 시] 자신에게 씨앗이 있다면 씨앗을 2 증가시킴. 씨앗이 없다면 대신 씨앗을 1 얻음.\n[피격 시] 자신의 씨앗 수치만큼 체력 회복"),reactiveGuard:true};
  const shelter={...card('yvonne-shelter',"뒤로 오세요!",'SPECIAL',0,2,"[사용 시] 지정한 아군에게 보호막 20 부여, 씨앗 1 부여.",
    [apply('ON_USE','SHIELD',20,'TARGET')]),specialTarget:'ALLY' as const};
  const growth=card('yvonne-growth',"급속 성장",'SPECIAL',0,5,"[사용 시] 전장의 모든 캐릭터의 씨앗이 3 증가. 씨앗을 보유하고 있지 않은 대상에게는 대신 씨앗 1 부여.");
  const botanical=passive('yvonne-botanical',"식물 조작","전투 시작시 전장의 모든 캐릭터에게 씨앗 1 부여.(최초 1회)\n무작위 대상에게 씨앗을 부여하는 효과 발동시, 씨앗을 보유하고 있지 않은 대상에게 우선적으로 부여됨.\n세 종류의 꽃을 모두 보유한 대상에게는 더 이상 씨앗이 부여되지 않음.\n턴 종료 시 씨앗의 수치가 1 증가하며, 씨앗의 수치가 최대치인 상태로 턴 종료시 해당 캐릭터가 보유하고 있지 않은 무작위 꽃으로 피어남.\n(피어나는 꽃의 종류는 진영에 따라 달라짐.)\n\n아군\n-스쿠타니아 프로테기아\n-리게넬리아 페르페투아\n-콜텔리아 페로칵투스\n\n적\n-비테 스피노조\n-아르덴테 릴리움\n-에스플로시아 발사미나");
  const contemplation=passive('yvonne-contemplation',"피어남을 관조하는 마음","자신에게 씨앗이 존재한다면 턴 종료시 체력 2 회복.\n'급속 성장' 카드를 사용한 턴에 다음 턴에 꽃이 피어날 것이 예약되어 있다면 다음 턴 시작시 마력 3 회복.\n턴 시작시 씨앗을 보유하고 있는 아군이 씨앗*3만큼의 보호막을 얻음.");
  const gardening=passive('yvonne-gardening',"꽃 가꾸기","턴 시작시, 꽃을 보유하고 있는 아군이 보호 2를 얻음.\n꽃을 보유하고 있는 아군의 수의 절반만큼 자신이 보호를 얻음.(소수점 버림)\n세 종류의 꽃을 모두 보유하고 있는 아군은 방어력 증가 2를 얻음.");
  const usedGrowth=new WeakSet<Combatant>(), growthReward=new WeakSet<Combatant>();
  const yvonne:PlayableHero={
    id:'yvonne',name:'이본느',role:'탱커 · 서포터',symbol:'❀',color:'#7eb397',
    maxHp:112,maxMana:16,manaRegen:3,recoverAtEnd:true,speed:[2,5],
    deck:[roots,roots,sow,water,water,guard,guard,shelter,shelter,growth],
    keywords:[...Object.keys(plantKeywords),'SHIELD','PROTECTION','DEFENSE_UP','BIND','RUPTURE','VULNERABLE','BURN','BLEED'],
    passives:[botanical,contemplation,gardening],
    rules:{
      onEffect(b,owner,item,event,target){
        if(item.id===botanical.id&&event==='ON_BATTLE_START'){
          for(const unit of living(b))seed(b,unit,1);
        }
        if(item.id===contemplation.id&&event==='ON_TURN_START'){
          if(growthReward.delete(owner))b.executeEffectAction({action:'RESTORE_MANA',value:3},owner,owner);
          for(const ally of b.friends(owner))if(b.kw(ally,SEED))b.apply(ally,'SHIELD',{potency:b.kw(ally,SEED)*3});
        }
        if(item.id===gardening.id&&event==='ON_TURN_START'){
          const flowering=b.friends(owner).filter(ally=>ally.hp>0&&flowerCount(b,ally)>0);
          for(const ally of flowering)b.apply(ally,'PROTECTION',{potency:2});
          if(flowering.length>=2)b.apply(owner,'PROTECTION',{potency:Math.floor(flowering.length/2)});
          for(const ally of flowering)if(flowerCount(b,ally)===3)b.apply(ally,'DEFENSE_UP',{potency:2});
        }
        if(item.id===sow.id){
          if(event==='ON_USE'){
            const eligible=b.friends(owner).filter(u=>u.hp>0&&availableFlowers(b,u).length);
            const empty=eligible.filter(u=>!b.kw(u,SEED));
            if(eligible.length)seed(b,sample(b,empty.length?empty:eligible),2);
          }
          if(event==='ON_CLASH_WIN'||event==='ON_HIT')seed(b,target,1);
        }
        if((item.id===water.id||item.id===shelter.id)&&event==='ON_USE')seed(b,target,1);
        if(item.id===water.id&&event==='ON_CLASH_WIN'){
          for(const ally of b.friends(owner))seed(b,ally,1);
        }
        if(item.id===guard.id){
          if(event==='ON_USE')seed(b,owner,b.kw(owner,SEED)?2:1);
          if(event==='ON_HIT_TAKEN'&&b.kw(owner,SEED))heal(b,owner,b.kw(owner,SEED));
        }
        if(item.id===growth.id&&event==='ON_USE'&&b.keywordActive(owner,SEED)){
          usedGrowth.add(owner);
          for(const unit of living(b))seed(b,unit,b.kw(unit,SEED)?3:1);
        }
      }
    }
  };

  const plants={
    keywords:plantKeywords, isFlower, seedId:SEED,
    outgoing:(b:HeroBattleContext,u:Combatant)=>b.kw(u,CACTUS) ? .1:0,
    mitigation:(b:HeroBattleContext,u:Combatant)=>b.kw(u,SHIELD_FLOWER) ? .3:0,
    turnStart(b:HeroBattleContext){
      for(const boss of b.opponents(b.getUnit('yvonne')??b.allies[0])){
      if(b.kw(boss,VINE)){
        b.auditEffect(b.getUnit('yvonne'),plantKeywords[VINE].name,()=>{
          b.apply(boss,'BIND',{potency:2,immediate:true});
          b.apply(boss,'RUPTURE',{potency:3,count:3});
        });
      }
      if(b.kw(boss,LILY)){
        b.auditEffect(b.getUnit('yvonne'),plantKeywords[LILY].name,()=>{
          b.apply(boss,'VULNERABLE',{potency:1});
          b.apply(boss,'BURN',{potency:2});
        });
      }
    }},
    turnEnd(b:HeroBattleContext,owner:Combatant){
      const units=living(b);
      for(const unit of units)if(b.kw(unit,HEAL_FLOWER))b.auditEffect(owner,plantKeywords[HEAL_FLOWER].name,()=>heal(b,unit,4));
      if(owner.hp>0&&b.kw(owner,SEED))heal(b,owner,2);
      for(const unit of units)if(b.kw(unit,SEED))seed(b,unit,1);
      const blooming=units.filter(unit=>b.kw(unit,SEED)===5&&availableFlowers(b,unit).length);
      const reward=usedGrowth.delete(owner)&&blooming.length>0;
      for(const unit of blooming){
        delete unit.keywords[SEED];
        const flower=sample(b,availableFlowers(b,unit));
        if(unit.side===owner.side)b.support?.(unit,owner);
        unit.keywords[flower]={potency:1,count:null,sourceId:'yvonne'};
        b.note(`${unit.name}: ${plantKeywords[flower].name} 개화`);
        b.emit('FLOWER_BLOOMED',{ownerId:unit.id,keyword:flower});
      }
      if(reward){growthReward.add(owner);b.note(`${owner.name}: [${contemplation.name}] 다음 턴 마력 3 회복 예약`);}
    },
    skipTurn(owner?:Combatant){if(owner)growthReward.delete(owner);},
    onHit(b:HeroBattleContext,attacker:Combatant,target:Combatant){
      if(b.kw(attacker,CACTUS))b.auditEffect(b.getUnit('yvonne'),plantKeywords[CACTUS].name,()=>b.apply(target,'BLEED',{potency:1,count:1,sourceId:attacker.id}));
      if(target.hp>0&&b.kw(target,BALSAM)){
        const triggered=b.rng()<.5;
        const name=plantKeywords[BALSAM].name;
        if(triggered)b.dealEffectDamage(target,target,5,{kind:'KEYWORD',label:name});
        else b.note(`${target.name}: [${name}] 추첨 · 추가 피해 미발동`);
      }
    }
  };
  const added=root.Raid690??require('./skadi-reaper.js');
  const registry={heroes:[zeta,yvonne,(root.Xenia??require('./xenia.js')).hero,(root.Whitney??require('./whitney.js')).hero,(root.RaidExpansion??require('./expansion.js')).veronica,(root.RaidExpansion??require('./expansion.js')).union,(root.TsCharacter??require('./ts-character.js')).hero,added.skadi,added.reaper,...(root.City??require("./city.js")).heroes,(root.Noctua??require('./noctua.js')).hero,(root.Montre??require('./montre.js')).hero,(root.Lapucelle??require('./lapucelle.js')).hero],plants,triggers};
  if(typeof module!=='undefined'&&module.exports)module.exports=registry;
  root.PlayableHeroes=registry;
})(typeof window!=='undefined'?window:globalThis);
