// Montre's time stop on screen. Battle rules live in montre.ts; everything here only reads that
// state or calls its API, so losing this layer (reset) never changes the battle.
import type {SoundName} from './sound';

interface Reservation {uid:string;cardId:string;ownerId:string;targetId?:string;intentId?:string;cost:number}
interface Host {
  battle:()=>any;
  /** True while another sequence owns the screen. */
  busy:()=>boolean;
  release:()=>void;
  instant:()=>boolean;
  sound:(name:SoundName)=>void;
  toast:(message:string)=>void;
  vitals:(unit:Combatant)=>string;
  mana:(unit:Combatant)=>void;
  effects:(card:CardDefinition)=>string;
  image:(id:string)=>string;
  log:()=>void;
  tidy:()=>void;
}
const esc=(s:unknown)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] as string));
const ticks=(from:number,to:number,radius:number)=>Array.from({length:radius},(_,i)=>{
  const a=i*Math.PI*2/radius,long=i%(radius/12)===0?4:0;
  return `<path d="M${50+Math.sin(a)*(from-long)} ${56-Math.cos(a)*(from-long)}L${50+Math.sin(a)*to} ${56-Math.cos(a)*to}"/>`;
}).join('');
const watch=(className:string)=>`<svg class="${className}" viewBox="0 0 100 106" aria-hidden="true"><g fill="none" stroke="#e8c574"><circle cx="50" cy="7" r="5" stroke-width="2.4"/><path d="M46 13h8v5h-8z" fill="#e8c574"/><circle cx="50" cy="56" r="42" fill="#171b29ee" stroke-width="5"/><circle cx="50" cy="56" r="37" stroke="#fff0c2" stroke-width=".8"/><g stroke="#fff0c2" stroke-width="1.3">${ticks(34,36,60)}</g><path d="M50 56V33M50 56l14 8" stroke="#fff0c2" stroke-width="3" stroke-linecap="round"/></g><g class="watch-second"><path d="M50 66V24" stroke="#e8c574" stroke-width="1.8" stroke-linecap="round"/><circle cx="50" cy="56" r="3" fill="#e8c574"/></g></svg>`;
const reticle='<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="#e8c574" stroke-width="3"><circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="20" stroke="#fff0c2" stroke-width="1.5" stroke-dasharray="7 5"/><path d="M50 2v26M50 72v26M2 50h26M72 50h26"/><path d="M50 42l8 8-8 8-8-8z" fill="#fff0c2" stroke="none"/></g></svg>';

export function createTimeStopUi(host:Host){
  const M=(window as any).Montre;
  const $=(id:string)=>document.getElementById(id)!;
  const arena=$('battleArena'),hand=$('hand'),queueBox=$('timeQueue'),goButton=$('timeGo') as HTMLButtonElement,badge=$('turnBadge');
  const fx=document.createElement('div');
  fx.className='time-fx';
  arena.append(fx);
  let generation=0,locked=false,active=false,picking:string|null=null;
  let drag:{card?:string;uid?:string}|null=null;
  // Reservations already released and now being played back; null outside that phase.
  let running:Reservation[]|null=null,current='';
  const wait=(ms:number)=>new Promise<void>(done=>setTimeout(done,ms));
  const frozen=():Combatant|undefined=>host.battle()&&M.frozen(host.battle());
  const ready=()=>!!frozen()&&!locked&&!host.busy();
  const cardOf=(id:string):CardDefinition=>M.timeCards.find((c:CardDefinition)=>c.id===id);
  const sprite=(id:string)=>Array.from(arena.querySelectorAll<HTMLElement>('.unit-sprite')).find(el=>el.dataset.unit===id);
  const intentNode=(id?:string)=>Array.from(arena.querySelectorAll<HTMLElement>('[data-intent]')).find(el=>el.dataset.intent===id);

  // ---- Color inversion ---------------------------------------------------------------
  const paintings=()=>Array.from(arena.querySelectorAll<HTMLElement>('.battle-scenery:not(.time-wave),.unit-sprite>:is(.unit-sprite-image,.hero-body-symbol):not(.time-wave):not(.time-ghost)'))
    .filter(el=>!el.closest('.time-owner'));
  function stopped(ownerId:string|null){
    arena.classList.toggle('time-stopped',!!ownerId);
    for(const el of Array.from(arena.querySelectorAll('.time-owner')))el.classList.remove('time-owner');
    if(ownerId)sprite(ownerId)?.closest('.battle-hero')?.classList.add('time-owner');
  }
  // Copies already wearing the next colors are revealed by a growing circle, then thrown away.
  async function wave(ownerId:string,invert:boolean){
    const base=arena.getBoundingClientRect(),x=base.left+base.width/2,y=base.top+base.height/2,far=Math.hypot(base.width,base.height)/2+8;
    sprite(ownerId)?.closest('.battle-hero')?.classList.add('time-owner');
    const copies=paintings().map(el=>{
      const box=el.getBoundingClientRect(),copy=el.cloneNode(true) as HTMLElement;
      copy.classList.add('time-wave');
      const zoom=(box.width/el.offsetWidth)||1,mirror=getComputedStyle(el).scale.startsWith('-1');
      const cx=(mirror?box.right-x:x-box.left)/zoom,cy=(y-box.top)/zoom;
      if(!el.matches('.battle-scenery'))Object.assign(copy.style,{position:'absolute',inset:'auto',left:el.offsetLeft+'px',top:el.offsetTop+'px',width:el.offsetWidth+'px',height:el.offsetHeight+'px'});
      copy.style.setProperty('filter',invert?'invert(1)':'none','important');
      el.after(copy);
      copy.animate([{clipPath:`circle(0px at ${cx}px ${cy}px)`},{clipPath:`circle(${far/zoom}px at ${cx}px ${cy}px)`}],{duration:400,fill:'both',easing:'ease-in'});
      return copy;
    });
    const ring=document.createElement('i');
    ring.className='time-ring';
    fx.append(ring);
    ring.animate([{width:'0px',height:'0px',opacity:1},{width:far*2+'px',height:far*2+'px',opacity:.5}],{duration:400,fill:'both',easing:'ease-in'});
    await wait(400);
    for(const node of [...copies,ring])node.remove();
  }
  async function cinema(ownerId:string,enter:boolean):Promise<boolean>{
    const mine=++generation,alive=()=>mine===generation;
    if(host.instant()){stopped(enter?ownerId:null);return true;}
    const stage=document.createElement('div');
    stage.className='time-cinema';
    stage.innerHTML=watch('');
    fx.append(stage);
    const second=stage.querySelector('.watch-second')!;
    stage.animate([{opacity:0,scale:.35,filter:'blur(7px)'},{opacity:1,scale:1,filter:'blur(0)'}],{duration:300,easing:'ease-out',fill:'both'});
    await wait(enter?300:250);if(!alive())return false;
    host.sound('clock');
    if(enter){
      second.animate([{rotate:'0deg'},{rotate:'1800deg'}],{duration:500,easing:'linear',fill:'both'});
      await wait(500);if(!alive())return false;
      host.sound('timestop');
      stage.animate([{filter:'brightness(1)'},{filter:'brightness(2.6) drop-shadow(0 0 22px #fff0c2)'},{filter:'brightness(1.1)'}],{duration:180});
      await wait(100);
    }else{
      second.animate([{rotate:'0deg'},{rotate:'1440deg'}],{duration:1000,easing:'cubic-bezier(.6,0,1,1)',fill:'both'});
      await wait(350);
    }
    if(!alive())return false;
    await wave(ownerId,enter);if(!alive())return false;
    stopped(enter?ownerId:null);
    stage.animate([{opacity:1,scale:1},{opacity:0,scale:1.25}],{duration:300,fill:'both'}).finished.then(()=>stage.remove(),()=>{});
    return true;
  }

  // ---- Markers on the battlefield ----------------------------------------------------
  function marks():Reservation[]{
    if(running)return running;
    const b=host.battle(),u=frozen();
    if(u)return M.queue(u);
    // Effects released earlier this turn stay marked while the player prepares the battle.
    const m=b?.status==='PLANNING'&&b.allies.find((x:Combatant)=>x.id==='montre');
    if(!m||m.hp<=0)return [];
    const own=(id:string,more={})=>({uid:'kept-'+id,cardId:'montre-'+id,ownerId:m.id,cost:0,...more});
    return [
      ...(m.angle?.turn===b.turn&&!m.angle.card?[own('angle')]:[]),
      ...(m.riposte?.turn===b.turn?[own('ready')]:[]),
      ...(m.voided?.turn===b.turn?[own('dodge',{intentId:m.voided.intentId})]:[])
    ];
  }
  const nodes=new Map<string,HTMLElement[]>();
  function dropMarks(uid:string){for(const node of nodes.get(uid)??[])node.remove();nodes.delete(uid);}
  function drawMarks(){
    const list=marks(),keep=new Set(list.map(r=>r.uid)),base=fx.getBoundingClientRect(),shots=new Map<string,number>();
    for(const [uid,els] of [...nodes])if(!keep.has(uid)||els.some(el=>!el.isConnected))dropMarks(uid);
    for(const r of list){
      const c=cardOf(r.cardId),body=sprite(r.cardId===M.cards.dodge.id||!r.targetId?r.ownerId:r.targetId);
      if(!body)continue;
      const box=body.getBoundingClientRect();
      const add=(parent:Element,className:string,html=''):HTMLElement=>{
        const node=document.createElement('span');
        node.className='time-mark '+className;node.dataset.mark=r.uid;node.innerHTML=html;
        parent.append(node);nodes.set(r.uid,[...(nodes.get(r.uid)??[]),node]);return node;
      };
      const at=(node:HTMLElement,x:number,y:number,size?:number)=>{
        node.style.left=x-base.left+'px';node.style.top=y-base.top+'px';
        if(size)node.style.width=node.style.height=size+'px';
      };
      const old=nodes.get(r.uid)?.[0],cx=box.left+box.width/2,cy=box.top+box.height/2;
      if(c===M.cards.angle){
        const image=body.querySelector('.unit-sprite-image:not(.time-ghost)');
        if(!old&&image)for(const side of ['left','right']){
          const ghost=image.cloneNode() as HTMLElement;
          ghost.className='time-mark time-ghost unit-sprite-image '+side;ghost.dataset.mark=r.uid;
          body.prepend(ghost);nodes.set(r.uid,[...(nodes.get(r.uid)??[]),ghost]);
        }
      }else if(c===M.cards.dodge){
        const slot=intentNode(r.intentId),intent=host.battle().allIntents().find((i:BossIntent)=>i.id===r.intentId);
        if(!old&&slot)add(slot,'time-void',intent?.card.type==='AREA_ATTACK'?'<em>몽트르만</em>':'');
      }else if(c===M.cards.ready){
        const size=Math.max(22,Math.min(34,box.height*.3));
        at(old??add(fx,'time-riposte',watch('')),box.right-size*.1,box.top+box.height*.62,size);
      }else if(c===M.cards.bullet){
        const n=shots.get(r.targetId!)??0;shots.set(r.targetId!,n+1);
        // Two on each side, clear of the slots above and the vitals below.
        const side=n%2?1:-1,x=cx+side*(Math.min(box.width,box.height)/2+4),y=box.top+box.height*(n<2?.28:.66);
        const node=old??add(fx,'time-bullet','<i></i>');
        at(node,x,y);node.style.rotate=Math.atan2(cy-y,cx-x)+'rad';
      }else if(c===M.cards.evidence){
        const node=old??add(fx,'time-evidence');
        at(node,cx,cy,Math.min(box.width,box.height)*.94);
      }else if(c===M.cards.mate){
        at(old??add(fx,'time-mate',reticle),cx,box.top+box.height*.24,Math.max(46,Math.min(110,box.height*.72)));
      }
    }
  }

  // ---- Panels ------------------------------------------------------------------------
  const describe=(c:CardDefinition)=>host.effects(c)+(c.flavor?`<p class="flavor-text">${esc(c.flavor)}</p>`:'');
  const cost=(n:number)=>`<img src="${esc(host.image(M.SEC))}" alt="초침">${n}`;
  function targetText(r:Reservation):string{
    const b=host.battle(),t=b.getUnit(r.targetId),i=r.intentId&&b.allIntents().find((x:BossIntent)=>x.id===r.intentId);
    return t?t.name+(i?` · 속도 ${i.speed}`:''):'대상 없음';
  }
  function drawQueue(list:Reservation[],p:any){
    const play=!!running;
    queueBox.innerHTML=`<div class="time-queue-head"><strong>행동 예약</strong><div class="time-preview" aria-live="polite">${[
      ['소모 초침',p.spent],['남은 초침',p.left],['사용 카드',p.kinds+'종'],['사건 종결 위력','+'+p.power],['속도','+'+p.speed],['보호',p.protection]
    ].map(([name,value])=>`<span>${name} <b>${value}</b></span>`).join('')}</div><button type="button" class="ghost tiny" id="timeClear" ${play||!list.length?'disabled':''}>예약 초기화</button></div>
    <ol class="time-list">${list.length?list.map((r,i)=>{
      const c=cardOf(r.cardId);
      return `<li class="time-item ${r.uid===current?'playing':''}" data-reserve="${esc(r.uid)}" draggable="${!play}" tabindex="0" aria-label="${i+1}번째 ${esc(c.name)}, ${esc(targetText(r))}, 초침 ${r.cost}. 좌우 방향키로 순서 변경"><b class="time-order">${i+1}</b><span class="time-name">${esc(c.name)}</span><small>${esc(targetText(r))}</small><span class="time-cost">${cost(r.cost)}</span>${play?'':`<button type="button" class="time-cancel" data-cancel-reserve="${esc(r.uid)}" aria-label="${esc(c.name)} 예약 취소">✕</button>`}</li>`;
    }).join(''):`<li class="time-empty">${play?'':'카드를 사용하여 정지된 시간에서의 행동을 준비하세요.'}</li>`}</ol><aside class="time-info" hidden></aside>`;
  }
  function drawHand(u:Combatant){
    const b=host.battle(),left=hand.dataset.owner==='time'?hand.scrollLeft:0;
    hand.dataset.owner='time';
    hand.innerHTML=M.timeCards.map((c:CardDefinition,index:number)=>{
      const reason=M.blocked(b,u,c),rest=M.usesLeft(u,c),offset=index*2/(M.timeCards.length-1)-1;
      return `<button type="button" class="hand-card card-type-special time-card ${reason?'unusable':''} ${picking===c.id?'picking':''}" data-time-card="${c.id}" aria-disabled="${!!reason}" draggable="${!reason&&!!c.picks}" ${reason?`title="${esc(reason)}"`:''} style="--fan-angle:${(offset*4).toFixed(2)}deg;--fan-drop:${(offset*offset*10).toFixed(2)}px" aria-label="${esc(c.name)}, 초침 ${c.seconds}, 남은 횟수 ${rest}${reason?', '+esc(reason):''}"><div class="card-title">${esc(c.name)}</div><div class="card-mana special-card-mana time-card-cost" title="소모 초침">${cost(c.seconds!)}</div><div class="card-type-label">✦ 특수 · 시간 정지</div><div class="card-effect-text">${describe(c)}</div><div class="card-assignment">${reason?`<em>${esc(reason)}</em>`:picking===c.id?'대상을 선택하세요':`남은 횟수 ${rest}회`}</div></button>`;
    }).join('');
    hand.scrollLeft=left;
  }
  function drawSeconds(u:Combatant,change=0){
    const slots=sprite(u.id)?.closest('.battle-hero')?.querySelector<HTMLElement>('.hero-slots');
    if(!slots)return;
    let node=slots.querySelector<HTMLElement>('.time-seconds');
    if(!node){
      node=document.createElement('div');
      node.className='time-seconds';
      node.innerHTML=`<img src="${esc(host.image(M.SEC))}" alt="초침"><b></b>`;
      slots.append(node);
    }
    const number=node.querySelector('b')!;
    number.textContent=String(M.seconds(u));
    if(change&&!host.instant()){
      const color=change<0?'#ff5d5d':'#fff6d6';
      number.animate([{scale:1},{scale:change<0?.78:1.25,color,textShadow:`0 0 14px ${color}`,offset:.35},{scale:1}],{duration:380,easing:'ease-out'});
    }
  }
  function highlight(){
    const b=host.battle(),u=frozen();
    for(const el of Array.from(arena.querySelectorAll('.time-target')))el.classList.remove('time-target');
    const c=picking&&cardOf(picking);
    if(!c||!u)return;
    for(const id of M.choices(b,u,c))(c.picks==='INTENT'?intentNode(id):sprite(id))?.classList.add('time-target');
  }
  /** Brings every time-stop element in line with the battle. Safe to call at any moment. */
  function sync(change=0,on=true){
    const b=host.battle(),u=locked||!on?undefined:frozen(),show=!!u||!!running;
    if(show!==active){
      active=show;
      $('battleScreen').classList.toggle('time-stop',show);
      queueBox.hidden=goButton.hidden=!show;
      badge.classList.toggle('time-badge',show);
    }
    if(!show){
      if(!locked)stopped(null);
      picking=null;
      if(queueBox.childElementCount)queueBox.replaceChildren();
    }else{
      badge.innerHTML=`<span>TIME STOP</span><small>정지된 시간 · TURN ${b.turn}</small>`;
      $('execute').classList.add('hidden');
      for(const id of ['autoAssign','clearSlot','chooseTrainingCard'])($(id) as HTMLButtonElement).disabled=true;
      $('targetBody').classList.add('hidden');
      goButton.disabled=!!running;
    }
    if(u){
      const owner=sprite(u.id)?.closest('.battle-hero');
      stopped(u.id);
      if(picking&&M.blocked(b,u,cardOf(picking)))picking=null;
      const vitals=owner?.querySelector('.battle-unit-vitals');
      if(vitals)vitals.outerHTML=host.vitals(u);
      goButton.classList.toggle('empty',M.seconds(u)===0);
      $('battleStage').textContent='정지된 시간';
      $('stageHelp').textContent=picking?(cardOf(picking).picks==='INTENT'?'몽트르를 노리는 적의 공격 슬롯을 선택하세요. ESC 키로 취소':'효과를 적용할 적을 선택하세요. ESC 키로 취소'):'전용 카드로 행동을 예약한 뒤 GO를 누르세요.';
      drawSeconds(u,change);host.mana(u);drawHand(u);
      drawQueue(M.queue(u),M.preview(u));
      highlight();host.log();
    }
    if(on)drawMarks();
    host.tidy();
  }

  // ---- Input -------------------------------------------------------------------------
  function reserve(cardId:string,target?:string){
    const c=cardOf(cardId),result=M.reserve(host.battle(),cardId,target);
    if(!result.ok){host.toast(result.reason);return;}
    picking=null;host.sound('card');sync(-c.seconds!);
  }
  function choose(cardId:string){
    const c=cardOf(cardId),reason=M.blocked(host.battle(),frozen(),c);
    if(reason){host.toast(reason);return;}
    if(!c.picks){reserve(cardId);return;}
    picking=picking===cardId?null:cardId;sync();
  }
  function undo(uid?:string){
    const u=frozen()!,before=M.seconds(u);
    const result=uid?M.cancel(host.battle(),uid):M.clear(host.battle());
    if(result.ok)sync(M.seconds(u)-before);
  }
  // What the pointer is over, in the terms the given card needs.
  function under(target:HTMLElement,c:CardDefinition):string|undefined{
    if(!arena.contains(target))return undefined;
    const intent=target.closest<HTMLElement>('[data-intent]')?.dataset.intent;
    if(c.picks==='INTENT')return intent;
    return target.closest<HTMLElement>('.unit-sprite[data-unit]')?.dataset.unit??target.closest<HTMLElement>('[data-idle]')?.dataset.idle
      ??(intent&&(host.battle().allIntents().find((i:BossIntent)=>i.id===intent)?.ownerId??'boss'));
  }
  document.addEventListener('click',ev=>{
    const target=ev.target as HTMLElement;
    if(!frozen()||!(arena.contains(target)||hand.contains(target)||queueBox.contains(target)||goButton.contains(target)))return;
    const open=!picking&&target.closest('.unit-sprite[data-unit]')||target.closest('.token');
    if(open)return;
    ev.stopPropagation();
    if(!ready())return;
    const card=target.closest<HTMLElement>('[data-time-card]')?.dataset.timeCard,uid=target.closest<HTMLElement>('[data-cancel-reserve]')?.dataset.cancelReserve;
    if(card)choose(card);
    else if(uid)undo(uid);
    else if(target.closest('#timeClear'))undo();
    else if(goButton.contains(target)){picking=null;host.release();}
    else if(picking){
      const id=under(target,cardOf(picking));
      if(id)reserve(picking,id);
    }
  },true);
  document.addEventListener('keydown',ev=>{
    if(!ready())return;
    const target=ev.target as HTMLElement,item=target.closest?.<HTMLElement>('[data-reserve]');
    if(ev.key==='Escape'&&picking){picking=null;sync();ev.stopPropagation();}
    else if((ev.key==='Enter'||ev.key===' ')&&target.closest?.('[data-intent]')){
      ev.preventDefault();ev.stopPropagation();
      if(picking)reserve(picking,under(target,cardOf(picking)));
    }else if(item&&target===item&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){
      ev.preventDefault();
      const uid=item.dataset.reserve!,at=M.queue(frozen()).findIndex((r:Reservation)=>r.uid===uid);
      M.move(host.battle(),uid,at+(ev.key==='ArrowLeft'?-1:1));sync();
      queueBox.querySelector<HTMLElement>(`[data-reserve="${uid}"]`)?.focus();
    }
  },true);
  // Where a dragged reservation would land, counted without the dragged one.
  function gap(x:number){
    const items=Array.from(queueBox.querySelectorAll<HTMLElement>('[data-reserve]')).filter(el=>el.dataset.reserve!==drag?.uid);
    const found=items.findIndex(el=>{const r=el.getBoundingClientRect();return x<r.left+r.width/2;});
    return {items,index:found<0?items.length:found};
  }
  const clearDrag=()=>{for(const el of Array.from(document.querySelectorAll('.insert-before,.insert-after,.time-dragging,.time-over')))el.classList.remove('insert-before','insert-after','time-dragging','time-over');};
  document.addEventListener('dragstart',ev=>{
    if(!frozen())return;
    const target=ev.target as HTMLElement,card=target.closest?.<HTMLElement>('[data-time-card]'),item=target.closest?.<HTMLElement>('[data-reserve]');
    ev.stopPropagation();
    if(!ready()||!(card||item)){ev.preventDefault();return;}
    drag=item?{uid:item.dataset.reserve}:{card:card!.dataset.timeCard};
    ev.dataTransfer?.setData('text/plain',(item??card)!.dataset.reserve??card!.dataset.timeCard!);
    if(ev.dataTransfer)ev.dataTransfer.effectAllowed='move';
    (item??card)!.classList.add('time-dragging');
    if(drag.card){picking=drag.card;highlight();}
  },true);
  document.addEventListener('dragover',ev=>{
    if(!frozen())return;
    ev.stopPropagation();
    if(!drag||!ready())return;
    const target=ev.target as HTMLElement;
    for(const el of Array.from(document.querySelectorAll('.insert-before,.insert-after,.time-over')))el.classList.remove('insert-before','insert-after','time-over');
    if(drag.uid&&queueBox.contains(target)){
      ev.preventDefault();
      const {items,index}=gap(ev.clientX);
      if(items[index])items[index].classList.add('insert-before');else items[items.length-1]?.classList.add('insert-after');
    }else if(drag.card){
      const c=cardOf(drag.card),id=under(target,c);
      if(id&&M.choices(host.battle(),frozen(),c).includes(id)){
        ev.preventDefault();
        (c.picks==='INTENT'?intentNode(id):sprite(id))?.classList.add('time-over');
      }
    }
  },true);
  document.addEventListener('drop',ev=>{
    if(!drag||!frozen())return;
    ev.stopPropagation();ev.preventDefault();
    const now=drag,target=ev.target as HTMLElement;
    const index=gap(ev.clientX).index;
    drag=null;clearDrag();
    if(!ready())return;
    if(now.uid&&queueBox.contains(target)){M.move(host.battle(),now.uid,index);sync();}
    else if(now.card){
      const id=under(target,cardOf(now.card));
      picking=null;
      if(id)reserve(now.card,id);
      sync();
    }
  },true);
  document.addEventListener('dragend',()=>{if(!drag)return;drag=null;picking=null;clearDrag();if(ready())sync();},true);
  // Hovering a reservation shows its card and lights up everything tied to it.
  function inspect(item:HTMLElement|null){
    for(const el of Array.from(arena.querySelectorAll('.time-hot')))el.classList.remove('time-hot');
    const info=queueBox.querySelector<HTMLElement>('.time-info');
    if(!info)return;
    const r=item&&!running&&marks().find(x=>x.uid===item.dataset.reserve);
    info.hidden=!r;
    if(!r)return;
    const c=cardOf(r.cardId),box=item!.getBoundingClientRect();
    info.innerHTML=`<strong>${esc(c.name)}</strong><small>특수 · 초침 ${c.seconds} · ${esc(targetText(r))}</small>${describe(c)}`;
    info.style.left=Math.max(6,Math.min(innerWidth-info.offsetWidth-6,box.left+box.width/2-info.offsetWidth/2))+'px';
    info.style.bottom=innerHeight-queueBox.getBoundingClientRect().top+6+'px';
    if(r.targetId)sprite(r.targetId)?.classList.add('time-hot');
    intentNode(r.intentId)?.classList.add('time-hot');
    for(const node of nodes.get(r.uid)??[])node.classList.add('time-hot');
  }
  for(const type of ['pointerover','focusin'])queueBox.addEventListener(type,ev=>{if(!drag)inspect((ev.target as HTMLElement).closest<HTMLElement>('[data-reserve]'));});
  for(const type of ['pointerleave','focusout'])queueBox.addEventListener(type,()=>inspect(null));

  // ---- Sequences ---------------------------------------------------------------------
  async function enter(ownerId:string){
    locked=true;
    const done=await cinema(ownerId,true);
    if(!done)return;
    locked=false;sync();
    if(!host.instant())for(const node of [queueBox,goButton,hand])node.animate([{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],{duration:300,easing:'ease-out'});
  }
  /** Plays the release. The reservations stay listed until each one has been played. */
  async function release(ownerId:string,list:Reservation[],preview:any):Promise<boolean>{
    running=[...list];current='';locked=true;
    inspect(null);
    goButton.disabled=true;drawQueue(running,preview);
    const done=await cinema(ownerId,false);
    if(done){locked=false;arena.querySelector('.time-seconds')?.remove();}
    return done;
  }
  const head=(uid:string,cls:string)=>queueBox.querySelector(`[data-reserve="${uid}"]`)?.classList.add(cls);
  async function begin(event:any){
    const r=event.reservation as (Reservation&{name:string;order:string;cancelled:boolean})|undefined;
    if(!r||!running)return;
    current=r.uid;head(r.uid,'playing');
    $('battleStage').textContent=`예약 행동 ${r.order}`;
    $('stageHelp').textContent=r.name+(r.targetId?` → ${host.battle().getUnit(r.targetId)?.name}`:'')+(r.cancelled?' · 취소':'');
    const node=nodes.get(r.uid)?.[0],body=r.targetId&&sprite(r.targetId);
    if(r.cancelled||!node||!body){await wait(r.cancelled?240:120);return;}
    const a=node.getBoundingClientRect(),z=body.getBoundingClientRect();
    if(r.cardId===M.cards.bullet.id){
      host.sound('shot');
      const dx=z.left+z.width/2-a.left-a.width/2,dy=z.top+z.height/2-a.top-a.height/2;
      await node.animate([{translate:`${-dx*.35}px ${-dy*.35}px`},{translate:`${dx}px ${dy}px`}],{duration:230,easing:'ease-in',composite:'add'}).finished.catch(()=>{});
      dropMarks(r.uid);
    }else if(r.cardId===M.cards.mate.id){
      host.sound('shot');
      await node.animate([{scale:1.5,rotate:'0deg',opacity:1},{scale:.18,rotate:'180deg',opacity:1,translate:`0 ${z.height*.26}px`}],{duration:460,easing:'ease-in'}).finished.catch(()=>{});
      dropMarks(r.uid);
    }else if(r.cardId===M.cards.evidence.id)await node.animate([{scale:1.25,opacity:.4},{scale:.85,opacity:1,filter:'brightness(1.8)'},{scale:1,opacity:.6}],{duration:380}).finished.catch(()=>{});
  }
  function finish(event:any){
    const r=event.reservation as Reservation|undefined;
    if(!r||!running)return;
    queueBox.querySelector(`[data-reserve="${r.uid}"]`)?.remove();
    // Prepared effects stay marked until something uses them up; the rest is over.
    const spent=(x:Reservation)=>x.uid===r.uid?![M.cards.angle.id,M.cards.ready.id,M.cards.dodge.id].includes(x.cardId)
      :x.cardId===M.cards.angle.id&&[M.cards.bullet.id,M.cards.mate.id].includes(r.cardId)&&!queueBox.querySelector(`[data-reserve="${x.uid}"]`);
    for(const x of running.filter(spent))dropMarks(x.uid);
    running=running.filter(x=>!spent(x));
  }
  /** Drops every trace of time stop from the screen. */
  function reset(){
    generation++;locked=false;running=null;current='';picking=null;drag=null;
    for(const uid of [...nodes.keys()])dropMarks(uid);
    fx.replaceChildren();
    for(const el of Array.from(arena.querySelectorAll('.time-wave,.time-seconds')))el.remove();
    clearDrag();stopped(null);
    active=true;sync(0,false);
  }
  // Redrawing replaces nodes, which would restart their looping animations.
  function resume(render:()=>void){
    const key=(a:Animation)=>{const el=(a.effect as KeyframeEffect)?.target as HTMLElement;return (el?.closest('.battle-hero')?.querySelector<HTMLElement>('[data-unit]')?.dataset.unit??'boss')+(a as CSSAnimation).animationName;};
    const loops=()=>arena.getAnimations?.({subtree:true}).filter(a=>'animationName' in a)??[];
    const times=new Map(loops().map(a=>[key(a),a.currentTime]));
    render();
    for(const a of loops())if(times.get(key(a))!=null)a.currentTime=times.get(key(a))!;
  }
  return {sync,enter,release,begin,finish,reset,resume,marks:drawMarks,cinema,
    get locked(){return locked;},holdsHand:()=>!locked&&!!frozen()};
}
