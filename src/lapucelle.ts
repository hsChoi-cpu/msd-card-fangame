// La Pucelle. Battle state lives on the combatant: `saint` once the hidden passive is awake, `severed` once its card was given.
(function(root:any){
  const card=(id:string,name:string,type:CardType,power:number,manaCost:number,description:string,extra:Partial<CardDefinition>={}):CardDefinition=>
    ({id:'lapucelle-'+id,name,type,power,manaCost,description,effects:[],...extra});
  const C={
    flat:card('flat','칼등치기','ATTACK',15,1,'[사용 시] 호흡 1 얻음.\n[합 승리 시] 자신을 제외한 무작위 아군 1명에게 재생 1 부여.\n[적중 시] 모든 아군의 체력 2 회복.'),
    disarm:card('disarm','무장해제','ATTACK',16,1,'[사용 시] 다음 턴 시작 시 신속 1 얻음\n[적중 시] 출혈 1 부여.\n[적중 시] 다음 턴 시작 시 공격력 감소 2 부여.'),
    parry:card('parry','흘려내기','EVADE',15,1,'[회피 성공 시] 다음 턴 시작 시 신속 1, 호흡 2 얻음.'),
    answer:card('answer','맞대응','COUNTER',14,2,'피격 직전 보호막 10 얻음.\n[피격 시] 이 카드의 위력이 2 증가함. 다음 턴 시작 시 자신을 공격한 대상에게 피해량 감소 1 부여.\n[적중 시] 자신을 제외하고 현재 체력의 비율이 가장 적은 아군의 체력 5 회복.'),
    mend:card('mend','치유해드릴게요!','SPECIAL',0,2,'[사용 시] 대상의 체력을 15+(대상의 잃은 체력의 20%)만큼 회복함.\n[사용 시] 모든 아군에게 재생 1 부여.',{specialTarget:'ALLY'}),
    rescue:card('rescue','구원의 손길','SPECIAL',0,3,'[사용 시] 모든 아군에게 재생 2 부여.\n[사용 시] 자신을 제외하고 현재 체력이 최대 체력의 50% 이하인 아군의 체력 10 회복.'),
    sever:card('sever','공간참-搖','AREA_ATTACK',20,5,'이 카드는 대상의 보호와 보호막을 무시하고 피해를 입힘.\n이 카드의 공격이 적중하였다면 반드시 치명타로 발동함.\n[합 패배 시] 다음 턴 시작 시 취약 5, 마비 1 얻음.\n[합 승리 시] 모든 적에게 취약 1 부여.\n[적중 시] 이 카드의 최종 위력의 20% 만큼 추가 피해를 입힘. 추가 피해는 고정 피해로 들어감.\n[적중 시] 체력 20 회복.',
      {flavor:'"...내가, 맞서 싸워야해."'})
  };
  const passive=(id:string,name:string,description:string,flavor?:string):CardDefinition=>
    ({id:'lapucelle-'+id,name,type:'SPECIAL',power:0,effects:[],description,...(flavor?{flavor}:{})});
  const P={
    light:passive('light','치유의 빛','전투 시작 시 모든 아군에게 재생 3 부여.\n자신의 공격 카드 적중 시 현재 체력 비율이 가장 낮은 아군의 체력을 3 회복함.\n합 승리 시 모든 아군에게 재생 1 부여.\n\n턴 종료 시 자신의 체력 4 회복.'),
    harmony:passive('harmony','화합의 가능성','가하는 피해량이 40% 감소함.\n현재 체력이 최대 체력의 50% 미만인 적에게는 가하는 피해량이 추가로 20% 감소함.\n공격 카드로 합에서 승리하였다면 해당 카드의 위력이 5 감소함.\n\n라퓌셀의 공격은 적의 체력을 0이하로 만들 수 없음. (반격 포함, 1에서 정지함.)\n라퓌셀이 전장에 남은 유일한 마법소녀라면 이 효과는 발동하지 않음.\n\n라퓌셀이 사용하는 모든 카드의 위력이 2 증가함.',
      '"죄를 뉘우치고 회개한다면... 언젠가는 함께할 수 있는 날이 올거에요!"\n"저는 그렇게 믿어요!"'),
    urgent:passive('urgent','긴급 치유','현재 체력이 최대 체력의 50% 미만인 아군에게 자신이 제공하는 체력 회복량이 20% 증가함.\n현재 체력이 최대 체력의 25% 미만인 아군에게는 대신 체력 회복량이 60% 증가함.','"조금만 버텨주세요!"'),
    vow:passive('vow','누구도 포기하지 않을게요','턴 종료 시 자신을 제외하고 현재 체력이 최대 체력의 20% 미만인 아군 마법소녀가 존재한다면 자신의 마력을 5 소모하여 해당 대상의 최대 체력의 20%만큼 체력을 회복함. (턴 당 1회)\n해당하는 대상이 여러 명이라면 현재 체력 비율이 가장 낮은 대상을 우선함.\n마력이 부족하다면 발동하지 않음.'),
    hidden:passive('hidden','■■-潛蕾','???')
  };
  const passives=Object.values(P);
  // Shown in place of the hidden passive once it is awake, and nowhere before.
  const saint=passive('saint','검성-潛蕾','가하는 피해량이 50% 증가함.\n라퓌셀이 사용하는 모든 카드의 위력이 3 증가함.\n화합의 가능성의 가하는 피해량 감소, 합 승리시 위력 감소 효과가 비활성화됨.\n턴 시작 시 손 패에 공간참-搖를 생성함.(최초 1회)\n공간참-搖는 이 패시브가 활성화된 상태에서는 덱에 포함된 카드로 취급함.',
    '"검 하나에 기대어 오롯이 걸으며, 발걸음을 따라 공간을 베어낸다."\n"훗날, 검성이라는 칭호를 달고 검을 휘두를 이가 가진 힘의 편린."\n"...하지만 지금은 미숙할 뿐이죠. 파햐햐."');
  const self=(u?:Combatant)=>u?.id==='lapucelle';
  const sealed=(u:Combatant)=>!!u?.keywords.EDEN_CHAIN?.potency;
  const awake=(u:Combatant)=>!!u.saint&&!sealed(u);
  const attack=(c:CardDefinition)=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(c.type);
  const passivesOf=(u:Combatant)=>u.saint?[...passives.slice(0,-1),saint]:passives;
  const alone=(b:FieldContext,u:Combatant)=>!b.allies.some(a=>a!==u&&a.hp>0);
  const struck=new WeakSet<CardDefinition>();

  /** Direct healing by her cards and passives. Regeneration is a keyword and is not raised. */
  function heal(b:FieldContext,u:Combatant,t:Combatant|undefined,amount:number){
    if(!(t?.hp>0))return;
    const bonus=sealed(u)?0:t.hp*4<t.maxHp?60:t.hp*2<t.maxHp?20:0;
    const value=Math.floor(amount*(100+bonus)/100);
    if(bonus)b.note(`${u.name}: [긴급 치유] ${t.name} 회복량 +${bonus}% · ${Math.floor(amount)} → ${value}`);
    b.executeEffectAction({action:'HEAL',target:'TARGET',value},u,t);
  }
  const lowest=(list:Combatant[])=>list.reduce<Combatant|undefined>((a,t)=>!a||t.hp*a.maxHp<a.hp*t.maxHp?t:a,undefined);
  const others=(b:FieldContext,u:Combatant)=>b.friends(u).filter(t=>t!==u);
  const regen=(b:FieldContext,u:Combatant,targets:Combatant[],potency:number)=>{for(const t of targets)b.apply(t,'REGEN',{potency,sourceId:u.id});};

  function damage(u:Combatant,t:Combatant):number{
    if(!self(u)||sealed(u))return 0;
    return u.saint?.5:t.hp*2<t.maxHp?-.6:-.4;
  }
  /** Her attacks leave an enemy at 1 health unless she is the last girl standing. */
  const spares=(b:FieldContext,u:Combatant,t:Combatant)=>self(u)&&!sealed(u)&&u.side!==t.side&&!alone(b,u);
  const isSever=(c?:CardDefinition)=>c?.id===C.sever.id;
  /** Runs after every battle event, so the passive wakes as soon as its condition is met. */
  function check(b:FieldContext){
    const u=b.allies?.find(self);
    if(!u||u.saint||u.hp<=0||u.hp*10>=u.maxHp*3||sealed(u)||b.partyIds.length<2||!['CALAMITY','OBLIVION'].includes(b.difficulty??'')||
      !(b.boss.hp>0)||['WON','LOST'].includes(b.status)||!alone(b,u))return;
    u.saint=true;
    u.passives=JSON.parse(JSON.stringify(passivesOf(u)));
    b.note(`${u.name}: [${P.hidden.name}] → [${saint.name}] 활성화`);
    b.emit('SAINT_AWAKENED',{ownerId:u.id});
  }
  const hero:PlayableHero={
    id:'lapucelle',name:'라퓌셀',role:'',symbol:'✚',color:'#8fd3f5',maxHp:143,maxMana:37,manaRegen:4,recoverAtEnd:true,speed:[3,7],
    deck:[C.flat,C.flat,C.flat,C.disarm,C.disarm,C.parry,C.parry,C.answer,C.mend,C.rescue],
    passives,
    keywords:['REGEN','BREATH','HASTE','BLEED','ATTACK_DOWN','SHIELD','DAMAGE_DOWN'],
    rules:{
      cardPower:(_b,u,c)=>c.type==='SPECIAL'?0:(sealed(u)?0:2+(u.saint?3:0))+(struck.has(c)?2:0),
      onTurnHand(b,u){
        if(!awake(u)||u.severed)return;
        u.severed=true;
        // From here on it circulates like any other card of her deck.
        b.createCard(u,C.sever).generated=false;
      },
      onEffect(context,u,c,t,v,x){
        const b=context as FieldContext;
        if(c.id===P.light.id){
          if(t==='ON_BATTLE_START')regen(b,u,b.friends(u),3);
          if(t==='ON_TURN_END')heal(b,u,u,4);
          return;
        }
        if(c.id===P.vow.id){
          if(t!=='ON_TURN_END')return;
          const target=lowest(others(b,u).filter(a=>b.allies.includes(a)&&a.hp*5<a.maxHp));
          if(!target)return;
          if(u.mana<5){b.note(`${u.name}: [${c.name}] 마력 부족으로 미발동 (${u.mana}/5)`);return;}
          b.executeEffectAction({action:'SPEND_MANA',value:5},u,u);
          heal(b,u,target,target.maxHp*.2);
          return;
        }
        switch(t){
          case 'ON_USE':
            struck.delete(c);
            if(c.id===C.flat.id)b.apply(u,'BREATH',{potency:1});
            if(c.id===C.disarm.id)b.reserveKeyword(u,'HASTE',1);
            if(c.id===C.mend.id){heal(b,u,v,15+Math.floor((v.maxHp-v.hp)*.2));regen(b,u,b.friends(u),1);}
            if(c.id===C.rescue.id){
              regen(b,u,b.friends(u),2);
              for(const a of others(b,u))if(a.hp*2<=a.maxHp)heal(b,u,a,10);
            }
            break;
          case 'ON_EVADE_SUCCESS':
            if(c.id===C.parry.id){b.reserveKeyword(u,'HASTE',1);b.reserveKeyword(u,'BREATH',2);}
            break;
          case 'ON_ATTACKED':
            if(c.id===C.answer.id)b.apply(u,'SHIELD',{potency:10});
            break;
          case 'ON_HIT_TAKEN':
            if(c.id===C.answer.id){struck.add(c);b.note(`${u.name}: [${c.name}] 피격 · 위력 +2`);b.reserveKeyword(v,'DAMAGE_DOWN',1);}
            break;
          case 'ON_CLASH_WIN':
            if(!attack(c))break;
            if(c.id===C.flat.id){
              const list=others(b,u);
              if(list.length)regen(b,u,[list[Math.floor(b.rng()*list.length)]],1);
            }
            if(isSever(c))for(const e of b.opponents(u))b.apply(e,'VULNERABLE',{potency:1,sourceId:u.id});
            if(sealed(u))break;
            b.auditEffect(u,P.light.name,()=>regen(b,u,b.friends(u),1));
            if(!u.saint&&x.attackUse){
              x.attackUse.powerBonus=(x.attackUse.powerBonus??0)-5;
              b.note(`${u.name}: [${P.harmony.name}] 합 승리 · [${c.name}] 위력 -5`);
            }
            break;
          case 'ON_CLASH_LOSE':
            if(isSever(c)){b.reserveKeyword(u,'VULNERABLE',5);b.reserveKeyword(u,'PARALYSIS',1);}
            break;
          case 'ON_HIT':
            if(c.id===C.flat.id)for(const a of b.friends(u))heal(b,u,a,2);
            if(c.id===C.disarm.id){b.apply(v,'BLEED',{potency:1});b.reserveKeyword(v,'ATTACK_DOWN',2);}
            if(c.id===C.answer.id)heal(b,u,lowest(others(b,u)),5);
            if(isSever(c)){
              b.dealEffectDamage(u,v,x.damagePower*.2,{ignoreMitigation:true,ignoreShield:true,exact:true,noShare:true,kind:'CARD_EFFECT',label:c.name+' · 고정 피해'});
              heal(b,u,u,20);
            }
            if(attack(c)&&!sealed(u))b.auditEffect(u,P.light.name,()=>heal(b,u,lowest(b.friends(u)),3));
            break;
        }
      }
    }
  };
  const api={hero,cards:C,saint,passivesOf,damage,spares,check,isSever,mend:C.mend.id};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.Lapucelle=api;
})(typeof window!=='undefined'?window:globalThis);
