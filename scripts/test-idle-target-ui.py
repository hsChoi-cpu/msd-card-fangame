"""Optional Chromium UI regression. Serve dist at http://127.0.0.1:5018/.
Enemies without an action show one empty slot that accepts dragged attacks.
"""
from playwright.sync_api import sync_playwright
import os
SHOTS=os.getenv('IDLE_SHOTS')
AIM="([s,u])=>{const a=g.allies.flatMap(x=>x.slots).find(x=>x.id===s);return a.targetId===u&&!a.targetSlotId&&!a.targetIntentId}"
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu'])
 page=browser.new_page(viewport={'width':1440,'height':900})
 page.set_default_timeout(3500)
 errs=[]
 page.on('pageerror',lambda e:errs.append(str(e)))
 page.add_init_script("""localStorage.setItem('magical-girls-city:raid-progress:v1','{"developerUnlock":true}');
 Object.defineProperty(window,'RaidEngine',{set(value){
   const Battle=value.RaidBattle;
   value.RaidBattle=class extends Battle{constructor(r,opt){super(()=>.72,opt);window.g=this;}};
   this.engine=value;
 },get(){return this.engine}})""")
 c=page.click;e=page.evaluate
 def enter(index):
  page.goto('http://127.0.0.1:5018/');c('#openFormation')
  c('[data-raid-boss="%d"]'%index);c('[data-difficulty="OMEN"]');c('#chooseRaid');c('#applyParty')
 def attack():
  # Equip one plain attack on the first free allied slot, then redraw through a slot click.
  page.locator('#heroes [data-slot]').first.click()
  slot=e("""()=>{const u=g.allies.find(a=>a.side!=='ENEMY'&&a.hp>0&&a.slots.length),s=u.slots[0];
   const card=g.createCard(u,{type:'ATTACK',id:'qa',name:'QA',power:12,manaCost:0,effects:[]});
   if(!g.assignCard(s.id,card.uid).ok)throw Error('assign');return s.id}""")
  c(f'#heroes [data-slot="{slot}"]')
  return slot
 def drop(slot,unit):
  idle=page.locator(f'[data-idle="{unit}"]')
  assert idle.count()==1 and idle.inner_text()==''
  assert e("""u=>{const n=document.querySelector(`[data-idle="${u}"]`),r=n.getBoundingClientRect(),
    s=document.querySelector(`[data-unit="${u}"]`).getBoundingClientRect();
    return r.width>15&&Math.abs(r.width-r.height)<1&&r.top>0&&r.top<s.bottom&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}""",unit),unit
  page.locator(f'#heroes [data-slot="{slot}"]').drag_to(idle)
  assert e(AIM,[slot,unit]),unit
  assert page.locator('.allied-arrow').count()>=1
 try:
  # Summon: the empty slot replaces its action, and the attack really lands on it.
  enter(2)
  scent=e("()=>{const u=g.summon(g.boss,Abraxas.scent);g.startTurn();return u.id}")
  slot=attack()
  assert page.locator('[data-idle]').count()==0
  e("u=>g.apply(g.getUnit(u),'INCAPACITATED',{potency:1,immediate:true})",scent)
  c(f'#heroes [data-slot="{slot}"]')
  drop(slot,scent)
  if SHOTS:page.screenshot(path=SHOTS+'/idle-summon.png')
  # Clicking works like the other enemy slots; a real action takes the aim back.
  page.locator(f'#heroes [data-slot="{slot}"]').drag_to(page.locator('#intents [data-intent]').first)
  assert not e(AIM,[slot,scent])
  c(f'#heroes [data-slot="{slot}"]');c(f'[data-idle="{scent}"]');assert e(AIM,[slot,scent])
  e("document.documentElement.classList.add('reduced-motion')")
  c('#execute')
  assert e("u=>!(g.getUnit(u)?.hp>0)",scent)
  # Boss: actions that cannot run are replaced by one empty slot.
  enter(2);slot=attack()
  e("()=>g.apply(g.boss,'INCAPACITATED',{potency:1,immediate:true})");c(f'#heroes [data-slot="{slot}"]')
  assert page.locator('#intents [data-intent]').count()==0
  drop(slot,'boss')
  if SHOTS:page.screenshot(path=SHOTS+'/idle-boss.png')
  # Hypnotized ally.
  enter(3)
  e("()=>{const [q,p,o]=g.allies;Reha.hypnosis(g,p,10);g.endTurn();g.startTurn()}")
  c('#autoAssign');page.wait_for_selector('.showtime',state='detached',timeout=12000)
  slot=attack()
  e("()=>g.apply(g.allies.find(a=>a.side==='ENEMY'),'INCAPACITATED',{potency:1,immediate:true})");c(f'#heroes [data-slot="{slot}"]')
  drop(slot,e("g.allies.find(a=>a.side==='ENEMY').id"))
  if SHOTS:page.screenshot(path=SHOTS+'/idle-ally.png')
  assert not errs,errs
  print('Idle target OK')
 finally:browser.close()
