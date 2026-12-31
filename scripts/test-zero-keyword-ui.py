"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Status icons: nothing at 0 except ammunition, and faint separate icons for keywords reserved for the next turn.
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
   if(!t.dataset.reserved&&t.dataset.token!=='TS_AMMO'&&(!(+t.dataset.value>0)||t.dataset.counted==='0'))zeros.add(t.dataset.token);requestAnimationFrame(watch)};requestAnimationFrame(watch)""")
 c=page.click;e=page.evaluate
 redraw=lambda:page.locator('#heroes [data-slot]').first.click()
 token=lambda unit,id:page.locator(f'.unit-keywords [data-host="{unit}"][data-token="{id}"]:not(.reserved)').count()
 reserved=lambda unit,id:page.locator(f'.unit-keywords [data-host="{unit}"][data-token="{id}"].reserved')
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
  # The engine removes a counted keyword as soon as either value reaches 0.
  for change in ['{potency:-2}','{count:-3}']:
   e("g.apply(g.boss,'RUPTURE',{potency:2,count:3})");redraw();assert token('boss','RUPTURE')==1
   e("g.modifyKeyword(g.boss,'RUPTURE',%s)"%change);redraw()
   assert e("!g.boss.keywords.RUPTURE") and token('boss','RUPTURE')==0
  e("g.apply(g.allies[0],'POWER_UP',{potency:0,count:99,immediate:true})");assert e("!g.allies[0].keywords.POWER_UP")
  c('#autoAssign');c('#execute')
  page.wait_for_function("!battleArena.classList.contains('playing-turn')&&g.turn===2",timeout=45000)
  assert e("[...zeros]")==[],e("[...zeros]")
  # No held keyword at all keeps the existing empty label.
  e("g.allies[0].keywords={}");redraw()
  assert '상태이상 없음' in page.locator('#heroes article').first.inner_text()
  # Reserved keywords: own faint icon, reservations of one keyword added up, merged into the held stack next turn.
  enter(2)
  e('''()=>{const s=g.allies[2];g.apply(s,'RUPTURE',{potency:2,count:2});g.reserveKeyword(s,'RUPTURE',1);
    g.reserveKeyword(s,'ATTACK_UP',1);g.reserveKeyword(s,'ATTACK_UP',2,1);g.reserveKeyword(s,'PARALYSIS',1)}''');redraw()
  held=page.locator('.unit-keywords [data-host="skadi"][data-token="RUPTURE"]:not(.reserved)')
  assert held.inner_text().split()[-2:]==['2','2'] or held.locator('b').inner_text()+held.locator('i').inner_text()=='22'
  assert reserved('skadi','RUPTURE').count()==1 and reserved('skadi','RUPTURE').locator('b').inner_text()=='1'
  assert reserved('skadi','RUPTURE').locator('i').count()==0
  assert reserved('skadi','ATTACK_UP').count()==1 and reserved('skadi','ATTACK_UP').locator('b').inner_text()=='3'
  assert reserved('skadi','RUPTURE').evaluate('n=>+getComputedStyle(n).opacity')<.6 and held.evaluate('n=>+getComputedStyle(n).opacity')==1
  reserved('skadi','RUPTURE').click();assert '다음 턴 시작 시 위력 1 얻음' in page.inner_text('#reportKeywordDefinition');page.keyboard.press('Escape')
  if SHOTS:page.screenshot(path=SHOTS+'/reserved.png')
  c('.unit-sprite[data-unit="skadi"]');assert page.locator('#unitReportVitals .token.reserved').count()==3;c('#closeUnitDetail')
  # Ammunition stays visible at 0.
  e("g.allies[0].keywords.TS_AMMO.potency=0");redraw()
  assert page.locator('.unit-keywords [data-host="ts"][data-token="TS_AMMO"] em').inner_text()=='0'
  # Reserved haste shows what T.S. will really gain: base value times gear, for each reservation.
  e("()=>{const t=g.allies[0];t.keywords.TS_GEAR.potency=3;delete t.keywords.HASTE;g.reserveKeyword(t,'HASTE',1);g.reserveKeyword(t,'HASTE',2,1);g.reserveKeyword(g.allies[1],'HASTE',2)}");redraw()
  assert reserved('ts','HASTE').locator('b').inner_text()=='9' and reserved('reaper','HASTE').locator('b').inner_text()=='2'
  assert e("g.allies[0].pending.filter(p=>p.id==='HASTE').map(p=>p.potency)")==[1,2]
  gained=e("()=>{const t=g.allies[0];g.activatePending(t);return t.keywords.HASTE.potency}");assert gained==9,gained
  e("()=>{g.endTurn();g.startTurn()}");redraw()
  assert e("g.allies[2].keywords.RUPTURE.potency")==3 and page.locator('.unit-keywords [data-host="skadi"].reserved').count()==0
  assert token('skadi','RUPTURE')==1
  # Xenia's depletion is reserved outside the shared list.
  enter(0)
  e("()=>{const x=g.getUnit('xenia');x.keywords.XENIA_LUCK.potency=5;Xenia.negate(g,x,1)}");redraw()
  assert reserved('xenia','XENIA_DEPLETION').count()==1 and token('xenia','XENIA_LUCK')==0
  assert not errs,errs
  print('Zero keyword OK')
 finally:browser.close()
