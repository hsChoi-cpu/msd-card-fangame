(function(root:any){
  const {cards:C,passives,keywords}=root.Raid690Data??require('./v690-data.js');
  const ST='SKADI_STANCE', AIM='SKADI_AIM', MARK='SKADI_MARK';
  const SOUL='REAPER_SOUL', WILL='REAPER_WILL', DEL='REAPER_DELUSION';
  const limits={[ST]:1,[AIM]:4,[MARK]:1,[SOUL]:20,[WILL]:1,[DEL]:1};
  const negative=new Set('IDEAL ATTACK_DOWN DEFENSE_DOWN POWER_DOWN BIND VULNERABLE DAMAGE_DOWN BLEED BURN RUPTURE POISON CORROSION DISTRACTION MANA_BACKFLOW MANA_LEAK LOCKDOWN PARALYSIS INCAPACITATED'.split(' '));
  const put=(u:Combatant,id:string,n:number,sourceId=u.id)=>{
    if(n<=0)delete u.keywords[id];
    else u.keywords[id]={potency:Math.min(limits[id],n),count:null,sourceId};
  };
  const alone=(b:HeroBattleContext,u:Combatant)=>!b.allies.some(a=>a!==u&&a.hp>0&&a.side===u.side);
  const sniping=(b:HeroBattleContext,u:Combatant)=>u?.id==='skadi'&&b.kw(u,ST)>0;
  const family=[C.close.id,C.long.id,C.pierce.id];
  const switches=[C.ready.id,C.return.id];
  // A physical card keeps its uid, generated status and cost modifiers. The current
  // action is locked until disposal, even when consuming aim changes other copies.
  function sync(b:HeroBattleContext,u:Combatant){
    if(u?.id!=='skadi')return;
    const active=sniping(b,u);
    const shot=active?(b.kw(u,AIM)>=3?C.pierce:C.long):C.close;
    let changed=0;
    for(const card of [...u.deck,...u.discard,...u.hand]){
      if(u.slots.some(s=>s._executingCard===card)||card===u.firing)continue;
      const next=family.includes(card.id)?shot:switches.includes(card.id)?(active?C.return:C.ready):null;
      if(next&&next.id!==card.id){Object.assign(card,structuredClone(next));changed++;}
      if(['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(card.type))card.unclashable=active;
    }
    if(changed)b.note('스카디: 자세 카드 및 근거리 사격 계열 변환 '+changed+'장 · '+shot.name);
  }
  function gainAim(b:HeroBattleContext,u:Combatant){
    if(!sniping(b,u)||b.kw(u,AIM)>=4)return;
    if(u.aimTurn===b.turn){b.note('스카디: 조준 추가 획득 차단 · 턴당 1');return;}
    u.aimTurn=b.turn;
    put(u,AIM,b.kw(u,AIM)+1);b.note('스카디: 조준 1 획득');sync(b,u);
  }
  function leave(b:HeroBattleContext,u:Combatant,reason:string){
    delete u.keywords[ST];delete u.keywords[AIM];
    for(const target of b.units())if(target.keywords[MARK]?.sourceId===u.id)delete target.keywords[MARK];
    b.note('스카디: '+reason+' · 저격 자세 해제, 조준 및 표식-저격 대상 제거');sync(b,u);
  }
  function enter(b:FieldContext,u:Combatant,v:Combatant){
    put(u,ST,1);put(v,MARK,1,u.id);
    b.note('스카디: 저격 자세 진입 · '+v.name+' 표식-저격 대상 부여');
    gainAim(b,u);sync(b,u);
    for(const s of u.slots)s.targetIntentId=null;
    b.retargetSniper();
    for(const s of u.slots){
      const c=u.hand.find(x=>x.uid===s.cardUid);
      if(c&&defense(c)){b.unassign(s.id);b.note('저격 자세 · '+c.name+' 장착 해제');}
    }
  }
  const defense=(c:CardDefinition)=>['EVADE','COUNTER','GUARD'].includes(c.type);
  const savedAim=new WeakMap<CardDefinition,number>();
  const aim=(b:HeroBattleContext,u:Combatant,c:CardDefinition)=>savedAim.get(c)??b.kw(u,AIM);
  function start(b:FieldContext){
    const u=b.getUnit('skadi');
    if(u?.hp>0){
      if(u.keywords[ST]&&alone(b,u))leave(b,u,'단독 생존 강제 복귀');
      if(sniping(b,u)){
        b.apply(u,'HASTE',{potency:5,immediate:true});b.apply(u,'DAMAGE_UP',{potency:2});
        if(!b.kw(u,AIM))gainAim(b,u);
      }
      sync(b,u);
      if(Object.entries(u.keywords).some(([k,v])=>negative.has(k)&&v.count!=null&&v.count!==v.potency)){
        (u as any).symmetryTurn=b.turn;b.note('대칭 강박: 부정 키워드 위력·횟수 불일치 · 사고 분산 3');b.apply(u,'DISTRACTION',{potency:3});
      }
    }
    for(const ally of b.allies)if(ally.hp>0&&b.kw(ally,WILL))b.apply(ally,'DAMAGE_UP',{potency:3});
    const r=b.getUnit('reaper');
    if(!(r?.hp>0))return;
    r.hitsTaken=0;r.prayed=false;
    if(b.kw(r,DEL))for(const k of ['POWER_UP','DAMAGE_UP','HASTE'])b.apply(r,k,{potency:4,immediate:true});
    if(b.keywordActive(r,SOUL)&&b.friends(r).some(s=>spirits.some(d=>d.id===s.summon?.id)))b.apply(r,'DAMAGE_DOWN',{potency:1});
  }
  const skadi:PlayableHero={
    id:'skadi',name:'스카디',role:'',symbol:'◈',color:'#9bbcec',maxHp:115,maxMana:26,manaRegen:2,recoverAtEnd:true,speed:[2,6],
    deck:[C.close,C.close,C.close,C.burst,C.burst,C.multi,C.evade,C.evade,C.counter,C.focus],
    generatedCards:[C.long,C.pierce,C.ready,C.return],passives:passives.skadi,
    keywords:[ST,MARK,AIM,'BLEED','BREATH','BIND','ATTACK_DOWN','HASTE','DAMAGE_UP','DISTRACTION'],
    rules:{
      onTurnHand(b,u){
        sync(b,u);
        if(!b.keywordActive(u,ST))return;
        if(!u.hand.some(c=>switches.includes(c.id))){
          const c=b.createCard(u,sniping(b,u)?C.return:C.ready);
          b.note('스카디: '+c.name+' 생성');
        }
        if(b.kw(u,AIM)===4&&!u.hand.some(c=>c.id===C.pierce.id)){
          const i=u.deck.findIndex(c=>c.id===C.pierce.id);
          if(i>=0){u.hand.push(...u.deck.splice(i,1));b.note('장거리 지원 사격: 강화 사격을 덱에서 손패로 이동');}
        }
        return true;
      },
      cardPower(b,u,c){
        if(c.id===C.pierce.id)return 4*aim(b,u,c);
        if(c.id===C.evade.id)return (b.kw(u,'BREATH')>=5?2:0)+Number(b.kw(u,'HASTE')>0);
        return sniping(b,u)?c.id===C.burst.id?-2:c.id===C.multi.id?-3:0:0;
      },
      cardDamage(b,u,c){
        const n=aim(b,u,c);
        return .05*n+(n===4&&c.id===C.pierce.id ? 0.2 : 0);
      },
      onEffect(b,u,c,t,v,x){
        if(t==='ON_USE'){
          switch(c.id){
            case C.ready.id:enter(b as FieldContext,u,v);break;
            case C.return.id:leave(b,u,'전장 복귀');break;
            case C.close.id:b.apply(u,'BREATH',{potency:2});break;
            case C.long.id:case C.multi.id:b.apply(u,'BREATH',{potency:2,count:2});break;
            case C.pierce.id:{
              const n=b.kw(u,AIM);
              u.firing=c;savedAim.set(c,n);
              b.note('강화 사격: 조준 '+n+' 소모 · 위력 +'+4*n+' · 피해량 +'+(5*n+(n===4?20:0))+'%');
              delete u.keywords[AIM];if(n)b.apply(u,'BREATH',{potency:n*5});
              gainAim(b,u);sync(b,u);break;
            }
            case C.burst.id:b.apply(u,'BREATH',{count:3});break;
            case C.evade.id:b.reserveKeyword(u,'HASTE',1);break;
            case C.focus.id:b.reserveKeyword(u,'BREATH',3,2);b.reserveKeyword(u,'BIND',1);break;
          }
        }
        if(t==='ON_EVADE_SUCCESS'&&c.id===C.evade.id)b.apply(u,'BREATH',{potency:1});
        if(t==='ON_HIT_TAKEN'&&c.id===C.counter.id&&u.parryTurn!==b.turn){
          u.parryTurn=b.turn;b.apply(u,'DAMAGE_UP',{potency:2});
        }
        if(t==='ON_HIT'){
          switch(c.id){
            case C.close.id:b.apply(v,'BLEED',{potency:1});break;
            case C.long.id:case C.multi.id:b.apply(v,'BLEED',{potency:2});break;
            case C.pierce.id:b.apply(v,'BLEED',{potency:4,count:3});b.apply(v,'ATTACK_DOWN',{potency:1});b.reserveKeyword(v,'BIND',2);break;
            case C.burst.id:b.apply(v,'BLEED',x.hitIndex?{count:2}:{potency:1});break;
            case C.counter.id:b.reserveKeyword(u,'HASTE',1);break;
          }
        }
      }
    }
  };
  function finish(b:HeroBattleContext,u:Combatant,c:CardDefinition){
    if(u?.id!=='skadi')return;
    savedAim.delete(c);if(u.firing===c)delete u.firing;
    sync(b,u);
  }
  function soul(b:HeroBattleContext,r:Combatant,delta:number,source:string){
    if(!r||r.hp<=0||!b.keywordActive(r,SOUL))return;
    if(delta>0&&b.kw(r,DEL)){b.note(source+' · 망념으로 혼령 획득 차단');return;}
    const old=b.kw(r,SOUL);put(r,SOUL,old+delta);
    b.note('리퍼 ['+source+'] 혼령 '+old+' → '+b.kw(r,SOUL));
  }
  const spirits:SummonDefinition[]=['archer','soldier'].map(id=>{
    const bow=id==='archer';
    return {id,name:bow?'혼령 궁수':'혼령 병사',maxHp:bow?10:17,speed:bow?[3,5]:[1,4],
      cards:[bow?C.arrow:C.sword],passives:passives[id],pattern:passives[id][1].description,
      limit:1,followDeath:true,cancelOnDeath:true,
      chooseTarget(b,u,targets){
        const hp=(bow?Math.min:Math.max)(...targets.map(t=>t.hp));
        const ties=targets.filter(t=>t.hp===hp);
        return ties[b.randint(0,ties.length-1)];
      },
      onDeath(b,u){
        const last=()=>{
          b.note(u.name+'('+u.id+') 유언 발동');
          for(const v of b.opponents(u))b.apply(v,bow?'BIND':'DAMAGE_DOWN',{potency:bow?2:1,sourceId:u.id,immediate:true});
        };
        if(bow){b.note('혼령 궁수 유언 · 다음 턴 예약');b.deferred.push(last);}else last();
      }};
  });
  const available=(b:FieldContext,u:Combatant)=>spirits.filter(d=>b.canSummon(u,d));
  function useError(b:FieldContext,u:Combatant,c:CardDefinition){
    if(!c)return '';
    if(sniping(b,u)&&defense(c))return '저격 자세에서는 수비 카드를 사용할 수 없습니다.';
    if(switches.includes(c.id)&&!b.keywordActive(u,ST))return '천리안이 봉인되었습니다.';
    if(c.id===C.ready.id&&alone(b,u))return '다른 아군 마법소녀가 필요합니다.';
    if(c.id===C.summon.id){
      if(b.kw(u,SOUL)<4)return '혼령이 4 이상이어야 합니다.';
      if(!available(b,u).length)return '소환 가능한 개체가 없습니다.';
    }
    return '';
  }
  const reaper:PlayableHero={
    id:'reaper',name:'리퍼',role:'',symbol:'◈',color:'#c1a6dc',maxHp:104,maxMana:24,manaRegen:0,recoverAtEnd:true,speed:[1,6],
    deck:[C.summon,C.summon,C.touch,C.touch,C.harvest,C.harvest,C.dirge,C.prayer,C.split,C.split],
    passives:passives.reaper,generatedCards:[C.final],
    keywords:[SOUL,WILL,DEL,'DEFENSE_DOWN','VULNERABLE','BIND','SHIELD','DAMAGE_DOWN','DAMAGE_UP','POWER_UP','HASTE','PARALYSIS','POWER_DOWN','LOCKDOWN'],
    rules:{
      cardPower(b,u,c){
        if(c.id===C.touch.id&&b.kw(u,SOUL)>=5)return 2;
        return c.id===C.dirge.id&&(b as FieldContext).girlDied?5:0;
      },
      cardDamage:(b,u,c)=>c.id===C.dirge.id&&b.kw(u,SOUL)>=4 ? 0.3 : 0,
      onEffect(b,u,c,t,v){
        const f=b as FieldContext;
        if(t==='ON_BATTLE_START'&&c.id==='reaper-spirit')soul(b,u,10,'혼령주술');
        if(t==='ON_USE'){
          if(c.id===C.summon.id){
            const list=available(f,u);
            if(list.length&&f.reserveSummon(u,list[b.randint(0,list.length-1)]))soul(b,u,-4,c.name);
          }
          if(c.id===C.touch.id){
            if(b.kw(u,SOUL)>=3){soul(b,u,-2,c.name);b.apply(v,'DEFENSE_DOWN',{potency:1});}
            else b.note('죽음의 손길 · 혼령 부족으로 사용 시 효과 미발동');
          }
          if(c.id===C.prayer.id)u.prayed=true;
          if(c.id===C.final.id)soul(b,u,-20,c.name);
        }
        if(t==='BEFORE_COUNTER_HIT'&&c.id===C.split.id)b.apply(u,'SHIELD',{potency:b.kw(u,SOUL)*2});
        if(t==='ON_CLASH_WIN'&&[C.harvest.id,C.dirge.id].includes(c.id))soul(b,u,1,c.name+' 합 승리');
        if(t==='ON_HIT'){
          if(c.id==='reaper-warmth'&&b.kw(u,DEL))soul(b,u,-2,'망념 · 리퍼 적중');
          if(c.id===C.touch.id){b.apply(v,'DEFENSE_DOWN',{potency:1});b.reserveKeyword(v,'VULNERABLE',1);b.reserveKeyword(v,'BIND',2);}
          if(c.id===C.harvest.id){soul(b,u,1,c.name+' 적중');b.apply(v,'VULNERABLE',{count:2});}
          if(c.id===C.dirge.id)b.apply(v,'VULNERABLE',{potency:3});
          if(c.id===C.split.id)b.apply(v,'DEFENSE_DOWN',{potency:2});
          if(c.id===C.final.id){
            b.apply(v,'PARALYSIS',{potency:4});b.apply(v,'DAMAGE_DOWN',{potency:4,count:4});
            b.apply(v,'POWER_DOWN',{potency:4});b.apply(v,'LOCKDOWN',{potency:1});
          }
        }
      }
    }
  };
  function save(b:FieldContext,u:Combatant){
    if(!b.allies.includes(u))return false;
    if(b.kw(u,WILL)||b.kw(u,DEL)){b.note(u.name+' 사망 유예 유지 · 체력 1');return true;}
    const r=b.getUnit('reaper');
    if(!(r?.hp>0))return false;
    b.note(u.name+' 죽음에 이르는 피해');
    if(!b.keywordActive(r,SOUL)){b.note('리퍼 봉인 · 사망 유예 불가');return false;}
    if(u===r){
      if(r.warmthUsed)return false;
      r.warmthUsed=true;r.hp=1;soul(b,r,20,'떠나보낸 ■■의 온기');
      for(const key of Object.keys(r.keywords))if(negative.has(key))
        b.executeEffectAction({action:'REMOVE_KEYWORD',keyword:key},r,r);
      if(alone(b,r)){
        put(r,DEL,1);b.restoreMana(r,r.maxMana);b.createCard(r,C.final);
        b.note('망념(妄念) 획득 · 사망 유예 · '+C.final.name+' 생성');return true;
      }
    }else{
      if(b.kw(r,SOUL)<5){b.note('회상 · 혼령 부족으로 사망 유예 불가');return false;}
      soul(b,r,-5,'회상 → '+u.name);u.hp=1;b.restoreMana(u,u.maxMana);
    }
    put(u,WILL,1,r.id);b.support?.(u,r);
    u.will={turn:b.turn,reason:u===r?'온기':'회상',sourceId:r.id};
    b.note(u.name+' 의지 · '+u.will.reason+' 사망 유예 · '+(b.turn+1)+'턴 종료 예정');
    return true;
  }
  function death(b:FieldContext,u:Combatant){
    if(u.id==='skadi'&&u.keywords[ST])leave(b,u,'전투 불능');
    if(!b.allies.includes(u))return;
    b.girlDied=true;
    const r=b.getUnit('reaper');
    if(r!==u)soul(b,r,4,u.name+' 사망');
  }
  function end(b:FieldContext){
    const u=b.getUnit('skadi'),r=b.getUnit('reaper');
    if(u?.hp>0&&sniping(b,u))gainAim(b,u);
    for(const ally of b.allies)if(ally.hp>0&&b.kw(ally,WILL)&&ally.will?.turn<b.turn){
      const forced=ally.will.reason==='회상';
      delete ally.keywords[WILL];delete ally.will;b.note(ally.name+' 의지 종료');
      if(forced)b.forceDeath(ally,'회상 · 의지 종료');
    }
    if(!(r?.hp>0)||!b.keywordActive(r,SOUL))return;
    if(r.prayed)soul(b,r,Math.min(3,r.hitsTaken),'안식을 위한 기도');
    if(b.kw(r,DEL))soul(b,r,-4,'망념 · 턴 종료');
    b.note('혼령주술 · 마력 +'+b.restoreMana(r,b.kw(r,SOUL)));
    if(b.kw(r,DEL)&&!b.kw(r,SOUL)){delete r.keywords[DEL];b.forceDeath(r,'망념 제거');}
  }
  const api={start,end,death,save,sync,finish,useError,sniping,skadi,reaper,keywords,limits,spirits,gainAim,soul};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.Raid690=api;
})(typeof window!=='undefined'?window:globalThis);
