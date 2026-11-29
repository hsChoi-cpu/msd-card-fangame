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

  const manaBolt=card('zeta-bolt','공용 마법:마력탄','ATTACK',11,1,'추가 효과 없음.');
  const fireball=card('zeta-fireball','공용 마법:화염구','ATTACK',13,2,'[적중 시] 대상에게 화상 위력 2 부여.',[apply('ON_HIT','BURN',2,'TARGET')]);
  const barrier=card('zeta-barrier','공용 마법-배리어','GUARD',15,3,'[사용 시] 자신에게 보호 2 부여.',[apply('ON_USE','PROTECTION',2)]);
  const veil={...card('zeta-veil','공용 마법-장막','GUARD',14,1,'[피해를 받을 시] 다음 턴 시작 시 자신에게 취약 1 부여.'),reactiveGuard:true};
  const evade=card('zeta-evade','우왓...!','EVADE',9,0,'[회피 성공 시] 다음 턴 시작 시 자신에게 공격력 증가 1 부여.');
  const breath={...card('zeta-breath','숨 고르기','SPECIAL',0,0,'[사용 시] 자신의 마력 1~3 회복. 사용하지 않으면 턴 종료 시 소멸.'),expiresAtTurnEnd:true};
  const castAttack={...card('zeta-cast-attack','랜덤 캐스트-공격','ATTACK',0,1,
    '턴 시작 시 위력 0~20, 마력 1~20, 공격 이벤트 10종과 키워드 18종에서 각각 하나를 결정한다. 해당 이벤트에 추첨 결과를 적용한다.'),randomCast:'attack' as const};
  const castMulti={...card('zeta-cast-multi','랜덤 캐스트-연속 공격','MULTI_ATTACK',1,1,
    '턴 시작 시 총 위력 1~30, 마력 1~25, 타격 횟수 1~10을 결정한다.\n[적중 시] 타격마다 20% 확률로 키워드와 적용 대상을 새로 추첨한다.'),hitCount:1,randomCast:'multi' as const};
  const castDefense={...card('zeta-cast-defense','랜덤 캐스트-수비','GUARD',0,0,
    '턴 시작 시 방어·회피·반격 중 하나와 위력 0~30, 마력 0~15를 결정한다. 유형별 이벤트에서 하나를 선택하고 키워드 18종에서 하나를 추첨한다.'),randomCast:'defense' as const,reactiveGuard:true};
  const casts=passive('zeta-random-cast','랜덤 캐스트',
    '턴 시작 시 손패의 랜덤 캐스트 카드마다 결과를 추첨한다. 새로 뽑은 카드도 그 턴의 결과를 공개한다.\n공격·수비형은 이벤트와 키워드가 고정되며 연속 공격은 적중 타격마다 20%를 판정한다.');
  const pause=passive('zeta-pause','자... 잠깐만요...',
    '다음 턴 시작 시 이번 턴에 실제로 발동한 랜덤 캐스트 카드 수만큼 숨 고르기를 생성한다.\n미사용 숨 고르기는 턴 종료 시 소멸한다.');
  const castCounts=new WeakMap<Combatant,number>();

  function rollCast(b:HeroBattleContext,_owner:Combatant,item:CardDefinition):void{
    if(!item.randomCast||item.cast?.turn===b.turn)return;
    if(item.randomCast==='multi'){
      item.power=b.randint(1,30);item.manaCost=b.randint(1,25);item.hitCount=b.randint(1,10);
      item.cast={turn:b.turn};
      return;
    }
    const defense=item.randomCast==='defense';
    if(defense)item.type=sample(b,['GUARD','EVADE','COUNTER'] as const);
    item.power=b.randint(0,defense?30:20);
    item.manaCost=b.randint(defense?0:1,defense?15:20);
    const events=defense?defenseEvents[item.type]:attackEvents;
    item.cast={turn:b.turn,trigger:sample(b,events),...rollKeyword(b)};
  }
  const zeta:PlayableHero={
    id:'zeta',name:'제타(백유설)',role:'랜덤 캐스트',symbol:'✦',color:'#a5a2e5',
    maxHp:95,maxMana:40,manaRegen:4,recoverAtEnd:true,speed:[1,5],
    deck:[manaBolt,manaBolt,fireball,fireball,barrier,veil,evade,castAttack,castMulti,castDefense],
    keywords:castPool,
    passives:[casts,pause,passive('zeta-unknown','???','???')],
    rules:{
      onDeal:rollCast,
      onTurnHand(b,owner){
        const count=castCounts.get(owner)??0;
        for(let i=0;i<count;i++)b.createCard(owner,breath);
        castCounts.set(owner,0);
        for(const item of owner.hand)rollCast(b,owner,item);
      },
      onEffect(b,owner,item,event){
        if(item.id===veil.id&&event==='ON_DAMAGED')b.reserveKeyword(owner,'VULNERABLE',1);
        if(item.id===evade.id&&event==='ON_EVADE_SUCCESS')b.reserveKeyword(owner,'ATTACK_UP',1);
        if(item.id===breath.id&&event==='ON_USE')b.executeEffectAction({action:'RESTORE_MANA',value:b.randint(1,3)},owner,owner);
        if(!item.randomCast)return;
        if(event==='ON_USE')castCounts.set(owner,(castCounts.get(owner)??0)+1);
        const rolled=item.randomCast==='multi'
          ?event==='ON_HIT'&&b.rng()<.2?rollKeyword(b):undefined
          :item.cast?.trigger===event?item.cast:undefined;
        if(rolled?.keyword){
          b.apply(rolled.target==='SELF'?owner:b.boss,rolled.keyword,
            {potency:rolled.potency,count:rolled.count,sourceId:owner.id});
        }
      }
    }
  };

  const SEED='YVONNE_SEED', SHIELD_FLOWER='YVONNE_SCUTARIA', HEAL_FLOWER='YVONNE_RIGENERIA';
  const CACTUS='YVONNE_COLTELLIA', VINE='YVONNE_VITE', LILY='YVONNE_ARDENTE', BALSAM='YVONNE_ESPLOSIA';
  const allyFlowers=[SHIELD_FLOWER,HEAL_FLOWER,CACTUS], enemyFlowers=[VINE,LILY,BALSAM];
  const plantKeywords:Record<string,{name:string;aliases?:string[];tooltip:string}>={
    [SEED]:{name:'씨앗',tooltip:'최대 5. 턴 종료 시 1 성장한다. 턴 종료 단계에 수치가 5이면 씨앗을 제거하고 해당 진영의 미보유 꽃 한 종을 개화시킨다. 꽃 3종 보유 시 씨앗을 받을 수 없다.'},
    [SHIELD_FLOWER]:{name:'스쿠타니아 프로테기아',aliases:['방패꽃'],tooltip:'Scutaria protegia\n받는 피해량이 10% 감소한다. 전투 종료까지 유지된다.'},
    [HEAL_FLOWER]:{name:'리게넬리아 페르페투아',aliases:['재생꽃'],tooltip:'Rigeneria perpetua\n턴 종료 시 체력 4를 회복한다. 개화한 다음 턴부터 발동한다.'},
    [CACTUS]:{name:'콜텔리아 페로칵투스',aliases:['칼날 선인장'],tooltip:'Coltellia Ferocactus\n가하는 공격 피해량이 10% 증가한다. 공격 적중 시 대상에게 출혈 위력 1을 부여한다.'},
    [VINE]:{name:'비테 스피노조',aliases:['가시 덩쿨'],tooltip:'Vite spinóso\n턴 시작 시 그 턴에 적용되는 속박 2와 파열 위력 3 · 횟수 3을 얻는다.'},
    [LILY]:{name:'아르덴테 릴리움',aliases:['홍백화'],tooltip:'Ardente lilium\n턴 시작 시 취약 1과 화상 위력 2를 얻는다.'},
    [BALSAM]:{name:'에스플로시아 발사미나',aliases:['폭발 봉선화'],tooltip:'Esplosia balsamina\n피격마다 50% 확률로 추가 피해 5를 받는다. 이 추가 피해는 다시 피격을 일으키지 않는다.'}
  };
  const isFlower=(id:KeywordId)=>allyFlowers.includes(id)||enemyFlowers.includes(id);
  const availableFlowers=(u:Combatant)=>(u.id==='boss'?enemyFlowers:allyFlowers).filter(id=>!u.keywords[id]);
  const flowerCount=(u:Combatant)=>3-availableFlowers(u).length;
  function seed(b:HeroBattleContext,u:Combatant,amount:number):void{
    if(!u||u.hp<=0||!availableFlowers(u).length)return;
    u.keywords[SEED]={potency:Math.min(5,b.kw(u,SEED)+amount),count:null};
  }
  const living=(b:HeroBattleContext)=>[...b.allies,b.boss].filter(u=>u.hp>0);
  const heal=(b:HeroBattleContext,u:Combatant,value:number)=>b.executeEffectAction({action:'HEAL',value},u,u);
  const roots=card('yvonne-roots','뿌리 공격','ATTACK',9,0,'[적중 시] 다음 턴 시작 시 대상에게 속박 2 부여.',[apply('ON_HIT','BIND',2,'TARGET')]);
  const sow=card('yvonne-sow','"씨" 뿌리기','ATTACK',10,2,'[사용 시] 무작위 아군에게 씨앗 2 부여.\n[합 승리 시] 대상에게 씨앗 1 부여.\n[적중 시] 대상에게 씨앗 1 부여.');
  const water=card('yvonne-water','물주기','ATTACK',10,1,'[사용 시] 대상에게 씨앗 1 부여.\n[적중 시] 다음 턴 시작 시 대상에게 속박 1 부여.',[apply('ON_HIT','BIND',1,'TARGET')]);
  const guard={...card('yvonne-guard','흐읏...!','GUARD',12,1,'[사용 시] 자신에게 씨앗이 있다면 2 성장.\n[피격 시] 현재 씨앗 수치만큼 자신을 회복.'),reactiveGuard:true};
  const shelter={...card('yvonne-shelter','뒤로 오세요!','SPECIAL',0,2,'[사용 시] 지정한 아군에게 방어막 20과 씨앗 1 부여.',
    [apply('ON_USE','SHIELD',20,'TARGET')]),specialTarget:'ALLY' as const};
  const growth=card('yvonne-growth','급속 성장','SPECIAL',0,5,'[사용 시] 전장의 씨앗을 3 성장시킨다. 씨앗이 없는 대상에게는 씨앗 1을 부여한다.');
  const botanical=passive('yvonne-botanical','식물조작', [
    '[전투 시작 시] 전장 전체에 씨앗 1 부여.',
    '무작위 부여는 씨앗이 없는 대상을 우선하며, 꽃 3종 보유자는 제외한다.',
    '[턴 종료 시] 씨앗이 1 성장한다. 수치가 5면 씨앗을 제거하고 진영별 미보유 꽃 중 하나가 개화한다.',
    `아군 꽃 · ${allyFlowers.map(id=>plantKeywords[id].name).join(' / ')}`,
    `적군 꽃 · ${enemyFlowers.map(id=>plantKeywords[id].name).join(' / ')}`
  ].join('\n'));
  const contemplation=passive('yvonne-contemplation','피어남을 관조하는 마음','[턴 시작 시] 씨앗을 가진 아군이 씨앗 수치 × 3만큼 방어막을 얻는다.\n[턴 종료 시] 자신에게 씨앗이 있으면 개화 전에 체력 2 회복.\n급속 성장을 사용한 턴에 하나 이상 개화하면 다음 턴 시작 시 마력 3 회복.');
  const gardening=passive('yvonne-gardening','꽃 가꾸기','[턴 시작 시] 꽃 보유 아군에게 보호 2 부여. 자신에게 꽃 보유 아군 수의 절반(버림)만큼 보호 부여.\n꽃 3종을 보유한 아군에게 방어력 증가 2 부여.');
  const usedGrowth=new WeakSet<Combatant>(), growthReward=new WeakSet<Combatant>();
  const yvonne:PlayableHero={
    id:'yvonne',name:'이본느(이 연)',role:'탱커 · 서포터',symbol:'❀',color:'#7eb397',
    maxHp:112,maxMana:16,manaRegen:3,recoverAtEnd:true,speed:[2,6],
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
          for(const ally of b.allies)if(b.kw(ally,SEED))b.apply(ally,'SHIELD',{potency:b.kw(ally,SEED)*3});
        }
        if(item.id===gardening.id&&event==='ON_TURN_START'){
          const flowering=b.allies.filter(ally=>ally.hp>0&&flowerCount(ally)>0);
          for(const ally of flowering)b.apply(ally,'PROTECTION',{potency:2});
          if(flowering.length>=2)b.apply(owner,'PROTECTION',{potency:Math.floor(flowering.length/2)});
          for(const ally of flowering)if(flowerCount(ally)===3)b.apply(ally,'DEFENSE_UP',{potency:2});
        }
        if(item.id===sow.id){
          if(event==='ON_USE'){
            const eligible=b.allies.filter(u=>u.hp>0&&availableFlowers(u).length);
            const empty=eligible.filter(u=>!b.kw(u,SEED));
            if(eligible.length)seed(b,sample(b,empty.length?empty:eligible),2);
          }
          if(event==='ON_CLASH_WIN'||event==='ON_HIT')seed(b,target,1);
        }
        if((item.id===water.id||item.id===shelter.id)&&event==='ON_USE')seed(b,target,1);
        if(item.id===guard.id){
          if(event==='ON_USE'&&b.kw(owner,SEED))seed(b,owner,2);
          if(event==='ON_HIT_TAKEN'&&b.kw(owner,SEED))heal(b,owner,b.kw(owner,SEED));
        }
        if(item.id===growth.id&&event==='ON_USE'){
          usedGrowth.add(owner);
          for(const unit of living(b))seed(b,unit,b.kw(unit,SEED)?3:1);
        }
      }
    }
  };

  const plants={
    keywords:plantKeywords, isFlower, seedId:SEED,
    outgoing:(u:Combatant)=>u.keywords[CACTUS]?.potency ? .1:0,
    mitigation:(u:Combatant)=>u.keywords[SHIELD_FLOWER]?.potency ? .1:0,
    turnStart(b:HeroBattleContext){
      const boss=b.boss;
      if(b.kw(boss,VINE)){
        b.apply(boss,'BIND',{potency:2,immediate:true});
        b.apply(boss,'RUPTURE',{potency:3,count:3});
      }
      if(b.kw(boss,LILY)){
        b.apply(boss,'VULNERABLE',{potency:1});
        b.apply(boss,'BURN',{potency:2});
      }
    },
    turnEnd(b:HeroBattleContext,owner:Combatant){
      const units=living(b);
      for(const unit of units)if(b.kw(unit,HEAL_FLOWER))heal(b,unit,4);
      if(owner.hp>0&&b.kw(owner,SEED))heal(b,owner,2);
      for(const unit of units)if(b.kw(unit,SEED))seed(b,unit,1);
      const blooming=units.filter(unit=>b.kw(unit,SEED)===5&&availableFlowers(unit).length);
      const reward=usedGrowth.delete(owner)&&blooming.length>0;
      for(const unit of blooming){
        delete unit.keywords[SEED];
        const flower=sample(b,availableFlowers(unit));
        unit.keywords[flower]={potency:1,count:null};
        b.note(`${unit.name}: ${plantKeywords[flower].name} 개화`);
        b.emit('FLOWER_BLOOMED',{ownerId:unit.id,keyword:flower});
      }
      if(reward)growthReward.add(owner);
    },
    onHit(b:HeroBattleContext,attacker:Combatant,target:Combatant){
      if(b.kw(attacker,CACTUS))b.apply(target,'BLEED',{potency:1,sourceId:attacker.id});
      if(target.hp>0&&b.kw(target,BALSAM)&&b.rng()<.5)b.dealEffectDamage(target,target,5);
    }
  };
  const registry={heroes:[zeta,yvonne],plants,triggers};
  if(typeof module!=='undefined'&&module.exports)module.exports=registry;
  root.PlayableHeroes=registry;
})(typeof window!=='undefined'?window:globalThis);
