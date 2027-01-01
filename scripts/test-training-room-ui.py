"""OMEN and training use the white hall; CALAMITY keeps the city. Needs the built game on port 5018."""
import os
from playwright.sync_api import sync_playwright
SHOTS=os.environ.get('SHOTS')
INIT="""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');let engine;Object.defineProperty(window,'RaidEngine',{configurable:true,set(v){const B=v.RaidBattle;v.RaidBattle=class extends B{constructor(r,o){super(()=>.5,o);window.g=this}};engine=v},get(){return engine}})"""
ROOM="[getComputedStyle(document.querySelector('.battle-scenery')).backgroundImage.includes('training-room'),getComputedStyle(document.querySelector('.scenery-road')).display]"
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 errors=[]
 def start(size=(1440,900)):
  page=b.new_page(viewport={'width':size[0],'height':size[1]});page.set_default_timeout(8000);page.add_init_script(INIT)
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:errors.append(r.url) if r.status>=400 and 'favicon' not in r.url else None)
  page.goto('http://127.0.0.1:5018/');return page
 def shot(page,name):
  if SHOTS:page.wait_for_timeout(350);page.screenshot(path=f'{SHOTS}/{name}.png')
 def raid(page,level,boss=0):
  page.click('#openFormation');page.click(f'[data-raid-boss="{boss}"]');page.click(f'[data-difficulty="{level}"]');page.click('#chooseRaid');page.click('#applyParty')
 def train(page,hero,kind=None):
  page.click('#openCollection');page.click(f'[data-detail="{hero}"]');page.click(f'#collectionPlate [data-train="{kind or hero}"]')
 def sprite(page):
  page.wait_for_function("(i=>i&&i.complete&&i.naturalWidth>0)(document.querySelector('#bossSprite img'))")
  return page.get_attribute('#bossSprite img','src')
 city=[False,'block'];room=[True,'none']

 # The hall follows the battle, also when one page goes through all three kinds in turn.
 page=start();raid(page,'CALAMITY');assert page.evaluate(ROOM)==city and 'abaddon' in sprite(page)
 page.click('#backToMenu') if page.locator('#backToMenu').count() else page.evaluate("[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.includes('메인으로')).click()")
 raid(page,'OMEN');assert page.evaluate(ROOM)==room and 'abaddon' in sprite(page)
 page.evaluate("[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.includes('메인으로')).click()")
 train(page,'montre');assert page.evaluate(ROOM)==room and sprite(page).endswith('training-dummy.svg')
 assert page.evaluate("[g.boss.name,g.boss.maxHp]")==['훈련 표적',300]
 page.click('#autoAssign');shot(page,'r-train')
 page.click('#bossSprite');assert page.locator('#battleUnitDetail[open] img[src$="training-dummy.svg"]').count()>=1
 shot(page,'r-detail');page.click('#closeUnitDetail')
 page.evaluate("[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.includes('메인으로')).click()")
 raid(page,'CALAMITY');assert page.evaluate(ROOM)==city and 'abaddon' in sprite(page);page.close()

 # Clash focus and time stop recolor the hall with the sprites.
 page=start();raid(page,'OMEN',2);page.click('#autoAssign');page.click('#execute');page.wait_for_selector('.clash-focus',timeout=15000)
 page.wait_for_function("getComputedStyle(document.querySelector('.battle-scenery')).filter.includes('grayscale(1)')");shot(page,'r-clash');page.close()
 page=start();train(page,'montre');page.evaluate("g.getUnit('montre').keywords.MONTRE_SECOND={potency:12,count:null,sourceId:'montre'}")
 page.evaluate("g.createCard(g.getUnit('montre'),g.getUnit('montre').deck.concat(g.getUnit('montre').hand).find(c=>c.id==='montre-stop'))")
 page.click('#autoAssign');page.locator('#hand .hand-card',has_text='스탑').first.click()
 page.wait_for_function("battleArena.classList.contains('time-stopped')")
 page.wait_for_function("['.battle-scenery','#bossSprite img'].every(q=>getComputedStyle(document.querySelector(q)).filter.includes('invert(1)'))")
 page.wait_for_function("!document.querySelector('.time-wave')");shot(page,'r-stop');page.close()

 # No sideways scrolling; in a short window the dummy is also fully visible.
 # Portrait phones already give the enemy column almost no width, so only the scrolling is checked there.
 for name,size in(('short',(1280,640)),('phone',(390,844))):
  page=start(size);train(page,'skadi','duo');sprite(page);shot(page,'r-'+name)
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),name
  if name=='short':assert page.evaluate("(()=>{const a=battleArena.getBoundingClientRect(),s=bossSprite.getBoundingClientRect();return s.width>60&&s.top>=a.top&&s.bottom<=a.bottom+1&&s.left>=a.left&&s.right<=a.right+1})()"),name
  page.close()
 b.close();assert not errors,errors
print('PASS training hall for OMEN and training, city for CALAMITY, dummy target')
