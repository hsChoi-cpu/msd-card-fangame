"""Marian in the browser: fixed party, sleep, dreams, waking, permanent departure and defeat. Needs the built game on port 5018."""
import os
from playwright.sync_api import sync_playwright
SHOTS=os.environ.get('SHOTS')
INIT="""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');let engine;Object.defineProperty(window,'RaidEngine',{configurable:true,set(v){const B=v.RaidBattle;v.RaidBattle=class extends B{constructor(r,o){super(()=>.5,o);window.g=this}};engine=v},get(){return engine}})"""
MENU="[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.includes('메인으로')).click()"
# No boss action this turn, and the named girls reach the maximum at its end.
NEXT="""([ids,erosion])=>{g.boss.intents=[];for(const u of g.allies){const n=ids.includes(u.id)?9:0;
 if(n)u.keywords.MARIAN_CLOUD={potency:n,count:null,sourceId:'boss'};else delete u.keywords.MARIAN_CLOUD;
 if(n&&erosion)u.keywords.MARIAN_EROSION={potency:erosion,count:null,sourceId:'boss'}}}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 errors=[]
 def start(size=(1440,900),**kw):
  page=b.new_page(viewport={'width':size[0],'height':size[1]},**kw);page.set_default_timeout(8000);page.add_init_script(INIT)
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:errors.append(r.url) if r.status>=400 and 'favicon' not in r.url else None)
  page.goto('http://127.0.0.1:5018/');return page
 def shot(page,name,wait=350):
  if SHOTS:page.wait_for_timeout(wait);page.screenshot(path=f'{SHOTS}/{name}.png')
 def enter(page):
  page.click('#openFormation');page.click('[data-raid-boss="4"]');page.click('[data-difficulty="OMEN"]');page.click('#chooseRaid')
 def turn(page,ids,erosion=0):
  page.evaluate(NEXT,[ids,erosion]);now=page.evaluate('g.turn');page.click('#execute')
  page.wait_for_function("n=>(g.turn>n&&g.status==='PLANNING'||g.status==='LOST')&&!document.querySelector('.battle-playback-layer')",arg=now,timeout=20000)
 hero=lambda i:f'.battle-hero:has([data-unit="{i}"])'
 order=lambda page:page.locator('#partyOrder [data-member]').evaluate_all("list=>list.map(e=>e.dataset.member)")

 page=start();enter(page)
 assert order(page)==['noctua','montre'] and page.locator('#partyPicker button').count()==0
 page.click('[data-member="montre"]');page.keyboard.press('ArrowLeft');assert order(page)==['montre','noctua']
 shot(page,'m-party');page.click('#applyParty')
 assert page.evaluate('[g.partyIds.join(),g.boss.name,g.boss.maxHp]')==['montre,noctua','메리앤',580]
 page.wait_for_function("(i=>i.complete&&i.naturalWidth&&i.src.endsWith('marian-idle.webp'))(document.querySelector('#bossSprite img'))")
 assert page.locator('#battleArena.training-room').count()==1
 assert page.locator(hero('noctua')+' [data-token="MARIAN_CLOUD"] em').inner_text()=='1'
 assert page.locator('#hand .hand-card',has_text='정신 차려!').count()==1

 # Every dream can be read in advance from Marian's own window.
 page.click('#bossSprite');page.click('[data-report-tab="keywords"]')
 assert page.locator('#unitReportBody .dream').count()==0 and page.locator('#unitReportBody details').count()==5
 assert page.inner_text('[data-report-tab="gallery"]')=='꿈의 종류';page.click('[data-report-tab="gallery"]')
 assert page.locator('#unitReportBody .dream').count()==6 and page.locator('#unitReportBody .dream.nightmare').count()==3
 assert '현재 꾸는 중' not in page.inner_text('#unitReportBody');shot(page,'m-dreams')
 page.click('[data-report-tab="passives"]');page.click('[data-report-keyword="c:marian-wake"]')
 assert page.inner_text('#reportKeywordName')=='정신 차려!' and '마력 3' in page.inner_text('#reportKeywordDefinition')
 page.keyboard.press('Escape')
 if page.locator('#battleUnitDetail[open]').count():page.click('#closeUnitDetail')

 # Asleep: clouds, Zzz, slots kept but unusable, and the chosen dream in the tooltip.
 turn(page,['noctua'])
 asleep=page.locator(hero('noctua'));assert 'asleep' in asleep.get_attribute('class') and asleep.locator('.sleep-fx b').count()==3
 assert asleep.locator('.slot').count()==page.evaluate("g.getUnit('noctua').slots.length")>0
 for k in ('MARIAN_SLEEP','MARIAN_LAND'):assert asleep.locator(f'[data-token="{k}"] em').count()==0
 assert asleep.locator('[data-token="MARIAN_EROSION"] em').inner_text()=='1'
 assert page.evaluate("g.boss.intents.every(i=>i.targetId!=='noctua')")
 asleep.locator('[data-token="MARIAN_LAND"]').hover()
 text=page.inner_text('#reportKeywordDefinition');assert '현재 꾸고 있는 꿈\n-구름 위의 소풍' in text and '수면 해제 시 효과\n-자신의 마력을 6 회복함.\n-꿈구름 3 얻음.' in text,text
 assert page.locator('#reportKeywordDefinition .dream-name.sweet').count()==1
 assert page.evaluate("reportKeywordPopover.scrollHeight<=reportKeywordPopover.clientHeight+1");shot(page,'m-sleep')
 page.mouse.move(3,3)
 asleep.locator('.slot').first.click();assert page.locator('#hand .hand-card:not([disabled])').count()==0
 page.click('[data-unit="noctua"]');assert '녹투아' in page.inner_text('#unitReportName');shot(page,'m-sleep-detail');page.click('#closeUnitDetail')

 page.click('#bossSprite');page.click('[data-report-tab="gallery"]')
 assert page.locator('#unitReportBody .dream',has_text='현재 꾸는 중: 녹투아').locator('> strong').all_inner_texts()==['구름 위의 소풍'];shot(page,'m-dreams-live');page.click('#closeUnitDetail')

 # "정신 차려!" brings her back within the same turn.
 page.evaluate("g.getUnit('montre').mana=20;g.getUnit('noctua').mana=5")
 page.locator(hero('montre')+' .slot').first.click();page.locator('#hand .hand-card',has_text='정신 차려!').click()
 assert page.locator('[data-special-target]').evaluate_all("l=>l.map(e=>e.dataset.specialTarget)")==['noctua']
 page.click('[data-special-target="noctua"]')
 assert 'asleep' not in asleep.get_attribute('class') and asleep.locator('.sleep-fx').count()==0
 assert page.evaluate("[g.getUnit('noctua').mana,g.getUnit('noctua').keywords.MARIAN_CLOUD.potency]")==[11,3]
 asleep.locator('.slot').first.click();page.locator('#hand .hand-card:not([disabled])').first.click()
 assert page.locator(hero('noctua')+' .slot.equipped').count()==1;shot(page,'m-awake')

 # A nightmare, and waking at the end of the turn.
 page.evaluate("g.boss.hp=150");turn(page,['noctua']);asleep.locator('[data-token="MARIAN_LAND"]').hover()
 assert page.locator('#reportKeywordDefinition .dream-name.nightmare').inner_text()=='길 잃은 아이';shot(page,'m-nightmare');page.mouse.move(3,3)
 turn(page,[]);assert page.locator('.asleep,.sleep-fx').count()==0
 assert page.evaluate("g.getUnit('noctua').keywords.VULNERABLE.potency")==2

 # Third sleep: she fades away without counting as fallen and keeps her health.
 page.evaluate("g.getUnit('noctua').hp=77");turn(page,['noctua'],2)
 gone=page.locator(hero('noctua'));assert gone.get_attribute('class').split()==['battle-hero','departed']
 assert gone.locator('[data-token="MARIAN_ETERNAL"]').count()==1 and '77/' in gone.inner_text() and gone.locator('.slot').count()==0
 shot(page,'m-leaving',1700)
 # Redrawing must not replay the scene.
 page.wait_for_function("getComputedStyle(document.querySelector('.departed .unit-sprite-image')).opacity==='0'")
 page.locator(hero('montre')+' .slot').first.click()
 page.wait_for_timeout(60);assert page.evaluate("getComputedStyle(document.querySelector('.departed .unit-sprite-image')).opacity")=='0'
 shot(page,'m-left');page.click('[data-unit="noctua"]');assert '77 / ' in page.inner_text('#unitReportVitals');page.click('#closeUnitDetail')
 page.click('#autoAssign')
 turn(page,['montre'],2);assert page.evaluate("[g.status,g.allies.length]")==['LOST',0]
 assert '깊은 잠' in page.text_content('#combatLog') and page.is_visible('#returnToRaid');shot(page,'m-lost',900)

 # Starting again clears every state and every effect.
 page.evaluate(MENU);enter(page);page.click('#applyParty')
 assert page.locator('.departed,.asleep,.sleep-fx,.eternal-fx').count()==0 and page.evaluate("g.allies.length===2&&g.departed.length===0")
 page.close()

 # Everyone asleep at once is not a defeat, and the turn still resolves.
 page=start();enter(page);page.click('#applyParty');turn(page,['noctua','montre'])
 assert page.evaluate('g.status')=='PLANNING' and page.locator('.asleep').count()==2
 page.evaluate("for(const u of g.allies)u.dream='marian-dream-candy'");shot(page,'m-both')
 turn(page,[]);assert page.evaluate('g.status')=='PLANNING' and page.locator('.asleep').count()==0;page.close()

 # Without animation, and at other window sizes.
 for name,size,kw in(('calm',(1440,900),{'reduced_motion':'reduce'}),('short',(1280,640),{}),('tablet',(1024,768),{})):
  page=start(size,**kw);enter(page);page.click('#applyParty');turn(page,['noctua']);shot(page,'m-'+name)
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  if name=='calm':
   page.evaluate("for(const u of g.allies)u.dream='marian-dream-candy'");turn(page,['montre'],2);page.wait_for_timeout(60)
   assert page.evaluate("getComputedStyle(document.querySelector('.departed .unit-sprite-image')).opacity")=='0'
  page.close()

 # The codex shows the same dreams.
 page=start();page.click('#openCodex');page.click('[data-codex-boss="4"]');page.click('#codexDetail [data-collection-tab="keywords"]')
 assert page.locator('#codexDetailTab .dream').count()==0 and page.locator('#codexDetailTab .key-entry').count()==5
 page.click('#codexDetail [data-collection-tab="gallery"]');assert page.locator('#codexDetailTab .dream').count()==6
 shot(page,'m-codex');page.close()
 b.close();assert not errors,errors
print('PASS Marian: party order, sleep, dreams, waking, departure, defeat, restart')
