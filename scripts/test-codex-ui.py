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
 names=page.locator('#codexGrid strong').all_inner_texts()
 assert names==['아바돈','에덴','아브락사스','량아 레하'],names
 bosses=page.evaluate('''()=>RaidCampaign.bosses.map(b=>b&&{name:b.name,hp:b.encounters.OMEN.maxHp,speed:b.encounters.OMEN.speed.join('~'),
   moves:b.encounters.OMEN.moves.map(m=>m.name),passives:b.encounters.OMEN.passives.map(m=>m.name)}).filter(Boolean)''')
 for i,b in enumerate(bosses):
  c(f'[data-codex-boss="{i}"]')
  assert page.inner_text('#characterDetailTitle')==b['name']
  stats=page.inner_text('#characterDetailContent .detail-stats')
  assert f"체력 {b['hp']}" in stats and f"속도 {b['speed']}" in stats,stats
  art=page.locator('#characterDetailContent .detail-portrait img')
  art.evaluate('img=>img.decode()')
  assert page.locator('#collectionDetailTab .detail-card').count()==len(b['moves'])
  c('[data-collection-tab="passives"]')
  assert page.locator('#collectionDetailTab .passive-entry > strong').all_inner_texts()==b['passives']
  c('[data-collection-tab="deck"]')
  assert page.locator('#collectionDetailTab .detail-card > span').all_inner_texts()==b['moves']
  page.locator('#collectionDetailTab [data-report-keyword]').first.click()
  assert page.is_visible('#reportKeywordPopover')
  c('[data-collection-tab="keywords"]')
  assert page.locator('#collectionDetailTab details').count()
  summons=page.locator('[data-collection-tab="summons"]')
  assert summons.is_enabled()==(b['name']=='아브락사스')
  if summons.is_enabled():
   summons.click();assert '잔향' in page.inner_text('#collectionDetailTab')
  c('#closeCharacterDetail')
 c('[data-codex-difficulty="CALAMITY"]')
 assert page.locator('[data-codex-boss]').count()==0 and '준비 중' in page.inner_text('#codexGrid')
 # The hero archive shares the detail panel and must not show boss data afterwards.
 c('#codexBack');c('#openCollection');c('[data-detail="zeta"]');c('[data-collection-tab="deck"]')
 assert '마력탄' in page.inner_text('#collectionDetailTab')
 c('#closeCharacterDetail')
 # Clear state is shown, and the hidden difficulty appears only after it unlocks.
 for save,shown in [('{regularClears:1}',False),('{regularClears:24}',False),('{regularClears:24,announcedClears:24}',True)]:
  page.evaluate(f"()=>localStorage.setItem('{KEY}',JSON.stringify({save}))");page.reload();c('#openCodex')
  assert ('OBLIVION' in levels())==shown,(save,levels())
  assert '클리어'==page.locator('[data-codex-boss="0"] .collection-tile-foot span').inner_text()
  if save=='{regularClears:1}':assert page.locator('[data-codex-boss="1"] .collection-tile-foot span').inner_text()=='미클리어'
 for width in [1920,1280,390]:
  page.set_viewport_size({'width':width,'height':800})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
 assert not errs,errs
 print('Codex OK')
 browser.close()
