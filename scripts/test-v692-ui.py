"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Only the isolated Playwright page uses seeded RNG and a synthetic enemy front line.
"""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(3500)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.on('console',lambda msg: print(msg.text) if msg.type=='error' else None)
 page.add_init_script("""Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.72, opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}})""")
 page.goto('http://127.0.0.1:5018/')
 c=page.click
 e=page.evaluate
 def enter(index=2):
  c('[data-raid-boss="%d"]'%index);c('[data-difficulty="OMEN"]');c('#chooseRaid')
  if index==2:
   assert page.locator('.order-copy strong').all_inner_texts()==['◈ 티에스','◈ 리퍼','◈ 스카디']
  c('#applyParty')
  assert e("g.boss.hp===g.boss.maxHp&&!bossSprite.classList.contains('playback-fallen')&&getComputedStyle(bossSprite).opacity==='1'")
 try:
  c('#homeSettings');c('#devUnlockRaids');c('#closeSettings');c('#openCollection')
  c('[data-detail="reaper"]');c('[data-collection-tab="passives"]')
  assert e("getComputedStyle(document.querySelector('.passive-entry+.passive-entry')).borderTopWidth==='1px'")
  c('[data-collection-tab="summons"]')
  assert page.locator('#collectionDetailTab .summon-group').count()==4
  c('[data-collection-tab="keywords"]')
  key=page.locator('.key-detail:has([data-report-keyword="DAMAGE_UP"])').first
  key.locator('..').locator('summary').click()
  assert key.evaluate("k=>getComputedStyle(k).display==='block'&&k.innerText.includes('피해량 증가')")
  key.locator('[data-report-keyword="DAMAGE_UP"]').first.click()
  assert page.inner_text('#reportKeywordName')=='피해량 증가'
  c('#closeCharacterDetail');c('#collectionBack');c('#openFormation');enter()
  c('#bossSprite');c('[data-report-tab=passives]')
  assert page.locator('#unitReportBody .passive-entry').count()==5
  c('[data-report-tab=summons]');assert page.locator('#unitReportBody .summon-group').count()==2
  c('#closeUnitDetail')
  e("""()=>{const b=g.boss;g.summon(b,Abraxas.scent);g.startTurn();
   g.allies.forEach((u,i)=>{const s=u.slots[0];s.speed=20;const card=g.createCard(u,{type:'ATTACK',id:'qa'+i,name:'QA'+i,power:30,manaCost:0,effects:[]});g.assignCard(s.id,card.uid)});
   b.intents[0].card=structuredClone(Abraxas.C.charm);b.intents[1].card=structuredClone(Abraxas.C.guard);
   g.apply(g.allies[1],'IDEAL',{potency:4})}""")
  c('#heroes [data-slot]')
  c('#enemyFront .unit-sprite')
  assert page.locator('#unitReportBody .summon-group').count()==2
  c('#closeUnitDetail')
  slots=[page.locator('#heroes article').nth(i).locator('[data-slot]').first for i in range(3)]
  attack=page.locator('[data-intent="boss-t2-s0"]')
  guard=page.locator('[data-intent="boss-t2-s1"]')
  for w,h in [(1920,1080),(1600,900),(1536,864),(1366,768),(1280,720)]:
   page.set_viewport_size(dict(width=w,height=h))
   page.wait_for_timeout(140)
   for i in [0,2,1]:slots[i].drag_to(attack)
   page.wait_for_timeout(120)
   assert e("g.allies[1].slots[0].targetIntentId==='boss-t2-s0'&&document.querySelectorAll('.clash-line').length===1&&document.querySelectorAll('.allied-arrow').length===2")
   page.mouse.move(0,0);attack.hover()
   assert 'QA1' in page.inner_text('#allySkillInfo') and '위력 17' in page.inner_text('#enemySkillInfo')
   slots[0].drag_to(page.locator('#turnBadge'))
   assert e("g.allies[0].slots[0].targetSlotId==='boss-t2-s0' && g.allies[1].slots[0].targetIntentId==='boss-t2-s0'")
   slots[0].drag_to(guard)
   assert e("g.allies[0].slots[0].targetSlotId==='boss-t2-s1'&&document.documentElement.scrollHeight<=innerHeight")
   slots[0].hover();assert not page.is_visible('#enemySkillInfo.visible')
   c('#bossSprite');c('[data-report-tab=keywords]');c('#unitReportBody summary')
   assert e("[...document.querySelectorAll('#unitReportBody .key-detail')].every(k=>k.scrollWidth<=k.clientWidth+1)")
   c('#closeUnitDetail');print(w,'drag and report OK')
  # A scent has no separate target button; its slot takes both clicks and drops.
  scent=page.locator('#enemyFront [data-kind="scent"]')
  assert scent.count()==1 and scent.locator('.direct-target').count()==0
  aimed="g.getUnit(g.allies[2].slots[0].targetId)?.summon?.id==='scent'"
  slots[2].click();scent.locator('[data-intent]').click();assert e(aimed)
  slots[2].drag_to(attack);assert not e(aimed)
  slots[2].drag_to(scent.locator('[data-intent]'));assert e(aimed)
  e("()=>{g.boss.hp=1;delete g.boss.keywords.FLIGHT}")
  c('#execute');page.wait_for_selector('#returnToRaid:not(.hidden)',timeout=25000)
  assert e("g.status==='WON'&&bossSprite.classList.contains('playback-fallen')")
  c('#returnToRaid');enter()
  c('#reset');c('#confirmRestart')
  assert e("!bossSprite.classList.contains('playback-fallen')")
  c('#backToParty');c('#formationToRaid');enter(0)
  c('#backToParty');c('#formationToRaid');enter()
  page.reload();c('#openFormation');enter()
  page.emulate_media(reduced_motion='reduce')
  e("()=>{for(const u of g.allies)u.hp=0}")
  c('#execute');page.wait_for_selector('#returnToRaid:not(.hidden)')
  assert e("g.status==='LOST'")
  c('#returnToRaid');enter()
  print('victory, loss, re-entry, restart, switch, reload OK')
  assert not errs
 finally:
  print(errs)
  browser.close()
