// V6.10. State belongs to the battle's actors, never to shared card definitions.
(function(root:any){
 const {cards:C,passives,keywords}=root.CityData??require('./v610-data.js')
 const seal=(u:Combatant)=>!!u?.keywords.EDEN_CHAIN?.potency
 const M='ROSINANTE',A='ADVENTUROUS_SPIRIT',N='CONCEALED_NEEDLE',G='GRACE',R='GRUDGE'
 const colors=['PAINT_RED','PAINT_BLUE','PAINT_YELLOW']
 const limits={ROSINANTE:1,ADVENTUROUS_SPIRIT:10,CONCEALED_NEEDLE:10,GRACE:1,GRUDGE:3,CANVAS:1,PAINT_RED:10,PAINT_BLUE:10,PAINT_YELLOW:10}
 const works='redRoom blueRoom sunflower scream sunrise memory star kiss field guernica'.split(' ').map((id,i)=>({
   card:C[id],recipe:['000','111','222','001','002','011','112','022','122','012'][i].split('').map(Number)
 }))
 const cards=(list:string)=>list.split(' ').map(k=>C[k])
 const hero=(id,name,color,maxHp,maxMana,manaRegen,max,deck,generated,keys)=>({
   id,name,color,maxHp,maxMana,manaRegen,speed:[2,max],recoverAtEnd:true,symbol:'◈',role:'',
   deck:cards(deck),generatedCards:generated,passives:passives[id],keywords:keys.split(' '),rules:{}
 })
 const heroes=[
  hero('quixote','키호테','#ff9788',120,29,2,6,'strike strike wind wind duel leap lance hold riposte start',cards('mount release'),M+' '+A+' ATTACK_UP HASTE DAMAGE_UP BREATH RUPTURE ATTACK_DOWN VULNERABLE PROTECTION SHIELD BIND POWER_UP'),
  hero('pavel','파벨','#59dcb8',128,30,3,6,'knife knife blades blades forge herb dodge mist rain poison',[C.revenge],N+' GRACE GRUDGE POISON REGEN ATTACK_UP DAMAGE_DOWN PARALYSIS ATTACK_DOWN HASTE BURN BLEED RUPTURE'),
  hero('ousia','우시아','#ffb97a',116,28,3,5,'red red blue blue yellow yellow random sketch repaint splash',works.map(w=>w.card),colors.join(' ')+' CANVAS ATTACK_UP DISTRACTION BURN PROTECTION HASTE PARALYSIS SHIELD DEFENSE_UP ATTACK_DOWN REGEN BLESSING POWER_DOWN DAMAGE_UP BREATH BIND MANA_EFFICIENCY POWER_UP VULNERABLE BLEED DAMAGE_DOWN')
 ]
 for(const c of cards('hold mist blueRoom memory'))c.reactiveGuard=true
 const horse={id:'rocinante',name:'로시난테',maxHp:40,speed:[5,8],passives:passives.rocinante,cards:cards('charge kick compose'),fallback:C.compose,pattern:passives.rocinante[1].description,limit:1}
 const bird={id:'bird',name:'검은 새',maxHp:7,speed:[4,7],passives:passives.bird,cards:[C.peck],pattern:passives.bird[1].description,
   chooseTarget:(b,u,targets)=>pick(b,targets)}
 const key=c=>c?.id?.startsWith('v610-')?c.id.slice(5):''
 const pick=(b,list)=>list.length?list[b.randint(0,list.length-1)]:undefined
 const raw=(u,k)=>u?.keywords[k]?.potency??0
 function change(b,u,k,n,reason='',source=u){
   if(!u||seal(source))return 0
   const old=raw(u,k),value=Math.max(0,Math.min(limits[k],old+n))
   if(!value&&[R,M].includes(k))delete u.keywords[k]
   else u.keywords[k]={potency:value,count:null,sourceId:source.id}
   if(value!==old)b.note(u.name+' '+reason+' · '+keywords[k].name+' '+old+' → '+value)
   if(k===A&&value!==old)refresh(b,u)
   return Math.abs(value-old)
 }
 function bonus(u){
   if(seal(u))return {}
   if(u.id==='ousia')return {ATTACK_UP:u.canvas?.length??0}
   if(u.id!=='quixote')return {}
   const a=raw(u,A)
   return {ATTACK_UP:a>=7?2:a>=3?1:0,HASTE:a>=7?2:a>=5?1:0,DAMAGE_UP:a===10?2:0}
 }
 function speed(b,u,base){
   return b.kw(u,'LOCKDOWN')?1:Math.min(u.capTurn===b.turn?3:Infinity,Math.max(1,base+b.kw(u,'HASTE')-b.kw(u,'BIND')+4*b.kw(u,M)))
 }
 function refresh(b,q){
   if(b.status!=='PLANNING')return
   for(const s of q.slots){
    if(s.baseRoll!=null)s.speed=speed(b,q,s.baseRoll)
    const i=b.allIntents().find(i=>i.id===s.targetIntentId)
    if(i&&!b.canLink(s,i)){s.targetIntentId=null;s.targetId=i.ownerId;s.targetSlotId=i.id;b.note('키호테 속도 변경 · 일방 공격 전환')}
   }
 }
 const heal=(b,u,t,value)=>{if(t?.hp>0)b.executeEffectAction({action:'HEAL',target:'TARGET',value},u,t)}
 const add=(b,u,t,k,potency,count=undefined)=>b.apply(t,k,{potency,count,sourceId:u.id})
 function init(b){
  const q=b.getUnit('quixote'),p=b.getUnit('pavel'),o=b.getUnit('ousia')
  if(q){
   q.horseHp=40;q.hp=q.maxHp=160;change(b,q,M,1);change(b,q,A,1,'기사도')
   b.note('키호테 기승 · 합산 체력 160/160')
  }
  if(p)change(b,p,N,1,'사천당가')
  if(o){o.canvas=[];change(b,o,'CANVAS',1);colors.forEach(k=>change(b,o,k,2,'공감각'))}
 }
 const pony=b=>b.front.roster.find(x=>x.summon.id==='rocinante'&&x.hp>0)
 function sync(b,q,give=false){
  const template=raw(q,M)?C.release:C.mount
  const old=q.hand.find(c=>['mount','release'].includes(key(c)))
  if(old)Object.assign(old,template)
  else if(give&&!seal(q))b.createCard(q,template)
 }
 function lost(b,q){
   if(!q||q.returnTurn)return
   q.horseHp=0;delete q.keywords[M];delete q.stabled;q.maxHp=120;q.returnTurn=b.turn+3
   sync(b,q);refresh(b,q);b.note('로시난테 사망 · 기승 해제 · '+q.returnTurn+'턴 재등장 예약')
 }
 function health(b,q,value){
  if(q.id!=='quixote'||!raw(q,M))return
  const old=q.horseHp
  q.horseHp=Math.max(0,Math.min(40,old+value-q.hp))
  if(old!==q.horseHp)b.note('로시난테 우선 체력 '+old+' → '+q.horseHp)
  if(!q.horseHp)lost(b,q)
 }
 function death(b,u){
   if(u.summon?.id==='rocinante')lost(b,b.getUnit('quixote'))
   if(u.summon?.id==='bird'&&!u.scattered){
     u.scattered=true
     const o=b.getUnit('ousia')
     if(o?.hp>0&&!seal(o))change(b,o,pick(b,colors),1,'검은 새 · 흩어지는 물감')
   }
 }
 function ride(b,q,mount){
   q.switched=b.turn
   if(mount){
     const h=pony(b)
     q.horseHp=h.hp;q.hp+=h.hp;q.maxHp=160
     q.stabled={keywords:h.keywords,pending:h.pending}
     b.front.roster.splice(b.front.roster.indexOf(h),1)
     for(const i of b.allIntents())if(i.targetId===h.id){i.targetId=q.id;i.targetSlotId=q.slots[0]?.id}
     change(b,q,M,1);add(b,q,q,'BREATH',2,2)
   }else{
     const h=b.summon(q,horse)
     Object.assign(h,q.stabled,{hp:q.horseHp,firstAction:b.turn})
     delete q.stabled;q.hp-=h.hp;q.maxHp=120;q.horseHp=0
     change(b,q,M,-1);change(b,q,A,1)
     b.front.prepare(h);b.front.plan(h)
   }
   refresh(b,q);sync(b,q)
   if(mount)q.advice=recommend(b)
   b.note('키호테 '+(mount?'기승':'하마')+' · '+q.hp+'/'+q.maxHp)
 }
 function choices(o){return colors.filter((k,i)=>raw(o,k)>=5&&i!==o.canvas[o.canvas.length-1])}
 function error(b,u,c){
   const id=key(c)
   if(['mount','release','repaint'].includes(id)&&seal(u))return '고유 능력 봉인 중'
   if(['mount','release'].includes(id)&&u.switched===b.turn)return '이번 턴에 이미 전환했습니다.'
   if(id==='mount'&&(!pony(b)||raw(u,M)))return '전장에 로시난테가 필요합니다.'
   if(id==='release'&&(!raw(u,M)||!b.canSummon(u,horse)))return '기승 상태와 소환 공간이 필요합니다.'
   if(id==='repaint'&&(!u.canvas.length||!choices(u).length))return '칠한 색과 교체할 다른 물감 5개가 필요합니다.'
   return ''
 }
 function grace(b,p,id){
   const u=id&&b.getUnit(id)
   if(p?.id==='pavel'&&p.hp>0&&u?.side===p.side&&u!==p&&u.hp>0&&!raw(u,G))change(b,u,G,1,'당가독심',p)
 }
 function start(b){
   const q=b.getUnit('quixote'),p=b.getUnit('pavel'),o=b.getUnit('ousia')
   if(q?.hp>0){
    delete q.advice
    if(q.returnTurn<=b.turn&&b.canSummon(q,horse)){
      const h=b.summon(q,horse);h.firstAction=b.turn;delete q.returnTurn
      const cost=Math.min(q.mana,3);q.mana-=cost;b.note('로시난테 재등장 · 마력 -'+cost)
    }
    if(pony(b)){add(b,pony(b),q,'PROTECTION',1);add(b,pony(b),q,'BREATH',undefined,1)}
   }
   if(o?.hp>0){
    o.senses=[0,0,0]
    if(!seal(o)&&new Set(colors.map(k=>raw(o,k))).size===3){
      b.note('비대칭의 미학 · 공격력 증가 1');add(b,o,o,'ATTACK_UP',1)
    }
   }
   if(p?.hp>0&&!seal(p)){
    const friends=b.friends(p).filter(t=>t!==p)
    for(const t of b.units())if(t.hp>0&&b.kw(t,G)){
      add(b,p,t,'REGEN',1)
      if(t.hp<t.maxHp/2)add(b,p,t,'ATTACK_UP',1)
    }
    const ailments=t=>['BURN','BLEED','RUPTURE'].filter(k=>raw(t,k)>0)
    const targets=friends.filter(t=>ailments(t).length)
    const v=pick(b,targets.filter(t=>b.kw(t,G)))??pick(b,targets)
    if(v){
      const k=pick(b,ailments(v)),n=Math.min(2,raw(v,k))
      b.modifyKeyword(v,k,{potency:-n});add(b,p,p,'POISON',n)
      b.note('협객 · '+v.name+' '+b.keywordLabel(k)+' -'+n+' · 독 +'+n)
      if(b.kw(v,G))heal(b,p,v,5)
    }
   }
 }
 function hand(b,u){
   if(u.id==='quixote')sync(b,u,true)
   if(u.id==='pavel'&&u.rainDue&&!seal(u)&&!u.hand.some(c=>c.generated&&key(c)==='rain')){
     b.createCard(u,C.rain);delete u.rainDue
   }
 }
 function end(b){
   const p=b.getUnit('pavel'),q=b.getUnit('quixote'),h=pony(b)
   if(p?.hp>0&&!seal(p)){
    change(b,p,N,1,'턴 종료')
    if(raw(p,N)===10&&!p.hand.some(c=>key(c)==='rain')){
      p.rainDue=true;b.note('사천당가 · 만천화우 생성 예약')
    }
   }
   if(h&&q?.hp>0)heal(b,h,h,4)
   if(q&&q.hp<=0){if(h)b.forceDeath(h,'키호테 사망');delete q.returnTurn}
   for(const u of b.front.roster)if(u.summon.id==='bird'&&u.hp>0&&b.turn>u.bornTurn)b.forceDeath(u,'검은 새 소멸')
 }
 function sense(b,i){
   const o=b.getUnit('ousia')
   if(o?.hp>0&&!seal(o)&&o.senses[i]<3){o.senses[i]++;change(b,o,colors[i],1,'공감각')}
 }
 function remaining(canvas,recipe){
   const rest=recipe.slice()
   for(const i of canvas){const j=rest.indexOf(i);if(j<0)return null;rest.splice(j,1)}
   return rest
 }
 function paint(b,o,i){
   if(i==null||seal(o)||raw(o,colors[i])<5)return
   change(b,o,colors[i],-5,'색칠');o.canvas.push(i)
   b.note('캔버스 · '+o.canvas.map(j=>keywords[colors[j]].name.slice(0,2)).join(' / '))
   if(o.canvas.length<3)return
   const {card}=works.find(w=>remaining(o.canvas,w.recipe))
   // Preserve the third color for playback before the instant reset.
   b.recordCanvasCompletion()
   b.createCard(o,card);o.canvas=[]
   b.note('묘화실체 · '+card.name+' 완성 · 캔버스 초기화')
   if(o.lastWork===card.id){b.note('예술가의 변덕 · 같은 작품 연속 완성');add(b,o,o,'DISTRACTION',3)}
   else if(o.lastWork)b.note('예술가의 변덕 · 마력 +'+b.restoreMana(o,2))
   o.lastWork=card.id
 }
 function power(b,u,c,t){
   const id=key(c)
   if(!id)return 0
   const a=b.kw(u,N),r=b.kw(t,R)
   if(u.id==='quixote')return b.kw(u,M)?({strike:3,wind:4,duel:3,leap:4,lance:5,riposte:2}[id]??0):id==='hold'?4:0
   switch(id){
    case 'blades':return a>=3?2:0
    case 'rain':return c.rainPower??a
    case 'poison':return Math.min(8,Math.floor(b.kw(t,'POISON')/5))
    case 'revenge':return r+(r===3?5:0)
    case 'dodge':return (b.kw(t,'POISON')?3:0)+(b.kw(t,'HASTE')?1:0)
    default:return 0
   }
 }
 function before(b,q,c,enemy,self,execute=false){
   const a=b.kw(q,A)
   if(key(c)==='duel'&&enemy>self){
     const n=Math.min(a,3)
     if(execute)change(b,q,A,-n,'명예로운 결투')
     return n*2
   }
   return key(c)==='lance'?(a>=5?3:0)+(b.kw(q,M)&&enemy>=20?5:0):0
 }
 function clash(b,u,c,a,z,use){
   if(a>z&&u.side===b.getUnit('ousia')?.side)sense(b,2)
   if(u.id!=='quixote'||seal(u))return
   change(b,u,A,1+Number(a>z)+Number(a<z),'합 진행')
   if(a<z){b.reserveKeyword(u,'ATTACK_UP',1);b.note('이상주의 · 공격력 증가 1 예약')}
   if(a<=z)return
   if(u.advice?.uid===c.uid&&c.uid)b.note('현명한 조언 · 마력 +'+b.restoreMana(u,1))
   if(key(c)==='lance'){
    if(b.kw(u,M)&&z>=20)change(b,u,A,10,'이상주의')
    const n=change(b,u,A,-10,'정의의 랜스')
    use.damageBonus=n*.05;b.note('정의의 랜스 · 피해량 +'+n*5+'%')
   }
 }
 function damage(b,u,t,c,opts){
   if(u.id==='pavel'&&!seal(u)&&b.kw(t,'POISON'))return .2
   if(u.id!=='quixote'||c.type==='COUNTER'||seal(u))return 0
   return (opts.clashed?.5:-.5)+(key(c)==='leap'?c.leapBonus??0:0)
 }
 function react(b,u,t){
   if(u.side===b.getUnit('ousia')?.side)sense(b,0)
   if(t.side===u.side)return
   if(t.side===b.getUnit('ousia')?.side)sense(b,1)
   const p=b.getUnit('pavel')
   if(p?.hp>0&&p.side===t.side&&b.kw(t,G)&&p.revengeTurn!==b.turn&&!b.kw(p,'INCAPACITATED')&&u.hp>0){
     p.revengeTurn=b.turn;change(b,u,R,1,'당가독심',p)
     b.executeAdditionalAttack(p,u,C.revenge)
   }
 }
 function effect(b,u,c,tr,t,x){
   const id=key(c)
   if(!id)return
   const q=b.getUnit('quixote'),rideOn=b.kw(u,M),i=x.hitIndex??0
   const apply=(v,k,n?,count?)=>add(b,u,v,k,n,count)
   const next=(v,k,n,count?)=>b.queueKeyword(v,k,{potency:n,count,sourceId:u.id})
   const gain=(k,n)=>change(b,u,k,n,c.name)
   const once=(k,n=1)=>{
     if(u[k]?.turn!==b.turn)u[k]={turn:b.turn,count:0}
     return ++u[k].count<=n
   }
   if(tr==='ON_USE'){
    if(c.uid&&u.advice?.uid===c.uid)change(b,u,A,1,'현명한 조언')
    const all=b.friends(u),enemies=b.opponents(u)
    switch(id){
     case 'mount':case 'release':ride(b,u,id==='mount');break
     case 'wind':apply(u,'BREATH',undefined,3);break
     case 'hold':apply(u,'PROTECTION',2);break
     case 'compose':apply(u,'PROTECTION',1);next(u,'POWER_UP',1);break
     case 'start':
      gain(A,2)
      if(rideOn){next(u,'HASTE',2);next(u,'BREATH',2,2)}
      else{heal(b,u,pony(b),10);b.restoreMana(u,3)}break
     case 'rain':c.rainPower=b.kw(u,N);b.note('만천화우 · 암기 참조 위력 +'+c.rainPower);break
     case 'forge':gain(N,3);break
     case 'herb':apply(t,'POISON',undefined,2);apply(u,'POISON',3);break
     case 'mist':apply(u,'POISON',3,2);break
     case 'red':paint(b,u,0);break
     case 'blue':paint(b,u,1);apply(u,'PROTECTION',2);break
     case 'yellow':paint(b,u,2);break
     case 'random':if(!seal(u))paint(b,u,pick(b,[0,1,2].filter(j=>b.kw(u,colors[j])>=5)));break
     case 'sketch':colors.forEach(k=>gain(k,2));break
     case 'repaint':gain(colors[u.canvas.pop()],5);paint(b,u,colors.indexOf(c.choice));delete c.choice;break
     case 'redRoom':enemies.forEach(v=>apply(v,'BURN',3,3));break
     case 'blueRoom':for(const v of all){apply(v,'SHIELD',24);apply(v,'PROTECTION',3);next(v,'DEFENSE_UP',2)}break
     case 'sunflower':for(const v of all){
       heal(b,u,v,Math.floor(v.maxHp/4));apply(v,'REGEN',4,2);(v.sunflowers??=[]).push(2);if(v.hp<v.maxHp/2)apply(v,'BLESSING',1)
     }break
     case 'scream':enemies.forEach(v=>apply(v,'DISTRACTION',2));break
     case 'sunrise':for(const v of all){apply(v,'ATTACK_UP',2);apply(v,'DAMAGE_UP',2);apply(v,'BREATH',5,3);next(v,'HASTE',2)}break
     case 'memory':for(const v of all)if(v!==u)apply(v,'SHIELD',12);break
     case 'star':for(const v of all){if(!v.summon)b.restoreMana(v,5);apply(v,'MANA_EFFICIENCY',1);next(v,'HASTE',2);next(v,'BREATH',3,2)}break
     case 'kiss':heal(b,u,t,20);apply(t,'POWER_UP',3);apply(t,'DAMAGE_UP',3);apply(t,'BLESSING',1);next(t,'ATTACK_UP',2);break
     case 'field':
      if(!seal(u)){
        const flock=[]
        for(let j=0;j<3&&b.canSummon(u,bird);j++){
          const v=b.summon(u,bird);v.firstAction=b.turn;b.front.prepare(v);flock.push(v)
        }
        // A mind-controlled cast happens before enemy slots exist; startTurn plans the whole front line afterwards.
        const speed=v=>(v.slots[0]??v.intents[0])?.speed??0
        if(!b.directing)for(const v of flock.sort((a,z)=>speed(z)-speed(a)))b.front.plan(v)
      }
      b.friends(u).forEach(v=>apply(v,'HASTE',1));break
     case 'guernica':enemies.forEach(v=>apply(v,'VULNERABLE',1));break
    }
   }
   if(tr==='ON_CLASH_WIN')switch(id){
     case 'strike':apply(u,'BREATH',2);break
     case 'duel':apply(u,'BREATH',3,2);break
     case 'leap':next(u,'HASTE',2);break
     case 'charge':if(q?.hp>0){change(b,q,A,1,'주인을 위하여');next(q,'HASTE',1)}break
     case 'poison':{const n=Math.floor((t.keywords.POISON?.count??0)/2);if(n)apply(t,'POISON',undefined,n)}break
     case 'yellow':b.restoreMana(u,1);break
     case 'redRoom':case 'guernica':x.attackUse.damageBonus=id==='redRoom'?.30:.26;break
     case 'scream':b.opponents(u).forEach(v=>next(v,'POWER_DOWN',2));break
   }
   if(tr==='ON_CLASH_LOSE'&&id==='duel')gain(A,2)
   if(tr==='BEFORE_COUNTER_HIT'&&id==='riposte'&&b.kw(u,A))apply(u,'SHIELD',b.kw(u,A))
   if(tr==='ON_HIT_TAKEN')switch(id){
     case 'hold':if(once('held')){gain(A,2);if(!rideOn)b.restoreMana(u,2)}break
     case 'mist':apply(t,'POISON',1,2);if(once('mist'))next(t,'ATTACK_DOWN',1);break
     case 'blueRoom':if(once('room'))apply(t,'ATTACK_DOWN',2,2);break
     case 'memory':if(once('memory')){next(t,'BIND',3);t.capTurn=b.turn+1;b.note(t.name+' 기억의 지속 · 다음 턴 속도 상한 3')}break
   }
   if(tr==='ON_EVADE_SUCCESS'&&x.attacker){
    if(id==='dodge'){if(once('dodged',2))gain(N,1);apply(x.attacker,'POISON',1)}
    if(id==='splash'){if(!seal(u)&&once('splashed',3))gain(pick(b,colors),2);if(once('stunned'))next(x.attacker,'PARALYSIS',1)}
   }
   const use=x.attackUse??{}
   if(tr==='ON_HIT_START'&&id==='blades'){
     use.current=gain(N,-1);use.total=(use.total??0)+use.current
   }
   if(tr!=='ON_HIT')return
   if(u.id==='pavel'&&!seal(u)){
     if(!use.transferred&&u.keywords.POISON){
      const {potency,count}=u.keywords.POISON
      delete u.keywords.POISON;apply(t,'POISON',potency,count)
      b.note('중원제일독문 · '+t.name+' 독 이전 '+potency+'/'+count)
     }
     use.transferred=true;apply(t,'POISON',1)
   }
   let spent=0
   switch(id){
    case 'strike':apply(t,'RUPTURE',2);if(!rideOn)gain(A,1);break
    case 'wind':apply(t,'RUPTURE',i===2?3:undefined,1);if(i===2&&rideOn)next(u,'HASTE',2);break
    case 'duel':apply(t,'ATTACK_DOWN',1,2);break
    case 'leap':case 'riposte':
     apply(t,'RUPTURE',2,2)
     if(id==='riposte'&&!rideOn&&pony(b)&&t.hp>0)b.executeAdditionalAttack(pony(b),t,C.kick)
     break
    case 'lance':apply(t,'RUPTURE',5,3);next(t,'VULNERABLE',2);break
    case 'charge':apply(t,'VULNERABLE',1);break
    case 'kick':apply(t,'RUPTURE',1);next(t,'BIND',2);break
    case 'knife':spent=gain(N,-1);apply(t,'POISON',undefined,1);break
    case 'blades':spent=use.current;apply(t,'POISON',undefined,i===2&&use.total===3?3:1);break
    case 'rain':
     spent=use.rain??(use.rain=gain(N,-10));apply(t,'POISON',spent?Math.min(5,spent):undefined,3)
     next(t,'PARALYSIS',1);break
    case 'poison':{
     const n=Math.floor(raw(t,'POISON')/2)
     if(n)apply(t,'POISON',n)
     if(raw(t,'POISON')>t.keywords.POISON?.count)apply(t,'POISON',undefined,5)
    }break
    case 'revenge':{
     apply(t,'POISON',2,2);const r=b.kw(t,R);gain(N,r)
     if(r===3)change(b,t,R,-3,c.name,u)
    }break
    case 'red':apply(t,'BURN',2);break
    case 'yellow':next(u,'HASTE',1);break
    case 'random':gain(colors[i],1);break
    case 'redRoom':apply(t,'BURN',5,3);b.triggerBurn(t,true);break
    case 'scream':next(t,'PARALYSIS',3);next(t,'ATTACK_DOWN',2);break
    case 'guernica':apply(t,'BURN',3);apply(t,'BLEED',3);next(t,'DAMAGE_DOWN',4);break
    case 'peck':apply(t,'BLEED',2,1);break
   }
   if(u.id==='pavel'&&!seal(u)&&raw(t,'POISON')===99&&t.keywords.POISON.count===99){
     delete t.keywords.POISON
     b.dealEffectDamage(u,t,500,{exact:true,noShare:true,ignoreShield:true,label:'중원제일독문 · 독 제거'})
   }
   if(spent)b.dealEffectDamage(u,t,spent*3,{exact:true,label:'사천당가'})
 }
 // Evaluate one physical card at a time in an isolated copy. Do not roll battle RNG.
 function recommend(b){
   const q=b.getUnit('quixote')
   if(!q?.hp||q.side==='ENEMY'||!b.kw(q,M)||b.kw(q,'INCAPACITATED'))return
   let best
   for(const c of q.hand){
    if(!['ATTACK','MULTI_ATTACK'].includes(c.type)||b.useError(q,c))continue
    for(const i of b.allIntents())for(const s of q.slots){
      if(b.manaCost(q,c,i)+b.totalPlannedMana(q,s.id,c.uid)>q.mana)continue
      const sim=Object.assign(Object.create(Object.getPrototypeOf(b)),b,{
        rng:()=>.999999,log:[],events:[],deferred:[],keywordLog:new Map(),clashPower:new WeakMap(),
        status:'RESOLVING',playbackFrames:undefined,testingAdvice:true
      })
      const clone=x=>JSON.parse(JSON.stringify(x))
      sim.allies=clone(b.allies);sim.boss=clone(b.boss)
      b.encounter.copyPreviewState?.(b.boss,sim.boss)
      sim.front=Object.assign(Object.create(Object.getPrototypeOf(b.front)),{b:sim,roster:clone(b.front.roster),pending:[]})
      const u=sim.getUnit(q.id),slot=u.slots.find(v=>v.id===s.id),intent=sim.allIntents().find(v=>v.id===i.id)
      u.advice={uid:c.uid}
      Object.assign(slot,{cardUid:c.uid,targetSlotId:i.id,targetId:i.ownerId})
      if(sim.canLink(slot,intent,c)){slot.targetIntentId=i.id;sim.resolveLinked(slot,intent)}
      else{slot.targetIntentId=null;sim.resolveAlly(slot)}
      const total=sim.events.filter(e=>e.type==='HIT'&&e.attackerId===q.id&&e.cardId===c.id)
        .reduce((sum,e)=>sum+e.hpDamage+e.overkill,0)
      if(!best||total>best.damage)best={uid:c.uid,intent:i.id,slot:s.id,damage:total,name:c.name,target:b.intentOwner(i).name+' · 속도 '+i.speed+' / 키호테 속도 '+s.speed}
    }
   }
   return best
 }
 const api={heroes,keywords,limits,colors,works,horse,bird,init,start,end,hand,health,death,grace,bonus,speed,change,paint,remaining,choices,error,key,power,before,clash,damage,effect,react,recommend,refresh}
 root.City=api
 if(typeof module!=='undefined')module.exports=api
})(globalThis)
