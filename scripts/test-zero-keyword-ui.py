"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Keywords whose value is 0 stay out of the status icons, before, during and after a turn.
"""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('IDLE_SHOTS')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(3500)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.add_init_script("""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');
 Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.72,opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}});
 window.zeros=new Set;const watch=()=>{for(const t of document.querySelectorAll('.unit-keywords .token'))
   if(!(+t.dataset.value>0)&&!(+t.dataset.counted>0))zeros.add(t.dataset.token);requestAnimationFrame(watch)};requestAnimationFrame(watch)""")
 c=page.click;e=page.evaluate
 redraw=lambda:page.locator('#heroes [data-slot]').first.click()
 token=lambda unit,id:page.locator(f'.unit-keywords [data-host="{unit}"][data-token="{id}"]').count()
 def enter(index):
  page.goto('http://127.0.0.1:5018/');c('#openFormation')
  c('[data-raid-boss="%d"]'%index);c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
 try:
  # Boss resources: hidden at 0, back as soon as they rise, hidden again when spent.
  enter(1)
  assert e("g.displayKeywords(g.boss).EDEN_WORK.potency")==0
  assert token('boss','EDEN_WORK')==0 and token('union','UNION_MENTAL')==0
  if SHOTS:page.screenshot(path=SHOTS+'/zero.png')
  c('#bossSprite');assert page.locator('#unitReportVitals [data-token="EDEN_WORK"]').count()==0
  c('[data-report-tab=keywords]');assert '순조로운 업무' in page.inner_text('#unitReportBody');c('#closeUnitDetail')
  e("g.boss.keywords.EDEN_WORK.potency=2");redraw();assert token('boss','EDEN_WORK')==1
  e("g.boss.keywords.EDEN_WORK.potency=0");redraw();assert token('boss','EDEN_WORK')==0
  # Count-only stacks are still held.
  e("g.allies[0].keywords.HASTE={potency:0,count:99,sourceId:null}");redraw();assert token('whitney','HASTE')==1
  e("delete g.allies[0].keywords.HASTE")
  c('#autoAssign');c('#execute')
  page.wait_for_function("!battleArena.classList.contains('playing-turn')&&g.turn===2",timeout=45000)
  assert e("[...zeros]")==[],e("[...zeros]")
  # No held keyword at all keeps the existing empty label.
  e("g.allies[0].keywords={}");redraw()
  assert '상태이상 없음' in page.locator('#heroes article').first.inner_text()
  assert not errs,errs
  print('Zero keyword OK')
 finally:browser.close()
