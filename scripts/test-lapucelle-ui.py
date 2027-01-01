"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
La Pucelle: training entry, hidden passive kept secret, the awakening, the space-cutting slash, clean exits.
"""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('IDLE_SHOTS') or os.getenv('SHOTS')
# Training fights one girl alone; the awakening needs a fallen teammate and a CALAMITY battle.
INIT="""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');
Object.defineProperty(window,'RaidEngine',{set(value){
  const Battle=value.RaidBattle;
  value.RaidBattle=class extends Battle{constructor(r,opt){
    super(()=>.5,window.plain?opt:{...opt,partyIds:['lapucelle','zeta'],maxPartySize:2,difficulty:'CALAMITY'});window.g=this;}};
  this.engine=value;
},get(){return this.engine}})"""
FOE="()=>{g.boss.intents=[{id:'i',ownerId:'boss',speed:9,targetId:'lapucelle',targetSlotId:g.getUnit('lapucelle').slots[0].id,card:{id:'m',name:'모의',type:'ATTACK',power:10,effects:[]}}]}"
LEFT="document.querySelectorAll('.saint-name,.saint-slash,.saint-flash,.saint-pieces>*').length+['saint-held','saint-still','saint-scene'].filter(x=>battleArena.classList.contains(x)).length+(document.querySelector('.battle-scenery').style.visibility?1:0)"
DONE="!battleArena.classList.contains('playing-turn')&&g.status==='PLANNING'&&g.turn===%d"
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 errs=[];bad=[]
 def open_page(**o):
  page=browser.new_page(viewport={'width':1440,'height':900},**o);page.set_default_timeout(6000)
  page.on('pageerror',lambda e:errs.append(str(e)))
  page.on('response',lambda r:bad.append(r.url) if r.status>=400 and 'favicon' not in r.url else None)
  page.add_init_script(INIT);page.goto('http://127.0.0.1:5018/');return page
 def train(page):
  page.click('#openCollection');page.click('[data-detail="lapucelle"]');page.click('[data-train="lapucelle"]')
 def doomed(page,hp=45):
  page.evaluate("hp=>{g.forceDeath(g.getUnit('zeta'),'시험');const u=g.getUnit('lapucelle');u.hp=hp;u.keywords={};u.mana=37}",hp)
 shot=lambda page,name:page.screenshot(path=SHOTS+'/lapucelle-'+name+'.png') if SHOTS else None
 try:
  page=open_page();e=page.evaluate;c=page.click
  # Codex and detail screen never mention the hidden passive's content.
  c('#openCollection');c('[data-detail="lapucelle"]');page.wait_for_timeout(300);shot(page,'codex')
  c('[data-collection-tab=passives]');text=page.inner_text('#collectionDetail');assert '■■-潛蕾' in text and '???' in text and '치유의 빛' in text
  c('[data-collection-tab=deck]');text+=page.inner_text('#collectionDetail');assert '칼등치기' in text
  assert '검성' not in text and '공간참' not in text
  page.goto('http://127.0.0.1:5018/');train(page)
  hero=page.locator('#heroes .battle-hero',has=page.locator('[data-unit="lapucelle"]'))
  assert hero.locator('img').first.evaluate('i=>i.complete&&i.naturalWidth')==1254 and 'saint' not in hero.get_attribute('class').split()
  # Special cards: only allies can be healed.
  e("()=>{const u=g.getUnit('lapucelle');u.hand=[];g.getUnit('zeta').hp=50;g.createCard(u,Lapucelle.cards.mend)}")
  hero.locator('[data-slot]').first.click();shot(page,'battle')
  page.locator('#hand').get_by_text('치유해드릴게요!').first.click()
  assert page.locator('[data-special-target]').evaluate_all('l=>l.map(x=>x.dataset.specialTarget)')==['lapucelle','zeta']
  c('[data-special-target="zeta"]');assert e("g.getUnit('zeta').hp")==74
  # The blow that wakes her: the scene plays inside the turn, then the light stays.
  doomed(page);e(FOE);c('#execute')
  page.wait_for_selector('.saint-name',state='attached',timeout=15000)
  assert e("battleArena.classList.contains('saint-held')&&getComputedStyle(battlePlayback).visibility")=='hidden'
  page.wait_for_timeout(2700);shot(page,'gather')
  page.wait_for_function("document.querySelector('.saint-name strong')?.getAnimations().some(a=>a.currentTime>600)");page.wait_for_timeout(900);shot(page,'name')
  assert page.inner_text('.saint-name strong')=='검성-潛蕾' and page.inner_text('.saint-name p')=='"검 하나에 기대어 오롯이 걸으며, 발걸음을 따라 공간을 베어낸다."'
  page.wait_for_function(DONE%2,timeout=30000);page.wait_for_timeout(1500);shot(page,'halo')
  assert e(LEFT)==0 and 'saint' in hero.get_attribute('class').split()
  assert e("getComputedStyle(document.querySelector('.saint .unit-sprite-image')).animationName")=='saint-halo'
  assert e("(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return d.some(x=>x)})(document.querySelector('.saint-motes'))")
  # Report: the passive is revealed and the new card belongs to the deck.
  page.locator('[data-unit="lapucelle"]').first.click();c('[data-report-tab=passives]');body=page.inner_text('#unitReportBody')
  assert '검성-潛蕾' in body and '■■' not in body and '파햐햐' in body;shot(page,'report')
  page.locator('#unitReportBody [data-report-keyword="c:lapucelle-sever"]').first.click();assert '공간참-搖' in page.inner_text('#reportKeywordPopover')
  page.keyboard.press('Escape')
  if page.locator('#battleUnitDetail[open]').count():c('#closeUnitDetail')
  # The slash: stillness, split backdrop, then shards with the damage.
  assert '공간참-搖' in page.inner_text('#hand')
  hp=e("()=>{g.boss.intents=[];const u=g.getUnit('lapucelle');u.hp=38;u.keywords={};const s=u.slots[0],c=u.hand.find(c=>c.id==='lapucelle-sever');g.assignCard(s.id,c.uid);g.targetUnit(s.id,'boss');return g.boss.hp}")
  c('#execute')
  page.wait_for_function("document.querySelectorAll('.saint-pieces>*').length===2",timeout=15000);page.wait_for_timeout(350);shot(page,'split')
  assert e("battleArena.classList.contains('saint-still')&&document.querySelector('.battle-scenery').style.visibility")=='hidden'
  page.wait_for_function("document.querySelectorAll('.saint-pieces>*').length>4");page.wait_for_timeout(240);shot(page,'shards')
  page.wait_for_function(DONE%3,timeout=30000)
  assert e(LEFT)==0 and e('g.boss.hp')==hp-50,(hp,e('g.boss.hp'))
  page.close()
  # Leaving at any point of either scene cleans up.
  page=open_page();e=page.evaluate
  for at in (300,2500,4600):
   train(page);doomed(page);e(FOE);page.click('#execute');page.wait_for_selector('.saint-name',state='attached',timeout=15000)
   page.wait_for_timeout(at);page.click('#toHome');page.wait_for_timeout(150);assert e(LEFT)==0,at
  for count in (2,5):
   train(page);doomed(page,40)
   e("()=>{const u=g.getUnit('lapucelle');g.emit('시험');g.boss.intents=[];const c=g.createCard(u,Lapucelle.cards.sever),s=u.slots[0];g.assignCard(s.id,c.uid);g.targetUnit(s.id,'boss')}")
   page.click('#execute');page.wait_for_function("n=>document.querySelectorAll('.saint-pieces>*').length>=n",arg=count,timeout=15000)
   page.click('#toHome');page.wait_for_timeout(150);assert e(LEFT)==0,count
  # Waking while the turn is being prepared plays it there, once.
  train(page);doomed(page,40);e("g.emit('시험')");page.locator('#heroes [data-slot]').first.click()
  page.wait_for_selector('.saint-name',state='attached');assert e('battleScreen.inert')
  page.wait_for_function("!document.querySelector('.saint-name')",timeout=15000);assert not e('battleScreen.inert') and e(LEFT)==0
  page.locator('#heroes [data-slot]').first.click();page.wait_for_timeout(200);assert page.locator('.saint-name').count()==0 and page.locator('.battle-hero.saint').count()==1
  page.close()
  # Reduced motion: a still caption, no particles.
  page=open_page(reduced_motion='reduce');e=page.evaluate
  train(page);doomed(page);e(FOE);page.click('#execute')
  page.wait_for_selector('.saint-name.static');assert '검성-潛蕾' in page.inner_text('.saint-name');shot(page,'reduced')
  page.wait_for_function("!document.querySelector('.saint-name')&&"+DONE%2,timeout=15000)
  assert page.locator('.battle-hero.saint').count()==1 and e(LEFT)==0
  assert not errs and not bad,(errs,bad)
  print('라퓌셀 화면 통과')
 finally:browser.close()
