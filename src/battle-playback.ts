import type {SoundName} from './sound';

interface PlaybackElements {
  arena: HTMLElement;
  overlay: HTMLElement;
  cardType: (type:CardType)=>string;
  keywordName: (id:string,sourceId?:string)=>string;
  render: (frame:BattlePlaybackFrame)=>void;
  sound?: (name:SoundName)=>void;
  /** Called around each action, outside its own effects. */
  begin?: (event:any)=>Promise<void>|void;
  finish?: (event:any)=>void;
  /** La Pucelle's awakening, played before the frame that shows it. */
  awaken?: (signal:AbortSignal)=>Promise<void>;
  /** Splits the backdrop before the hit; the returned function breaks it along with the damage. */
  sever?: (targetId:string,signal:AbortSignal)=>Promise<()=>Promise<void>>;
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
  const known=new Map<string,HTMLElement>();
  // Summons can be redrawn during playback, so replaced sprites are looked up again.
  const sprites={
    get(id:string):HTMLElement|undefined {
      let node=known.get(id);
      if(node&&ui.arena.contains(node))return node;
      node=Array.from(ui.arena.querySelectorAll<HTMLElement>('.unit-sprite')).find(sprite=>sprite.dataset.unit===id);
      if(node)known.set(id,node);else known.delete(id);
      return node;
    }
  };
  const moves=new Map<HTMLElement,{x:number;y:number}>();
  let focus:{ids:string[];scale:number}|undefined;
  const cards=new Map<string,{id:number;node:HTMLElement;stats:HTMLElement}>();
  let last:BattlePlaybackFrame|undefined;
  // Attacks released from stopped time strike from where they were set, so nobody steps forward.
  let ranged=false;
  let shatter:(()=>Promise<void>)|undefined,breaking:Promise<void>|undefined;
  function put(node:HTMLElement,unitId:string,vertical:number) {
    if(place(node,unitId,vertical))ui.overlay.append(node);
  }
  function place(node:HTMLElement,unitId:string,vertical:number):boolean {
    const sprite=sprites.get(unitId);
    if(!sprite)return false;
    const point=sprite.getBoundingClientRect();
    const bounds=ui.overlay.getBoundingClientRect();
    node.style.left=(point.left-bounds.left+point.width/2)+'px';
    node.style.top=Math.max(2,point.top-bounds.top+vertical)+'px';
    return true;
  }
  const cardOffset=()=>focus?-58:-34;
  function animate(node:HTMLElement,poses:Keyframe[],options:KeyframeAnimationOptions) {
    if(typeof node.animate!=='function')return;
    const animation=node.animate(poses,options);
    const cancel=()=>animation.cancel();
    const done=()=>signal.removeEventListener('abort',cancel);
    signal.addEventListener('abort',cancel,{once:true});
    animation.finished.then(done,done);
  }
  function shake(size:number) {
    animate(ui.arena,[0,-1,.8,-.5,.25,0].map(n=>({translate:n*size+'px '+n*size*.45+'px'})),{duration:130+size*12});
  }
  const layers=()=>Array.from(ui.arena.children).filter((node):node is HTMLElement=>
    node instanceof HTMLElement&&!node.contains(ui.overlay)&&!node.classList.contains('arena-skill-info')&&!node.classList.contains('saint-fx'));
  function markActors() {
    for(const node of Array.from(ui.arena.querySelectorAll('.clash-actor,.clash-lane')))node.classList.remove('clash-actor','clash-lane');
    for(const id of focus?.ids??[]){
      const sprite=sprites.get(id);
      sprite?.closest('.battle-hero,.enemy-side')?.classList.add('clash-actor');
      layers().find(node=>node.contains(sprite??null))?.classList.add('clash-lane');
    }
  }
  // The backdrop and every lane share one camera, so nothing drifts apart while zooming.
  function focusClash(first:string,second:string) {
    const a=sprites.get(first)?.getBoundingClientRect(),b=sprites.get(second)?.getBoundingClientRect();
    if(!a||!b)return;
    const arena=ui.arena.getBoundingClientRect(),width=ui.arena.clientWidth,height=ui.arena.clientHeight;
    // A mild camera zoom keeps the gray bystanders in view; the pair itself grows further.
    const scale=1.12,zoom=Math.max(1,Math.min(1.7,height*.7/scale/Math.max(a.height,b.height,1)));
    const gap=Math.max(45,(a.width+b.width)*zoom*.42,165/scale);
    ui.arena.style.setProperty('--clash-zoom',String(zoom));
    const x=(a.left+a.width/2+b.left+b.width/2)/2-arena.left-ui.arena.clientLeft;
    const y=(a.top+a.height/2+b.top+b.height/2)/2-arena.top-ui.arena.clientTop;
    approach(first,second,.5,gap);
    approach(second,first,.5,gap);
    // Pan toward bystanders cut off at either edge, as long as the pair stays near the center.
    const rest=Array.from(ui.arena.querySelectorAll<HTMLElement>('.unit-sprite')).filter(node=>node.dataset.unit!==first&&node.dataset.unit!==second)
      .map(node=>node.getBoundingClientRect()).filter(box=>box.width).map(box=>box.left+box.width/2-arena.left);
    let pan=width/2-x*scale;
    if(rest.length){
      const min=Math.min(...rest)*scale+pan,max=Math.max(...rest)*scale+pan;
      if(min<70)pan+=Math.min(70-min,width*.14);
      else if(max>width-70)pan-=Math.min(max-width+70,width*.14);
    }
    const left=Math.min(0,Math.max(width*(1-scale),pan));
    const top=Math.min(0,Math.max(height*(1-scale),height*.56-y*scale));
    for(const node of layers()){
      node.style.transformOrigin='0 0';
      node.style.transform=`translate(${node.offsetLeft*(scale-1)+left}px,${node.offsetTop*(scale-1)+top}px) scale(${scale})`;
    }
    focus={ids:[first,second],scale};
    ui.arena.classList.add('clash-focus');
    markActors();
  }
  function endFocus() {
    if(!focus)return;
    focus=undefined;
    ui.arena.classList.remove('clash-focus');
    markActors();
    for(const node of layers())node.style.removeProperty('transform');
  }
  function approach(from:string,to:string,fraction:number,distance?:number) {
    const sprite=sprites.get(from),other=sprites.get(to);
    if(ranged||!sprite||!other||sprite===other)return;
    const a=sprite.getBoundingClientRect(),b=other.getBoundingClientRect();
    const scale=focus?.scale??1;
    const dx=((b.left+b.width/2)-(a.left+a.width/2))/scale;
    const dy=((b.top+b.height/2)-(a.top+a.height/2))/scale;
    const gap=distance??Math.max(45,(a.width+b.width)/scale*(focus?.ids.includes(to)?.4:.27));
    // A unit that already stepped forward continues from where it stands.
    const at=moves.get(sprite)??{x:0,y:0};
    const next={x:at.x+Math.sign(dx)*Math.max(0,Math.abs(dx)-gap)*fraction,y:at.y+dy*fraction};
    sprite.style.setProperty('--lunge-x',next.x+'px');
    sprite.style.setProperty('--lunge-y',next.y+'px');
    sprite.classList.add('playback-move');
    moves.set(sprite,next);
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
    put(node,id,cardOffset());
    cards.set(id,{id:value.id,node,stats});
  }
  function away(id:string,from?:string):number {
    const a=sprites.get(id)?.getBoundingClientRect(),b=from?sprites.get(from)?.getBoundingClientRect():undefined;
    return a&&b?Math.sign(a.left+a.width/2-b.left-b.width/2):0;
  }
  function hitEffect(id:string,style:string,text:string,from?:string,strong=false) {
    const sprite=sprites.get(id);
    if(sprite){
      const back=away(id,from)*(strong?26:14)+'px 0';
      animate(sprite,style==='evade'
        ?[{translate:'0'},{translate:'-22px 0',opacity:.4},{translate:'0'}]
        :style==='impact'
          ?[{translate:'0',filter:'brightness(1)'},{translate:back,filter:'brightness(2.8) saturate(.4)',offset:.22},{translate:back,filter:'brightness(1.3)',offset:.5},{translate:'0',filter:'brightness(1)'}]
          :[{opacity:1},{opacity:.5},{opacity:1}],{duration:style==='impact'?300:240,easing:'ease-out'});
    }
    if(text)float(id,text,style,-2);
  }
  function middle(id:string,ratio:number):number {
    return (sprites.get(id)?.getBoundingClientRect().height??0)*ratio;
  }
  // Effects that outlive their action remove themselves.
  function transient(node:HTMLElement) {
    node.addEventListener('animationend',event=>{if(event.target===node)node.remove();});
  }
  function burst(id:string,style:string) {
    const node=document.createElement('span');
    node.className='playback-burst '+style;
    transient(node);
    put(node,id,middle(id,.45));
  }
  function number(id:string,value:number,style:string,index=0) {
    const node=document.createElement('span');
    node.className='playback-number '+style;
    node.textContent=String(value);
    node.style.setProperty('--drift',(index%2?1:-1)*(index?18:0)+'px');
    transient(node);
    put(node,id,middle(id,.4));
  }
  function clashImpact(first:string,second:string) {
    const a=sprites.get(first)?.getBoundingClientRect(),b=sprites.get(second)?.getBoundingClientRect();
    if(!a||!b)return;
    const bounds=ui.overlay.getBoundingClientRect(),node=document.createElement('span');
    node.className='playback-burst clash';
    node.style.left=(a.left+a.width/2+b.left+b.width/2)/2-bounds.left+'px';
    node.style.top=(a.top+a.height/2+b.top+b.height/2)/2-bounds.top+'px';
    transient(node);
    ui.overlay.append(node);
    for(const [id,other] of [[first,second],[second,first]]){
      const push=away(id,other);
      animate(sprites.get(id)!,[{translate:'0'},{translate:-push*16+'px 0',offset:.3},{translate:push*12+'px 0',offset:.6},{translate:'0'}],{duration:300,easing:'ease-out'});
    }
    shake(7);
    ui.sound?.('clash');
  }
  function float(id:string,text:string,style:string,offset:number) {
    if(!sprites.get(id))return;
    const node=document.createElement('span');
    node.className='playback-float '+style;
    node.textContent=text;
    put(node,id,offset);
  }
  function clearAction() {
    endFocus();
    for(const sprite of moves.keys()){
      sprite.classList.remove('playback-move');
      sprite.style.removeProperty('--lunge-x');
      sprite.style.removeProperty('--lunge-y');
    }
    moves.clear();
    cards.clear();
    for(const node of Array.from(ui.overlay.children))if(!node.matches('.playback-number,.playback-burst'))node.remove();
  }
  async function leaveFocus() {
    if(!focus)return;
    endFocus();
    await pause(230,signal);
    if(signal.aborted)return;
    for(const [id,{node}] of cards)place(node,id,cardOffset());
  }
  async function applyFrame(frame:BattlePlaybackFrame) {
    if(signal.aborted)return;
    const {event}=frame;
    const severing=event.cardId==='lapucelle-sever';
    if(event.type==='SAINT_AWAKENED'&&ui.awaken){
      await leaveFocus();
      await ui.awaken(signal);
    }else if(severing&&event.type==='HIT_START'&&!breaking&&!shatter&&ui.sever){
      await leaveFocus();
      shatter=await ui.sever(event.targetId,signal);
    }else if(severing&&shatter&&['HIT','HIT_NEGATED','ATTACK_EVADED'].includes(event.type)){
      breaking=shatter();shatter=undefined;
    }
    if(signal.aborted)return;
    if(focus){
      // Leave the close-up before anything happens to a unit outside it.
      const involved=['HIT_START','HIT','ATTACK_POWER','ATTACK_EVADED','HIT_NEGATED','COUNTER_READY','ADDITIONAL_READY'].includes(event.type)
        ?[event.targetId,event.ownerId,event.attackerId]:event.type==='SUMMON_CREATED'||event.type==='AWAKEN'?['']:[];
      if(involved.some(id=>id!==undefined&&!focus!.ids.includes(id))){
        await leaveFocus();
        if(signal.aborted)return;
      }
    }
    const changes:{id:string;text:string;style:string}[]=[];
    const losses:{id:string;amount:number;fallen:boolean;maxHp:number}[]=[];
    let healed=false;
    for(const current of frame.units){
      const previous=last?.units.find(unit=>unit.id===current.id);
      if(!previous)continue;
      const lines:string[]=[];
      const hp=current.hp-previous.hp;
      const mana=(current.mana??0)-(previous.mana??0);
      if(hp>0){lines.push('체력 +'+hp);healed=true;}
      if(hp<0)losses.push({id:current.id,amount:-hp,fallen:current.hp===0,maxHp:current.maxHp});
      if(mana)lines.push('마력 '+(mana>0?'+':'')+mana);
      if(current.hp===0&&previous.hp>0)lines.push('전투 불능');
      for(const id of new Set([...Object.keys(previous.keywords),...Object.keys(current.keywords)])){
        const before=previous.keywords[id], after=current.keywords[id];
        if(before?.potency===after?.potency&&before?.count===after?.count)continue;
        lines.push(after
          ?ui.keywordName(id,after.sourceId)+' '+after.potency+(after.count===null?'':' · '+after.count+'회')
          :ui.keywordName(id,before.sourceId)+' 해제');
      }
      if(lines.length)changes.push({id:current.id,text:lines.join('\n'),style:hp<0?'damage':hp>0?'heal':'status'});
    }
    const struck=event.type==='HIT';
    const strong=struck&&(!!event.critical||losses.some(loss=>loss.id===event.targetId&&loss.amount>=loss.maxHp*.12));
    const visibleHit=!!losses.length||['HIT','HIT_NEGATED','ATTACK_EVADED','EVADE_FAIL','BURN_TRIGGERED'].includes(event.type);
    if(event.type==='ATTACK_POWER' && event.strike && !shatter){
      const strike=document.createElement('span');
      strike.className='playback-strike';
      put(strike,event.targetId,sprites.get(event.targetId)?.getBoundingClientRect().height*.45||0);
      ui.sound?.('swing');
      await pause(110,signal);
      strike.remove();
      if(signal.aborted)return;
    }
    if(changes.length||visibleHit){
      for(const floating of Array.from(ui.overlay.querySelectorAll('.playback-float')))floating.remove();
      for(const change of changes)float(change.id,change.text,change.style,22);
    }
    ui.render(frame);
    if(focus)markActors();
    last=frame;
    for(const loss of losses){
      const direct=struck&&loss.id===event.targetId;
      number(loss.id,loss.amount,direct?(event.critical?'critical':strong?'strong':''):'effect',direct?event.hitIndex:0);
      if(loss.fallen)ui.sound?.('defeat');
    }
    if(struck){
      const hurt=losses.some(loss=>loss.id===event.targetId);
      if(!hurt&&event.blocked>0)number(event.targetId,event.blocked,'blocked',event.hitIndex);
      hitEffect(event.targetId,'impact','',event.attackerId,strong);
      burst(event.targetId,hurt?strong?'strong':'':'blocked');
      shake(!hurt?2:strong?9:4);
      ui.sound?.(!hurt?'guard':strong?'heavy':'hit');
    }else if(losses.length)ui.sound?.('burn');
    else if(healed)ui.sound?.('heal');
    if(event.type==='ATTACK_EVADED')ui.sound?.('evade');
    if(event.type==='HIT_NEGATED')ui.sound?.('guard');
    if(event.type==='ATTACK_EVADED')hitEffect(event.targetId,'evade','회피');
    if(event.type==='EVADE_FAIL')float(event.ownerId,'회피 실패','status',-3);
    if(event.type==='HIT_NEGATED')hitEffect(event.targetId,'negated',event.source==='XENIA_LUCK'?'천운':event.source==='MONTRE'?'^딸깍회피^':'가호');
    if(event.type==='BURN_TRIGGERED')float(event.targetId,'화상 '+event.power,'damage',-3);
    if(event.type==='CANVAS_COMPLETE')await pause(450,signal);
    else if(changes.length||visibleHit)await pause(260,signal);
  }
  async function playAction(action:BattlePlaybackFrame[]) {
    const clash=action.find(frame=>frame.event.type==='CLASH')?.event;
    const attack=action.find(frame=>frame.event.type==='ATTACK_READY')?.event;
    if(clash){
      focusClash(clash.allyId,clash.enemyId??'boss');
    }else if(attack){
      approach(attack.ownerId,attack.targetId,.82);
    }
    if(moves.size)await pause(focus?320:240,signal);
    for(const frame of action){
      if(signal.aborted)break;
      const {event}=frame;
      if(event.type==='CARD_READY'){
        showCard(event.ownerId,event.card);
        ui.sound?.('card');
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
        if(signal.aborted)break;
        for(const {node} of contenders)node.classList.add('playback-collision');
        clashImpact(event.allyId,event.enemyId??'boss');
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
    if(shatter)breaking=shatter();
    await breaking;
    shatter=breaking=undefined;
    clearAction();
    if(action.some(frame=>['CARD_READY','CLASH'].includes(frame.event.type)))await pause(230,signal);
  }
  try {
    let action:BattlePlaybackFrame[]|undefined,opening:any;
    for(const frame of frames){
      if(signal.aborted)break;
      if(frame.event.type==='ACTION_START'){
        opening=frame.event;ranged=!!opening.reservation;action=[];
        await ui.begin?.(opening);
        continue;
      }
      if(frame.event.type==='ACTION_END'&&action){
        await playAction([...action,frame]);
        action=undefined;ranged=false;
        if(!signal.aborted)ui.finish?.(opening);
      }else if(action)action.push(frame);
      else await applyFrame(frame);
    }
  } finally {
    clearAction();
  }
}
