import {createSoundBoard,type SoundSettings} from './sound';
import { playBattleFrames } from './battle-playback';
import { createTimeStopUi } from './time-stop-ui';
import { createSaintUi } from './lapucelle-ui';
import { icons } from './icons';
import { references } from './references';
import { keywordCatalog } from './keywords';
import { bundledIdleSprites } from './idle-sprites';
import { artMarkup, drawNightCity, raidDialMarkup } from './night-city';

(() => {
  'use strict';
  const { RaidBattle, TRAINING_ENCOUNTER, HEROES, PASSIVES, K, T, isAttack, PLAYER_KEYWORDS, CAST_TRIGGERS, COUNTED_KEYWORDS, actionSlotCounts, partySizeError, passiveList, sortSlotsBySpeed } = (window as any).RaidEngine;
  let game: any = null;
  let selectedSlotId: string | null = null;
  type Screen = 'home'|'collection'|'codex'|'raid'|'formation'|'battle';
  let screen:Screen='home';
  const campaign=(window as any).RaidCampaign;
  let partyIds: string[] = (HEROES as PlayableHero[]).slice(0,campaign.partyLimit(0,'OMEN')).map(hero=>hero.id);
  const raidBosses:readonly (RaidBossEntry|null)[]=campaign.bosses;
  const raidDifficulties:readonly RaidDifficulty[]=campaign.difficulties;
  const RAID_SAVE='magical-girls-city:raid-progress:v1';
  let raidProgress:RaidProgress=campaign.readProgress(null);
  try { raidProgress=campaign.readProgress(JSON.parse(localStorage.getItem(RAID_SAVE)||'null')); } catch {}
  let bossIndex=Math.min(raidBosses.length-1, Math.floor(raidProgress.regularClears/2));
  let difficulty:RaidDifficulty=raidProgress.regularClears===campaign.regularClearCount
    ?raidProgress.announcedClears===raidProgress.regularClears?'OBLIVION':'CALAMITY'
    :raidProgress.regularClears%2===1?'CALAMITY':'OMEN';
  let raidRoute:{index:number;difficulty:RaidDifficulty}|null=null;
  let trainingHeroId:string|null=null;
  let handledResult=false;
  let revealTimer:ReturnType<typeof setTimeout>|undefined;
  const SOUND_SAVE='magical-girls-city:sound:v1';
  const defaultSound:SoundSettings={enabled:true,volume:.6};
  let soundSettings:SoundSettings={...defaultSound};
  try {
    const saved=JSON.parse(localStorage.getItem(SOUND_SAVE)||'null');
    if(typeof saved?.enabled==='boolean'&&saved.volume>=0&&saved.volume<=1)soundSettings={enabled:saved.enabled,volume:saved.volume};
  } catch {}
  const sound=createSoundBoard(soundSettings);
  let raidAnnouncement='';
  const originalHeroes=HEROES as PlayableHero[];
  const city=(window as any).City;
  const isOwned=(id:string)=>campaign.isHeroUnlocked(raidProgress,id);
  const canTrain=(id:string)=>isOwned(id)||(['ts','skadi','reaper','quixote','pavel','ousia','noctua','montre','lapucelle'].includes(id)&&raidProgress.developerUnlock===true);
  const canDeploy=(id:string)=>isOwned(id)||(raidProgress.developerUnlock===true&&['skadi','reaper'].includes(id));
  const fixedParty=():readonly string[]|undefined=>raidRoute
    ?raidBosses[raidRoute.index]?.encounters[raidRoute.difficulty]?.fixedParty:undefined;
  let toastTimeout: ReturnType<typeof setTimeout> | undefined;
  let dragSlotId: string | null = null;
  let pendingSpecial: {ownerId:string;cardUid:string} | null = null;
  const $ = (id: string) => document.getElementById(id)! as HTMLElement & {disabled:boolean};
  const esc = (s:unknown) => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] as string));
  const countedKeywords=new Set<string>(COUNTED_KEYWORDS);
  const glyph: Record<string,string> = { ATTACK:'◆', GUARD:'⬡', EVADE:'◌', COUNTER:'↶', SPECIAL:'✦', MULTI_ATTACK:'⚔', AREA_ATTACK:'✺' };
  function toast(msg:string) { const t=$('toast');t.textContent=msg;t.classList.remove('hidden');clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>t.classList.add('hidden'),3200); }
  function allSlots(){return game?game.friendlySlots():[];}
  function selectedSlot():any{return allSlots().find((s:any)=>s.id===selectedSlotId)||null;}
  function selectedHero():any{const s=selectedSlot();return s?game.getUnit(s.ownerId):game.allies.find((u:any)=>u.hp>0&&u.side==='ALLY')||game.allies[0]||game.departed[0];}
  // A keyword whose potency or count is 0 is not held. Gauges still show when empty: ammunition, and seconds while time is stopped.
  function heldKeywords(u:Combatant,snapshot=false):Record<string,KeywordInstance> {
    const keywords:Record<string,KeywordInstance>=snapshot?u.keywords:game.displayKeywords(u);
    return Object.fromEntries(Object.entries(keywords).filter(([id,v])=>id==='TS_AMMO'||id==='MONTRE_SECOND'&&!!keywords.MONTRE_STOP?.potency||(v.potency??0)>0&&(v.count==null||v.count>0)));
  }
  // Reservations for the same keyword share one faint token, apart from the stack already held.
  function reservedKeywords(u:Combatant,snapshot=false):[string,PendingKeyword][] {
    const merged=new Map<string,PendingKeyword>();
    for(const p of (snapshot?u.pending:game.displayPending(u)) as PendingKeyword[]){
      const key=p.id==='MARK'?'MARK:'+p.sourceId:p.id,sum=merged.get(key)??{id:p.id};
      if(p.potency)sum.potency=Math.min(maxFor(key),(sum.potency??0)+p.potency);
      if(p.count)sum.count=Math.min(99,(sum.count??0)+p.count);
      if(p.sourceId)sum.sourceId=p.sourceId;
      merged.set(key,sum);
    }
    return [...merged];
  }
  const byKeyword=([a]:[string,unknown],[b]:[string,unknown])=>priority(a)-priority(b)||order.indexOf(keyOf(a))-order.indexOf(keyOf(b));
  function statuses(u:Combatant, full=true, snapshot=false):string {
    const keywords=heldKeywords(u,snapshot);
    let items=[...Object.entries(keywords).sort(byKeyword).map(([id,v])=>icon(id,v,u)),
      ...reservedKeywords(u,snapshot).sort(byKeyword).map(([id,p])=>reservedIcon(id,p,u))];
    if(!full&&items.length>12)items=[...items.slice(0,11),'<span tabindex="0" class="token more">+'+(items.length-11)+'<template>'+items.slice(11).join('')+'</template></span>'];
    if(u.counter?.remaining>0)items.push('<span class="keyword">반격 대기</span>');
    return items.join('')||'<span class="muted small">상태이상 없음</span>';
  }

  function healthSegments(u){
    const shield=u.keywords.SHIELD?.potency??0
    const horse=u.id==='quixote'&&u.keywords.ROSINANTE?Math.min(u.hp,u.horseHp??0):0
    const scale=Math.max(u.maxHp,u.hp+shield,1)
    return [u.hp-horse,horse,shield].map((n,i)=>'<span class="unit-health-fill '+['life','mount','barrier'][i]+'" style="width:'+100*n/scale+'%"></span>').join('')
  }
  function battleVitals(unit:Combatant,snapshot=false):string {
    const hp=Math.max(0,Math.min(unit.hp,unit.maxHp));
    const turns=unit.keywords.HYPNOTIZED?.potency
    const shield=unit.keywords.SHIELD?.potency??0,need=reha.threshold(unit)
    const wake=turns?'<div class="wake"> '+esc(unit.name)+' · 최면 상태 '+turns+'<br>강제 각성 '+unit.wake+' / '+need+'<progress max="'+need+'" value="'+unit.wake+'"></progress></div>':''
    return `<div class="battle-unit-vitals ${turns?'bound':''}">${wake}${unit.keywords.HYPNOSIS?.potency===10?'<span class="pending-watch" title="다음 턴 정신 지배 예정"><img src="'+imageFor('HYPNOSIS')+'" alt="정신 지배 예정"></span>':''}
      <div class="unit-health-bar" role="meter" aria-label="${esc(unit.name)} 체력" aria-valuemin="0" aria-valuenow="${hp}" aria-valuemax="${unit.maxHp}">
        ${healthSegments(unit)}<span class="unit-health-value" aria-hidden="true">${hp}/${unit.maxHp}${shield?' +'+shield:''}</span>
      </div>
      <div class="unit-keywords" style="--cols:${Math.min(6,Math.max(1,Object.keys(heldKeywords(unit,snapshot)).length+reservedKeywords(unit,snapshot).length))}" aria-label="${esc(unit.name)} 현재 키워드">${statuses(unit,false,snapshot)}</div>
    </div>`;
  }

  const flavorMarkup=(flavor?:string)=>flavor?.trim()?`<p class="flavor-text">${esc(flavor)}</p>`:'';
  function effectDescription(description?:string, fallback='추가 효과 없음', linkKeywords=false,card?:CardDefinition):string {
    const text=description?.trim()||fallback;
    const result=card?linked(text,card.id,!linkKeywords,card.cast):esc(text);
    const lines=result.split(/\r?\n/);
    return '<div class="effect-copy">'+lines.map(line=>'<p class="effect-line">'+line.replace(/^(\[[^\]]+\])/,'<strong class="effect-trigger">$1</strong>')+'</p>').join('')+'</div>';
  }

  function slotIllustration(card:CardDefinition):string {
    const image=unitImage(card.image);
    if(image)return `<img class="action-art-image" src="${esc(image)}" alt=""/>`;
    return `<span class="action-art-empty" aria-hidden="true">${glyph[card.type]}</span>`;
  }
  function specialMana(cost:number):string {
    return `<div class="card-mana special-card-mana" title="소모 마력" aria-label="소모 마력 ${cost}">${cost}</div>`;
  }
  const skillScrollFrames=new Map<HTMLElement,number>();
  function stopSkillScroll(panel:HTMLElement):void {
    const frame=skillScrollFrames.get(panel);
    if(frame!==undefined)cancelAnimationFrame(frame);
    skillScrollFrames.delete(panel);
  }
  function scrollSkillEffects(panel:HTMLElement):void {
    stopSkillScroll(panel);
    const effects=panel.querySelector<HTMLElement>('.skill-info-effects');
    if(!effects)return;
    let started:number|undefined;
    let bottomSince:number|undefined;
    const step=(now:number)=>{
      const limit=effects.scrollHeight-effects.clientHeight;
      if(!panel.classList.contains('visible')||limit<=0){skillScrollFrames.delete(panel);return;}
      started??=now;
      const distance=Math.round(Math.max(0,now-started-1600)*.018);
      effects.scrollTop=Math.min(limit,distance);
      if(distance>=limit){
        bottomSince??=now;
        if(now-bottomSince>=2500){
          started=now;
          bottomSince=undefined;
          effects.scrollTop=0;
        }
      }
      skillScrollFrames.set(panel,requestAnimationFrame(step));
    };
    skillScrollFrames.set(panel,requestAnimationFrame(step));
  }
  function showSlotInfo(target:HTMLElement):void {
    hideBothSlotInfos();
    if(!game||screen!=='battle'||playback||game.status!=='PLANNING')return;
    const slots=allSlots();
    const slot=slots.find((x:AlliedActionSlot)=>x.id===target.dataset.slot);
    const intent=game.allIntents().find((x:BossIntent)=>x.id===target.dataset.intent);
    if(!slot&&!intent)return;
    const matchedSlot=slot??slots.find((x:AlliedActionSlot)=>x.targetIntentId===intent?.id&&x.cardUid);
    const matchedIntent=intent??game.allIntents().find((x:BossIntent)=>x.id===slot?.targetIntentId);
    const pair=matchedSlot?.cardUid&&game.cardForSlot(matchedSlot)&&matchedIntent&&!matchedIntent.card.unclashable
      ?{slot:matchedSlot,intent:matchedIntent}:undefined;
    if(pair){
      renderSlotInfo(pair.slot,undefined,pair);
      renderSlotInfo(undefined,pair.intent,pair);
    }else renderSlotInfo(slot,intent);
  }
  function renderSlotInfo(slot?:AlliedActionSlot,intent?:BossIntent,pair?:{slot:AlliedActionSlot;intent:BossIntent}):void {
    const allyId=!!slot;
    const owner=allyId?game.getUnit(slot?.ownerId):game.intentOwner(intent);
    const card=slot?game.cardForSlot(slot):intent?.card;
    const panel=$(slot?'allySkillInfo':'enemySkillInfo');
    if(!card){
      panel.innerHTML=`<div class="skill-info-label">아군 행동 슬롯</div><strong>빈 슬롯</strong><p>손패에서 카드를 선택해 장착할 수 있습니다.</p>`;
    }else{
      const special=card.type==='SPECIAL';
      const linkedIntent=slot&&pair?pair.intent:undefined;
      const opponent=slot?(linkedIntent?game.intentOwner(linkedIntent):game.getUnit(slot.targetId??'boss')):pair?game.getUnit(pair.slot.ownerId):game.intentTarget(intent);
      const value=special?null:game.previewPower(owner,card,opponent,linkedIntent);
      const speed=slot?.speed??intent?.speed;
      const cost=!owner.summon&&(allyId||special||owner.id!=='boss')?`<span>마력 ${game.manaCost(owner,card,linkedIntent)}</span>`:'';
      const type=cardTypeLabel(card,game.cardHitCount(owner,card));
      const link=pair?' · 합 연결됨':'';
      const targetName=(intent||slot?.targetId||slot?.autoCard)&&isAttack(card.type)?opponent?.name:null;
      const area=card.type==='AREA_ATTACK';
      const targetLabel=targetName?`${area&&pair?'합 대상':'공격 대상'}: ${esc(targetName)}`:'';
      const areaLabel=area?`피해 범위: ${allyId?'모든 적군':'모든 아군'}`:'';
      const targetInfo=[targetLabel,areaLabel].filter(Boolean).join(' · ');
      panel.innerHTML=`<div class="skill-info-label">${allyId?'아군 카드':owner.id!=='boss'?'적군 카드':'보스 카드'} · ${esc(owner.name)}${link}</div><strong>${card.enhanced?'강화 ':''}${esc(card.name)}</strong><div class="skill-info-stats"><span>${type}</span>${card.unclashable?'<span>합 불가능</span>':''}${special?'':`<span>위력 ${value}</span>`}<span>속도 ${speed}</span>${cost}</div><div class="skill-info-effects">${effectDescription(liveCardDescription(card),undefined,false,card)}${flavorMarkup(card.flavor)}</div>${targetInfo?`<div class="skill-info-target">${targetInfo}</div>`:''}`;
    }
    panel.classList.add('visible');panel.setAttribute('aria-hidden','false');
    scrollSkillEffects(panel);
  }
  function hideSlotInfo(side:'ally'|'enemy'):void {
    const panel=$(side==='ally'?'allySkillInfo':'enemySkillInfo');
    panel.classList.remove('visible');panel.setAttribute('aria-hidden','true');
    stopSkillScroll(panel);
  }
  function hideBothSlotInfos():void {
    hideSlotInfo('ally');hideSlotInfo('enemy');
  }
  function renderBattleConnections():void {
    const arena=$('battleArena');
    const svg=$('clashConnections') as unknown as SVGSVGElement;
    const arrows=$('intentConnections') as unknown as SVGSVGElement;
    if(!game||screen!=='battle'||game.status!=='PLANNING'||playback){svg.replaceChildren();arrows.replaceChildren();return;}
    const bounds=arrows.getBoundingClientRect();
    if(!bounds.width||!bounds.height)return;
    for(const layer of [svg,arrows])layer.setAttribute('viewBox',`0 0 ${bounds.width} ${bounds.height}`);
    const lines:string[]=[];
    const linkedIntents=new Set<string>();
    for(const slot of game.status==='PLANNING'?allSlots():[]) {
      if(!slot.cardUid || !slot.targetIntentId)continue;
      const from=Array.from(arena.querySelectorAll<HTMLElement>('[data-slot]')).find(el=>el.dataset.slot===slot.id);
      const to=Array.from(arena.querySelectorAll<HTMLElement>('[data-intent]')).find(el=>el.dataset.intent===slot.targetIntentId);
      if(!from||!to)continue;
      linkedIntents.add(slot.targetIntentId);
      const a=from.getBoundingClientRect(),b=to.getBoundingClientRect();
      const horizontal=a.right<=b.left;
      const x1=(horizontal?a.right:a.left+a.width/2)-bounds.left;
      const y1=a.top+a.height/2-bounds.top;
      const x2=(horizontal?b.left:b.left+b.width/2)-bounds.left;
      const y2=b.top+b.height/2-bounds.top;
      const cx=(x1+x2)/2;
      const d=horizontal
        ? `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`
        : `M ${x1} ${y1} C ${x1+48} ${y1}, ${x2-48} ${y2}, ${x2} ${y2}`;
      const selected=slot.id===selectedSlotId;
      lines.push(`<path d="${d}" class="clash-line-glow"/><path d="${d}" class="clash-line ${selected?'highlight':''}"/><circle cx="${x1}" cy="${y1}" r="4" class="clash-endpoint"/><circle cx="${x2}" cy="${y2}" r="4" class="clash-endpoint"/>`);
    }
    svg.innerHTML=lines.join('');
    const paths:string[]=[];
    if(game.status==='PLANNING'&&game.boss.hp>0){
      const intentSlots=Array.from(arena.querySelectorAll<HTMLElement>('[data-intent]'));
      const allySlots=new Map(Array.from(arena.querySelectorAll<HTMLElement>('[data-slot]')).map(node=>[node.dataset.slot,node]));
      const intents=game.allIntents() as BossIntent[];
      const hovered=intentSlots.find(node=>node===hoveredIntent);
      const pathsByTarget=new Map<string,HTMLElement[]>();
      for(const from of intentSlots){
        const intent=intents.find(entry=>entry.id===from.dataset.intent);
        const id=intent?.targetSlotId;
        if(!intent||!isAttack(intent.card.type)||!id||linkedIntents.has(intent.id)||!allySlots.has(id)||!(game.intentTarget(intent)?.hp>0))continue;
        const group=pathsByTarget.get(id)??[];
        group.push(from);
        pathsByTarget.set(id,group);
      }
      for(const [id,group] of pathsByTarget){
        const b=allySlots.get(id)!.getBoundingClientRect();
        group.forEach((from,i)=>{
          const a=from.getBoundingClientRect();
          const startX=a.left+a.width/2-bounds.left;
          const startY=a.bottom-bounds.top;
          const endX=b.left+b.width*(.30+.4*(i+1)/(group.length+1))-bounds.left;
          const endY=b.bottom+1-bounds.top;
          const bend=Math.min(100,Math.abs(endX-startX)*.32)+(i+1)*5;
          const approach=Math.min(32,Math.abs(endY-startY)*.4+8);
          const direction=endX<startX?-1:1;
          const d=`M ${startX} ${startY} C ${startX+direction*bend} ${startY+approach}, ${endX-direction*bend*.55} ${endY+approach+8+i*7}, ${endX} ${endY}`;
          const emphasis=hovered?(from===hovered?'highlight':'dimmed'):'';
          const path=`<path d="${d}" class="intent-arrow ${emphasis}" data-arrow-intent="${esc(from.dataset.intent)}" data-arrow-target="${esc(id)}" marker-end="url(#intentArrowHead)"/>`;
          if(emphasis==='highlight')paths.push(path);
          else paths.unshift(path);
        });
      }
    }
    for(const slot of allSlots()){
      if(!slot.targetId||!slot.cardUid||slot.targetIntentId||!isAttack(game.cardForSlot(slot)?.type))continue;
      const src=arena.querySelector<HTMLElement>(`[data-slot="${slot.id}"]`);
      const dst=(slot.targetSlotId&&arena.querySelector<HTMLElement>(`[data-intent="${slot.targetSlotId}"]`))||
        arena.querySelector<HTMLElement>(`[data-idle="${slot.targetId}"]`)||
        arena.querySelector<HTMLElement>(`[data-unit="${slot.targetId}"]`);
      if(!src||!dst)continue;
      const a=src.getBoundingClientRect(),z=dst.getBoundingClientRect();
      const x=a.right-bounds.left,y=a.top+a.height/2-bounds.top,X=z.left-bounds.left,Y=z.top+z.height/2-bounds.top;
      paths.push(`<path class="intent-arrow allied-arrow" d="M ${x} ${y} Q ${(x+X)/2} ${Math.min(y,Y)-22} ${X} ${Y}" marker-end="url(#allyArrowHead)"/>`);
    }
    arrows.innerHTML=paths.length?`<defs><marker id="allyArrowHead" viewBox="0 0 9 10" refX="8.5" refY="5" markerWidth="4.5" markerHeight="5" orient="auto"><path d="M0 0 9 5 0 10 2 5Z" fill="#83ead1"/></marker><marker id="intentArrowHead" viewBox="0 0 9 10" refX="8.5" refY="5" markerWidth="4.5" markerHeight="5" orient="auto"><path d="M0 0 9 5 0 10 2 5Z" fill="#ff8798"/></marker></defs>${paths.join('')}`:'';
  }
  let hoveredIntent:HTMLElement|null=null;
  let linesFrame=0;
  function scheduleBattleConnections():void {
    cancelAnimationFrame(linesFrame);
    linesFrame=requestAnimationFrame(renderBattleConnections);
  }

  const abilityKeywords=(hero:any):string[]=> {
    if(!hero?.deck)return [];
    const keys=new Set<string>(hero.keywords??[]);
    for(const card of [...hero.deck,...passiveList(PASSIVES[hero.id])]){
      for(const effect of card.effects||[]){
        if(effect.keyword)keys.add(effect.keyword);
        for(const action of effect.actions??[])if(action.keyword)keys.add(action.keyword);
      }
    }
    return [...keys];
  };
  function unitImage(path:unknown):string {
    if(typeof path!=='string')return '';
    const value=path.trim();
    return value && !value.startsWith('/') && !value.includes('..') && /^[\w\u3131-\uD7A3/ .-]+$/.test(value) ? value : '';
  }
  function idleSpritePath(unit:Combatant):string {
    if(unit.id==='quixote'&&unit.keywords?.ROSINANTE)return bundledIdleSprites['quixote-mounted'];
    const key=unit.summon?.id??(unit.id==='boss' ? (trainingHeroId ? 'training-dummy' : raidRoute ? `raid-${raidRoute.index+1}` : '') : unit.id);
    return unitImage(bundledIdleSprites[key]);
  }
  function spriteMarkup(unit:Combatant):string {
    const path=idleSpritePath(unit)||unitImage(unit.sprite)||unitImage(unit.portrait);
    return path
      ? `<img class="unit-sprite-image" src="${esc(path)}" alt="" draggable="false"/>`
      : `<span class="hero-body-symbol" aria-hidden="true">${esc(unit.symbol||'◈')}</span><strong>${esc(unit.name)}</strong>`;
  }
  // Horizontal bindings first, then the X on top.
  const sealChains='<svg class="seal-chains" aria-hidden="true">'+[
    [0,16,100,16],[0,38,100,38],[0,62,100,62],[0,84,100,84],[0,0,100,100],[100,0,0,100]
  ].map(([x1,y1,x2,y2])=>'<g>'+['joint','shine','edge','body','hole'].map(part=>
    `<line class="link-${part}" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%"/>`).join('')+'</g>').join('')+'</svg>';
  function passiveDescriptions(definition?:CardDefinition|CardDefinition[], linkKeywords=false,unit?:Combatant):string {
    const cards:CardDefinition[]=passiveList(definition);
    return cards.length
      ? cards.map(card=>{const sealed=unit&&game.passiveSealed(unit,card);return `<div class="passive-entry${sealed?' sealed-passive':''}"><strong>${esc(card.name)}</strong>${sealed?'<span class="passive-seal-label">붉은 사슬 · 봉인</span>':''}${statusOf(card,unit)}${effectDescription(card.description,'효과 설명 없음',linkKeywords,card)}${flavorMarkup(card.flavor)}${sealed?sealChains:''}</div>`;}).join('')
      : '<p>등록된 패시브가 없습니다.</p>';
  }
  const unitDialog=document.getElementById('battleUnitDetail') as HTMLDialogElement;
  const reportBody=$('unitReportBody');
  let inspectedUnit:Combatant|null=null;
  let inspectionOrigin:HTMLButtonElement|null=null;

  const keywordPopover=$('reportKeywordPopover');
  const raidKeywordGroups=[PLAYER_KEYWORDS,...raidBosses.flatMap(entry=>entry
    ?Object.values(entry.encounters).map(encounter=>encounter.resources??{})
    :[])];
  let reportKeywords=keywordCatalog(K,raidKeywordGroups);
  const reha=(window as any).Reha;
  const abra=(window as any).Abraxas;
  const marian=(window as any).Marian;
  const montre=(window as any).Montre;
  const lapucelle=(window as any).Lapucelle;
  const spirits=[...(window as any).RaidEngine.SPIRITS,abra.scent,city.horse,city.bird];
  const related:Record<string,string[]>={quixote:['rocinante'],ousia:['bird'],reaper:['archer','soldier'],abra:['scent']};
  const groups=[...HEROES,...raidBosses.flatMap(x=>x?[x.encounters.OMEN]:[]).filter(Boolean),...spirits];
  const objects=new Map<string,any>();
  for(const g of groups){
    for(const c of [...g.deck||g.moves||g.cards,...g.generatedCards||[]])objects.set('c:'+c.id,c);
    for(const p of g.passives||[])objects.set('p:'+p.id,p);
  }
  for(const u of spirits)objects.set('s:'+u.id,u);
  objects.set('c:'+marian.wakeCard.id,marian.wakeCard);
  objects.set('c:'+lapucelle.cards.sever.id,lapucelle.cards.sever);
  for(const d of marian.dreams)objects.set('p:'+d.id,d);
  const order=Object.keys(icons);
  const limits:Record<string,number>={...reha.limits,...city.limits,...(window as any).Noctua.limits,...(window as any).Montre.limits,...marian.limits,YVONNE_SEED:5,XENIA_LUCK:1000,XENIA_DEPLETION:2,WHITNEY_ARM:5,WHITNEY_LEG:5,VERONICA_GOLDEN:1,VERONICA_HONOR:1,VERONICA_CRACK:1,VERONICA_WARD:1,UNION_ATTACHMENT:5,UNION_OBSESSION:1,UNION_MENTAL:10,UNION_OBSERVATION:5,EDEN_CHAIN:1,EDEN_WORK:5,EDEN_BREACH:3,EDEN_SHAKE:10,INCAPACITATED:1,LOCKDOWN:1,TAUNT:1,TS_GEAR:5,TS_AMMO:6,SKADI_STANCE:1,SKADI_MARK:1,SKADI_AIM:4,REAPER_SOUL:20,REAPER_WILL:1,REAPER_DELUSION:1,IDEAL:10,FLIGHT:1,ABADDON_HUNGER:5,ABADDON_SATIETY:10,ABADDON_FRUSTRATION:3};
  const keyOf=(id:string)=>id.startsWith('MARK:')?'MARK':id;
  const maxFor=(id:string)=>limits[id]??(id.startsWith('YVONNE_')?1:99);
  const imageFor=(id:string)=>icons[keyOf(id)]?'assets/keywords/'+icons[keyOf(id)]:'';
  const debuffs='BIND BLEED BURN CORROSION DAMAGE_DOWN DEFENSE_DOWN LOCKDOWN MANA_BACKFLOW MANA_LEAK PARALYSIS POISON POWER_DOWN RUPTURE TAUNT DISTRACTION VULNERABLE ATTACK_DOWN INCAPACITATED'.split(' ');
  const unique=(id:string)=>!!PLAYER_KEYWORDS[id]||id.startsWith('ABADDON_');
  const category=(id:string)=>id.startsWith('c:')?'card':id.startsWith('s:')?'summon':id.startsWith('p:')?'passive':unique(id)?'unique':debuffs.includes(id)?'bad':'good';
  const priority=(id:string)=>['LOCKDOWN','PARALYSIS','INCAPACITATED'].includes(id)?0:unique(id)?1:debuffs.includes(id)?2:3;
  function icon(id:string,v:KeywordInstance,u:Combatant){
    const dual=countedKeywords.has(id)&&v.count!=null;
    const nums=dual?'<b>'+v.potency+'</b><i>'+v.count+'</i>':maxFor(id)===1?'':'<em style="--digits:'+String(v.potency).length+'">'+v.potency+'</em>';
    const name=game.keywordLabel(id,v.sourceId);
    return `<span role="button" tabindex="0" class="token ${v.inactive?'inactive':''}" data-token="${esc(id)}" data-host="${u.id}" data-value="${v.potency}" data-counted="${v.count??''}" data-origin="${esc(v.sourceId??'')}" aria-label="${esc(name)} ${v.potency} ${dual?v.count:''}"><span class="fallback">${esc(name)}</span>${imageFor(id)?`<img src="${imageFor(id)}" alt="">`:''}${nums}</span>`;
  }
  function reservedIcon(id:string,p:PendingKeyword,u:Combatant){
    const dual=countedKeywords.has(id),power=p.potency??(p.count?undefined:1);
    const nums=dual?(power?'<b>'+power+'</b>':'')+(p.count?'<i>'+p.count+'</i>':''):maxFor(id)===1?'':'<em style="--digits:'+String(power).length+'">'+power+'</em>';
    const amount=dual?[power?'위력 '+power:'',p.count?'횟수 '+p.count:''].filter(Boolean).join(' · '):String(power);
    const name=game.keywordLabel(id,p.sourceId);
    return `<span role="button" tabindex="0" class="token reserved" data-token="${esc(id)}" data-host="${u.id}" data-reserved="${esc(amount)}" data-origin="${esc(p.sourceId??'')}" aria-label="${esc(name)} ${esc(amount)} 다음 턴 예약"><span class="fallback">${esc(name)}</span>${imageFor(id)?`<img src="${imageFor(id)}" alt="">`:''}${nums}</span>`;
  }
  document.addEventListener('error',ev=>{
    const img=ev.target;
    if(img instanceof HTMLImageElement&&img.src.includes('/keywords/'))img.remove();
  },true);
  function reference(id:string,label:string,inline=false){
    return `<${inline?'span':'button type="button"'} class="report-keyword-link ref-${category(id)}" data-report-keyword="${esc(id)}">${esc(label)}</${inline?'span':'button'}>`;
  }
  function linked(text:string,id:string,inline=false,cast?:any){
    const key=cast?.keyword;
    const refs=key?[[text.lastIndexOf(K[key]),K[key],key] as [number,string,string]]:references[id]??[];
    let out='',pos=0;
    for(const [i,label,target] of refs){
      if(i<pos||!text.startsWith(label,i))continue;
      out+=esc(text.slice(pos,i))+reference(target,label,inline);pos=i+label.length;
    }
    return out+esc(text.slice(pos));
  }
  const names=['적색','청색','황색'],tones=['#E85B5B','#579BFF','#F2CD54']
  const amount=(o,i)=>o?.keywords[city.colors[i]]?.potency??0
  const paintIcon=i=>'<img class="paint-icon" alt="" src="'+imageFor(city.colors[i])+'">'
  const swatch=(i,text=false)=>i==null?(text?'-':'<i class="blank">빈칸</i>'):
    '<b style="color:'+tones[i]+'">'+names[i]+'</b>'
  function horseStatus(q){
    const h=game.summons.find(s=>s.hp>0&&s.summon.id==='rocinante')
    const status=q.returnTurn&&q.hp>0?' · 복귀 '+Math.max(0,q.returnTurn-game.turn)+'턴 후':''
    return '<div class="report-regen">키호테 '+(q.hp-q.horseHp)+'/120 · 로시난테 '+(h?.hp??q.horseHp)+'/40'+status+'</div>'
  }
  function needed(o,recipe){
    const rest=city.remaining(o?.canvas??[],recipe)
    return rest&&[...new Set<number>(rest)].map(i=>{
      const n=5*rest.filter(j=>j===i).length,have=amount(o,i)
      return names[i]+' '+n+' (보유 '+have+(have<n?' · '+(n-have)+' 부족':'')+')'
    }).join(' + ')
  }
  function gallery(o){
    return '<div class="artworks">'+city.works.map(({card:c,recipe})=>{
      const need=needed(o,recipe)
      return '<details class="sheet '+(o&&need?'possible':'')+'"><summary>'+recipe.map(paintIcon).join('')+' '+c.name+' · 0장</summary>'+
        '<p>'+recipe.map(i=>swatch(i)).join(' + ')+'</p><small>'+baseCardStats(c)+'</small>'+
        (o&&need?'<p>더 필요한 물감 · '+need+'</p>':'')+effectDescription(c.description,'',true,c)+flavorMarkup(c.flavor)+'</details>'
    }).join('')+'</div>'
  }
  function forecast(c){
    const o=game?.getUnit('ousia'),id=city.key(c)
    if(o?.canvas?.length!==2||!['red','blue','yellow','random'].includes(id))return ''
    const items=[0,1,2].filter(i=>id==='random'?amount(o,i)>=5:i===['red','blue','yellow'].indexOf(id)).map(i=>{
      const w=city.works.find(w=>city.remaining([...o.canvas,i],w.recipe))
      return w.card.name+(amount(o,i)<5?' · '+names[i]+' '+(5-amount(o,i))+' 부족':'')
    })
    return '완성 예정 작품 · '+(items.join(' / ')||'물감 부족')+' (현재 기준, 행동 순서에 따라 변동)'
  }
  function renderStudio(hero){
    const bar=$('atelier')
    bar.hidden=hero.id!=='ousia'
    if(bar.hidden){bar.replaceChildren();return}
    const html=studio(hero)
    if(bar.innerHTML!==html)bar.innerHTML=html
  }
  function studio(o){
    const list=o.canvas.length===3?'<div>'+city.works.find(w=>city.remaining(o.canvas,w.recipe)).card.name+' 완성</div>':city.works.map(w=>{const need=needed(o,w.recipe);return need?'<div><strong>'+w.card.name+'</strong> · '+need+'</div>':''}).join('')
    return city.colors.map((k,i)=>'<span class="'+(amount(o,i)<5?'low':'')+'" title="'+names[i]+' 물감">'+paintIcon(i)+amount(o,i)+'/10</span>').join('')+
      '<span tabindex="0" class="canvas-strip"><img class="paint-icon" src="'+imageFor('CANVAS')+'" alt="캔버스">'+[0,1,2].map(j=>{
        const color=o.canvas[j]
        return '<span class="paint-cell"'+(color==null?'':' style="--paint:'+tones[color]+'"')+'>'+swatch(color)+'</span>'
      }).join('')+
      '<aside><b>완성 가능한 작품 · 필요한 물감</b>'+list+'</aside></span><button class="ghost" id="galleryButton">갤러리</button>'
  }
  $('atelier').addEventListener('click',e=>{
    if(!(e.target as HTMLElement).closest('#galleryButton'))return
    const el=document.querySelector<HTMLButtonElement>('[data-unit="ousia"]')
    const o=game.getUnit('ousia')
    const snapshot=playbackFrame?.units.find(u=>u.id==='ousia')
    if(el){showUnitDetail(snapshot?{...o,...snapshot}:o,el);renderUnitReportTab('gallery')}
  })
  // The dream a girl is having right now, in the state that is on screen.
  function dreamOn(u:any){
    if(!u||screen!=='battle')return undefined;
    return marian.dreamOf(playbackFrame?.units.find(s=>s.id===u.id)??u);
  }
  const dreamLabel=(d:any)=>`<b class="dream-name ${d.nightmare?'nightmare':'sweet'}">${esc(d.name)}</b>`;
  const dreamList=(live:boolean)=>'<section class="dreams">'+marian.dreams.map(d=>{
    const dreamers=live?game.allies.filter(u=>dreamOn(u)===d).map(u=>u.name):[];
    return `<article class="dream ${d.nightmare?'nightmare':'sweet'}"><strong>${esc(d.name)}</strong><small>${marian.kindOf(d)}${dreamers.length?' · 현재 꾸는 중: '+esc(dreamers.join(', ')):''}</small>${effectDescription(d.description.split('\n').map(line=>'[수면 해제 시] '+line).join('\n'),'',false)}${flavorMarkup(d.flavor)}</article>`;}).join('')+'</section>';
  const timeCardList=()=>'<div class="report-passives">'+montre.timeCards.map((c:CardDefinition)=>
    `<div class="passive-entry time-entry"><strong>${esc(c.name)}</strong><small>${baseCardStats(c)}</small>${effectDescription(c.description,'',true,c)}${flavorMarkup(c.flavor)}</div>`).join('')+'</div>';
  // Characters whose own list gets a separate tab in the battle report, the collection and the codex.
  const galleries:Record<string,{label:string;render:(unit:any,live:boolean)=>string}>={
    ousia:{label:'갤러리',render:(unit,live)=>gallery(live?unit:null)},
    montre:{label:'시간 정지',render:timeCardList},
    marian:{label:'꿈의 종류',render:(_unit,live)=>dreamList(live)}
  };
  const galleryTab=(id:string):[string,string][]=>galleries[id]?[['gallery',galleries[id].label]]:[];
  // Cards already listed in such a tab are left out of the deck lists.
  // La Pucelle's hidden passive and its card are only listed once they have shown themselves on screen.
  const reportPassives=(u:Combatant)=>u.id==='lapucelle'?lapucelle.passivesOf(u):u.passives??u.passive;
  const reportCards=(u:Combatant,hero?:PlayableHero)=>cardGroups([...hero?.deck??[],...(u.saint?[lapucelle.cards.sever]:[])],hero?.id==='ousia'?[]:listedGenerated(hero));
  const listedGenerated=(hero?:PlayableHero)=>hero?.generatedCards?.filter(c=>!montre.timeCards.includes(c));
  function keywordBody(id:string,val?:number,links=false,unit:any=inspectedUnit){
    const info=reportKeywords.get(id);if(!info)return '';
    const lines=info.tooltip.split('\n');
    let stage=-1;
    lines.forEach((line,i)=>{const m=line.match(/^-\s*(\d+)(?:,\s*\d+)?\s*:/);if(m&&val>=Number(m[1]))stage=i;});
    const html=(links?linked(info.tooltip,id):esc(info.tooltip)).split('\n');
    if(id==='HYPNOSIS'&&val===10)html.unshift('<mark>다음 턴 정신 지배 예정</mark>');
    if(id==='CANVAS')html.push('현재 칠해진 색',...[0,1,2].map(j=>swatch(screen!=='battle'?undefined:(inspectedUnit?.canvas??game?.getUnit('ousia')?.canvas)?.[j],true)));
    if(id==='MARIAN_LAND'){
      const d=dreamOn(unit);
      html.push('\n현재 꾸고 있는 꿈','-'+(d?dreamLabel(d):''),'\n수면 해제 시 효과',...(d?d.description.split('\n'):['']).map(line=>'-'+esc(line)));
    }
    return html.map((line,i)=>i===stage?'<mark>'+line+'</mark>':line).join('\n');
  }
  function summonDetail(d:any,unit?:Combatant){
    const art=unitImage(bundledIdleSprites[d.id]);
    const cards=d.cards.map((c:CardDefinition)=>`<section class="summon-move">
      ${c.image?slotIllustration(c):''}<h4>${esc(c.name)}</h4>
      <small>${cardTypeLabel(c)}${c.type==='SPECIAL'?'':' · 위력 '+c.power}</small>
      ${effectDescription(c.description,'',true,c)}${flavorMarkup(c.flavor)}</section>`).join('');
    return `<article class="sheet summon-sheet">${art?'<img class="unit-art" src="'+esc(art)+'" alt="">':''}<h3>${d.name}</h3>소환자 ${unit?esc(game.getUnit(unit.summonerId)?.name):d.id==='rocinante'?'키호테':d.id==='bird'?'우시아':d.id==='scent'?'아브락사스':'리퍼'} · 체력 ${unit?unit.hp+' / '+unit.maxHp:d.maxHp} · 속도 ${d.speed.join('~')} · 최대 ${d.limit??4}개체
    <p>${d.id==='rocinante'?'하마 시 즉시 소환 · 사망 3턴 후 복귀':d.id==='bird'?'까마귀가 나는 밀밭 사용 시 최대 3개체 소환':d.id==='scent'?'춤사위 합 승리 또는 흩뿌리기 · 다음 턴 시작 시 소환 · 격렬한 몸부림 이후 체력 25 · '+reference('IDEAL','이상향'):'강령술 사용 턴 종료 시 소환 · '+reference('REAPER_SOUL','혼령')+' 4 소모'}</p><p>${esc(d.pattern)}</p>
    <section class="summon-group"><h3>패시브</h3>${passiveDescriptions(d.passives,true,unit)}</section>
    <section class="summon-group"><h3>사용 카드</h3>${cards}</section></article>`;
  }
  const bossKey=(name:string):string=>({'량아 레하':'reha','아브락사스':'abra','에덴':'eden','아바돈':'abaddon','메리앤':'marian'}[name]||'none');
  const uniqueKeywords=(id:string)=>order.filter(k=>unique(k)&&(city.heroes.find(h=>h.id===id)?.keywords.includes(k)||k.startsWith(id.toUpperCase()+'_')||(id==='reha'&&k in reha.limits)||(id==='abra'&&['IDEAL','FLIGHT'].includes(k))));
  function extras(container:HTMLElement,tab:string,u:any,live:boolean){
    const id=u.id==='boss'?bossKey(u.name):u.id;
    if(tab==='gallery'&&galleries[id]){container.innerHTML=galleries[id].render(u,live);return true}
    if(tab==='summons'){
      const list=spirits.filter(d=>related[id]?.includes(d.id));
      container.innerHTML=list.map((d,i)=>`<details ${i===0?'open':''}><summary>${d.name}</summary>${summonDetail(d)}</details>`).join('');return true;
    }
    if(tab!=='keywords')return false;
    const keys=uniqueKeywords(id);
    container.innerHTML=keys.map(k=>{
      const info=reportKeywords.get(k),val=live?game.kw(u,k):undefined;
      const external=live?game.units().filter(a=>a!==u&&a.hp>0&&a.keywords[k]?.sourceId===u.id).map(a=>a.name+' '+a.keywords[k].potency):[];
      return `<details class="sheet"><summary><img src="${imageFor(k)}" alt="">${esc(info.name)} · ${live?'현재 '+val+' / ':''}최대 ${maxFor(k)}${external.length?' · '+esc(external.join(', ')):''}</summary><img class="key-art" src="${imageFor(k)}" alt=""><div class="effect-copy key-detail">${keywordBody(k,val,true)}</div>${flavorMarkup(info.flavor)}</details>`;
    }).join('')||'<p>등록된 고유 키워드가 없습니다.</p>';return true;
  }
  const chains=[
    ['skadi-close','skadi-long','skadi-pierce'],['skadi-ready','skadi-return'],['veronica-pass','veronica-recall']
  ];
  function cardKind(c:CardDefinition):string {
    const chain=chains.find(z=>z.includes(c.id));
    return c.id==='union-small'?'패시브 전용 카드':c.seconds!==undefined&&c.id!=='montre-go'?'시간 정지 전용 카드':chain?.indexOf(c.id)>0?'변환 카드':HEROES.some(h=>h.generatedCards?.some(z=>z.id===c.id))?'생성 카드':'기본 카드';
  }
  function origin(c:CardDefinition,detail=false){
    const chain=chains.find(z=>z.includes(c.id));
    const relation=chain&&detail?'<div class="relation">'+chain.map(id=>reference('c:'+id,objects.get('c:'+id).name)).join(chain.length===3?' → ':' ↔ ')+'<br>'+({'skadi-close':'저격 자세 진입 → 조준 3 이상','skadi-ready':'저격 자세 보유 여부에 따라 변경','veronica-pass':'다른 아군이 황금의 방패 보유 시 회수로 변경'})[chain[0]]+'</div>':'';
    return '<small class="kind">'+cardKind(c)+'</small>'+relation;
  }
  function statusOf(c:any,u:any){
    if(!u)return '';
    const s=abra.state(game),a=game.allies.some(x=>x!==u&&x.hp>0);
    const flags={'abra-princess':!!abra.mitigation(game,u),'abra-sky':!!(game.kw(u,'HASTE')&&game.kw(u,'FLIGHT')),'abra-struggle':!!s.strong,'skadi-support':!!game.kw(u,'SKADI_STANCE'),'reaper-memory':game.kw(u,'REAPER_SOUL')>=5&&a||game.summons.some(x=>x.side==='ALLY'&&['archer','soldier'].includes(x.summon.id)),'reaper-warmth':!u.warmthUsed||game.kw(u,'REAPER_DELUSION'),'noctua-blind':(window as any).Noctua.blind(u),'lapucelle-hidden':false};
    const used={'reaper-warmth':u.warmthUsed,'abra-wings':s.used};
    const left={'whitney-follow-up':(window as any).Whitney.remaining(game,u),'skadi-symmetry':u.symmetryTurn===game.turn?0:1,'noctua-iai':u.iaiTurn===game.turn?0:1,'montre-detective':u.wins?.turn===game.turn&&u.wins.solved?0:1};
    const on=u.hp>0&&!u.gone&&!game.passiveSealed(u,c)&&(flags[c.id]??true);
    return `<span class="activation ${on?'on':''}">${on?'활성':'비활성'}${c.id in used?' · 전투당 1회 '+(used[c.id]?'사용 완료':'미사용'):''}${c.id in left?' · 턴 잔여 '+left[c.id]+'회':''}</span>`;
  }

  let keywordAnchor:HTMLButtonElement|null=null;
  let reportDeck:readonly CardDefinition[]=[];

  function keywordColor(color?:string):string {
    return color&&globalThis.CSS?.supports('color',color)?color:'';
  }
  function closeKeywordPopover(restoreFocus=false):void {
    const anchor=keywordAnchor;
    if(!anchor)return;
    keywordAnchor=null;
    anchor.setAttribute('aria-expanded','false');
    anchor.removeAttribute('aria-describedby');
    keywordPopover.classList.add('hidden');
    if(restoreFocus)anchor.focus();
  }
  function positionKeywordPopover():void {
    if(!keywordAnchor)return;
    const bounds=keywordAnchor.getBoundingClientRect();
    const viewport=window.visualViewport;
    const left=viewport?.offsetLeft??0, top=viewport?.offsetTop??0;
    const width=viewport?.width??document.documentElement.clientWidth;
    const height=viewport?.height??document.documentElement.clientHeight;
    const gap=8;
    const size=Math.max(0,Math.min(240,width-gap*2,height-gap*2));
    // The dream being dreamt stands at the end of a long text and should be visible at once.
    const tall=Math.max(size,Math.min(450,height-gap*2)),dream=keywordAnchor.dataset.token==='MARIAN_LAND';
    const boxHeight=dream?tall:size;
    const x=Math.max(left+gap,Math.min(bounds.left,left+width-size-gap));
    const below=bounds.bottom+gap;
    const y=Math.max(top+gap,Math.min(below+boxHeight<=top+height-gap?below:bounds.top-boxHeight-gap,top+height-boxHeight-gap));
    keywordPopover.style.setProperty('--keyword-size',`${size}px`);
    keywordPopover.style.setProperty('--keyword-height',`${boxHeight}px`);
    keywordPopover.style.left=`${x}px`;
    keywordPopover.style.top=`${y}px`;
  }
  function showKeywordPopover(anchor:HTMLButtonElement):void {
    const raw=anchor.dataset.token??anchor.dataset.reportKeyword??'',id=keyOf(raw);
    const obj=objects.get(id),info=reportKeywords.get(id);
    if(!obj&&!info)return;
    if(keywordAnchor===anchor){closeKeywordPopover();return;}
    closeKeywordPopover();
    keywordAnchor=anchor;
    anchor.setAttribute('aria-expanded','true');
    const giver=game?.getUnit(anchor.dataset.origin);
    // Taunt is always named after its giver, on status icons and in card text alike.
    $('reportKeywordName').textContent=obj?.name??(id!=='TAUNT'?info.name:giver?info.name+'-'+giver.name:anchor.textContent?.startsWith(info.name+'-')?anchor.textContent:info.name);
    const icon=$('reportKeywordIcon');
    const path=obj?(obj.cards?bundledIdleSprites[obj.id]:unitImage(obj.image)):imageFor(id);
    icon.classList.toggle('masked',!!obj?.cards&&!!anchor.closest('#codexDetail')&&!bossMet(codexBoss));
    icon.innerHTML=path?'<img alt="" src="'+esc(path)+'">':obj&&id.startsWith('c:')?slotIllustration(obj):'';
    const def=$('reportKeywordDefinition');
    const {value,counted,reserved,origin:src}=anchor.dataset;
    if(obj){
      def.textContent=obj.cards?'체력 '+obj.maxHp+' · 속도 '+obj.speed.join('~')+'\n'+obj.passives.map(p=>p.name+' · '+p.description).join('\n'):
        (id.startsWith('c:')?baseCardStats(obj)+(obj.hitCount?' · '+obj.hitCount+'타':'')+'\n':'')+(obj.description??'');
    }else{
      const heading=(reserved?'다음 턴 시작 시 '+reserved+' 얻음'+' · ':value?(counted?'위력 '+value+' · 횟수 '+counted:'현재 '+value)+' · ':'')+'최대 '+maxFor(id);
      def.innerHTML=esc(heading+(src?' · 부여자 '+(game?.getUnit(src)?.name??'—'):''))+'\n'+keywordBody(id,Number(value),false,game?.getUnit(anchor.dataset.host)??inspectedUnit);
    }
    const flavor=(obj??info).flavor;
    $('reportKeywordFlavor').textContent=flavor??'';
    $('reportKeywordFlavor').classList.toggle('hidden',!flavor);
    keywordPopover.scrollTop=0;
    positionKeywordPopover();
    keywordPopover.classList.remove('hidden');
  }

  function cardGroups(deck:readonly CardDefinition[],generated:readonly CardDefinition[]=[]){
    const groups=new Map<string,{card:CardDefinition;count:number}>();
    for(const card of deck){
      const group=groups.get(card.id);
      if(group)group.count++;
      else groups.set(card.id,{card,count:1});
    }
    for(const card of generated)if(!groups.has(card.id))groups.set(card.id,{card,count:0});
    return [...groups.values()];
  }
  function liveCardDescription(card:CardDefinition,showRoll=true):string {
    const prediction=forecast(card)
    if(prediction)return card.description+'\n'+prediction
    const cast=card.cast;
    if(!cast)return card.description||'추가 효과 없음';
    const rolled=showRoll?`추첨 위력 ${card.power} · 추첨 마력 ${card.manaCost}`:'';
    if(card.randomCast==='multi'){
      const header=showRoll?`${rolled} · ${card.hitCount}타\n`:'';
      return `${header}[적중 시] 타격마다 20% 확률로 키워드를 새로 추첨해 부여.\n부여 키워드 위력:1~5\n부여 키워드 횟수:1~5`;
    }
    const count=cast.count===undefined?'':` · 횟수 ${cast.count}`;
    return `${rolled?rolled+'\n':''}[${CAST_TRIGGERS[cast.trigger]}] ${cast.target==='SELF'?'자신':'적'}에게 ${K[cast.keyword]} ${cast.potency}${count} 부여.`;
  }
  function baseCardStats(card:CardDefinition,boss=false):string {
    if(card.seconds!==undefined)return `${cardTypeLabel(card)} · 초침 ${card.seconds}`;
    switch(card.randomCast){
      case 'attack':return '공격 · 위력 0~20 · 마력 1~20';
      case 'multi':return '연속 공격 1~10타 · 총 위력 1~30 · 마력 1~25';
      case 'defense':return '방어 / 회피 / 반격 · 위력 0~30 · 마력 0~15';
      default:return card.type==='SPECIAL' ? `${cardTypeLabel(card)} · 마력 ${card.manaCost??0}${card.power>0?` · 피해 ${card.power}`:''}` : `${cardTypeLabel(card)} · 위력 ${card.power}${boss?'':` · 마력 ${card.manaCost??0}`}`;
    }
  }
  function cardTypeLabel(card:CardDefinition,hits?:number):string {
    return `${esc(T[card.type]||card.type)}${card.type==='MULTI_ATTACK'?` · ${hits??(card.variableHits?'?':card.hitCount)}타`:''}`;
  }
  function showReportCard(button:HTMLButtonElement):void {
    if(!inspectedUnit)return;
    const card=reportDeck[Number(button.dataset.reportCard)];
    const detail=$('unitReportCardEffect');
    if(!card||!detail)return;
    const active=reportBody.querySelector('[aria-pressed="true"]');
    if(active===button)return;
    closeKeywordPopover();
    active?.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    detail.innerHTML=`<h3>${esc(card.name)}</h3><small>${baseCardStats(card,inspectedUnit.id==='boss'||!!inspectedUnit.summon)}</small> ${origin(card,true)}${effectDescription(card.description,undefined,true,card)}${flavorMarkup(card.flavor)}`;
  }
  function renderUnitReportTab(tab:string):void {
    if(!inspectedUnit)return;
    closeKeywordPopover();
    unitDialog.querySelectorAll<HTMLButtonElement>('[data-report-tab]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.reportTab===tab));
    });
    reportBody.scrollTop=0;
    if(tab==='summary'&&inspectedUnit.summon){
      reportBody.innerHTML=summonDetail(inspectedUnit.summon,inspectedUnit);
      return;
    }
    if(extras(reportBody,tab,inspectedUnit,true))return;
    if(tab==='passives'){
      reportBody.innerHTML=`<div class="report-passives">${passiveDescriptions(reportPassives(inspectedUnit),true,inspectedUnit)}</div>`;
      return;
    }
    const boss=inspectedUnit.id==='boss'||!!inspectedUnit.summon;
    const cards=reportDeck;
    if(!cards.length){
      reportBody.innerHTML='<p>보유한 카드가 없습니다.</p>';
      return;
    }
    if(tab==='deck'){
      reportBody.innerHTML=`<div class="report-deck">
        <div class="report-deck-list" aria-label="${boss?'보스 기술':'보유 카드'}">${cards.map((card,index)=>`
          <button type="button" class="report-deck-card" data-report-card="${index}" aria-pressed="false">
            <span><strong>${esc(card.name)}</strong><small>${card.randomCast?baseCardStats(card,boss).split(' · ')[0]:cardTypeLabel(card)}</small></span>
          </button>`).join('')}</div>
        <div id="unitReportCardEffect" class="report-card-effect" aria-live="polite"></div>
      </div>`;
      showReportCard(reportBody.querySelector<HTMLButtonElement>('[data-report-card]')!);
      return;
    }
    const template=originalHeroes.find(hero=>hero.id===inspectedUnit?.id);
    const groups=boss?cardGroups(cards):reportCards(inspectedUnit,template);
    reportBody.innerHTML=`<div class="report-summary" aria-label="${boss?'보스 기술':'보유 카드 수량'}">${groups.map(({card,count})=>`
      <div class="report-summary-entry"><div class="report-summary-card">
        ${card.image?slotIllustration(card):''}<strong>${esc(card.name)}</strong>${origin(card)}
      </div>${boss?'':`<span class="report-card-count" aria-label="${count}장">×${count}</span>`}</div>`).join('')}</div>`;
  }
  function showUnitDetail(unit:Combatant, origin:HTMLButtonElement):void {
    if(unitDialog.open)return;
    unitDialog.append(keywordPopover);
    const from=origin.getBoundingClientRect();
    inspectedUnit=unit;
    unitDialog.querySelector<HTMLButtonElement>('[data-report-tab="summons"]').disabled=!(related[unit.id]||(unit.id==='boss'&&abra.active(game)));
    unitDialog.querySelector<HTMLButtonElement>('[data-report-tab="keywords"]').hidden=!!unit.summon;
    const template=originalHeroes.find(hero=>hero.id===unit.id);
    const special=galleries[unit.id==='boss'?bossKey(unit.name):unit.id],specialTab=unitDialog.querySelector<HTMLButtonElement>('[data-report-tab="gallery"]');
    specialTab.hidden=!special;
    specialTab.textContent=special?.label??'';
    reportDeck=unit.summon?unit.summon.cards:unit.id==='boss'?game.encounter.moves:reportCards(unit,template).map(group=>group.card);
    reportKeywords=keywordCatalog(K,[...raidKeywordGroups,game.encounter.resources??{}]);

    inspectionOrigin=origin;
    unitDialog.classList.toggle('enemy-inspection',unit.side==='ENEMY');
    unitDialog.classList.toggle('summon-inspection',!!unit.summon);
    $('unitFocusSprite').innerHTML=spriteMarkup(unit);
    const portrait=unitImage(unit.portrait)||unitImage(unit.sprite)||idleSpritePath(unit);
    $('unitReportPortrait').dataset.portrait=unit.summon?.id??unit.id;
    $('unitReportPortrait').innerHTML=portrait
      ? artMarkup(esc(portrait))
      : `<span>${esc(unit.symbol||'◈')}</span>`;
    $('unitReportName').textContent=unit.realName?`${unit.name} (${unit.realName})`:unit.name;
    const mana=unit.mana===undefined||unit.maxMana===undefined
      ? '<div class="report-resource"><span>마력</span><span>— / —</span></div>'
      : `<div class="report-resource report-mana"><span>마력</span><b>${unit.mana} / ${unit.maxMana}</b><meter min="0" max="${unit.maxMana||1}" value="${unit.mana}" aria-label="마력"></meter></div>`;
    const condition=Object.keys(heldKeywords(unit)).length||game.displayPending(unit).length||unit.counter?.remaining>0
      ? `<div class="report-status" aria-label="상태 효과">${statuses(unit)}</div>` : '';
    $('unitReportVitals').innerHTML=`<div class="report-resource report-hp"><span>체력</span><b>${unit.hp} / ${unit.maxHp}${unit.keywords.SHIELD?.potency?' · 보호막 '+unit.keywords.SHIELD.potency:''}</b><div class="unit-health-bar"  aria-label="체력 · 보호막 ${unit.keywords.SHIELD?.potency??0}">${healthSegments(unit)}</div></div>
      <div class="report-resource"><span>속도 범위</span><b>${unit.speed.join('~')}</b></div>
      ${unit.summon?`<div class="report-resource"><span>소환자</span><b>${esc(game.getUnit(unit.summonerId)?.name)}</b></div><div class="summon-pattern">${esc(unit.summon.pattern)} · 속도 ${(unit.slots[0]??unit.intents[0])?.speed??"—"} · ${esc((unit.slots[0]?.autoCard??unit.intents[0]?.card)?.name??"대기")}</div>`:`${mana}
      <div class="report-regen" title="턴 종료 시 적용되는 자연 회복량"><span>턴 종료 후 자연 마력 회복</span><b>${unit.id==='reaper'?'X':unit.manaRegen===undefined?'—':`+${unit.manaRegen}`}</b></div>`}
      ${unit.id==='quixote'?horseStatus(unit):''}${condition}`;
    renderUnitReportTab('summary');
    hideSlotInfo('ally');
    hideSlotInfo('enemy');
    unitDialog.showModal();
    const focusSprite=$('unitFocusSprite');
    const to=focusSprite.getBoundingClientRect();
    if(to.width&&to.height&&typeof focusSprite.animate==='function'&&
      !document.documentElement.classList.contains('reduced-motion')&&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      focusSprite.animate([
        {transform:`translate(${from.left-to.left}px, ${from.top-to.top}px) scale(${from.width/to.width}, ${from.height/to.height})`},
        {transform:'none'}
      ],{duration:280,easing:'cubic-bezier(.2,.65,.25,1)'});
    }
  }
  unitDialog.addEventListener('click',ev=>{
    const target=ev.target as HTMLElement;
    const keyword=target.closest<HTMLButtonElement>('[data-report-keyword]');
    if(keyword){showKeywordPopover(keyword);return;}
    if(keywordPopover.contains(target))return;
    if(keywordAnchor){
      closeKeywordPopover();
      if(!target.closest('.unit-clipboard'))return;
    }
    if(!target.closest('.unit-clipboard')||target.closest('#closeUnitDetail')){
      unitDialog.close();
      return;
    }
    const tab=target.closest<HTMLButtonElement>('[data-report-tab]');
    if(tab)renderUnitReportTab(tab.dataset.reportTab!);
    const card=target.closest<HTMLButtonElement>('[data-report-card]');
    if(card)showReportCard(card);
  });
  unitDialog.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&keywordAnchor){
      ev.preventDefault();
      closeKeywordPopover(true);
    }
  });
  unitDialog.addEventListener('cancel',ev=>{
    if(keywordAnchor){
      ev.preventDefault();
      closeKeywordPopover(true);
    }
  });
  unitDialog.addEventListener('scroll',ev=>{
    if(ev.target!==keywordPopover)positionKeywordPopover();
  },true);
  for(const id of ['collectionScreen','codexScreen']){
    $(id).addEventListener('scroll',ev=>{if(ev.target!==keywordPopover)positionKeywordPopover();},true);
    $(id).addEventListener('keydown',ev=>{
      if(ev.key==='Escape'&&keywordAnchor){ev.preventDefault();closeKeywordPopover(true);}
    });
  }
  window.addEventListener('resize',positionKeywordPopover);
  window.visualViewport?.addEventListener('resize',positionKeywordPopover);
  window.visualViewport?.addEventListener('scroll',positionKeywordPopover);
  unitDialog.addEventListener('close',()=>{
    closeKeywordPopover();
    inspectedUnit=null;
    reportDeck=[];
    inspectionOrigin?.focus();
    inspectionOrigin=null;
  });
  for(const event of ['pointerover','focusin']){
    reportBody.addEventListener(event,ev=>{
      const card=(ev.target as HTMLElement).closest<HTMLButtonElement>('[data-report-card]');
      if(card)showReportCard(card);
    });
  }
  // A short line in the character's own words, taken from the registered flavor text.
  const voiceLine=(cards:readonly CardDefinition[])=>cards.map(card=>card.flavor?.trim()).find(line=>line&&line.length<90)??'';
  const archiveTabs=(tabs:readonly (readonly [string,string])[],active:string,target:string)=>
    `<nav class="archive-tabs">${tabs.map(([id,name])=>`<button type="button" data-collection-tab="${id}" aria-pressed="${id===active}" aria-controls="${target}">${name}</button>`).join('')}</nav>`;
  const keywordEntries=(keys:readonly string[])=>keys.map(k=>{
    const info=reportKeywords.get(k);
    return `<div class="key-entry" data-key="${esc(k)}"><img src="${imageFor(k)}" alt=""><div><h4>${esc(info.name)}<small>최대 ${maxFor(k)}</small></h4><div class="effect-copy key-detail">${keywordBody(k,undefined,true)}</div>${flavorMarkup(info.flavor)}</div></div>`;
  }).join('');

  // The report's tabs, with summon art cropped to the drawn area.
  function archiveExtras(section:HTMLElement,tab:string,unit:any):boolean {
    if(!extras(section,tab,unit,false))return false;
    for(const img of Array.from(section.querySelectorAll<HTMLImageElement>('img.unit-art')))img.outerHTML=`<span class="summon-art">${artMarkup(esc(img.getAttribute('src')!))}</span>`;
    return true;
  }

  let collectionHeroId='';
  let collectionTab='deck';
  let collectionCardId='';
  let collectionOwned='all';
  const collectionHero=()=>originalHeroes.find(hero=>hero.id===collectionHeroId)!;
  const collectionCards=(hero:PlayableHero)=>cardGroups(hero.deck,listedGenerated(hero));
  function renderCollection(){
    if(!collectionHero())collectionHeroId=(originalHeroes.find(hero=>isOwned(hero.id))??originalHeroes[0]).id;
    renderCollectionList();
    renderCollectionHero();
  }
  function renderCollectionList():void {
    const search=($('characterSearch') as HTMLInputElement).value.trim().toLocaleLowerCase();
    const key=($('keywordFilter') as HTMLSelectElement).value;
    const visible=originalHeroes.filter((h:any)=>
      (!search||h.name.toLocaleLowerCase().includes(search)) &&
      (collectionOwned==='all'||(collectionOwned==='owned')===isOwned(h.id)) &&
      (key==='all'||abilityKeywords(h).includes(key))
    );
    for(const button of Array.from($('ownershipFilter').querySelectorAll<HTMLElement>('[data-owned]')))button.setAttribute('aria-pressed',String(button.dataset.owned===collectionOwned));
    $('unlockProgress').textContent=`보유 ${originalHeroes.filter(hero=>isOwned(hero.id)).length} / ${originalHeroes.length}명`;
    $('collectionGrid').innerHTML=visible.map(h=>{
      const owned=isOwned(h.id);
      return `<button type="button" class="hero-tile ${owned?'owned':'locked'}" data-detail="${esc(h.id)}" style="--tone:${keywordColor(h.color)}" aria-pressed="${h.id===collectionHeroId}" aria-label="${esc(h.name)}, ${owned?'보유':'미보유'}">${spriteArt(h.id)}<span>${esc(h.name)}</span></button>`;
    }).join('')||'<p class="hero-none">조건에 맞는 캐릭터가 없습니다.<button type="button" id="clearFilters">필터 초기화</button></p>';
  }
  function renderCollectionHero():void {
    const hero=collectionHero(),owned=isOwned(hero.id);
    $('collectionScreen').style.setProperty('--tone',keywordColor(hero.color)||'#f0c879');
    $('collectionArt').innerHTML=spriteArt(hero.id);
    const source=raidBosses.find(boss=>boss?.encounters.OMEN?.fixedParty?.includes(hero.id));
    const line=voiceLine([...passiveList(PASSIVES[hero.id]),...hero.deck]);
    const together=([['duo',['skadi','reaper']],['trio',['quixote','pavel','ousia']]] as [string,string[]][]).filter(([,ids])=>ids.includes(hero.id)&&ids.every(canTrain));
    const names=(ids:string[])=>ids.map(id=>originalHeroes.find(h=>h.id===id)!.name).join(' + ');
    $('collectionPlate').innerHTML=`<h3>${esc(hero.name)}${hero.realName?`<i>${esc(hero.realName)}</i>`:''}<small class="${owned?'':'locked'}">${owned?'보유':'미보유'}</small></h3>
      ${hero.role?`<p class="hero-role">${esc(hero.role)}</p>`:''}${line?`<p class="hero-line">${esc(line)}</p>`:''}
      <div class="hero-train">${canTrain(hero.id)?`<button type="button" data-train="${esc(hero.id)}">훈련${owned?'':' · 개발용'}</button>`
        :`<button type="button" disabled>${source?`${esc(source.name)} OMEN 클리어 시 해금`:'미보유'}</button>`}${together.map(([kind,ids])=>`<button type="button" data-train="${kind}">동반 훈련 · ${esc(names(ids))}</button>`).join('')}</div>`;
    const tabs=[['deck','덱'],['passives','패시브'],['keywords','키워드'],...(related[hero.id]?[['summons','소환물']]:[]),...galleryTab(hero.id)] as [string,string][];
    if(!tabs.some(([id])=>id===collectionTab))collectionTab='deck';
    $('collectionDetail').innerHTML=`<dl class="hero-stats">${[['체력',hero.maxHp],['최대 마력',hero.maxMana],['턴 종료 마력 회복',hero.id==='reaper'?'X':'+'+hero.manaRegen],['속도',hero.speed.join('~')]].map(([name,value])=>`<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>
      ${archiveTabs(tabs,collectionTab,'collectionDetailTab')}<div class="archive-main"><div id="collectionDetailTab" class="archive-body" tabindex="-1"></div><div id="collectionCard" class="deck-reading" aria-live="polite"></div></div>`;
    renderCollectionTab(collectionTab);
  }
  const deckCard=({card,count}:{card:CardDefinition;count:number})=>{
    const random=!!card.randomCast,power=random?'?':card.type==='SPECIAL'&&!card.power?'':card.power;
    const cost=random?'?':card.seconds??card.manaCost??0;
    return `<button type="button" class="deck-card" data-type="${card.type}" data-deck-card="${esc(card.id)}" aria-pressed="${card.id===collectionCardId}">${power===''?'':`<b class="deck-power" title="위력">${power}</b>`}<b class="deck-cost${card.seconds!==undefined?' seconds':''}" title="${card.seconds!==undefined?'초침':'마력'}">${cost}</b><span class="deck-art">${slotIllustration(card)}</span><strong>${esc(card.name)}</strong><small>${cardTypeLabel(card)}</small>${count>1?`<em>×${count}</em>`:''}</button>`;
  };
  function renderCollectionTab(tab:string):void {
    closeKeywordPopover();
    collectionTab=tab;
    const hero=collectionHero(),section=$('collectionDetailTab');
    $('collectionDetail').querySelectorAll<HTMLElement>('[data-collection-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.collectionTab===tab)));
    $('collectionCard').classList.toggle('hidden',tab!=='deck');
    section.scrollTop=0;
    if(tab==='passives'){section.innerHTML=passiveDescriptions(PASSIVES[hero.id],true);return;}
    if(tab==='keywords'){
      const own=uniqueKeywords(hero.id),shared=abilityKeywords(hero).filter(k=>!own.includes(k)&&reportKeywords.has(k));
      section.innerHTML=keywordEntries(own)+(shared.length?`<h4 class="archive-sub">${own.length?'함께 쓰는 키워드':'사용 키워드'}</h4><div class="key-chips">${shared.map(k=>`<button type="button" class="key-chip" data-report-keyword="${esc(k)}">${imageFor(k)?`<img src="${imageFor(k)}" alt="">`:''}${esc(reportKeywords.get(k).name)}</button>`).join('')}</div>`:'');
      return;
    }
    if(archiveExtras(section,tab,hero))return;
    const cards=collectionCards(hero);
    if(!cards.some(({card})=>card.id===collectionCardId))collectionCardId=cards[0].card.id;
    const extra=new Map<string,typeof cards>();
    for(const item of cards)if(!item.count){
      const kind=hero.id==='ousia'?'작품 · 생성 카드':cardKind(item.card);
      extra.set(kind,[...(extra.get(kind)??[]),item]);
    }
    section.innerHTML=`<div class="deck-grid">${cards.filter(item=>item.count).map(deckCard).join('')}</div>`+
      [...extra].map(([kind,items])=>`<h4 class="archive-sub">${kind}</h4><div class="deck-grid">${items.map(deckCard).join('')}</div>`).join('');
    showCollectionCard(collectionCardId);
  }
  function showCollectionCard(id:string):void {
    const item=collectionCards(collectionHero()).find(({card})=>card.id===id);
    if(!item)return;
    const {card,count}=item;
    closeKeywordPopover();
    collectionCardId=id;
    $('collectionDetailTab').querySelectorAll<HTMLElement>('[data-deck-card]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.deckCard===id)));
    $('collectionCard').innerHTML=`<h4>${esc(card.name)}<small>${baseCardStats(card)}${count?` · ${count}장`:''}</small></h4>${origin(card,true)}${effectDescription(card.description,'효과 없음',true,card)}${flavorMarkup(card.flavor)}`;
    $('collectionCard').scrollTop=0;
  }

  let codexBoss=0;
  // Until a boss has been beaten once, its artwork and its summons' stay silhouettes. Names and data are always readable.
  const bossMet=(index:number)=>raidDifficulties.some(level=>campaign.isCleared(visibleRaidProgress(),index,level));
  let codexTab='passives';
  let codexDifficulty:RaidDifficulty='OMEN';
  // Like the raid screen, the codex reveals OBLIVION only once it is unlocked.
  function codexLevels():readonly RaidDifficulty[] {
    return raidDifficulties.filter(level=>level!=='OBLIVION'||campaign.isUnlocked(visibleRaidProgress(),0,level));
  }
  function renderCodex():void {
    const levels=codexLevels();
    if(!levels.includes(codexDifficulty))codexDifficulty='OMEN';
    $('codexDifficulties').innerHTML=levels.map(level=>
      `<button type="button" data-codex-difficulty="${level}" aria-pressed="${level===codexDifficulty}">${level}</button>`).join('');
    const progress=visibleRaidProgress();
    const {list,cleared}=omenProgress();
    $('codexCount').textContent=`OMEN 클리어 ${cleared} / ${list.length}`;
    const met=bossMet;
    const stamp=(index:number)=>campaign.isCleared(progress,index,codexDifficulty)?'<span class="codex-stamp">클리어</span>':'';
    $('codexGrid').innerHTML=raidBosses.map((entry,index)=>{
      const number=`<small>No. ${String(index+1).padStart(2,'0')}</small>`;
      return entry
        ?`<button type="button" class="poster" data-codex-boss="${index}" aria-pressed="${index===codexBoss}" aria-label="${esc(entry.name)}, ${codexDifficulty} ${stamp(index)?'클리어':'미클리어'}">${number}<span class="poster-art${met(index)?'':' masked'}">${bossArt(index)}</span><strong>${esc(entry.name)}</strong>${stamp(index)}</button>`
        :`<div class="poster blank">${number}<span class="poster-art">?</span><strong>미확인</strong></div>`;
    }).join('');
    const entry=raidBosses[codexBoss]!,boss=entry.encounters[codexDifficulty];
    const line=boss?voiceLine(passiveList(boss.passives)):'';
    const party=boss?.fixedParty?.map(id=>originalHeroes.find(hero=>hero.id===id)?.name??id).join(', ');
    const tabs=[['passives','패시브'],['deck','사용 카드'],['keywords','키워드'],...(related[bossKey(entry.name)]?[['summons','소환물']]:[]),...galleryTab(bossKey(entry.name))] as [string,string][];
    if(!tabs.some(([id])=>id===codexTab))codexTab='passives';
    $('codexDetail').innerHTML=`<div class="codex-photo" data-boss="${codexBoss}"><span class="poster-art${met(codexBoss)?'':' masked'}">${bossArt(codexBoss)}</span><b>No. ${String(codexBoss+1).padStart(2,'0')}</b>${stamp(codexBoss)}</div>
      <header><h3 id="codexBossName">${esc(boss?.name??entry.name)}</h3>${line?`<p>${esc(line)}</p>`:''}${boss?`<div class="codex-facts"><span>체력 <b>${boss.maxHp}</b></span><span>속도 <b>${boss.speed.join('~')}</b></span><span>출전 인원 <b>${campaign.partyLimit(codexBoss,codexDifficulty)}</b></span><span class="wide">${party?`고정 편성 <b>${esc(party)}</b>`:'편성 <b>자유 편성</b>'}</span></div>`:''}</header>
      <div class="codex-text">${boss?`${archiveTabs(tabs,codexTab,'codexDetailTab')}<div id="codexDetailTab" class="archive-body" tabindex="-1"></div>`:`<p class="codex-pending"><b>${codexDifficulty}</b>아직 준비 중인 난이도입니다.</p>`}</div>`;
    renderCodexTab(codexTab);
  }
  function renderCodexTab(tab:string):void {
    closeKeywordPopover();
    codexTab=tab;
    const boss=raidBosses[codexBoss]?.encounters[codexDifficulty];
    if(!boss)return;
    const section=$('codexDetailTab');
    section.classList.toggle('masked',!bossMet(codexBoss));
    $('codexDetail').querySelectorAll<HTMLElement>('[data-collection-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.collectionTab===tab)));
    section.scrollTop=0;
    if(tab==='passives')section.innerHTML=passiveDescriptions(boss.passives,true);
    else if(tab==='keywords')section.innerHTML=keywordEntries(uniqueKeywords(bossKey(boss.name)))||'<p>등록된 고유 키워드가 없습니다.</p>';
    else if(!archiveExtras(section,tab,{id:'boss',name:boss.name}))section.innerHTML=boss.moves.map(card=>
      `<div class="passive-entry boss-card"><strong>${esc(card.name)}</strong><small>${baseCardStats(card,true)}</small>${effectDescription(card.description,'효과 없음',true,card)}${flavorMarkup(card.flavor)}</div>`).join('');
  }
  document.addEventListener('click',event=>{
    const target=event.target as HTMLElement;
    const keyword=target.closest<HTMLButtonElement>('.archive-detail [data-report-keyword]');
    const host=keyword?.closest<HTMLElement>('.screen');
    if(keyword&&host){
      if(keywordPopover.parentElement!==host)host.append(keywordPopover);
      showKeywordPopover(keyword);
    }else if(screen!=='battle'&&!keywordPopover.contains(target))closeKeywordPopover();
  });
  const overflow=document.createElement('div');
  overflow.className='token-list hidden';
  document.body.append(overflow);
  let hideTimer=0;
  for(const event of ['pointerover','focusin'])document.addEventListener(event,ev=>{
    const el=ev.target as HTMLElement;
    if(keywordPopover.contains(el)){clearTimeout(hideTimer);return;}
    const token=el.closest<HTMLElement>('.token,[data-report-keyword]');
    if(!token||token.closest('.unit-clipboard,.archive-detail')&&!token.matches('.token'))return;
    clearTimeout(hideTimer);
    if(token.matches('.more')){
      closeKeywordPopover();
      const box=token.getBoundingClientRect();
      overflow.innerHTML=token.querySelector('template').innerHTML;
      overflow.classList.remove('hidden');
      overflow.style.left=Math.max(2,Math.min(innerWidth-overflow.offsetWidth-3,box.left))+'px';
      overflow.style.top=Math.max(2,box.top-overflow.offsetHeight)+'px';return;
    }
    if(!unitDialog.open)document.body.append(keywordPopover);
    if(keywordAnchor!==token)showKeywordPopover(token as HTMLButtonElement);
  });
  document.addEventListener('pointerout',ev=>{
    if(!(ev.target as HTMLElement).closest('.token,.token-list,#reportKeywordPopover,[data-report-keyword]'))return;
    clearTimeout(hideTimer);
    hideTimer=window.setTimeout(()=>{
      if(overflow.matches(':hover')||keywordPopover.matches(':hover'))return;
      overflow.classList.add('hidden');
      if(keywordAnchor&&!keywordAnchor.closest('.unit-clipboard,.archive-detail')&&!keywordAnchor.matches(':hover'))closeKeywordPopover();
    },190);
  });
  document.addEventListener('click',ev=>{
    if(keywordAnchor&&!unitDialog.open&&keywordPopover.parentElement===document.body&&!keywordPopover.contains(ev.target as Node))closeKeywordPopover();
    overflow.classList.add('hidden');
  });

  function formationLimit():number {
    return raidRoute?campaign.partyLimit(raidRoute.index,raidRoute.difficulty):6;
  }
  const spriteArt=(id:string)=>artMarkup(esc(unitImage(bundledIdleSprites[id])));
  const bossArt=(index:number)=>artMarkup(esc(unitImage(raidBosses[index]?.portrait)||unitImage(bundledIdleSprites[`raid-${index+1}`])));
  // Every screen except the battle shares one backdrop. Each cleared OMEN lights more of the city.
  const nightScreens:readonly Screen[]=['home','collection','codex','raid','formation'];
  function omenProgress() {
    const progress=visibleRaidProgress();
    const list=raidBosses.flatMap((entry,index)=>entry?.encounters.OMEN?[{index,name:entry.name,cleared:!!campaign.isCleared(progress,index,'OMEN')}]:[]);
    return {list,cleared:list.filter(boss=>boss.cleared).length};
  }
  function paintCity():void {
    if(!nightScreens.includes(screen))return;
    const {list,cleared}=omenProgress();
    drawNightCity(document.getElementById('nightCity') as HTMLCanvasElement,cleared/Math.max(1,list.length),screen==='home'||screen==='formation');
  }
  let homeHeroId='';
  function homeHeroes():PlayableHero[] {
    const owned=originalHeroes.filter(hero=>isOwned(hero.id));
    // Before the first clear the menu shows the party of the first OMEN.
    return owned.length?owned:originalHeroes.filter(hero=>raidBosses[0]?.encounters.OMEN?.fixedParty?.includes(hero.id));
  }
  function renderHome(swap=false):void {
    const heroes=homeHeroes();
    const others=heroes.filter(hero=>hero.id!==homeHeroId);
    const hero=swap?heroes[(heroes.findIndex(h=>h.id===homeHeroId)+1)%heroes.length]
      :others.length?others[Math.floor(Math.random()*others.length)]:heroes[0];
    homeHeroId=hero.id;
    $('homeHero').innerHTML=spriteArt(hero.id);
    $('homeHeroName').textContent=hero.name;
    $('homeHeroLine').textContent=voiceLine([...passiveList(PASSIVES[hero.id]),...hero.deck]);
    $('homeSwap').classList.toggle('hidden',heroes.length<2);
    const {list,cleared}=omenProgress();
    const next=list.find(boss=>!boss.cleared);
    $('homeNext').textContent=next?`다음 상대 · ${next.name}`:'모든 OMEN 클리어';
    $('homeNextLevel').textContent=next&&!campaign.isUnlocked(visibleRaidProgress(),next.index,'OMEN')?'OMEN · 잠김':'OMEN';
    $('homeNextArt').innerHTML=bossArt((next??list[list.length-1]).index);
    $('homeHeroCount').textContent=`${originalHeroes.length}명`;
    $('homeBossCount').textContent=`${list.length}체`;
    $('homeProgress').innerHTML=list.map(boss=>`<i class="${boss.cleared?'lit':''}"></i>`).join('')+`<span>OMEN ${cleared} / ${list.length} 클리어</span>`;
  }

  let formationFocus='';
  function renderFormation(){
    const locked=fixedParty();
    if(!locked)partyIds=partyIds.filter(canDeploy);
    const limit=formationLimit();
    const partyError=partySizeError(partyIds.length,limit);
    if(!partyIds.includes(formationFocus))formationFocus=partyIds[0]??'';
    $('partyCount').textContent=`출전 ${partyIds.length} / ${limit}`;
    $('formationFeedback').textContent=partyError;
    $('formationFeedback').classList.toggle('hidden',!partyError);
    $('applyParty').disabled=!!partyError;
    const slotCounts=partyIds.length?actionSlotCounts(partyIds.length,1):[];
    $('partyOrder').style.setProperty('--members',String(Math.max(limit,partyIds.length)));
    $('partyOrder').innerHTML=partyIds.map((id,i)=>{
      const h=originalHeroes.find((c:any)=>c.id===id)!;
      return `<button type="button" class="line-unit" data-member="${esc(id)}" aria-pressed="${id===formationFocus}" aria-label="${i+1}번 ${esc(h.name)}, 좌우 방향키로 순서 변경">${spriteArt(id)}<span class="order-copy"><b>${i+1}</b><strong>${esc(h.name)}</strong></span></button>`;
    }).join('')+(locked?'':'<span class="line-empty" aria-hidden="true"><i>+</i></span>'.repeat(Math.max(0,limit-partyIds.length)));
    const hero=originalHeroes.find(h=>h.id===formationFocus);
    const at=partyIds.indexOf(formationFocus);
    $('partyInfo').innerHTML=hero?`<h3>${esc(hero.name)}<small>${esc([hero.role,`첫 턴 슬롯 ${slotCounts[at]}개 · ${slotCounts[at]+2}장`].filter(Boolean).join(' · '))}</small></h3>
      <p class="party-stats"><span>체력<b>${hero.maxHp}</b></span><span>마력<b>${hero.maxMana}</b></span><span>속도<b>${hero.speed.join('~')}</b></span></p>
      <p class="party-keywords">${(hero.keywords??[]).filter((k:string)=>imageFor(k)).slice(0,4).map((k:string)=>`<span data-key="${esc(k)}"><img src="${imageFor(k)}" alt="">${esc(K[k]||k)}</span>`).join('')}</p>`
      :'<p>출전할 캐릭터를 선택하세요.</p>';
    const slotRule='첫 턴에는 각 출전자가 슬롯 하나를 받습니다. 다음 턴부터 편성 순서대로 매 턴 하나씩 추가되며 최대 6개입니다.';
    const scroll=$('partyPicker').querySelector('.party-faces')?.scrollLeft??0;
    $('partyPicker').innerHTML=locked
      ?`<div class="party-fixed"><p><b>${esc(raidRoute!.difficulty)} 고정 편성</b><br>정해진 ${locked.length}명으로 진행하며 순서만 바꿀 수 있습니다.</p><p>${slotRule}</p></div>`
      :`<p title="${slotRule}"><b>마법 소녀</b> · 눌러서 출전하거나 제외</p><div class="party-faces">${originalHeroes.filter((h:any)=>canDeploy(h.id)).map((h:any)=>{
        const idx=partyIds.indexOf(h.id);
        return `<button type="button" class="party-face" data-party="${esc(h.id)}" aria-pressed="${idx>=0}"${idx<0&&partyIds.length>=limit?' aria-disabled="true"':''}>${spriteArt(h.id)}${idx>=0?`<b>${idx+1}</b>`:''}<span>${esc(h.name)}</span></button>`;
      }).join('')}</div>`;
    const faces=$('partyPicker').querySelector('.party-faces');
    if(faces)faces.scrollLeft=scroll;
  }
  function renderFormationFoe():void {
    const encounter=raidRoute&&raidBosses[raidRoute.index]?.encounters[raidRoute.difficulty];
    $('formationRaid').innerHTML=encounter&&raidRoute?`<span>${raidRoute.difficulty}</span><strong>${esc(encounter.name)}</strong><small>체력 ${encounter.maxHp}</small>`:'';
    $('formationFoe').innerHTML=raidRoute?bossArt(raidRoute.index):'';
    $('formationGoal').textContent=encounter&&raidRoute?`${encounter.name} · ${raidRoute.difficulty}`:'';
  }
  function moveMember(id:string,to:number):void {
    const from=partyIds.indexOf(id);
    if(from<0||to<0||to>=partyIds.length)return;
    partyIds.splice(from,1);
    partyIds.splice(to,0,id);
    formationFocus=id;
    renderFormation();
  }
  const memberButton=(id:string)=>$('partyOrder').querySelector<HTMLElement>(`[data-member="${id}"]`);
  function saveRaidProgress():void {
    try { localStorage.setItem(RAID_SAVE,JSON.stringify(raidProgress)); } catch {}
  }
  function visibleRaidProgress() {
    if(raidProgress.regularClears===campaign.regularClearCount && raidProgress.announcedClears<raidProgress.regularClears){
      return {...raidProgress,regularClears:campaign.regularClearCount-1};
    }
    return raidProgress;
  }
  function renderRaidSelection():void {
    const progress=visibleRaidProgress();
    $('raidBosses').innerHTML=raidBosses.map((entry,index)=>{
      const angle=(index+1)*Math.PI/6;
      const x=50+40*Math.sin(angle), y=50-40*Math.cos(angle);
      const unlocked=campaign.isUnlocked(progress,index,'OMEN');
      const cleared=campaign.isCleared(progress,index,'CALAMITY');
      const label=entry?.name??`보스 ${index+1}`;
      const art=unlocked&&entry?bossArt(index):'';
      const marks=unlocked?(['OMEN','CALAMITY'] as const).map(level=>`<i class="${campaign.isCleared(progress,index,level)?'done':''}"></i>`).join(''):'';
      const number=String(index+1).padStart(2,'0');
      return `<button class="raid-node ${unlocked?'':'locked'} ${cleared?'cleared':''} ${art?'portrait':''}" type="button" data-raid-boss="${index}" style="--x:${x.toFixed(3)}%;--y:${y.toFixed(3)}%" aria-pressed="${index===bossIndex}" aria-label="${esc(label)}, ${cleared?'CALAMITY 클리어':unlocked?'개방':'잠김'}">${art}<b>${number}</b>${marks}</button>`;
    }).join('');
    $('raidDial').style.setProperty('--trail',String(Math.floor(progress.regularClears/2)*30));
    const entry=raidBosses[bossIndex];
    const number=String(bossIndex+1).padStart(2,'0');
    $('raidArt').classList.toggle('locked',!campaign.isUnlocked(progress,bossIndex,'OMEN'));
    $('raidArt').innerHTML=(entry&&bossArt(bossIndex))||`<span class="raid-unknown">${number}</span>`;
    $('raidBossNumber').textContent=number;
    $('raidBossName').textContent=entry?.name??`보스 ${bossIndex+1}`;
    $('raidDifficulties').innerHTML=raidDifficulties.filter(level=>level!=='OBLIVION'||campaign.isUnlocked(progress,bossIndex,level)).map(level=>{
      const unlocked=campaign.isUnlocked(progress,bossIndex,level);
      const status=campaign.isCleared(progress,bossIndex,level)?'클리어':!unlocked?'잠김':entry?.encounters[level]?'도전 가능':'개방 · 준비 중';
      return `<button type="button" data-difficulty="${level}" aria-pressed="${level===difficulty}"><strong>${level}</strong><span>${status}</span></button>`;
    }).join('');
    const unlocked=campaign.isUnlocked(progress,bossIndex,difficulty);
    const configured=!!entry?.encounters[difficulty];
    $('chooseRaid').disabled=!unlocked||!configured;
    $('chooseRaid').textContent=!unlocked?'잠김':configured?'출전 편성 →':'전투 준비 중';
    $('raidNotice').textContent=raidAnnouncement || (unlocked?(configured?'':'아직 전투가 구현되지 않은 난이도입니다.'):!campaign.isUnlocked(progress,bossIndex,'OMEN')
      ?'이전 보스의 CALAMITY를 클리어하면 개방됩니다.'
      :'이 보스의 OMEN을 클리어하면 개방됩니다.');
  }
  function raidMusic():HTMLAudioElement {
    return document.getElementById('raidBgm') as HTMLAudioElement;
  }
  function playRaidMusic():void {
    const music=raidMusic();
    if(music.getAttribute('src'))void music.play().catch(()=>{});
  }
  function playRaidTick():void {
    sound.play('tick');
  }
  // The light starts 48 degrees before the top and advances 2 degrees per clear.
  function setRaidMarker(clears:number):void {
    const share=clears/campaign.regularClearCount;
    $('raidMarker').style.setProperty('--marker-angle',`${(clears-campaign.regularClearCount)*2}deg`);
    $('raidScreen').style.setProperty('--ember',(share**2*.9).toFixed(3));
    $('raidScreen').style.setProperty('--doom',(share===1?1:.12+.6*share**1.3).toFixed(3));
  }
  function enterRaidScreen():void {
    const marker=$('raidMarker');
    const before=raidProgress.announcedClears;
    const after=raidProgress.regularClears;
    setRaidMarker(before);
    renderRaidSelection();
    const oblivionCount=raidProgress.oblivionClears.length;
    const newOblivion=oblivionCount>raidProgress.announcedOblivion;
    if(after<=before&&!newOblivion){
      playRaidMusic();
      return;
    }
    const final=after>before&&after===campaign.regularClearCount;
    if(final){
      raidMusic().pause();
      sound.unlock();
    }
    const finish=()=>{
      revealTimer=undefined;
      raidProgress={...raidProgress,announcedClears:after,announcedOblivion:oblivionCount};
      saveRaidProgress();
      if(!final)return;
      raidAnnouncement='모든 보스의 OBLIVION 난이도가 개방되었습니다.';
      const active=document.activeElement as HTMLElement|null;
      renderRaidSelection();
      if(active?.dataset.raidBoss!==undefined)$('raidBosses').querySelector<HTMLElement>(`[data-raid-boss="${active.dataset.raidBoss}"]`)?.focus();
      if(active?.dataset.difficulty!==undefined)$('raidDifficulties').querySelector<HTMLElement>(`[data-difficulty="${active.dataset.difficulty}"]`)?.focus();
      playRaidMusic();
    };
    revealTimer=setTimeout(()=>{
      setRaidMarker(after);
      if(newOblivion&&typeof marker.animate==='function'&&
        !document.documentElement.classList.contains('reduced-motion')&&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
        marker.animate([{opacity:1},{opacity:.35},{opacity:1}],{duration:420});
      }
      if(final){
        playRaidTick();
        revealTimer=setTimeout(finish,380);
      }else finish();
    },final?190:70);
    if(!final)playRaidMusic();
  }
  function showScreen(next:Screen){
    if(screen==='raid'&&next!=='raid'){
      clearTimeout(revealTimer);
      revealTimer=undefined;
      raidAnnouncement='';
    }
    if(next==='home'&&raidMusic().getAttribute('src'))raidMusic().pause();
    closeKeywordPopover();
    if(next!=='battle'&&unitDialog.open)unitDialog.close();
    if(screen==='battle'&&next!=='battle'){
      stopPlayback();
      cancelShow();
      hideSlotInfo('ally');hideSlotInfo('enemy');
      trainingHeroId=null;
    }
    if(next!=='battle'){pendingSpecial=null;$('specialTargetPanel').classList.add('hidden');$('discardChoicePanel').classList.add('hidden');}
    screen=next;
    document.body.classList.toggle('battle-active',next==='battle');
    for(const [type,id] of [['home','homeScreen'],['collection','collectionScreen'],['codex','codexScreen'],['raid','raidScreen'],['formation','formationScreen'],['battle','battleScreen']])$(id).classList.toggle('hidden',type!==next);
    $('turnBadge').classList.toggle('hidden',next!=='battle');$('backToParty').classList.toggle('hidden',next!=='battle');$('toHome').classList.toggle('hidden',next==='home');
    $('backToParty').textContent=trainingHeroId?'← 마법 소녀':'← 편성 화면';
    document.body.classList.toggle('night',nightScreens.includes(next));
    paintCity();
    if(next==='home')renderHome();
    else if(next==='formation'){
      renderFormationFoe();
      renderFormation();
    }else if(next==='collection')renderCollection();
    else if(next==='codex')renderCodex();
    else if(next==='battle')renderBattle();
    else if(next==='raid'){
      enterRaidScreen();
      $('raidTitle').focus();
    }
    window.scrollTo(0,0);
  }
  function beginBattle(){
    const encounter=raidRoute ? raidBosses[raidRoute.index]?.encounters[raidRoute.difficulty] : undefined;
    if(!raidRoute||!encounter||!campaign.isUnlocked(raidProgress,raidRoute.index,raidRoute.difficulty)){
      showScreen('raid');
      return;
    }
    const limit=formationLimit();
    const partyError=partySizeError(partyIds.length,limit);
    if(partyError){
      toast(partyError);
      return;
    }
    startBattle(partyIds,limit,encounter,raidRoute.difficulty);
  }
  function startBattle(ids:string[],limit:number,encounter:BossEncounter,difficulty?:RaidDifficulty){
    stopPlayback();
    if(unitDialog.open)unitDialog.close();
    pendingSpecial=null;
    $('specialTargetPanel').classList.add('hidden');
    game=new RaidBattle(Math.random,{partyIds:[...ids],maxPartySize:limit,encounter,difficulty});
    cancelShow();
    handledResult=false;
    fading.clear();
    selectedSlotId=game.allies[0]?.slots[0]?.id||null;
    showScreen('battle');
  }
  let playback:AbortController|null=null;
  let playbackFrame:BattlePlaybackFrame|undefined;
  function stopPlayback():void {
    playback?.abort();
    playback=null;
    playbackFrame=undefined;
    $('battlePlayback').replaceChildren();
    saintUi.reset();
    $('battleArena').classList.remove('playing-turn');
  }
  const reducedMotion=()=>document.documentElement.classList.contains('reduced-motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saintUi=createSaintUi({instant:reducedMotion,sound:name=>sound.play(name)});
  const timeStop=createTimeStopUi({
    battle:()=>screen==='battle'?game:null,busy:()=>!!playback,instant:reducedMotion,
    release:()=>releaseTime(),sound:name=>sound.play(name),toast,
    vitals:u=>battleVitals(u),mana:u=>renderBattleMana(u),image:imageFor,log:()=>renderCombatLog(game.log.length),
    effects:c=>effectDescription(c.description,undefined,false,c),
    // A tooltip whose word was just redrawn would never be told to close.
    tidy:()=>{if(keywordAnchor&&!keywordAnchor.isConnected)closeKeywordPopover();}
  });
  // Enemies without an action this turn show one empty slot, so attacks can still be dropped on them.
  const enemyActions=(u:Combatant):BossIntent[]=>game.kw(u,'INCAPACITATED')?[]:u.intents??[];
  const idleSlot=(u:Combatant)=>u.hp<=0||enemyActions(u).length?'':
    `<div class="boss-action-wrap"><span class="hex-speed enemy-hex">–</span><button type="button" class="intent drop-intent idle" data-idle="${esc(u.id)}" title="지정된 행동 없음" aria-label="${esc(u.name)} · 지정된 행동 없음"><span class="action-art"></span></button></div>`;
  function renderFrontLines(units:Combatant[],planning:boolean,linked:Map<unknown,unknown>){
    const arena=$('battleArena');
    arena.classList.toggle('has-front',units.length>0);
    for(const side of ['ALLY','ENEMY']){
      const enemy=side==='ENEMY',lane=$(enemy?'enemyFront':'allyFront');
      const members=units.filter(u=>u.side===side);
      lane.style.setProperty('--rows',String(members.length));
      lane.dataset.count=String(members.length);
      lane.innerHTML=members.map((u,i)=>{
        const count=members.length
        const column=count<3?0:(i%2?-1:1)*(enemy?-1:1)
        const row=count<3?50+(i-(count-1)/2)*43:50+(Math.floor(i/2)-(Math.ceil(count/2)-1)/2)*(count>4?29:44)+(i%2?6:-6)+(count===3&&i===1?22:0)
        const lift=u.summon.id==='bird'?6+(i%3)*2:0
        const slot=planning?(enemy?enemyActions(u)[0]:u.slots[0]):null;
        const card=slot&&(enemy?slot.card:slot.cardUid?slot.autoCard:null);
        const label=card?esc(u.name+' · '+card.name+' · 속도 '+slot.speed):'';
        return `<article class="battle-hero summon-unit" style="left:${50+column*24}%;top:${row-lift}%;width:${count<3?98:46}%" data-kind="${u.summon.id}">
          <div class="hero-slots">${card?`<div class="${enemy?'boss':'ally'}-action-wrap">
            <span class="hex-speed ${enemy?'enemy':'ally'}-hex">${slot.speed}</span>
            <button type="button" class="${enemy?'intent drop-intent':'slot equipped'} ${linked.has(slot.id)||slot.targetIntentId?'linked':''}" ${enemy?'data-intent':'data-slot'}="${esc(slot.id)}" data-auto aria-label="${label}"><span class="action-art">${slotIllustration(card)}</span></button></div>`:enemy&&planning?idleSlot(u):''}</div>
          <button type="button" class="unit-sprite hero-body" data-unit="${esc(u.id)}" aria-label="${esc(u.name)} 전투 정보" aria-haspopup="dialog">${spriteMarkup(u)}</button>
          ${battleVitals(u)}
        </article>`;
      }).join('');
    }
  }
  const origins=new Map<string,DOMRect>()
  let showGeneration=0
  function cancelShow(){
    showGeneration++
    $('battleArena').classList.remove('showtime')
    timeStop.reset()
    $('battleArena').querySelectorAll('.stage-card').forEach(el=>el.remove())
    for(const id of ['hand','battleArena','execute','autoAssign','clearSlot'])$(id).inert=false
  }
  async function stageShow(b,events){
    const generation=showGeneration
    const previous=new Map(origins)
    origins.clear()
    const arena=$('battleArena')
    const instant=document.documentElement.classList.contains('reduced-motion')||matchMedia('(prefers-reduced-motion: reduce)').matches
    if(instant)return
    const controls=[$('hand'),arena,$('execute'),$('autoAssign'),$('clearSlot')]
    controls.forEach(node=>node.inert=true)
    arena.classList.add('showtime')
    const paint=(units,live=false)=>{
      for(const state of units??[]){
        const unit=b.getUnit(state.id)
        if(!unit)continue
        const node=state.id==='boss'?$('bossVitals'):arena.querySelector('[data-unit="'+state.id+'"]')?.closest('.battle-hero')
        const bar=node?.querySelector('.battle-unit-vitals')
        if(bar)bar.outerHTML=battleVitals(live?unit:{...unit,...state},!live)
      }
    }
    paint(events.find(e=>e.before)?.before)
    try{
      for(const entry of events){
        if(generation!==showGeneration||game!==b||screen!=='battle')break
        const sprite=arena.querySelector<HTMLElement>('[data-unit="'+entry.id+'"]')
        if(!sprite)continue
        const box=sprite.getBoundingClientRect(),base=arena.getBoundingClientRect()
        if(entry.clock)for(const actor of [sprite,...Array.from(arena.querySelectorAll<HTMLElement>('[data-unit]')).filter(el=>b.getUnit(el.dataset.unit)?.summonerId===entry.id)]){
          const old=previous.get(actor.dataset.unit),now=actor.getBoundingClientRect()
          if(old)actor.animate([{translate:(old.x-now.x)+'px '+(old.y-now.y)+'px'},{translate:'0 0'}],{duration:580,easing:'ease-out'})
        }
        const card=document.createElement('div')
        card.className='stage-card'
        card.style.left=Math.max(122,Math.min(base.width-122,box.left+box.width/2-base.left))+'px'
        card.style.bottom=Math.max(0,Math.min(base.height-165,base.bottom-box.top))+'px'
        card.innerHTML=(entry.clock?'<img src="'+imageFor('HYPNOSIS')+'" alt="">':'')+'<b>'+esc(b.getUnit(entry.id).name)+'</b><strong>'+esc(entry.text)+'</strong><small>'+esc(entry.detail??'')+'</small>'
        arena.append(card)
        const nodes=[sprite,...(entry.targets??[]).map(id=>arena.querySelector('[data-unit="'+id+'"]')).filter(Boolean)]
        nodes.forEach(n=>n.classList.add('stage-focus'))
        if(entry.after){
          await new Promise(done=>setTimeout(done,550))
          if(generation===showGeneration&&game===b){
            card.animate([{filter:'brightness(1.85)'},{filter:'brightness(1)'}],{duration:280})
            paint(entry.after)
          }
        }
        await new Promise(done=>setTimeout(done,entry.clock?720:850))
        nodes.forEach(n=>n.classList.remove('stage-focus'));card.remove()
        if(entry.time&&generation===showGeneration)await timeStop.cinema(entry.id,entry.time==='stop')
      }
    }finally{
      if(generation===showGeneration){
        if(game===b)paint(b.units(),true)
        cancelShow()
      }
    }
  }
  function renderCombatLog(length:number):void {
    $('combatLog').innerHTML=game.log.slice(Math.max(0,length-120),length).map((l:any)=>
      `<div class="log-entry"><span class="stamp">T${l.turn}</span> ${esc(l.text)}</div>`).join('');
  }
  function renderPlaybackFrame(frame:BattlePlaybackFrame,displayedHero:string):void {
    const previous=playbackFrame;
    playbackFrame=frame;
    if(frame.event.type==='SUMMON_CREATED'||frame.event.type==='AWAKEN'){
      const present=frame.units.filter(u=>u.hp>0).map(u=>({...game.getUnit(u.id),...u})).filter(u=>u.summon);
      renderFrontLines(present,false,new Map());
    }
    const sprites=Array.from($('battleArena').querySelectorAll<HTMLElement>('.unit-sprite'));
    for(const snapshot of frame.units){
      const old=previous?.units.find(unit=>unit.id===snapshot.id);
      if(old&&JSON.stringify(old)===JSON.stringify(snapshot))continue;
      if(snapshot.id===displayedHero&&snapshot.id==='ousia')renderStudio(snapshot);
      const sprite=sprites.find(node=>node.dataset.unit===snapshot.id);
      if(!sprite)continue;
      const unit={...game.getUnit(snapshot.id),...snapshot};
      const article=sprite.closest('.battle-hero');
      if(article&&snapshot.id!=='boss'&&!unit.summon&&article.classList.contains('enthralled')&&unit.side==='ALLY'){
        article.classList.remove('enthralled')
        const after=Array.from($('heroes').children).find(sibling=>{
          const id=sibling.querySelector<HTMLElement>('[data-unit]')?.dataset.unit
          return game.getUnit(id)?.formationIndex>unit.formationIndex
        })
        $('heroes').insertBefore(article,after??null)
        article.querySelector('.hero-slots').replaceChildren()
        if(frame.event.reason==='강제 각성')toast(unit.name+' · 강제 각성')
        article.animate([{opacity:.25,translate:'80px 0'},{opacity:1,translate:'0 0'}],{duration:320})
      }
      if(unit.id==='quixote'){
        const current=sprite.querySelector('img')?.getAttribute('src')
        if(current!==idleSpritePath(unit))sprite.innerHTML=spriteMarkup(unit)
      }
      sprite.classList.toggle('playback-fallen',snapshot.hp<=0);
      if(article?.classList.contains('asleep')&&!isAsleep(snapshot)){
        article.classList.remove('asleep');
        article.querySelector('.sleep-fx')?.remove();
      }
      const vitals=article?.querySelector('.battle-unit-vitals');
      const container=snapshot.id==='boss'?$('bossVitals'):article
      const widths=Array.from(container?.querySelectorAll<HTMLElement>('.unit-health-fill')??[],el=>el.style.width)
      if(vitals)vitals.outerHTML=battleVitals(unit,true);
      if(snapshot.id==='boss')$('bossVitals').innerHTML=battleVitals(unit,true);
      container?.querySelectorAll<HTMLElement>('.unit-health-fill').forEach((el,i)=>{
        if(widths[i]&&widths[i]!==el.style.width)el.animate([{width:widths[i]},{width:el.style.width}],{duration:120})
      })
      if(snapshot.id===displayedHero)renderBattleMana(unit);
      if(unitDialog.open&&inspectedUnit?.id===snapshot.id&&
        old?.keywords.EDEN_CHAIN?.potency!==snapshot.keywords.EDEN_CHAIN?.potency){
        inspectedUnit=unit;
    unitDialog.querySelector<HTMLButtonElement>('[data-report-tab="summons"]').disabled=!(related[unit.id]||(unit.id==='boss'&&abra.active(game)));
    unitDialog.querySelector<HTMLButtonElement>('[data-report-tab="keywords"]').hidden=!!unit.summon;
        const active=unitDialog.querySelector<HTMLElement>('[data-report-tab][aria-pressed="true"]');
        if(active?.dataset.reportTab==='passives')renderUnitReportTab('passives');
      }
    }
    if(previous?.logLength!==frame.logLength)renderCombatLog(frame.logLength);
  }
  function advanceAfterReview():void {
    origins.clear()
    if(reha.active(game))$('battleArena').querySelectorAll<HTMLElement>('[data-unit]').forEach(el=>origins.set(el.dataset.unit,el.getBoundingClientRect()))
    if(game.status==='REVIEW'&&!game.pendingDiscards.length)game.nextTurn();
    const selected=selectedSlot();
    const ready=game.allies.filter((unit:Combatant)=>unit.side==='ALLY'&&unit.slots.length);
    selectedSlotId=selected?.id??(ready.find((unit:Combatant)=>!isAsleep(unit))??ready[0])?.slots[0]?.id??null;
    renderBattle();
  }
  function playbackLayer():HTMLElement {
    const overlay=document.createElement('div');
    overlay.className='battle-playback-layer';
    $('battlePlayback').append(overlay);
    $('battleArena').classList.add('playing-turn');
    return overlay;
  }
  function lockHand():void {
    for(const button of Array.from(document.querySelectorAll<HTMLButtonElement>('#hand button, #heroes [data-slot]'))){
      button.disabled=true;
      button.draggable=false;
    }
  }
  const playbackElements=(battle:any,overlay:HTMLElement,displayedHero:string)=>({
    arena:$('battleArena'),overlay,
    cardType:(type:CardType)=>T[type]||type,
    keywordName:(id:string,source?:string)=>PLAYER_KEYWORDS[id]?.name??(id==='TAUNT'?battle.keywordLabel(id,source):K[id]??id),
    render:(frame:BattlePlaybackFrame)=>renderPlaybackFrame(frame,displayedHero),
    sound:sound.play,
    awaken:(signal:AbortSignal)=>saintUi.awaken(battle.getUnit('lapucelle'),signal),
    sever:saintUi.sever
  });
  // Go: the battle resolves every reservation at once, then the recorded actions are shown in order.
  async function releaseTime():Promise<void> {
    const M=(window as any).Montre,battle=game,owner=battle&&M.frozen(battle);
    if(screen!=='battle'||!owner||playback||timeStop.locked)return;
    if(reducedMotion()){M.go(battle);renderBattle();return;}
    const controller=new AbortController();
    playback=controller;
    const list=[...M.queue(owner)],preview=M.preview(owner);
    const {frames}=battle.capturePlayback(()=>M.go(battle));
    const current=()=>playback===controller&&game===battle&&screen==='battle';
    try{
      if(!await timeStop.release(owner.id,list,preview)||!current())return;
      renderHand(owner,false);
      lockHand();
      const overlay=playbackLayer();
      await playBattleFrames(frames,{...playbackElements(battle,overlay,owner.id),begin:timeStop.begin,finish:timeStop.finish},controller.signal);
      overlay.remove();
    }catch(error){console.error('시간 정지 해제 연출 실패',error);}
    if(!current())return;
    stopPlayback();
    timeStop.resume(()=>{timeStop.reset();renderBattle();});
  }
  function executeWithPlayback():void {
    if(screen!=='battle'||!game||playback||game.status!=='PLANNING'||game.pendingDiscards.length)return;
    if((window as any).Montre.frozen(game))return;
    if(reducedMotion()){
      game.resolveTurn();
      advanceAfterReview();
      return;
    }
    const battle=game;
    const displayedHero=selectedHero().id;
    const controller=new AbortController();
    playback=controller;
    const overlay=playbackLayer();
    $('battleStage').textContent='전투 진행 중';
    $('stageHelp').textContent='행동 및 턴 종료 효과 재생 중';
    for(const id of ['execute','clearSlot','autoAssign','chooseTrainingCard'])$(id).disabled=true;
    $('targetBody').classList.add('hidden');
    lockHand();
    for(const intent of Array.from($('intents').querySelectorAll<HTMLElement>('[data-intent]')))intent.tabIndex=-1;
    hideSlotInfo('ally');hideSlotInfo('enemy');
    const {frames}=battle.capturePlayback(()=>battle.resolveTurn());
    void playBattleFrames(frames,playbackElements(battle,overlay,displayedHero),controller.signal).catch(error=>console.error('전투 연출 재생 실패',error)).finally(()=>{
      overlay.remove();
      if(playback!==controller||game!==battle||screen!=='battle')return;
      stopPlayback();
      advanceAfterReview();
    });
  }
  function renderBattleMana(hero:Combatant):void {
    $('manaDisplay').innerHTML=`<div class="mana-large"><span>마력</span><strong>${hero.mana} <small>/ ${hero.maxMana}</small></strong></div><div class="mana-track"><span style="width:${hero.maxMana?Math.max(0,100*hero.mana/hero.maxMana):0}%"></span></div>`;
  }
  // Keep native trackpad gestures and scroll longer descriptions before moving the hand.
  $('hand').addEventListener('wheel',(e:WheelEvent)=>{
    const hand=$('hand')
    if(e.ctrlKey||e.shiftKey||e.deltaX||!e.deltaY||hand.scrollWidth<=hand.clientWidth)return
    const text=(e.target as Element).closest('.card-effect-text')
    if(text&&(e.deltaY<0?text.scrollTop>0:text.scrollTop+text.clientHeight<text.scrollHeight-1))return
    const step=e.deltaMode===1?16:e.deltaMode===2?hand.clientWidth:1
    e.preventDefault()
    hand.scrollLeft+=e.deltaY*step
  },{passive:false})
  function renderHand(hero:any,planning:boolean):void {
    document.getElementById("hand").style.setProperty('--horse-art', 'url('+new URL(imageFor('ROSINANTE'),document.baseURI).href+')')
    const advice=planning&&game.kw(hero,'ROSINANTE')?hero.advice:null
    if(advice)document.querySelector('[data-intent="'+advice.intent+'"]')?.classList.add('advised')
    renderStudio(hero)
    const hand=$('hand')
    const handLeft=hand.dataset.owner===hero.id?hand.scrollLeft:0
    hand.dataset.owner=hero.id
    $('hand').innerHTML=hero.hand.length?hero.hand.map((original:CardDefinition,index:number)=>{
      const c:CardDefinition=game.effectiveCard(hero,original);
      const used=hero.slots.some((s:any)=>s.cardUid===c.uid);
      const special=c.type==='SPECIAL', cost=game.manaCost(hero,c);
      const power=special?null:game.finalPower(hero,c);
      const ammoError=game.useError(hero,c)||game.ammoAssignmentError(hero,c);
      const recommended=advice&&c.uid===advice.uid
      const hint=ammoError||(recommended?'현명한 조언 · '+advice.target+' · 예상 피해 '+advice.damage:forecast(c))||(c.cast?liveCardDescription(c,false):'');
      const offset=hero.hand.length>1 ? index*2/(hero.hand.length-1)-1 : 0;
      return `<button class="hand-card ${recommended?'advised':''} ${used?'assigned':''} card-type-${c.type.toLowerCase()}" data-card="${esc(c.uid)}" ${hint?`title="${esc(hint)}"`:''} style="--fan-angle:${(offset*4).toFixed(2)}deg;--fan-drop:${(offset*offset*10).toFixed(2)}px" ${!planning||hero.hp<=0||ammoError?'disabled':''} aria-label="${esc(c.name)}, ${special?'':`위력 ${power}, `}마력 ${cost}${ammoError?`, ${esc(ammoError)}`:''}"><div class="card-title">${esc(c.name)}</div>${special ? specialMana(cost) : `<div class="card-power" title="최종 카드 위력">${power}</div><div class="card-mana" title="소모 마력">${cost}</div>`}<div class="card-type-label">${glyph[c.type]} ${cardTypeLabel(c,game.cardHitCount(hero,c))}</div><div class="card-effect-text">${effectDescription(c.id==='union-growing'||c.id==='union-tiny'?`기본 피해 ${c.power}\n${liveCardDescription(c,false)}`:liveCardDescription(c,false),undefined,false,c)}${flavorMarkup(c.flavor)}</div><div class="card-assignment">${ammoError?esc(ammoError):c.generated&&city.key(c)==='rain'?'생성 카드 · 사용 후 소멸':used?'장착됨 · 다른 슬롯으로 이동 가능':c.type==='SPECIAL'?'클릭하면 즉시 사용':'클릭하여 장착'}</div></button>`;
    }).join(''):'<p class="muted">현재 손패가 없습니다.</p>';
    hand.scrollLeft=handLeft;
  }
  // Departed girls keep their place, without a sprite, so the others do not shift.
  const fading=new Map<string,number>();
  const party=()=>game.partyIds.map((id:string)=>game.allies.find((u:Combatant)=>u.id===id)??game.departed.find((u:Combatant)=>u.id===id));
  const sleepFx='<span class="sleep-fx" aria-hidden="true"><i></i><i></i><i></i><b>Z</b><b>z</b><b>z</b></span>';
  const fadeFx='<span class="eternal-fx" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
  const isAsleep=(u:{hp:number;keywords:Record<string,KeywordInstance>})=>u.hp>0&&!!u.keywords.MARIAN_SLEEP;
  function departedMarkup(u:Combatant,index:number,depth:number):string {
    if(!fading.has(u.id))fading.set(u.id,performance.now());
    return `<article class="battle-hero departed" style="order:${index};--unit-depth:${depth};--unit-scale:${[.9,.95,1][depth]};--elapsed:${Math.round(fading.get(u.id)!-performance.now())}ms">
      <div class="hero-slots"></div>
      <button type="button" class="hero-body unit-sprite" data-unit="${esc(u.id)}" aria-haspopup="dialog" aria-label="${esc(u.name)} 전투 정보, 영구 이탈">${spriteMarkup(u)}${fadeFx}<span class="departed-label">영원한 꿈</span></button>
      ${battleVitals(u)}
    </article>`;
  }
  function renderBattle(){
    if($('battleArena').classList.contains('showtime'))cancelShow()
    if(!game)return;
    hideBothSlotInfos();
    if((game.status==='WON'||game.status==='LOST')&&!handledResult){
      handledResult=true;
      sound.play(game.status==='WON'?'win':'lose');
      if(!trainingHeroId&&raidRoute&&game.status==='WON'){
        const previous=raidProgress;
        raidProgress=campaign.recordClear(previous,raidRoute.index,raidRoute.difficulty);
        game.note(`${game.boss.name} ${raidRoute.difficulty}: ${previous===raidProgress?'기존 클리어 기록 유지':'클리어 기록 등록'}`);
        const heroes=originalHeroes.filter(h=>isOwned(h.id)&&!campaign.isHeroUnlocked(previous,h.id));
        if(heroes.length)game.note(`캐릭터 해금 · ${heroes.map(h=>h.name).join(', ')}`);
        for(const [index,boss] of raidBosses.entries())for(const level of raidDifficulties){
          const old=campaign.isUnlocked({...previous,developerUnlock:undefined},index,level);
          if(!old&&campaign.isUnlocked({...raidProgress,developerUnlock:undefined},index,level))
            game.note(`난이도 해금 · ${boss?.name??`보스 ${index+1}`} ${level}`);
        }
        saveRaidProgress();
      }else game.note('난이도 클리어 기록 미등록 · '+(trainingHeroId?'훈련':'패배'));
    }
    $('returnToRaid').classList.toggle('hidden',!!trainingHeroId||(game.status!=='WON'&&game.status!=='LOST'));
    $('chooseTrainingCard').classList.toggle('hidden',!trainingHeroId||game.status!=='PLANNING');
    $('chooseTrainingCard').disabled=!!game.pendingDiscards?.length;
    $('battleArena').classList.toggle('training-room',!!trainingHeroId||raidRoute?.difficulty==='OMEN');
    $('enemyHeading').textContent=trainingHeroId?'훈련 표적':'RAID BOSS';
    const planning=game.status==='PLANNING';
    const selected=selectedSlot();
    $('turnBadge').textContent=`TURN ${game.turn}`;
    $('phaseBadge').textContent=`PHASE ${game.phase}`;
    $('bossVitals').innerHTML=battleVitals(game.boss);
    $('bossSprite').classList.toggle('playback-fallen',game.boss.hp<=0);
    $('bossSprite').classList.toggle('harpy',abra.active(game));
    $('bossSprite').innerHTML=spriteMarkup(game.boss);
    $('bossSprite').setAttribute('aria-label',`${game.boss.name} 전투 정보`);
    hoveredIntent=null;
    const linked=new Map(allSlots().filter((s:any)=>s.targetIntentId).map((s:any)=>[s.targetIntentId,s]));
    renderFrontLines(game.summons,planning,linked);
    // UI-only sort: never mutate intent IDs, linked slot IDs or execution order.
    $('intents').innerHTML=(planning?idleSlot(game.boss):'')+sortSlotsBySpeed(planning?enemyActions(game.boss):[]).map((x:any,i:number)=>{
      const pair:any=linked.get(x.id);
      return `<div class="boss-action-wrap"><span class="hex-speed enemy-hex">${x.speed}</span><div class="intent drop-intent ${pair?'linked':''}" role="button" tabindex="${planning?'0':'-1'}" data-intent="${esc(x.id)}" aria-label="적 슬롯 ${i+1}: ${x.card.enhanced?'강화 ':''}${esc(x.card.name)}${x.card.unclashable?', 합 불가능':''}, ${cardTypeLabel(x.card)}, 속도 ${x.speed}, ${x.card.type==='SPECIAL'?`마력 ${game.manaCost(game.boss,x.card)}`:`위력 ${game.previewPower(game.boss,x.card,pair?game.getUnit(pair.ownerId):game.intentTarget(x))}`}"><span class="action-art">${slotIllustration(x.card)}</span></div></div>`;
    }).join('');
    $('troupe').innerHTML=game.allies.filter(u=>u.side==='ENEMY').map(u=>{
      const slots=(planning?idleSlot(u):'')+sortSlotsBySpeed(planning?enemyActions(u):[]).map((x:any)=>{
        const pair:any=linked.get(x.id),t=pair?game.getUnit(pair.ownerId):game.intentTarget(x)
        const label=x.card.name+' · '+cardTypeLabel(x.card,game.cardHitCount(u,x.card))+' · 위력 '+game.previewPower(u,x.card,t)+' · 속도 '+x.speed+' → '+(t?.name??'')
        return '<div class="boss-action-wrap"><span class="hex-speed enemy-hex">'+x.speed+'</span><button class="intent drop-intent '+(pair?'linked':'')+'" data-intent="'+esc(x.id)+'" aria-label="'+esc(label)+'"><span class="action-art">'+slotIllustration(x.card)+'</span></button></div>'
      }).join('')
      return '<article class="battle-hero enthralled'+(u.saint?' saint':'')+'" style="order:'+u.formationIndex+'"><div class="hero-slots">'+slots+'</div><button class="hero-body unit-sprite" data-unit="'+u.id+'" aria-label="'+esc(u.name)+' 전투 정보">'+spriteMarkup(u)+'</button>'+battleVitals(u)+'</article>'
    }).join('')
    $('heroes').innerHTML=party().map((u:Combatant,index:number)=>{
      if(u.side==='ENEMY')return '';
      const depth=[2,0,1][index%3],sleeping=isAsleep(u);
      if(u.gone)return departedMarkup(u,index,depth);
      return `<article class="battle-hero ${u.saint?'saint':''} ${selected?.ownerId===u.id?'selected':''} ${u.hp<=0?'fallen':''} ${sleeping?'asleep':''}" style="order:${index};--unit-depth:${depth};--unit-scale:${[.9,.95,1][depth]}">
      <div class="hero-slots">${sortSlotsBySpeed(planning?u.slots:[]).map((s:any,i:number)=>{
        const c=game.cardForSlot(s),intent=game.allIntents().find((it:any)=>it.id===s.targetIntentId);
        return `<div class="ally-action-wrap"><span class="hex-speed ally-hex">${s.speed}</span><button type="button" class="slot ${selectedSlotId===s.id?'selected':''} ${c?'equipped':'empty'}" data-slot="${esc(s.id)}" draggable="${planning&&!!c}" ${!planning?'disabled':''} aria-label="${esc(u.name)} 슬롯 ${i+1}, 속도 ${s.speed}${sleeping?', 수면으로 사용 불가':''}${c?`, ${esc(c.name)}, ${cardTypeLabel(c,game.cardHitCount(u,c))}, 위력 ${game.previewPower(u,c,intent?game.intentOwner(intent):game.getUnit(s.targetId??"boss"),intent)}`:', 카드 미장착'}${intent?', 합 연결됨':''}" title="${sleeping?'수면 상태에서는 사용할 수 없습니다.':c?'적 슬롯에 드래그해 합 교체 또는 일방 공격':'클릭하여 손패 표시'}"><span class="action-art">${c?slotIllustration(c):'<span class="action-art-empty" aria-hidden="true">＋</span>'}</span></button></div>`;
      }).join('')}</div>
      <button type="button" class="hero-body unit-sprite" data-unit="${esc(u.id)}" aria-haspopup="dialog" aria-label="${esc(u.name)} 전투 정보">${spriteMarkup(u)}${sleeping?sleepFx:''}</button>
      ${battleVitals(u)}
    </article>`;
    }).join('');
    const hero=selectedHero();
    renderBattleMana(hero);
    renderHand(hero,planning);
    $('battleStage').textContent=planning?'행동 지정 단계':game.status==='REVIEW'?'턴 전투 결과':game.status==='WON'?'레이드 성공!':'레이드 실패';
    if(trainingHeroId){
      const stage=planning?'행동 지정 단계':game.status==='REVIEW'?'턴 결과':'훈련 종료';
      $('battleStage').textContent=`훈련 · ${hero.name} · ${stage}`;
    }
    $('stageHelp').textContent=planning&&abra.active(game)?'아군 슬롯에 카드를 장착한 뒤 적 슬롯으로 드래그하세요. 합 없이 슬롯 공격은 Shift + 클릭':planning?'① 아군 슬롯 선택 → ② 일반 카드 장착 또는 특수 카드 즉시 발동 → ③ 적 슬롯으로 드래그해 합 연결':game.status==='REVIEW'?'효과 처리가 끝나면 다음 턴이 시작됩니다.':trainingHeroId?'다시 시작하거나 마법 소녀 화면으로 돌아갈 수 있습니다.':'편성 화면에서 새 전투를 시작할 수 있습니다.';
    $('execute').classList.toggle('hidden',!planning);$('execute').disabled=!!game.pendingDiscards?.length;
    $('clearSlot').disabled=!planning||!selected?.cardUid;
    $('autoAssign').disabled=!planning||!!game.pendingDiscards?.length;
    $('targetBody').classList.toggle('hidden',!planning);
    renderCombatLog(game.log.length);
    if(game.boss.curtain){$('battleStage').textContent='커튼콜 · 패배';$('stageHelp').textContent='커튼콜 · '+reha.C.curtain.flavor;}
    if(game.boss.show?.length)void stageShow(game,game.boss.show.splice(0));
    renderDiscardChoice();
    timeStop.sync();
    void saintUi.notice(game.getUnit('lapucelle'));
    for(const side of ['ally','enemy'] as const)hideSlotInfo(side);
    const focused=document.activeElement as HTMLElement;
    if(focused?.matches?.('[data-slot],[data-intent]'))showSlotInfo(focused);
    scheduleBattleConnections();
  }
  function renderDiscardChoice():void {
    const panel=$('discardChoicePanel');
    const req=game?.pendingDiscards?.[0];
    if(!req){panel.classList.add('hidden');return;}
    const owner=game.getUnit(req.ownerId);
    $('discardChoiceTitle').textContent=`${owner.name}: 버릴 카드 ${req.remaining}장 선택`;
    $('discardChoiceList').innerHTML=owner.hand.filter((c:any)=>!owner.slots.some((slot:any)=>slot.cardUid===c.uid))
      .map((c:any)=>`<button class="ghost" data-discard-uid="${esc(c.uid)}">${esc(c.name)} (${esc(T[c.type]||c.type)})</button>`).join('');
    panel.classList.remove('hidden');
  }
  $('discardChoiceList').addEventListener('click',ev=>{
    const el=(ev.target as HTMLElement).closest<HTMLElement>('[data-discard-uid]');
    if(!el)return;
    const req=game.pendingDiscards[0];
    if(!req)return;
    const result=game.chooseDiscard(req.ownerId,el.dataset.discardUid);
    if(!result.ok)toast(result.reason);
    advanceAfterReview();
  });
  document.addEventListener('click',ev=>{
    const target=ev.target as HTMLElement;
    if(['home','collection','raid','codex'].includes(screen))return;
    if(screen==='formation'){
      const member=target.closest<HTMLElement>('[data-member]');
      if(member){formationFocus=member.dataset.member!;renderFormation();memberButton(formationFocus)?.focus();return;}
      const pick=target.closest<HTMLElement>('[data-party]');
      if(pick){
        if(fixedParty())return;
        const id=pick.dataset.party!;
        if(partyIds.includes(id)){
          if(partyIds.length===1)return toast('출전 캐릭터는 최소 1명이 필요합니다.');
          partyIds=partyIds.filter(member=>member!==id);
        }else{
          const partyError=partySizeError(partyIds.length+1,formationLimit());
          if(partyError)return toast(partyError);
          if(!canDeploy(id))return;
          partyIds.push(id);
          formationFocus=id;
        }
        renderFormation();
        $('partyPicker').querySelector<HTMLElement>(`[data-party="${id}"]`)?.focus({preventScroll:true});
        return;
      }
      return;
    }
    const sprite=target.closest<HTMLButtonElement>('.unit-sprite[data-unit]');
    if(sprite){
      const unit=game.departed.find((u:Combatant)=>u.id===sprite.dataset.unit)??game.getUnit(sprite.dataset.unit);
      const snapshot=playbackFrame?.units.find(item=>item.id===unit?.id);
      if(unit)showUnitDetail(snapshot?{...unit,...snapshot}:unit,sprite);
      return;
    }
    if(playback||timeStop.locked||game.status!=='PLANNING')return;
    const slotEl=target.closest<HTMLElement>('[data-slot]');
    if(slotEl?.hasAttribute('data-auto'))return;
    if(slotEl){selectedSlotId=slotEl.dataset.slot!;renderBattle();return;}
    const cardEl=target.closest<HTMLElement>('[data-card]');
    if(cardEl){
      if(!selectedSlotId)return toast('먼저 아군 행동 슬롯을 선택해 주세요.');
      const owner=selectedHero();
      const card=owner.hand.find((c:any)=>c.uid===cardEl.dataset.card);
      if(card?.type==='SPECIAL'){
        if(city.key(card)==='repaint')showSpecialTargets(owner.id,card.uid)
        else if((card.specialTarget??'SELF')==='SELF')useSpecial(owner.id,card.uid,owner.id);
        else showSpecialTargets(owner.id,card.uid);
        return;
      }
      const result=game.assignCard(selectedSlotId,cardEl.dataset.card);
      if(!result.ok)toast(result.reason);
      renderBattle();return;
    }
    // Mouse/touch fallback: choose an enemy intent by click after slot selection.
    const intentEl=target.closest<HTMLElement>('[data-intent]');
    if(intentEl&&ev.shiftKey&&selectedSlotId&&game.aimAtSlot(selectedSlotId,intentEl.dataset.intent!)){
      toast('합 없이 해당 슬롯을 공격합니다.');renderBattle();return;
    }
    const idle=target.closest<HTMLElement>('[data-idle]');
    if(idle){connectToIdle(selectedSlotId,idle.dataset.idle!);return;}
    if(intentEl){connectToIntent(selectedSlotId,intentEl.dataset.intent!);return;}
  });
  function useSpecial(ownerId:string,cardUid:string,targetId:string){
    if(playback||timeStop.locked)return;
    const result=game.playSpecial(ownerId,cardUid,targetId);
    if(!result.ok)toast(result.reason);else if(!(window as any).Montre.frozen(game))toast('특수 카드가 즉시 발동했습니다.');
    pendingSpecial=null;
    $('specialTargetPanel').classList.add('hidden');
    // Redrawing would restart the animations that time stop is about to hold.
    if((window as any).Montre.frozen(game)){hideBothSlotInfos();renderHand(game.getUnit(ownerId),false);void timeStop.enter(ownerId);return;}
    renderBattle();
  }
  function showSpecialTargets(ownerId:string,cardUid:string){
    const owner=game.getUnit(ownerId);
    const card=owner.hand.find((c:any)=>c.uid===cardUid);
    if(!card)return;
    pendingSpecial={ownerId,cardUid};
    const choices=game.units().filter((unit:Combatant)=>game.validTarget(owner,card,unit));
    $('specialTargetTitle').textContent=`[${card.name}] 효과 대상 선택`;
    $('specialTargetChoices').innerHTML=choices.map((u:any)=>`<button type="button" class="ghost special-target-choice" data-special-target="${esc(u.id)}">${esc(u.symbol||'◈')} ${esc(u.name)} (${u.hp}/${u.maxHp} HP)</button>`).join('');
    if(city.key(card)==='repaint'){
      $('specialTargetTitle').textContent='덧칠하기 · 교체할 물감 선택'
      $('specialTargetChoices').innerHTML=city.colors.map((k,i)=>'<button class="ghost special-target-choice" data-special-target="'+k+'" '+(city.choices(owner).includes(k)?'':'disabled')+'>'+paintIcon(i)+names[i]+' '+amount(owner,i)+'/10</button>').join('')
    }
    $('specialTargetPanel').classList.remove('hidden');
  }
  $('specialTargetPanel').addEventListener('click',ev=>{
    const el=(ev.target as HTMLElement).closest<HTMLElement>('[data-special-target]');
    if(!el||!pendingSpecial)return;
    useSpecial(pendingSpecial.ownerId,pendingSpecial.cardUid,el.dataset.specialTarget!);
  });
  $('cancelSpecialTarget').addEventListener('click',()=>{pendingSpecial=null;$('specialTargetPanel').classList.add('hidden');});
  function connectToIdle(slotId:string|null,unitId:string){
    if(!slotId)return toast('먼저 아군 행동 슬롯을 선택해 주세요.');
    hideBothSlotInfos();
    if(game.targetUnit(slotId,unitId)){selectedSlotId=slotId;toast('행동이 없는 대상에게 일방 공격을 지정했습니다.');}
    else toast('공격 카드를 장착했는지, 마력이 충분한지 확인해 주세요.');
    renderBattle();
  }
  function connectToIntent(slotId:string|null,intentId:string){
    if(!slotId)return toast('먼저 아군 행동 슬롯을 선택해 주세요.');
    const res=game.manualTarget(slotId,intentId);
    hideBothSlotInfos();
    if(!res.ok)toast(res.reason);else {selectedSlotId=slotId;toast(res.clash?'적 행동 슬롯에 합을 연결했습니다.':'해당 슬롯에 일방 공격을 지정했습니다.');}
    renderBattle();
  }
  document.addEventListener('keydown', ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent]');
    if(intent && screen==='battle' && game.status==='PLANNING' && (ev.key==='Enter'||ev.key===' ')){
      ev.preventDefault();connectToIntent(selectedSlotId,intent.dataset.intent!);
    }
  });
  const arenaEl=$('battleArena');
  arenaEl.addEventListener('pointerover',ev=>{
    const card=(ev.target as HTMLElement).closest<HTMLElement>('[data-slot],[data-intent]');
    if(!card||card.contains(ev.relatedTarget as Node))return;
    showSlotInfo(card);
    if(card.dataset.intent){hoveredIntent=card;scheduleBattleConnections();}
  });
  arenaEl.addEventListener('pointerout',ev=>{
    const card=(ev.target as HTMLElement).closest<HTMLElement>('[data-slot],[data-intent]');
    if(!card || card.contains(ev.relatedTarget as Node))return;
    if(hoveredIntent===card){hoveredIntent=null;scheduleBattleConnections();}
    hideBothSlotInfos();
  });
  arenaEl.addEventListener('focusin',ev=>{
    const card=(ev.target as HTMLElement).closest<HTMLElement>('[data-slot],[data-intent]');
    if(card)showSlotInfo(card);
  });
  arenaEl.addEventListener('focusout',ev=>{
    const card=(ev.target as HTMLElement).closest<HTMLElement>('[data-slot],[data-intent]');
    if(card)hideBothSlotInfos();
  });
  // Native drag & drop of an equipped allied action slot onto a boss action slot.
  document.addEventListener('dragstart',ev=>{
    const slot=(ev.target as HTMLElement).closest<HTMLElement>('[data-slot]');
    if(screen!=='battle'||game.status!=='PLANNING'||!slot)return;
    const battleSlot=allSlots().find((s:any)=>s.id===slot.dataset.slot);
    if(!battleSlot?.cardUid||battleSlot.autoCard){ev.preventDefault();return;}
    dragSlotId=battleSlot.id;
    ev.dataTransfer?.setData('text/plain',battleSlot.id);
    if(ev.dataTransfer)ev.dataTransfer.effectAllowed='link';
    slot.classList.add('dragging');
  });
  document.addEventListener('dragover',ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent],[data-idle]');
    if(screen==='battle'&&game.status==='PLANNING'&&intent){ev.preventDefault();if(ev.dataTransfer)ev.dataTransfer.dropEffect='link';intent.classList.add('drag-over');}
  });
  document.addEventListener('dragleave',ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent],[data-idle]');
    if(intent&&!intent.contains(ev.relatedTarget as Node))intent.classList.remove('drag-over');
  });
  document.addEventListener('drop',ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent],[data-idle]');
    if(!intent||screen!=='battle'||game.status!=='PLANNING')return;
    ev.preventDefault();const slotId=ev.dataTransfer?.getData('text/plain')||dragSlotId;
    document.querySelectorAll('.drag-over,.dragging').forEach(el=>el.classList.remove('drag-over','dragging'));
    if(!dragSlotId||slotId!==dragSlotId)return;
    dragSlotId=null;
    if(intent.dataset.idle)connectToIdle(slotId,intent.dataset.idle);else connectToIntent(slotId,intent.dataset.intent!);
  });
  document.addEventListener('dragend',()=>{dragSlotId=null;document.querySelectorAll('.drag-over,.dragging').forEach(el=>el.classList.remove('drag-over','dragging'));});
  window.addEventListener('resize',()=>{
    scheduleBattleConnections();
    timeStop.marks();
    for(const panel of [$('allySkillInfo'),$('enemySkillInfo')]){
      if(panel.classList.contains('visible'))scrollSkillEffects(panel);
    }
  });
  window.addEventListener('scroll',scheduleBattleConnections,{passive:true});
  if(typeof ResizeObserver!=='undefined'){new ResizeObserver(()=>{scheduleBattleConnections();timeStop.marks();}).observe($('battleArena'));}
  $('openCollection').addEventListener('click',()=>showScreen('collection'));
  $('openFormation').addEventListener('click',()=>showScreen('raid'));
  $('formationToRaid').addEventListener('click',()=>showScreen('raid'));
  $('raidToHome').addEventListener('click',()=>showScreen('home'));
  $('homeSwap').addEventListener('click',()=>renderHome(true));
  $('raidDial').innerHTML=raidDialMarkup();
  // Pointer events make the same gesture work with a mouse and by touch. A press without movement stays a click.
  let memberDrag:{id:string;pointer:number;x:number;moving:boolean;over:string}|null=null;
  const endMemberDrag=()=>{
    memberDrag=null;
    for(const el of Array.from($('partyOrder').querySelectorAll<HTMLElement>('.line-unit'))){el.classList.remove('dragging','over');el.style.translate='';}
  };
  $('partyOrder').addEventListener('pointerdown',ev=>{
    const unit=(ev.target as HTMLElement).closest<HTMLElement>('[data-member]');
    if(unit&&ev.button===0&&ev.isPrimary)memberDrag={id:unit.dataset.member!,pointer:ev.pointerId,x:ev.clientX,moving:false,over:''};
  });
  $('partyOrder').addEventListener('pointermove',ev=>{
    if(memberDrag?.pointer!==ev.pointerId)return;
    const shift=ev.clientX-memberDrag.x;
    const unit=memberButton(memberDrag.id);
    if(!unit)return endMemberDrag();
    if(!memberDrag.moving){
      if(Math.abs(shift)<8)return;
      memberDrag.moving=true;
      $('partyOrder').setPointerCapture(ev.pointerId);
      unit.classList.add('dragging');
    }
    unit.style.translate=`${shift}px`;
    memberDrag.over='';
    for(const el of Array.from($('partyOrder').querySelectorAll<HTMLElement>('[data-member]'))){
      const box=el.getBoundingClientRect();
      const hit=el!==unit&&ev.clientX>=box.left&&ev.clientX<=box.right;
      el.classList.toggle('over',hit);
      if(hit)memberDrag.over=el.dataset.member!;
    }
  });
  $('partyOrder').addEventListener('pointerup',ev=>{
    if(memberDrag?.pointer!==ev.pointerId)return;
    const {id,moving,over}=memberDrag;
    endMemberDrag();
    if(!moving||!over)return;
    moveMember(id,partyIds.indexOf(over));
    sound.play('card');
  });
  $('partyOrder').addEventListener('pointercancel',endMemberDrag);
  $('partyOrder').addEventListener('keydown',ev=>{
    const unit=(ev.target as HTMLElement).closest<HTMLElement>('[data-member]');
    const step=ev.key==='ArrowLeft'?-1:ev.key==='ArrowRight'?1:0;
    if(!unit||!step)return;
    ev.preventDefault();
    const id=unit.dataset.member!;
    moveMember(id,partyIds.indexOf(id)+step);
    memberButton(id)?.focus();
  });
  window.addEventListener('resize',paintCity);
  $('returnToRaid').addEventListener('click',()=>showScreen('raid'));
  $('chooseRaid').addEventListener('click',()=>{
    if(!campaign.isUnlocked(visibleRaidProgress(),bossIndex,difficulty)||
      !raidBosses[bossIndex]?.encounters[difficulty])return;
    const previousFixed=fixedParty();
    const nextFixed=raidBosses[bossIndex].encounters[difficulty].fixedParty;
    if(nextFixed)partyIds=[...nextFixed];
    else if(previousFixed||!partyIds.some(canDeploy))partyIds=originalHeroes.filter(hero=>canDeploy(hero.id)).slice(0,campaign.partyLimit(bossIndex,difficulty)).map(hero=>hero.id);
    raidRoute={index:bossIndex,difficulty};
    showScreen('formation');
  });
  $('raidBosses').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-raid-boss]');
    if(!button)return;
    bossIndex=Number(button.dataset.raidBoss);
    const progress=visibleRaidProgress();
    difficulty=raidDifficulties.find(level=>campaign.isUnlocked(progress,bossIndex,level)&&!campaign.isCleared(progress,bossIndex,level))??'OMEN';
    renderRaidSelection();
    $('raidBosses').querySelector<HTMLElement>(`[data-raid-boss="${bossIndex}"]`)?.focus();
  });
  $('raidDifficulties').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-difficulty]');
    if(!button)return;
    difficulty=button.dataset.difficulty as RaidDifficulty;
    renderRaidSelection();
    $('raidDifficulties').querySelector<HTMLElement>(`[data-difficulty="${difficulty}"]`)?.focus();
  });
  $('openCodex').addEventListener('click',()=>showScreen('codex'));
  $('codexBack').addEventListener('click',()=>showScreen('home'));
  $('codexDifficulties').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-codex-difficulty]');
    if(!button)return;
    codexDifficulty=button.dataset.codexDifficulty as RaidDifficulty;
    renderCodex();
    $('codexDifficulties').querySelector<HTMLElement>(`[data-codex-difficulty="${codexDifficulty}"]`)?.focus();
  });
  $('codexGrid').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-codex-boss]');
    if(!button)return;
    codexBoss=Number(button.dataset.codexBoss);
    renderCodex();
    $('codexGrid').querySelector<HTMLElement>(`[data-codex-boss="${codexBoss}"]`)?.focus();
  });
  $('codexDetail').addEventListener('click',ev=>{
    const tab=(ev.target as HTMLElement).closest<HTMLElement>('[data-collection-tab]');
    if(tab)renderCodexTab(tab.dataset.collectionTab!);
  });
  $('collectionGrid').addEventListener('click',ev=>{
    const target=ev.target as HTMLElement,tile=target.closest<HTMLElement>('[data-detail]');
    if(target.closest('#clearFilters')){clearCollectionFilters();renderCollectionList();$('characterSearch').focus();return;}
    if(!tile)return;
    collectionHeroId=tile.dataset.detail!;
    collectionCardId='';
    $('collectionGrid').querySelectorAll<HTMLElement>('[data-detail]').forEach(el=>el.setAttribute('aria-pressed',String(el===tile)));
    renderCollectionHero();
  });
  $('collectionDetail').addEventListener('click',ev=>{
    const target=ev.target as HTMLElement;
    const tab=target.closest<HTMLElement>('[data-collection-tab]'),card=target.closest<HTMLElement>('[data-deck-card]');
    if(tab)renderCollectionTab(tab.dataset.collectionTab!);
    if(card)showCollectionCard(card.dataset.deckCard!);
  });
  $('collectionBack').addEventListener('click',()=>showScreen('home'));
  $('toHome').addEventListener('click',()=>showScreen('home'));
  $('autoAssign').addEventListener('click',()=>{if(!playback&&game?.autoAssign())renderBattle();});
  $('devUnlockRaids').addEventListener('click',()=>{
    raidProgress={...raidProgress,developerUnlock:true};
    saveRaidProgress();
    toast('모든 보스와 난이도를 개발용으로 개방했습니다.');
    if(screen==='raid')renderRaidSelection();
    if(screen==='home'){const next=omenProgress().list.find(boss=>!boss.cleared);if(next)$('homeNextLevel').textContent='OMEN';}
  });
  $('homeSettings').addEventListener('click',()=>$('settingsPanel').classList.remove('hidden'));
  $('closeSettings').addEventListener('click',()=>$('settingsPanel').classList.add('hidden'));
  $('animationsToggle').addEventListener('change',ev=>document.documentElement.classList.toggle('reduced-motion',!(ev.target as HTMLInputElement).checked));
  function applySound(next:SoundSettings):void {
    soundSettings=next;
    sound.configure(next);
    const percent=Math.round(next.volume*100);
    ($('soundToggle') as unknown as HTMLInputElement).checked=next.enabled;
    ($('soundVolume') as unknown as HTMLInputElement).value=String(percent);
    $('soundVolume').disabled=!next.enabled;
    $('soundVolumeValue').textContent=percent+'%';
  }
  function saveSound(next:SoundSettings):void {
    applySound(next);
    try { localStorage.setItem(SOUND_SAVE,JSON.stringify(next)); } catch {}
  }
  applySound(soundSettings);
  $('soundToggle').addEventListener('change',ev=>{saveSound({...soundSettings,enabled:(ev.target as HTMLInputElement).checked});sound.play('click');});
  $('soundVolume').addEventListener('input',ev=>saveSound({...soundSettings,volume:Number((ev.target as HTMLInputElement).value)/100}));
  $('soundVolume').addEventListener('change',()=>sound.play('hit'));
  for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>sound.unlock(),true);
  document.addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest?.('button');
    if(button)sound.play(button.matches('[data-card]')?'card':'click');
  },true);
  document.addEventListener('drop',()=>sound.play('card'),true);
  $('settingsPanel').addEventListener('click',ev=>{if(ev.target===$('settingsPanel'))$('settingsPanel').classList.add('hidden');});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!resetGameDataDialog.open)$('settingsPanel').classList.add('hidden');});
  const keywordList=Array.from(new Set(originalHeroes.flatMap((h:any)=>abilityKeywords(h)))).sort();
  $('keywordFilter').innerHTML='<option value="all">모든 키워드</option>'+keywordList.map(k=>`<option value="${esc(k)}">${esc(K[k]||k)}</option>`).join('');
  for(const id of ['characterSearch','keywordFilter'])$(id).addEventListener('input',renderCollectionList);
  $('ownershipFilter').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-owned]');
    if(!button)return;
    collectionOwned=button.dataset.owned!;
    renderCollectionList();
  });
  function clearCollectionFilters():void {
    ($('characterSearch') as HTMLInputElement).value='';
    ($('keywordFilter') as HTMLSelectElement).value='all';
    collectionOwned='all';
  }
  $('applyParty').addEventListener('click',beginBattle);
  $('backToParty').addEventListener('click',()=>showScreen(trainingHeroId?'collection':'formation'));
  const restartDialog=$('restartDialog') as unknown as HTMLDialogElement;
  $('reset').addEventListener('click',()=>{
    if(screen!=='battle'||!game||restartDialog.open)return;
    $('restartMessage').textContent=trainingHeroId?'현재 훈련을 초기화하고 같은 캐릭터로 시작합니다.':'현재 전투를 초기화하고 같은 편성으로 시작합니다.';
    restartDialog.showModal();
  });
  $('cancelRestart').addEventListener('click',()=>restartDialog.close());
  $('confirmRestart').addEventListener('click',()=>{
    if(!restartDialog.open)return;
    restartDialog.close();
    if(trainingHeroId)startBattle(game.partyIds,game.partyIds.length,TRAINING_ENCOUNTER);
    else beginBattle();
  });

  const trainingCardDialog=$('trainingCardDialog') as unknown as HTMLDialogElement;
  const resetGameDataDialog=$('resetGameDataDialog') as unknown as HTMLDialogElement;
  const resetError=$('resetGameDataError');
  $('resetGameData').addEventListener('click',()=>{
    if(resetGameDataDialog.open)return;
    resetError.classList.add('hidden');
    resetGameDataDialog.showModal();
  });
  $('cancelGameDataReset').addEventListener('click',()=>resetGameDataDialog.close());
  $('confirmGameDataReset').addEventListener('click',()=>{
    const confirm=$('confirmGameDataReset');
    if(!resetGameDataDialog.open||confirm.disabled)return;
    confirm.disabled=true;
    try {
      localStorage.removeItem(RAID_SAVE);
      localStorage.removeItem(SOUND_SAVE);
    } catch {
      resetError.textContent='브라우저에 저장된 게임 데이터를 삭제하지 못했습니다.';
      resetError.classList.remove('hidden');
      confirm.disabled=false;
      return;
    }
    resetGameDataDialog.close();
    for(const dialog of [restartDialog,trainingCardDialog])if(dialog.open)dialog.close();
    closeKeywordPopover();
    codexDifficulty='OMEN';codexBoss=0;codexTab='passives';
    collectionHeroId='';collectionTab='deck';
    $('settingsPanel').classList.add('hidden');
    clearTimeout(revealTimer);
    revealTimer=undefined;
    raidAnnouncement='';
    clearTimeout(toastTimeout);
    $('toast').classList.add('hidden');
    raidProgress=campaign.readProgress(null);
    bossIndex=0;
    difficulty='OMEN';
    raidRoute=null;
    partyIds=[];
    handledResult=false;
    dragSlotId=null;
    selectedSlotId=null;
    trainingHeroId=null;
    ($('animationsToggle') as HTMLInputElement).checked=true;
    applySound({...defaultSound});
    document.documentElement.classList.remove('reduced-motion');
    clearCollectionFilters();
    showScreen('home');
    game=null;
    $('combatLog').replaceChildren();
    confirm.disabled=false;
    $('homeSettings').focus();
  });
  $('collectionPlate').addEventListener('click',ev=>{
    const kind=(ev.target as HTMLElement).closest<HTMLButtonElement>('[data-train]')?.dataset.train;
    if(!kind)return;
    const party=kind==='duo'?['skadi','reaper']:kind==='trio'?['quixote','pavel','ousia']:[kind];
    if(!party.every(id=>canTrain(id)&&originalHeroes.find(hero=>hero.id===id)?.deck.length))return;
    trainingHeroId=party[0];
    startBattle(party,party.length,TRAINING_ENCOUNTER);
  });
  $('chooseTrainingCard').addEventListener('click',()=>{
    if(playback||!trainingHeroId||game.status!=='PLANNING'||game.pendingDiscards.length)return;
    const hero=selectedHero();
    const deck=originalHeroes.find(unit=>unit.id===hero.id)!.deck.map(card=>
      card.id==='skadi-close'?[...hero.deck,...hero.hand,...hero.discard].find(c=>['skadi-close','skadi-long','skadi-pierce'].includes(c.id))??card:card);
    const cards=new Map(deck.map(card=>[card.id,card]));
    $('trainingCardList').innerHTML=[...cards.values()].map(card=>{
      const inHand=hero.hand.some((item:CardDefinition)=>item.id===card.id);
      return `<button type="button" class="ghost" data-training-card="${esc(card.id)}" ${inHand?'disabled':''}>${esc(card.name)}${inHand?' · 손패에 있음':''}</button>`;
    }).join('');
    $('trainingCardStatus').textContent='카드를 선택해 손패로 가져옵니다.';
    trainingCardDialog.showModal();
  });
  $('cancelTrainingCard').addEventListener('click',()=>trainingCardDialog.close());
  $('trainingCardList').addEventListener('click',ev=>{
    const button=(ev.target as HTMLElement).closest<HTMLButtonElement>('[data-training-card]');
    if(!trainingCardDialog.open||!button)return;
    const result=game.drawTrainingCard(button.dataset.trainingCard,selectedHero().id);
    if(!result.ok){$('trainingCardStatus').textContent=result.reason;return;}
    trainingCardDialog.close();
    renderBattle();
  });
  $('clearSlot').addEventListener('click',()=>{if(!playback&&selectedSlotId){game.unassign(selectedSlotId);renderBattle();}});
  $('targetBody').addEventListener('click',()=>{if(!playback&&selectedSlotId){game.unlink(selectedSlotId);renderBattle();toast('합 연결을 해제했습니다.');}});
  $('execute').addEventListener('click',executeWithPlayback);
  $('copyLog').addEventListener('click',()=>{const value=game.fullLog();if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(()=>toast('전투 기록을 복사했습니다.')).catch(()=>toast('복사에 실패했습니다.'));else toast('클립보드를 지원하지 않습니다.');});
  showScreen('home');
})();
