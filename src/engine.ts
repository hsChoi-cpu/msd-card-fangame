declare const module: any;
declare const require: (path:string)=>any;
// Raid Card Engine V5: TypeScript source (compiled into dist/engine.js).
// See src/types.ts for public combat model.
/* Raid Card Prototype - standalone deterministic-ish turn battle engine.
   No dependencies. CommonJS export for tests and browser global for UI. */
(function (root: any) {
  'use strict';
  const K: Record<string,string> = {
    ATTACK_UP:'공격력 증가', ATTACK_DOWN:'공격력 감소', DEFENSE_UP:'방어력 증가', DEFENSE_DOWN:'방어력 감소',
    POWER_UP:'위력 증가', POWER_DOWN:'위력 감소', HASTE:'신속', BIND:'속박',
    PROTECTION:'보호', VULNERABLE:'취약', EVADE:'회피', SHIELD:'보호막',BURN:'화상',BLEED:'출혈',RUPTURE:'파열',POISON:'독',CORROSION:'부식',PARALYSIS:'마비',TAUNT:'도발',DISTRACTION:'사고 분산',DAMAGE_DOWN:'피해량 감소',LOCKDOWN:'봉쇄',MANA_BACKFLOW:'마력 역류',MANA_LEAK:'마력 누출',MARK:'표식',BREATH:'호흡',REGEN:'재생',FOCUS:'집중',DAMAGE_UP:'피해량 증가',MANA_EFFICIENCY:'마력 효율',BLESSING:'가호',LIFESTEAL:'흡혈',INCAPACITATED:'행동 불능'
  };
  const T: Record<string,string> = { ATTACK:'공격', GUARD:'방어', EVADE:'회피', COUNTER:'반격', SPECIAL:'특수', MULTI_ATTACK:'연속 공격', AREA_ATTACK:'광역 공격' };
  const isAttack=(type:CardType)=>type==='ATTACK'||type==='MULTI_ATTACK'||type==='AREA_ATTACK';
  const xenia=root.Xenia??require('./xenia.js');
  const expansion=root.RaidExpansion??require('./expansion.js');
  const whitney=root.Whitney??require('./whitney.js');
  const ts=root.TsCharacter??require('./ts-character.js');
  const reha=root.Reha??require('./reha.js');
  const abra=root.Abraxas??require("./abraxas.js");
  const city=root.City??require("./city.js");
  const next=root.Raid690??require('./skadi-reaper.js');
  const noctua=root.Noctua??require('./noctua.js');
  const montre=root.Montre??require('./montre.js');
  const lapucelle=root.Lapucelle??require('./lapucelle.js');
  const marian=root.Marian??require('./marian.js');
  const FrontLines=root.FrontLines??require('./summons.js');
  const protectedKeyword=(id:KeywordId)=>id in reha.limits||id in city.limits||Object.hasOwnProperty.call(next.limits,id)||xenia.protectedKeyword(id)||whitney.protectedKeyword(id)||expansion.protectedKeyword(id)||ts.protectedKeyword(id)||noctua.protectedKeyword(id)||montre.protectedKeyword(id)||marian.protectedKeyword(id);
  const playables=root.PlayableHeroes??require('./heroes.js');
  const HEROES:PlayableHero[]=playables.heroes;
  const PLAYER_KEYWORDS={...playables.plants.keywords,...xenia.keywords,...whitney.keywords,...expansion.keywords,...ts.keywords,...next.keywords,...abra.keywords,...reha.keywords,...city.keywords,...noctua.keywords,...montre.keywords,...marian.keywords};
  for(const [id,info] of Object.entries(PLAYER_KEYWORDS))K[id]=(info as {name:string}).name;
  const heroRules=new Map(HEROES.map(hero=>[hero.id,hero.rules]));
  const PASSIVES:Record<string,CardDefinition|CardDefinition[]>=Object.fromEntries(
    HEROES.filter(hero=>hero.passives).map(hero=>[hero.id,hero.passives]));
  const plants=playables.plants;
  const copy = <A>(x: A): A => JSON.parse(JSON.stringify(x));
  function passiveList(definition?:CardDefinition|CardDefinition[]):CardDefinition[] {
    return Array.isArray(definition)?definition:definition?[definition]:[];
  }
  const trainingAttack:CardDefinition={id:'training-strike',name:'모의 공격',type:'ATTACK',power:7,
    description:'카드와 합 판정 또는 피격 반응을 시험할 수 있는 공격입니다.',effects:[]};
  const trainingGuard:CardDefinition={id:'training-guard',name:'모의 방어',type:'GUARD',power:5,
    description:'위력만큼 보호막을 얻습니다.',effects:[]};
  const TRAINING_ENCOUNTER:BossEncounter={
    name:'훈련 표적',maxHp:300,speed:[2,4],symbol:'◎',
    moves:[trainingAttack,trainingGuard],
    planMoves:(_battle,count)=>Array.from({length:count},(_,index)=>index%2===0?trainingAttack:trainingGuard)
  };
  const MAX_ACTION_SLOTS=6;
  function partySizeError(size:number,limit:number):string {
    if(!Number.isInteger(limit)||limit<1||limit>6)return '최대 출전 수는 1~6이어야 합니다.';
    if(size<1)return '출전 캐릭터는 최소 1명이 필요합니다.';
    if(size>limit)return `최대 ${limit}명까지 출전할 수 있습니다. 편성에서 초과 인원을 제외해 주세요.`;
    return '';
  }
  function actionSlotCounts(partySize:number,turn:number,maxSlots=MAX_ACTION_SLOTS,livingCount=partySize):number[] {
    const total=Math.min(maxSlots,partySize+turn-1);
    const base=Math.floor(total/livingCount), extra=total%livingCount;
    return Array.from({length:livingCount},(_,index)=>base+(index<extra?1:0));
  }
  const clamp = (n: number,min: number,max: number): number => Math.min(max,Math.max(min,n));
  const boundedKeyword = (n: number): number => clamp(Math.trunc(Number.isFinite(n)?n:0),0,99);
  const COUNTED_KEYWORDS=['ATTACK_UP','ATTACK_DOWN','DEFENSE_UP','DEFENSE_DOWN','POWER_UP','POWER_DOWN',
    'HASTE','BIND','PROTECTION','VULNERABLE','DAMAGE_UP','DAMAGE_DOWN','BURN','BLEED','RUPTURE','POISON','BREATH'] as const;
  const SINGLE_KEYWORDS=['SHIELD','EVADE','BLESSING','LIFESTEAL','REGEN','CORROSION','PARALYSIS','FOCUS',
    'DISTRACTION','LOCKDOWN','TAUNT','INCAPACITATED','MANA_LEAK','MANA_EFFICIENCY','MANA_BACKFLOW','MARK'] as const;
  const counted=new Set<string>(COUNTED_KEYWORDS);
  const reservedByDefault=new Set(['HASTE','BIND','LOCKDOWN']);
  const KEYWORD_LOG_MAX:Record<string,number>={
    YVONNE_SEED:5,XENIA_LUCK:1000,XENIA_DEPLETION:2,WHITNEY_ARM:5,WHITNEY_LEG:5,
    VERONICA_GOLDEN:1,VERONICA_HONOR:1,VERONICA_CRACK:1,VERONICA_WARD:1,
    UNION_ATTACHMENT:5,UNION_OBSESSION:1,UNION_MENTAL:10,UNION_OBSERVATION:5,EDEN_CHAIN:1,INCAPACITATED:1,LOCKDOWN:1,TAUNT:1,TS_GEAR:5,TS_AMMO:6,...next.limits,...reha.limits,...city.limits,...noctua.limits,...montre.limits,...marian.limits,IDEAL:10,FLIGHT:1
  };
  const NO_DECAY=new Set(['IDEAL','BLEED','RUPTURE','BREATH']);
  const keywordKey=(id:KeywordId,sourceId?:string)=>id==='MARK'?`MARK:${sourceId??'unknown'}`:id;
  const sortSlotsBySpeed = <S extends {speed:number}>(slots:S[]):S[] => slots.map((slot,index)=>({slot,index})).sort((a,b)=>b.slot.speed-a.slot.speed || a.index-b.index).map(x=>x.slot);
  interface ScheduledCounter {
    owner:Combatant; speed:number; card:CardDefinition;
    slot?:AlliedActionSlot; intent?:BossIntent; oneTimePower?:number; claimed:boolean;
  }
  class RaidBattle {
    private front:FrontLineController;
    deferred:(()=>void)[]=[];
    girlDied=false;
    /** Units that left this battle for good without dying. They keep their health but are no longer part of it. */
    departed:Combatant[]=[];
    get summons():Combatant[]{return this.front.roster.filter(u=>u.hp>0);}
    units():Combatant[]{return [...this.allies,this.boss,...this.front.roster];}
    friends(u:Combatant){return this.units().filter(t=>t.hp>0&&t.side===u.side);}
    opponents(u:Combatant){return this.units().filter(t=>t.hp>0&&t.side!==u.side);}
    attackTargets(u:Combatant){return this.opponents(u).filter(v=>!next.sniping(this,v)&&!(u===this.boss&&marian.asleep(v)));}
    friendlySlots():AlliedActionSlot[]{return this.units().filter(u=>u.hp>0&&u.side==='ALLY').flatMap(u=>u.slots);}
    allIntents():BossIntent[]{return this.friends(this.boss).flatMap(u=>u.intents??[]);}
    canSummon(owner:Combatant,def:SummonDefinition):boolean{return this.front.can(owner,def);}
    reserveSummon(owner:Combatant,def:SummonDefinition):boolean{return this.front.reserve(owner,def);}
    summon(owner:Combatant,def:SummonDefinition):Combatant|undefined{return this.front.spawn(owner,def);}
    intentOwner(i:BossIntent):Combatant{return this.getUnit(i?.ownerId??'boss');}
    useError(u:Combatant,c:CardDefinition):string{return montre.error(this,u,c)||city.error(this,u,c)||next.useError(this,u,c)||expansion.canUse(this,u,c);}
    retargetSniper(){
      const slots=this.attackTargets(this.boss).flatMap(a=>a.slots);
      for(const i of this.allIntents())if(this.intentTarget(i)?.id==='skadi'||i.targetId==='skadi'){
        const s=this.pickAttackSlot(slots,false);
        if(!s)continue;
        i.targetId=s.ownerId;i.targetSlotId=s.id;
        this.note(this.intentOwner(i).name+' ['+i.card.name+'] 스카디 → '+this.getUnit(s.ownerId).name+' 재지정');
      }
    }
    // Immediate taunt: the target's attacks turn to the taunter this turn. Clashes that
    // no longer meet the clash rules become one-sided attacks, as after any speed change.
    provoke(target:Combatant,source:Combatant){
      this.apply(target,'TAUNT',{sourceId:source.id,immediate:true});
      if(this.status!=='PLANNING'||target.keywords.TAUNT?.sourceId!==source.id)return;
      for(const intent of this.allIntents())if(intent.ownerId===target.id&&isAttack(intent.card.type)){
        const slot=source.slots.length?this.pickAttackSlot(source.slots,true):undefined;
        intent.targetId=source.id;intent.targetSlotId=slot?.id;
        this.note(target.name+' ['+intent.card.name+'] 도발 · '+source.name+'에게 재지정');
        const linked=this.friendlySlots().find(s=>s.targetIntentId===intent.id);
        if(!linked||this.canLink(linked,intent))continue;
        const owner=this.getUnit(linked.ownerId),card=this.cardForSlot(linked);
        linked.targetIntentId=null;
        if(isAttack(card?.type)){linked.targetId=target.id;linked.targetSlotId=intent.id;linked.targetSlotSpeed=intent.speed;}
        this.note(owner.name+' ['+card?.name+'] 합 조건 상실 · '+(isAttack(card?.type)?'일방 공격 전환':'수비 유지'));
        if(!owner.summon&&owner.id!=='union'&&this.totalPlannedMana(owner)>owner.mana)this.unassign(linked.id);
      }
    }
    rng: () => number;
    turn!: number;
    serial!: number;
    log!: Array<{turn:number;text:string}>;
    events!: BattleEvent[];
    status!: BattleStatus;
    phase!: number;
    effectDepth!: number;
    effectBudget!: number;
    uidCounter!: number;
    pendingDiscards!: Array<{ownerId:string;remaining:number}>;
    allies!: Combatant[];
    boss!: Combatant;
    partyIds: string[];
    maxPartySize: number;
    /** Undefined in training. */
    difficulty?: RaidDifficulty;
    encounter: BossEncounter;
    private keywordLog=new Map<Combatant,Map<string,KeywordInstance>>();
    private logContext?:string;
    private pendingOrigin=new WeakMap<PendingKeyword,string>();
    private finishedLog=false;
    private incapacityExpiry=new WeakMap<Combatant,number>();
    private counterPlan:ScheduledCounter[]=[];
    private readonly additionalCardCosts=new WeakMap<CardDefinition,number>();
    private readonly playbackCardIds=new WeakMap<CardDefinition,number>();
    private playbackCardSerial=0;
    private playbackFrames?:BattlePlaybackFrame[];
    private readonly clashPower=new WeakMap<CardDefinition,number>();
    private directing=false;
    private allocatedSlotTurn=0;
    private allocatedSlots=new Map<string,number>();

    constructor(rng:()=>number=Math.random, options: {partyIds?:string[];maxPartySize?:number;encounter?:BossEncounter;difficulty?:RaidDifficulty}={}) {
      this.rng=rng;
      this.encounter=options.encounter??TRAINING_ENCOUNTER;
      this.maxPartySize=options.maxPartySize??6;
      this.difficulty=options.difficulty;
      this.partyIds=options.partyIds??[...(this.encounter.fixedParty??HEROES.slice(0,this.maxPartySize).map(hero=>hero.id))];
      this.reset();
    }
    passive(owner:Combatant,trigger:EffectTrigger,target:Combatant=owner,extra:any={}) {
      if(owner?.hp>0) {
        for(const card of passiveList(owner.passives??owner.passive)) {
          if(this.passiveSealed(owner,card))continue;
          if(owner.hp<=0)break;
          this.runEffects(card,trigger,owner,target,extra);
        }
      }
    }
    restoreMana(unit:Combatant, amount:number):number {
      if(unit.summon||unit.id==='boss'||unit.hp<=0||this.kw(unit,'MANA_BACKFLOW')>0)return 0;
      const before=unit.mana;
      unit.mana=clamp(unit.mana+Math.max(0,Math.floor(amount)),0,unit.maxMana);
      const restored=unit.mana-before;
      if(restored>0)city.grace(this,unit,this.effectSource);
      if(restored>0)ts.onManaGain(this,unit);
      return restored;
    }
    private plannedIntent(slot:AlliedActionSlot):BossIntent|undefined {
      return this.allIntents().find(intent=>intent.id===slot.targetIntentId);
    }
    totalPlannedMana(hero:Combatant,excludedSlotId?:string,excludedCardUid?:string):number {
      return (hero.slots||[]).reduce((sum,s)=>{
        if(s.id===excludedSlotId||s.cardUid===excludedCardUid)return sum;
        const c=this.cardForSlot(s);
        return sum+(c?this.manaCost(hero,c,this.plannedIntent(s)):0);
      },0);
    }
    payCard(owner:Combatant,c:CardDefinition,cost:number,reserved=0):boolean {
      if(owner.hp<=0||owner.cancelledTurn===this.turn||expansion.incapacitated(owner))return false;
      if(owner.mana-reserved<cost&&owner.id!=='union'){
        this.note(`${owner.name}: [${c.name}] 마력 부족으로 사용 취소`);
        return false;
      }
      const manaBefore=owner.mana,hpBefore=owner.hp;
      const mana=Math.min(owner.mana,cost);
      owner.mana-=mana;
      const deficit=cost-mana;
      if(deficit){
        this.setHealth(owner,Math.max(0,owner.hp-deficit));
        this.emit('HP_COST_PAID',{ownerId:owner.id,amount:hpBefore-owner.hp,requested:deficit,cardId:c.id});
        this.note(`${owner.name}: [불안정한 정신] [${c.name}] 체력 대체 지불 ${hpBefore-owner.hp} (${hpBefore} → ${owner.hp}, 부족 마력 ${deficit})`);
      }
      this.note(`${owner.name}: [${c.name}] 실제 비용 ${cost} · 마력 -${mana} (${manaBefore} → ${owner.mana})`);
      return owner.hp>0;
    }
    consumeAction(slot:any):boolean {
      const hero=this.getUnit(slot.ownerId),c=this.cardForSlot(slot);
      if(!hero||!c||hero.cancelledTurn===this.turn)return false;
      if(isAttack(c.type)&&slot.targetId&&this.getUnit(slot.targetId)?.side===hero.side&&reha.active(this))return false;
      if(slot.targetId&&!slot.targetIntentId&&isAttack(c.type)&&c.type!=='AREA_ATTACK'&&this.getUnit(slot.targetId)?.hp<=0){
        this.note(hero.name+' ['+c.name+'] 대상 사망 · 공격 취소');return false;
      }
      if(hero.summon)return !!slot.cardUid&&hero.hp>0&&!expansion.incapacitated(hero);
      const error=hero.hp<=0?'전투 불능':this.useError(hero,c);
      if(error){this.note(`${hero.name}: [${c.name}] 사용 취소 · ${error}`);return false;}
      if(c.id==='union-follow')this.note(`${hero.name}: [${c.name}] 멘탈 붕괴 ${this.kw(hero,'UNION_MENTAL')} · 사용 조건 충족`);
      const intent=this.plannedIntent(slot);
      const cost=this.manaCost(hero,c,intent);
      const manaBefore=hero.mana;
      if(!this.payCard(hero,c,cost))return false;
      const paidMana=manaBefore-hero.mana;
      expansion.paid(this,hero,c);
      this.recordUse(hero,c,!c.freeHand&&!(c.generated&&city.key(c)==='rain'));
      slot._executingCard=c;
      slot._paidMana=paidMana;
      return true;
    }
    randint(min,max) { return Math.floor(this.rng()*(max-min+1))+min; }
    shuffle(arr) { for(let i=arr.length-1;i>0;i--){let j=this.randint(0,i);[arr[i],arr[j]]=[arr[j],arr[i]];} return arr; }
    reset() {
      this.front=new FrontLines(this);this.deferred=[];this.girlDied=false;this.departed=[];
      this.turn=0;this.serial=0;this.log=[];this.events=[];this.status='PLANNING';this.phase=1;this.effectDepth=0;this.effectBudget=0;this.uidCounter=0;this.pendingDiscards=[];
      this.counterPlan=[];
      this.keywordLog.clear();this.logContext=undefined;this.finishedLog=false;
      this.allocatedSlotTurn=0;
      this.allocatedSlots.clear();
      const required=this.encounter.fixedParty;
      if(required&&(required.length!==this.partyIds.length||required.some(id=>!this.partyIds.includes(id))))
        throw new Error('이 전투는 고정 편성으로만 시작할 수 있습니다.');
      const partyError=partySizeError(this.partyIds.length,this.maxPartySize);
      if(partyError)throw new Error(partyError);
      if(new Set(this.partyIds).size!==this.partyIds.length)throw new Error('출전 캐릭터를 중복 편성할 수 없습니다.');
      const selected=this.partyIds.map(id=>{
        const found=HEROES.find(h=>h.id===id);
        if(!found)throw new Error(`알 수 없는 캐릭터: ${id}`);
        return found;
      });
      this.allies=selected.map(h=>{
        const defined=PASSIVES[h.id];
        const passives=defined?Array.isArray(defined)?{passives:copy(defined)}:{passive:copy(defined)}:{};
        return {side:'ALLY' as const,id:h.id,name:h.name,realName:h.realName,role:h.role,symbol:h.symbol,color:h.color,portrait:h.portrait,sprite:h.sprite,hp:h.maxHp,maxHp:h.maxHp,speed:[...h.speed],keywords:{},pending:[],counter:null,evadeSource:null,
          maxMana:h.maxMana,mana:h.maxMana,manaRegen:h.manaRegen,recoverAtEnd:h.recoverAtEnd,usedThisTurn:0,lastTurnUsed:0,...passives,
          deck:this.shuffle(h.deck.map((c,i)=>({...copy(c),uid:`${h.id}-${i}`}))),hand:[],discard:[],exhaust:[],slots:[]};
      });
      const {name,maxHp,speed,symbol,portrait,sprite,passives}=this.encounter;
      this.boss={side:'ENEMY',id:'boss',name,symbol,portrait,sprite,hp:maxHp,maxHp,speed:[...speed],passives:copy(passives??[]),keywords:{},pending:[],counter:null,evadeSource:null,intents:[]};
      this.directing=false;city.init(this);reha.init(this);
      this.note('전투 시작! 각 캐릭터의 고정 덱으로 보스에 대응하세요.');
      for(const unit of this.allies){for(const c of [...unit.deck])this.runEffects(c,'ON_BATTLE_START',unit,unit,{silent:true});this.passive(unit,'ON_BATTLE_START');ts.initialize(this,unit);}
      this.passive(this.boss,'ON_BATTLE_START');
      marian.init(this);
      this.startTurn();
    }
    keywordLabel(id:string,sourceId?:string):string {
      const taunter=id==='TAUNT'?this.getUnit(sourceId):undefined;
      if(taunter)return `${K[id]}-${taunter.name}`;
      return this.bossResource(this.boss,id)?.name??K[id]??(id.startsWith('MARK:')?`표식-${this.getUnit(id.slice(5))?.name??id.slice(5)}`:id);
    }
    private appendLog(text:string):void {this.log.push({turn:this.turn,text});}
    // Track raw keyword mutations as well as active state so sealed resources keep their stored values.
    private auditKeywords():void {
      if(!this.boss||!this.allies)return;
      const source=this.logContext?` · 출처 ${this.logContext}`:'';
      for(const unit of this.units()){
        const next=new Map(Object.entries(unit.keywords).map(([id,value])=>[id,{
          ...value,inactive:!this.keywordActive(unit,id)
        }]));
        const before=this.keywordLog.get(unit)??new Map<string,KeywordInstance>();
        for(const id of new Set([...before.keys(),...next.keys()])){
          const a=before.get(id),b=next.get(id);
          const change:string[]=[];
          if(a?.potency!==b?.potency){
            change.push(`${counted.has(id)?'위력':'수치'} ${a?.potency??0} → ${b?.potency??0}`);
            const resource=this.bossResource(unit,id);
            const max=resource?.max??KEYWORD_LOG_MAX[id]??(plants.isFlower(id)?1:99);
            if(b?.potency===max)change.push(`최대치 ${max} 도달`);
            if(a&&b&&b.potency===(resource?.min??0))change.push('최소치 도달');
          }
          if(counted.has(id)&&a?.count!==b?.count&&(a?.count!=null||b?.count!=null))change.push(`횟수 ${a?.count??0} → ${b?.count??0}`);
          if(a&&b&&a.inactive!==b.inactive)change.push(b.inactive?'봉인 · 수치 고정':'재활성화 · 수치 고정 해제');
          if(a&&b&&(a.potency<b.potency||(a.count??0)<(b.count??0)))change.push('중첩');
          if(!a&&b)change.push(b.inactive?'부여 · 봉인 상태':'부여');
          if(a&&!b)change.push(unit.hp<=0?'제거 · 사망':'제거');
          if(!change.length)continue;
          const origin=b?.sourceId??a?.sourceId??(id.startsWith('YVONNE_')?'yvonne':
            /^(WHITNEY|XENIA|UNION|VERONICA)_/.test(id)?unit.id:undefined);
          const owner=this.getUnit(origin)?.name;
          this.appendLog(`${unit.name}: ${this.keywordLabel(id,origin)} ${change.join(' · ')}${owner?` · 부여자 ${owner}`:''}${source}`);
        }
        this.keywordLog.set(unit,next);
      }
    }
    auditEffect<T>(owner:Combatant|undefined,label:string,run:()=>T):T {
      this.auditKeywords();
      const previous=this.logContext;
      this.logContext=owner?`${owner.name} [${label}]`:label;
      try{return run();}finally{this.auditKeywords();this.logContext=previous;}
    }
    note(s:string){this.auditKeywords();this.appendLog(s);}
    private noteVitals(label:string):void {
      for(const unit of this.units())
        this.note(`${label} · ${unit.name}: 체력 ${unit.hp}/${unit.maxHp}${unit===this.boss||unit.summon?'':` · 마력 ${unit.mana}/${unit.maxMana}`}`);
    }
    private recordUse(owner:Combatant,c:CardDefinition,counts:boolean):void {
      if(counts)owner.usedThisTurn=(owner.usedThisTurn??0)+1;
      else owner.uncountedUses=(owner.uncountedUses??0)+1;
      this.note(`${owner.name}: [${c.name}] ${counts?'기본 드로우 집계':'기본 드로우 집계 제외'}`);
    }
    private noteOutcome(reason:string):void {
      if(this.finishedLog)return;
      this.finishedLog=true;
      this.note(`전투 종료 · ${this.status==='WON'?'승리':'패배'} · ${reason} · ${this.turn}턴 · 생존 아군 ${this.allies.filter(u=>u.hp>0).length}/${this.partyIds.length}${this.departed.length?` · 영구 이탈 ${this.departed.filter(u=>!u.summon).length}`:''}`);
      this.noteVitals('최종 상태');
    }
    fullLog():string {
      return this.log.map(entry=>`[턴 ${entry.turn}] ${entry.text}`).join('\n');
    }
    emit(type, data={},playbackDetails={}) {
      this.auditKeywords();
      const event={turn:this.turn,order:++this.serial,type,...data};
      this.events.push(event);
      this.recordPlayback(event.type,{...event,...playbackDetails});
      lapucelle.check(this);
      return event;
    }

    capturePlayback<T>(resolve:()=>T):{result:T;frames:BattlePlaybackFrame[]} {
      const frames:BattlePlaybackFrame[]=[];
      this.playbackFrames=frames;
      try {
        this.recordPlayback('PLAYBACK_START');
        const result=resolve();
        this.recordPlayback('PLAYBACK_END');
        return {result,frames};
      } finally {
        this.playbackFrames=undefined;
      }
    }
    recordCanvasCompletion():void {
      this.recordPlayback('CANVAS_COMPLETE',{ownerId:'ousia'});
    }
    recordPlayback(type:string,details:Record<string,unknown>={}):void {
      if(!this.playbackFrames)return;
      this.playbackFrames.push({
        event:{type,turn:this.turn,order:this.serial,...details},
        logLength:this.log.length,
        units:this.units().filter(u=>!u.summon||u.hp>0||u.deathTurn===this.turn).map(unit=>({
          id:unit.id,hp:unit.hp,mana:unit.mana,maxHp:unit.maxHp,
          ...(unit.id==='quixote'?{horseHp:unit.horseHp,returnTurn:unit.returnTurn}:{}),
          side:unit.side,wake:unit.wake,...(unit.dream?{dream:unit.dream}:{}),...(unit.canvas?{canvas:[...unit.canvas]}:{}),...(unit.id==='lapucelle'?{saint:!!unit.saint}:{}),
          keywords:this.displayKeywords(unit),pending:this.displayPending(unit),
          counter:this.counterWaiting(unit)?{remaining:1}:null
        }))
      });
    }
    counterWaiting(unit:Combatant):boolean {
      return !!unit.counter?.remaining||this.counterPlan.some(entry=>entry.owner===unit&&!entry.claimed&&entry.oneTimePower!==undefined);
    }
    private playbackCardId(c:CardDefinition):number {
      let id=this.playbackCardIds.get(c);
      if(id===undefined){id=++this.playbackCardSerial;this.playbackCardIds.set(c,id);}
      return id;
    }
    recordPlayingCard(owner:Combatant,target:Combatant|undefined,c:CardDefinition,power:number,type:string,strike=false):void {
      if(!this.playbackFrames)return;
      const card:BattlePlaybackCard={id:this.playbackCardId(c),name:c.enhanced?'강화 '+c.name:c.name,type:c.type,power};
      const cost=this.additionalCardCosts.get(c);
      if(cost!==undefined)card.cost=cost;
      this.recordPlayback(type,{ownerId:owner.id,targetId:target?.id,card,strike});
    }

    getUnit(id){
      const unit=id==='boss'?this.boss:this.allies.find(u=>u.id===id)??this.front.roster.find(u=>u.id===id);
      if(unit||!this.departed.length)return unit;
      // Names and old sources still resolve, but to rules a departed unit is as absent as a fallen one.
      const gone=this.departed.find(u=>u.id===id);
      return gone&&Object.assign(Object.create(gone),{hp:0});
    }
    // Leaves without dying: no death effect of any kind runs.
    depart(unit:Combatant):void {
      const summons=this.front.leave(unit);
      expansion.release(this,unit);
      this.allies=this.allies.filter(u=>u!==unit);
      for(const u of [unit,...summons]){u.gone=true;u.slots=[];u.intents=[];u.pending=[];u.counter=null;u.evadeSource=null;u.guardReactions=[];}
      this.pendingDiscards=this.pendingDiscards.filter(request=>request.ownerId!==unit.id);
      this.departed.push(unit,...summons);
      if(summons.length)this.note(`${unit.name}: 소환물 동반 이탈 · ${summons.map(u=>u.name).join(', ')}`);
      this.emit('DEPARTED',{targetId:unit.id});
    }
    keywordActive(unit:Combatant,id:string):boolean {
      return id in city.limits?!expansion.sealed(this.getUnit(unit.keywords[id]?.sourceId??unit.id)):expansion.keywordActive(this,unit,id);
    }
    passiveSealed(unit:Combatant,card:CardDefinition):boolean {
      return expansion.passiveSealed(unit,card);
    }
    kwRawActive(unit:Combatant,id:string):number {
      return unit&&this.keywordActive(unit,id)?unit.keywords[id]?.potency??0:0;
    }
    private xeniaDepletion(unit:Combatant):number {return expansion.sealed(unit)?0:xenia.depletion(unit);}
    private keywordBonuses(unit:Combatant):Record<string,number> {
      const bonuses=heroRules.get(unit.id)?.keywordBonuses?.(unit)??{};
      for(const [id,value] of Object.entries(expansion.bonuses(this,unit)))if(value)bonuses[id]=(bonuses[id]??0)+Number(value);
      return {...bonuses,...city.bonus(unit)};
    }
    kw(unit:Combatant,id:KeywordId):number {
      return (unit?this.kwRawActive(unit,id)+(this.keywordBonuses(unit)[id]??0):0);
    }
    // Everything a unit will gain at the next turn start. Display only.
    displayPending(unit:Combatant):PendingKeyword[] {
      const pending=copy(unit.pending) as PendingKeyword[];
      for(const p of pending)if(p.id==='HASTE'&&p.potency)p.potency=ts.hasteGain(this,unit,p.potency);
      return [...pending,...(xenia.depletionReserved(unit)?[{id:'XENIA_DEPLETION',potency:2}]:[])];
    }
    displayKeywords(unit:Combatant):Record<string,KeywordInstance> {
      const result=copy(unit.keywords);
      for(const id of Object.keys(result))if(!this.keywordActive(unit,id))result[id].inactive=true;
      for(const [id,bonus] of Object.entries(this.keywordBonuses(unit))){
        if(bonus)result[id]={...result[id],potency:(result[id]?.potency??0)+bonus,count:result[id]?.count??null};
      }
      const source=unit.evadeSource?.card;
      if(source&&heroRules.get(unit.id)?.dynamicEvade?.(source))result.EVADE={potency:this.finalPower(unit,source),count:null};
      return result;
    }
    private canGainKeyword(unit:Combatant,id:KeywordId):boolean {
      if(heroRules.get(unit.id)?.canGainKeyword?.(this,unit,id)!==false)return true;
      this.note(`${unit.name}: ${K[id]??id} 부여 차단`);
      return false;
    }
    private setHealth(unit:Combatant,value:number):void {
      city.health(this,unit,value);
      const died=unit.hp>0&&value<=0;
      if(died&&next.save(this,unit)){unit.hp=1;return;}
      unit.hp=value;
      if(died)this.onDeath(unit);
      heroRules.get(unit.id)?.onHealthChange?.(this,unit);
    }
    forceDeath(unit:Combatant,reason:string){
      if(unit.hp<=0)return;
      this.note(unit.name+' 강제 사망 · '+reason);
      unit.hp=0;this.onDeath(unit);
      this.emit('FORCED_DEATH',{targetId:unit.id,reason});
    }
    private onDeath(unit:Combatant){
      unit.deathTurn=this.turn;
      expansion.onDeath(this,unit);
      next.death(this,unit);city.death(this,unit);montre.death(unit);
      this.front.died(unit);reha.death(this,unit);marian.death(unit);
    }
    bossResource(unit:Combatant,id:KeywordId):BossResource|undefined {
      return unit===this.boss&&Object.prototype.hasOwnProperty.call(this.encounter.resources??{},id)
        ?this.encounter.resources[id]:undefined;
    }
    setBossResource(id:KeywordId,value:number):void {
      const resource=this.bossResource(this.boss,id);
      if(!resource)return;
      this.boss.keywords[id]={potency:clamp(Math.trunc(value),resource.min,resource.max),count:null};
    }
    reserveKeyword(unit:Combatant,id:KeywordId,potency?:number,count?:number):void {
      this.queueKeyword(unit,id,{potency,count});
    }
    private queueKeyword(unit:Combatant,id:KeywordId,application:KeywordApplication):void {
      if(!unit||unit.hp<=0||protectedKeyword(id)||plants.isFlower(id)||!this.canGainKeyword(unit,id))return;
      const {potency,count,sourceId}=application;
      const pending:PendingKeyword={id};
      if(counted.has(id)){
        if(potency!==undefined)pending.potency=potency;
        if(count!==undefined)pending.count=count;
      }else if(potency!==undefined||count!==undefined)pending.potency=potency??count;
      if(sourceId!==undefined)pending.sourceId=sourceId;
      if(id==='TAUNT')unit.pending=unit.pending.filter(entry=>entry.id!=='TAUNT');
      unit.pending.push(pending);
      if(this.logContext)this.pendingOrigin.set(pending,this.logContext);
      const values=counted.has(id)?`위력 ${pending.potency??'미지정'} · 횟수 ${pending.count??'미지정'}`:`수치 ${pending.potency??'미지정'}`;
      this.note(`${unit.name}: ${this.keywordLabel(id,sourceId)} ${values} 예약 (다음 턴)${this.logContext?` · 출처 ${this.logContext}`:''}`);
    }
    apply(unit:Combatant,id:KeywordId,application:KeywordApplication={}):void {
      const run=()=>{
        const before=this.kwRawActive(unit,id);
        this.applyKeyword(unit,id,application);
        if(unit?.id==='pavel'&&this.kwRawActive(unit,id)>before&&!this.harmful.has(id))city.grace(this,unit,application.sourceId??this.effectSource)
      };
      if(this.logContext){run();this.auditKeywords();}
      else this.auditEffect(this.getUnit(application.sourceId),'키워드 부여',run);
    }
    private applyKeyword(unit:Combatant,id:KeywordId,application:KeywordApplication,modifying=false):void {
      if(!unit||(!modifying&&unit.hp<=0))return;
      if(id in reha.limits){
        if(id==='HYPNOSIS')reha.hypnosis(this,unit,application.potency??1);
        return;
      }
      if(id in city.limits){
        if(!modifying&&id!=='ROSINANTE'&&id!=='CANVAS'&&(application.potency??1)>0){
          const source=this.getUnit(application.sourceId??(['GRACE','GRUDGE'].includes(id)?'pavel':unit.id));
          if(source)city.change(this,unit,id,application.potency??1,'부여',source);
        }
        return;
      }
      if(unit.id==='pavel'&&application.immediate&&!this.harmful.has(id)&&(application.potency??1)>0)
        city.grace(this,unit,application.sourceId);
      if(id==='SKADI_AIM'&&unit.id==='skadi'&&(application.potency??1)>0){next.gainAim(this,unit);return;}
      if(id==='REAPER_SOUL'&&unit.id==='reaper'){
        next.soul(this,unit,application.potency??1,this.logContext??'혼령 변화');return;
      }
      if(protectedKeyword(id)||plants.isFlower(id))return;
      const key=keywordKey(id,application.sourceId),old=unit.keywords[key];
      const {potency,count,sourceId}=application;
      const delta=potency??count;
      if(modifying&&!old&&(counted.has(id)?(potency??0)<=0&&(count??0)<=0:(delta??0)<=0))return;
      const increasing=modifying?(potency??0)>0||(count??0)>0:(potency??count??1)>0||(count??0)>0;
      if(increasing&&!this.canGainKeyword(unit,id))return;
      if(this.bossResource(unit,id)){
        if(sourceId===unit.id||modifying)this.setBossResource(id,(old?.potency??0)+(delta??1));
        return;
      }
      if(!application.immediate&&(!modifying||increasing)&&(id==='TAUNT'||reservedByDefault.has(id))){
        this.queueKeyword(unit,id,application);
        return;
      }
      if(id==='TAUNT'){
        const source=this.getUnit(sourceId);
        if(!source||source.hp<=0){delete unit.keywords.TAUNT;this.note(`${unit.name}: 도발 부여자 전투 불능 → 도발 무효`);return;}
      }
      if(id==='INCAPACITATED'){
        if((potency??1)<=0){
          if(old)expansion.endIncapacity(this,unit);
          return;
        }
        if(old){
          // A second cause outlives the sleep that already stopped this unit.
          if(unit.sleep?.own){unit.sleep.own=false;this.incapacityExpiry.set(unit,this.turn+Math.max(1,count??1)-1);}
          return;
        }
        unit.keywords[id]={potency:1,count:null,sourceId};
        this.incapacityExpiry.set(unit,this.turn+Math.max(1,count??1)-1);
        delete unit.keywords.EVADE;unit.evadeSource=null;unit.counter=null;unit.guardReactions=[];
        const canceled=(unit.slots??[]).filter(slot=>slot.cardUid).length;
        for(const slot of unit.slots??[]){slot.cardUid=null;slot.targetIntentId=null;}
        this.note(`${unit.name}: 행동 불능 · 배치 행동 ${canceled}개 및 대기 중인 회피·반격 취소`);
        this.pendingDiscards=this.pendingDiscards.filter(request=>request.ownerId!==unit.id);
        this.emit('INCAPACITATED',{ownerId:unit.id});
        return;
      }
      const dual=counted.has(id);
      const defaultAmount=old?0:1;
      let powerDelta=(dual?potency:delta)??defaultAmount;
      const countDelta=count??defaultAmount;
      if(id==='HASTE'&&unit.id==='ts'&&powerDelta>0&&!application.unscaledHaste)
        powerDelta=ts.scaleHaste(this,unit,powerDelta);
      if(id==='SHIELD'&&powerDelta>0&&this.kwRawActive(unit,'VERONICA_WARD')>0){
        powerDelta+=5;
        this.note(`${unit.name}: [표식-보호 대상] 보호막 보너스 +5`);
      }
      const currentPower=old?.potency??0;
      const requestedPower=id==='EVADE'&&!modifying?Math.max(currentPower,powerDelta):currentPower+powerDelta;
      const max=KEYWORD_LOG_MAX[id]??99;
      const resultPower=clamp(boundedKeyword(requestedPower),0,max);
      const requestedCount=(old?.count??0)+countDelta;
      if(unit.id==='ts'&&id==='HASTE'&&increasing){
        const origin=this.logContext??(application.unscaledHaste?'기어':'신속 획득');
        this.note('티에스 ['+origin+'] 기어 '+this.kw(unit,'TS_GEAR')+' · '+(application.unscaledHaste?'배수 적용 제외 · ':'')+
          '기본 '+(potency??defaultAmount)+' → 적용 '+powerDelta+' · 위력 '+currentPower+' → '+resultPower+
          ' · 횟수 '+(count==null?'미지정':'명시 '+count)+' · '+(old?.count??0)+' → '+boundedKeyword(requestedCount));
      }
      const resultCount=dual?boundedKeyword(requestedCount):null;
      if(!old&&dual&&(potency===undefined||count===undefined)){
        const defaults=[potency===undefined?'위력 1':'',count===undefined?'횟수 1':''].filter(Boolean).join(', ');
        this.note(`${unit.name}: ${this.keywordLabel(key)} 최초 부여 미지정 기본값 ${defaults}`);
      }
      if(requestedPower>max||(dual&&requestedCount>99))this.note(`${unit.name}: ${this.keywordLabel(key)} 수치 상한 적용`);
      if(resultPower===0||resultCount===0){
        const reason=resultPower===0?`${dual?'위력':'수치'} ${currentPower} → 0`:`횟수 ${old?.count??0} → 0`;
        this.note(`${unit.name}: ${this.keywordLabel(key)} ${reason} · ${resultCount===0&&resultPower>0?'횟수 소진':'수치 소진'} · 제거`);
        delete unit.keywords[key];
        if(id==='EVADE')unit.evadeSource=null;
        return;
      }
      const origin=sourceId??(unit.summon&&increasing&&!modifying?this.effectSource:undefined)??old?.sourceId;
      unit.keywords[key]={potency:resultPower,count:resultCount,...(origin&&(unit.summon||id==='IDEAL'||id==='TAUNT'||key.startsWith('MARK:'))?{sourceId:origin}:{})};
    }
    activatePending(unit:Combatant):void {
      const pending=unit.pending;unit.pending=[];
      for(const keyword of pending){
        const origin=this.pendingOrigin.get(keyword);
        this.auditEffect(unit,`예약 활성화${origin?` · ${origin}`:''}`,()=>{
          this.applyKeyword(unit,keyword.id,{...keyword,immediate:true});
        });
      }
    }
    manaCost(unit:Combatant,c:CardDefinition,intent?:BossIntent):number {
      return Math.max(0,Number(city.key(c)==="rain"&&this.kw(unit,"CONCEALED_NEEDLE")>=5)+(this.effectiveCard(unit,c).manaCost??0)+this.kw(unit,'MANA_LEAK')-this.kw(unit,'MANA_EFFICIENCY')+(c.costModifier??0)+expansion.cardCost(this,unit,c,intent));
    }
    moveUsedCard(unit:Combatant,c:CardDefinition):void {
      delete (c as any).rainPower;
      if(c.generated && !c.recycleGenerated){(unit.exhaust??=[]).push(c);this.note(`${unit.name}: 생성 카드 [${c.name}] 소멸`);}
      else unit.discard.push(c);
    }
    newCard(unit:Combatant,template:CardDefinition,options:any={}):CardDefinition {
      const c=copy(template);c.uid=`generated-${unit.id}-${++this.uidCounter}`;c.generated=true;
      c.recycleGenerated=!!options.recycleGenerated;return c;
    }
    // Explicit card changes are per physical card copy, not per template.
    createCard(unit:Combatant,template:CardDefinition,options:any={}):CardDefinition {
      if(unit.id==='boss')throw new Error('보스 손패에는 카드를 생성할 수 없습니다.');
      const c=this.newCard(unit,template,options);
      const place=options.destination??'HAND';
      if(place==='DECK')unit.deck.push(c);else if(place==='DISCARD')unit.discard.push(c);else{
        unit.hand.push(c);
        heroRules.get(unit.id)?.onDeal?.(this,unit,c);
      }
      this.emit('CARD_CREATED',{ownerId:unit.id,cardUid:c.uid,destination:place});return c;
    }
    chooseDiscard(ownerId:string,cardUid:string):{ok:boolean;reason?:string} {
      const req=this.pendingDiscards[0];
      if(!req||req.ownerId!==ownerId)return {ok:false,reason:'선택 대기 중인 버리기 효과가 없습니다.'};
      const unit=this.getUnit(ownerId);
      const result=this.discardCards(unit,1,'CHOOSE',[cardUid]);
      if(!result)return {ok:false,reason:'현재 선택할 수 없는 카드입니다.'};
      req.remaining--;
      const selectable=unit.hand.filter(c=>!unit.slots?.some(s=>s.cardUid===c.uid));
      if(req.remaining<=0||!selectable.length)this.pendingDiscards.shift();
      return {ok:true};
    }
    discardCards(unit:Combatant,n:number,selection:'RANDOM'|'CHOOSE'='RANDOM',uids:string[]=[]):number {
      if(!unit.hand)return 0;
      let count=0;
      const candidates=selection==='CHOOSE'?uids.slice():[];
      for(let i=0;i<Math.max(0,Math.trunc(n));i++){
        const available=unit.hand.filter(c=>!unit.slots?.some(s=>s.cardUid===c.uid));
        if(!available.length)break;
        const c=selection==='CHOOSE'?available.find(x=>x.uid===candidates[i]):available[this.randint(0,available.length-1)];
        if(!c)break;
        unit.hand.splice(unit.hand.indexOf(c),1);
        if(c.id==='union-growing'){c.power=3;c.manaCost=1;c.freeHand=false;unit.discard.push(c);}
        else this.moveUsedCard(unit,c);
        count++;
        this.emit('CARD_DISCARDED',{ownerId:unit.id,cardUid:c.uid});
      }
      return count;
    }
    handSize(unit:Combatant):number {return unit.hand.filter(c=>!c.freeHand).length;}
    replenishHand(unit:Combatant):number {
      let count=0;
      while(unit.hp>0&&this.handSize(unit)<3&&unit.mana>0&&(unit.deck.length||unit.discard.length)){
        const before=unit.hand.length;this.draw(unit,1);
        if(unit.hand.length===before)break;
        unit.mana--;count++;
      }
      if(count){this.note(`${unit.name}: 손패 최소 보충 ${count}장 (마력 -${count})`);this.emit('HAND_REPLENISHED',{ownerId:unit.id,count});}
      return count;
    }
    speedFor(unit){
      if(this.kw(unit,'LOCKDOWN')){if(unit.id==='quixote')delete unit.baseRoll;return 1;}
      if(noctua.blind(unit))return 1;
      const [lo,hi]=ts.baseSpeed(this,unit);
      const roll=this.randint(lo,hi)-(this.xeniaDepletion(unit)?2:0);
      if(unit.id==='quixote')unit.baseRoll=roll;
      return city.speed(this,unit,roll);
    }

    draw(unit,n){
      for(let i=0;i<n;i++){
        if(!unit.deck.length){
          const recyclable=unit.discard.filter(card=>!card.pendingReturn);
          if(!recyclable.length)break;
          unit.discard=unit.discard.filter(card=>card.pendingReturn);
          unit.deck=this.shuffle(recyclable);
        }
        const card=unit.deck.pop();
        unit.hand.push(card);
        if(!expansion.sealed(unit)||unit.id!=='zeta')heroRules.get(unit.id)?.onDeal?.(this,unit,card);
      }
    }
    // Special cards are played directly from the owner's hand during planning.
    // They consume mana and discard immediately without claiming an action slot.
    validTarget(owner:Combatant,c:CardDefinition,target:Combatant){
      if(!target||target.hp<=0)return false;
      if(reha.active(this)&&((c.specialTarget==='ENEMY'&&owner.side===target.side)||(c.specialTarget==='ALLY'&&owner.side!==target.side)))return false;
      if(c.id===marian.wakeCard.id)return target!==owner&&target.side===owner.side&&!target.summon;
      if(city.key(c)==='herb')return target.side!==owner.side;
      if(city.key(c)==='kiss')return target.side===owner.side;
      if(c.otherAlly)return target!==owner&&target.side===owner.side;
      if(c.id==='skadi-ready'||(c.id.startsWith('union-')&&c.specialTarget==='ENEMY'))return target.side!==owner.side;
      if(c.id==='noctua-lure'||c.id==='montre-watch')return target.side!==owner.side;
      if(c.id===lapucelle.mend)return target.side===owner.side;
      return true;
    }
    playSpecial(ownerId:string, cardUid:string, targetId?:string) {
      if(this.status!=='PLANNING')return {ok:false,reason:'행동 지정 단계에서만 사용할 수 있습니다.'};
      if(this.pendingDiscards.length)return {ok:false,reason:'먼저 버릴 카드를 선택해야 합니다.'};
      if(montre.frozen(this))return {ok:false,reason:this.frozenReason};
      const owner=this.allies.find(u=>u.id===ownerId);
      if(!owner||owner.hp<=0||owner.cancelledTurn===this.turn||(owner.side==='ENEMY'&&!this.directing))return {ok:false,reason:'특수 카드를 사용할 캐릭터가 없습니다.'};
      const c=owner.hand.find(x=>x.uid===cardUid);
      if(!c||c.type!=='SPECIAL')return {ok:false,reason:'손패의 특수 카드만 즉시 사용할 수 있습니다.'};
      const useError=this.useError(owner,c);
      if(useError)return {ok:false,reason:useError};
      if(city.key(c)==='repaint'&&!city.choices(owner).includes(targetId))return {ok:false,reason:'교체할 색상을 선택하세요.'};
      const targeting=c.specialTarget??'SELF';
      const target=targeting==='SELF'?owner:targetId?this.getUnit(targetId):null;
      if(!this.validTarget(owner,c,target))
        return {ok:false,reason:'유효한 대상이 필요합니다.'};
      // Never make already-equipped cards unaffordable due to immediate spending.
      const available=owner.mana-this.totalPlannedMana(owner);
      const cost=this.manaCost(owner,c);
      if(cost>available&&owner.id!=='union')return {ok:false,reason:`마력이 부족합니다. 사용 가능 ${available} / 소모 ${cost} (예약 마력 제외)`};
      if(!this.payCard(owner,c,cost,this.totalPlannedMana(owner))){
        if(!this.allies.some(u=>u.hp>0)){this.status='LOST';this.noteOutcome('체력 대체 지불로 아군 전멸');}
        return {ok:false,reason:'체력 대체 지불로 전투 불능이 되어 카드가 취소되었습니다.'};
      }
      if(city.key(c)==="repaint")(c as any).choice=targetId;
      this.recordUse(owner,c,!c.generated&&!c.freeHand);
      const index=owner.hand.findIndex(x=>x.uid===cardUid);
      owner.hand.splice(index,1);
      const played=c.id==='veronica-pass'||c.id==='veronica-recall'?copy(c):c;
      if(!expansion.holdUsed(owner,c))this.moveUsedCard(owner,c);
      this.note(`${owner.name}: 특수 카드 [${c.name}] 즉시 사용`);
      this.emit('SPECIAL_PLAYED',{ownerId:owner.id,cardId:c.id,targetId:target.id});
      // activate invokes ON_USE and owner passive exactly once.
      this.activate(played,owner,target);
      this.settle();
      return {ok:true};
    }
    private readonly frozenReason='정지된 시간에서는 시간 정지 전용 카드만 사용할 수 있습니다.';
    // Ends the battle if a planning-phase action has already decided it.
    settle():void {
      const outcome=this.encounter.outcome?.(this);
      if(outcome){this.status=outcome;this.noteOutcome('전투 특수 조건');}
      else if(this.boss.hp<=0){this.status='WON';this.noteOutcome(`${this.boss.name} 격파`);}
      else if(!this.allies.some(a=>a.hp>0)){this.status='LOST';this.noteOutcome('아군 전멸');}
    }
    // An attack prepared during time stop: no mana, no hand card, and no answer from the target.
    executePrepared(owner:Combatant,target:Combatant,template:CardDefinition):boolean {
      const card=copy(template);
      this.activate(card,owner,target);
      const done=this.dealAttack(owner,target,card,{unanswered:true});
      this.consumePowerStatuses(owner,card);
      return done;
    }
    drawTrainingCard(cardId:string,ownerId=this.allies[0].id):{ok:boolean;reason?:string} {
      if(this.encounter!==TRAINING_ENCOUNTER||(this.allies.length!==1&&!this.allies.every(u=>['skadi','reaper'].includes(u.id))&&!this.allies.every(u=>city.heroes.some(h=>h.id===u.id)))||this.status!=='PLANNING'||this.pendingDiscards.length){
        return {ok:false,reason:'훈련의 행동 지정 단계에서만 카드를 선택할 수 있습니다.'};
      }
      if(montre.frozen(this))return {ok:false,reason:this.frozenReason};
      const hero=this.allies.find(u=>u.id===ownerId);
      if(!hero||hero.hp<=0)return {ok:false,reason:'훈련 대상을 확인하세요.'};
      if(hero.hand.some(card=>card.id===cardId))return {ok:false,reason:'이미 손패에 있는 카드입니다.'};
      if(this.handSize(hero)>=7)return {ok:false,reason:'손패가 가득 찼습니다. 카드를 사용한 뒤 다시 선택해 주세요.'};
      const pile=[hero.deck,hero.discard].find(cards=>cards.some(card=>card.id===cardId&&!card.pendingReturn));
      if(!pile)return {ok:false,reason:'현재 덱과 버림 더미에 그 카드가 없습니다.'};
      const index=pile.findIndex(card=>card.id===cardId&&!card.pendingReturn);
      const [card]=pile.splice(index,1);
      hero.hand.push(card);
      heroRules.get(hero.id)?.onDeal?.(this,hero,card);
      return {ok:true};
    }
    // Only physical card copies in hand may be assigned to a slot.
    discardHandOverflow(unit:Combatant) {
      if(!unit.hand)return 0;
      let count=0;
      while(this.handSize(unit)>7){
        const candidates=unit.hand.filter(c=>!c.freeHand);
        const removed=candidates[this.randint(0,candidates.length-1)];
        unit.hand.splice(unit.hand.indexOf(removed),1);
        this.note(`${unit.name}: 손패 7장 초과 → [${removed.name}] 무작위 버림`);
        this.moveUsedCard(unit,removed);
        this.emit('HAND_OVERFLOW_DISCARDED',{ownerId:unit.id,cardId:removed.id,cardUid:removed.uid});
        count++;
      }
      return count;
    }
    startTurn(){
      if(this.status==='WON'||this.status==='LOST')return;
      this.turn++;this.effectBudget=0;this.status='PLANNING';this.phase=this.encounter.phaseFor?.(this)??1;
      this.note(`──── ${this.turn}턴 시작 / 보스 ${this.phase}페이즈 ────`);
      this.emit('TURN_START',{turn:this.turn});
      this.noteVitals('턴 시작');
      for(const u of this.units())if(u.hp>0)this.activatePending(u);
      if(reha.start(this)){this.status='LOST';this.noteOutcome('커튼콜');return;}
      if(marian.start(this)){this.status='LOST';this.noteOutcome('깊은 잠');return;}
      for(const run of this.deferred.splice(0))run();
      this.auditEffect(undefined,'턴 시작 고유 효과',()=>expansion.onStart(this));
      if(this.turn>1)for(const unit of this.allies)if(unit.hp>0&&!unit.recoverAtEnd){
        const actual=this.restoreMana(unit,unit.manaRegen);
        this.note(`${unit.name}: 자연 마력 회복 +${actual} (${unit.mana}/${unit.maxMana})`);
        this.recordPlayback('STATE_CHANGE');
      }
      if(!expansion.sealed(this.getUnit('xenia')))this.auditEffect(this.getUnit('xenia'),'천운 고갈 활성화',()=>xenia.beginTurn(this.getUnit('xenia')));
      city.start(this);this.tickStartKeywords();lapucelle.check(this);
      if(this.boss.curtain)return;
      if(this.boss.hp<=0){this.status='WON';this.noteOutcome('턴 시작 상태 효과로 보스 격파');return;}
      if(!this.allies.some(a=>a.hp>0)){this.status='LOST';this.noteOutcome('턴 시작 상태 효과로 아군 전멸');return;}
      const taunt=this.boss.keywords.TAUNT;
      if(taunt && (!this.getUnit(taunt.sourceId)||this.getUnit(taunt.sourceId).hp<=0))delete this.boss.keywords.TAUNT;
      this.phase=this.encounter.phaseFor?.(this)??1;
      abra.start(this);next.start(this);
      this.runLifecycleEffects('ON_TURN_START');
      for(const unit of this.units())this.passive(unit,'ON_TURN_START');
      if(expansion.sealed(this.getUnit('yvonne')))plants.skipTurn(this.getUnit('yvonne'));
      this.auditEffect(this.getUnit('yvonne'),'턴 시작 꽃 효과',()=>plants.turnStart(this));
      const living=this.allies.filter(u=>u.hp>0);
      if(!living.length){this.status='LOST';this.noteOutcome('턴 시작 효과로 아군 전멸');return;}
      if(this.boss.hp<=0){this.status='WON';this.noteOutcome('턴 시작 효과로 보스 격파');return;}
      const bossSlots=this.prepareAlliedSlots(living);
      this.front.prepare();
      if(reha.active(this)){
        this.directing=true;
        try{reha.specials(this)}finally{this.directing=false}
        if(this.boss.curtain||this.status!=='PLANNING')return;
      }
      const validTargets=this.attackTargets(this.boss);
      const taunter=this.getUnit(this.boss.keywords.TAUNT?.sourceId);
      const chained=expansion.chainTarget(this);
      const forcedTarget=validTargets.includes(taunter)?taunter:validTargets.includes(chained)?chained:null;
      const targetSlots:AlliedActionSlot[]=(forcedTarget?[forcedTarget]:validTargets).flatMap(unit=>unit.slots);
      const speeds=abra.active(this)?Array.from({length:bossSlots},()=>this.speedFor(this.boss)):null;
      const planned=speeds?abra.plan(this,speeds):this.encounter.planMoves?.(this,bossSlots);
      this.boss.intents=Array.from({length:marian.active(this)?planned.length:bossSlots},(_,i)=>{
        const move=planned?.[i]??this.encounter.pickMove?.(this,i)??this.encounter.moves[this.randint(0,this.encounter.moves.length-1)];
        const m=copy(move);
        const attack=isAttack(m.type);
        const star=validTargets.find(t=>this.kw(t,'STAGE')&&t.slots.length);
        const targetSlot=attack?this.pickBossSlot(star,targetSlots,!!forcedTarget):undefined;
        const targetId=attack?targetSlot?.ownerId
          :m.type==='GUARD'?'boss':(forcedTarget??validTargets[this.randint(0,validTargets.length-1)])?.id;
        return {id:`boss-t${this.turn}-s${i}`,ownerId:'boss',speed:speeds?.[i]??this.speedFor(this.boss),card:m,targetId,targetSlotId:targetSlot?.id};
      });
      if(reha.active(this)){
        this.directing=true;
        try{this.autoAssign();reha.intents(this)}finally{this.directing=false}
      }
      this.front.plan();
      const rider=this.getUnit('quixote')
      if(rider?.hp>0&&rider.side==='ALLY'){
        rider.advice=city.recommend(this)
        if(rider.advice)this.note('현명한 조언 · '+rider.advice.name+' → '+rider.advice.target+' 예상 피해 '+rider.advice.damage)
      }
      for(const [index,i] of this.boss.intents.entries()){
        this.note(`${this.boss.name} 슬롯 ${index+1}: [${i.card.name}] · 속도 ${i.speed} · 대상 ${this.getUnit(i.targetId)?.name??'없음'}${i.card.unclashable?' · 합 불가능':''}`);
        if(i.card.id==='eden-chain')this.note(`${this.boss.name}: [붉은 사슬] 기본 위력 ${i.card.power} → 최종 위력 ${this.finalPower(this.boss,i.card)}`);
      }
    }
    private pickBossSlot(star:Combatant|undefined,slots:AlliedActionSlot[],forced:boolean){
      return star&&this.rng()<.5?this.pickAttackSlot(star.slots,true):this.pickAttackSlot(slots,forced);
    }
    private pickAttackSlot(slots:AlliedActionSlot[],forced:boolean):AlliedActionSlot|undefined {
      const hero=this.getUnit('xenia');
      if(!forced&&hero?.hp>0&&!expansion.sealed(hero)&&xenia.luck(hero)>0){
        const own=slots.filter(slot=>slot.ownerId===hero.id);
        const others=slots.filter(slot=>slot.ownerId!==hero.id);
        if(own.length&&others.length){
          const chance=own.length/slots.length+.10;
          const roll=this.rng();
          return roll<chance?own[Math.floor(roll/chance*own.length)]
            :others[Math.floor((roll-chance)/(1-chance)*others.length)];
        }
      }
      return slots[forced&&slots.length===1?0:this.randint(0,slots.length-1)];
    }
    private prepareAlliedSlots(living:Combatant[]):number {
      const previous=this.allocatedSlots;
      const previousTotal=[...previous.values()].reduce((sum,count)=>sum+count,0);
      if(this.allocatedSlotTurn===this.turn)return previousTotal;

      // Like the fallen, the departed still count toward the party's total slots.
      const members=this.allies.length+this.departed.filter(u=>!u.summon).length;
      const counts=actionSlotCounts(members,this.turn,MAX_ACTION_SLOTS,living.length);
      const total=counts.reduce((sum,count)=>sum+count,0);
      // Reassigning the previous turn's slots after a casualty is independent of growth.
      const membershipChanged=previous.size!==living.length||living.some(unit=>!previous.has(unit.id));
      const withoutGrowth=membershipChanged
        ?actionSlotCounts(members,this.turn,previousTotal,living.length):null;
      let remainingGrowth=this.turn>1?Math.max(0,total-previousTotal):0;
      const allocated=new Map(living.map((unit,index)=>[unit.id,counts[index]]));
      this.allocatedSlotTurn=this.turn;
      this.allocatedSlots=allocated;
      for(const unit of this.allies){unit.slots=[];unit.usedThisTurn=0;unit.uncountedUses=0;}
      for(const unit of living){
        if(unit.id==='ts')this.auditEffect(unit,'티에스 · 슬롯 결정 전',()=>ts.beforeSlots(this,unit));
        if(unit.id==='whitney')whitney.noteAugmentation(this,unit);
        unit.slots=Array.from({length:allocated.get(unit.id)!},(_,i)=>({id:`${unit.id}-t${this.turn}-s${i}`,ownerId:unit.id,speed:this.speedFor(unit),...(unit.id==="quixote"?{baseRoll:unit.baseRoll}:{}),cardUid:null,targetIntentId:null}));
        if(unit.id==='ts')this.auditEffect(unit,'가속',()=>ts.afterSlots(this,unit));
      }
      for(const [index,unit] of living.entries()){
        const normal=this.turn===1?unit.slots.length+2:unit.lastTurnUsed;
        const prior=Math.max(previous.get(unit.id)??0,withoutGrowth?.[index]??0);
        const gained=Math.min(remainingGrowth,Math.max(0,unit.slots.length-prior));
        remainingGrowth-=gained;
        const beforeDraw=unit.hand.length;
        this.draw(unit,normal);
        this.note(`${unit.name}: 기본 드로우 ${unit.hand.length-beforeDraw}장 (요청 ${normal})`);
        const beforeBonus=unit.hand.length;
        if(gained)this.draw(unit,gained);
        const drawn=unit.hand.length-beforeBonus;
        if(gained){
          this.note(`${unit.name}: 행동 슬롯 +${gained} · 추가 드로우 ${drawn}장`);
          this.emit('SLOT_BONUS_DRAW',{ownerId:unit.id,slotsGained:gained,count:drawn});
        }
        const frozen=expansion.sealed(unit)&&['zeta','whitney'].includes(unit.id);
        const rules=heroRules.get(unit.id);
        if(frozen)rules?.onSealedTurn?.(unit);
        const beforeGenerated=unit.hand.length;
        if(unit.id==='skadi')this.replenishHand(unit);
        city.hand(this,unit);marian.hand(this,unit);
        const handCardCreated=!frozen&&rules?.onTurnHand?.(this,unit);
        if(unit.id!=='skadi'&&unit.hand.length>beforeGenerated)this.note(`${unit.name}: 생성 카드 ${unit.hand.length-beforeGenerated}장 획득`);
        if(unit.id!=='skadi')this.replenishHand(unit);
        if(drawn||handCardCreated)this.discardHandOverflow(unit);
        this.note(`${unit.name}: 행동 슬롯 ${previous.get(unit.id)??0} → ${unit.slots.length} · 속도 ${unit.slots.map(slot=>slot.speed).join(', ')} · 최종 손패 ${unit.hand.length}장`);
      }
      return total;
    }
    intentTargetSlot(intent:BossIntent):AlliedActionSlot|undefined {
      if(!intent.targetSlotId)return;
      return this.friendlySlots().find(slot=>slot.id===intent.targetSlotId);
    }
    intentTarget(intent:BossIntent):Combatant|undefined {
      return this.getUnit(this.intentTargetSlot(intent)?.ownerId??intent.targetId);
    }
    effectiveCard(unit:Combatant,c:CardDefinition):CardDefinition {
      if(!c.randomCast||!expansion.sealed(unit))return c;
      const base=HEROES.find(hero=>hero.id==='zeta')?.deck.find(card=>card.id===c.id);
      return base?{...c,...base,cast:undefined}:c;
    }
    cardForSlot(slot){
      if(slot.autoCard)return slot.cardUid?slot.autoCard:null;
      const hero=this.getUnit(slot.ownerId),card=hero?.hand.find(c=>c.uid===slot.cardUid);
      return card?this.effectiveCard(hero,card):null;
    }
    ammoAssignmentError(owner:Combatant,card:CardDefinition):string {
      return ts.assignmentError(owner,card);
    }
    cardHitCount(owner:Combatant,card:CardDefinition):number {
      return ts.hitCount(this,owner,card);
    }
    assignCard(slotId,cardUid,intentId?:string){
      if(this.status!=='PLANNING')return {ok:false,reason:'현재는 행동 배치 단계가 아닙니다.'};
      if(this.pendingDiscards.length)return {ok:false,reason:'먼저 버릴 카드를 선택해야 합니다.'};
      if(montre.frozen(this))return {ok:false,reason:this.frozenReason};
      const hero=this.allies.find(u=>u.slots.some(s=>s.id===slotId));
      if(!hero||hero.hp<=0||hero.cancelledTurn===this.turn||(hero.side==='ENEMY'&&!this.directing))return {ok:false,reason:'선택할 수 없는 슬롯입니다.'};
      const c=hero.hand.find(x=>x.uid===cardUid);
      if(!c)return {ok:false,reason:'해당 카드가 손패에 없습니다.'};
      if(c.type==='SPECIAL')return {ok:false,reason:'특수 카드는 슬롯에 장착하지 않고 즉시 사용합니다.'};
      const error=this.useError(hero,c)||this.ammoAssignmentError(hero,c);
      if(error)return {ok:false,reason:error};
      const slotToUse=hero.slots.find(s=>s.id===slotId);
      let intent=this.allIntents().find(i=>i.id===intentId);
      if(intentId&&!this.canLink(slotToUse,intent,c))return {ok:false,reason:'이 행동에 합을 지정할 수 없습니다.'};
      const reserved=this.totalPlannedMana(hero,slotId,cardUid);
      if(!intent&&!intentId&&reserved+this.manaCost(hero,c)>hero.mana){
        intent=this.allIntents().find(i=>this.canLink(slotToUse,i,c)&&expansion.cardCost(this,hero,c,i)<0&&
          reserved+this.manaCost(hero,c,i)<=hero.mana);
      }
      const net=reserved+this.manaCost(hero,c,intent);
      if(net>hero.mana&&hero.id!=='union')return {ok:false,reason:`마력이 부족합니다. 배치 비용 ${net} / 보유 ${hero.mana}`};
      for(const s of hero.slots)if(s.cardUid===cardUid){this.unlink(s.id);s.cardUid=null;}
      let slot=hero.slots.find(s=>s.id===slotId);
      // Enemy summons can meet the player's newly equipped card on their chosen
      // slot. Explicit player links take priority and already paired slots stay put.
      if(!this.directing&&!intent&&!intentId&&isAttack(c.type)){
        intent=sortSlotsBySpeed(this.allIntents()).find(i=>this.intentOwner(i)?.summon&&
          i.targetSlotId===slot.id&&this.canLink(slot,i,c)&&!this.friendlySlots().some(s=>s.targetIntentId===i.id));
        if(intent)this.note(this.intentOwner(intent).name+' → '+hero.name+' 장착 슬롯 자동 합 지정');
      }
      if(intent)this.front.intercept(intent);
      delete slot.targetSlotSpeed;delete slot.targetSlotId;delete slot.targetId;slot.cardUid=cardUid;slot.targetIntentId=intent?.id??null;
      return {ok:true};
    }
    unassign(slotId){if(montre.frozen(this))return;for(const u of this.allies)if(u.side==='ALLY'||this.directing||this.status==='RESOLVING')for(const s of u.slots)if(s.id===slotId){delete s.targetSlotSpeed;delete s.targetSlotId;delete s.targetId;s.cardUid=null;s.targetIntentId=null;return;}}
    canLink(slot:AlliedActionSlot,intent?:BossIntent,card=this.cardForSlot(slot),replace=false):boolean {
      if(card?.unclashable||next.sniping(this,this.getUnit(slot.ownerId)))return false;
      if(!intent||!isAttack(intent.card.type)||intent.card.unclashable||expansion.incapacitated(this.intentOwner(intent)))return false;
      const hero=this.getUnit(slot.ownerId);
      const direct=intent.targetSlotId===undefined?intent.targetId===slot.ownerId:intent.targetSlotId===slot.id;
      const taken=this.allies.some(u=>u.slots.some(s=>s!==slot&&s.cardUid&&s.targetIntentId===intent.id));
      return hero?.hp>0&&!expansion.incapacitated(hero)&&(replace||!taken)&&
        (direct||(city.key(card)==='leap'&&this.kw(hero,'ROSINANTE')>0)||slot.speed>intent.speed||expansion.interceptsWard(this,hero,intent));
    }
    autoAssign():boolean {
      if(this.status!=='PLANNING'||this.pendingDiscards.length||montre.frozen(this))return false;
      const slots=sortSlotsBySpeed(this.allies.filter(u=>u.hp>0&&u.cancelledTurn!==this.turn&&u.side===(this.directing?'ENEMY':'ALLY')).flatMap(u=>u.slots));
      for(const slot of slots)this.unassign(slot.id);
      const candidates=(intent?:BossIntent)=>slots.filter(s=>!s.cardUid&&(!intent||this.canLink(s,intent))).flatMap(slot=>{
        const owner=this.getUnit(slot.ownerId);
        return owner.hand.map(c=>this.effectiveCard(owner,c))
          .filter(c=>c.type!=='SPECIAL'&&(!intent||!c.unclashable)&&!this.useError(owner,c)&&!this.ammoAssignmentError(owner,c)&&!owner.slots.some(s=>s.cardUid===c.uid))
          .map(c=>{
            const cost=this.manaCost(owner,c,intent);
            const budget=owner.mana-this.totalPlannedMana(owner);
            const deficit=Math.max(0,cost-budget);
            const power=intent?this.previewClashPower(owner,c,this.intentOwner(intent),intent,slot):this.finalPower(owner,c);
            return {slot,owner,c,cost,deficit,power};
          }).filter(option=>!option.deficit||(owner.id==='union'&&option.deficit<owner.hp));
      }).sort((a,b)=>a.deficit-b.deficit||a.cost-b.cost||b.power-a.power||b.slot.speed-a.slot.speed);
      const attacks=sortSlotsBySpeed(this.directing?[] as BossIntent[]:this.allIntents()).filter(i=>!i.card.unclashable&&isAttack(i.card.type));
      for(const intent of attacks){
        const winner=candidates(intent).find(p=>isAttack(p.c.type)&&p.power>this.previewClashPower(this.intentOwner(intent),intent.card,p.owner));
        if(winner)this.assignCard(winner.slot.id,winner.c.uid,intent.id);
      }
      for(const intent of attacks){
        if(slots.some(s=>s.targetIntentId===intent.id))continue;
        const guard=candidates(intent).find(p=>['GUARD','EVADE','COUNTER'].includes(p.c.type));
        if(guard)this.assignCard(guard.slot.id,guard.c.uid,intent.id);
      }
      for(const option of candidates().filter(p=>isAttack(p.c.type))){
        if(option.slot.cardUid||option.owner.slots.some(s=>s.cardUid===option.c.uid))continue;
        const deficit=Math.max(0,this.totalPlannedMana(option.owner)+option.cost-option.owner.mana);
        if(deficit>=option.owner.hp)continue;
        this.assignCard(option.slot.id,option.c.uid);
      }
      // Before player input there are no opposing attacks to intercept.
      // Spend remaining controlled slots on affordable defensive cards.
      if(this.directing)for(const p of candidates()){
        if(!p.slot.cardUid&&!p.owner.slots.some(s=>s.cardUid===p.c.uid))this.assignCard(p.slot.id,p.c.uid);
      }
      return true;
    }
    // Manual assignments are validated as one transaction. Auto-assign uses canLink directly.
    manualTarget(slotId:string,intentId:string,forceDirect=false,clashOnly=false){
      if(montre.frozen(this))return {ok:false,reason:this.frozenReason};
      const slot=this.allies.filter(u=>u.side==='ALLY').flatMap(u=>u.slots).find(s=>s.id===slotId);
      const intent=this.allIntents().find(i=>i.id===intentId);
      const owner=slot&&this.getUnit(slot.ownerId),card=slot&&this.cardForSlot(slot);
      const enemy=intent&&this.intentOwner(intent);
      if(this.status!=='PLANNING'||this.pendingDiscards.length||!slot||!card||!intent||!owner||owner.hp<=0||
        !enemy||enemy.hp<=0||enemy.side!=='ENEMY'||intent.card.type==='SPECIAL'||card.type==='SPECIAL')
        return {ok:false,reason:'사용 가능한 카드와 대상 슬롯을 선택하세요.'};
      const error=this.useError(owner,card)||this.ammoAssignmentError(owner,card);
      if(error)return {ok:false,reason:error};
      const clash=!forceDirect&&this.canLink(slot,intent,card,true);
      const old=this.friendlySlots().find(s=>s!==slot&&s.targetIntentId===intentId&&s.cardUid);
      if(!clash&&(clashOnly||!isAttack(card.type)))return {ok:false,reason:'합 조건을 만족하지 않아 기존 지정을 유지합니다.'};
      const displaced=clash?old:undefined;
      for(const hero of this.allies){
        if(hero.id==='union'||(hero.id!==owner.id&&hero.id!==displaced?.ownerId))continue;
        const cost=hero.slots.reduce((sum,s)=>{
          const c=this.cardForSlot(s);
          const next=s===slot?(clash?intent:undefined):s===displaced?undefined:this.plannedIntent(s);
          return sum+(c?this.manaCost(hero,c,next):0);
        },0);
        if(cost>hero.mana)return {ok:false,reason:hero.name+'의 마력이 부족해 기존 지정을 유지합니다.'};
      }
      const direct=(s:AlliedActionSlot)=>{
        s.targetIntentId=null;s.targetId=enemy.id;s.targetSlotId=intent.id;s.targetSlotSpeed=intent.speed;
      };
      const label=(s:AlliedActionSlot)=>this.getUnit(s.ownerId).name+' ['+this.cardForSlot(s).name+']';
      if(clash){
        if(displaced&&!displaced.autoCard){
          const attack=isAttack(this.cardForSlot(displaced).type);
          if(attack)direct(displaced);else this.unlink(displaced.id);
          this.note('수동 합 교체 · '+label(displaced)+(attack?' → 일방 공격 전환':' → 수비 유지'));
        }
        this.front.intercept(intent);
        this.unlink(slot.id);slot.targetIntentId=intent.id;
      }else{
        direct(slot);
        if(old)this.note('기존 합 유지 · '+label(old));
      }
      this.note((clash?'합 지정 ':'일방 공격 지정 ')+label(slot)+' 속도 '+slot.speed+' → '+enemy.name+' '+intent.id+' ['+intent.card.name+'] 속도 '+intent.speed);
      return {ok:true,clash};
    }
    linkIntent(slotId:string,intentId:string){
      return this.manualTarget(slotId,intentId,false,true);
    }
    aimAtSlot(slotId:string,intentId:string){
      return this.manualTarget(slotId,intentId,true).ok;
    }
    targetUnit(slotId:string,targetId:string){
      const slot=this.allies.filter(u=>u.side==='ALLY').flatMap(u=>u.slots).find(s=>s.id===slotId);
      const target=this.getUnit(targetId),card=slot&&this.cardForSlot(slot);
      if(this.status!=='PLANNING'||montre.frozen(this)||this.pendingDiscards.length||!isAttack(card?.type)||target?.side!=='ENEMY'||target.hp<=0)return false;
      const owner=this.getUnit(slot.ownerId);
      // Leaving a clash can raise the card's cost.
      if(slot.targetIntentId&&owner.id!=='union'&&this.totalPlannedMana(owner,slot.id,card.uid)+this.manaCost(owner,card)>owner.mana)return false;
      delete slot.targetSlotSpeed;delete slot.targetSlotId;slot.targetIntentId=null;slot.targetId=targetId;return true;
    }
    unlink(slotId){if(montre.frozen(this))return;const slot=this.allies.filter(u=>u.side==='ALLY').flatMap(u=>u.slots).find(s=>s.id===slotId);if(slot){delete slot.targetSlotSpeed;delete slot.targetSlotId;delete slot.targetId;slot.targetIntentId=null;}}
    private previewClashPower(unit:Combatant,c:CardDefinition,target:Combatant,intent?:BossIntent,slot?:AlliedActionSlot):number {
      const before=(c.id==='whitney-spear'?this.kw(unit,'WHITNEY_LEG'):xenia.clashBonus(unit,c))+noctua.clashPreview(this,unit,c,target,intent,slot);
      const power=this.finalPower(unit,c,before,target,intent)
      return unit.id==='quixote'&&intent?power+city.before(this,unit,c,this.finalPower(target,intent.card,0,unit),power):power;
    }
    previewPower(unit:Combatant,c:CardDefinition,target?:Combatant,intent?:BossIntent):number {
      if(intent&&isAttack(c.type))return this.previewClashPower(unit,c,target,intent);
      if(c.id==='whitney-spear'){
        const leg=this.kw(unit,'WHITNEY_LEG');
        return this.finalPower(unit,c,leg+(leg+this.kw(unit,'WHITNEY_ARM')===5?3:0),target);
      }
      return this.finalPower(unit,c,0,target,intent);
    }
    private oneTimePower(unit:Combatant,c:CardDefinition):number {
      return c.type==='SPECIAL'?0:this.kw(unit,'FOCUS')-this.kw(unit,'DISTRACTION')-10*Number(this.kw(unit,'PARALYSIS')>0);
    }
    private powerBreakdown(unit:Combatant,c:CardDefinition,executionBonus=0,target?:Combatant,intent?:BossIntent,oneTime?:number){
      c=this.effectiveCard(unit,c);
      const bonus=unit===this.boss?this.encounter.cardModifiers?.(this,c):undefined;
      const attack=isAttack(c.type);
      const defense=['GUARD','EVADE','COUNTER'].includes(c.type);
      const raw=(id:string)=>this.kwRawActive(unit,id);
      const known=(up:string,down:string)=>this.kw(unit,up)-this.kw(unit,down)-raw(up)+raw(down);
      const parts={
        base:c.power,
        attack:attack?raw('ATTACK_UP')-raw('ATTACK_DOWN'):0,
        defense:defense?raw('DEFENSE_UP')-raw('DEFENSE_DOWN'):0,
        power:raw('POWER_UP')-raw('POWER_DOWN'),
        conditional:reha.power(this,c,target)+city.power(this,unit,c,target)+noctua.power(this,unit,c,target)+montre.power(this,unit,c,target)+(unit===this.boss?abra.power(this,c,target)+marian.power(this,c,target):0)+expansion.cardPower(this,unit,c,target,intent)+(this.clashPower.get(c)??0),
        unique:(bonus?.power??0)+(attack?(bonus?.attack??0):0)+(defense&&this.xeniaDepletion(unit)?-4:0)
          +known('POWER_UP','POWER_DOWN')+(attack?known('ATTACK_UP','ATTACK_DOWN'):defense?known('DEFENSE_UP','DEFENSE_DOWN'):0)
          +(heroRules.get(unit.id)?.cardPower?.(this,unit,c)??0)+(expansion.sealed(unit)?0:xenia.evadeBonus(this,unit,c)),
        execution:executionBonus,
        oneTime:oneTime??this.oneTimePower(unit,c)
      };
      return {...parts,total:Math.max(0,Object.values(parts).reduce((sum,value)=>sum+value,0))};
    }
    finalPower(unit:Combatant,c:CardDefinition,executionBonus=0,target?:Combatant,intent?:BossIntent,oneTime?:number){
      return this.powerBreakdown(unit,c,executionBonus,target,intent,oneTime).total;
    }
    private describePower(unit:Combatant,c:CardDefinition,parts:ReturnType<RaidBattle['powerBreakdown']>,stage:string):void {
      this.note(`${unit.name} [${c.name}] ${stage} · 기본 위력 ${parts.base} · 공격력 ${parts.attack} · 방어력 ${parts.defense} · 위력 증감 ${parts.power} · 조건부 ${parts.conditional} · 패시브·고유 ${parts.unique} · 합 결과·공격 보정 ${parts.execution} · 일회성 ${parts.oneTime} → ${parts.total}`);
    }
    // Opt-in passive effects: only scope:'OWNED' subscriptions, once per card
    // definition per owner. Default card effects fire only when a card is used.
    runLifecycleEffects(trigger) {
      for(const owner of this.units()) {
        if(owner.hp<=0)continue;
        const owned=owner.summon?owner.summon.cards:owner.id==='boss'?this.encounter.moves:owner.deck.concat(owner.hand,owner.discard);
        const seen=new Set();
        for(const c of owned){
          if(seen.has(c.id))continue;
          seen.add(c.id);
          this.runEffects(c,trigger,owner,owner,{passiveOnly:true});
        }
      }
    }
    // Effects are declarative: event -> optional conditions -> ordered actions.
    // Priority: higher first; original order breaks ties, for deterministic replay.
    effectConditionsMet(conditions,owner,target,extra: any={}) {
      return (conditions||[]).every(condition=>{
        const unit=condition.target==='TARGET'?target:owner;
        if(!unit)return false;
        switch(condition.kind){
          case 'HAS_KEYWORD': return this.kw(unit,condition.keyword)>=(condition.min??1);
          case 'MISSING_KEYWORD': return this.kw(unit,condition.keyword)===0;
          case 'HP_AT_MOST_PERCENT': return unit.hp*100<=unit.maxHp*condition.value;
          case 'HP_AT_LEAST_PERCENT': return unit.hp*100>=unit.maxHp*condition.value;
          case 'DAMAGE_AT_LEAST': return (extra.hpDamage??0)>=condition.value;
          case 'SHIELD_AT_LEAST': return this.kw(unit,'SHIELD')>=condition.value;
          case 'TURN_AT_LEAST': return this.turn>=condition.value;
          case 'TURN_AT_MOST': return this.turn<=condition.value;
          case 'KEYWORD_COUNT_AT_LEAST': return (unit.keywords[condition.keyword]?.count??0)>=condition.value;
          case 'TARGET_ALIVE': return unit.hp>0;
          default: return false; // Unknown conditions must not silently pass.
        }
      });
    }
    modifyKeyword(unit:Combatant,id:KeywordId,change:KeywordApplication={}):void {
      if(!unit||(id==='INCAPACITATED'&&expansion.lockedIncapacity(unit)))return;
      const old=this.kwRawActive(unit,id);
      this.applyKeyword(unit,id,change,true);
      if((this.kwRawActive(unit,id)<old&&this.harmful.has(id))||(this.kwRawActive(unit,id)>old&&!this.harmful.has(id)))
        city.grace(this,unit,change.sourceId);
      this.auditKeywords();
    }
    resolveEffectTargets(mode,owner,target,extra: any={}) {
      switch(mode||'SELF') {
        case 'SELF': return [owner];
        case 'TARGET': return target?[target]:[];
        case 'ATTACKER': return extra.attacker?[extra.attacker]:[];
        case 'ALL_ALLIES': return this.friends(owner);
        case 'ALL_ENEMIES': return this.opponents(owner);
        case 'ALL_UNITS': return this.units().filter(u=>u.hp>0);
        case 'ALLIED_GIRLS': return this.friends(owner).filter(u=>this.allies.includes(u));
        case 'ENEMY_GIRLS': return this.opponents(owner).filter(u=>this.allies.includes(u));
        case 'ALLIED_SUMMONS': return this.friends(owner).filter(u=>u.summon);
        case 'ENEMY_SUMMONS': return this.opponents(owner).filter(u=>u.summon);
        case 'BOSS': return this.boss.hp>0?[this.boss]:[];
        case 'SUMMONER': return this.units().filter(u=>u.id===owner.summonerId&&u.hp>0);
        default: return [];
      }
    }
    // Effect damage is a separate damage instance, not a new card hit.
    // This avoids recursive ON_HIT and counter chains. It respects protect,
    // vulnerable and shield, but does not trigger attack-specific effects.
    private applyDamage(target:Combatant,damage:number,label:string,source:Combatant,ignoreShield=false,spare=false){
      const hpBefore=target.hp,shield=this.kw(target,'SHIELD');
      const blocked=ignoreShield?0:Math.min(damage,shield);
      let hpDamage=Math.min(hpBefore,damage-blocked);
      const overkill=damage-blocked-hpDamage;
      if(spare&&hpDamage>0&&hpDamage>=hpBefore){
        hpDamage=hpBefore-1;
        this.note(`${source.name}: [화합의 가능성] ${target.name}의 체력이 1에서 정지`);
      }
      this.auditEffect(source,label,()=>{
        if(blocked){
          target.keywords.SHIELD.potency-=blocked;
          if(target.keywords.SHIELD.potency<=0)delete target.keywords.SHIELD;
        }
        this.setHealth(target,hpBefore-hpDamage);
        if(hpBefore>0&&target.hp===0){
          const id=({화상:'BURN',독:'POISON',출혈:'BLEED',부식:'CORROSION'} as Record<string,string>)[label];
          abra.killed(this,target,source===target&&id?this.getUnit(target.keywords[id]?.sourceId):source);
        }
        hpDamage=hpBefore-target.hp;
        this.note(`${source.name} → ${target.name}: [${label}] 피해량 ${damage} · 보호막 -${blocked} · 체력 -${hpDamage} (${hpBefore} → ${hpBefore-hpDamage}) · 초과 피해 ${overkill}`);
      });
      if(hpDamage>0)marian.hurt(this,target,label);
      return {blocked,hpDamage,overkill};
    }
    dealEffectDamage(source,target,amount,fx: any={}) {
      if(!target||target.hp<=0)return;
      if(target.cancelledTurn===this.turn&&source!==target&&source?.side===target.side&&fx.kind==='CARD_EFFECT')return;
      const base=Math.max(0,Math.floor(amount));
      const factors=expansion.damageFactors(this,source,target,undefined);
      const mitigation=fx.ignoreMitigation?0:.1*(this.kw(target,'VULNERABLE')-this.kw(target,'PROTECTION'))+noctua.exposed(this,target)-plants.mitigation(this,target)-factors.mitigation-abra.mitigation(this,target)-(target===this.boss&&reha.active(this)&&reha.controlled(this).length?.3:0);
      const mult=fx.exact?1:Math.max(0,1+mitigation+(this.xeniaDepletion(target)?0.30:0));
      const outgoing=fx.outgoing?Math.max(0,1+factors.outgoing+.1*(this.kw(source,'DAMAGE_UP')-this.kw(source,'DAMAGE_DOWN'))+plants.outgoing(this,source)):1;
      let damage=Math.max(0,Math.floor(base*mult*outgoing+1e-9));
      if(!fx.noShare&&source!==target)damage=expansion.splitDamage(this,source,target,damage);
      const label=fx.label??this.logContext??'효과 피해';
      const {blocked,hpDamage,overkill}=this.applyDamage(target,damage,label,source,fx.ignoreShield,fx.kind==='SHARED'&&lapucelle.spares(this,source,target));
      if(source!==target&&!['화상','출혈','독','부식','파열'].includes(label)&&fx.kind!=='KEYWORD')reha.damage(this,source,target,hpDamage);
      this.emit('EFFECT_DAMAGE',{ownerId:source.id,targetId:target.id,damage,blocked,hpDamage,overkill,label,kind:fx.kind??(source===target?'SELF_OR_KEYWORD':'EXTERNAL')});
      if(hpDamage>0)this.emit('HP_DAMAGED',{targetId:target.id,amount:hpDamage,source:'EFFECT'});
      if(target.hp===0)this.note(`✦ ${target.name} 전투 불능`);
    }
    executeEffectAction(fx,owner,target,extra: any={}) {
      const destinations=this.resolveEffectTargets(fx.target,owner,target,extra);
      for(const dst of destinations) {
        if(!dst||(dst.summon&&['SPEND_MANA','RESTORE_MANA','DRAW_CARDS','CREATE_CARD','DISCARD_CARDS','EXHAUST_CARD','TRANSFORM_CARD','MODIFY_CARD_POWER','MODIFY_CARD_COST'].includes(fx.action)))continue;
        const resource=fx.keyword?this.bossResource(dst,fx.keyword):undefined;
        switch(fx.action){
          case 'APPLY_KEYWORD':
            this.apply(dst,fx.keyword,{potency:fx.potency,count:fx.count,sourceId:owner.id});break;
          case 'MODIFY_KEYWORD':
            if(resource&&owner!==dst)break;
            this.modifyKeyword(dst,fx.keyword,{potency:fx.potency,count:fx.count,sourceId:owner.id});break;
          case 'REMOVE_KEYWORD':
            if(fx.keyword==='INCAPACITATED'){
              if(!expansion.lockedIncapacity(dst))expansion.endIncapacity(this,dst);
              break;
            }
            if(plants.isFlower(fx.keyword)||protectedKeyword(fx.keyword))break;
            if(resource){
              if(resource.min===0)this.setBossResource(fx.keyword,0);
              break;
            }
            this.auditEffect(owner,this.logContext??'외부 효과 제거',()=>{
              if(dst.keywords[fx.keyword]&&this.harmful.has(fx.keyword))city.grace(this,dst,owner.id);
              delete dst.keywords[keywordKey(fx.keyword,owner.id)];
              if(fx.keyword==='EVADE')dst.evadeSource=null;
            });
            break;
          case 'RESTORE_MANA': {
            if(dst.id==='boss'||dst.hp<=0)break;
            const before=dst.mana;
            const restored=this.restoreMana(dst,fx.value??0);if(restored)city.grace(this,dst,owner.id);
            this.note(`${this.logContext??owner.name} → ${dst.name}: 마력 +${restored} (${before} → ${dst.mana}/${dst.maxMana})`);
            this.emit('MANA_RESTORED',{ownerId:owner.id,targetId:dst.id,amount:restored});
            break;
          }
          case 'HEAL': {
            if(dst.hp<=0)break;
            const before=dst.hp;
            const healed=Math.min(Math.max(0,Math.floor(fx.value??0)),dst.maxHp-before);
            this.setHealth(dst,before+healed);if(healed)city.grace(this,dst,owner.id);
            this.note(`${this.logContext??owner.name} → ${dst.name}: 체력 +${healed} (${before} → ${dst.hp})`);
            this.emit('HEALED',{ownerId:owner.id,targetId:dst.id,amount:healed});
            break;
          }
          case 'DRAW_CARDS': {
            if(dst.id==='boss'||dst.hp<=0)break;
            const count=Math.max(0,Math.min(20,Math.floor(fx.value??1)));
            const before=dst.hand.length;
            this.draw(dst,count);
            this.note(`${dst.name}: 카드 ${dst.hand.length-before}장 드로우`);
            this.emit('CARDS_DRAWN',{ownerId:owner.id,targetId:dst.id,count:dst.hand.length-before});
            break;
          }
          case 'DISCARD_CARDS': {
            if(dst.id!=='boss'){
              if(fx.selection==='CHOOSE'&&!fx.cardUids?.length){
                const available=dst.hand.filter(c=>!dst.slots?.some(s=>s.cardUid===c.uid));
                if(available.length)this.pendingDiscards.push({ownerId:dst.id,remaining:Math.min(available.length,Math.max(0,Math.floor(fx.value??1)))});
              }else this.discardCards(dst,fx.value??1,fx.selection??'RANDOM',fx.cardUids??[]);
            }
            break;
          }
          case 'CREATE_CARD':{
            if(dst.id!=='boss'&&fx.card)this.createCard(dst,fx.card,{destination:fx.destination,recycleGenerated:fx.recycleGenerated});
            break;
          }
          case 'EXHAUST_CARD':{
            if(dst.id==='boss')break;
            const index=dst.hand.findIndex(c=>c.uid===(fx.cardUid??extra.cardUid));
            if(index>=0)(dst.exhaust??=[]).push(...dst.hand.splice(index,1));
            break;
          }
          case 'TRANSFORM_CARD':{
            if(dst.id==='boss'||!fx.card)break;
            const existing=dst.hand.find(c=>c.uid===(fx.cardUid??extra.cardUid));
            if(existing){const oldUid=existing.uid;Object.assign(existing,copy(fx.card),{uid:oldUid});}
            break;
          }
          case 'MODIFY_CARD_POWER':case 'MODIFY_CARD_COST':{
            if(dst.id==='boss')break;
            const existing=dst.hand.find(c=>c.uid===(fx.cardUid??extra.cardUid));
            if(existing){if(fx.action==='MODIFY_CARD_POWER')existing.power=Math.max(0,existing.power+(fx.value??0));
              else existing.costModifier=(existing.costModifier??0)+(fx.value??0);}
            break;
          }
          case 'SPEND_MANA': {
            const cost=Math.max(0,fx.value??0);
            if(dst.id!=='boss'&&dst.mana>=cost){
              const before=dst.mana;dst.mana-=cost;
              if(cost)this.note(`${this.logContext??owner.name} → ${dst.name}: 마력 -${cost} (${before} → ${dst.mana})`);
            }
            break;
          }
          case 'DEAL_DAMAGE':
            this.dealEffectDamage(owner,dst,fx.value??0,{...fx,kind:'CARD_EFFECT'});break;
          default:
            this.emit('INVALID_EFFECT_ACTION',{cardId:extra.cardId??null,action:fx.action});
            this.note(`알 수 없는 효과 명령: ${fx.action}`);
        }
      }
    }
    support(target:Combatant,provider:Combatant){
      city.grace(this,target,provider?.id);
    }
    private harmful=new Set('ATTACK_DOWN DEFENSE_DOWN POWER_DOWN DAMAGE_DOWN POISON BLEED BURN RUPTURE BIND CORROSION DISTRACTION VULNERABLE MANA_LEAK PARALYSIS INCAPACITATED LOCKDOWN MANA_BACKFLOW IDEAL'.split(' '));
    private effectSource?:string;
    runEffects(c,trigger,owner,target,extra: any={}) {
      if(!c?.effects)return;
      const prior=this.effectSource;this.effectSource=owner?.id;
      try{this.auditEffect(owner,`${c.name} · ${this.triggerLabel(trigger)}`,()=>this.executeCardEffects(c,trigger,owner,target,extra));}
      finally{this.effectSource=prior;}
    }
    private triggerLabel(trigger:EffectTrigger):string {
      const labels:Partial<Record<EffectTrigger,string>>={
        ON_BATTLE_START:'전투 시작',ON_TURN_START:'턴 시작',ON_TURN_END:'턴 종료',ON_USE:'사용 시',
        BEFORE_CLASH:'합 시작 전',ON_CLASH_START:'합 시작 시',ON_CLASH_WIN:'합 승리',ON_CLASH_LOSE:'합 패배',
        ON_CLASH_DRAW:'합 무승부',ON_ATTACK:'공격 시',BEFORE_ATTACK:'공격 전',ON_HIT_START:'타격 시작',
        BEFORE_DAMAGE:'피해 직전',ON_HIT:'적중 시',ON_ATTACKED:'공격받을 시',ON_HIT_TAKEN:'피격 시',
        ON_DAMAGED:'체력 피해 시',ON_ATTACK_END:'공격 종료',ON_KILL:'처치 시',
        BEFORE_EVADE:'회피 직전',ON_EVADE_SUCCESS:'회피 성공',ON_EVADE_FAIL:'회피 실패',
        BEFORE_COUNTER_HIT:'반격 피해 직전',AFTER_COUNTER:'반격 후',AFTER_EVADE:'회피 후',ON_UNILATERAL_ATTACK:'일방 공격'
      };
      return labels[trigger]??trigger;
    }
    private executeCardEffects(c:CardDefinition,trigger:EffectTrigger,owner:Combatant,target:Combatant,extra:any):void {
      if(!extra.passiveOnly){
        if(owner===this.boss)this.encounter.onEffect?.(this,c,trigger,target,extra);
        else{
          city.effect(this,owner,c,trigger,target,extra);
          expansion.onHeroEffect(this,owner,c,trigger,target,extra);
          marian.heroEffect(this,owner,c,trigger,target);
          if(!(expansion.sealed(owner)&&(c.randomCast||c.id==='zeta-breath')))
            heroRules.get(owner.id)?.onEffect?.(this,owner,c,trigger,target,extra);
        }
      }
      const effects=c.effects.map((fx,index)=>({fx,index}))
        .filter(({fx})=>fx.trigger===trigger && (!fx.hitNumbers || fx.hitNumbers.includes((extra.hitIndex??0)+1)) && (!extra.passiveOnly || fx.scope==='OWNED') && (extra.passiveOnly || fx.scope!=='OWNED'))
        .sort((a,b)=>(b.fx.priority??0)-(a.fx.priority??0)||a.index-b.index);
      if(!effects.length)return;
      if(this.effectDepth>=16 || this.effectBudget>=500){
        this.emit('EFFECT_LIMIT',{trigger,cardId:c.id});
        this.note('연쇄 효과 실행 제한에 도달해 추가 발동을 중단했습니다.');
        return;
      }
      this.effectDepth++;
      try {
        for(const {fx} of effects){
          if(this.effectBudget>=500){this.emit('EFFECT_LIMIT',{trigger,cardId:c.id});break;}
          if(!this.effectConditionsMet(fx.conditions,owner,target,extra))continue;
          this.effectBudget++;
          this.emit('EFFECT_TRIGGERED',{trigger,cardId:c.id,ownerId:owner.id});
          this.note(`${owner.name}: [${c.name}] ${this.triggerLabel(trigger)} 효과 실행`);
          const actions=fx.actions??[fx];
          for(const action of actions){
            this.executeEffectAction({...fx,...action},owner,target,{...extra,cardId:c.id});
          }
        }
      } finally {this.effectDepth--;}
    }
    activate(c,owner,target,scheduledCounter=false,slotSpeed=0){
      ts.captureUse(this,owner,c,slotSpeed);
      noctua.use(this,owner,c,slotSpeed);
      montre.use(this,owner,c);
      this.note(`${owner.name}: [${c.name}] 사용 · 대상 ${target?.name??'없음'}`);
      this.emit('CARD_USED',{ownerId:owner.id,cardId:c.id,targetId:target?.id??null});
      this.runEffects(c,'ON_USE',owner,target);
      if(expansion.incapacitated(owner))return 0;
      this.passive(owner,'ON_USE',target);
      if(expansion.incapacitated(owner))return 0;
      const power=this.finalPower(owner,c,0,target);
      if(c.type==='GUARD'){
        this.apply(owner,'SHIELD',{potency:power});
        if(c.reactiveGuard){
          c.reactionSpent=false;
          (owner.guardReactions??=[]).push(c);
        }
      }
      if(c.type==='EVADE'){
        const prev=this.kw(owner,'EVADE');
        if(xenia.isEvasion(owner,c)){
          owner.keywords.EVADE={potency:power,count:null};
          owner.evadeSource={card:c,ownerId:owner.id};
        }else{
          this.apply(owner,'EVADE',{potency:power});
          if(power>=prev)owner.evadeSource={card:c,ownerId:owner.id};
        }
      }
      if(['GUARD','EVADE','COUNTER','SPECIAL'].includes(c.type)&&c.id!=='union-tiny'&&c.id!=='union-growing')this.triggerUseStatuses(owner);
      if(c.type==='COUNTER'&&!scheduledCounter){
        owner.counter={card:c,remaining:1,oneTimePower:this.oneTimePower(owner,c)};
        this.note(`${owner.name}: 반격 대기 (카드당 1회)`);
      }
      this.recordPlayingCard(owner,target,c,power,'CARD_READY');
      return power;
    }
    /** `held` leaves out what only arrived after this card had been played. */
    consumePowerStatuses(unit:Combatant,c:CardDefinition,held=['PARALYSIS','FOCUS','DISTRACTION']):void {
      if(c.type==='SPECIAL')return;
      if(held.includes('PARALYSIS')&&this.kw(unit,'PARALYSIS')>0)this.modifyKeyword(unit,'PARALYSIS',{potency:-1});
      for(const id of ['FOCUS','DISTRACTION'])if(held.includes(id))delete unit.keywords[id];
    }
    evade(owner:Combatant,incomingPower:number,attacker?:Combatant){
      const source=owner.evadeSource?.card;
      const dynamic=source&&heroRules.get(owner.id)?.dynamicEvade?.(source);
      if(city.key(source)==="dodge"||source?.id==="reha-trick")owner.keywords.EVADE={potency:this.finalPower(owner,source,0,attacker),count:null};
      if(dynamic)owner.keywords.EVADE={potency:this.finalPower(owner,source),count:null};
      if(!this.kw(owner,'EVADE')&&!dynamic&&!xenia.isEvasion(owner,source))return false;
      const extra={attacker,incomingPower,evadePower:this.kw(owner,'EVADE'),evadeSource:owner.evadeSource};
      this.runEffects(source,'BEFORE_EVADE',owner,attacker??owner,extra);
      this.passive(owner,'BEFORE_EVADE',attacker??owner,extra);
      const ownPower=this.kw(owner,'EVADE');
      if(source)this.recordPlayingCard(owner,attacker,source,ownPower,'EVADE_READY');
      if(ownPower>=incomingPower){
        this.note(`${owner.name}: 회피 성공 (${ownPower} ≥ ${incomingPower})`);
        this.emit('EVADE_SUCCESS',{ownerId:owner.id,incomingPower,evadePower:ownPower});
        this.runEffects(source,'ON_EVADE_SUCCESS',owner,owner,extra);
        this.passive(owner,'ON_EVADE_SUCCESS',owner);
        return true;
      }
      this.note(`${owner.name}: 회피 실패 (${ownPower} < ${incomingPower}) → 회피 소멸`);
      this.emit('EVADE_FAIL',{ownerId:owner.id,incomingPower,evadePower:ownPower});
      delete owner.keywords.EVADE;owner.evadeSource=null;
      this.recordPlayback('STATE_CHANGE');
      this.runEffects(source,'ON_EVADE_FAIL',owner,owner,extra);
      this.passive(owner,'ON_EVADE_FAIL',owner);
      return false;
    }
    triggerUseStatuses(unit:Combatant):boolean {
      if(unit.hp<=0)return false;
      const bleeding=this.kw(unit,'BLEED');
      if(bleeding){
        const excessive=this.kw(unit,noctua.HEM)>0;
        this.dealEffectDamage(unit,unit,bleeding,{ignoreMitigation:true,kind:'KEYWORD',label:'출혈'});
        // Hemorrhage returns the spent count, so the last stack is never removed in between.
        this.modifyKeyword(unit,'BLEED',excessive&&unit.hp>0?{potency:1}:{count:-1});
        noctua.bled(this,unit,excessive);
      }
      this.growPoison(unit);
      return unit.hp>0;
    }
    growPoison(unit:Combatant):void {
      const instance=unit.keywords.POISON;
      if(!instance||instance.count===null||instance.count<=0)return;
      const sum=instance.potency+instance.count;
      const chance=Math.min(50,sum)/100;
      if(this.rng()<chance){
        const growth=Math.min(5,Math.floor(sum/10)+1);
        instance.potency=boundedKeyword(instance.potency+growth);
        instance.count=boundedKeyword(instance.count+growth);
        this.emit('POISON_GREW',{ownerId:unit.id,growth});
      }
    }
    splitPower(power:number,hits:number):number[]{
      const n=clamp(Math.trunc(hits),1,20),p=Math.max(0,Math.floor(power));
      const base=Math.floor(p/n),rem=p%n;
      return Array.from({length:n},(_,i)=>base+(i>=n-rem?1:0));
    }
    // Per-hit bleeding is resolved immediately before the hit, but that hit
    // still executes even if bleeding kills its attacker. Later hits stop.
    dealAttackSequence(attacker:Combatant,target:Combatant,c:CardDefinition,options:AttackOptions={}):boolean {
      if(reha.active(this)&&target?.side===attacker.side&&c.type!=='AREA_ATTACK')return false;
      const area=c.type==='AREA_ATTACK';
      const targets=area?this.attackTargets(attacker):[target];
      if(!area&&next.sniping(this,target)&&attacker.side!==target.side)return false;
      if(attacker.hp<=0||expansion.incapacitated(attacker)||!targets.length||(!area&&!(target?.hp>0)))return false;
      const primary=target?.hp>0&&targets.includes(target)?target:targets[0];
      // The card has already been used and any clash resolved. Only its attack can fail here.
      if(!ts.attackGate(this,attacker,c))return false;
      const hits=c.type==='MULTI_ATTACK'&&!(c.randomCast&&expansion.sealed(attacker))?this.cardHitCount(attacker,c):1;
      const attackUse=options.attackUse??{manaRecovered:0};
      this.runEffects(c,'ON_ATTACK',attacker,primary,{attacker,attackUse});
      this.runEffects(c,'BEFORE_ATTACK',attacker,primary,{attacker,attackUse});
      if(attacker.hp<=0||expansion.incapacitated(attacker)||!targets.some(unit=>unit.hp>0))return false;
      if(!options.clashed)this.runEffects(c,'ON_UNILATERAL_ATTACK',attacker,primary,{attacker,attackUse});
      const powerParts=this.powerBreakdown(attacker,c,attackUse.powerBonus,primary,undefined,options.oneTimePower);
      const totalPower=options.forcedPower??powerParts.total;
      const label=options.isCounter?'반격':options.additional?'패시브 추가 공격':T[c.type]??c.type;
      if(options.forcedPower===undefined)this.describePower(attacker,c,powerParts,label);
      else this.note(`${attacker.name} [${c.name}] ${label} · 기본 피해 ${c.power} → 유효 위력 ${totalPower}`);
      if(hits>1)this.note(`${attacker.name} [${c.name}] 총 위력 ${totalPower} · 타수 ${hits}`);
      this.recordPlayingCard(attacker,primary,c,totalPower,options.isCounter?'COUNTER_READY':options.additional?'ADDITIONAL_READY':'ATTACK_READY');
      if(area){
        if(city.key(c)==='rain'&&targets.includes(primary))targets.unshift(...targets.splice(targets.indexOf(primary),1))
        const hitPower=totalPower;
        if(!options.isCounter)this.triggerUseStatuses(attacker);
        const resolvedDespiteBleeding=attacker.hp<=0;
        for(const unit of targets){
          if(expansion.incapacitated(attacker)||(attacker.hp<=0&&!resolvedDespiteBleeding))break;
          this.performHit(attacker,unit,c,{...options,hitPower,hitCount:1,allowDeadAttacker:true,attackUse});
          this.recordPlayback('HIT_COMPLETE');
        }
        if(!expansion.incapacitated(attacker))this.runEffects(c,'ON_ATTACK_END',attacker,primary,{attacker});
        this.recordPlayingCard(attacker,primary,c,totalPower,'ATTACK_FINISHED');
        return true;
      }
      const distributed=this.splitPower(totalPower,hits);
      for(let i=0;i<distributed.length;i++){
        if(attacker.hp<=0||target.hp<=0||expansion.incapacitated(attacker)){
          this.note(`${attacker.name} [${c.name}] 잔여 ${distributed.length-i}타 취소 · ${attacker.hp<=0?'공격자 사망':target.hp<=0?'대상 사망':'행동 불능'}`);
          break;
        }
        if(reha.active(this)&&(attacker.side===target.side||attacker.cancelledTurn===this.turn||this.boss.curtain)){
          this.note(c.name+' · 진영 변경 또는 커튼콜로 잔여 '+(distributed.length-i)+'타 취소')
          break
        }
        if(!ts.hitGate(this,attacker,c,i+1))break;
        if(!options.isCounter)this.triggerUseStatuses(attacker);
        // The attacker may die to bleeding; this hit must still resolve.
        this.performHit(attacker,target,c,{...options,hitIndex:i,hitCount:hits,hitPower:distributed[i],allowDeadAttacker:true,attackUse});
        this.recordPlayback('HIT_COMPLETE');
      }
      if(!expansion.incapacitated(attacker))this.runEffects(c,'ON_ATTACK_END',attacker,target,{attacker});
      this.recordPlayingCard(attacker,target,c,totalPower,'ATTACK_FINISHED');
      return true;
    }
    reactionCards(unit) {
      const sources=[unit.evadeSource?.card].filter(Boolean);
      const guards=unit.guardReactions??[];
      const distinct=sources.filter((card,i)=>sources.findIndex(c=>c.id===card.id)===i);
      return [...guards,...distinct];
    }
    private activateCounter(entry:ScheduledCounter,target:Combatant):boolean {
      const {owner,slot,card}=entry;
      if(owner.hp<=0||owner.cancelledTurn===this.turn||expansion.incapacitated(owner))return false;
      if(slot){
        const current=this.cardForSlot(slot);
        if(current?.uid!==card.uid||current?.type!=='COUNTER'||expansion.canUse(this,owner,current))return false;
      }
      if(entry.oneTimePower!==undefined)return true;
      if(slot&&!this.consumeAction(slot))return false;
      this.activate(card,owner,target,true);
      entry.oneTimePower=this.oneTimePower(owner,card);
      this.note(`${owner.name}: [${card.name}] 반격 준비 · 사용 시 일회성 위력 보정 ${entry.oneTimePower}`);
      this.consumePowerStatuses(owner,card);
      return owner.hp>0&&!expansion.incapacitated(owner);
    }
    private clearCounter(entry:ScheduledCounter):void {
      entry.claimed=true;
      if(entry.intent&&entry.claimed){
        entry.owner.intents=entry.owner.intents.filter(i=>i!==entry.intent);
      }
      if(!entry.slot)return;
      if(entry.oneTimePower!==undefined)this.finishConsumed(entry.slot);
      this.unassign(entry.slot.id);
      if(entry.oneTimePower!==undefined)this.note(`${entry.owner.name}: [${entry.card.name}] 처리 완료 · 슬롯 배정과 합 연결 제거`);
    }
    private claimCounters(owner:Combatant,attacker:Combatant,isCounter=false):ScheduledCounter[] {
      if(isCounter||attacker.hp<=0||owner.hp<=0||expansion.incapacitated(owner))return [];
      const ready=this.counterPlan.filter(entry=>entry.owner===owner&&!entry.claimed);
      const manual=owner.counter;
      if(manual?.remaining){
        owner.counter=null;
        ready.push({owner,card:manual.card,speed:0,oneTimePower:manual.oneTimePower??0,claimed:false});
      }
      for(const entry of ready)entry.claimed=true;
      return ready.filter(entry=>{
        if(this.activateCounter(entry,attacker))return true;
        this.clearCounter(entry);
        return false;
      });
    }
    private resolveCounters(entries:ScheduledCounter[],attacker:Combatant,additional?:boolean):void {
      for(const entry of entries){
        const {owner,card}=entry;
        try {
          if(owner.hp<=0||expansion.incapacitated(owner)||attacker.hp<=0)continue;
          this.note(`${owner.name}: 반격 발동 → ${attacker.name}`);
          this.emit('COUNTER_TRIGGERED',{ownerId:owner.id,attackerId:attacker.id,cardId:card.id});
          if(this.dealAttack(owner,attacker,card,{isCounter:true,oneTimePower:entry.oneTimePower,additional}))
            this.runEffects(card,'AFTER_COUNTER',owner,attacker,{attacker,additional});
        } finally {
          this.clearCounter(entry);
        }
      }
    }
    dealAttack(attacker:Combatant,target:Combatant,c:CardDefinition,options:AttackOptions={}):boolean {
      try{return this.dealAttackSequence(attacker,target,c,options);}
      finally{
        if(attacker.firing===c)next.finish(this,attacker,c);
        montre.answer(this,attacker);
      }
    }
    executeAdditionalAttack(owner:Combatant,target:Combatant,card:CardDefinition,cost?:number):boolean {
      const attackCard=copy(card);
      if(cost!==undefined&&this.playbackFrames)this.additionalCardCosts.set(attackCard,cost);
      const executed=this.dealAttack(owner,target,attackCard,{additional:true});
      if(executed)this.recordUse(owner,card,false);
      return executed;
    }
    performHit(attacker:Combatant,target:Combatant,c:CardDefinition,options:HitOptions={}) {
      if((attacker.hp<=0&&!options.allowDeadAttacker)||target.hp<=0||expansion.incapacitated(attacker))return;
      if(next.sniping(this,target)&&attacker.side!==target.side)return;
      if(montre.attacked(this,attacker,target,c,options.isCounter)){
        expansion.onMiss(this,attacker);
        this.note(`${target.name}: ^딸깍회피^ · ${attacker.name}의 [${c.name}] ${(options.hitIndex??0)+1}번째 타격 무효화`);
        this.emit('HIT_NEGATED',{targetId:target.id,cardId:c.id,hitIndex:options.hitIndex??0,source:'MONTRE'});
        return;
      }
      // Attacks that get no answer: a sniper's shot, or one released from stopped time.
      const sniper=next.sniping(this,attacker)||options.unanswered;
      const wasMarked=expansion.marked(this,target);
      const wasSourceMarked=expansion.marked(this,attacker);
      const markObsession=this.kwRawActive(target,'UNION_OBSESSION')>0;
      // ON_USE and clash effects have already fired. Recalculate live power
      // immediately before the damage step, per the agreed combat rule.
      // A multi-attack's distributed total is computed once after clash.
      const hitIndex=options.hitIndex??0;
      if(reha.active(this)&&(attacker.side===target.side||attacker.cancelledTurn===this.turn||this.boss.curtain))return;
      const hitStart={attacker,hitIndex,hitPowerBonus:0,attackUse:options.attackUse};
      this.note(`${attacker.name} → ${target.name} · [${c.name}] ${hitIndex+1}/${options.hitCount??1}타`);
      this.emit('HIT_START',{attackerId:attacker.id,targetId:target.id,cardId:c.id,hitIndex});
      this.runEffects(c,'ON_HIT_START',attacker,target,hitStart);
      if(expansion.incapacitated(attacker))return;
      const livePower=()=>options.forcedPower??this.finalPower(attacker,c,options.attackUse?.powerBonus,target,undefined,options.oneTimePower);
      const power=Math.max(0,(options.hitPower??livePower())+hitStart.hitPowerBonus);
      this.note(`${attacker.name} → ${target.name} · 도달 위력 ${power}`);
      this.emit('ATTACK_INCOMING',{attackerId:attacker.id,targetId:target.id,cardId:c.id,hitIndex,power});
      this.recordPlayingCard(attacker,target,c,power,'ATTACK_POWER',true);
      if(sniper)this.note((options.unanswered?'정지된 시간의 공격':'저격 자세')+' · 수비 카드 미발동');
      const counters=sniper?[]:this.claimCounters(target,attacker,options.isCounter);
      const reactions=[...(sniper?[]:this.reactionCards(target)),...counters.map(entry=>entry.card)];
      const retaliate=()=>this.resolveCounters(counters,attacker,options.additional);
      if(target.hp<=0){retaliate();return;}
      // The target is about to be attacked; pre-hit reactions may change state.
      for(const reaction of reactions)this.runEffects(reaction,'ON_ATTACKED',target,attacker,{attacker});
      if(expansion.incapacitated(attacker)){retaliate();return;}
      if(!sniper&&this.evade(target,power,attacker)){
        expansion.onMiss(this,attacker);
        this.note(`${attacker.name}의 [${c.name}] 공격 무효화`);
        this.emit('ATTACK_EVADED',{attackerId:attacker.id,targetId:target.id,cardId:c.id});
        this.runEffects(target.evadeSource?.card,'AFTER_EVADE',target,attacker,{attacker,additional:options.additional});
        retaliate();
        return;
      }
      if(abra.blocked(this,attacker,target,c)){
        this.emit('HIT_NEGATED',{targetId:target.id,cardId:c.id,source:'FLIGHT'});retaliate();return;
      }
      if(attacker.side!==target.side&&!expansion.sealed(target)&&this.auditEffect(target,'천운',()=>xenia.negate(this,target,power,attacker,c))){
        expansion.onMiss(this,attacker);
        this.note(`${target.name}: 천운으로 공격 무효화`);
        this.emit('HIT_NEGATED',{targetId:target.id,cardId:c.id,hitIndex:options.hitIndex??0,source:xenia.LUCK});
        retaliate();
        return;
      }
      if(this.kw(target,'BLESSING')>0){
        expansion.onMiss(this,attacker);
        this.modifyKeyword(target,'BLESSING',{potency:-1});
        this.note(`${target.name}: 가호로 ${hitIndex+1}번째 타격 완전 무효`);
        this.emit('HIT_NEGATED',{targetId:target.id,cardId:c.id,hitIndex:options.hitIndex??0});
        retaliate();
        return;
      }
      this.runEffects(c,'BEFORE_DAMAGE',attacker,target,{attacker});
      for(const entry of counters)this.runEffects(entry.card,'BEFORE_COUNTER_HIT',target,attacker,{attacker});
      if(expansion.incapacitated(attacker)){retaliate();return;}
      // Re-evaluate after BEFORE_DAMAGE effects so they can influence power.
      const damagePower=options.hitCount===1?Math.max(0,livePower()+hitStart.hitPowerBonus):power;
      this.recordPlayingCard(attacker,target,c,damagePower,'ATTACK_POWER');
      const bonus=attacker===this.boss?this.encounter.cardModifiers?.(this,c):undefined;
      const factors=expansion.damageFactors(this,attacker,target,c,options.attackUse);
      const damageUp=this.kw(attacker,'DAMAGE_UP'),damageDown=c.id==='reaper-final'||(attacker.id==='pavel'&&!expansion.sealed(attacker))?0:this.kw(attacker,'DAMAGE_DOWN');
      const protection=city.key(c)==='redRoom'||c.id==='reaper-final'||ts.ignoresProtection(c)||montre.ignoresProtection(c)||lapucelle.isSever(c)?0:this.kw(target,'PROTECTION'),vulnerable=this.kw(target,'VULNERABLE');
      const flowerOutgoing=plants.outgoing(this,attacker),flowerMitigation=plants.mitigation(this,target);
      const bleed=attacker.id==='skadi'?target.keywords.BLEED:null;
      const imbalance=bleed?Math.sign(bleed.potency-bleed.count):0;
      const sniperBonus=attacker.id==='skadi'?(.1*Number(!!imbalance)+.1*Number(this.kw(target,'SKADI_MARK')>0)):0;
      if(abra.active(this)){
        if(attacker===this.boss&&this.kw(target,'IDEAL'))this.note(target.name+' 이상향 · 피해량 +'+2*this.kw(target,'IDEAL')+'%');
        if(abra.mitigation(this,target))this.note('하피 공주 · 피해량 -50%');
      }
      const heroDamage=city.damage(this,attacker,target,c,options)+abra.damage(this,attacker,target,c)+noctua.damage(this,attacker,target,c)+montre.damage(this,attacker,c)+lapucelle.damage(attacker,target)+sniperBonus+(heroRules.get(attacker.id)?.cardDamage?.(this,attacker,c)??0);
      const extraOutgoing=(bonus?.damage??0)+(options.attackUse?.damageBonus??0)+heroDamage;
      const outgoing=Math.max(0,1+factors.outgoing+0.1*(damageUp-damageDown)+(bonus?.damage??0)+flowerOutgoing
        +(options.attackUse?.damageBonus??0)+heroDamage);
      let critical=false;
      const breath=this.kw(attacker,'BREATH');
      if(noctua.surelyCritical(attacker,c)||lapucelle.isSever(c))critical=true;
      else if(breath>0 && c.type!=='GUARD'&&c.type!=='EVADE' && !(this as any).testingAdvice && this.rng()<Math.min(1,breath*0.05)){
        critical=true;this.modifyKeyword(attacker,'BREATH',{count:-1});
      }
      const criticalRate=1.2+noctua.criticalBonus(this,attacker,target);
      const multiplier=Math.max(0,1+noctua.received(this,attacker,target)+(attacker===this.boss&&this.kw(target,'STAGE')?.1:0)+0.05*this.kw(target,"GRUDGE")+0.1*(vulnerable-protection)-flowerMitigation-factors.mitigation-abra.mitigation(this,target)-(target===this.boss&&reha.active(this)&&reha.controlled(this).length?.3:0)+(this.xeniaDepletion(target)?0.30:0));
      const damage=Math.max(0,Math.floor((damagePower+factors.flat)*outgoing*(critical?criticalRate:1)*multiplier+1e-9));
      const received=expansion.splitDamage(this,attacker,target,damage);
      if(damagePower!==power)this.note(`${attacker.name} [${c.name}] 피해 직전 위력 ${power} → ${damagePower}`);
      if(damageUp||damageDown||protection||vulnerable||extraOutgoing||factors.outgoing||factors.mitigation||flowerOutgoing||flowerMitigation)
        this.note(`피해 보정 · 가하는 쪽 ${attacker.name}: 피해량 증가 ${damageUp}, 감소 ${damageDown}, 카드·고유 ${((extraOutgoing+factors.outgoing+flowerOutgoing)*100).toFixed(1)}% · 받는 쪽 ${target.name}: 보호 ${protection}, 취약 ${vulnerable}, 고유 경감 ${((factors.mitigation+flowerMitigation)*100).toFixed(1)}%`);
      this.note(`${attacker.name} [${c.name}] 실제 공격 위력 ${damagePower} · 관찰 추가 ${factors.flat} · 가하는 배율 ${outgoing.toFixed(2)} · 받는 배율 ${multiplier.toFixed(2)} · 치명타 ${critical?'발동 ×'+criticalRate.toFixed(1):'없음'} · 최종 피해량 ${damage}`);
      const {blocked,hpDamage,overkill}=this.applyDamage(target,received,c.name,attacker,lapucelle.isSever(c),lapucelle.spares(this,attacker,target));
      abra.hit(this,attacker,target);
      const defeatedByHit=target.hp===0;
      const burnAtHit=this.kw(target,'BURN');
      if(reha.active(this)&&attacker.side==='ENEMY'&&this.allies.includes(attacker)&&target.side==='ALLY'&&!target.summon&&target.mindHits<2){
        target.mindHits++;reha.hypnosis(this,target,1);this.note('심리적 지배 · '+target.name+' '+target.mindHits+'/2')
      }
      reha.damage(this,attacker,target,hpDamage);
      this.emit('HIT',{attackerId:attacker.id,targetId:target.id,cardId:c.id,hitIndex:options.hitIndex??0,damage,received,blocked,hpDamage,overkill,critical,power:damagePower});
      if(this.kw(target,'RUPTURE')>0){
        const n=this.kw(target,'RUPTURE');
        this.dealEffectDamage(attacker,target,n,{ignoreMitigation:true,noShare:true,kind:'KEYWORD',label:'파열'});
        this.modifyKeyword(target,'RUPTURE',{count:-1});
      }
      if(hpDamage>0 && attacker.hp>0 && this.kw(attacker,'LIFESTEAL')>0){
        const before=attacker.hp;
        const healed=Math.min(attacker.maxHp-attacker.hp,Math.floor(hpDamage*this.kw(attacker,'LIFESTEAL')/10));
        if(healed>0){this.setHealth(attacker,attacker.hp+healed);this.note(`${attacker.name} [흡혈]: 실제 체력 피해 ${hpDamage} · 체력 ${before} → ${attacker.hp}`);this.emit('LIFESTEAL_HEALED',{ownerId:attacker.id,amount:healed});}
      }
      // ON_HIT occurs AFTER the current hit's damage. Newly applied
      // vulnerability affects only subsequent damage instances.
      const extra={attacker,hpDamage,blocked,damage,defeatedByHit,burnAtHit,hitIndex,damagePower,critical,attackUse:options.attackUse};
      if(target.id==='reaper')target.hitsTaken=(target.hitsTaken??0)+1;
      this.runEffects(c,'ON_HIT',attacker,target,extra);
      if(imbalance&&target.hp>0){
        this.note('대칭 강박: 출혈 불일치 · 피해량 +10% · '+(imbalance>0?'횟수':'위력')+' 1 추가');
        this.apply(target,'BLEED',imbalance>0?{count:1}:{potency:1});
      }
      if(attacker.id==='xenia'&&!expansion.sealed(attacker))this.auditEffect(attacker,'청염',()=>xenia.onAttackHit(this,attacker,target,c));
      this.passive(attacker,'ON_HIT',target,extra);
      for(const reaction of [...(sniper?[]:this.reactionCards(target)),...counters.map(entry=>entry.card)])this.runEffects(reaction,'ON_HIT_TAKEN',target,attacker,extra);
      if(hpDamage>0){
        this.emit('HP_DAMAGED',{targetId:target.id,amount:hpDamage});
        for(const reaction of [...(sniper?[]:this.reactionCards(target)),...counters.map(entry=>entry.card)])this.runEffects(reaction,'ON_DAMAGED',target,attacker,extra);
      }
      this.runEffects(c,'AFTER_DAMAGE',attacker,target,extra);
      if(target.hp<=0)this.runEffects(c,'ON_KILL',attacker,target,extra);
      if(target.hp<=0)this.note(`✦ ${target.name} 전투 불능`);
      city.react(this,attacker,target);
      plants.onHit(this,attacker,target);
      if(!sniper)for(const guard of target.guardReactions??[])expansion.onGuardHit(this,target,attacker,guard);
      expansion.onHit(this,attacker,target,c,wasMarked,wasSourceMarked,{...options,markObsession});
      retaliate();
    }
    finishConsumed(slot:any) {
      const hero=this.getUnit(slot.ownerId),c=slot._executingCard;
      if(!hero||!c)return;
      const idx=hero.hand.findIndex(x=>x.uid===c.uid);
      if(idx>=0){hero.hand.splice(idx,1);this.moveUsedCard(hero,c);}
      delete slot._executingCard;next.finish(this,hero,c);
    }
    resolveLinked(allySlot,intent,counterArmed=false){
      const hero=this.getUnit(allySlot.ownerId),c=this.cardForSlot(allySlot),boss=this.intentOwner(intent);
      if(!hero||!c||hero.hp<=0||intent.card.unclashable)return this.resolveBoss(intent);
      if(!boss||boss.hp<=0||expansion.incapacitated(boss))return this.resolveAlly(allySlot);
      this.note(`▸ SPD ${Math.max(allySlot.speed,intent.speed)}: ${hero.name} [${c.name}] ↔ ${boss.name} [${intent.card.name}] 연결`);
      // The linked action runs at higher speed, even when ally slot itself is slower.
      const paidMana=hero.summon?0:allySlot._paidMana??this.manaCost(hero,c);
      c.wardIntercept=expansion.interceptsWard(this,hero,intent)?intent.targetId:undefined;
      if(intent.targetId!==hero.id)this.note(`${hero.name}: ${this.getUnit(intent.targetId)?.name??'아군'} 대상 공격 가로채기${c.wardIntercept?' · [호위]':' '}`);
      if(city.key(c)==='leap')c.leapBonus=Math.min(.4,Math.max(0,allySlot.speed-intent.speed)*.05)
      if(!counterArmed)this.activate(c,hero,boss,false,allySlot.speed);
      if(expansion.incapacitated(hero))return this.resolveBoss(intent);
      if(boss===this.boss&&isAttack(c.type))abra.lockClash(this,intent.card,hero);
      this.activate(intent.card,boss,hero,false,intent.speed);
      // Both cards are used whatever the result. Paralysis inflicted by the result itself waits for the next card.
      let heroHeld:string[]=[],bossHeld:string[]=[];
      const checkHeld=()=>{
        heroHeld=['FOCUS','DISTRACTION'];
        if(this.kw(hero,'PARALYSIS')>0)heroHeld.push('PARALYSIS');
        bossHeld=['PARALYSIS','FOCUS','DISTRACTION'].filter(id=>this.kw(boss,id)>0);
      };
      if(isAttack(c.type)){
        const attackUse:AttackUse={manaRecovered:0,clashTargetId:boss.id};
        const enemyUse:AttackUse={manaRecovered:0,clashTargetId:hero.id};
        const allyContext={powerBonus:0,cardUid:c.uid,attackUse,ownSpeed:allySlot.speed,foeSpeed:intent.speed};
        const enemyContext={powerBonus:0,cardUid:intent.card.uid,ownSpeed:intent.speed,foeSpeed:allySlot.speed};
        this.runEffects(c,'BEFORE_CLASH',hero,boss,allyContext);
        this.runEffects(intent.card,'BEFORE_CLASH',boss,hero,enemyContext);
        this.passive(hero,'BEFORE_CLASH',boss,allyContext);
        this.passive(boss,'BEFORE_CLASH',hero,enemyContext);
        if(allyContext.powerBonus)this.clashPower.set(c,allyContext.powerBonus);
        if(enemyContext.powerBonus)this.clashPower.set(intent.card,enemyContext.powerBonus);
        this.runEffects(c,'ON_CLASH_START',hero,boss);
        this.runEffects(intent.card,'ON_CLASH_START',boss,hero);
        // After clash-start effects, recompute for clash.
        if(boss.id==='quixote'){
          const bonus=city.before(this,boss,intent.card,this.finalPower(hero,c,0,boss),this.finalPower(boss,intent.card,0,hero),true)
          this.clashPower.set(intent.card,enemyContext.powerBonus+bonus)
        }
        const enemyPower=this.powerBreakdown(boss,intent.card,0,hero);
        if(hero.id==='quixote'){
          const bonus=city.before(this,hero,c,enemyPower.total,this.finalPower(hero,c,0,boss,intent),true);
          this.clashPower.set(c,allyContext.powerBonus+bonus);
        }
        const allyPower=this.powerBreakdown(hero,c,0,boss,intent);
        this.describePower(hero,c,allyPower,'합 판정');
        this.describePower(boss,intent.card,enemyPower,'합 판정');
        const a=allyPower.total,b=enemyPower.total;
        checkHeld();
        this.note(`⚔ 합 판정 ${hero.name} ${a} : ${b} ${boss.name}`);
        this.emit('CLASH',{enemyId:boss.id,allyId:hero.id,allyPower:a,bossPower:b,allyCardId:c.id,bossCardId:intent.card.id,result:a>b?'WIN':a<b?'LOSE':'DRAW'},
          this.playbackFrames?{allyPlaybackCard:this.playbackCardId(c),bossPlaybackCard:this.playbackCardId(intent.card)}:{});
        city.clash(this,hero,c,a,b,attackUse);
        if(reha.active(this))city.clash(this,boss,intent.card,b,a,enemyUse);
        if(a>b){
          this.note('합 승리! '+boss.name+'의 공격 취소');
          this.runEffects(c,'ON_CLASH_WIN',hero,boss,allyContext);
          this.passive(hero,'ON_CLASH_WIN',boss);montre.won(this,hero,boss);marian.won(this,hero,boss);
          this.runEffects(intent.card,'ON_CLASH_LOSE',boss,hero);
          attackUse.powerBonus=(attackUse.powerBonus??0)+expansion.cardPower(this,hero,c,boss,intent)-expansion.cardPower(this,hero,c,boss);
          this.dealAttack(hero,boss,c,{clashed:true,attackUse});
        }else if(a<b){
          this.note('합 패배! 아군의 공격 취소');
          this.runEffects(c,'ON_CLASH_LOSE',hero,boss);
          this.passive(hero,'ON_CLASH_LOSE',boss);
          this.runEffects(intent.card,'ON_CLASH_WIN',boss,hero,{paidMana,attackUse:enemyUse,ownSpeed:intent.speed,foeSpeed:allySlot.speed});
          montre.won(this,boss,hero);
          this.dealAttack(boss,hero,intent.card,{clashed:true,attackUse:enemyUse});
        }else{
          this.note('합 무승부! 양쪽 공격 모두 취소');
          this.runEffects(c,'ON_CLASH_DRAW',hero,boss);
          this.passive(hero,'ON_CLASH_DRAW',boss);
          this.runEffects(intent.card,'ON_CLASH_DRAW',boss,hero);
        }
      } else {
        // Guard/Evade/Counter are activated immediately at clash time.
        checkHeld();
        this.dealAttack(boss,hero,intent.card);
      }
      if(c.id!=='veronica-support')delete c.wardIntercept;
      this.clashPower.delete(c);
      abra.clashBonus.delete(intent.card);
      this.clashPower.delete(intent.card);
      this.consumePowerStatuses(boss,intent.card,bossHeld);
      if(!counterArmed)this.consumePowerStatuses(hero,c,heroHeld);
    }
    resolveAlly(slot){
      const owner=this.getUnit(slot.ownerId),c=this.cardForSlot(slot);
      if(!owner||owner.hp<=0||!c||this.boss.hp<=0)return;
      this.note(`▸ SPD ${slot.speed}: ${owner.name}의 독립 행동`);
      delete c.wardIntercept;
      const victim=this.getUnit(slot.targetId??'boss');
      if((!victim||victim.hp<=0)&&isAttack(c.type)&&c.type!=='AREA_ATTACK'){this.note('대상 사망 · 공격 취소');return;}
      if(city.key(c)==='leap')c.leapBonus=Math.min(.4,Math.max(0,slot.speed-(this.allIntents().find(i=>i.id===slot.targetSlotId)?.speed??slot.speed))*.05)
      this.activate(c,owner,victim,false,slot.speed);
      if(isAttack(c.type))this.dealAttack(owner,victim,c);
      this.consumePowerStatuses(owner,c);
    }
    resolveBoss(intent){
      const boss=this.intentOwner(intent);if(!boss||boss.hp<=0||expansion.incapacitated(boss))return;
      let target=this.intentTarget(intent);
      const c=intent.card;
      if(target?.side===boss.side&&isAttack(c.type)&&reha.active(this))return;
      if(next.sniping(this,target)){
        target=this.attackTargets(boss)[0];
        if(!target)return;
      }
      this.note(`▸ SPD ${intent.speed}: ${boss.name} [${c.name}]`);
      this.activate(c,boss,target,false,intent.speed);
      if(isAttack(c.type)){
        if(target?.hp>0||c.type==='AREA_ATTACK')this.dealAttack(boss,target,c);
        else this.note('공격 대상이 전투 불능이므로 공격 실패');
      }
      this.consumePowerStatuses(boss,c);
    }
    resolveTurn(){
      if(this.status!=='PLANNING'||this.pendingDiscards.length||montre.frozen(this))return;
      this.status='RESOLVING';
      const assigned=this.friendlySlots().filter(s=>s.cardUid);
      for(const s of assigned)this.note('행동 확정 '+s.id+' ['+this.cardForSlot(s)?.name+'] · '+
        (s.targetIntentId?'합 '+s.targetIntentId:s.targetSlotId?'일방 공격 '+s.targetSlotId:
        isAttack(this.cardForSlot(s)?.type)?'공격 '+(s.targetId??'boss'):'수비'));
      noctua.commit(this);
      const allies=new Map<AlliedActionSlot,ScheduledCounter>();
      const enemies=new Map<BossIntent,ScheduledCounter>();
      for(const slot of assigned){
        const card=this.cardForSlot(slot);
        if(card?.type==='COUNTER')allies.set(slot,{owner:this.getUnit(slot.ownerId),card,speed:slot.speed,slot,claimed:false});
      }
      for(const intent of this.allIntents())if(intent.card.type==='COUNTER')
        enemies.set(intent,{owner:this.intentOwner(intent),card:intent.card,speed:intent.speed,intent,slot:(intent as any).sourceSlot,claimed:false});
      this.counterPlan=sortSlotsBySpeed([...allies.values(),...enemies.values()]);
      for(const entry of this.counterPlan)this.note(`${entry.owner.name}: [${entry.card.name}] 반격 대기 후보 · 속도 ${entry.speed}`);
      const matched=new Map(assigned.filter(s=>s.targetIntentId).map(s=>[s.targetIntentId,s]));
      const events=this.allIntents().map(intent=>({
        intent,slot:intent.card.unclashable?undefined:matched.get(intent.id),tie:this.rng()
      }));
      for(const slot of assigned)if(!slot.targetIntentId)events.push({intent:undefined,slot,tie:this.rng()});
      const speed=({intent,slot})=>intent
        ?Math.max(intent.speed,slot?.targetIntentId===intent.id?slot.speed:0):slot.speed;
      while(events.length){
        if(this.encounter.outcome?.(this)||this.boss.hp<=0||!this.allies.some(a=>a.hp>0))break;
        // Restore a surviving actor's own timing when a faster attack killed its opponent.
        for(const event of events)if(event.slot&&event.intent&&event.intent.ownerId&&
          event.slot.targetIntentId!==event.intent.id&&this.intentOwner(event.intent)?.hp<=0){
          event.intent=undefined;
        }
        // A spent interceptor lets its former opponent act at the opponent's own speed.
        events.sort((a,b)=>speed(b)-speed(a)||a.tie-b.tie);
        const event=events.shift();
        let {intent,slot}=event;
        const source=(intent as any)?.sourceSlot;
        if(intent&&reha.active(this)){
          const enemy=this.intentOwner(intent);
          if(enemy.side!=='ENEMY'||enemy.hp<=0||enemy.cancelledTurn===this.turn)continue;
          if(intent.card.id==='reha-dance'&&!reha.controlled(this).length){
            this.note('Shall we dance? 사용 취소 · 최면 상태 없음');
            if(!slot)continue;
            slot.targetIntentId=null;slot.targetId='boss';intent=undefined;
          }else if(source&&intent.card.type!=='COUNTER'&&!this.consumeAction(source)){
            if(!slot)continue;
            slot.targetIntentId=null;slot.targetId=enemy.id;intent=undefined;
          }
        }
        const enemyCounter=intent&&enemies.get(intent);
        const allyCounter=slot&&allies.get(slot);
        if(enemyCounter?.claimed||(!intent&&allyCounter?.claimed))continue;
        this.recordPlayback('ACTION_START',{speed:speed(event)});
        if(enemyCounter){
          if(!this.activateCounter(enemyCounter,this.intentTarget(intent)))this.clearCounter(enemyCounter);
        }else if(intent){
          if(slot?.targetIntentId!==intent.id)this.resolveBoss(intent);
          else if(allyCounter){
            if(!allyCounter.claimed&&!expansion.incapacitated(this.intentOwner(intent))&&this.activateCounter(allyCounter,this.intentOwner(intent)))
              this.resolveLinked(slot,intent,true);
            else {
              if(!allyCounter.claimed)this.clearCounter(allyCounter);
              this.resolveBoss(intent);
            }
          }else if(this.consumeAction(slot)){
            this.resolveLinked(slot,intent);
            this.finishConsumed(slot);
          }else this.resolveBoss(intent);
        }else if(allyCounter){
          if(!this.activateCounter(allyCounter,this.boss))this.clearCounter(allyCounter);
        }else if(this.consumeAction(slot)){
          this.resolveAlly(slot);
          this.finishConsumed(slot);
        }
        if(source&&intent?.card.type!=='COUNTER')this.finishConsumed(source);
        this.recordPlayback('ACTION_END');
      }
      for(const entry of this.counterPlan)if(!entry.claimed)this.clearCounter(entry);
      this.counterPlan=[];
      for(const unit of this.allies){
        // Unused cards stay in hand; only cards actually used move to discard.
        unit.lastTurnUsed=unit.usedThisTurn;
        unit.slots=[];
      }
      if(!this.boss.curtain)this.endTurn();
      const outcome=this.encounter.outcome?.(this);
      if(outcome){this.status=outcome;this.noteOutcome('전투 특수 조건');}
      else if(this.boss.hp<=0){this.status='WON';this.noteOutcome(`${this.boss.name} 격파`);}
      else if(!this.allies.some(a=>a.hp>0)){this.status='LOST';this.noteOutcome('아군 전멸');}
      else if(expansion.retreat(this)){this.status='LOST';this.noteOutcome('에덴 퇴각 · 시간 외 노동');this.emit('EDEN_RETREAT');}
      else this.status='REVIEW';
    }
    tickStartKeywords():void {
      for(const u of this.units())if(u.hp>0){
        for(const [id,mode] of [['CORROSION','DAMAGE'],['REGEN','HEAL']] as const){
          const n=this.kw(u,id);if(!n)continue;
          const amount=Math.floor(u.maxHp*n/100);
          if(mode==='DAMAGE'){
            const damage=this.xeniaDepletion(u)?Math.floor(amount*1.3):amount;
            const result=this.applyDamage(u,damage,'부식',u,true);
            this.emit('CORROSION_DAMAGE',{targetId:u.id,damage,...result});
          }
          else {const before=u.hp;this.setHealth(u,Math.min(u.maxHp,u.hp+amount));this.note(`${u.name} [재생]: 체력 ${before} → ${u.hp}`);}
          // Sunflower grants a fixed component for two ticks, separate from ordinary regeneration.
          const fixed=id==='REGEN'&&u.sunflowers?.length?u.sunflowers:[];
          const decay=fixed.length?Number(n>4*fixed.length)+4*fixed.filter(x=>x===1).length:1;
          if(fixed.length)u.sunflowers=fixed.map(x=>x-1).filter(Boolean);
          if(decay)this.modifyKeyword(u,id,{potency:-decay});
        }
      }
    }
    triggerBurn(target:Combatant,consumeCount=false):boolean {
      const burn=target.keywords.BURN;
      if(target.hp<=0||!burn?.potency||burn.count===0)return false;
      const power=burn.potency;
      const damage=expansion.resistsBurn(this,target)?Math.floor(power*.85):power;
      if(damage!==power)this.note(`${target.name}: [사막의 열기] 화상 피해 ${power} → ${damage}`);
      const hpBefore=target.hp;
      this.dealEffectDamage(target,target,damage,{ignoreMitigation:true,kind:'KEYWORD',label:'화상'});
      if(target.hp<hpBefore)this.auditEffect(target,'자기 혐오',()=>ts.onBurnDamage(this,target));
      if(consumeCount)this.modifyKeyword(target,'BURN',{count:-1});
      this.emit('BURN_TRIGGERED',{targetId:target.id,power,forced:consumeCount});
      if(!expansion.sealed(this.getUnit('xenia')))this.auditEffect(this.getUnit('xenia'),'성화(聖火)',()=>xenia.onBurn(this,this.getUnit('xenia'),power,target));
      this.recordPlayback('STATE_CHANGE');
      return true;
    }
    tickEndKeywords():void {
      for(const u of this.units())if(u.hp>0){
        const poison=this.kw(u,'POISON');
        this.triggerBurn(u);
        if(poison&&(u.id!=="pavel"||expansion.sealed(u)))this.dealEffectDamage(u,u,poison,{ignoreMitigation:true,ignoreShield:true,kind:'KEYWORD',label:'독'});
      }
    }
    endTurn(){
      this.note('──── 턴 종료: 키워드 정리 ────');
      this.emit('TURN_END',{turn:this.turn});
      if(!expansion.sealed(this.getUnit('xenia')))this.auditEffect(this.getUnit('xenia'),'천운 고갈 턴 종료',()=>xenia.endTurn(this,this.getUnit('xenia')));
      this.recordPlayback('STATE_CHANGE');
      this.tickEndKeywords();
      this.runLifecycleEffects('ON_TURN_END');
      const gardener=this.getUnit('yvonne');
      if(gardener)this.auditEffect(gardener,'꽃과 씨앗 · 턴 종료',()=>plants.turnEnd(this,gardener));
      for(const unit of this.units())this.passive(unit,'ON_TURN_END');
      this.auditEffect(undefined,'턴 종료 고유 효과',()=>expansion.onEnd(this));
      city.end(this);abra.end(this);next.end(this);noctua.end(this);this.front.end();
      for(const unit of this.allies)if(unit.recoverAtEnd&&unit.hp>0){
        const actual=this.restoreMana(unit,unit.manaRegen);
        this.note(`${unit.name}: 자연 마력 회복 +${actual} (${unit.mana}/${unit.maxMana})`);
        this.recordPlayback('STATE_CHANGE');
      }
      const tsHero=this.getUnit('ts');
      if(tsHero)this.auditEffect(tsHero,'기어 · 턴 종료',()=>ts.endTurn(this,tsHero));
      marian.end(this);
      for(const unit of this.units())this.auditEffect(unit,'턴 종료 · 자연 감소 및 소멸',()=>{
        for(const id of Object.keys(unit.keywords)){
          if(protectedKeyword(id)||id===plants.seedId||plants.isFlower(id)||this.bossResource(unit,id)||NO_DECAY.has(id)||['CORROSION','REGEN'].includes(id))continue;
          if(id==='INCAPACITATED'){
            const expires=expansion.incapacityUntil(unit)??this.incapacityExpiry.get(unit)??this.turn;
            if(this.turn>=expires)expansion.endIncapacity(this,unit);
            continue;
          }
          if(id==='MANA_BACKFLOW'){this.modifyKeyword(unit,id,{potency:-1});continue;}
          if(counted.has(id))this.modifyKeyword(unit,id,{count:-1});
          else delete unit.keywords[id];
        }
        unit.counter=null;unit.evadeSource=null;unit.guardReactions=[];
      });
      // After all end-of-turn effects and keyword cleanup, randomly discard excess hand cards.
      for(const unit of this.allies){
        unit.hand=unit.hand.filter(card=>{
          if(!card.expiresAtTurnEnd)return true;
          this.moveUsedCard(unit,card);
          return false;
        });
        this.discardHandOverflow(unit);
        this.note(`${unit.name}: 카드 사용 ${unit.usedThisTurn??0}장 집계 · 생성·강화·추가 공격 ${unit.uncountedUses??0}회 제외 · 다음 턴 기본 드로우 예정 ${unit.usedThisTurn??0}장`);
      }
      lapucelle.check(this);
      reha.end(this);this.noteVitals('턴 종료');
    }
    nextTurn(){if(this.status==='REVIEW'&&!this.pendingDiscards.length)this.startTurn();}
  }
  // Lightweight data validation before adding authored cards to fixed decks.
  const CARD_TYPES=new Set(Object.keys(T));
  const TRIGGERS=new Set(['ON_BATTLE_START','ON_TURN_START','ON_TURN_END','ON_USE','BEFORE_CLASH','BEFORE_EVADE','ON_CLASH_START','ON_CLASH_WIN','ON_CLASH_LOSE','ON_CLASH_DRAW','BEFORE_ATTACK','BEFORE_DAMAGE','ON_HIT','AFTER_DAMAGE','ON_ATTACKED','ON_HIT_TAKEN','ON_DAMAGED','ON_EVADE_SUCCESS','ON_EVADE_FAIL','ON_KILL','ON_ATTACK','ON_ATTACK_END','ON_HIT_START','ON_UNILATERAL_ATTACK','BEFORE_COUNTER_HIT','AFTER_COUNTER','AFTER_EVADE']);
  const ACTIONS=new Set(['APPLY_KEYWORD','MODIFY_KEYWORD','REMOVE_KEYWORD','HEAL','DRAW_CARDS','DEAL_DAMAGE','RESTORE_MANA','SPEND_MANA','DISCARD_CARDS','CREATE_CARD','EXHAUST_CARD','TRANSFORM_CARD','MODIFY_CARD_POWER','MODIFY_CARD_COST']);
  const TARGETS=new Set(['SELF','TARGET','ATTACKER','ALL_ALLIES','ALL_ENEMIES','ALL_UNITS','ALLIED_GIRLS','ENEMY_GIRLS','ALLIED_SUMMONS','ENEMY_SUMMONS','BOSS','SUMMONER']);
  function validateCard(c){
    const errors=[];
    if(!c||typeof c!=='object')return ['카드 데이터가 객체가 아닙니다.'];
    if(typeof c.id!=='string'||!c.id)errors.push('id가 필요합니다.');
    if(c.unclashable&&!isAttack(c.type))errors.push('합 불가능은 공격 카드에 적용합니다.');
    if(!CARD_TYPES.has(c.type))errors.push(`알 수 없는 타입: ${c.type}`);
    if(!Number.isFinite(c.power)||c.power<0)errors.push('power는 0 이상의 유한 숫자여야 합니다.');
    if(c.manaCost!==undefined && (!Number.isInteger(c.manaCost)||c.manaCost<0))errors.push('manaCost는 0 이상의 정수여야 합니다.');
    if(c.type==='MULTI_ATTACK'&&!c.variableHits&&(!Number.isInteger(c.hitCount)||c.hitCount<(c.randomCast==='multi'?1:2)||c.hitCount>20))errors.push('연속 공격은 hitCount 2~20 필요');
    if(c.specialTarget!==undefined && !['SELF','ALLY','ENEMY','ANY'].includes(c.specialTarget))errors.push('specialTarget 값이 올바르지 않습니다.');
    if(!Array.isArray(c.effects))errors.push('effects는 배열이어야 합니다.');
    else c.effects.forEach((e,i)=>{
      if(!TRIGGERS.has(e.trigger))errors.push(`effects[${i}] 잘못된 trigger: ${e.trigger}`);
      if(e.hitNumbers!==undefined&&(!['ON_HIT_START','ON_HIT'].includes(e.trigger)||!Array.isArray(e.hitNumbers)||!e.hitNumbers.length||
        e.hitNumbers.some(n=>!Number.isInteger(n)||n<1||n>(c.hitCount??1))))errors.push(`effects[${i}] 잘못된 타격 번호`);
      if(e.scope!==undefined && e.scope!=='OWNED')errors.push(`effects[${i}] 잘못된 scope`);
      if(e.priority!==undefined && !Number.isFinite(e.priority))errors.push(`effects[${i}] 잘못된 priority`);
      const acts=Array.isArray(e.actions)?e.actions:[e];
      if(!acts.length)errors.push(`effects[${i}] 비어 있는 actions`);
      acts.forEach((a,j)=>{
        if(!ACTIONS.has(a.action))errors.push(`effects[${i}].actions[${j}] 알 수 없는 action: ${a.action}`);
        const target=a.target??e.target??'SELF';
        if(!TARGETS.has(target))errors.push(`effects[${i}].actions[${j}] 알 수 없는 target: ${target}`);
        if(['APPLY_KEYWORD','MODIFY_KEYWORD','REMOVE_KEYWORD'].includes(a.action)&&typeof (a.keyword??e.keyword)!=='string')errors.push(`effects[${i}].actions[${j}] keyword 필요`);
        if(['DEAL_DAMAGE','HEAL','DRAW_CARDS','RESTORE_MANA','DISCARD_CARDS','SPEND_MANA'].includes(a.action)&&(!Number.isFinite(a.value??e.value)||(a.value??e.value)<0))errors.push(`effects[${i}].actions[${j}] value는 0 이상의 숫자여야 함`);
      });
    });
    return errors;
  }
  const api={SPIRITS:next.spirits,RaidBattle,HEROES,PASSIVES,TRAINING_ENCOUNTER,isAttack,K,T,PLAYER_KEYWORDS,CAST_TRIGGERS:playables.triggers,actionSlotCounts,partySizeError,passiveList,validateCard,boundedKeyword,sortSlotsBySpeed,COUNTED_KEYWORDS,SINGLE_KEYWORDS};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.RaidEngine=api;
})(typeof window!=='undefined'?window:globalThis);
