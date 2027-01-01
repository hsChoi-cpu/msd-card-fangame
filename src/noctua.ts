// Noctua. Turn counters live on the combatant; per-use card state is keyed by the physical card.
(function(root:any){
  const HEM='NOCTUA_HEMORRHAGE';
  const limits={[HEM]:5};
  const keywords:Record<string,{name:string;tooltip:string;flavor?:string}>={
    [HEM]:{name:'과다출혈',
      tooltip:'-최댓값 5\n이 키워드를 보유한 대상의 출혈이 발동하였다면\n출혈 위력 1, 출혈 횟수 1을 얻음.\n이 키워드를 보유한 대상은 수치당\n녹투아에게 받는 피해량이 5% 증가함.\n턴 종료 시 수치가 1 감소함.',
      flavor:'"아아... 느껴지는가? 피가 튀기는 소리, 살이 갈라지는 감각..."\n"이것이야말로 살아있다는 증거가 아니겠는가!"'}
  };
  const card=(id:string,name:string,type:CardType,power:number,manaCost:number,description:string,extra:Partial<CardDefinition>={}):CardDefinition=>
    ({id:'noctua-'+id,name,type,power,manaCost,description,effects:[],...extra});
  const C={
    draw:card('draw','발도-殺','ATTACK',14,0,'[합 승리 시] 호흡 2 얻음.\n[적중 시] 출혈 횟수 2 부여.'),
    quick:card('quick','쾌검','ATTACK',15,1,'[사용 시] 다음 턴 시작 시 신속 1 얻음.\n[합 승리 시] 대상의 슬롯의 속도가 자신보다 빨랐다면 호흡 2 얻음.\n[적중 시] 호흡 횟수 1 얻음.\n[적중 시] 출혈 횟수 2 부여. 이 카드가 장착된 슬롯의 속도가 8이상이었다면 과다출혈 1 부여.'),
    thrust:card('thrust','첨검','ATTACK',15,1,'신속을 보유하고 있다면 이 카드의 위력 1 증가.\n[사용 시] 호흡 횟수 2 얻음.\n[적중 시] 출혈 1, 취약 1 부여.'),
    sever:card('sever','절명(絶命)','ATTACK',17,2,'대상의 현재 체력이 최대 체력의 40%이하라면 이 카드의 피해량 +40%\n대상의 출혈 위력과 횟수의 합이 10이상이라면 이 카드의 위력 4 증가.\n[합 승리 시] 호흡 위력 2, 호흡 횟수 1 얻음.\n[적중 시] 출혈 2, 과다출혈 1 부여.\n[적 처치 시] 호흡 5 얻음. 다음 턴 시작 시 공격력 증가 2 얻음.',{flavor:'"목을 내놓아라!"'}),
    carnage:card('carnage','시산혈하(尸山血河)','AREA_ATTACK',15,3,'[합 시작 전] 대상이 과다출혈을 보유하고 있다면 이 카드의 위력 5 증가.\n[적중 시] 출혈 위력 3, 출혈 횟수 2 부여.\n[적중 시] 대상의 과다출혈이 최대치라면 이 카드 재사용.(턴 당 1회)'),
    lure:card('lure','본녀에게 오시게나','SPECIAL',0,2,'[사용 시] 취약 4 얻음. 지정한 대상에게 도발-녹투아 부여.\n[사용 시] 손 패에 육참골단(肉斬骨斷)을 생성함.',{specialTarget:'ENEMY'}),
    laugh:card('laugh','꺄하하하하-!!','COUNTER',14,1,'[피격 시] 다음 턴 시작 시 취약 1, 피해량 증가 1, 신속 2 얻음.\n[적중 시] 과다출혈 1 부여.'),
    flesh:card('flesh','육참골단(肉斬骨斷)','COUNTER',20,0,'이 카드는 턴 종료 시 손패에서 소멸함.\n이 카드의 공격은 반드시 치명타로 적중함.\n이 카드를 슬롯에 장착하였다면 이번 턴 동안 받는 피해 +10%\n[피격 시] 대상이 도발-녹투아를 보유하고 있다면 이 카드의 위력이 5 증가함.\n[적중 시] 출혈 2 부여.\n[적중 시] 다음 턴 시작 시 마비 3, 피해량 감소 2 부여.',
      {expiresAtTurnEnd:true,flavor:'"살을 내어서라도 뼈를 취한다... 그것이 본녀의 스승의 가르침이었지."'})
  };
  const passive=(id:string,name:string,description:string,flavor?:string):CardDefinition=>
    ({id:'noctua-'+id,name,type:'SPECIAL',power:0,effects:[],description,...(flavor?{flavor}:{})});
  const passives=[
    passive('sense','초감각','자신보다 속도가 높은 슬롯에 장착된 카드와 합을 진행할 시\n자신의 카드 위력이 2 증가함.\n공격 대상이 보유한 출혈 위력당 가하는 피해량 +2%. (최대 30%)\n과다출혈을 보유한 대상에게 가하는 치명타 피해량 +20%.','"눈이 보이지 않아도, 그대의 약점은 전부 느껴진다네."'),
    passive('ecstasy','피와 고통의 희열','적이 보유한 출혈이 발동할 때마다 호흡 1 얻음. (턴 당 최대 5회)\n과다출혈을 보유한 대상의 출혈이 발동하였다면 추가로 호흡 횟수 1 얻음.(턴 당 최대 3회)\n턴 종료 시 전장에 존재하는 모든 출혈의 위력과 횟수의 합이 40 이상이라면 다음 턴 시작 시 흡혈 3을 얻음.','"가학적인 본능의 해방."'),
    passive('iai','발도술','매 턴 자신이 처음으로 사용하는 공격 카드의 위력 3 증가.\n해당 공격이 치명타로 적중하였다면 대상에게 과다출혈 1 부여.'),
    passive('blind','맹인','초감각이 비활성화되었다면 속도가 1로 고정됨.','"쯧... 이런 낭패가..."')
  ];
  const attack=(c?:CardDefinition)=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(c?.type);
  const sealed=(u:Combatant)=>!!u?.keywords.EDEN_CHAIN?.potency;
  const self=(u:Combatant)=>u?.id==='noctua';
  const slotSpeed=new WeakMap<CardDefinition,number>();
  const provoked=new WeakSet<CardDefinition>();

  function hemorrhage(b:HeroBattleContext,u:Combatant,t:Combatant,n=1){
    if(!t||t.hp<=0||sealed(u))return;
    t.keywords[HEM]={potency:Math.min(limits[HEM],(t.keywords[HEM]?.potency??0)+n),count:null,sourceId:u.id};
    b.note(`${u.name} → ${t.name}: 과다출혈 ${n} 부여 · 현재 ${t.keywords[HEM].potency}/${limits[HEM]}`);
  }
  // Called for every card use, before its effects. Marks the first attack of the turn, even if its clash is lost.
  function use(b:HeroBattleContext,u:Combatant,c:CardDefinition,speed:number){
    if(!self(u))return;
    slotSpeed.set(c,speed);provoked.delete(c);
    if(attack(c)&&!sealed(u)&&u.iaiTurn!==b.turn){
      u.iaiTurn=b.turn;u.iaiCard=c;
      b.note(`${u.name}: [발도술] 이번 턴 첫 공격 [${c.name}] · 위력 +3`);
    }
  }
  // Planning preview: only the attack that is certain to be used first shows the bonus.
  function drawsFirst(b:FieldContext,u:Combatant,c:CardDefinition):boolean{
    if(b.status!=='PLANNING')return u.iaiTurn===b.turn&&u.iaiCard===c;
    return u.iaiTurn!==b.turn&&leads(b,u,c);
  }
  function leads(b:FieldContext,u:Combatant,c:CardDefinition):boolean{
    if(!c.uid)return false;
    const timing=(s:AlliedActionSlot)=>Math.max(s.speed,b.allIntents().find(i=>i.id===s.targetIntentId)?.speed??0);
    const mine=u.slots.find(s=>s.cardUid===c.uid);
    const others=u.slots.filter(s=>s!==mine&&s.cardUid&&attack(u.hand.find(x=>x.uid===s.cardUid)));
    return others.every(s=>mine&&timing(s)<timing(mine));
  }
  function power(b:FieldContext,u:Combatant,c:CardDefinition,t?:Combatant):number{
    if(!self(u))return 0;
    let n=attack(c)&&!sealed(u)&&drawsFirst(b,u,c)?3:0;
    if(c.id===C.thrust.id&&b.kw(u,'HASTE')>0)n+=1;
    if(c.id===C.sever.id&&t&&b.kw(t,'BLEED')&&b.kw(t,'BLEED')+(t.keywords.BLEED?.count??0)>=10)n+=4;
    if(provoked.has(c))n+=5;
    return n;
  }
  // Bonuses fixed before the clash. They stay on the card for the attack that follows.
  const outpaced=(u:Combatant,own:number,foe:number)=>self(u)&&!sealed(u)&&foe>own?2:0;
  const bloodbath=(b:HeroBattleContext,c:CardDefinition,t:Combatant)=>c.id===C.carnage.id&&b.kw(t,HEM)>0?5:0;
  function clashPreview(b:HeroBattleContext,u:Combatant,c:CardDefinition,t:Combatant,intent?:BossIntent,slot?:AlliedActionSlot):number{
    if(!self(u)||!intent)return 0;
    const own=slot??u.slots.find(s=>s.cardUid===c.uid);
    return (own?outpaced(u,own.speed,intent.speed):0)+bloodbath(b,c,t);
  }
  function damage(b:HeroBattleContext,u:Combatant,t:Combatant,c:CardDefinition):number{
    if(!self(u))return 0;
    return (sealed(u)?0:.02*Math.min(15,b.kw(t,'BLEED')))+(c.id===C.sever.id&&t.hp*100<=t.maxHp*40?.4:0);
  }
  const surelyCritical=(u:Combatant,c:CardDefinition)=>self(u)&&c.id===C.flesh.id;
  const criticalBonus=(b:HeroBattleContext,u:Combatant,t:Combatant)=>self(u)&&!sealed(u)&&b.kw(t,HEM)>0?.2:0;
  const exposed=(b:HeroBattleContext,t:Combatant)=>self(t)&&t.fleshTurn===b.turn?.1:0;
  const received=(b:HeroBattleContext,u:Combatant,t:Combatant)=>(self(u)?.05*b.kw(t,HEM):0)+exposed(b,t);
  // The equipped card is fixed once the turn starts resolving.
  function commit(b:FieldContext){
    const u=b.getUnit('noctua');
    if(!u||!u.slots.some(s=>s.cardUid&&u.hand.find(c=>c.uid===s.cardUid)?.id===C.flesh.id))return;
    u.fleshTurn=b.turn;b.note(`${u.name}: [${C.flesh.name}] 장착 · 이번 턴 받는 피해 +10%`);
  }
  function limited(b:HeroBattleContext,u:Combatant,key:string,max:number):boolean{
    if(u[key]?.turn!==b.turn)u[key]={turn:b.turn,count:0};
    return u[key].count<max&&!!++u[key].count;
  }
  function bled(b:HeroBattleContext,t:Combatant,excessive:boolean){
    const u=b.getUnit('noctua');
    if(!(u?.hp>0)||sealed(u)||u.side===t.side)return;
    b.auditEffect(u,'피와 고통의 희열',()=>{
      if(limited(b,u,'ecstasy',5))b.apply(u,'BREATH',{potency:1});
      if(excessive&&limited(b,u,'frenzy',3))b.apply(u,'BREATH',{count:1});
    });
  }
  function end(b:FieldContext){
    const u=b.getUnit('noctua');
    if(!u)return;
    if(u.hp>0&&!sealed(u)){
      const sum=b.units().filter(t=>t.hp>0&&t.keywords.BLEED).reduce((n,t)=>n+t.keywords.BLEED.potency+t.keywords.BLEED.count,0);
      if(sum>=40)b.auditEffect(u,'피와 고통의 희열',()=>{
        b.note(`${u.name}: 전장의 출혈 합 ${sum} · 흡혈 3 예약`);b.reserveKeyword(u,'LIFESTEAL',3);
      });
    }
    for(const t of b.units())if(b.keywordActive(t,HEM)&&t.keywords[HEM]&&--t.keywords[HEM].potency<=0)delete t.keywords[HEM];
  }
  const hero:PlayableHero={
    id:'noctua',name:'녹투아',role:'',symbol:'◈',color:'#e0525b',maxHp:138,maxMana:24,manaRegen:2,recoverAtEnd:true,speed:[3,6],
    deck:[C.draw,C.draw,C.quick,C.quick,C.thrust,C.sever,C.carnage,C.lure,C.laugh,C.laugh],
    generatedCards:[C.flesh],passives,
    keywords:[HEM,'BLEED','BREATH','HASTE','VULNERABLE','TAUNT','DAMAGE_UP','ATTACK_UP','LIFESTEAL','PARALYSIS','DAMAGE_DOWN'],
    rules:{
      onEffect(b,u,c,t,v,x){
        switch(t){
          case 'ON_USE':
            if(c.id===C.quick.id)b.reserveKeyword(u,'HASTE',1);
            if(c.id===C.thrust.id)b.apply(u,'BREATH',{count:2});
            if(c.id===C.lure.id){
              b.apply(u,'VULNERABLE',{potency:4});
              (b as FieldContext).provoke(v,u);
              b.createCard(u,C.flesh);
            }
            break;
          case 'BEFORE_CLASH':
            if(c.id==='noctua-sense')x.powerBonus+=outpaced(u,x.ownSpeed,x.foeSpeed);
            x.powerBonus+=bloodbath(b,c,v);
            break;
          case 'ON_CLASH_WIN':
            if(c.id===C.draw.id||(c.id===C.quick.id&&x.foeSpeed>x.ownSpeed))b.apply(u,'BREATH',{potency:2});
            if(c.id===C.sever.id)b.apply(u,'BREATH',{potency:2,count:1});
            break;
          case 'ON_HIT_TAKEN':
            if(c.id===C.laugh.id){b.reserveKeyword(u,'VULNERABLE',1);b.reserveKeyword(u,'DAMAGE_UP',1);b.reserveKeyword(u,'HASTE',2);}
            if(c.id===C.flesh.id&&v.keywords.TAUNT?.sourceId===u.id){provoked.add(c);b.note(`${u.name}: [${c.name}] 도발-${u.name} 대상 · 위력 +5`);}
            break;
          case 'ON_HIT':
            if(x.critical&&u.iaiTurn===b.turn&&u.iaiCard===c)hemorrhage(b,u,v);
            switch(c.id){
              case C.draw.id:b.apply(v,'BLEED',{count:2});break;
              case C.quick.id:
                b.apply(u,'BREATH',{count:1});b.apply(v,'BLEED',{count:2});
                if(slotSpeed.get(c)>=8)hemorrhage(b,u,v);
                break;
              case C.thrust.id:b.apply(v,'BLEED',{potency:1});b.apply(v,'VULNERABLE',{potency:1});break;
              case C.sever.id:b.apply(v,'BLEED',{potency:2});hemorrhage(b,u,v);break;
              case C.carnage.id:
                b.apply(v,'BLEED',{potency:3,count:2});
                if(b.kw(v,HEM)>=limits[HEM]&&u.carnageTurn!==b.turn){u.carnageTurn=b.turn;u.carnageAgain=true;}
                break;
              case C.laugh.id:hemorrhage(b,u,v);break;
              case C.flesh.id:
                b.apply(v,'BLEED',{potency:2});b.reserveKeyword(v,'PARALYSIS',3);b.reserveKeyword(v,'DAMAGE_DOWN',2);break;
            }
            break;
          case 'ON_ATTACK_END':
            // The whole area attack repeats once every target of the first swing has been hit.
            if(c.id===C.carnage.id&&u.carnageAgain){
              u.carnageAgain=false;
              if(u.hp>0&&b.boss.hp>0){b.note(`${u.name}: [${c.name}] 과다출혈 최대치 · 재사용`);b.executeAdditionalAttack(u,v,c);}
            }
            break;
          case 'ON_KILL':
            if(c.id===C.sever.id){b.apply(u,'BREATH',{potency:5});b.reserveKeyword(u,'ATTACK_UP',2);}
            break;
        }
      }
    }
  };
  const api={hero,cards:C,keywords,limits,HEM,leads,use,power,clashPreview,damage,surelyCritical,criticalBonus,exposed,received,commit,bled,end,
    blind:(u:Combatant)=>self(u)&&sealed(u),protectedKeyword:(id:string)=>id===HEM};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.Noctua=api;
})(typeof window!=='undefined'?window:globalThis);
