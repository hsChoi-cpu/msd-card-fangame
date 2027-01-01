interface FrontLineController {
  roster:Combatant[];
  can(owner:Combatant,def:SummonDefinition):boolean;
  reserve(owner:Combatant,def:SummonDefinition):boolean;
  spawn(owner:Combatant,def:SummonDefinition):Combatant|undefined;
  prepare():void; plan():void; end():void;
  intercept(intent:BossIntent):void;
  died(unit:Combatant):void;
  leave(owner:Combatant):Combatant[];
}
// Each side owns a separate front line. Only living or reserved units consume capacity.
(function(root:any){
  type Booking={owner:Combatant;def:SummonDefinition};
  class FrontLines implements FrontLineController {
    roster:Combatant[]=[];
    private serial=0;
    pending:Booking[]=[];
    constructor(private b:FieldContext){}
    can(owner:Combatant,def:SummonDefinition){
      const types=[
        ...this.roster.filter(u=>u.hp>0&&u.side===owner.side).map(u=>u.summon.id),
        ...this.pending.filter(p=>p.owner.side===owner.side).map(p=>p.def.id)
      ];
      if(owner.side==='ENEMY'&&root.Abraxas?.active(this.b))
        types.push(...Array(root.Abraxas.state(this.b).pending).fill('scent'));
      return owner.hp>0&&def.cards.length>0&&types.length<4&&types.filter(id=>id===def.id).length<(def.limit??4);
    }
    reserve(owner:Combatant,def:SummonDefinition){
      if(!this.can(owner,def))return false;
      this.pending.push({owner,def});
      this.b.note(`${owner.name}(${owner.id}): ${def.name} 소환 예약 · 대기 ${this.pending.length}`);
      return true;
    }
    spawn(owner:Combatant,def:SummonDefinition,booked=false){
      if(!booked&&!this.can(owner,def))return;
      const u:Combatant={
        id:'summon-'+(++this.serial),name:def.name,side:owner.side,summon:def,summonerId:owner.id,
        hp:def.maxHp,maxHp:def.maxHp,speed:[...def.speed],sprite:def.sprite,passives:structuredClone(def.passives),
        counter:null,evadeSource:null,keywords:{},pending:[],slots:[],intents:[],
        bornTurn:this.b.turn,firstAction:this.b.turn+1
      };
      this.roster.push(u);
      this.b.note(`${owner.name}(${owner.id}) → ${u.name}(${u.id}) 소환 · ${this.counts()}`);
      this.b.emit('SUMMON_CREATED',{ownerId:owner.id,targetId:u.id});
      return u;
    }
    counts(){
      const count=(side:Side)=>this.roster.filter(u=>u.side===side&&u.hp>0).length;
      return `아군 ${count('ALLY')}/4 · 적군 ${count('ENEMY')}/4`;
    }
    // The owner left the battle: bookings are dropped and summons go along without dying.
    leave(owner:Combatant){
      this.pending=this.pending.filter(p=>p.owner!==owner);
      const gone=this.roster.filter(u=>u.summonerId===owner.id&&u.hp>0);
      this.roster=this.roster.filter(u=>u.summonerId!==owner.id);
      return gone;
    }
    died(u:Combatant){
      this.pending=this.pending.filter(({owner,def})=>{
        if(owner!==u||!def.cancelOnDeath)return true;
        this.b.note(`${owner.name} 사망 · ${def.name} 소환 예약 취소`);return false;
      });
      if(!u.summon)return;
      const b=this.b;
      for(const slot of b.friendlySlots()){
        if(u.intents.some(i=>i.id===slot.targetIntentId)){
          slot.targetIntentId=null;
          // A dead front-line target must not silently redirect a shot to the boss.
          slot.targetId??=u.id;
        }
        if(slot.targetId===u.id)slot.targetSlotId=undefined;
      }
      for(const intent of b.allIntents())if(intent.targetId===u.id)intent.targetSlotId=undefined;
      for(const slot of u.slots)slot.targetIntentId=null;
      u.slots=[];u.intents=[];
      b.note(`${u.name}(${u.id}) 사망 · ${this.counts()}`);
      b.emit('SUMMON_DEATH',{ownerId:u.id});
      u.summon.onDeath?.(b,u);
    }
    end(){
      for(const u of this.roster)if(u.hp>0&&u.summon.followDeath&&!(this.b.getUnit(u.summonerId)?.hp>0))
        this.b.forceDeath(u,'불러와진 영혼');
      for(const {owner,def} of this.pending.splice(0)){
        if(owner.hp>0||!def.cancelOnDeath)this.spawn(owner,def,true);
        else this.b.note(`${owner.name} 사망 · ${def.name} 소환 예약 취소`);
      }
    }
    prepare(only?:Combatant){
      const b=this.b;
      for(const u of only?[only]:this.roster){
        u.slots=[];u.intents=[];
        if(u.hp<=0||u.firstAction>b.turn||b.kw(u,'INCAPACITATED'))continue;
        const card=structuredClone(u.summon.chooseCard?.(b,u)??u.summon.cards[0]);
        const speed=b.speedFor(u),id=u.id+'-t'+b.turn;
        card.uid=id+'-auto';
        if(u.side==='ALLY')u.slots=[{id,speed,ownerId:u.id,cardUid:card.uid,autoCard:card,targetIntentId:null}];
        else u.intents=[{id,speed,ownerId:u.id,card}];
        b.note(`${u.name}(${u.id}) 독립 슬롯 · 속도 ${speed} · [${card.name}]`);
      }
    }
    plan(only?:Combatant){
      const b=this.b;
      const order=(only?[only]:this.roster).filter(u=>u.slots.length||u.intents.length)
        .map(u=>({u,speed:(u.slots[0]??u.intents[0]).speed,tie:b.rng()}))
        .sort((a,z)=>z.speed-a.speed||a.tie-z.tie);
      const pick=<T>(arr:T[])=>arr.length?arr[b.randint(0,arr.length-1)]:undefined;
      const occupied=new Set<string>(only?b.friendlySlots().map(s=>s.targetIntentId).filter(Boolean):[]);
      for(const {u} of order){
        const ally=u.side==='ALLY', action=u.slots[0]??u.intents[0];
        if(!ally&&action.card.type==="GUARD"){action.targetId=u.id;continue;}
        const targets=b.attackTargets(u);
        if(!targets.length&&!u.summon.fallback)continue;
        if(occupied.has(action.id)){
          b.note(u.name+' 독립 슬롯 · '+b.getUnit(action.targetId)?.name+'와 자동 합 연결됨');continue;
        }
        const target=u.summon.chooseTarget?.(b,u,targets);
        const available=targets.flatMap(t=>ally?t.intents:t.slots)
          .filter(s=>!occupied.has(s.id)&&(!target||target.id===s.ownerId));
        const horse=u.summon.id==='rocinante'
        const other=pick(horse?available.filter(s=>s.speed<action.speed):available);
        if(horse&&!other){
          const card=structuredClone(u.summon.fallback);
          card.uid=action.id+'-auto';
          if(ally){action.autoCard=card;action.cardUid=card.uid}else action.card=card;
          action.targetId=u.id;
          b.note('로시난테 · 느린 적 슬롯 없음 → ['+card.name+'] 장착');continue;
        }
        const victim=target??b.getUnit(other?.ownerId)??pick(targets);
        action.targetId=victim.id;
        action.targetSlotId=other?.id;
        const slot=ally?action:other,intent=ally?other:action;
        const can=!!(slot?.autoCard&&intent&&['ATTACK','AREA_ATTACK','MULTI_ATTACK'].includes(slot.autoCard.type)
          &&b.canLink(slot,intent,slot.autoCard));
        if(can){
          slot.targetIntentId=intent.id;
          occupied.add(slot.id);occupied.add(intent.id);
          if(!other.targetId){
            // Preserve the ally's own priority if the player later intercepts this attack.
            const fallback=!ally?victim.summon?.chooseTarget?.(b,victim,b.attackTargets(victim)):undefined;
            other.targetId=fallback?.id??u.id;
            other.targetSlotId=fallback&&fallback!==u?undefined:action.id;
          }
        }
        b.note(`${u.name}(${u.id}) → ${victim.name} · ${can?'자동 합 지정':!other?'빈 슬롯 없음 · 일방 공격':'속도 또는 대응 카드 조건 미충족 · 일방 공격'}`);
      }
    }
    intercept(intent:BossIntent){
      for(const u of this.roster)for(const s of u.slots)if(s.targetIntentId===intent.id){
        s.targetIntentId=null;
        this.b.note(`마법소녀 가로채기 · ${u.name} → ${this.b.getUnit(s.targetId)?.name} 일방 공격 전환`);
      }
    }
  }
  if(typeof module!=='undefined'&&module.exports)module.exports=FrontLines;
  root.FrontLines=FrontLines;
})(typeof window!=='undefined'?window:globalThis);
