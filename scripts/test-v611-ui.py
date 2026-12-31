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
 e=page.evaluate
 c=page.click
 try:
  c('#openFormation')
  c('[data-raid-boss="3"]')
  assert page.is_disabled('#chooseRaid')
  page.reload()
  c('#homeSettings');c('#devUnlockRaids');c('#closeSettings')
  c('#openFormation');c('[data-raid-boss="3"]');c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
  assert e('g.partyIds')==['quixote','pavel','ousia']
  assert e('g.boss.hp===720 && bossSprite.querySelector("img").naturalWidth===1254')
  c('#bossSprite');c('[data-report-tab=keywords]')
  assert page.locator('#unitReportBody details').count()==3
  for id in ['HYPNOSIS','HYPNOTIZED']:
   assert page.locator('#unitReportBody [data-report-keyword='+id+']').count()>0
  c('[data-report-tab=passives]')
  for id in ['HYPNOSIS','HYPNOTIZED','STAGE','HASTE','POWER_UP']:assert page.locator('#unitReportBody [data-report-keyword='+id+']').count()>0
  if os.getenv('QA_SHOTS'):page.screenshot(path='../passives.png')
  c('[data-report-tab=deck]');assert 'Shall we dance?' in page.inner_text('#unitReportBody')
  link=page.locator('#unitReportBody [data-report-keyword=HYPNOSIS]:visible').first
  assert 'underline' in link.evaluate('n=>getComputedStyle(n).textDecorationLine')
  link.click();page.wait_for_selector('#reportKeywordPopover:visible');assert '최면' in page.inner_text('#reportKeywordPopover')
  page.keyboard.press('Escape')
  if not page.locator('#closeUnitDetail').is_visible():c('#bossSprite')
  c('#closeUnitDetail')
  e("""()=>{let [q,p,o]=g.allies;g.apply(q,'SHIELD',{potency:40});Reha.hypnosis(g,p,10);Reha.hypnosis(g,o,10)}""")
  c('#autoAssign')
  assert page.locator('.pending-watch').count()==2
  assert e("""Array.from(document.querySelectorAll('#heroes article:first-child .unit-health-fill'),n=>n.style.width)""")==['60%','20%','20%']
  e("""()=>{g.endTurn();g.startTurn()}""")
  c('#autoAssign')
  page.wait_for_selector('.showtime',state='detached',timeout=12000)
  assert page.locator('#troupe .wake').count()==2
  assert page.locator('#heroes article').count()==1
  assert page.locator('#troupe [data-intent]').count()>0
  assert page.locator('[data-direct],.direct-target').count()==0
  slot=e("g.allies.filter(a=>a.side!=='ENEMY').flatMap(a=>a.slots).find(s=>RaidEngine.isAttack(g.cardForSlot(s)?.type))?.id")
  assert slot
  intent=page.locator('#troupe [data-intent]').first;iid=intent.get_attribute('data-intent')
  page.locator(f'#heroes [data-slot="{slot}"]').drag_to(intent)
  assert e("([s,i])=>{const a=g.allies.flatMap(u=>u.slots).find(x=>x.id===s);return a.targetIntentId===i||a.targetSlotId===i}",[slot,iid])
  page.locator('#troupe [data-intent]').first.hover()
  assert page.is_visible('#enemySkillInfo.visible')
  page.mouse.move(1,1)
  for w,h in [(1440,900),(1280,720),(1920,1080)]:
   page.set_viewport_size(dict(width=w,height=h))
   page.wait_for_timeout(180)
   assert e('document.documentElement.scrollHeight<=innerHeight')
   assert e("""[...document.querySelectorAll('[data-intent]')].every(n=>{let r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})""")
   if os.getenv('QA_SHOTS'):page.screenshot(path='../reha'+str(w)+'.png')
  e("""()=>{let [q,p,o]=g.allies;for(let i=0;i<3;i++)g.summon(o,City.bird);g.summon(q,City.horse);g.endTurn();g.startTurn()}""")
  c('#autoAssign')
  page.wait_for_selector('.showtime',state='detached',timeout=12000)
  assert page.locator('#enemyFront [data-kind=bird]').count()==3
  if os.getenv('QA_SHOTS'):page.screenshot(path='../front.png')
  e("""()=>{let [q,p,o]=g.allies;Reha.damage(g,q,o,18)}""")
  c('#autoAssign')
  assert page.locator('#allyFront [data-kind=bird]').count()==3
  assert page.locator('#heroes [data-unit=ousia]').count()==1
  c('#reset');c('#confirmRestart')
  assert page.locator('.wake').count()==0
  assert not errs
  print('Reha OMEN OK')
 finally:
  print(errs)
  browser.close()
