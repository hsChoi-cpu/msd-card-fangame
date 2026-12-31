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
  import json,pathlib
  icons=json.loads(pathlib.Path('src/icons.ts').read_text().split('=',1)[1].strip().rstrip(';'))
  assert len(icons)==81
  files=['assets/keywords/'+f for f in icons.values()]+['assets/characters/idle/'+f.name for f in pathlib.Path('public/assets/characters/idle').glob('*.*') if f.suffix in ['.png','.webp']]
  assert e("""async list=>{for(const path of list){const im=new Image(); im.src=path;await im.decode();if(!im.naturalWidth)return false}return true}""",files)
  print('assets decoded',len(files))
  c('#homeSettings');c('#devUnlockRaids');c('#closeSettings');c('#openCollection')
  c('[data-detail="reaper"]');c('[data-collection-tab="summons"]')
  assert page.locator('#collectionDetailTab details').count()==2
  c('[data-collection-tab="passives"]')
  c('#collectionDetailTab [data-report-keyword="s:archer"]')
  assert page.inner_text('#reportKeywordName')=='혼령 궁수'
  c('[data-collection-tab="keywords"]')
  assert page.locator('#collectionDetailTab details').count()==3
  c('#closeCharacterDetail');c('[data-detail="skadi"]');c('[data-collection-tab="deck"]')
  c('.relation [data-report-keyword="c:skadi-pierce"]')
  assert '조준' in page.inner_text('#reportKeywordDefinition')
  c('#closeCharacterDetail');c('#collectionBack')
  c('#openFormation');c('[data-raid-boss="2"]');c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
  assert e('g.partyIds')==['ts','reaper','skadi']
  assert e('g.boss.hp')==624
  c('#bossSprite');c('[data-report-tab=keywords]')
  assert page.locator('#unitReportBody details').count()==2
  c('[data-report-tab=summons]');assert '잔향' in page.inner_text('#unitReportBody')
  c('#closeUnitDetail')
  e("""()=>{g.boss.hp=187;for(const d of engine.SPIRITS)g.summon(g.allies[1],d);g.endTurn();g.startTurn();
  g.endTurn();g.startTurn();g.summons[3].hp=13;
  for(const u of g.units())for(const id of engine.COUNTED_KEYWORDS)g.apply(u,id,{potency:2,count:3,immediate:true});
  g.allies[0].keywords.XENIA_LUCK={potency:1000,count:null};
  }""")
  c('#autoAssign')
  assert page.locator('#enemyFront article').count()==3
  assert page.locator('#allyFront article').count()==2
  for w,h in [(1920,1080),(1600,900),(1536,864),(1366,768),(1280,720)]:
   page.set_viewport_size(dict(width=w,height=h));page.wait_for_timeout(250)
   assert e('document.documentElement.scrollHeight<=innerHeight')
   assert e("""[...document.querySelectorAll('.front-line article')].every(a=>{
     const r=a.getBoundingClientRect(),s=a.querySelector('[data-auto]').getBoundingClientRect()
     return r.bottom<innerHeight && r.top>0 && Math.abs(s.height-s.width)<1 &&
       [...a.parentElement.children].every(b=>{
         const t=b.getBoundingClientRect()
         return a===b || r.bottom<=t.top+.1 || t.bottom<=r.top+.1 || r.right<=t.left+.1 || t.right<=r.left+.1
       })
   })""")
   if os.getenv('QA_SHOTS'):page.screenshot(path='../ui'+str(w)+'.png')
   page.locator('#enemyFront .unit-sprite').nth(1).click()
   assert '13 / 25' in page.inner_text('#unitReportVitals')
   assert e('document.querySelector("#battleUnitDetail").getBoundingClientRect().bottom<=innerHeight')
   c('#closeUnitDetail')
   print(w,'OK')
  page.locator('#heroes .more').first.hover()
  assert page.locator('.token-list .token').count()>0
  page.locator('.token-list .token').first.hover()
  page.wait_for_selector('#reportKeywordPopover:not(.hidden)')
  assert e('document.querySelector("#reportKeywordPopover").getBoundingClientRect().bottom<=innerHeight')
  page.mouse.move(0,0)
  assert not errs
 finally:
  print(errs)
  browser.close()
