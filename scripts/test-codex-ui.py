"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/."""
from playwright.sync_api import sync_playwright
import os
KEY='magical-girls-city:raid-progress:v1'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(3500)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.goto('http://127.0.0.1:5018/')
 c=page.click
 levels=lambda:page.locator('#codexDifficulties button').all_inner_texts()
 c('#openCodex')
 assert levels()==['OMEN','CALAMITY'],levels()
 assert page.get_attribute('[data-codex-difficulty="OMEN"]','aria-pressed')=='true'
 names=page.locator('button.poster strong').all_inner_texts()
 assert names==['아바돈','에덴','아브락사스','량아 레하','메리앤'] and page.locator('.poster.blank').count()==7,names
 bosses=page.evaluate('''()=>RaidCampaign.bosses.map(b=>b&&{name:b.name,hp:b.encounters.OMEN.maxHp,speed:b.encounters.OMEN.speed.join('~'),
   moves:b.encounters.OMEN.moves.map(m=>m.name),passives:b.encounters.OMEN.passives.map(m=>m.name)}).filter(Boolean)''')
 for i,b in enumerate(bosses):
  c(f'[data-codex-boss="{i}"]')
  # An uncleared boss is a silhouette, but its name and data stay readable.
  assert page.inner_text('#codexBossName')==b['name'] and page.locator('.codex-photo .masked').count()==1
  stats=page.inner_text('.codex-facts')
  assert f"체력 {b['hp']}" in stats and f"속도 {b['speed']}" in stats,stats
  page.locator('.codex-photo img').evaluate('img=>img.decode()')
  c('#codexDetail [data-collection-tab="passives"]')
  assert page.locator('#codexDetailTab .passive-entry > strong').all_inner_texts()==b['passives']
  c('#codexDetail [data-collection-tab="deck"]')
  assert page.locator('#codexDetailTab .boss-card > strong').all_inner_texts()==b['moves']
  page.locator('#codexDetailTab [data-report-keyword]').first.click()
  assert page.is_visible('#reportKeywordPopover')
  page.keyboard.press('Escape');assert not page.is_visible('#reportKeywordPopover')
  c('#codexDetail [data-collection-tab="keywords"]')
  assert page.locator('#codexDetailTab .key-entry').count()
  summons=page.locator('#codexDetail [data-collection-tab="summons"]')
  assert summons.count()==(b['name']=='아브락사스')
  if summons.count():
   summons.click();assert '잔향' in page.inner_text('#codexDetailTab')
   dark=lambda s:'brightness(0)' in page.evaluate("s=>getComputedStyle(document.querySelector(s)).filter",s)
   assert dark('#codexDetailTab .summon-art .night-art')
   c('#codexDetail [data-collection-tab="passives"]');page.locator('#codexDetailTab [data-report-keyword^="s:"]').first.click()
   assert page.inner_text('#reportKeywordName')=='잔향' and dark('#reportKeywordIcon img')
 c('[data-codex-difficulty="CALAMITY"]')
 assert '자유 편성' in page.inner_text('.codex-facts') and page.locator('.codex-stamp').count()==0
 c('#codexBack');c('#openCollection');c('[data-detail="zeta"]')
 assert '마력탄' in page.inner_text('#collectionDetailTab')
 # Clear state is shown, and the hidden difficulty appears only after it unlocks.
 for save,shown in [('{regularClears:1}',False),('{regularClears:24}',False),('{regularClears:24,announcedClears:24}',True)]:
  page.evaluate(f"()=>localStorage.setItem('{KEY}',JSON.stringify({save}))");page.reload();c('#openCodex')
  assert ('OBLIVION' in levels())==shown,(save,levels())
  first,second=(page.locator(f'[data-codex-boss="{i}"]') for i in (0,1))
  assert first.locator('.codex-stamp').count()==1 and first.locator('.masked').count()==0
  if shown:
   c('[data-codex-difficulty="OBLIVION"]');assert page.locator('#codexDetailTab').count()==0 and '준비 중' in page.inner_text('#codexDetail');c('[data-codex-difficulty="OMEN"]')
  if save!='{regularClears:1}':
   c('[data-codex-boss="2"]');c('#codexDetail [data-collection-tab="summons"]');assert not dark('#codexDetailTab .summon-art .night-art');c('[data-codex-boss="0"]')
  else:
   assert second.locator('.codex-stamp').count()==0 and second.locator('.masked').count()==1
   c('[data-codex-difficulty="CALAMITY"]');assert page.locator('.codex-stamp').count()==0 and first.locator('.masked').count()==0
 for width in [1920,1280,390]:
  page.set_viewport_size({'width':width,'height':800})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
 assert not errs,errs
 print('Codex OK')
 browser.close()
