"""Collection and codex screens: every character, layout and touch. Serve dist on port 5018 first."""
import json,os
from playwright.sync_api import sync_playwright
KEY='magical-girls-city:raid-progress:v1'
SHOTS=os.environ.get('SHOTS')
ALL={'developerUnlock':True,'extraClears':['%d:OMEN'%i for i in range(5)]}
CLEAR="""([list,pairs])=>{const box=s=>document.querySelector(s).getBoundingClientRect(),bad=[];
 for(const s of list){const b=box(s);if(!b.width||!b.height||b.left<-1||b.top<-1||b.right>innerWidth+1||b.bottom>innerHeight+1)bad.push([s,b.left,b.top,b.right,b.bottom].join(' '))}
 for(const [a,b] of pairs){const x=box(a),y=box(b);if(x.left<y.right-1&&y.left<x.right-1&&x.top<y.bottom-1&&y.top<x.bottom-1)bad.push(a+' overlaps '+b)}
 for(const el of document.querySelectorAll('.screen:not(.hidden) :is(button,h2,h3,h4,p,small,strong,dt,dd,.archive-body,.deck-reading,.codex-facts)'))if(el.scrollWidth>el.clientWidth+2&&getComputedStyle(el).display!=='inline'&&!el.matches('.hero-tile,.poster,.deck-card'))bad.push('clipped '+(el.id||el.className||el.tagName)+' '+el.textContent.slice(0,20)+' '+el.scrollWidth+'>'+el.clientWidth);
 return bad}"""
READY="[...document.querySelectorAll('.screen:not(.hidden) .night-art')].every(a=>a.classList.contains('ready'))"
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--disable-gpu'])
 errors=[];problems=[]
 def open_page(save=None,size=(1440,900),**kw):
  page=browser.new_page(viewport={'width':size[0],'height':size[1]},**kw)
  page.set_default_timeout(6000);page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("const s=%s;if(s)localStorage.setItem('%s',JSON.stringify(s));"%(json.dumps(save),KEY))
  page.goto('http://127.0.0.1:5018/');return page
 def shot(page,name):
  if SHOTS:page.mouse.move(3,3);page.wait_for_timeout(250);page.screenshot(path=f'{SHOTS}/{name}.png')
 tabs=lambda page:page.locator('#collectionDetail [data-collection-tab]').all_inner_texts()

 # New save: nothing is owned, and every character says how to unlock it.
 page=open_page();page.click('#openCollection')
 assert page.inner_text('#unlockProgress')=='보유 0 / 14명' and page.locator('.hero-tile.locked').count()==14
 assert page.inner_text('.hero-train')=='아바돈 OMEN 클리어 시 해금' and page.locator('[data-train]').count()==0
 page.click('[data-detail="montre"]');assert page.inner_text('.hero-train')=='메리앤 OMEN 클리어 시 해금'
 page.close()

 # Filters, cards, tabs kept between characters, and training.
 page=open_page({'developerUnlock':True,'extraClears':['0:OMEN']});page.click('#openCollection')
 page.click('[data-owned="owned"]');assert page.locator('.hero-tile span:last-child').all_inner_texts()==['제타','이본느','제니아']
 page.click('[data-owned="locked"]');assert page.locator('.hero-tile').count()==11
 page.fill('#characterSearch','없는 이름');page.click('#clearFilters')
 assert page.locator('.hero-tile').count()==14 and page.input_value('#characterSearch')==''
 page.click('[data-detail="montre"]');assert page.locator('.hero-tile[aria-pressed=true]').count()==1
 page.click('[data-deck-card="montre-ending"]');text=page.inner_text('#collectionCard')
 assert '예견된 결말' in text and '위력 16' in text and '2장' in text and '공격력 감소' in text,text
 assert page.locator('.deck-card[aria-pressed=true]').count()==1
 assert page.evaluate("getComputedStyle(document.querySelector('#collectionCard .ref-bad')).color")=='rgb(255, 147, 147)'
 page.click('#collectionCard [data-report-keyword]');assert page.inner_text('#reportKeywordName')=='공격력 감소'
 page.keyboard.press('Escape');assert not page.is_visible('#reportKeywordPopover')
 # The time-stop cards have their own tab, like Ousia's works, and are no longer mixed into the deck.
 assert tabs(page)==['덱','패시브','키워드','시간 정지'] and page.locator('.deck-card').count()==10
 page.click('[data-collection-tab="gallery"]');names=page.locator('#collectionDetailTab .passive-entry > strong').all_inner_texts()
 assert names==['사각으로','^딸깍회피^','반격 준비','정지된 탄환','결정적 증거','체크메이트'] and '특수 · 초침 2' in page.inner_text('#collectionDetailTab');shot(page,'a-montre-time')
 assert not page.is_visible('#collectionCard')
 page.click('[data-collection-tab="keywords"]');assert '초침' in page.inner_text('.key-entry >> nth=0')
 page.click('.key-chip >> nth=0');assert page.is_visible('#reportKeywordPopover')
 page.click('[data-detail="ousia"]');assert not page.is_visible('#reportKeywordPopover')
 assert tabs(page)==['덱','패시브','키워드','소환물','갤러리'] and page.locator('.key-entry').count()>=4
 page.click('[data-collection-tab="gallery"]');page.click('[data-detail="zeta"]')
 assert tabs(page)==['덱','패시브','키워드'] and page.get_attribute('[data-collection-tab="deck"]','aria-pressed')=='true'
 page.click('[data-detail="skadi"]');assert page.inner_text('[data-train="skadi"]')=='훈련 · 개발용'
 page.click('[data-train="skadi"]');assert page.is_visible('#battleScreen') and page.is_visible('.masthead')
 page.click('#backToParty');assert page.is_visible('#collectionScreen') and '스카디' in page.inner_text('#collectionPlate')
 page.close()

 # Every character and boss, on every tab, at every size. The loop runs inside the page to stay quick.
 WALK="""async([tiles,detail,list,pairs,skip])=>{const check=%s,out=[],$=s=>document.querySelector(s);
  for(const id of [...document.querySelectorAll(tiles)].map(t=>t.dataset.detail??t.dataset.codexBoss)){
   const tile=()=>$(tiles+`:is([data-detail="${id}"],[data-codex-boss="${id}"])`);tile().click();
   while(!(%s))await new Promise(r=>setTimeout(r,15));
   for(const tab of [...document.querySelectorAll(detail+' [data-collection-tab]')].map(b=>b.dataset.collectionTab)){
    $(detail+` [data-collection-tab="${tab}"]`).click();for(const x of check([list,pairs]))out.push([id,tab,x].join(' '))}
   $(detail+' [data-collection-tab]').click()}
  return out}"""%(CLEAR,READY)
 for size in ((1440,900),(1280,720),(1366,768),(1920,1080),(1024,768),(2560,1080)):
  page=open_page(ALL,size);tag='%dx%d'%size
  page.click('#openCollection');page.wait_for_function(READY)
  problems+=[tag+' '+x for x in page.evaluate(WALK,['.hero-tile','#collectionDetail',['.collection-filters','.hero-rail','.hero-plate','.hero-sheet','#collectionDetailTab'],[['.collection-filters','#collectionScreen .night-top'],['.hero-rail','.hero-plate'],['.hero-plate','.hero-sheet'],['.hero-rail','.hero-stand .night-art'],['.hero-sheet','.hero-stand .night-art']]])]
  shot(page,'a-hero-'+tag)
  page.click('#collectionBack');page.click('#openCodex');page.wait_for_function(READY)
  problems+=[tag+' boss '+x for x in page.evaluate(WALK,['button.poster','#codexDetail',['.codex-wall','.codex-file','.codex-photo','#codexDetailTab'],[['.codex-wall','.codex-file'],['.codex-photo','.codex-facts'],['.codex-photo','#codexDetailTab']]])]
  shot(page,'a-codex-'+tag)
  if SHOTS and size[0]==1440:
   for boss,tab in ((1,'passives'),(2,'summons'),(3,'deck'),(0,'keywords')):
    page.click(f'[data-codex-boss="{boss}"]');page.click(f'#codexDetail [data-collection-tab="{tab}"]');shot(page,f'a-boss{boss}-{tab}')
   page.click('#codexBack');page.click('#openCollection')
   for hero,tab in (('montre','deck'),('ousia','summons'),('reaper','passives'),('yvonne','keywords'),('ousia','gallery')):
    page.click(f'[data-detail="{hero}"]');page.click(f'#collectionDetail [data-collection-tab="{tab}"]');shot(page,f'a-{hero}-{tab}')
  page.close()
 assert not problems,'\n'.join(problems[:40])+f'\n{len(problems)} problems'

 # Phone: no sideways page scrolling, and everything is reachable by touch.
 for size in ((390,844),(844,390)):
  page=open_page({**ALL,'extraClears':['0:OMEN']},size,has_touch=True,is_mobile=True);tag='%dx%d'%size
  wide="document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.screen:not(.hidden)')].every(s=>s.scrollWidth<=s.clientWidth+1)"
  page.tap('#openCollection');page.wait_for_function(READY);assert page.evaluate(wide),tag;shot(page,'a-phone-hero-'+tag)
  page.tap('[data-detail="ousia"]');page.tap('.deck-card >> nth=3');assert '마구잡이로!' in page.inner_text('#collectionCard');shot(page,'a-phone-deck-'+tag)
  for tab in ('passives','keywords','summons','gallery'):
   page.tap(f'#collectionDetail [data-collection-tab="{tab}"]');assert page.evaluate(wide),(tag,tab)
  page.evaluate("collectionScreen.scrollTop=0");page.tap('#collectionBack');page.tap('#openCodex');page.wait_for_function(READY);assert page.evaluate(wide),tag;shot(page,'a-phone-codex-'+tag)
  page.tap('[data-codex-boss="2"]');page.tap('#codexDetail [data-collection-tab="summons"]');assert page.evaluate(wide),tag;shot(page,'a-phone-file-'+tag);page.close()
 assert not errors,errors
 browser.close()
print('PASS collection and codex')
