import { playBattleFrames } from './battle-playback';
import { keywordCatalog, keywordMatches } from './keywords';
import { bundledIdleSprites } from './idle-sprites';

(() => {
  'use strict';
  const { RaidBattle, TRAINING_ENCOUNTER, HEROES, PASSIVES, K, T, isAttack, PLAYER_KEYWORDS, CAST_TRIGGERS, COUNTED_KEYWORDS, actionSlotCounts, partySizeError, passiveList, sortSlotsBySpeed } = (window as any).RaidEngine;
  let game: any = null;
  let selectedSlotId: string | null = null;
  type Screen = 'home'|'collection'|'raid'|'formation'|'battle';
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
  let audioContext:AudioContext|undefined;
  let raidAnnouncement='';
  const originalHeroes=HEROES as PlayableHero[];
  const collectionRoster=originalHeroes;
  const isOwned=(id:string)=>campaign.isHeroUnlocked(raidProgress,id);
  const canTrain=(id:string)=>isOwned(id)||(['ts','skadi','reaper'].includes(id)&&raidProgress.developerUnlock===true);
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
  function selectedHero():any{const s=selectedSlot();return s?game.getUnit(s.ownerId):game.allies.find((u:any)=>u.hp>0)||game.allies[0];}
  function statuses(u:Combatant, includePending=true, snapshot=false):string {
    const keywords:Record<string,KeywordInstance>=snapshot?u.keywords:game.displayKeywords(u);
    const items=Object.entries(keywords).map(([id,v])=>{
      const resource=PLAYER_KEYWORDS[id]??game.bossResource(game.getUnit(u.id),id);
      const label=game.keywordLabel(id);
      return `<span class="keyword" title="${esc(resource?[resource.tooltip,resource.flavor].filter(Boolean).join('\n\n'):countedKeywords.has(id)?'키워드 위력과 횟수':'키워드 수치')}">${esc(label)} ${id==='YVONNE_SEED'?`${v.potency}/5`:PLAYER_KEYWORDS[id]&&id.startsWith('YVONNE_')?'':v.potency}${!countedKeywords.has(id)||v.count==null?'':` · ${v.count}회`}${v.inactive?' · 봉인':''}</span>`;
    });
    if(includePending)for(const p of u.pending){
      const values=[p.potency===undefined?'':String(p.potency),p.count===undefined?'':`${p.count}회`].filter(Boolean);
      if(p.id==='TAUNT')values.push(game.getUnit(p.sourceId)?.name||'부여자 없음');
      items.push(`<span class="keyword pending">${esc(game.keywordLabel(p.id))} ${values.length?esc(values.join(' · '))+' ':''}예약</span>`);
    }
    if(u.counter?.remaining>0)items.push('<span class="keyword">반격 대기</span>');
    return items.join('')||'<span class="muted small">상태이상 없음</span>';
  }

  function battleVitals(unit:Combatant,snapshot=false):string {
    const hp=Math.max(0,Math.min(unit.hp,unit.maxHp));
    const percent=unit.maxHp>0?hp/unit.maxHp*100:0;
    return `<div class="battle-unit-vitals">
      <div class="unit-health-bar" role="meter" aria-label="${esc(unit.name)} 체력" aria-valuemin="0" aria-valuenow="${hp}" aria-valuemax="${unit.maxHp}">
        <span class="unit-health-fill" style="width:${percent}%"></span><span class="unit-health-value" aria-hidden="true">${hp}/${unit.maxHp}</span>
      </div>
      <div class="unit-keywords" aria-label="${esc(unit.name)} 현재 키워드">${statuses(unit,false,snapshot)}</div>
    </div>`;
  }

  const flavorMarkup=(flavor?:string)=>flavor?.trim()?`<p class="flavor-text">${esc(flavor)}</p>`:'';
  function effectDescription(description?:string, fallback='추가 효과 없음', linkKeywords=false):string {
    const render=linkKeywords?linkReportKeywords:esc;
    const lines=(description?.trim()||fallback)
      .split(/\r?\n|[ \t]+(?=\[[^\]\n]+\])/)
      .map(line=>line.trim()).filter(Boolean);
    return `<div class="effect-copy">${lines.map(line=>{
      const trigger=line.match(/^(\[[^\]]+\])\s*(.+)$/);
      return trigger
        ?`<p class="effect-line"><strong class="effect-trigger">${render(trigger[1])}</strong> ${render(trigger[2])}</p>`
        :`<p class="effect-line">${render(line)}</p>`;
    }).join('')}</div>`;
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
      const cost=!owner.summon&&(allyId||special)?`<span>마력 ${game.manaCost(owner,card,linkedIntent)}</span>`:'';
      const type=cardTypeLabel(card,game.cardHitCount(owner,card));
      const link=pair?' · 합 연결됨':'';
      const targetName=(intent||slot?.targetId||slot?.autoCard)&&isAttack(card.type)?opponent?.name:null;
      const area=card.type==='AREA_ATTACK';
      const targetLabel=targetName?`${area?'합 대상':'공격 대상'}: ${esc(targetName)}`:'';
      const areaLabel=area?`피해 범위: ${allyId?'모든 적군':'모든 아군'}`:'';
      const targetInfo=[targetLabel,areaLabel].filter(Boolean).join(' · ');
      panel.innerHTML=`<div class="skill-info-label">${allyId?'아군 카드':owner.summon?'적군 카드':'보스 카드'} · ${esc(owner.name)}${link}</div><strong>${card.enhanced?'강화 ':''}${esc(card.name)}</strong><div class="skill-info-stats"><span>${type}</span>${card.unclashable?'<span>합 불가능</span>':''}${special?'':`<span>위력 ${value}</span>`}<span>속도 ${speed}</span>${cost}</div><div class="skill-info-effects">${effectDescription(liveCardDescription(card))}${flavorMarkup(card.flavor)}</div>${targetInfo?`<div class="skill-info-target">${targetInfo}</div>`:''}`;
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
        if(!id||linkedIntents.has(intent.id)||!allySlots.has(id)||!(game.intentTarget(intent)?.hp>0))continue;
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
    const key=unit.summon?.id??(unit.id==='boss' ? (!trainingHeroId&&raidRoute ? `raid-${raidRoute.index+1}` : '') : unit.id);
    return unitImage(bundledIdleSprites[key]);
  }
  function spriteMarkup(unit:Combatant):string {
    const path=idleSpritePath(unit)||unitImage(unit.sprite)||unitImage(unit.portrait);
    return path
      ? `<img class="unit-sprite-image" src="${esc(path)}" alt="" draggable="false"/>`
      : `<span class="hero-body-symbol" aria-hidden="true">${esc(unit.symbol||'◈')}</span><strong>${esc(unit.name)}</strong>`;
  }
  function passiveDescriptions(definition?:CardDefinition|CardDefinition[], linkKeywords=false,unit?:Combatant):string {
    const cards:CardDefinition[]=passiveList(definition);
    return cards.length
      ? cards.map(card=>{const sealed=unit&&game.passiveSealed(unit,card);return `<div class="passive-entry${sealed?' sealed-passive':''}"><strong>${esc(card.name)}</strong>${sealed?'<span class="passive-seal-label">붉은 사슬 · 봉인</span>':''}${effectDescription(card.description,'효과 설명 없음',linkKeywords)}${flavorMarkup(card.flavor)}</div>`;}).join('')
      : '<p>등록된 패시브가 없습니다.</p>';
  }
  // Optional roster portrait: the actual artwork is supplied later.
  // For a playable hero, set hero.portrait = "assets/characters/example.png".
  function portraitMarkup(hero:any, fallback:string):string{
    const portrait=unitImage(hero?.portrait);
    const path=portrait||unitImage(bundledIdleSprites[hero?.id]);
    if(path)
      return `<img class="character-portrait-img ${portrait?'':'sprite-portrait'}" src="${esc(path)}" alt="${esc(hero.name)}" loading="lazy"/>`;
    return `<span class="portrait-symbol">${fallback}</span><span class="collection-art-hint">이미지 준비 중</span>`;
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
  let matchReportKeywords=keywordMatches(reportKeywords);
  let keywordAnchor:HTMLButtonElement|null=null;
  let reportDeck:readonly CardDefinition[]=[];

  function keywordColor(color?:string):string {
    return color&&globalThis.CSS?.supports('color',color)?color:'';
  }
  function linkReportKeywords(text:string):string {
    let offset=0;
    let html='';
    for(const match of matchReportKeywords(text)){
      html+=esc(text.slice(offset,match.index));
      const color=keywordColor(reportKeywords.get(match.id)?.color);
      html+=`<button type="button" class="report-keyword-link" data-report-keyword="${esc(match.id)}" aria-controls="reportKeywordPopover" aria-expanded="false"${color?` style="color:${esc(color)}"`:''}>${esc(match.label)}</button>`;
      offset=match.index+match.label.length;
    }
    return html+esc(text.slice(offset));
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
    const x=Math.max(left+gap,Math.min(bounds.left,left+width-size-gap));
    const below=bounds.bottom+gap;
    const y=Math.max(top+gap,Math.min(below+size<=top+height-gap?below:bounds.top-size-gap,top+height-size-gap));
    keywordPopover.style.setProperty('--keyword-size',`${size}px`);
    keywordPopover.style.left=`${x}px`;
    keywordPopover.style.top=`${y}px`;
  }
  function showKeywordPopover(anchor:HTMLButtonElement):void {
    const info=reportKeywords.get(anchor.dataset.reportKeyword??'');
    if(!info)return;
    if(keywordAnchor===anchor){closeKeywordPopover();return;}
    closeKeywordPopover();
    keywordAnchor=anchor;
    anchor.setAttribute('aria-expanded','true');
    anchor.setAttribute('aria-describedby','reportKeywordDefinition');
    $('reportKeywordName').textContent=info.name;
    $('reportKeywordName').style.color=keywordColor(info.color);
    $('reportKeywordDefinition').textContent=info.tooltip;
    $('reportKeywordFlavor').textContent=info.flavor??'';
    $('reportKeywordFlavor').classList.toggle('hidden',!info.flavor);
    const icon=$('reportKeywordIcon');
    icon.replaceChildren();
    const iconPath=unitImage(info.icon);
    if(iconPath){
      const image=document.createElement('img');
      image.src=iconPath;
      image.alt='';
      icon.append(image);
    }else if(info.icon)icon.textContent=info.icon;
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
    const cast=card.cast;
    if(!cast)return card.description||'추가 효과 없음';
    const rolled=showRoll?`추첨 위력 ${card.power} · 추첨 마력 ${card.manaCost}`:'';
    if(card.randomCast==='multi'){
      const header=showRoll?`${rolled} · ${card.hitCount}타\n`:'';
      return `${header}[적중 시] 타격마다 20% 확률로 키워드를 새로 추첨해 부여.`;
    }
    const count=cast.count===undefined?'':` · 횟수 ${cast.count}`;
    return `${rolled?rolled+'\n':''}[${CAST_TRIGGERS[cast.trigger]}] ${cast.target==='SELF'?'자신':'적'}에게 ${K[cast.keyword]} ${cast.potency}${count} 부여.`;
  }
  function baseCardStats(card:CardDefinition,boss=false):string {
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
    detail.innerHTML=`<h3>${esc(card.name)}</h3><small>${baseCardStats(card,inspectedUnit.id==='boss'||!!inspectedUnit.summon)}</small> ${effectDescription(card.description,undefined,true)}${flavorMarkup(card.flavor)}`;
  }
  function renderUnitReportTab(tab:string):void {
    if(!inspectedUnit)return;
    closeKeywordPopover();
    unitDialog.querySelectorAll<HTMLButtonElement>('[data-report-tab]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.reportTab===tab));
    });
    reportBody.scrollTop=0;
    if(tab==='passives'){
      reportBody.innerHTML=`<div class="report-passives">${passiveDescriptions(inspectedUnit.passives??inspectedUnit.passive,true,inspectedUnit)}</div>`;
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
    const groups=boss?cardGroups(cards):cardGroups(template?.deck??[],template?.generatedCards);
    reportBody.innerHTML=`<div class="report-summary" aria-label="${boss?'보스 기술':'보유 카드 수량'}">${groups.map(({card,count})=>`
      <div class="report-summary-entry"><div class="report-summary-card">
        <strong>${esc(card.name)}</strong>
      </div>${boss?'':`<span class="report-card-count" aria-label="${count}장">×${count}</span>`}</div>`).join('')}</div>`;
  }
  function showUnitDetail(unit:Combatant, origin:HTMLButtonElement):void {
    if(unitDialog.open)return;
    unitDialog.append(keywordPopover);
    const from=origin.getBoundingClientRect();
    inspectedUnit=unit;
    const template=originalHeroes.find(hero=>hero.id===unit.id);
    reportDeck=unit.summon?unit.summon.cards:unit.id==='boss'?game.encounter.moves:cardGroups(template?.deck??[],template?.generatedCards).map(group=>group.card);
    reportKeywords=keywordCatalog(K,[...raidKeywordGroups,game.encounter.resources??{}]);
    matchReportKeywords=keywordMatches(reportKeywords);
    inspectionOrigin=origin;
    unitDialog.classList.toggle('enemy-inspection',unit.side==='ENEMY');
    unitDialog.classList.toggle('summon-inspection',!!unit.summon);
    $('unitFocusSprite').innerHTML=spriteMarkup(unit);
    const portrait=unitImage(unit.portrait)||unitImage(unit.sprite)||idleSpritePath(unit);
    $('unitReportPortrait').innerHTML=portrait
      ? `<img class="character-portrait-img" src="${esc(portrait)}" alt=""/>`
      : `<span>${esc(unit.symbol||'◈')}</span>`;
    $('unitReportName').textContent=unit.realName?`${unit.name} (${unit.realName})`:unit.name;
    const mana=unit.mana===undefined||unit.maxMana===undefined
      ? '<div class="report-resource"><span>마력</span><span>— / —</span></div>'
      : `<div class="report-resource report-mana"><span>마력</span><b>${unit.mana} / ${unit.maxMana}</b><meter min="0" max="${unit.maxMana||1}" value="${unit.mana}" aria-label="마력"></meter></div>`;
    const condition=Object.keys(game.displayKeywords(unit)).length||unit.pending.length||unit.counter?.remaining>0
      ? `<div class="report-status" aria-label="상태 효과">${statuses(unit)}</div>` : '';
    $('unitReportVitals').innerHTML=`<div class="report-resource report-hp"><span>체력</span><b>${unit.hp} / ${unit.maxHp}</b><meter min="0" max="${unit.maxHp}" value="${unit.hp}" aria-label="체력"></meter></div>
      <div class="report-resource"><span>속도 범위</span><b>${unit.speed.join('~')}</b></div>
      ${unit.summon?`<div class="report-resource"><span>소환자</span><b>${esc(game.getUnit(unit.summonerId)?.name)}</b></div><div class="summon-pattern">${esc(unit.summon.pattern)}</div>`:`${mana}
      <div class="report-regen" title="턴 종료 시 적용되는 자연 회복량"><span>턴 종료 후 자연 마력 회복</span><b>${unit.id==='reaper'?'X':unit.manaRegen===undefined?'—':`+${unit.manaRegen}`}</b></div>`}
      ${condition}`;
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
  $('characterDetailPanel').addEventListener('scroll',positionKeywordPopover,true);
  $('characterDetailPanel').addEventListener('keydown',ev=>{
    if(ev.key==='Escape'&&keywordAnchor){ev.preventDefault();closeKeywordPopover(true);}
  });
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
  function renderCollection(){
    const search=($('characterSearch') as HTMLInputElement).value.trim().toLocaleLowerCase();
    const owned=($('ownershipFilter') as HTMLSelectElement).value;
    const key=($('keywordFilter') as HTMLSelectElement).value;
    const visible=collectionRoster.filter((h:any)=>
      (!search||h.name.toLocaleLowerCase().includes(search)) &&
      (owned==='all'||(owned==='owned'?isOwned(h.id):!isOwned(h.id))) &&
      (key==='all'||abilityKeywords(h).includes(key))
    );
    $('collectionCount').textContent=`검색 결과 ${visible.length}명 / 전체 ${originalHeroes.length}명`;
    $('unlockProgress').textContent=`보유 캐릭터 ${originalHeroes.filter(hero=>isOwned(hero.id)).length} / ${originalHeroes.length}명`;
    $('collectionGrid').innerHTML=visible.map((h:any)=>`<button type="button" class="collection-tile ${isOwned(h.id)?'owned':'locked'}" data-detail="${esc(h.id)}" aria-label="${esc(h.name)} 상세 정보"><div class="collection-art">${portraitMarkup(h,isOwned(h.id)?esc(h.symbol):'🔒')}</div><div class="collection-tile-foot"><strong>${esc(h.name)}</strong><span>${isOwned(h.id)?'보유':'미보유'}</span></div></button>`).join('')||'<p class="muted collection-empty">일치하는 캐릭터가 없습니다.</p>';
  }
  let collectionDetailHero:PlayableHero|undefined;
  function renderCollectionDetailTab(tab:string):void {
    if(!collectionDetailHero)return;
    closeKeywordPopover();
    const hero=collectionDetailHero;
    const section=$('collectionDetailTab');
    $('characterDetailContent').querySelectorAll<HTMLButtonElement>('[data-collection-tab]').forEach(button=>{
      button.setAttribute('aria-pressed',String(button.dataset.collectionTab===tab));
    });
    if(tab==='passives'){
      section.innerHTML=passiveDescriptions(PASSIVES[hero.id],true);
      return;
    }
    const cards=cardGroups(hero.deck,hero.generatedCards);
    section.innerHTML=tab==='summary'
      ? `<h3>고정 덱 · ${hero.deck.length}장</h3><div class="detail-deck">${cards.map(({card,count})=>
          `<div class="detail-card"><span>${esc(card.name)} · ${count}장</span></div>`).join('')}</div>`
      : `<div class="detail-deck">${cards.map(({card,count})=>
          `<div class="detail-card"><span>${esc(card.name)} · ${count}장</span><small>${baseCardStats(card)}</small>${effectDescription(card.description,'효과 없음',true)}${flavorMarkup(card.flavor)}</div>`).join('')}</div>`;
  }
  function showCharacterDetail(id:string):void {
    const hero=collectionRoster.find(item=>item.id===id);
    if(!hero)return;
    collectionDetailHero=hero;
    $('characterDetailTitle').textContent=hero.name;
    $('characterDetailContent').innerHTML=`<div class="detail-head">
      <div class="detail-portrait">${portraitMarkup(hero,esc(hero.symbol))}</div>
      <div><span class="pill">${isOwned(hero.id)?'보유':'미보유'}</span><h3>${esc(hero.name)}${hero.realName?` (${esc(hero.realName)})`:''}</h3><p>${esc(hero.role)}</p>
        <div class="detail-stats"><span>체력 <b>${hero.maxHp}</b></span><span>최대 마력 <b>${hero.maxMana}</b></span><span>턴 종료 마력 회복 <b>${hero.id==='reaper'?'X':'+'+hero.manaRegen}</b></span><span>속도 <b>${hero.speed[0]}~${hero.speed[1]}</b></span></div>
      </div></div>
      <nav class="collection-detail-tabs" aria-label="캐릭터 정보">
        <button type="button" class="ghost" data-collection-tab="summary" aria-controls="collectionDetailTab">요약</button>
        <button type="button" class="ghost" data-collection-tab="passives" aria-controls="collectionDetailTab">패시브</button>
        <button type="button" class="ghost" data-collection-tab="deck" aria-controls="collectionDetailTab">덱</button>
      </nav><section id="collectionDetailTab" class="detail-block"></section>`;
    renderCollectionDetailTab('summary');
    $('characterDetailPanel').classList.remove('hidden');
  }
  $('characterDetailContent').addEventListener('click',event=>{
    const tab=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-collection-tab]');
    if(tab)renderCollectionDetailTab(tab.dataset.collectionTab!);
  });
  document.addEventListener('click',event=>{
    const target=event.target as HTMLElement;
    const panel=$('characterDetailPanel');
    const keyword=target.closest<HTMLButtonElement>('[data-report-keyword]');
    if(keyword&&panel.contains(keyword)){
      if(!panel.contains(keywordPopover))panel.append(keywordPopover);
      showKeywordPopover(keyword);
    }else if(panel.contains(keywordPopover)&&!keywordPopover.contains(target))closeKeywordPopover();
  });
  function formationLimit():number {
    return raidRoute?campaign.partyLimit(raidRoute.index,raidRoute.difficulty):6;
  }
  function renderFormation(){
    const locked=fixedParty();
    if(!locked)partyIds=partyIds.filter(canDeploy);
    const limit=formationLimit();
    const partyError=partySizeError(partyIds.length,limit);
    $('partyCount').textContent=`출전 인원 ${partyIds.length} / ${limit}`;
    $('formationFeedback').textContent=partyError;
    $('formationFeedback').classList.toggle('hidden',!partyError);
    $('applyParty').disabled=!!partyError;
    $('partyPicker').innerHTML=originalHeroes.filter((h:any)=>locked?locked.includes(h.id):canDeploy(h.id)).map((h:any)=>{
      const idx=partyIds.indexOf(h.id);
      return `<button type="button" class="roster-item ${idx>=0?'active':''}" data-party="${esc(h.id)}"${locked?' disabled':''}${idx<0&&partyIds.length>=limit?' aria-disabled="true"':''}><span class="roster-symbol">${esc(h.symbol)}</span><span class="roster-copy"><strong>${esc(h.name)}</strong><small>${h.role?esc(h.role)+" · ":""}속도 ${h.speed.join('~')}</small></span><span class="roster-action">${idx>=0?`<b class="order-marker">${idx+1}</b> 편성됨`:'+ 추가'}</span></button>`;
    }).join('');
    const slotCounts=actionSlotCounts(partyIds.length,1);
    $('partyOrder').innerHTML=partyIds.map((id,i)=>{
      const h=originalHeroes.find((c:any)=>c.id===id);
      return `<div class="order-item"><div class="order-number">${i+1}</div><div class="order-copy"><strong>${esc(h.symbol)} ${esc(h.name)}</strong><small>첫 턴 슬롯 ${slotCounts[i]}개 · 첫 턴 ${slotCounts[i]+2}장</small></div><div class="order-buttons"><button data-move="${esc(id)}" data-direction="up" title="앞으로" ${i===0?'disabled':''}>↑</button><button data-move="${esc(id)}" data-direction="down" title="뒤로" ${i===partyIds.length-1?'disabled':''}>↓</button><button data-party="${esc(id)}" title="편성 제외" ${locked?'disabled':''}>×</button></div></div>`;
    }).join('');
  }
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
      return `<button class="raid-node ${unlocked?'':'locked'} ${cleared?'cleared':''}" type="button" data-raid-boss="${index}" style="--x:${x.toFixed(3)}%;--y:${y.toFixed(3)}%" aria-pressed="${index===bossIndex}" aria-label="${esc(label)}, ${cleared?'CALAMITY 클리어':unlocked?'개방':'잠김'}"><span>${String(index+1).padStart(2,'0')}</span>${cleared?'<span class="raid-node-dot" aria-hidden="true"></span>':''}</button>`;
    }).join('');
    const entry=raidBosses[bossIndex];
    const portrait=unitImage(entry?.portrait)||unitImage(bundledIdleSprites[`raid-${bossIndex+1}`]);
    $('raidPortrait').innerHTML=portrait?`<img src="${esc(portrait)}" alt=""/>`:'<span></span>';
    $('raidBossName').textContent=entry?.name??`보스 ${bossIndex+1}`;
    $('raidBossStatus').textContent=!campaign.isUnlocked(progress,bossIndex,'OMEN')
      ?'잠김':entry?'개방':'전투 준비 중';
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
    const context=audioContext;
    if(!context||context.state!=='running')return;
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    const at=context.currentTime;
    oscillator.type='triangle';
    oscillator.frequency.setValueAtTime(880,at);
    oscillator.frequency.exponentialRampToValueAtTime(360,at+.07);
    gain.gain.setValueAtTime(.06,at);
    gain.gain.exponentialRampToValueAtTime(.001,at+.09);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at+.1);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
  }
  function enterRaidScreen():void {
    const marker=$('raidMarker');
    const before=raidProgress.announcedClears;
    const after=raidProgress.regularClears;
    marker.style.setProperty('--marker-angle',`${before-campaign.regularClearCount}deg`);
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
      try {
        if(typeof AudioContext!=='undefined'){
          audioContext??=new AudioContext();
          void audioContext.resume().catch(()=>{});
        }
      } catch {}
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
      marker.style.setProperty('--marker-angle',`${after-campaign.regularClearCount}deg`);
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
    if(next!=='battle'&&unitDialog.open)unitDialog.close();
    if(screen==='battle'&&next!=='battle'){
      stopPlayback();
      hideSlotInfo('ally');hideSlotInfo('enemy');
      trainingHeroId=null;
    }
    if(next!=='battle'){pendingSpecial=null;$('specialTargetPanel').classList.add('hidden');$('discardChoicePanel').classList.add('hidden');}
    screen=next;
    document.body.classList.toggle('battle-active',next==='battle');
    for(const [type,id] of [['home','homeScreen'],['collection','collectionScreen'],['raid','raidScreen'],['formation','formationScreen'],['battle','battleScreen']])$(id).classList.toggle('hidden',type!==next);
    $('turnBadge').classList.toggle('hidden',next!=='battle');$('backToParty').classList.toggle('hidden',next!=='battle');$('toHome').classList.toggle('hidden',next==='home');
    $('backToParty').textContent=trainingHeroId?'← 마법 소녀':'← 편성 화면';
    if(next==='formation'){
      const encounter=raidRoute&&raidBosses[raidRoute.index]?.encounters[raidRoute.difficulty];
      $('formationRaid').textContent=encounter&&raidRoute?`${encounter.name} · ${raidRoute.difficulty}`:'';
      renderFormation();
    }else if(next==='collection')renderCollection();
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
    startBattle(partyIds,limit,encounter);
  }
  function startBattle(ids:string[],limit:number,encounter:BossEncounter){
    stopPlayback();
    if(unitDialog.open)unitDialog.close();
    pendingSpecial=null;
    $('specialTargetPanel').classList.add('hidden');
    game=new RaidBattle(Math.random,{partyIds:[...ids],maxPartySize:limit,encounter});
    handledResult=false;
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
    $('battleArena').classList.remove('playing-turn');
  }
  function renderFrontLines(units:Combatant[],planning:boolean,linked:Map<unknown,unknown>){
    const arena=$('battleArena');
    arena.classList.toggle('has-front',units.length>0);
    for(const side of ['ALLY','ENEMY']){
      const enemy=side==='ENEMY',lane=$(enemy?'enemyFront':'allyFront');
      const members=units.filter(u=>u.side===side);
      lane.style.setProperty('--rows',String(members.length));
      lane.dataset.count=String(members.length);
      lane.innerHTML=members.map(u=>{
        const slot=planning?(enemy?u.intents[0]:u.slots[0]):null;
        const card=slot&&(enemy?slot.card:slot.autoCard);
        const label=card?esc(u.name+' · '+card.name+' · 속도 '+slot.speed):'';
        return `<article class="battle-hero summon-unit">
          <div class="hero-slots">${card?`<div class="${enemy?'boss':'ally'}-action-wrap">
            <span class="hex-speed ${enemy?'enemy':'ally'}-hex">${slot.speed}</span>
            <button type="button" class="${enemy?'intent drop-intent':'slot equipped'} ${linked.has(slot.id)||slot.targetIntentId?'linked':''}" ${enemy?'data-intent':'data-slot'}="${esc(slot.id)}" data-auto aria-label="${label}"><span class="action-art">${slotIllustration(card)}</span></button></div>`:''}</div>
          <button type="button" class="unit-sprite hero-body" data-unit="${esc(u.id)}" aria-label="${esc(u.name)} 전투 정보" aria-haspopup="dialog">${spriteMarkup(u)}</button>
          ${battleVitals(u)}
          ${enemy&&planning?`<button class="direct-target" data-direct="${esc(u.id)}" title="합 없이 공격" aria-label="${esc(u.name)} 직접 공격">◎</button>`:''}
        </article>`;
      }).join('');
    }
  }
  function renderCombatLog(length:number):void {
    $('combatLog').innerHTML=game.log.slice(Math.max(0,length-120),length).map((l:any)=>
      `<div class="log-entry"><span class="stamp">T${l.turn}</span> ${esc(l.text)}</div>`).join('');
  }
  function renderPlaybackFrame(frame:BattlePlaybackFrame,displayedHero:string):void {
    const previous=playbackFrame;
    playbackFrame=frame;
    if(frame.event.type==='SUMMON_CREATED'){
      const present=frame.units.filter(u=>u.hp>0).map(u=>({...game.getUnit(u.id),...u})).filter(u=>u.summon);
      renderFrontLines(present,false,new Map());
    }
    const sprites=Array.from($('battleArena').querySelectorAll<HTMLElement>('.unit-sprite'));
    for(const snapshot of frame.units){
      const old=previous?.units.find(unit=>unit.id===snapshot.id);
      if(old&&JSON.stringify(old)===JSON.stringify(snapshot))continue;
      const sprite=sprites.find(node=>node.dataset.unit===snapshot.id);
      if(!sprite)continue;
      const unit={...game.getUnit(snapshot.id),...snapshot};
      const article=sprite.closest('.battle-hero');
      sprite.classList.toggle('playback-fallen',snapshot.hp<=0);
      const vitals=article?.querySelector('.battle-unit-vitals');
      if(vitals)vitals.outerHTML=battleVitals(unit,true);
      if(snapshot.id==='boss')$('bossVitals').innerHTML=battleVitals(unit,true);
      if(snapshot.id===displayedHero)renderBattleMana(unit);
      if(unitDialog.open&&inspectedUnit?.id===snapshot.id&&
        old?.keywords.EDEN_CHAIN?.potency!==snapshot.keywords.EDEN_CHAIN?.potency){
        inspectedUnit=unit;
        const active=unitDialog.querySelector<HTMLElement>('[data-report-tab][aria-pressed="true"]');
        if(active?.dataset.reportTab==='passives')renderUnitReportTab('passives');
      }
    }
    if(previous?.logLength!==frame.logLength)renderCombatLog(frame.logLength);
  }
  function advanceAfterReview():void {
    if(game.status==='REVIEW'&&!game.pendingDiscards.length)game.nextTurn();
    const selected=selectedSlot();
    selectedSlotId=selected?.id??game.allies.find((unit:Combatant)=>unit.slots.length)?.slots[0]?.id??null;
    renderBattle();
  }
  function executeWithPlayback():void {
    if(screen!=='battle'||!game||playback||game.status!=='PLANNING'||game.pendingDiscards.length)return;
    if(document.documentElement.classList.contains('reduced-motion')||window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      game.resolveTurn();
      advanceAfterReview();
      return;
    }
    const battle=game;
    const displayedHero=selectedHero().id;
    const controller=new AbortController();
    playback=controller;
    const overlay=document.createElement('div');
    overlay.className='battle-playback-layer';
    $('battlePlayback').append(overlay);
    $('battleArena').classList.add('playing-turn');
    $('battleStage').textContent='전투 진행 중';
    $('stageHelp').textContent='행동 및 턴 종료 효과 재생 중';
    for(const id of ['execute','clearSlot','autoAssign','chooseTrainingCard'])$(id).disabled=true;
    $('targetBody').classList.add('hidden');
    for(const button of Array.from(document.querySelectorAll<HTMLButtonElement>('#hand button, #heroes [data-slot]'))){
      button.disabled=true;
      button.draggable=false;
    }
    for(const intent of Array.from($('intents').querySelectorAll<HTMLElement>('[data-intent]')))intent.tabIndex=-1;
    hideSlotInfo('ally');hideSlotInfo('enemy');
    const {frames}=battle.capturePlayback(()=>battle.resolveTurn());
    void playBattleFrames(frames,{
      arena:$('battleArena'),overlay,
      cardType:type=>T[type]||type,
      keywordName:id=>PLAYER_KEYWORDS[id]?.name??K[id]??id,
      render:frame=>renderPlaybackFrame(frame,displayedHero)
    },controller.signal).catch(error=>console.error('전투 연출 재생 실패',error)).finally(()=>{
      overlay.remove();
      if(playback!==controller||game!==battle||screen!=='battle')return;
      stopPlayback();
      advanceAfterReview();
    });
  }
  function renderBattleMana(hero:Combatant):void {
    $('manaDisplay').innerHTML=`<div class="mana-large"><span>마력</span><strong>${hero.mana} <small>/ ${hero.maxMana}</small></strong></div><div class="mana-track"><span style="width:${hero.maxMana?Math.max(0,100*hero.mana/hero.maxMana):0}%"></span></div>`;
  }
  function renderBattle(){
    if(!game)return;
    if((game.status==='WON'||game.status==='LOST')&&!handledResult){
      handledResult=true;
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
    $('enemyHeading').textContent=trainingHeroId?'훈련 표적':'RAID BOSS';
    const planning=game.status==='PLANNING';
    const selected=selectedSlot();
    $('turnBadge').textContent=`TURN ${game.turn}`;
    $('phaseBadge').textContent=`PHASE ${game.phase}`;
    $('bossVitals').innerHTML=battleVitals(game.boss);
    $('bossSprite').innerHTML=spriteMarkup(game.boss);
    $('bossSprite').setAttribute('aria-label',`${game.boss.name} 전투 정보`);
    hoveredIntent=null;
    const linked=new Map(allSlots().filter((s:any)=>s.targetIntentId).map((s:any)=>[s.targetIntentId,s]));
    renderFrontLines(game.summons,planning,linked);
    // UI-only sort: never mutate intent IDs, linked slot IDs or execution order.
    $('intents').innerHTML=sortSlotsBySpeed(planning?game.boss.intents:[]).map((x:any,i:number)=>{
      const pair:any=linked.get(x.id);
      return `<div class="boss-action-wrap"><span class="hex-speed enemy-hex">${x.speed}</span><div class="intent drop-intent ${pair?'linked':''}" role="button" tabindex="${planning?'0':'-1'}" data-intent="${esc(x.id)}" aria-label="적 슬롯 ${i+1}: ${x.card.enhanced?'강화 ':''}${esc(x.card.name)}${x.card.unclashable?', 합 불가능':''}, ${cardTypeLabel(x.card)}, 속도 ${x.speed}, ${x.card.type==='SPECIAL'?`마력 ${game.manaCost(game.boss,x.card)}`:`위력 ${game.previewPower(game.boss,x.card,game.intentTarget(x))}`}"><span class="action-art">${slotIllustration(x.card)}</span></div></div>`;
    }).join('');
    $('heroes').innerHTML=game.allies.map((u:Combatant,index:number)=>{
      const depth=[2,0,1][index%3];
      return `<article class="battle-hero ${selected?.ownerId===u.id?'selected':''} ${u.hp<=0?'fallen':''}" style="--unit-depth:${depth};--unit-scale:${[.9,.95,1][depth]}">
      <div class="hero-slots">${sortSlotsBySpeed(planning?u.slots:[]).map((s:any,i:number)=>{
        const c=game.cardForSlot(s),intent=game.allIntents().find((it:any)=>it.id===s.targetIntentId);
        return `<div class="ally-action-wrap"><span class="hex-speed ally-hex">${s.speed}</span><button type="button" class="slot ${selectedSlotId===s.id?'selected':''} ${c?'equipped':'empty'}" data-slot="${esc(s.id)}" draggable="${planning&&!!c}" ${!planning?'disabled':''} aria-label="${esc(u.name)} 슬롯 ${i+1}, 속도 ${s.speed}${c?`, ${esc(c.name)}, ${cardTypeLabel(c,game.cardHitCount(u,c))}, 위력 ${game.previewPower(u,c,intent?game.intentOwner(intent):game.getUnit(s.targetId??"boss"),intent)}`:', 카드 미장착'}${intent?', 합 연결됨':''}" title="${c?'보스 슬롯으로 드래그하여 합 연결':'클릭하여 손패 표시'}"><span class="action-art">${c?slotIllustration(c):'<span class="action-art-empty" aria-hidden="true">＋</span>'}</span></button></div>`;
      }).join('')}</div>
      <button type="button" class="hero-body unit-sprite" data-unit="${esc(u.id)}" aria-haspopup="dialog" aria-label="${esc(u.name)} 전투 정보">${spriteMarkup(u)}</button>
      ${battleVitals(u)}
    </article>`;
    }).join('');
    const hero=selectedHero();
    renderBattleMana(hero);
    $('hand').innerHTML=hero.hand.length?hero.hand.map((original:CardDefinition,index:number)=>{
      const c:CardDefinition=game.effectiveCard(hero,original);
      const used=hero.slots.some((s:any)=>s.cardUid===c.uid);
      const special=c.type==='SPECIAL', cost=game.manaCost(hero,c);
      const power=special?null:game.finalPower(hero,c);
      const ammoError=game.useError(hero,c)||game.ammoAssignmentError(hero,c);
      const hint=ammoError||(c.cast?liveCardDescription(c,false):'');
      const offset=hero.hand.length>1 ? index*2/(hero.hand.length-1)-1 : 0;
      return `<button class="hand-card ${used?'assigned':''} card-type-${c.type.toLowerCase()}" data-card="${esc(c.uid)}" ${hint?`title="${esc(hint)}"`:''} style="--fan-angle:${(offset*4).toFixed(2)}deg;--fan-drop:${(offset*offset*10).toFixed(2)}px" ${!planning||hero.hp<=0||ammoError?'disabled':''} aria-label="${esc(c.name)}, ${special?'':`위력 ${power}, `}마력 ${cost}${ammoError?`, ${esc(ammoError)}`:''}"><div class="card-title">${esc(c.name)}</div>${special ? specialMana(cost) : `<div class="card-power" title="최종 카드 위력">${power}</div><div class="card-mana" title="소모 마력">${cost}</div>`}<div class="card-type-label">${glyph[c.type]} ${cardTypeLabel(c,game.cardHitCount(hero,c))}</div><div class="card-effect-text">${effectDescription(c.id==='union-growing'||c.id==='union-tiny'?`기본 피해 ${c.power}\n${liveCardDescription(c,false)}`:liveCardDescription(c,false))}${flavorMarkup(c.flavor)}</div><div class="card-assignment">${ammoError?esc(ammoError):used?'장착됨 · 다른 슬롯으로 이동 가능':c.type==='SPECIAL'?'클릭하면 즉시 사용':'클릭하여 장착'}</div></button>`;
    }).join(''):'<p class="muted">현재 손패가 없습니다.</p>';
    $('battleStage').textContent=planning?'행동 지정 단계':game.status==='REVIEW'?'턴 전투 결과':game.status==='WON'?'레이드 성공!':'레이드 실패';
    if(trainingHeroId){
      const stage=planning?'행동 지정 단계':game.status==='REVIEW'?'턴 결과':'훈련 종료';
      $('battleStage').textContent=`훈련 · ${hero.name} · ${stage}`;
    }
    $('stageHelp').textContent=planning?'① 아군 슬롯 선택 → ② 일반 카드 장착 또는 특수 카드 즉시 발동 → ③ 적 슬롯으로 드래그해 합 연결':game.status==='REVIEW'?'효과 처리가 끝나면 다음 턴이 시작됩니다.':trainingHeroId?'다시 시작하거나 마법 소녀 화면으로 돌아갈 수 있습니다.':'편성 화면에서 새 전투를 시작할 수 있습니다.';
    $('execute').classList.toggle('hidden',!planning);$('execute').disabled=!!game.pendingDiscards?.length;
    $('clearSlot').disabled=!planning||!selected?.cardUid;
    $('autoAssign').disabled=!planning||!!game.pendingDiscards?.length;
    $('targetBody').classList.toggle('hidden',!planning);
    renderCombatLog(game.log.length);
    renderDiscardChoice();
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
    if(screen==='collection'){const detail=target.closest<HTMLElement>('[data-detail]');if(detail)showCharacterDetail(detail.dataset.detail!);return;}
    if(screen==='home'||screen==='raid')return;
    if(screen==='formation'){
      const move=target.closest<HTMLElement>('[data-move]');
      if(move){const idx=partyIds.indexOf(move.dataset.move!);const other=idx+(move.dataset.direction==='up'?-1:1);if(idx>=0&&other>=0&&other<partyIds.length){[partyIds[idx],partyIds[other]]=[partyIds[other],partyIds[idx]];renderFormation();}return;}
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
        }
        renderFormation();
        return;
      }
      return;
    }
    const sprite=target.closest<HTMLButtonElement>('.unit-sprite[data-unit]');
    if(sprite){
      const unit=game.getUnit(sprite.dataset.unit);
      const snapshot=playbackFrame?.units.find(item=>item.id===unit?.id);
      if(unit)showUnitDetail(snapshot?{...unit,...snapshot}:unit,sprite);
      return;
    }
    if(playback||game.status!=='PLANNING')return;
    const slotEl=target.closest<HTMLElement>('[data-slot]');
    const direct=target.closest<HTMLElement>('[data-direct]');
    if(direct){
      if(game.targetUnit(selectedSlotId,direct.dataset.direct))renderBattle();
      else toast('아군 슬롯에 공격 카드를 먼저 장착하세요.');
      return;
    }
    if(slotEl?.hasAttribute('data-auto'))return;
    if(slotEl){selectedSlotId=slotEl.dataset.slot!;renderBattle();return;}
    const cardEl=target.closest<HTMLElement>('[data-card]');
    if(cardEl){
      if(!selectedSlotId)return toast('먼저 아군 행동 슬롯을 선택해 주세요.');
      const owner=selectedHero();
      const card=owner.hand.find((c:any)=>c.uid===cardEl.dataset.card);
      if(card?.type==='SPECIAL'){
        if((card.specialTarget??'SELF')==='SELF')useSpecial(owner.id,card.uid,owner.id);
        else showSpecialTargets(owner.id,card.uid);
        return;
      }
      const result=game.assignCard(selectedSlotId,cardEl.dataset.card);
      if(!result.ok)toast(result.reason);
      renderBattle();return;
    }
    // Mouse/touch fallback: choose an enemy intent by click after slot selection.
    const intentEl=target.closest<HTMLElement>('[data-intent]');
    if(intentEl){connectToIntent(selectedSlotId,intentEl.dataset.intent!);return;}
  });
  function useSpecial(ownerId:string,cardUid:string,targetId:string){
    const result=game.playSpecial(ownerId,cardUid,targetId);
    if(!result.ok)toast(result.reason);else toast('특수 카드가 즉시 발동했습니다.');
    pendingSpecial=null;
    $('specialTargetPanel').classList.add('hidden');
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
    $('specialTargetPanel').classList.remove('hidden');
  }
  $('specialTargetPanel').addEventListener('click',ev=>{
    const el=(ev.target as HTMLElement).closest<HTMLElement>('[data-special-target]');
    if(!el||!pendingSpecial)return;
    useSpecial(pendingSpecial.ownerId,pendingSpecial.cardUid,el.dataset.specialTarget!);
  });
  $('cancelSpecialTarget').addEventListener('click',()=>{pendingSpecial=null;$('specialTargetPanel').classList.add('hidden');});
  function connectToIntent(slotId:string|null,intentId:string){
    if(!slotId)return toast('먼저 아군 행동 슬롯을 선택해 주세요.');
    const res=game.linkIntent(slotId,intentId);
    if(!res.ok)toast(res.reason);else {selectedSlotId=slotId;toast('적 행동 슬롯에 합을 연결했습니다.');}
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
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent]');
    if(screen==='battle'&&game.status==='PLANNING'&&intent){ev.preventDefault();if(ev.dataTransfer)ev.dataTransfer.dropEffect='link';intent.classList.add('drag-over');}
  });
  document.addEventListener('dragleave',ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent]');
    if(intent&&!intent.contains(ev.relatedTarget as Node))intent.classList.remove('drag-over');
  });
  document.addEventListener('drop',ev=>{
    const intent=(ev.target as HTMLElement).closest<HTMLElement>('[data-intent]');
    if(!intent||screen!=='battle'||game.status!=='PLANNING')return;
    ev.preventDefault();const slotId=ev.dataTransfer?.getData('text/plain')||dragSlotId;
    document.querySelectorAll('.drag-over,.dragging').forEach(el=>el.classList.remove('drag-over','dragging'));
    dragSlotId=null;connectToIntent(slotId,intent.dataset.intent!);
  });
  document.addEventListener('dragend',()=>{dragSlotId=null;document.querySelectorAll('.drag-over,.dragging').forEach(el=>el.classList.remove('drag-over','dragging'));});
  window.addEventListener('resize',()=>{
    scheduleBattleConnections();
    for(const panel of [$('allySkillInfo'),$('enemySkillInfo')]){
      if(panel.classList.contains('visible'))scrollSkillEffects(panel);
    }
  });
  window.addEventListener('scroll',scheduleBattleConnections,{passive:true});
  if(typeof ResizeObserver!=='undefined'){new ResizeObserver(scheduleBattleConnections).observe($('battleArena'));}
  $('openCollection').addEventListener('click',()=>showScreen('collection'));
  $('openFormation').addEventListener('click',()=>showScreen('raid'));
  $('formationToRaid').addEventListener('click',()=>showScreen('raid'));
  $('returnToRaid').addEventListener('click',()=>showScreen('raid'));
  $('chooseRaid').addEventListener('click',()=>{
    if(!campaign.isUnlocked(visibleRaidProgress(),bossIndex,difficulty)||
      !raidBosses[bossIndex]?.encounters[difficulty])return;
    const previousFixed=fixedParty();
    const nextFixed=raidBosses[bossIndex].encounters[difficulty].fixedParty;
    if(nextFixed)partyIds=[...nextFixed];
    else if(previousFixed)partyIds=originalHeroes.filter(hero=>isOwned(hero.id)).slice(0,campaign.partyLimit(bossIndex,difficulty)).map(hero=>hero.id);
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
  $('collectionBack').addEventListener('click',()=>showScreen('home'));
  $('toHome').addEventListener('click',()=>showScreen('home'));
  $('autoAssign').addEventListener('click',()=>{if(!playback&&game?.autoAssign())renderBattle();});
  $('devUnlockRaids').addEventListener('click',()=>{
    raidProgress={...raidProgress,developerUnlock:true};
    saveRaidProgress();
    toast('모든 보스와 난이도를 개발용으로 개방했습니다.');
    if(screen==='raid')renderRaidSelection();
  });
  $('homeSettings').addEventListener('click',()=>$('settingsPanel').classList.remove('hidden'));
  $('closeSettings').addEventListener('click',()=>$('settingsPanel').classList.add('hidden'));
  $('animationsToggle').addEventListener('change',ev=>document.documentElement.classList.toggle('reduced-motion',!(ev.target as HTMLInputElement).checked));
  $('closeCharacterDetail').addEventListener('click',()=>{
    closeKeywordPopover();
    collectionDetailHero=undefined;
    $('characterDetailPanel').classList.add('hidden');
  });
  for(const overlay of ['settingsPanel','characterDetailPanel'])$(overlay).addEventListener('click',ev=>{if(ev.target===$(overlay))$(overlay).classList.add('hidden');});
  document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!resetGameDataDialog.open){for(const overlay of ['settingsPanel','characterDetailPanel'])$(overlay).classList.add('hidden');}});
  const keywordList=Array.from(new Set(originalHeroes.flatMap((h:any)=>abilityKeywords(h)))).sort();
  $('keywordFilter').innerHTML='<option value="all">모든 키워드</option>'+keywordList.map(k=>`<option value="${esc(k)}">${esc(K[k]||k)}</option>`).join('');
  for(const id of ['characterSearch','ownershipFilter','keywordFilter'])$(id).addEventListener('input',renderCollection);
  $('clearFilters').addEventListener('click',()=>{($('characterSearch') as HTMLInputElement).value='';($('ownershipFilter') as HTMLSelectElement).value='all';($('keywordFilter') as HTMLSelectElement).value='all';renderCollection();});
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

  const trainingDialog=$('trainingDialog') as unknown as HTMLDialogElement;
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
    } catch {
      resetError.textContent='브라우저에 저장된 게임 데이터를 삭제하지 못했습니다.';
      resetError.classList.remove('hidden');
      confirm.disabled=false;
      return;
    }
    resetGameDataDialog.close();
    for(const dialog of [restartDialog,trainingDialog,trainingCardDialog])if(dialog.open)dialog.close();
    closeKeywordPopover();
    collectionDetailHero=undefined;
    $('characterDetailPanel').classList.add('hidden');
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
    document.documentElement.classList.remove('reduced-motion');
    ($('characterSearch') as HTMLInputElement).value='';
    ($('ownershipFilter') as HTMLSelectElement).value='all';
    ($('keywordFilter') as HTMLSelectElement).value='all';
    showScreen('home');
    game=null;
    $('combatLog').replaceChildren();
    confirm.disabled=false;
    $('homeSettings').focus();
  });
  $('openTraining').addEventListener('click',()=>{
    $('trainingRoster').innerHTML=originalHeroes.filter(hero=>hero.deck?.length&&canTrain(hero.id)).map(hero=>
      `<button type="button" class="ghost" data-training-hero="${esc(hero.id)}">${esc(hero.name)}${!isOwned(hero.id)?' · 개발용':''}</button>`).join('')||'<p>보유 캐릭터가 없습니다. OMEN을 클리어해 훈련 캐릭터를 해금하세요.</p>';
    if(raidProgress.developerUnlock)$('trainingRoster').insertAdjacentHTML('beforeend','<button type="button" class="ghost" data-training-duo>스카디 + 리퍼 · 동반 훈련</button>');
    trainingDialog.showModal();
  });
  $('cancelTraining').addEventListener('click',()=>trainingDialog.close());
  $('trainingRoster').addEventListener('click',ev=>{
    if(trainingDialog.open&&raidProgress.developerUnlock&&(ev.target as HTMLElement).closest('[data-training-duo]')){
      trainingDialog.close();trainingHeroId='skadi';startBattle(['skadi','reaper'],2,TRAINING_ENCOUNTER);return;
    }
    const button=(ev.target as HTMLElement).closest<HTMLButtonElement>('[data-training-hero]');
    const hero=originalHeroes.find(hero=>hero.id===button?.dataset.trainingHero);
    if(!trainingDialog.open||!hero?.deck.length||!canTrain(hero.id))return;
    trainingDialog.close();
    trainingHeroId=hero.id;
    startBattle([hero.id],1,TRAINING_ENCOUNTER);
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
