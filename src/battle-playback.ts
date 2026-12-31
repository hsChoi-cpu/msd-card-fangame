interface PlaybackElements {
  arena: HTMLElement;
  overlay: HTMLElement;
  cardType: (type:CardType)=>string;
  keywordName: (id:string)=>string;
  render: (frame:BattlePlaybackFrame)=>void;
}

function pause(ms:number,signal:AbortSignal):Promise<void> {
  if(signal.aborted)return Promise.resolve();
  return new Promise(resolve=>{
    const finish=()=>{
      clearTimeout(timer);
      signal.removeEventListener('abort',finish);
      resolve();
    };
    const timer=setTimeout(finish,ms);
    signal.addEventListener('abort',finish,{once:true});
  });
}

export async function playBattleFrames(frames:BattlePlaybackFrame[],ui:PlaybackElements,signal:AbortSignal):Promise<void> {
  const sprites=new Map(Array.from(ui.arena.querySelectorAll<HTMLElement>('.unit-sprite'),node=>[node.dataset.unit,node]));
  const moves=new Set<HTMLElement>();
  const cards=new Map<string,{id:number;node:HTMLElement;stats:HTMLElement}>();
  let last:BattlePlaybackFrame|undefined;
  function put(node:HTMLElement,unitId:string,vertical:number) {
    const sprite=sprites.get(unitId);
    if(!sprite)return;
    const point=sprite.getBoundingClientRect();
    const bounds=ui.overlay.getBoundingClientRect();
    node.style.left=(point.left-bounds.left+point.width/2)+'px';
    node.style.top=Math.max(2,point.top-bounds.top+vertical)+'px';
    ui.overlay.append(node);
  }
  function approach(from:string,to:string,fraction:number) {
    const sprite=sprites.get(from),other=sprites.get(to);
    if(!sprite||!other||sprite===other)return;
    const a=sprite.getBoundingClientRect(),b=other.getBoundingClientRect();
    const dx=(b.left+b.width/2)-(a.left+a.width/2);
    const dy=(b.top+b.height/2)-(a.top+a.height/2);
    const gap=Math.max(45,(a.width+b.width)*.27);
    sprite.style.setProperty('--lunge-x',(Math.sign(dx)*Math.max(0,Math.abs(dx)-gap)*fraction)+'px');
    sprite.style.setProperty('--lunge-y',(dy*fraction)+'px');
    sprite.classList.add('playback-move');
    moves.add(sprite);
  }
  function showCard(id:string,value:BattlePlaybackCard,power=value.power) {
    const existing=cards.get(id);
    const label=ui.cardType(value.type)+(value.type==='SPECIAL'?'':' · 위력 '+power)
      +(value.cost===undefined?'':' · 마력 '+value.cost);
    if(existing?.id===value.id&&!existing.node.classList.contains('playback-vanish')){
      existing.stats.textContent=label;
      return;
    }
    existing?.node.remove();
    const node=document.createElement('div');
    node.className='playback-card';
    const title=document.createElement('strong');
    title.textContent=value.name;
    const stats=document.createElement('span');
    stats.textContent=label;
    node.append(title,stats);
    put(node,id,-34);
    cards.set(id,{id:value.id,node,stats});
  }
  function hitEffect(id:string,style:string,text:string) {
    const sprite=sprites.get(id);
    if(sprite&&typeof sprite.animate==='function'){
      const poses=style==='evade'
        ?[{translate:'0'},{translate:'-22px 0',opacity:.4},{translate:'0'}]
        :[{opacity:1},{opacity:.5},{opacity:1}];
      const animation=sprite.animate(poses,{duration:240});
      const cancel=()=>animation.cancel();
      signal.addEventListener('abort',cancel,{once:true});
      animation.finished.then(()=>signal.removeEventListener('abort',cancel),()=>signal.removeEventListener('abort',cancel));
    }
    if(text)float(id,text,style,-2);
  }
  function float(id:string,text:string,style:string,offset:number) {
    if(!sprites.has(id))return;
    const node=document.createElement('span');
    node.className='playback-float '+style;
    node.textContent=text;
    put(node,id,offset);
  }
  function clearAction() {
    for(const sprite of moves){
      sprite.classList.remove('playback-move');
      sprite.style.removeProperty('--lunge-x');
      sprite.style.removeProperty('--lunge-y');
    }
    moves.clear();
    cards.clear();
    ui.overlay.replaceChildren();
  }
  async function applyFrame(frame:BattlePlaybackFrame) {
    if(signal.aborted)return;
    const {event}=frame;
    const changes:{id:string;text:string;style:string}[]=[];
    for(const current of frame.units){
      const previous=last?.units.find(unit=>unit.id===current.id);
      if(!previous)continue;
      const lines:string[]=[];
      const hp=current.hp-previous.hp;
      const mana=(current.mana??0)-(previous.mana??0);
      if(hp)lines.push('체력 '+(hp>0?'+':'')+hp);
      if(mana)lines.push('마력 '+(mana>0?'+':'')+mana);
      if(current.hp===0&&previous.hp>0)lines.push('전투 불능');
      for(const id of new Set([...Object.keys(previous.keywords),...Object.keys(current.keywords)])){
        const before=previous.keywords[id], after=current.keywords[id];
        if(before?.potency===after?.potency&&before?.count===after?.count)continue;
        lines.push(after
          ?ui.keywordName(id)+' '+after.potency+(after.count===null?'':' · '+after.count+'회')
          :ui.keywordName(id)+' 해제');
      }
      if(lines.length)changes.push({id:current.id,text:lines.join('\n'),style:hp<0?'damage':hp>0?'heal':'status'});
    }
    const visibleHit=['HIT','HIT_NEGATED','ATTACK_EVADED','EVADE_FAIL','BURN_TRIGGERED'].includes(event.type);
    if(event.type==='ATTACK_POWER' && event.strike){
      const strike=document.createElement('span');
      strike.className='playback-strike';
      put(strike,event.targetId,sprites.get(event.targetId)?.getBoundingClientRect().height*.45||0);
      await pause(110,signal);
      strike.remove();
      if(signal.aborted)return;
    }
    if(changes.length||visibleHit){
      for(const floating of Array.from(ui.overlay.querySelectorAll('.playback-float')))floating.remove();
      for(const change of changes)float(change.id,change.text,change.style,22);
    }
    ui.render(frame);
    last=frame;
    if(event.type==='HIT')hitEffect(event.targetId,'impact','');
    if(event.type==='ATTACK_EVADED')hitEffect(event.targetId,'evade','회피');
    if(event.type==='EVADE_FAIL')float(event.ownerId,'회피 실패','status',-3);
    if(event.type==='HIT_NEGATED')hitEffect(event.targetId,'negated',event.source==='XENIA_LUCK'?'천운':'가호');
    if(event.type==='BURN_TRIGGERED')float(event.targetId,'화상 '+event.power,'damage',-3);
    if(event.type==='CANVAS_COMPLETE')await pause(450,signal);
    else if(changes.length||visibleHit)await pause(260,signal);
  }
  async function playAction(action:BattlePlaybackFrame[]) {
    const clash=action.find(frame=>frame.event.type==='CLASH')?.event;
    const attack=action.find(frame=>frame.event.type==='ATTACK_READY')?.event;
    if(clash){
      approach(clash.allyId,clash.enemyId??'boss',.5);
      approach(clash.enemyId??'boss',clash.allyId,.5);
    }else if(attack){
      approach(attack.ownerId,attack.targetId,.82);
    }
    if(moves.size)await pause(240,signal);
    for(const frame of action){
      if(signal.aborted)break;
      const {event}=frame;
      if(event.type==='CARD_READY'){
        showCard(event.ownerId,event.card);
        if(!clash)await pause(190,signal);
      }else if(event.type==='CLASH'){
        const participants=[
          {owner:clash.allyId,id:event.allyPlaybackCard,power:event.allyPower},
          {owner:event.enemyId??'boss',id:event.bossPlaybackCard,power:event.bossPower}
        ];
        const contenders=participants.flatMap(p=>{
          const current=cards.get(p.owner);
          if(current?.id!==p.id)return [];
          current.stats.textContent=current.stats.textContent.replace(/ · 위력 .+$/,' · 위력 '+p.power);
          return [{owner:p.owner,node:current.node}];
        });
        await pause(230,signal);
        for(const {node} of contenders)node.classList.add('playback-collision');
        await pause(185,signal);
        const winner=event.result==='DRAW'?null:event.result==='WIN'?event.allyId:(event.enemyId??'boss');
        for(const {owner,node} of contenders){
          node.classList.remove('playback-collision');
          node.classList.add(owner===winner?'playback-flash':'playback-vanish');
        }
        await pause(185,signal);
      }else if(event.type==='ATTACK_READY'||event.type==='COUNTER_READY'||event.type==='ADDITIONAL_READY'){
        if(event.type!=='ATTACK_READY')approach(event.ownerId,event.targetId,.82);
        showCard(event.ownerId,event.card);
        cards.get(event.ownerId)?.node.classList.add('playback-flash');
        if(event.type!=='ATTACK_READY')await pause(220,signal);
      }else if(event.type==='ATTACK_POWER'||event.type==='EVADE_READY'){
        showCard(event.ownerId,event.card);
      }else if(event.type==='ATTACK_FINISHED'){
        const current=cards.get(event.ownerId);
        if(current?.id===event.card.id){
          current.node.remove();
          cards.delete(event.ownerId);
        }
      }
      await applyFrame(frame);
    }
    clearAction();
    if(action.some(frame=>['CARD_READY','CLASH'].includes(frame.event.type)))await pause(230,signal);
  }
  try {
    let action:BattlePlaybackFrame[]|undefined;
    for(const frame of frames){
      if(signal.aborted)break;
      if(frame.event.type==='ACTION_START'){action=[];continue;}
      if(frame.event.type==='ACTION_END'&&action){
        await playAction([...action,frame]);
        action=undefined;
      }else if(action)action.push(frame);
      else await applyFrame(frame);
    }
  } finally {
    clearAction();
  }
}
