const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const ui=fs.readFileSync('src/ui.ts','utf8');
const css=fs.readFileSync('styles.css','utf8');
for(const name of ['allySkillInfo','enemySkillInfo','battleArena','clashConnections'])assert.ok(html.includes(`id="${name}"`),name);
assert.match(ui,/function slotIllustration\(/);
assert.match(ui,/showSlotInfo\(card\)/);
assert.match(ui,/arenaEl\.addEventListener\('pointerover'/);
assert.match(ui,/arenaEl\.addEventListener\('focusin'/);
assert.match(css,/body\.battle-active\{height:100dvh;overflow:hidden\}/);
assert.match(css,/body\.battle-active #battleScreen\{display:grid/);
assert.match(css,/\.battle-arena \.arena-skill-info/);
assert.match(ui,/data-intent="\$\{esc\(x\.id\)\}"/);
assert.match(ui,/data-slot="\$\{esc\(s\.id\)\}"/);
console.log('PASS 11 V6.2 UI structure checks');

for(const selector of ['intentConnections','idleCharacter','idleImage','idlePreview','idleReset']){
  assert.ok(html.includes(`id="${selector}"`),selector);
}
assert.doesNotMatch(ui,/cardIllustration\(|일러스트 영역/);
assert.match(ui,/special \? specialMana\(cost\) :/);
assert.match(ui,/linkedIntents\.has\(intent\.id\)/);
assert.match(ui,/game\.getUnit\(id\)\?\.hp>0/);
assert.match(css,/\.intent-connections \{[^}]*pointer-events: none/);
for(const layer of ['skyline','buildings','road']){
  assert.ok(fs.existsSync(`src/scenery/city-${layer}.svg`));
  assert.match(html,new RegExp(`class="scenery-${layer}"`));
}
console.log('PASS V6.7.2 card, intent, scenery and sprite controls structure checks');
