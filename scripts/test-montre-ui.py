"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Montre: entering time stop, inversion limits, reservations by click and drag, markers, release, restart,
automatic time stop under mind control, and layout at five sizes.
"""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('IDLE_SHOTS')
INIT="""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');
 Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){
     if(window.party)opt={...opt,partyIds:window.party,maxPartySize:6,encounter:{...RaidCampaign.bosses[window.bossIndex].encounters.OMEN,fixedParty:undefined}};
     super(()=>.5,opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}})"""
BOXES="""()=>{const r=e=>{const b=e.getBoundingClientRect();return {l:b.left,t:b.top,r:b.right,b:b.bottom}};
 const all=q=>[...document.querySelectorAll(q)].map(r).filter(b=>b.r>b.l);
 const hit=(a,b)=>a.l<b.r-1&&b.l<a.r-1&&a.t<b.b-1&&b.t<a.b-1;
 const queue=all('#timeQueue')[0],go=all('#timeGo')[0],sec=all('.time-seconds')[0];
 const units=all('#battleArena .unit-sprite, #battleArena .unit-health-bar, #battleArena .unit-keywords .token');
 return {covered:units.filter(u=>hit(u,queue)||hit(u,go)).length,
  cards:all('.time-card').filter(c=>hit(c,queue)||c.b>innerHeight+1||c.l<0||c.r>innerWidth).length,
  seconds:all('.battle-hero:not(.time-owner) [data-slot]').filter(s=>hit(s,sec)).length,
  go:go.l>=0&&go.r<=innerWidth&&go.t>=0,scroll:[document.documentElement.scrollHeight-innerHeight,document.documentElement.scrollWidth-innerWidth]}}"""
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 errs=[];bad=[]
 def start(party=None,boss=2,size=(1440,900),reduced=False):
  page=browser.new_page(viewport={'width':size[0],'height':size[1]},reduced_motion='reduce' if reduced else 'no-preference')
  page.set_default_timeout(5000)
  page.on('pageerror',lambda x:errs.append(str(x)))
  page.on('console',lambda m:errs.append(m.text) if m.type=='error' and 'Failed to load' not in m.text else None)
  page.on('response',lambda r:bad.append(r.url) if r.status>=400 and 'favicon' not in r.url else None)
  page.add_init_script(INIT);page.goto('http://127.0.0.1:5018/')
  page.evaluate('([p,b])=>{window.party=p;window.bossIndex=b}',[party,boss])
  page.click('#openCollection');page.click('[data-detail="montre"]');page.click('[data-train="montre"]')
  return page
 def shot(page,name):
  if SHOTS:page.screenshot(path=SHOTS+'/'+name+'.png')
 def stop(page,seconds=12):
  page.evaluate("n=>{const u=g.getUnit('montre');u.keywords.MONTRE_SECOND={potency:n,count:null,sourceId:'montre'}}",seconds)
  page.click('#hand [data-card]:has-text("스탑")')
  page.wait_for_selector('.time-card')
  # Keyword tooltips open under a resting pointer and would cover the cards.
  page.mouse.move(400,90);page.wait_for_timeout(350)
 card=lambda page,id:page.click(f'[data-time-card="montre-{id}"] .card-title')
 queue=lambda page:page.evaluate("[...document.querySelectorAll('[data-reserve] .time-name')].map(e=>e.textContent)")
 done=lambda page:page.wait_for_function("timeQueue.hidden&&!battleArena.classList.contains('playing-turn')",timeout=30000)
 try:
  page=start(['montre','zeta','reaper'])
  e=page.evaluate
  page.click('#autoAssign')
  e("()=>{g.boss.keywords={};const u=g.getUnit('montre'),i=g.boss.intents;i[1].targetId=u.id;i[1].targetSlotId=u.slots[0].id;i[1].card.type='AREA_ATTACK';window.before=JSON.stringify(g.allies.map(a=>a.slots));window.hand=JSON.stringify(u.hand.filter(c=>c.id!=='montre-stop').map(c=>c.uid));window.node=document.querySelector('#heroes [data-unit=zeta]')}")
  stop(page)
  # Input during the intro was ignored, and the battlefield was not redrawn.
  assert e("g.turn===1&&g.getUnit('montre').mana===27&&node.isConnected")
  assert page.inner_text('#turnBadge span')=='TIME STOP' and page.locator('.time-card').count()==6
  f=lambda q:e("q=>getComputedStyle(document.querySelector(q)).filter",q)
  assert 'invert(1)' in f('.battle-scenery') and 'invert(1)' in f('#bossSprite img') and 'invert(1)' in f('#heroes [data-unit=zeta] img')
  # Her cards for stopped time can be read in their own tab, even while time is stopped.
  page.click('#heroes [data-unit=montre]');page.click('[data-report-tab=gallery]');assert page.inner_text('[data-report-tab=gallery]')=='시간 정지'
  assert page.locator('#unitReportBody .passive-entry').count()==6;shot(page,'montre-time-tab')
  page.click('[data-report-tab=summary]');assert '체크메이트' not in page.inner_text('#unitReportBody') and '스탑' in page.inner_text('#unitReportBody')
  page.click('#closeUnitDetail')
  assert 'invert' not in f('#heroes [data-unit=montre] img')+f('#bossVitals')+f('#hand')+f('#battleArena')+f('#intents')
  assert e("getComputedStyle(document.querySelector('.time-owner .ally-action-wrap')).visibility")=='hidden'
  assert page.inner_text('.time-seconds')=='12' and page.locator('#execute').is_hidden() and page.locator('#autoAssign').is_disabled()
  # Blocked: the other slots, and information stays available.
  page.locator('#heroes [data-unit=zeta]').locator('xpath=..').locator('[data-slot]').click()
  assert e("JSON.stringify(g.allies.map(a=>a.slots))===before")
  page.click('#heroes [data-unit=zeta]');assert page.locator('#battleUnitDetail[open]').count();page.click('#closeUnitDetail')
  # Four bullets, one cancelled from the middle.
  for _ in range(4):card(page,'bullet');page.click('#bossSprite')
  assert page.inner_text('.time-seconds')=='0' and page.locator('.time-bullet').count()==4
  assert page.locator('.time-owner .token[data-token=MONTRE_SECOND]').count()==1
  assert '초침이 부족' in page.locator('[data-time-card=montre-angle]').inner_text()
  second=page.locator('[data-reserve]').nth(1).get_attribute('data-reserve')
  page.locator('[data-cancel-reserve]').nth(1).click()
  assert page.inner_text('.time-seconds')=='3' and page.locator('.time-bullet').count()==3 and not page.locator(f'[data-mark="{second}"]').count()
  page.click('#timeClear');assert page.inner_text('.time-seconds')=='12' and not page.locator('.time-mark').count() and not queue(page)
  # A wrong target costs nothing; Escape leaves targeting.
  card(page,'mate');page.click('#heroes [data-unit=zeta]');assert page.inner_text('.time-seconds')=='12' and not queue(page)
  page.keyboard.press('Escape');assert not page.locator('.time-target').count()
  # Dodge takes an enemy action, by drag.
  page.drag_and_drop('[data-time-card=montre-dodge]','#intents [data-intent] >> nth=1')
  assert queue(page)==['^딸깍회피^'] and page.inner_text('.time-void em')=='몽트르만'
  page.click('#timeClear')
  card(page,'mate');page.click('#bossSprite')
  page.drag_and_drop('[data-time-card=montre-evidence]','#bossSprite');card(page,'angle')
  assert queue(page)==['체크메이트','결정적 증거','사각으로'] and page.locator('.time-mate').count()==1 and page.locator('.time-ghost').count()==2
  box=page.locator('[data-reserve]').nth(2).bounding_box()
  page.drag_and_drop('[data-reserve] >> nth=0','[data-reserve] >> nth=2',target_position={'x':box['width']-6,'y':10})
  assert queue(page)==['결정적 증거','사각으로','체크메이트'],queue(page)
  preview=page.inner_text('.time-preview').replace('\n',' ')
  for text in ['소모 초침 12','남은 초침 0','사용 카드 3종','사건 종결 위력 +6','속도 +4','보호 0']:assert text in preview,preview
  page.hover('[data-reserve]');assert '취약' in page.inner_text('.time-info') and page.locator('#bossSprite.time-hot').count()
  shot(page,'montre-reserve')
  speed=e("g.getUnit('montre').slots[0].speed")
  page.evaluate("timeGo.click();timeGo.click()")
  seen=[]
  for _ in range(200):
   now=page.evaluate("[document.querySelector('.time-item.playing .time-name')?.textContent??'',timeQueue.hidden]")
   if now[0] and now[0] not in seen:seen.append(now[0]);shot(page,'montre-play-'+str(len(seen)))
   if now[1]:break
   page.wait_for_timeout(50)
  done(page);assert seen==['결정적 증거','사각으로','체크메이트'],seen
  assert e("g.status==='PLANNING'&&g.turn===1&&g.events.filter(x=>x.type==='HIT').length===1&&g.events.find(x=>x.type==='HIT').power===31")
  assert e("g.getUnit('montre').slots[0].speed")==speed+4
  assert e("JSON.stringify(g.getUnit('montre').hand.map(c=>c.uid))===hand") and e("JSON.parse(before)[1][0].targetIntentId===g.getUnit('zeta').slots[0].targetIntentId")
  assert page.locator('#execute').is_visible() and page.locator('#timeGo').is_hidden() and page.inner_text('#turnBadge')=='TURN 1'
  assert 'invert' not in f('.battle-scenery') and not page.locator('.time-mark,.time-seconds,.time-wave').count()
  assert '체크메이트 실행' in page.evaluate("combatLog.textContent")
  page.close()

  # Leaving or restarting drops everything, even halfway through the intro or the release.
  page=start();clean="!document.querySelector('.time-stopped,.time-stop,.time-mark,.time-wave,.time-cinema,.time-seconds')&&timeQueue.hidden&&timeGo.hidden"
  restart=lambda:(page.click('#reset'),page.click('#confirmRestart'))
  stop(page);card(page,'angle');restart();assert page.evaluate(clean) and page.evaluate("g.getUnit('montre').keywords.MONTRE_SECOND.potency")==6
  page.click('#hand [data-card]:has-text("스탑")');page.wait_for_timeout(450);restart();page.wait_for_timeout(1500);assert page.evaluate(clean)
  stop(page);card(page,'bullet');page.click('#bossSprite');page.click('#timeGo');page.wait_for_timeout(500);restart();page.wait_for_timeout(1500)
  assert page.evaluate(clean) and page.evaluate("g.log.length<40&&g.turn===1") and page.locator('#execute').is_enabled()
  # An empty release, then markers that last for the turn, then a whole turn.
  stop(page);page.click('#timeGo');done(page);assert page.evaluate("g.getUnit('montre').keywords.PROTECTION.potency")==2
  restart();stop(page);card(page,'ready');card(page,'angle');page.click('#timeGo');done(page)
  assert page.locator('.time-riposte').count()==1 and page.locator('.time-ghost').count()==2
  page.click('#autoAssign');page.click('#execute')
  page.wait_for_function("!battleArena.classList.contains('playing-turn')&&g.turn===2",timeout=45000);assert not page.locator('.time-mark').count()
  stop(page);page.click('#toHome');page.wait_for_timeout(100)
  assert page.evaluate(clean);page.close()

  # Under mind control the whole time stop runs by itself.
  page=start(['montre','zeta','xenia'],3)
  page.evaluate("()=>{const u=g.getUnit('montre');Reha.hypnosis(g,u,10);u.keywords.MONTRE_SECOND.potency=8;g.endTurn();g.startTurn()}")
  page.evaluate("autoAssign.click()")
  page.wait_for_function("battleArena.classList.contains('time-stopped')",timeout=20000);shot(page,'montre-hypnosis')
  assert page.locator('.time-card').count()==0
  page.wait_for_function("document.querySelector('.stage-card')?.textContent.includes('체크메이트 →')",timeout=20000)
  page.wait_for_function("!battleArena.classList.contains('showtime')",timeout=20000)
  assert page.evaluate("g.status==='PLANNING'&&!battleArena.classList.contains('time-stopped')&&!execute.disabled&&!battleArena.inert");page.close()

  # Layout, with summons standing in the front line.
  for size in [(1280,720),(1366,768),(1440,900),(1920,1080),(2560,1440)]:
   for summons in [False,True]:
    page=start(['montre','zeta','reaper','noctua','quixote'],2,size,True)
    if summons:
     page.evaluate("()=>{for(const d of Raid690.spirits)for(const o of ['reaper','boss'])g.front.spawn(g.getUnit(o),d);g.front.prepare();g.front.plan();autoAssign.click()}")
     assert page.locator('.summon-unit').count()==4
    stop(page)
    for id in ['evidence','bullet','mate' if summons else 'bullet']:
     if page.locator(f'[data-time-card=montre-{id}]').get_attribute('aria-disabled')=='false':card(page,id);page.click('#bossSprite')
    r=page.evaluate(BOXES);shot(page,f'montre-{size[0]}-{int(summons)}')
    assert r=={'covered':0,'cards':0,'seconds':0,'go':True,'scroll':[0,0]},(size,summons,r)
    page.click('#timeGo');assert page.locator('#timeGo').is_hidden();page.close()
  assert not errs and not bad,(errs,bad)
  print('몽트르 화면 통과')
 finally:browser.close()
