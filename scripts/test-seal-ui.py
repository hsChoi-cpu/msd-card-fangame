"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/. Set SEAL_SHOTS to save screenshots."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900},device_scale_factor=2)
 page.set_default_timeout(3500)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.add_init_script("""Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.72, opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}})""")
 page.goto('http://127.0.0.1:5018/')
 page.evaluate("()=>localStorage.setItem('magical-girls-city:raid-progress:v1',JSON.stringify({developerUnlock:true}))")
 page.reload()
 c=page.click
 c('#openFormation');c('[data-raid-boss="1"]');c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
 def passives(unit):
  page.locator(f'[data-unit="{unit}"]').first.click();c('[data-report-tab="passives"]')
 passives('whitney')
 assert page.locator('.seal-chains').count()==0
 c('#closeUnitDetail')
 page.evaluate("()=>{g.getUnit('whitney').keywords.EDEN_CHAIN={potency:1,count:null,sourceId:'boss'}}")
 passives('whitney')
 sealed=page.locator('.sealed-passive')
 assert sealed.count() and page.locator('.seal-chains').count()==sealed.count()
 page.mouse.move(5,5);page.wait_for_timeout(350)
 if os.getenv('SEAL_SHOTS'):page.screenshot(path=os.getenv('SEAL_SHOTS')+'/seal.png')
 for i in range(sealed.count()):
  # Every entry has an X and at least four horizontal chains spanning its own box.
  r=sealed.nth(i).evaluate('''el=>{const s=el.querySelector('.seal-chains'),a=el.getBoundingClientRect(),b=s.getBoundingClientRect();
    const l=[...s.querySelectorAll('g')].map(g=>['x1','y1','x2','y2'].map(k=>g.firstChild[k].baseVal.value));
    return {fit:Math.abs(a.width-b.width)<2&&Math.abs(a.height-b.height)<2,flat:l.filter(v=>v[1]===v[3]&&v[2]-v[0]>a.width-2).length,cross:l.filter(v=>Math.abs(v[3]-v[1])>a.height-2).length}}''')
  assert r['fit'] and r['flat']>=4 and r['cross']==2,r
 # Chains never block keyword links, and fade while the entry is being read.
 sealed.first.hover();page.wait_for_timeout(350)
 assert float(page.locator('.seal-chains').first.evaluate('e=>getComputedStyle(e).opacity'))<.3
 if os.getenv('SEAL_SHOTS'):page.screenshot(path=os.getenv('SEAL_SHOTS')+'/seal-hover.png',scale='css')
 sealed.first.locator('[data-report-keyword]').first.click()
 assert page.is_visible('#reportKeywordPopover')
 assert not errs,errs
 print('Seal OK')
 browser.close()
