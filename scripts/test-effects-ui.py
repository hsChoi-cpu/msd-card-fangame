"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/. Set EFFECT_SHOTS to save screenshots."""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('EFFECT_SHOTS')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu','--autoplay-policy=no-user-gesture-required'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(4000)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.on('console',lambda m:errs.append(m.text+m.location['url']) if m.type=='error' and 'favicon' not in m.location['url'] else None)
 page.add_init_script("""Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.4, opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}});
 // Count sound sources, and record every close-up while a turn plays.
 window.started=0;
 for(const type of [OscillatorNode,AudioBufferSourceNode]){const start=type.prototype.start;type.prototype.start=function(...a){window.started++;return start.apply(this,a)}}
 window.shots=[];window.seen={};
 const look=()=>{
   const arena=document.querySelector('#battleArena');
   if(arena){
     for(const name of ['playback-number','playback-burst','playback-strike'])if(arena.querySelector('.'+name))window.seen[name]=(window.seen[name]||0)+1;
     if(arena.classList.contains('clash-focus')){
       const gray=e=>getComputedStyle(e).filter.includes('grayscale');
       const box=arena.getBoundingClientRect();
       window.shots.push({actors:[...arena.querySelectorAll('.clash-actor .unit-sprite')].map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.unit,
         inside:r.left>=box.left-40&&r.right<=box.right+40&&r.top>=box.top-40&&r.bottom<=box.bottom+40,width:r.width,gray:!!e.closest('.battle-hero,.enemy-side')&&gray(e.closest('.battle-hero,.enemy-side'))}}),
         others:[...arena.querySelectorAll('.battle-hero:not(.clash-actor)')].every(gray),scene:gray(arena.querySelector('.battle-scenery')),
         cards:arena.querySelectorAll('.playback-card').length,
         visible:[...arena.querySelectorAll('.battle-hero:not(.clash-actor) .unit-sprite')].filter(e=>{const r=e.getBoundingClientRect(),x=r.left+r.width/2;return x>box.left&&x<box.right}).length});
     }
   }
   requestAnimationFrame(look)};
 requestAnimationFrame(look)""")
 page.goto('http://127.0.0.1:5018/')
 e=page.evaluate
 c=page.click
 try:
  # Sound settings persist, mute really silences, and reset restores the default.
  c('#homeSettings')
  assert e('started')>0
  page.fill('#soundVolume','30');page.uncheck('#soundToggle')
  assert page.is_disabled('#soundVolume')
  page.reload();c('#homeSettings')
  assert not page.is_checked('#soundToggle') and page.input_value('#soundVolume')=='30'
  assert e('started')==0,'muted'
  page.check('#soundToggle');assert e('started')>0
  c('#resetGameData');c('#confirmGameDataReset')
  assert e("localStorage.length")==0 and page.input_value('#soundVolume')=='60'
  c('#openFormation');c('[data-raid-boss="0"]');c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
  clash=e('''()=>{
    const attack=c=>['ATTACK','MULTI_ATTACK'].includes(c.type);
    const intent=g.boss.intents.find(i=>i.card.type==='ATTACK'&&!i.card.unclashable);
    const hero=g.allies.find(a=>a.id===intent.targetId&&a.hand.some(attack))||g.allies.find(a=>a.hand.some(attack));
    const slot=hero.slots[0];slot.speed=9;
    g.assignCard(slot.id,hero.hand.find(attack).uid);
    const result=g.linkIntent(slot.id,intent.id);
    return {hero:hero.id,ok:result.ok,clash:result.clash,width:document.querySelector('[data-unit="'+hero.id+'"]').getBoundingClientRect().width}}''')
  assert clash['ok'],clash
  before=e('started');e('shots.length=0')
  c('#execute')
  page.wait_for_selector('.clash-focus')
  if SHOTS:page.wait_for_timeout(430);page.screenshot(path=SHOTS+'/clash1.png')
  page.wait_for_selector('.playback-burst.clash')
  if SHOTS:page.wait_for_timeout(40);page.screenshot(path=SHOTS+'/clash2.png')
  page.wait_for_selector('.playback-number')
  if SHOTS:page.wait_for_timeout(90);page.screenshot(path=SHOTS+'/hit.png')
  page.wait_for_function("g.status==='PLANNING'&&!battleArena.classList.contains('playing-turn')",timeout=40000)
  settled=[s for s in e('shots') if s['cards']==2]
  assert settled
  for s in settled:
   assert {a['id'] for a in s['actors']}=={clash['hero'],'boss'} and s['others'] and s['scene'],s
   assert not any(a['gray'] for a in s['actors']),s
  assert all(a['inside'] for a in settled[-1]['actors']),settled[-1]
  assert settled[-1]['visible']==2,settled[-1]
  assert max(a['width'] for s in settled for a in s['actors'] if a['id']==clash['hero'])>clash['width']*1.1
  assert e('seen')['playback-number'] and e('seen')['playback-burst'] and e('started')>before
  # Nothing of the close-up remains for the next planning phase.
  assert e("!document.querySelector('.clash-focus,.clash-actor,.clash-lane')&&[...battleArena.children].every(n=>!n.style.transform)")
  assert page.locator('#battlePlayback > *').count()==0
  # Leaving in the middle of a close-up also restores the arena.
  e('''()=>{const intent=g.boss.intents.find(i=>i.card.type==='ATTACK'),attack=c=>c.type==='ATTACK',hero=g.allies.find(a=>a.hp>0&&a.hand.some(attack));
    const slot=hero.slots[0];slot.speed=9;g.assignCard(slot.id,hero.hand.find(attack).uid);g.linkIntent(slot.id,intent.id)}''')
  c('#execute');page.wait_for_selector('.clash-focus');c('#backToParty');page.wait_for_timeout(300)
  assert e("!document.querySelector('.clash-focus')&&[...battleArena.children].every(n=>!n.style.transform)")
  assert not errs,errs
  print('Effects OK')
 finally:
  browser.close()
