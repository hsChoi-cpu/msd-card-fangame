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
  c('#homeSettings');c('#devUnlockRaids');c('#closeSettings');c('#openCollection')
  assert page.locator('[data-detail]').count()>=9
  page.fill('#characterSearch','스카디')
  assert page.locator('[data-detail]').count()==1 and page.locator('[data-detail="skadi"]').count()==1
  page.fill('#characterSearch','')
  page.select_option('#keywordFilter',label='혼령')
  assert page.locator('[data-detail="reaper"]').count()==1 and page.locator('[data-detail="skadi"]').count()==0
  page.select_option('#keywordFilter','all')
  c('[data-detail="reaper"]');assert '산자와죽은자의경계에서외치는진혼곡' in page.inner_text('#characterDetailPanel')
  c('#closeCharacterDetail')
  c('#openTraining');c('[data-training-duo]')
  print(e('g.allies.map(u=>u.hand.map(c=>c.id))'))
  c('[data-card^="generated-skadi"]')
  c('[data-special-target="boss"]')
  assert e('g.kw(g.allies[0],"SKADI_STANCE")')==1
  c('[data-slot^="reaper"]')
  if not e('g.allies[1].hand.some(c=>c.id==="reaper-summon")'):
   c('#chooseTrainingCard');c('[data-training-card="reaper-summon"]')
  c('[data-card="reaper-0"],[data-card="reaper-1"]')
  c('#execute')
  page.wait_for_selector('#battleArena.playing-turn')
  assert not page.locator('#heroes .hero-slots').first.is_visible()
  page.wait_for_selector('#allyFront [data-auto]',timeout=23000)
  print('turn2',e('g.turn'),e('g.summons.map(u=>u.name)'))
  e("document.querySelector('#allyFront [data-slot]').focus()")
  assert page.locator('#allySkillInfo.visible').count()==1
  if e('g.summons[0].slots[0].targetIntentId'):
   assert page.locator('#enemySkillInfo.visible').count()==1
   print('pair OK')
  c('#allyFront .unit-sprite')
  assert '소환자' in page.inner_text('#unitReportVitals') and '마력' not in page.inner_text('#unitReportVitals')
  c('[data-report-tab=deck]'); print(page.inner_text('#unitReportCardEffect'))
  c('#closeUnitDetail')
  e("""()=>{const g=window.g; g.partyIds=['skadi','reaper','whitney','veronica','yvonne','xenia'];g.maxPartySize=6;g.reset();
   const me=g.allies[1]; for(let i=0;i<4;i++){
    const def={...engine.SPIRITS[i%2],id:'fixture'+i,maxHp:70,limit:4};
    const ally=g.summon(me,def),enemy=g.summon(g.boss,def);
    g.apply(ally,'VULNERABLE',{potency:1,count:2});g.apply(enemy,'BURN',{potency:1,count:3});
  }
  g.turn=5;g.startTurn();}""")
  c('#autoAssign')
  print('max',e('[g.friendlySlots().length,g.allIntents().length]'))
  for w,h in [(1440,900),(1280,720),(1920,1080)]:
   page.set_viewport_size(dict(width=w,height=h));page.wait_for_timeout(180)
   assert page.locator('#heroes article').count()==6 and page.locator('.front-line article').count()==8
   assert e("document.documentElement.scrollHeight<=innerHeight")
   assert e("""[...document.querySelectorAll('.front-line article')].every(a=>{
     const r=a.getBoundingClientRect(),s=a.querySelector('[data-auto]').getBoundingClientRect()
     return r.bottom<innerHeight && r.top>0 && Math.abs(s.height-s.width)<1 &&
       [...a.parentElement.children].every(b=>{
         const t=b.getBoundingClientRect()
         return a===b || r.bottom<=t.top+.1 || t.bottom<=r.top+.1 || r.right<=t.left+.1 || t.right<=r.left+.1
       })
   })""")
   print(w,e("""[...document.querySelectorAll('#allyFront article')].map(a=>[a.offsetHeight,a.offsetTop,a.querySelector('.unit-sprite').offsetHeight,a.querySelector('.slot').offsetWidth])"""))
  c('#enemyFront .unit-sprite')
  assert e("!!document.querySelector('.enemy-inspection[open]')")
  c('#closeUnitDetail')
  slot=e("g.allies.flatMap(a=>a.slots).find(s=>engine.isAttack(g.cardForSlot(s)?.type))?.id")
  print('attacker',slot)
  assert page.locator('[data-direct],.direct-target').count()==0
  # Every enemy summon can be aimed at by dragging an attack onto its own slot.
  for i in range(page.locator('#enemyFront [data-intent]').count()):
   intent=page.locator('#enemyFront [data-intent]').nth(i);iid=intent.get_attribute('data-intent')
   page.locator(f'#heroes [data-slot="{slot}"]').drag_to(intent)
   assert e("([s,i])=>{const a=g.allies.flatMap(u=>u.slots).find(x=>x.id===s);return a.targetIntentId===i||a.targetSlotId===i}",[slot,iid]),iid
  e("s=>g.aimAtSlot(s,g.allIntents().find(i=>i.ownerId.startsWith('summon-')).id)",slot)
  assert e("g.allies.some(u=>u.slots.some(s=>s.targetId?.startsWith('summon-')))")
  e("document.documentElement.classList.add('reduced-motion')")
  c('#execute')
  assert e("g.turn") == 7
  page.wait_for_selector('#autoAssign:enabled')
  for n in (1,2,3,4):
   e("""n=>{const g=window.g;g.reset();
   for(let i=0;i<n;i++){
    const def={...engine.SPIRITS[i%2],id:'extra'+i,limit:4};
    g.summon(g.allies[1],def);g.summon(g.boss,def);
   }
   g.startTurn();}""",n)
   c('#autoAssign')
   assert page.locator('.front-line article').count()==2*n
   assert e("document.documentElement.scrollHeight<=innerHeight")
  print('1–4 OK')
  print('errors',errs);assert not errs
 finally:
  if errs:print('errors',errs)
  browser.close()
