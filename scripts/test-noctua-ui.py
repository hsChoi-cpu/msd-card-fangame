"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Noctua: training entry, art, codex text, immediate taunt named after its giver, keyword icon.
"""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('IDLE_SHOTS')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(4000)
 errs=[];bad=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.on('response',lambda r:bad.append(r.url) if r.status>=400 and 'favicon' not in r.url else None)
 page.add_init_script("""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');
 Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.5,opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}})""")
 c=page.click;e=page.evaluate
 shot=lambda name:page.screenshot(path=SHOTS+'/'+name+'.png') if SHOTS else None
 try:
  page.goto('http://127.0.0.1:5018/')
  c('#openCollection');c('[data-detail="noctua"]');c('[data-train="noctua"]')
  assert page.locator('[data-unit="noctua"] img').first.evaluate('i=>i.complete&&i.naturalWidth')==1254
  # A hand holding the taunt card, and one enemy attack.
  e("()=>{const u=g.getUnit('noctua');u.hand=[];g.createCard(u,Noctua.cards.lure);g.createCard(u,Noctua.cards.sever)}")
  page.locator('#heroes [data-slot]').first.click()
  page.locator('#hand').get_by_text('본녀에게 오시게나').first.click()
  c('[data-special-target="boss"]')
  taunt=page.locator('.unit-keywords [data-host="boss"][data-token="TAUNT"]:not(.reserved)')
  assert taunt.count()==1 and '도발-녹투아' in taunt.get_attribute('aria-label')
  assert '육참골단' in page.inner_text('#hand')
  e("()=>{g.boss.keywords.NOCTUA_HEMORRHAGE={potency:3,count:null,sourceId:'noctua'};g.apply(g.boss,'BLEED',{potency:4,count:3})}")
  page.locator('#heroes [data-slot]').first.click()
  icon=page.locator('.unit-keywords [data-host="boss"][data-token="NOCTUA_HEMORRHAGE"]')
  assert icon.inner_text().strip().endswith('3') and icon.locator('img').evaluate('i=>i.naturalWidth')==256
  shot('noctua-battle')
  c('#bossSprite');page.locator('#unitReportVitals [data-token="TAUNT"]').click()
  assert page.inner_text('#reportKeywordName')=='도발-녹투아'
  page.keyboard.press('Escape')
  if page.locator('#battleUnitDetail[open]').count():c('#closeUnitDetail')
  page.locator('[data-unit="noctua"]').first.click()
  c('[data-report-tab=keywords]');assert '과다출혈' in page.inner_text('#unitReportBody') and '최대 5' in page.inner_text('#unitReportBody')
  c('[data-report-tab=passives]')
  body=page.inner_text('#unitReportBody')
  for text in ['초감각','피와 고통의 희열','발도술','맹인','가학적인 본능의 해방']:assert text in body,text
  shot('noctua-passive');c('#closeUnitDetail')
  c('#autoAssign');c('#execute')
  page.wait_for_function("!battleArena.classList.contains('playing-turn')&&g.turn===2",timeout=45000)
  assert e("g.boss.keywords.TAUNT===undefined")
  # Codex entry: card text links the renamed taunt.
  page.goto('http://127.0.0.1:5018/');c('#openCollection');c('[data-detail="noctua"]');page.wait_for_timeout(300)
  shot('noctua-codex')
  link=page.locator('#collectionCard [data-report-keyword="TAUNT"]').first
  c('[data-collection-tab=deck]');c('[data-deck-card="noctua-lure"]');link.click();assert page.inner_text('#reportKeywordName')=='도발-녹투아'
  assert not errs and not bad,(errs,bad)
  print('녹투아 화면 통과')
 finally:browser.close()
