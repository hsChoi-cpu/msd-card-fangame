(function(root:any){
  const id='ts', gearId='TS_GEAR', ammoId='TS_AMMO';
  const keywords={
    [gearId]:{name:'기어',color:'#ffbc83',tooltip:'-최솟값 1, 최댓값 5\n매 턴 시작 시 (수치-1)x3의 신속을 얻음.\n수치가 최댓값이라면 턴 종료시 티에스가 자신이 보유한 신속/2만큼 고정 피해를 입음.\n(이 피해는 보호막으로 상쇄할 수 없음.)'},
    [ammoId]:{name:'탄환',color:'#e7c98d',tooltip:'-최댓값 6\n특정 카드 사용 시 소모됨.',flavor:'"방아쇠는 심판을 내린다."'}
  };

  function card(id:string,name:string,type:CardType,power:number,manaCost:number,description:string,
    options:Partial<CardDefinition>={}):CardDefinition {
    return {id:'ts-'+id,name,type,power,manaCost,description,effects:[],...options};
  }
  function hit(keyword:KeywordId,potency:number,hitNumbers?:number[]):CardEffect {
    return {trigger:'ON_HIT',action:'APPLY_KEYWORD',target:'TARGET',keyword,potency,hitNumbers};
  }
  const aimed=card('aimed','지향 사격','ATTACK',11,0,
    '신속의 수치만큼 이 카드의 위력이 증가함.(최대 6)\n[사용 시] 탄환 1 소모. 기어의 단계가 4단계 이상이라면 화상 1 얻음.\n[적중 시] 화상 2 부여. 신속 1 얻음.',{effects:[hit('BURN',2)]});
  const rapid=card('rapid','속사','MULTI_ATTACK',12,1,
    '신속의 수치만큼 이 카드의 위력이 증가함.(최대 12)\n기어의 단계가 5단계이면 이 카드의 위력이 4 증가함.\n[사용 시] 탄환 2 소모. 다음 턴 시작 시 신속 1 얻음.\n기어의 단계가 4단계 이상이라면 추가로 화상 위력 3, 화상 횟수 2 얻음.\n\n1타\n[적중 시] 화상 1 부여. 이 카드를 장착한 슬롯의 속도가 15이상이라면 다음 턴 시작 시 취약 1, 화상 위력 2 추가 부여.\n\n2타\n[적중 시] 다음 턴 시작시 취약 1 부여.',{hitCount:2,effects:[hit('BURN',1,[1])]});
  const barrage=card('barrage','난사','MULTI_ATTACK',8,2,
    '신속의 위력만큼 이 카드의 위력이 증가함.(최대 16)\n이 카드가 장착된 슬롯의 속도%만큼 이 카드가 가하는 피해량이 증가함.\n기어의 단계가 5단계라면 이 카드의 피해량 +20%\n[사용 시] 이 카드의 타수는 현재 보유한 탄환의 수치로 변경됨.\n[사용 시] 기어의 단계가 4단계 이상이라면 화상 위력 3, 화상 횟수 2 얻음.\n[사용 시] 현재 보유한 탄환의 수치만큼 위력이 증가함.(최대 4)\n[공격 종료 시] 탄환을 재장전함. 다음 턴 시작 시 신속 2 얻음.\n\n모든 타수에 다음과 같은 효과가 적용됨.\n[타격 시작 시] 탄환 1 소모.\n[적중 시] 화상 1 부여. 기어의 단계가 5단계라면 1의 고정 피해를 입음.\n[적 처치 시] 남아있는 타격을 모두 취소하고 재장전함.',
    {variableHits:true,effects:[hit('BURN',1)]});
  const headshot=card('headshot','헤드샷','ATTACK',14,2,
    '신속의 위력만큼 이 카드의 위력이 증가함.(최대 10)\n이 카드가 장착된 슬롯의 속도/2%만큼 이 카드가 가하는 피해량이 증가함.\n[사용 시] 탄환 1 소모.\n[적중 시] 파열 5 부여. 다음 턴 시작 시 취약 1 부여.',{effects:[hit('RUPTURE',5)]});
  const piercing=card('piercing','관통탄','ATTACK',15,4,
    '이 카드는 보호에 의해 피해량이 감소하지 않음.\n현재 기어의 단계만큼 이 카드의 위력이 증가함.\n[사용 시] 탄환 1 소모. 다음 턴 시작 시 신속 1 얻음.\n[적중 시] 다음 턴 시작 시 취약 3 부여.');
  const maneuver=card('maneuver','회피 기동','EVADE',12,1,
    '신속의 위력만큼 이 카드의 위력이 증가함.(최대 10)\n[사용 시] 다음 턴 시작시 신속 2 얻음. 기어의 단계가 4단계 이상이라면 화상 위력 5, 화상 횟수 3 추가로 얻음.\n[회피 성공 시] 다음 턴 시작 시 신속 1, 피해량 증가 1을 얻음.(최대 3회)');
  const acceleration=card('acceleration','가속','SPECIAL',0,0,
    '전투 시작 시 기어를 1 얻음.\n턴 시작 시 티에스의 슬롯 중 하나가 다음 속도에 도달하였다면 기어의 단계가 증가함.\n-1->2:10\n-2->3:20\n-3->4:35\n-4->5:45\n기어의 단계 상승은 턴 당 1회로 제한됨.\n\n기어의 단계 변동 시 티에스의 속도 최솟값이 기어의 단계x5로 갱신됨.(속도의 최솟값의 변동에 따라 최댓값 역시 변동됨.)\n현재 기어의 단계만큼 티에스가 획득하는 신속에 배수가 적용됨.\n-기어의 고유 효과로 얻는 신속에는 이 효과가 적용되지 않음.\n기어의 단계가 최대치에 도달했다면 신속 횟수 99를 얻음.');
  const peacemaker=card('peacemaker','피스메이커(Peacemaker)','SPECIAL',0,0,
    '탄환을 6 보유한 상태로 전투를 시작함.\n탄환을 소모하는 카드 사용 시 탄환이 자동으로 소모됨.\n탄환의 수치가 부족하다면 공격 직전 해당 카드가 사용 취소됨.\n\n탄환의 수치가 0이라면 즉시 티에스가 재장전함.\n(재장전-부족한 탄환만큼 마력을 소모하고 탄환을 최댓값까지 채움.)\n현재 마력이 부족하다면 재장전을 하지 않음.',{flavor:'"내 총끝은 빛나고..."'});
  const loathing=card('loathing','자기 혐오','SPECIAL',0,0,
    '턴 시작 시 30% 확률로 피해량 감소 1, 방어력 감소 1을 얻음.\n화상으로 인한 피해를 입을 시, 50% 확률로 화상 위력이 1 증가함.',
    {flavor:'"변형된 육체와 정신 간의 부적응."'});
  const passives=[acceleration,peacemaker,loathing];

  const requirements:Record<string,number>={
    [aimed.id]:1,[rapid.id]:2,[barrage.id]:1,[headshot.id]:1,[piercing.id]:1
  };
  const hasteLimits:Record<string,number>={
    [aimed.id]:6,[rapid.id]:12,[barrage.id]:16,[headshot.id]:10,[maneuver.id]:10
  };
  const useState=new WeakMap<CardDefinition,{turn:number;ammo:number;speed:number;evades:number}>();
  const lastGearCheck=new WeakMap<Combatant,number>();
  const ammo=(u:Combatant)=>u.keywords[ammoId]?.potency??0;
  const rawGear=(u:Combatant)=>u.keywords[gearId]?.potency??1;
  const gear=(b:HeroBattleContext,u:Combatant)=>b.kw(u,gearId);
  const active=(b:HeroBattleContext,u:Combatant)=>u?.id===id&&u.hp>0&&b.keywordActive(u,gearId);
  function setResource(u:Combatant,keyword:string,potency:number):void {
    u.keywords[keyword]={potency,count:null,sourceId:id};
  }
  function reload(b:HeroBattleContext,u:Combatant,reason:string):void {
    if(!active(b,u))return;
    const before=ammo(u), cost=6-before, mana=u.mana;
    if(mana<cost){
      b.note(`${u.name}: [재장전] ${reason} · 필요 마력 ${cost} / 현재 ${mana} · 실패 · 탄환 ${before}/6`);
      return;
    }
    u.mana-=cost;
    setResource(u,ammoId,6);
    b.note(`${u.name}: [재장전] ${reason} · 성공 · 탄환 ${before} → 6 · 필요 및 소비 마력 ${cost} (${mana} → ${u.mana})`);
    if(cost)b.emit('TS_RELOADED',{ownerId:u.id,reason,cost,ammo:6,mana:u.mana});
  }
  function spend(b:HeroBattleContext,u:Combatant,c:CardDefinition,cost:number,hitNumber?:number):boolean {
    if(!cost)return true;
    const before=ammo(u);
    if(before<cost){
      b.note(`${u.name}: [${c.name}] 탄환 부족 · 필요 ${cost} / 보유 ${before} · ${hitNumber?'잔여 타격':'공격'} 취소`);
      return false;
    }
    if(!b.keywordActive(u,ammoId))return true;
    setResource(u,ammoId,before-cost);
    b.note(`${u.name}: [${c.name}]${hitNumber?` ${hitNumber}타`:''} · 탄환 ${before} → ${before-cost} (${cost} 소모)`);
    b.emit('TS_AMMO_SPENT',{ownerId:u.id,cardId:c.id,before,cost,after:before-cost,hitNumber});
    if(ammo(u)===0&&active(b,u))reload(b,u,`${c.name} · 탄환 고갈`);
    return true;
  }
  function initialize(b:HeroBattleContext,u:Combatant):void {
    if(u.id!==id)return;
    setResource(u,gearId,1);
    setResource(u,ammoId,6);
    b.note(`${u.name}: 전투 시작 · 기어 1 · 탄환 6`);
  }
  function beforeSlots(b:HeroBattleContext,u:Combatant):void {
    if(!active(b,u))return;
    const intrinsic=(gear(b,u)-1)*3;
    if(intrinsic){
      b.note(`${u.name}: [기어 ${gear(b,u)}] 신속 +${intrinsic} · 배수 제외`);
      b.apply(u,'HASTE',{potency:intrinsic,immediate:true,unscaledHaste:true});
    }
    const triggered=b.rng()<.30;
    b.note(`${u.name}: [자기 혐오] 턴 시작 30% 판정 ${triggered?'성공 · 피해량 감소 1, 방어력 감소 1 획득':'실패'}`);
    if(triggered){
      b.apply(u,'DAMAGE_DOWN',{potency:1,count:1});
      b.apply(u,'DEFENSE_DOWN',{potency:1,count:1});
    }
  }
  function afterSlots(b:HeroBattleContext,u:Combatant):void {
    if(!active(b,u)||lastGearCheck.get(u)===b.turn)return;
    lastGearCheck.set(u,b.turn);
    const current=gear(b,u), threshold=[10,20,35,45][current-1];
    if(threshold===undefined)return;
    const speeds=u.slots.map(slot=>slot.speed);
    const raised=speeds.some(speed=>speed>=threshold);
    b.note(`${u.name}: [가속] 기어 ${current} · 요구 속도 ${threshold} · 확정 슬롯 ${speeds.join(', ')} · ${raised?'상승':'유지'}`);
    if(!raised)return;
    const next=current+1;
    setResource(u,gearId,next);
    u.speed=[next*5,next*5+3];
    b.note(`${u.name}: [가속] 기어 ${current} → ${next} · 기본 속도 ${u.speed.join('~')} · 현재 슬롯 속도 ${speeds.join(', ')} 유지`);
    if(next===5){
      b.apply(u,'HASTE',{potency:0,count:99,immediate:true,unscaledHaste:true});
      b.note(`${u.name}: [가속] 최초 기어 5 도달 · 신속 횟수 99 획득`);
    }
  }
  function baseSpeed(b:HeroBattleContext,u:Combatant):number[] {
    return u.id===id&&!b.keywordActive(u,gearId)?[5,8]:u.speed;
  }
  const hasteGain=(b:HeroBattleContext,u:Combatant,potency:number)=>active(b,u)&&potency?Math.min(99,potency*rawGear(u)):potency;
  function scaleHaste(b:HeroBattleContext,u:Combatant,potency:number):number {
    if(!active(b,u)||!potency)return potency;
    const multiplier=rawGear(u), scaled=hasteGain(b,u,potency);
    b.note(`${u.name}: [가속] 신속 기본 ${potency} × 기어 ${multiplier} → 획득 위력 ${scaled}`);
    return scaled;
  }
  function onManaGain(b:HeroBattleContext,u:Combatant):void {
    if(active(b,u)&&ammo(u)===0)reload(b,u,'마력 회복');
  }
  function endTurn(b:HeroBattleContext,u:Combatant):void {
    if(!active(b,u)||gear(b,u)!==5)return;
    recoil(b,u,Math.floor(b.kw(u,'HASTE')/2),'기어 5 · 턴 종료',true);
  }
  function recoil(b:HeroBattleContext,u:Combatant,damage:number,label:string,ignoreShield=false):void {
    if(damage&&u.hp>0){
      b.note(`${u.name}: [${label}] 자해 ${damage} · 보호막 ${ignoreShield?'무시':'적용'}`);
      b.dealEffectDamage(u,u,damage,{exact:true,ignoreShield,kind:'SELF_OR_KEYWORD',label});
    }
  }
  function onBurnDamage(b:HeroBattleContext,u:Combatant):void {
    if(u.id!==id||!b.keywordActive(u,gearId))return;
    const before=b.kw(u,'BURN');
    const triggered=b.rng()<.50;
    if(triggered)b.modifyKeyword(u,'BURN',{potency:1});
    b.note(`${u.name}: [자기 혐오] 실제 화상 피해 · 50% 판정 ${triggered?'성공':'실패'} · 화상 위력 ${before} → ${b.kw(u,'BURN')}`);
  }
  function captureUse(b:HeroBattleContext,u:Combatant,c:CardDefinition,speed:number):void {
    if(u.id!==id)return;
    const amount=ammo(u);
    useState.set(c,{turn:b.turn,ammo:amount,speed,evades:0});
    if(c.id===barrage.id){
      const haste=Math.min(b.kw(u,'HASTE'),16), bonus=Math.min(amount,4);
      b.note(`${u.name}: [난사] 사용 시 탄환 ${amount} · 확정 ${amount}타 · 기본 위력 8 + 신속 ${haste} + 탄환 ${bonus} = ${8+haste+bonus} · 슬롯 피해량 +${speed}% · 기어 피해량 +${gear(b,u)===5?20:0}%`);
    }
  }
  function state(b:HeroBattleContext,c:CardDefinition) {
    const usage=useState.get(c);
    return usage?.turn===b.turn?usage:undefined;
  }
  function cardPower(b:HeroBattleContext,u:Combatant,c:CardDefinition):number {
    return Math.min(b.kw(u,'HASTE'),hasteLimits[c.id]??0)
      +(c.id===rapid.id&&gear(b,u)===5?4:0)
      +(c.id===barrage.id?Math.min(state(b,c)?.ammo??ammo(u),4):0)
      +(c.id===piercing.id?gear(b,u):0);
  }
  function cardDamage(b:HeroBattleContext,u:Combatant,c:CardDefinition):number {
    const speed=state(b,c)?.speed??0;
    if(c.id===barrage.id)return speed/100+(gear(b,u)===5?.2:0);
    return c.id===headshot.id?speed/200:0;
  }
  function onEffect(b:HeroBattleContext,u:Combatant,c:CardDefinition,event:EffectTrigger,target:Combatant,extra:HeroEffectContext):void {
    const usage=state(b,c);
    const current=gear(b,u);
    if(event==='ON_USE'){
      if(c.id===rapid.id||c.id===piercing.id)b.apply(u,'HASTE',{potency:1});
      if(c.id===maneuver.id)b.apply(u,'HASTE',{potency:2});
      if(current>=4){
        if(c.id===aimed.id)b.apply(u,'BURN',{potency:1});
        if(c.id===rapid.id||c.id===barrage.id)b.apply(u,'BURN',{potency:3,count:2});
        if(c.id===maneuver.id)b.apply(u,'BURN',{potency:5,count:3});
      }
    }
    if(event==='ON_HIT'){
      if(c.id===aimed.id)b.apply(u,'HASTE',{potency:1,immediate:true});
      if(c.id===rapid.id){
        if(extra.hitIndex===1||(usage?.speed??0)>=15)b.reserveKeyword(target,'VULNERABLE',1);
        if(extra.hitIndex===0&&(usage?.speed??0)>=15)b.reserveKeyword(target,'BURN',2);
      }
      if(c.id===headshot.id)b.reserveKeyword(target,'VULNERABLE',1);
      if(c.id===piercing.id)b.reserveKeyword(target,'VULNERABLE',3);
      if(c.id===barrage.id&&current===5)recoil(b,u,1,'난사 · 적중 자해');
    }
    if(c.id===barrage.id){
      if(event==='ON_KILL'){
        b.note(`${u.name}: [난사] 적 처치 · 이후 타격 취소`);
        reload(b,u,'난사 · 적 처치');
      }
      if(event==='ON_ATTACK_END'){
        reload(b,u,'난사 · 공격 종료');
        b.apply(u,'HASTE',{potency:2});
      }
    }
    if(c.id===maneuver.id&&event==='ON_EVADE_SUCCESS'&&usage&&usage.evades<3){
      usage.evades++;
      b.apply(u,'HASTE',{potency:1});
      b.reserveKeyword(u,'DAMAGE_UP',1);
    }
  }

  const hero:PlayableHero={
    id,name:'티에스',role:'가속',symbol:'◈',color:'#dd887a',maxHp:110,maxMana:27,manaRegen:3,
    recoverAtEnd:true,speed:[5,8],
    deck:[aimed,aimed,aimed,rapid,rapid,barrage,headshot,piercing,maneuver,maneuver],
    passives,keywords:[gearId,ammoId,'HASTE','BURN','DAMAGE_DOWN','DEFENSE_DOWN','VULNERABLE','RUPTURE','PROTECTION','DAMAGE_UP'],
    rules:{cardPower,cardDamage,onEffect}
  };
  const api={
    hero,keywords,initialize,beforeSlots,afterSlots,baseSpeed,scaleHaste,hasteGain,onManaGain,onBurnDamage,endTurn,captureUse,
    protectedKeyword:(key:string)=>key===gearId||key===ammoId,
    assignmentError:(u:Combatant,c:CardDefinition)=>u.id===id&&ammo(u)<(requirements[c.id]??0)?`탄환 부족 · 필요 ${requirements[c.id]} / 보유 ${ammo(u)}`:'',
    hitCount:(b:HeroBattleContext,u:Combatant,c:CardDefinition)=>c.id===barrage.id?(state(b,c)?.ammo??ammo(u)):(c.hitCount??1),
    attackGate(b:HeroBattleContext,u:Combatant,c:CardDefinition):boolean {
      if(u.id!==id)return true;
      if(c.id!==barrage.id)return spend(b,u,c,requirements[c.id]??0);
      if((state(b,c)?.ammo??ammo(u))>0&&ammo(u)>0)return true;
      b.note(`${u.name}: [난사] 탄환 부족 · 확정 및 현재 탄환 ${state(b,c)?.ammo??ammo(u)} / ${ammo(u)} · 공격 취소`);
      return false;
    },
    hitGate:(b:HeroBattleContext,u:Combatant,c:CardDefinition,hitNumber:number)=>u.id!==id||c.id!==barrage.id||spend(b,u,c,1,hitNumber),
    ignoresProtection:(c:CardDefinition)=>c.id===piercing.id
  };
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.TsCharacter=api;
})(typeof window!=='undefined'?window:globalThis);
