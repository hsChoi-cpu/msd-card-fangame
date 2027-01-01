// Montre. Time stop keeps three things apart: the queue of reservations (u.clock), what the
// released actions leave behind for the turn (u.angle, u.voided, u.riposte, u.kinds), and the UI.
// The hand is never emptied: during time stop the UI shows timeCards instead of it.
(function(root:any){
  const SEC='MONTRE_SECOND',STOP='MONTRE_STOP';
  const limits={[SEC]:12,[STOP]:1};
  const keywords:Record<string,{name:string;tooltip:string;flavor?:string}>={
    [SEC]:{name:'초침',tooltip:'-최댓값 12\n특정 카드 사용 시 소모됨.\n정지된 시간에서 행동하기 위해 사용됨.',
      flavor:'"시간은 누구에게나 공평하게 흐르지."\n"물론, 이몸을 제외한다면 말이야!"'},
    [STOP]:{name:'정지된 시간',tooltip:'-최댓값 1\n이 키워드를 보유하고 있는 동안 다음과 같은 효과가 적용됨.\n-몽트르를 제외한 모든 대상의 행동이 정지됨.\n-몽트르의 손패가 시간 정지 전용 카드로 교체됨.\n-시간 정지 전용 카드는 행동 슬롯을 사용하지 않음.\n-초침을 소모하여 행동을 준비할 수 있음.\n-초침을 획득할 수 없음.\n\n이 키워드가 제거되면 기존 손패가 복원되며\n준비한 행동을 순서대로 실행함.'}
  };
  const card=(id:string,name:string,type:CardType,power:number,manaCost:number,description:string,extra:Partial<CardDefinition>={}):CardDefinition=>
    ({id:'montre-'+id,name,type,power,manaCost,description,effects:[],...extra});
  const timed=(id:string,name:string,seconds:number,uses:number,description:string,extra:Partial<CardDefinition>={})=>
    card(id,name,'SPECIAL',0,0,description,{seconds,uses,...extra});
  const C={
    bolt:card('bolt','마력탄','ATTACK',12,1,'[적중 시] 파열 1 부여.'),
    ending:card('ending','예견된 결말','ATTACK',16,2,'[적중 시] 다음 턴 시작 시 공격력 감소 1 부여.'),
    closed:card('closed','사건 종결','ATTACK',22,3,'이 카드는 보호에 의해 피해량이 감소하지 않음.\n이번 턴의 정지된 시간에서 사용한 시간 정지 전용 카드의 종류당 이 카드의 위력이 2 증가함.(최대 8)\n[적중 시] 다음 턴 시작 시 마비 2 부여.',{flavor:'"모든 증거가 한 가지 결론을 가리키고 있군."\n"범인은 바로 자네야."'}),
    arrest:card('arrest','긴급 체포','ATTACK',16,2,'대상이 속박을 보유하고 있다면 이 카드의 위력이 2 증가함.\n[적중 시] 마비 1 부여.\n[적중 시] 다음 턴 시작 시 속박 2, 피해량 감소 1 부여.'),
    scene:card('scene','현장 분석','EVADE',16,1,'[사용 시] 다음 턴 시작 시 신속 1 얻음.\n[회피 성공 시] 초침 1을 얻음.(턴 당 1회)'),
    collect:card('collect','증거 수집','MULTI_ATTACK',16,2,'1타\n[적중 시] 파열 횟수 2 부여.\n\n2타\n[적중 시] 초침 1 얻음.\n[적중 시] 대상이 파열을 보유하고 있다면 추가로 초침 1 얻음.',{hitCount:2,flavor:'"사소한 흔적 하나조차 놓쳐서는 안 된다네, 왓슨."'}),
    trap:card('trap','함정 수사','COUNTER',13,2,'이번 턴에 정지된 시간에 돌입한 적이 있다면 이 카드의 위력이 3 증가하고, 피격 직전 보호막 8 얻음.\n[적중 시] 파열 위력 2, 파열 횟수 2 부여.\n[적중 시] 다음 턴 시작 시 속박 1 부여.',{flavor:'"자네가 그곳에 서게 될 것이라는 사실은 이미 세 수 전부터 알고 있었다네."'}),
    watch:card('watch','용의자 관찰','SPECIAL',0,1,'[사용 시] 다음 턴 시작 시 대상에게 취약 1, 속박 1 부여.',{specialTarget:'ENEMY'}),
    stop:card('stop','스탑','SPECIAL',0,2,'이 카드는 초침의 수치가 4 이상이어야 사용할 수 있음.\n이 카드는 턴 당 1회만 사용할 수 있음.\n[사용 시] 정지된 시간을 얻음.',{freeHand:true,expiresAtTurnEnd:true,flavor:'"스톱. 멈추어라 시간이여!"'}),
    go:timed('go','고',0,1,'[사용 시] 정지된 시간을 제거함.',{flavor:'"고. 이제 움직여도 좋다네."'}),
    angle:timed('angle','사각으로',2,1,'[사용 시] 이번 턴에 자신이 사용하는 다음 공격 카드의 위력 3 증가, 피해량 +20%. (시간 정지 당 1회)'),
    dodge:timed('dodge','^딸깍회피^',3,1,'[사용 시] 자신을 공격 대상으로 지정한 적의 공격 카드 하나를 선택하여 해당 공격을 무효화함. (시간 정지 당 1회, 광역 공격의 경우 자신에게 가해지는 공격만 무효화함.)',{picks:'INTENT'}),
    ready:timed('ready','반격 준비',3,1,"[사용 시] 이번 턴 자신을 처음으로 공격한 대상을 '예견된 결말'로 일방 공격하도록 준비함. (시간 정지 당 1회)"),
    bullet:timed('bullet','정지된 탄환',3,4,"[사용 시] 지정한 대상에게 시간 정지 해제 시 '마력탄'으로 일방 공격하도록 준비함. (시간 정지 당 최대 4회)",{picks:'UNIT'}),
    evidence:timed('evidence','결정적 증거',4,1,'[사용 시] 시간 정지 해제 시 지정한 대상에게 취약 위력 2, 취약 횟수 2, 방어력 감소 2를 부여하도록 준비함. (시간 정지 당 1회)',{picks:'UNIT'}),
    mate:timed('mate','체크메이트',6,1,"[사용 시] 시간 정지 해제 시 지정한 대상에게 '사건 종결'로 일방 공격하도록 준비함. (시간 정지 당 1회)",{picks:'UNIT',flavor:'"두번째 기회는 없다! 순순히 체포 당하시지!"'})
  };
  const timeCards=[C.angle,C.dodge,C.ready,C.bullet,C.evidence,C.mate];
  const aggressive=new Set([C.angle.id,C.bullet.id,C.mate.id]);
  const passive=(id:string,name:string,description:string,flavor?:string):CardDefinition=>
    ({id:'montre-'+id,name,type:'SPECIAL',power:0,effects:[],description,...(flavor?{flavor}:{})});
  const passives=[
    passive('stopwatch','스톱워치',"전투 시작 시 초침을 6 얻음.\n2번째 턴부터 매 턴 시작 시 초침을 2 얻음.\n합 승리 시 초침을 1 얻음.(턴 당 최대 2회)\n\n매 턴 손패에 '스탑' 카드를 생성함.\n'스탑' 카드 사용 시 정지된 시간에 돌입함.\n정지된 시간에 돌입하였다면 해당 카드가 '고' 카드로 변경됨.\n('스탑', '고'는 카드 버림 목록으로 가지 않으며 손패의 카드 수를 차지하지 않음.)",'"사건의 전말을 파악하기엔 시간이 부족하다고?"\n"그럼 잠시 멈춰두면 되는 것 아닌가, 왓슨!"'),
    passive('detective','명탐정','한 턴에서 동일한 대상과의 합에서 2회 이상 승리하였다면 즉시 마력 2, 초침 2를 얻음.(턴 당 1회)'),
    passive('alibi','완벽한 알리바이','정지된 시간에서 벗어났다면 정지된 시간 동안 소모한 초침 3당 속도가 1 증가함.\n정지된 시간 동안 공격을 준비하지 않았다면 추가로 보호 2를 얻음.\n(공격 준비에 해당되는 카드:사각으로, 정지된 탄환, 체크메이트)')
  ];
  interface Reservation {uid:string;cardId:string;ownerId:string;targetId?:string;intentId?:string;cost:number;attack:boolean}
  interface Result {ok:boolean;reason?:string;uid?:string}
  const attack=(c?:CardDefinition)=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(c?.type);
  const self=(u?:Combatant)=>u?.id==='montre';
  const sealed=(u:Combatant)=>!!u?.keywords.EDEN_CHAIN?.potency;
  const copy=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
  const seconds=(u:Combatant)=>u?.keywords[SEC]?.potency??0;
  const find=(b:{allies:Combatant[]})=>b.allies.find(self);
  /** The unit currently holding time still, if any. */
  const frozen=(b:{allies:Combatant[]}):Combatant|undefined=>{const u=find(b);return u?.clock?.active?u:undefined;};
  const byId=(id:string)=>timeCards.find(c=>c.id===id);
  const queue=(u:Combatant):Reservation[]=>u.clock?.queue??[];
  const fail=(reason:string):Result=>({ok:false,reason});

  function setSeconds(b:HeroBattleContext,u:Combatant,value:number,label:string){
    b.auditEffect(u,label,()=>{u.keywords[SEC]={potency:Math.max(0,Math.min(limits[SEC],value)),count:null,sourceId:u.id};});
  }
  function gain(b:HeroBattleContext,u:Combatant,n:number,label:string){
    if(u.hp<=0||sealed(u))return;
    if(u.clock?.active){b.note(`${u.name}: 정지된 시간 · 초침 획득 차단 [${label}]`);return;}
    setSeconds(b,u,seconds(u)+n,label);
  }
  function error(b:HeroBattleContext,u:Combatant,c:CardDefinition):string{
    if(c.id!==C.stop.id)return '';
    if(sealed(u))return '스톱워치가 봉인되어 있습니다.';
    if(u.clock?.turn===b.turn)return '스탑은 턴 당 1회만 사용할 수 있습니다.';
    return seconds(u)<4?'초침의 수치가 4 이상이어야 사용할 수 있습니다.':'';
  }
  // Attacks that would reach Montre this turn: aimed at Montre, or hitting everyone.
  function incoming(b:FieldContext,u:Combatant):BossIntent[]{
    return b.allIntents().filter(i=>{
      const from=b.getUnit(i.ownerId??'boss');
      return from?.hp>0&&from.side!==u.side&&!b.kw(from,'INCAPACITATED')&&attack(i.card)&&(i.card.type==='AREA_ATTACK'||b.intentTarget(i)===u);
    });
  }
  function choices(b:FieldContext,u:Combatant,c:CardDefinition):string[]{
    return c.picks==='INTENT'?incoming(b,u).map(i=>i.id):c.picks==='UNIT'?b.attackTargets(u).map(t=>t.id):[];
  }
  const usesLeft=(u:Combatant,c:CardDefinition)=>c.uses-queue(u).filter(r=>r.cardId===c.id).length;
  function blocked(b:FieldContext,u:Combatant,c:CardDefinition):string{
    if(!u?.clock?.active||b.status!=='PLANNING')return '정지된 시간에서만 사용할 수 있습니다.';
    if(usesLeft(u,c)<=0)return '이번 시간 정지에서 사용할 수 있는 횟수를 모두 소모했습니다.';
    if(seconds(u)<c.seconds)return '초침이 부족합니다.';
    if(c.picks&&!choices(b,u,c).length)return c.picks==='INTENT'?'지정할 수 있는 공격이 존재하지 않습니다.':'지정할 수 있는 대상이 존재하지 않습니다.';
    return '';
  }
  const label=(b:FieldContext,r:Reservation)=>{
    const intent=r.intentId&&b.allIntents().find(i=>i.id===r.intentId),t=b.getUnit(r.targetId);
    return `'${byId(r.cardId).name}'`+(t?` · 대상 ${t.name}${intent?` [${intent.card.name}] 속도 ${intent.speed}`:''}`:'');
  };
  /** Registers one action. Only seconds and the use count change; no combat effect happens yet. */
  function reserve(b:FieldContext,cardId:string,targetId?:string):Result{
    const u=frozen(b),c=byId(cardId);
    if(!u||!c)return fail('정지된 시간에서만 사용할 수 있습니다.');
    const reason=blocked(b,u,c);
    if(reason)return fail(reason);
    if(c.picks&&!choices(b,u,c).includes(targetId))return fail('유효한 대상이 필요합니다.');
    const intent=c.picks==='INTENT'?b.allIntents().find(i=>i.id===targetId):undefined;
    const r:Reservation={uid:`${u.id}-r${b.turn}-${++u.clock.serial}`,cardId,ownerId:u.id,cost:c.seconds,attack:aggressive.has(cardId),
      ...(intent?{intentId:intent.id,targetId:intent.ownerId??'boss'}:c.picks?{targetId}:{})};
    u.clock.queue.push(r);
    b.note(`${u.name}: ${label(b,r)} 예약`);
    setSeconds(b,u,seconds(u)-r.cost,'행동 예약');
    return {ok:true,uid:r.uid};
  }
  // Refunds are not a gain, so the time-stop block on gaining seconds does not apply.
  function cancel(b:FieldContext,uid:string):Result{
    const u=frozen(b),r=u&&queue(u).find(x=>x.uid===uid);
    if(!r)return fail('취소할 예약이 없습니다.');
    u.clock.queue=queue(u).filter(x=>x!==r);
    b.note(`${u.name}: ${label(b,r)} 예약 취소 · 초침 ${r.cost} 반환`);
    setSeconds(b,u,seconds(u)+r.cost,'예약 취소');
    return {ok:true};
  }
  function clear(b:FieldContext):Result{
    const u=frozen(b);
    if(!u)return fail('정지된 시간이 아닙니다.');
    const total=queue(u).reduce((n,r)=>n+r.cost,0);
    u.clock.queue=[];
    b.note(`${u.name}: 예약 초기화 · 초침 ${total} 반환`);
    if(total)setSeconds(b,u,seconds(u)+total,'예약 초기화');
    return {ok:true};
  }
  function move(b:FieldContext,uid:string,index:number):Result{
    const u=frozen(b),list=u?queue(u):[],from=list.findIndex(r=>r.uid===uid);
    if(from<0)return fail('이동할 예약이 없습니다.');
    const to=Math.max(0,Math.min(list.length-1,Math.trunc(index)));
    if(to!==from){
      list.splice(to,0,...list.splice(from,1));
      b.note(`${u.name}: 실행 순서 변경 · ${list.map((r,i)=>`${i+1}. ${byId(r.cardId).name}`).join(' → ')}`);
    }
    return {ok:true};
  }
  /** What releasing time would give right now. The release itself uses this same result. */
  function preview(u:Combatant){
    const list=queue(u),spent=list.reduce((n,r)=>n+r.cost,0),kinds=new Set(list.map(r=>r.cardId)).size;
    return {spent,left:seconds(u),kinds,power:Math.min(8,kinds*2),speed:Math.floor(spent/3),protection:list.some(r=>r.attack)?0:2};
  }
  function enter(b:HeroBattleContext,u:Combatant){
    u.clock={turn:b.turn,active:true,queue:[],serial:0};
    u.keywords[STOP]={potency:1,count:null,sourceId:u.id};
    b.note(`${u.name}: 정지된 시간에 돌입`);
  }
  const over=(b:FieldContext)=>b.boss.hp<=0||!b.allies.some(a=>a.hp>0)||!!b.encounter.outcome?.(b);
  const unable=(b:FieldContext,u:Combatant)=>u.hp<=0?'전투 불능':u.cancelledTurn===b.turn||b.kw(u,'INCAPACITATED')?'행동 불능':'';
  function execute(b:FieldContext,u:Combatant,r:Reservation,order:string){
    const c=byId(r.cardId),target=b.getUnit(r.targetId);
    const reason=over(b)?'전투 종료':unable(b,u)||(r.targetId&&!(target?.hp>0)?'대상 사망':'');
    b.recordPlayback('ACTION_START',{reservation:{...r,order,name:c.name,cancelled:!!reason}});
    if(reason)b.note(`예약 행동 ${order}. ${c.name} 취소 · ${reason}`);
    else{
      b.note(`예약 행동 ${order}. ${c.name} 실행${target?` · 대상 ${target.name}`:''}`);
      if(c.id===C.bullet.id||c.id===C.mate.id)b.executePrepared(u,target,c.id===C.mate.id?C.closed:C.bolt);
      else{
        b.recordPlayingCard(u,target,c,0,'CARD_READY');
        if(c.id===C.angle.id){u.angle={turn:b.turn};b.note(`${u.name}: 다음 공격 카드 위력 +3, 피해량 +20%`);}
        if(c.id===C.ready.id){u.riposte={turn:b.turn};b.note(`${u.name}: 이번 턴 자신을 처음으로 공격한 대상에게 [${C.ending.name}] 준비`);}
        if(c.id===C.evidence.id)b.auditEffect(u,c.name,()=>{
          b.apply(target,'VULNERABLE',{potency:2,count:2,sourceId:u.id});
          b.apply(target,'DEFENSE_DOWN',{potency:2,sourceId:u.id});
        });
        if(c.id===C.dodge.id){
          const intent=b.allIntents().find(i=>i.id===r.intentId);
          if(intent){u.voided={turn:b.turn,card:intent.card,intentId:intent.id};b.note(`${target.name} [${intent.card.name}] · ${u.name}에게 가해지는 공격 무효화`);}
          else b.note('지정한 공격이 남아 있지 않아 효과 없음');
        }
        b.recordPlayback('STATE_CHANGE');
      }
    }
    b.recordPlayback('ACTION_END');
  }
  /** Go: fixes the queue, lifts time stop, runs every action in order against the live state. */
  function go(b:FieldContext,step:(r:Reservation,run:()=>void)=>void=(_r,run)=>run()):Result{
    const u=frozen(b);
    if(!u||b.status!=='PLANNING')return fail('정지된 시간이 아닙니다.');
    const list=[...queue(u)],result=preview(u);
    u.clock.active=false;u.clock.queue=[];
    u.kinds={turn:b.turn,count:result.kinds};
    b.note(`${u.name}: '고' 사용 · 실행 순서 ${list.map((r,i)=>`${i+1}. ${byId(r.cardId).name}`).join(' → ')||'예약 없음'}`);
    b.auditEffect(u,C.go.name,()=>{delete u.keywords[STOP];});
    b.note(`정지된 시간 해제 · 시간 정지 전용 카드 ${result.kinds}종 사용 · [${C.closed.name}] 위력 +${result.power}`);
    b.recordPlayback('STATE_CHANGE');
    b.activate(C.go,u,u);
    list.forEach((r,i)=>step(r,()=>execute(b,u,r,`${i+1}/${list.length}`)));
    releaseLinks(b);
    if(!over(b)&&!unable(b,u)&&!sealed(u)){
      b.auditEffect(u,'완벽한 알리바이',()=>{
        const before=u.slots.map(s=>s.speed).join(', ');
        if(result.speed&&!b.kw(u,'LOCKDOWN'))for(const s of u.slots)s.speed+=result.speed;
        b.note(`${u.name}: [완벽한 알리바이] 소모 초침 ${result.spent} · 속도 +${result.speed} (${before} → ${u.slots.map(s=>s.speed).join(', ')}) · 보호 +${result.protection}`);
        if(result.protection)b.apply(u,'PROTECTION',{potency:result.protection});
      });
      b.recordPlayback('STATE_CHANGE',{alibi:result});
    }
    b.settle();
    if(b.status==='PLANNING')b.note('일반 전투 준비 상태로 복귀');
    return {ok:true};
  }
  // Summons already clean up after themselves; this covers any other opponent that died.
  function releaseLinks(b:FieldContext){
    const live=new Set(b.allIntents().map(i=>i.id));
    for(const s of b.friendlySlots())if(s.targetIntentId&&!live.has(s.targetIntentId)){
      s.targetId=b.units().find(x=>x.intents?.some(i=>i.id===s.targetIntentId))?.id??s.targetId;
      s.targetIntentId=null;delete s.targetSlotId;
    }
  }
  function death(u:Combatant){
    if(!self(u))return;
    if(u.clock){u.clock.active=false;u.clock.queue=[];}
    delete u.keywords[STOP];delete u.riposte;delete u.voided;delete u.angle;
  }
  // Mind control plays the whole time stop by itself.
  function auto(b:FieldContext,step?:(r:Reservation,run:()=>void)=>void):Reservation[]{
    const u=frozen(b);
    if(!u)return [];
    const n=seconds(u),targets=b.attackTargets(u),target=targets[b.randint(0,Math.max(0,targets.length-1))];
    const plan=n>=12?[C.evidence,C.angle,C.mate]:n>=10?[C.evidence,C.mate]:n>=8?[C.angle,C.mate]:n>=6?[C.mate]:n===5?[C.angle,C.bullet]:n===4?[C.evidence]:[];
    for(const c of plan)reserve(b,c.id,c.picks?target?.id:undefined);
    const list=[...queue(u)];
    go(b,step);
    return list;
  }

  // ---- Effects that last for the turn -------------------------------------------------
  // The next attack card takes the blind-spot bonus, even if its clash is lost.
  function use(b:HeroBattleContext,u:Combatant,c:CardDefinition){
    if(!self(u)||!attack(c)||u.angle?.turn!==b.turn||u.angle.card)return;
    u.angle.card=c;b.note(`${u.name}: [${C.angle.name}] [${c.name}]에 적용 · 위력 +3, 피해량 +20%`);
  }
  function angled(b:FieldContext,u:Combatant,c:CardDefinition):boolean{
    if(!self(u)||u.angle?.turn!==b.turn)return false;
    return u.angle.card?u.angle.card===c:b.status==='PLANNING'&&attack(c)&&(root.Noctua??require('./noctua.js')).leads(b,u,c);
  }
  const kinds=(b:HeroBattleContext,u:Combatant)=>u.clock?.active?preview(u).kinds:u.kinds?.turn===b.turn?u.kinds.count:0;
  function power(b:FieldContext,u:Combatant,c:CardDefinition,t?:Combatant):number{
    if(!self(u))return 0;
    return (angled(b,u,c)?3:0)+(c.id===C.closed.id?Math.min(8,2*kinds(b,u)):0)
      +(c.id===C.arrest.id&&t&&b.kw(t,'BIND')>0?2:0)+(c.id===C.trap.id&&u.clock?.turn===b.turn?3:0);
  }
  const damage=(b:FieldContext,u:Combatant,c:CardDefinition)=>angled(b,u,c)?.2:0;
  const ignoresProtection=(c:CardDefinition)=>c.id===C.closed.id;
  const voided=(b:{turn:number;allies:Combatant[]},c:CardDefinition)=>{const v=find(b)?.voided;return v?.turn===b.turn&&v.card===c;};
  /** An attack reached this unit. Returns true when it was cancelled for Montre beforehand. */
  function attacked(b:HeroBattleContext,from:Combatant,to:Combatant,c:CardDefinition,counter=false):boolean{
    if(!self(to)||from.side===to.side)return false;
    if(!counter&&to.riposte?.turn===b.turn)to.riposte.by??=from.id;
    return voided(b,c);
  }
  // Runs once the whole attack (every hit) is over.
  function answer(b:FieldContext,from:Combatant){
    const u=find(b),r=u?.riposte;
    if(r?.turn!==b.turn||r.by!==from.id)return;
    delete u.riposte;
    if(from.hp<=0||unable(b,u)||from.side===u.side)return;
    const c=copy(C.ending);
    b.note(`${u.name}: [${C.ready.name}] 발동 → ${from.name}`);
    use(b,u,c);
    b.dealAttack(u,from,c,{additional:true});
  }
  function won(b:HeroBattleContext,u:Combatant,t:Combatant){
    if(!self(u)||u.hp<=0||sealed(u))return;
    if(u.wins?.turn!==b.turn)u.wins={turn:b.turn,total:0,by:{}};
    const w=u.wins;
    if(w.total++<2)gain(b,u,1,'스톱워치 · 합 승리');
    w.by[t.id]=(w.by[t.id]??0)+1;
    if(w.by[t.id]>=2&&!w.solved){
      w.solved=true;
      b.auditEffect(u,'명탐정',()=>{b.note(`${u.name}: [명탐정] ${t.name}과의 합 2회 승리 · 마력 +${b.restoreMana(u,2)}`);gain(b,u,2,'명탐정');});
    }
  }
  const hero:PlayableHero={
    id:'montre',name:'몽트르',role:'',symbol:'◈',color:'#e8c574',maxHp:120,maxMana:29,manaRegen:3,recoverAtEnd:true,speed:[2,5],
    deck:[C.bolt,C.bolt,C.ending,C.ending,C.closed,C.scene,C.watch,C.collect,C.arrest,C.trap],
    generatedCards:[C.stop,C.go,...timeCards],passives,
    keywords:[SEC,STOP,'RUPTURE','PARALYSIS','BIND','ATTACK_DOWN','DAMAGE_DOWN','VULNERABLE','DEFENSE_DOWN','HASTE','PROTECTION','SHIELD'],
    rules:{
      onTurnHand(b,u){if(!sealed(u))b.createCard(u,C.stop);},
      onEffect(b,u,c,t,v,x){
        switch(t){
          case 'ON_BATTLE_START':if(c.id==='montre-stopwatch')gain(b,u,6,'스톱워치');break;
          case 'ON_TURN_START':if(c.id==='montre-stopwatch'&&b.turn>1)gain(b,u,2,'스톱워치');break;
          case 'ON_USE':
            if(c.id===C.stop.id)enter(b,u);
            if(c.id===C.scene.id)b.reserveKeyword(u,'HASTE',1);
            if(c.id===C.watch.id){b.reserveKeyword(v,'VULNERABLE',1);b.reserveKeyword(v,'BIND',1);}
            break;
          case 'ON_EVADE_SUCCESS':
            if(c.id===C.scene.id&&u.sceneTurn!==b.turn){u.sceneTurn=b.turn;gain(b,u,1,c.name);}
            break;
          case 'BEFORE_COUNTER_HIT':
            if(c.id===C.trap.id&&u.clock?.turn===b.turn)b.apply(u,'SHIELD',{potency:8});
            break;
          case 'ON_HIT':
            switch(c.id){
              case C.bolt.id:b.apply(v,'RUPTURE',{potency:1});break;
              case C.ending.id:b.reserveKeyword(v,'ATTACK_DOWN',1);break;
              case C.closed.id:b.reserveKeyword(v,'PARALYSIS',2);break;
              case C.arrest.id:b.apply(v,'PARALYSIS',{potency:1});b.reserveKeyword(v,'BIND',2);b.reserveKeyword(v,'DAMAGE_DOWN',1);break;
              case C.collect.id:
                if(!x.hitIndex)b.apply(v,'RUPTURE',{count:2});
                else gain(b,u,b.kw(v,'RUPTURE')>0?2:1,c.name);
                break;
              case C.trap.id:b.apply(v,'RUPTURE',{potency:2,count:2});b.reserveKeyword(v,'BIND',1);break;
            }
            break;
        }
      }
    }
  };
  const api={hero,cards:C,timeCards,keywords,limits,SEC,STOP,frozen,seconds,queue,choices,usesLeft,blocked,reserve,cancel,clear,move,preview,go,auto,
    error,use,power,damage,ignoresProtection,voided,attacked,answer,won,death,protectedKeyword:(id:string)=>id in limits};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.Montre=api;
})(typeof window!=='undefined'?window:globalThis);
