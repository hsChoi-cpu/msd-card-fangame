/** Shared combat domain declarations for the TypeScript engine. */
type CardType = 'ATTACK'|'GUARD'|'EVADE'|'COUNTER'|'SPECIAL'|'MULTI_ATTACK'|'AREA_ATTACK';
type KeywordId = 'ATTACK_UP'|'ATTACK_DOWN'|'DEFENSE_UP'|'DEFENSE_DOWN'|'POWER_UP'|'POWER_DOWN'|'HASTE'|'BIND'|'PROTECTION'|'VULNERABLE'|'EVADE'|'SHIELD' | (string & {});
type BattleStatus = 'PLANNING'|'RESOLVING'|'REVIEW'|'WON'|'LOST';
type EffectTrigger = 'ON_BATTLE_START'|'ON_TURN_START'|'ON_TURN_END'|'ON_USE'|'BEFORE_CLASH'|'BEFORE_EVADE'|'ON_CLASH_START'|'ON_CLASH_WIN'|'ON_CLASH_LOSE'|'ON_CLASH_DRAW'|'BEFORE_ATTACK'|'BEFORE_DAMAGE'|'ON_HIT'|'AFTER_DAMAGE'|'ON_ATTACKED'|'ON_HIT_TAKEN'|'ON_DAMAGED'|'ON_EVADE_SUCCESS'|'ON_EVADE_FAIL'|'ON_KILL'|'ON_ATTACK'|'ON_ATTACK_END'|'ON_HIT_START'|'ON_UNILATERAL_ATTACK'|'BEFORE_COUNTER_HIT'|'AFTER_COUNTER'|'AFTER_EVADE';
type EffectCommand = 'APPLY_KEYWORD'|'MODIFY_KEYWORD'|'REMOVE_KEYWORD'|'HEAL'|'DRAW_CARDS'|'DEAL_DAMAGE'|'RESTORE_MANA'|'SPEND_MANA'|'DISCARD_CARDS'|'CREATE_CARD'|'EXHAUST_CARD'|'TRANSFORM_CARD'|'MODIFY_CARD_POWER'|'MODIFY_CARD_COST';
type EffectTarget = 'SELF'|'TARGET'|'ATTACKER'|'ALL_ALLIES'|'ALL_ENEMIES'|'ALL_UNITS'|'ALLIED_GIRLS'|'ENEMY_GIRLS'|'ALLIED_SUMMONS'|'ENEMY_SUMMONS'|'SUMMONER'|'BOSS';
interface KeywordInstance {inactive?:boolean;potency:number;count:number|null;sourceId?:string}
interface KeywordApplication {potency?:number;count?:number;sourceId?:string;immediate?:boolean;unscaledHaste?:boolean}
interface PendingKeyword {id:KeywordId;potency?:number;count?:number;sourceId?:string}
interface EffectAction {action:EffectCommand;target?:EffectTarget;keyword?:KeywordId;potency?:number;count?:number;value?:number;selection?:'RANDOM'|'CHOOSE';cardUids?:string[];cardUid?:string;card?:CardDefinition;destination?:'HAND'|'DECK'|'DISCARD';recycleGenerated?:boolean;ignoreMitigation?:boolean;ignoreShield?:boolean}
interface CardEffect extends Partial<EffectAction> {trigger:EffectTrigger;scope?:'OWNED';priority?:number;hitNumbers?:readonly number[];conditions?:Array<Record<string,any>>;actions?:EffectAction[]}
interface CardDefinition {/** Time-stop card: cost in seconds, uses per time stop, and what it must point at. */ seconds?:number;uses?:number;picks?:'UNIT'|'INTENT';unclashable?:boolean;otherAlly?:boolean;freeHand?:boolean;pendingReturn?:boolean;reactionSpent?:boolean;wardIntercept?:string;id:string;name:string;type:CardType;power:number;manaCost?:number;description?:string;flavor?:string;effects:CardEffect[];uid?:string;image?:string|null;hitCount?:number;variableHits?:boolean;generated?:boolean;recycleGenerated?:boolean;costModifier?:number;enhanced?:boolean;reactiveGuard?:boolean;expiresAtTurnEnd?:boolean;randomCast?:'attack'|'multi'|'defense';cast?:{turn:number;trigger?:EffectTrigger;keyword?:KeywordId;target?:'SELF'|'ENEMY';potency?:number;count?:number};specialTarget?:'SELF'|'ALLY'|'ENEMY'|'ANY'}
interface HeroTemplate {id:string;name:string;realName?:string;role:string;symbol:string;maxHp:number;speed:number[];color:string;deck:CardDefinition[];portrait?:string;sprite?:string}
interface BattleEvent {type:string;turn:number;order:number;[key:string]:any}
interface AlliedActionSlot {autoCard?:CardDefinition;targetId?:string;targetSlotId?:string;targetSlotSpeed?:number;id:string;ownerId:string;speed:number;cardUid:string|null;targetIntentId:string|null}
interface BossIntent {id:string;ownerId?:string;speed:number;card:CardDefinition;targetId?:string;targetSlotId?:string}
// UI and battle logic share the following run-time shape; further refinement is safe as rules stabilize.
interface Combatant {side?:Side;summon?:SummonDefinition;summonerId?:string;bornTurn?:number;firstAction?:number;id:string;name:string;hp:number;maxHp:number;speed:number[];keywords:Record<string,KeywordInstance>;pending:PendingKeyword[];counter:any;evadeSource:any;deck?:CardDefinition[];hand?:CardDefinition[];discard?:CardDefinition[];exhaust?:CardDefinition[];slots?:any[];intents?:BossIntent[];role?:string;symbol?:string;color?:string;portrait?:string;sprite?:string;maxMana?:number;mana?:number;manaRegen?:number;usedThisTurn?:number;lastTurnUsed?:number;passive?:CardDefinition;passives?:CardDefinition[];[key:string]:any}

interface BossResource {
  flavor?:string;
  aliases?: readonly string[];
  color?: string;
  icon?: string;
  name: string;
  tooltip: string;
  min: number;
  max: number;
}
interface BossCardModifiers {
  power?: number;
  attack?: number;
  damage?: number;
}
interface BossEffectContext {
  paidMana?: number;
  defeatedByHit?: boolean;
}
interface BossBattleContext {
  friends(u:Combatant):Combatant[]; opponents(u:Combatant):Combatant[]; units():Combatant[];
  boss: Combatant;
  allies: Combatant[];
  turn: number;
  phase: number;
  randint(min: number, max: number): number;
  kw(unit: Combatant, id: KeywordId): number;
  setBossResource(id: KeywordId, value: number): void;
  reserveKeyword(unit: Combatant, id: KeywordId, potency?: number, count?: number): void;
  executeEffectAction(effect: EffectAction, owner: Combatant, target: Combatant): void;
  note(message: string): void;
}

interface BossEncounter {
  copyPreviewState?:(from:Combatant,to:Combatant)=>void;
  outcome?:(battle:FieldContext)=>'WON'|'LOST'|undefined;
  fixedParty?: readonly string[];
  name: string;
  maxHp: number;
  speed: [number, number];
  moves: readonly CardDefinition[];
  symbol?: string;
  portrait?: string;
  sprite?: string;
  passives?: CardDefinition[];
  phaseFor?: (battle: BossBattleContext) => number;
  resources?: Record<string, BossResource>;
  pickMove?: (battle: BossBattleContext, slotIndex: number) => CardDefinition;
  planMoves?: (battle: BossBattleContext, slotCount: number) => CardDefinition[];
  cardModifiers?: (battle: BossBattleContext, card: CardDefinition) => BossCardModifiers;
  onEffect?: (battle: BossBattleContext, card: CardDefinition, trigger: EffectTrigger, target: Combatant, extra: BossEffectContext) => void;
}

interface AttackUse {clashTargetId?:string;manaRecovered:number;powerBonus?:number;damageBonus?:number}
interface AttackOptions {
  oneTimePower?:number;
  /** The target's guard, evasion and counter cards stay silent. */
  unanswered?:boolean;
  isCounter?:boolean; clashed?:boolean; additional?:boolean; forcedPower?:number; attackUse?:AttackUse;
}
interface HitOptions extends AttackOptions {markObsession?:boolean;hitIndex?:number;hitCount?:number;hitPower?:number;allowDeadAttacker?:boolean}
interface HeroEffectContext {
  attacker?:Combatant;
  incomingPower?:number;
  evadePower?:number;
  powerBonus?:number;
  burnAtHit?:number;
  hitIndex?:number;
  hitPowerBonus?:number;
  damagePower?:number;
  critical?:boolean;
  ownSpeed?:number;
  foeSpeed?:number;
  evadeSource?:object;
  additional?:boolean;
  attackUse?:AttackUse;
}
interface HeroBattleContext extends BossBattleContext {
  support?(target:Combatant,provider:Combatant):void;
  auditEffect<T>(owner:Combatant|undefined,label:string,run:()=>T):T;
  keywordLabel(id:string,sourceId?:string):string;
  rng(): number;
  keywordActive(unit:Combatant,id:string):boolean;
  kwRawActive(unit:Combatant,id:string):number;
  getUnit(id:string):Combatant|undefined;
  manaCost(unit:Combatant,card:CardDefinition):number;
  payCard(unit:Combatant,card:CardDefinition,cost:number):boolean;
  dealAttack(owner:Combatant,target:Combatant,card:CardDefinition,options?:AttackOptions):boolean;
  encounter:BossEncounter;
  modifyKeyword(unit: Combatant,id: KeywordId,change: KeywordApplication):void;
  restoreMana(unit:Combatant,amount:number):number;
  triggerBurn(target:Combatant,consumeCount?:boolean):boolean;
  apply(unit: Combatant, id: KeywordId, application?: KeywordApplication): void;
  createCard(unit: Combatant, template: CardDefinition): CardDefinition;
  dealEffectDamage(source: Combatant, target: Combatant, amount: number, options?:{ignoreMitigation?:boolean;ignoreShield?:boolean;exact?:boolean;noShare?:boolean;outgoing?:boolean;kind?:string;label?:string}): void;
  executeAdditionalAttack(owner:Combatant,target:Combatant,card:CardDefinition,cost?:number):boolean;
  emit(type: string, data?: Record<string,unknown>): BattleEvent;
}
interface HeroRules {
  onDeal?: (battle:HeroBattleContext, owner:Combatant, card:CardDefinition) => void;
  onSealedTurn?: (owner:Combatant) => void;
  onTurnHand?: (battle:HeroBattleContext, owner:Combatant) => boolean|void;
  keywordBonuses?: (owner:Combatant) => Record<string,number>;
  onHealthChange?: (battle:HeroBattleContext, owner:Combatant) => void;
  canGainKeyword?: (battle:HeroBattleContext, owner:Combatant, id:KeywordId) => boolean;
  dynamicEvade?: (card:CardDefinition) => boolean;
  cardPower?: (battle:HeroBattleContext, owner:Combatant, card:CardDefinition) => number;
  cardDamage?: (battle:HeroBattleContext, owner:Combatant, card:CardDefinition) => number;
  onEffect?: (battle:HeroBattleContext, owner:Combatant, card:CardDefinition, trigger:EffectTrigger, target:Combatant, extra:HeroEffectContext) => void;
}
interface PlayableHero extends HeroTemplate {
  maxMana: number;
  manaRegen: number;
  recoverAtEnd?: boolean;
  passives?: CardDefinition|CardDefinition[];
  rules?: HeroRules;
  keywords?: readonly KeywordId[];
  generatedCards?: readonly CardDefinition[];
}

interface BattlePlaybackUnit {maxHp:number;
  id:string;
  hp:number;
  mana?:number;
  keywords:Record<string,KeywordInstance>;
  pending:PendingKeyword[];
  counter: {remaining:number}|null;
  dream?:string;
  /** La Pucelle only: her hidden passive is awake. */
  saint?:boolean;
}
interface BattlePlaybackFrame {
  event:BattleEvent;
  units:BattlePlaybackUnit[];
  logLength:number;
}
interface BattlePlaybackCard {
  cost?:number;
  id:number;
  name:string;
  type:CardType;
  power:number;
}

type Side = 'ALLY'|'ENEMY';
interface SummonDefinition {
  id:string; name:string; maxHp:number; speed:[number,number]; limit?:number;
  sprite?:string; passives:CardDefinition[]; cards:CardDefinition[]; pattern:string;
  /** Equipped instead when a unit finds no slot it is allowed to attack. */
  fallback?:CardDefinition;
  chooseCard?:(battle:FieldContext,unit:Combatant)=>CardDefinition;
  chooseTarget?:(battle:FieldContext,unit:Combatant,candidates:Combatant[])=>Combatant;
  cancelOnDeath?:boolean; followDeath?:boolean;
  onDeath?:(battle:FieldContext,unit:Combatant)=>void;
}
interface FieldContext extends HeroBattleContext {
  units():Combatant[];
  summons:Combatant[];
  friends(u:Combatant):Combatant[];
  opponents(u:Combatant):Combatant[];
  attackTargets(u:Combatant):Combatant[];
  allIntents():BossIntent[];
  friendlySlots():AlliedActionSlot[];
  unassign(id:string):void;
  speedFor(u:Combatant):number;
  canLink(slot:AlliedActionSlot,intent:BossIntent,card?:CardDefinition):boolean;
  forceDeath(u:Combatant,reason:string):void;
  retargetSniper():void;
  status:BattleStatus;
  provoke(target:Combatant,source:Combatant):void;
  intentTarget(intent:BossIntent):Combatant|undefined;
  activate(card:CardDefinition,owner:Combatant,target:Combatant):number;
  executePrepared(owner:Combatant,target:Combatant,template:CardDefinition):boolean;
  recordPlayback(type:string,details?:Record<string,unknown>):void;
  recordPlayingCard(owner:Combatant,target:Combatant|undefined,card:CardDefinition,power:number,type:string):void;
  settle():void;
  partyIds:string[];
  difficulty?:RaidDifficulty;
  executeEffectAction(effect:any,owner:Combatant,target:Combatant,extra?:any):void;
  canSummon(owner:Combatant,def:SummonDefinition):boolean;
  reserveSummon(owner:Combatant,def:SummonDefinition):boolean;
  deferred:(()=>void)[];
  girlDied:boolean;
}
