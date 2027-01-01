"""Main menu, boss selection and formation. Serve dist on port 5018 first."""
import json,os
from playwright.sync_api import sync_playwright
URL='http://127.0.0.1:5018/'
KEY='magical-girls-city:raid-progress:v1'
SHOTS=os.environ.get('SHOTS')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 errors=[]
 def open_page(save=None,size=(1440,900),**kw):
  page=browser.new_page(viewport={'width':size[0],'height':size[1]},**kw)
  page.set_default_timeout(6000);page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("""if(!sessionStorage.seeded){sessionStorage.seeded=1;const s=%s;if(s)localStorage.setItem('%s',JSON.stringify(s));}
   let engine;Object.defineProperty(window,'RaidEngine',{configurable:true,set(v){const B=v.RaidBattle;v.RaidBattle=class extends B{constructor(...a){super(...a);window.g=this}};engine=v},get(){return engine}});"""%(json.dumps(save),KEY))
  page.goto(URL);return page
 def shot(page,name):
  if SHOTS:page.mouse.move(3,300);page.wait_for_timeout(450);page.screenshot(path=f'{SHOTS}/{name}.png')
 angle=lambda page:page.evaluate("raidMarker.style.getPropertyValue('--marker-angle')")
 party=lambda page:page.locator('.order-copy strong').all_inner_texts()
 # Visible, inside the window, and not covering each other.
 def clear(page,selectors,pairs=()):
  return page.evaluate("""([list,pairs])=>{const box=s=>document.querySelector(s).getBoundingClientRect(),bad=[];
   for(const s of list){const b=box(s);if(!b.width||!b.height||b.left<-1||b.top<-1||b.right>innerWidth+1||b.bottom>innerHeight+1)bad.push([s,b.left,b.top,b.right,b.bottom].join(' '))}
   for(const [a,b] of pairs){const x=box(a),y=box(b);if(x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1)bad.push(a+' overlaps '+b)}
   for(const el of document.querySelectorAll('.screen:not(.hidden) :is(button,h2,h3,p,small,strong)'))if(el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).display!=='inline'&&!el.matches('.party-keywords,.line-unit,.home-battle,.raid-node,.party-face'))bad.push('clipped '+(el.id||el.className||el.tagName)+' '+el.scrollWidth+'>'+el.clientWidth);
   return bad}""",[selectors,pairs])
 ready="[...document.querySelectorAll('.screen:not(.hidden) .night-art')].every(a=>a.classList.contains('ready'))"

 # New save: the first OMEN's party appears, every boss but the first is locked.
 page=open_page()
 page.wait_for_function(ready)
 seen=set()
 for _ in range(3):
  seen.add(page.inner_text('#homeHeroName'));page.click('#homeSwap')
 assert seen=={'제타','이본느','제니아'},seen
 assert page.inner_text('#homeNext')=='다음 상대 · 아바돈' and page.inner_text('#homeProgress').strip()=='OMEN 0 / 5 클리어'
 assert not page.is_visible('.masthead')
 page.click('#openFormation')
 assert angle(page)=='-48deg' and page.locator('.raid-node.locked').count()==11
 assert page.locator('[data-difficulty]').count()==2
 page.click('[data-raid-boss="1"]')
 assert page.is_disabled('#chooseRaid') and 'CALAMITY' in page.inner_text('#raidNotice') and page.locator('#raidArt.locked').count()==1
 page.click('#raidToHome');page.click('#openCodex');assert not page.is_visible('.masthead');page.click('#codexBack')
 page.click('#openCollection');page.click('#collectionBack');assert page.is_visible('#homeScreen')
 page.close()

 # 2 degrees for each clear, ending at the top, where OBLIVION opens.
 page=open_page({'regularClears':1,'announcedClears':0})
 page.click('#openFormation');page.wait_for_function("raidMarker.style.getPropertyValue('--marker-angle')==='-46deg'");page.close()
 for clears,expect in ((1,'-46deg'),(12,'-24deg'),(23,'-2deg')):
  page=open_page({'regularClears':clears,'announcedClears':clears});page.click('#openFormation');assert angle(page)==expect,(clears,angle(page))
  if clears==12:shot(page,'n-raid12')
  page.close()
 page=open_page({'regularClears':24,'announcedClears':23})
 page.click('#openFormation');assert page.locator('[data-difficulty="OBLIVION"]').count()==0
 page.wait_for_selector('[data-difficulty="OBLIVION"]');assert angle(page)=='0deg' and 'OBLIVION' in page.inner_text('#raidNotice')
 assert page.locator('.raid-node i.done').count()==24
 shot(page,'n-raid24');page.close()

 # Order: mouse drag, press without movement, keyboard, and the battle that follows.
 page=open_page({'developerUnlock':True})
 page.click('#openFormation');page.click('[data-raid-boss="2"]');page.click('#chooseRaid');page.wait_for_function(ready)
 assert party(page)==['티에스','리퍼','스카디'] and page.inner_text('#formationRaid strong')=='아브락사스'
 def drag(a,b):
  A=page.locator(f'[data-member="{a}"] .order-copy').bounding_box();B=page.locator(f'[data-member="{b}"] .order-copy').bounding_box()
  page.mouse.move(A['x']+20,A['y']+8);page.mouse.down();page.mouse.move((A['x']+B['x'])/2,A['y'],steps=4);page.mouse.move(B['x']+20,B['y']+8,steps=4);page.mouse.up()
 drag('skadi','ts');assert party(page)==['스카디','티에스','리퍼'],party(page)
 drag('skadi','reaper');assert party(page)==['티에스','리퍼','스카디'],party(page)
 page.click('[data-member="reaper"]');assert '리퍼' in page.inner_text('#partyInfo') and party(page)==['티에스','리퍼','스카디']
 page.keyboard.press('ArrowLeft');page.keyboard.press('ArrowLeft');assert party(page)==['리퍼','티에스','스카디']
 assert page.evaluate("document.activeElement.dataset.member")=='reaper'
 assert page.locator('#partyPicker button').count()==0
 page.click('#applyParty');assert page.evaluate('g.partyIds')==['reaper','ts','skadi'] and page.evaluate("getComputedStyle(nightCity).display")=='none'
 page.click('#backToParty');assert party(page)==['리퍼','티에스','스카디'];page.click('#formationToRaid');assert page.is_visible('#raidScreen')
 page.close()

 # CALAMITY: opens after the OMEN, takes a free party of owned heroes, and its clear opens the next boss.
 page=open_page({'regularClears':1,'announcedClears':1})
 page.click('#openFormation');page.click('[data-raid-boss="0"]')
 assert page.get_attribute('[data-difficulty="CALAMITY"]','aria-pressed')=='true' and '도전 가능' in page.inner_text('[data-difficulty="CALAMITY"]')
 page.click('#chooseRaid');assert party(page)==['제타','이본느','제니아'] and page.locator('.party-face').count()==3
 page.wait_for_function(ready);shot(page,'n-calamity')
 page.click('[data-party="yvonne"]');assert party(page)==['제타','제니아']
 page.click('#applyParty');assert page.evaluate('[g.partyIds.join(),g.boss.name,g.boss.maxHp]')==['zeta,xenia','아바돈',559]
 page.evaluate("()=>{g.boss.hp=1}");page.click('#autoAssign');page.click('#execute')
 page.wait_for_selector('#returnToRaid:not(.hidden)',timeout=30000)
 assert page.evaluate(f"JSON.parse(localStorage.getItem('{KEY}')).regularClears")==2
 page.click('#returnToRaid');page.click('[data-raid-boss="1"]');assert page.is_enabled('#chooseRaid')
 page.close()

 # Free formation with every owned hero on a boss whose fixed party is removed here only.
 page=open_page({'developerUnlock':True,'extraClears':['0:OMEN','2:OMEN']})
 page.evaluate("RaidCampaign.bosses[1].encounters.OMEN.fixedParty=undefined")
 page.click('#openFormation');page.click('[data-raid-boss="2"]');page.click('[data-difficulty="OMEN"]');page.click('#chooseRaid');page.click('#formationToRaid')
 page.click('[data-raid-boss="1"]');page.click('[data-difficulty="OMEN"]');page.click('#chooseRaid')
 before=party(page);assert len(before)==3
 page.click('.party-face[aria-pressed=true] >> nth=0');assert len(party(page))==2 and page.locator('.line-empty').count()==1
 page.click('[data-party="skadi"]');assert party(page)[-1]=='스카디' and '스카디' in page.inner_text('#partyInfo')
 page.click('.party-face[aria-pressed=false] >> nth=0',force=True);assert len(party(page))==3 and page.is_visible('#toast')
 page.wait_for_function(ready);shot(page,'n-free');page.close()

 # Settings on the main menu keep working.
 page=open_page({'regularClears':1,'announcedClears':1});assert page.inner_text('#homeNextLevel')=='OMEN · 잠김'
 page.click('#homeSettings');page.click('#devUnlockRaids');page.click('#closeSettings');assert page.inner_text('#homeNextLevel')=='OMEN';page.close()

 problems=[]
 for size in ((1440,900),(1280,720),(1366,768),(1920,1080),(1024,768),(2560,1080)):
  page=open_page({'developerUnlock':True,'extraClears':['%d:OMEN'%i for i in range(5)]},size,device_scale_factor=2 if size[0]==1440 else 1);page.wait_for_function(ready)
  tag='%dx%d'%size
  for _ in range(12):
   page.wait_for_function(ready)
   problems+=[(tag,page.inner_text('#homeHeroName'),x) for x in clear(page,['.home-title','.home-nav','.home-voice','.home-progress','#homeSettings'],[['.home-nav','.home-title'],['.home-nav','.home-progress'],['.home-nav','.home-hero'],['.home-title h2','.home-hero']])]
   page.click('#homeSwap')
  page.wait_for_function(ready)
  shot(page,'n-home-'+tag)
  page.click('#openFormation')
  for boss in range(5):
   page.click(f'[data-raid-boss="{boss}"]');page.wait_for_function(ready)
   problems+=[(tag,'raid%d'%boss,x) for x in clear(page,['.raid-ring','.raid-panel','#raidScreen .night-top','#chooseRaid'],[['.raid-ring','.raid-panel'],['#raidScreen .night-top','[data-raid-boss="10"]'],['.raid-panel h3','#raidDifficulties']])]
   if size[0] in(1440,1024):shot(page,f'n-raid{boss}-'+tag)
   page.click('[data-difficulty="OMEN"]');page.click('#chooseRaid');page.wait_for_function(ready)
   problems+=[(tag,'form%d'%boss,x) for x in clear(page,['.formation-dock','.formation-raid','.party-line','#applyParty','#formationScreen .night-top'],[['.formation-dock','.order-copy'],['#formationScreen .night-top','.formation-raid'],['.line-unit:last-child .order-copy','.formation-foe .night-art']])]
   if size[0] in(1440,1024):shot(page,f'n-form{boss}-'+tag)
   page.click('#formationToRaid')
  page.close()
 assert not problems,'\n'.join(map(str,problems))

 # Phone: one scrolling column, no sideways scrolling, every control reachable by touch.
 for size in ((390,844),(844,390)):
  page=open_page({'developerUnlock':True},size,has_touch=True,is_mobile=True);tag='%dx%d'%size
  wide="document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.screen:not(.hidden)')].every(s=>s.scrollWidth<=s.clientWidth+1)"
  page.wait_for_function(ready);assert page.evaluate(wide),tag
  shot(page,'n-home-'+tag);page.tap('#openFormation');page.tap('[data-raid-boss="1"]');page.wait_for_function(ready);assert page.evaluate(wide),tag
  shot(page,'n-raid-'+tag);page.tap('[data-difficulty="OMEN"]');page.tap('#chooseRaid');page.wait_for_function(ready);assert page.evaluate(wide),tag
  page.tap('[data-member="union"]');assert '유니온' in page.inner_text('#partyInfo')
  shot(page,'n-form-'+tag);page.tap('#applyParty');assert page.evaluate('g.partyIds.length')==3;page.close()
 assert not errors,errors
 browser.close()
print('PASS main menu, boss selection and formation')
