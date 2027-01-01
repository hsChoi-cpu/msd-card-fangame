// Every keyword named in a card, passive or keyword description must be linked in src/references.ts.
const A=require('node:assert/strict'),fs=require('node:fs')
require('../.test-dist/abaddon.js')
const E=require('../.test-dist/engine.js'),{bosses}=require('../.test-dist/raid.js')
const city=require('../.test-dist/city.js'),{scent}=require('../.test-dist/abraxas.js')
const m={}
new Function('exports',require('typescript').transpile(fs.readFileSync('src/references.ts','utf8'),{module:'CommonJS'}))(m)
const refs=m.references,texts=new Map(),names={}
const keyword=(id,k)=>{names[k.name]=id;texts.set(id,k.tooltip)}
const card=c=>texts.set(c.id,c.description??'')
for(const [id,name] of Object.entries(E.K))names[name]??=id
for(const [id,k] of Object.entries(E.PLAYER_KEYWORDS))keyword(id,k)
const passives=E.HEROES.flatMap(h=>[].concat(E.PASSIVES[h.id]??[]))
for(const h of E.HEROES)[...h.deck,...(h.generatedCards??[])].forEach(card)
passives.forEach(card)
for(const boss of bosses)for(const e of Object.values(boss?.encounters??{})){
 [...e.moves,...(e.passives??[])].forEach(card)
 for(const [id,k] of Object.entries(e.resources??{}))keyword(id,k)
}
A.ok(scent)
const {wakeCard,dreams}=require('../.test-dist/marian.js');[wakeCard,...dreams].forEach(card)
const lapucelle=require('../.test-dist/lapucelle.js');[lapucelle.cards.sever,lapucelle.saint].forEach(card)
for(const s of [...Object.values(E.SPIRITS),city.horse,city.bird,scent])[...s.cards,...s.passives].forEach(card)
const label=new RegExp(Object.keys(names).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g')
// '회피' also names a card type and a trigger; '독립' only contains '독'.
const ordinary=(text,name,i)=>name==='독'&&text.startsWith('독립',i)||name==='회피'&&/^회피(?: ?(?:성공|실패|판정|카드)|에 성공)/.test(text.slice(i))
// La Pucelle's awakened passive names effects of another passive, not the keywords.
const ownEffect=new Set(['lapucelle-saint 피해량 감소','lapucelle-saint 위력 감소'])
const missing=[]
for(const [id,text] of texts){
 const links=refs[id]??[]
 let end=0
 for(const [i,name] of links){A.ok(i>=end&&text.startsWith(name,i),id+' '+name+' '+i);end=i+name.length}
 for(const {0:name,index:i} of text.matchAll(label))
  if(!ordinary(text,name,i)&&!ownEffect.has(id+' '+name)&&!links.some(([j,l])=>j<=i&&i+name.length<=j+l.length))missing.push(id+' '+name+' '+i)
}
A.deepEqual(missing,[])
for(const id of Object.keys(refs))A.ok(texts.has(id),'unknown reference '+id)
for(const p of passives)A.doesNotMatch(p.description,/타입:|소모 마력:/,p.id+' repeats a generated card')
console.log('키워드 강조',texts.size,'개 설명문 통과')
