"""The battle report's portrait shows every character, boss, summon and the training dummy. Needs the built game on port 5018."""
import os
from playwright.sync_api import sync_playwright
SHOTS=os.environ.get('SHOTS')
INIT="""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');let engine;Object.defineProperty(window,'RaidEngine',{configurable:true,set(v){const B=v.RaidBattle;v.RaidBattle=class extends B{constructor(r,o){super(()=>.5,o);window.g=this}};engine=v},get(){return engine}})"""
MENU="[...document.querySelectorAll('button')].find(e=>e.offsetParent&&e.textContent.includes('메인으로')).click()"
# Share of the frame's pixels that the drawing actually covers.
COVER="""()=>{const f=document.querySelector('#unitReportPortrait'),i=f.querySelector('.night-art.ready img');if(!i)return 0;
 const a=f.getBoundingClientRect(),r=i.getBoundingClientRect(),c=document.createElement('canvas');c.width=a.width;c.height=a.height;
 const x=c.getContext('2d');x.drawImage(i,r.left-a.left,r.top-a.top,r.width,r.height);const d=x.getImageData(0,0,c.width,c.height).data;
 let n=0;for(let k=3;k<d.length;k+=4)if(d[k]>40)n++;return n/(c.width*c.height)}"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce');page.set_default_timeout(8000);page.add_init_script(INIT)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://127.0.0.1:5018/');seen={};whole=[]
 def look(unit,name):
  page.locator(f'#battleArena [data-unit="{unit}"]').first.click(force=True)
  page.wait_for_selector('#unitReportPortrait .night-art.ready',state='attached');seen[name]=page.evaluate(COVER)
  if page.evaluate("(()=>{const a=document.querySelector('#unitReportPortrait').getBoundingClientRect(),r=document.querySelector('#unitReportPortrait .night-art').getBoundingClientRect();return r.left>=a.left&&r.right<=a.right&&r.top>=a.top&&r.bottom<=a.bottom})()"):whole.append(name)
  if SHOTS:page.locator('#unitReportPortrait').screenshot(path=f'{SHOTS}/p-{name}.png')
  page.click('#closeUnitDetail')
 for boss in range(5):
  page.click('#openFormation');page.click(f'[data-raid-boss="{boss}"]');page.click('[data-difficulty="OMEN"]');page.click('#chooseRaid');page.click('#applyParty')
  look('boss',f'boss{boss+1}')
  for i in page.evaluate('g.partyIds'):look(i,i)
  page.evaluate(MENU)
 # Not part of any fixed party yet, so she is only reachable through training.
 page.click('#openCollection');page.click('[data-detail="lapucelle"]');page.click('#collectionPlate [data-train="lapucelle"]');look('lapucelle','lapucelle');page.evaluate(MENU)
 page.click('#openCollection');page.click('[data-detail="ousia"]');page.click('#collectionPlate [data-train="ousia"]');look('boss','dummy')
 page.evaluate("()=>{const a=g.allies[0];for(const d of [City.horse,City.bird,...RaidEngine.SPIRITS])g.front.spawn(a,d)}")
 page.locator('.battle-hero .slot').first.click()
 for i,k in page.evaluate("g.summons.map(u=>[u.id,u.summon.id])"):look(i,k)
 # Animals fit inside the frame.
 assert sorted(whole)==['bird','rocinante'],whole
 b.close();assert not errors,errors
 assert len(seen)==5+15+1+4,sorted(seen)
 low={k:round(v,2) for k,v in seen.items() if v<.2};assert not low,low
print('PASS report portraits',len(seen))
