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
  c('#openCollection')
  for id in ['quixote','pavel','ousia']:assert 'locked' in page.get_attribute('[data-detail="'+id+'"]','class')
  for id in ['quixote','pavel','ousia']:
   c('[data-detail="'+id+'"]');assert page.locator('[data-train]').count()==0 and page.inner_text('.hero-train')=='량아 레하 OMEN 클리어 시 해금'
  e('''()=>localStorage.setItem('magical-girls-city:raid-progress:v1',JSON.stringify({developerUnlock:true,extraClears:['3:OMEN']}))''')
  page.reload();c('#openCollection')
  for id in ['quixote','pavel','ousia']:assert 'owned' in page.get_attribute('[data-detail="'+id+'"]','class')
  c('[data-detail=quixote]');assert page.inner_text('[data-train=quixote]')=='훈련' and page.locator('[data-train=trio]').count()==1
  e('localStorage.clear()');page.reload()
  c('#homeSettings');c('#devUnlockRaids');c('#closeSettings')
  c('#openCollection')
  c('[data-detail="xenia"]');c('[data-collection-tab="passives"]')
  lines=page.locator('#collectionDetailTab .passive-entry').first.locator('.effect-line').all_inner_texts()
  assert lines[1].endswith('무효화 함.') and lines[2]=='(해당 카드의 [적중 시] 효과를 발동하지 않음.)',lines
  assert 'locked' in page.get_attribute('[data-detail="quixote"]','class')
  c('[data-detail="ousia"]');c('[data-collection-tab="gallery"]')
  assert page.locator('.artworks details').count()==10
  c('[data-collection-tab="deck"]');assert page.locator('.deck-grid').first.locator('.deck-card').count()==7 and page.locator('.deck-card').count()==17
  def train(id):
   c('[data-detail="'+id+'"]');c('[data-train="'+id+'"]')
   page.wait_for_selector('[data-unit="'+id+'"] img')
  train('quixote')
  assert 'mounted' in page.get_attribute('[data-unit="quixote"] img','src')
  c('[data-unit="quixote"]');assert '40/40' in page.inner_text('#unitReportVitals')
  c('[data-report-tab="summons"]');assert '뒷발차기' in page.inner_text('#unitReportBody')
  body=page.inner_text('#unitReportBody');assert '가다듬기' in body and '방어 · 위력 5' in body and '보호 1 얻음. 다음 턴 시작 시 위력 증가 1 얻음.' in body
  assert page.locator('#unitReportBody [data-report-keyword="c:v610-compose"]').count()>=1
  page.keyboard.press('Escape')
  c('.hand-card:has-text("가라!")')
  assert 'mounted' not in page.get_attribute('[data-unit="quixote"] img','src')
  assert page.locator('[data-kind="rocinante"]').count()==1
  # No slower enemy slot: the guard card is on its slot and in its tooltip.
  e("()=>{const h=g.summons[0];g.boss.intents.forEach(i=>i.speed=99);g.front.prepare(h);g.front.plan(h)}")
  page.locator('#heroes [data-slot]').first.click()
  page.hover('[data-kind="rocinante"] [data-slot]')
  tip=page.inner_text('#allySkillInfo');assert '가다듬기' in tip and '위력 5' in tip,tip
  if os.getenv('IDLE_SHOTS'):page.screenshot(path=os.getenv('IDLE_SHOTS')+'/compose.png')
  print('rider passed')
  page.reload();c('#openCollection');train('ousia')
  page.hover('.canvas-strip');assert page.locator('.canvas-strip aside div').count()==10
  c('#galleryButton');assert page.locator('#unitReportBody .artworks details').count()==10
  page.keyboard.press('Escape')
  e("""()=>{let o=g.allies[0];o.canvas=[0,1];for(let k of City.colors)o.keywords[k].potency=6;
  o.hand=[];for(let c of ['red','blue','yellow','repaint'])g.createCard(o,CityData.cards[c])}""")
  c('[data-slot^="ousia"]')
  assert page.locator('.canvas-strip aside div').count()==3
  assert '절규' in page.get_attribute('.hand-card:has-text("붉은 붓질")','title')
  c('.hand-card:has-text("덧칠하기")');c('#cancelSpecialTarget')
  assert e('g.allies[0].canvas')==[0,1] and e('g.allies[0].mana')==28
  c('.hand-card:has-text("덧칠하기")');c('[data-special-target="PAINT_YELLOW"]')
  assert e('g.allies[0].canvas')==[0,2] and e('g.allies[0].mana')==27
  c('[data-token="CANVAS"]');assert '황색' in page.inner_text('#reportKeywordDefinition')
  assert page.locator('.paint-cell').all_text_contents()==['적색','황색','빈칸']
  # Scroll an overflowing hand in both directions, then equip the final card.
  e("""()=>{let o=g.allies[0];o.hand=[];o.canvas=[0,2];
    for(let i=0;i<15;i++)g.createCard(o,CityData.cards[i===14?'blue':'red'])}""")
  c('[data-slot^="ousia"]')
  page.locator('.hand-card .card-title').first.hover()
  assert e("getComputedStyle(hand).pointerEvents==='auto' && hand.scrollWidth>hand.clientWidth")
  page.mouse.wheel(0,10000)
  page.wait_for_function('hand.scrollLeft+hand.clientWidth>=hand.scrollWidth-1')
  page.mouse.wheel(0,-10000)
  page.wait_for_function('hand.scrollLeft===0')
  page.mouse.wheel(10000,0)
  page.wait_for_function('hand.scrollLeft+hand.clientWidth>=hand.scrollWidth-1')
  page.locator('.hand-card').last.click()
  assert e('hand.scrollLeft>0')
  print('hand passed')
  # Verify the strip changes before playback ends.
  e("""()=>{window.updates=[];new MutationObserver(()=>{
    updates.push([document.querySelector('#battleArena').classList.contains('playing-turn'),
      ...Array.from(document.querySelectorAll('.paint-cell'),s=>s.textContent)])
  }).observe(document.querySelector('#atelier'),{childList:true,subtree:true})}""")
  c('#execute')
  page.wait_for_function("updates.some(a=>a[0]&&a.slice(1).join()==='적색,황색,청색')",timeout=10000)
  page.wait_for_function("updates.some(a=>a.slice(1).join()==='빈칸,빈칸,빈칸')",timeout=10000)
  print('atelier passed')
  page.reload();c('#openCollection');train('ousia')
  e("""()=>{const o=g.allies[0];o.mana=o.maxMana;window.field=g.createCard(o,CityData.cards.field).uid}""")
  c('[data-slot^=ousia]');page.locator('[data-card="'+e('field')+'"]').first.click()
  page.wait_for_selector('#allyFront [data-kind=bird]')
  assert page.locator('#allyFront [data-kind=bird] [data-auto]').count()==3
  if os.getenv('QA_SHOTS'):page.wait_for_timeout(300);page.screenshot(path='../birds.png')
  print('birds passed')
  page.reload();c('#openCollection');train('pavel')
  assert page.locator('[data-token="CONCEALED_NEEDLE"]').count()==1
  page.reload();c("#openCollection");c("[data-detail=pavel]");c("[data-train=trio]")
  assert e("g.partyIds")==["quixote","pavel","ousia"]
  c("[data-slot^=ousia]");page.wait_for_selector("#galleryButton")
  c("[data-slot^=pavel]");assert not page.is_visible("#galleryButton")
  assert not errs,errs
  print('Pavel passed, no page errors')
 finally:
  print(errs)
  browser.close()
