// La Pucelle on screen: her awakening, the space-cutting slash and the light that stays with her.
// Everything here only decorates; removing it at any moment leaves the battle untouched.
import type {SoundName} from './sound';

interface Host {instant:()=>boolean;sound:(name:SoundName)=>void}
type Point=[number,number];
interface Mote {rise:boolean;x:number;y:number;angle:number;far:number;size:number;age:number;life:number;turn:number}
const SVG='http://www.w3.org/2000/svg';
const esc=(s:string)=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c] as string));

export function createSaintUi(host:Host){
  const L=(window as any).Lapucelle;
  const arena=document.getElementById('battleArena')!,screen=document.getElementById('battleScreen')!;
  const scenery=arena.querySelector<HTMLElement>('.battle-scenery')!;
  const layer=(tag:string,name:string)=>{const node=document.createElement(tag);node.className='saint-fx '+name;node.setAttribute('aria-hidden','true');arena.append(node);return node;};
  const shade=layer('div','saint-shade'),canvas=layer('canvas','saint-motes') as HTMLCanvasElement,pieces=layer('div','saint-pieces');
  const shown=new WeakSet<Combatant>();
  let solo:AbortController|null=null;
  const sprite=(id='lapucelle')=>Array.from(arena.querySelectorAll<HTMLElement>('.unit-sprite')).find(el=>el.dataset.unit===id);

  // ---- One scene: timers and animations that all end together ---------------------------
  function scene(signal:AbortSignal){
    const running=new Set<Animation>(),nodes=new Set<Element>();
    const wait=(ms:number)=>new Promise<void>(done=>{
      if(signal.aborted)return done();
      const end=()=>{clearTimeout(timer);signal.removeEventListener('abort',end);done();},timer=setTimeout(end,ms);
      signal.addEventListener('abort',end,{once:true});
    });
    const animate=(el:Element,poses:Keyframe[],options:KeyframeAnimationOptions)=>{
      const a=el.animate(poses,{fill:'both',...options});running.add(a);return a;
    };
    const add=<T extends Element>(parent:Element,node:T):T=>{parent.append(node);nodes.add(node);return node;};
    const svg=add(document.body,document.createElementNS(SVG,'svg'));
    svg.setAttribute('class','saint-slash');svg.setAttribute('aria-hidden','true');
    function flash(opacity:number,duration:number){
      const node=add(document.body,document.createElement('div'));node.className='saint-flash';
      animate(node,[{opacity},{opacity:0}],{duration,easing:'ease-out'});
    }
    // A tapering white line that is drawn across the screen and fades.
    function slash([x1,y1]:Point,[x2,y2]:Point,width:number,time:number,hold:number,fade:number){
      const length=Math.hypot(x2-x1,y2-y1),mid=(w:number)=>`M0 0L${length/2} ${w/2}L${length} 0L${length/2} ${-w/2}Z`;
      const line=document.createElementNS(SVG,'g');
      line.setAttribute('transform',`translate(${x1} ${y1}) rotate(${Math.atan2(y2-y1,x2-x1)*180/Math.PI})`);
      line.innerHTML=`<g><path fill="#cfe0ff" opacity=".55" style="filter:blur(5px)" d="${mid(width*4)}"/><path fill="#fff" d="${mid(width)}"/></g>`;
      svg.append(line);
      animate(line.firstElementChild!,[{clipPath:`polygon(0 -60px,0 -60px,0 60px,0 60px)`},{clipPath:`polygon(0 -60px,${length}px -60px,${length}px 60px,0 60px)`}],{duration:time,easing:'ease-out'});
      const total=time+hold+fade;
      animate(line,[{opacity:1},{opacity:1,offset:(time+hold)/total},{opacity:0}],{duration:total});
    }
    function close(){
      for(const a of running)a.cancel();
      for(const node of nodes)node.remove();
      arena.classList.remove('saint-held','saint-still','saint-scene');
    }
    return {wait,animate,add,svg,flash,slash,close};
  }

  // ---- Light particles --------------------------------------------------------------------
  const ctx=canvas.getContext('2d');
  let motes:Mote[]=[],gathering=0,frame=0,last=0;
  function tick(now:number){
    frame=0;
    const body=sprite(),glowing=!!body?.closest('.saint')&&!body.classList.contains('playback-fallen')&&!body.closest('.fallen');
    if(!ctx||!body||!canvas.offsetWidth||!(glowing||gathering||motes.length)){motes=[];ctx?.clearRect(0,0,canvas.width,canvas.height);return;}
    const dt=Math.min(50,now-last)/1000;last=now;
    const base=canvas.getBoundingClientRect(),box=body.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
    const width=Math.round(base.width*ratio),height=Math.round(base.height*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const cx=box.left-base.left+box.width/2,cy=box.top-base.top+box.height*.56,tall=box.height;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,base.width,base.height);ctx.globalCompositeOperation='lighter';
    for(let n=gathering*dt;n>0;n--)if(n>=1||Math.random()<n)
      motes.push({rise:false,x:0,y:0,angle:Math.random()*7,far:170+Math.random()*420,size:.8+Math.random()*1.9,age:0,life:.8+Math.random()*.7,turn:(Math.random()-.5)*1.5});
    if(glowing&&!arena.classList.contains('saint-held')&&Math.random()<dt*7)
      motes.push({rise:true,x:(Math.random()-.5)*tall*.42,y:tall*(.05+Math.random()*.38),angle:0,far:0,size:.7+Math.random()*1.3,age:0,life:1.9+Math.random()*1.4,turn:Math.random()*6});
    motes=motes.filter(m=>(m.age+=dt/m.life)<1);
    const inward=(m:Mote,age:number):Point=>{
      const t=Math.max(0,age),e=t*t*(1.6-.6*t),r=m.far*(1-e),q=m.angle+m.turn*e;
      return [cx+Math.cos(q)*r,cy+Math.sin(q)*r*.8];
    };
    const dot=(x:number,y:number,r:number,fill:string)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();};
    for(const m of motes){
      let x:number,y:number,light:number;
      if(m.rise){
        x=cx+m.x+Math.sin(m.turn+m.age*4)*5;y=cy+m.y-m.age*tall*.62;light=Math.sin(Math.PI*m.age)*.85;
      }else{
        [x,y]=inward(m,m.age);light=Math.min(1,m.age*4)*(1-m.age*m.age*.55);
        const tail=inward(m,m.age-.05);
        ctx.strokeStyle=`rgba(225,236,255,${light*.45})`;ctx.lineWidth=m.size*.8;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...tail);ctx.stroke();
      }
      dot(x,y,m.size*3.4,`rgba(190,212,255,${light*.22})`);dot(x,y,m.size,`rgba(255,255,255,${light})`);
    }
    frame=requestAnimationFrame(tick);
  }
  /** Starts the drifting lights if she is glowing. The loop ends by itself once nothing is left to draw. */
  function glow(){
    if(frame||host.instant()||!(gathering||sprite()?.closest('.saint')))return;
    last=performance.now();frame=requestAnimationFrame(tick);
  }

  // ---- The awakening ------------------------------------------------------------------------
  async function awaken(unit:Combatant|undefined,signal:AbortSignal):Promise<void>{
    if(unit)shown.add(unit);
    const body=sprite();
    if(signal.aborted||!body)return;
    const s=scene(signal),wake=()=>{body.closest('.battle-hero')?.classList.add('saint');glow();};
    const before=esc(L.hero.passives[L.hero.passives.length-1].name),line=esc(L.saint.flavor.split('\n')[0]);
    const plate=s.add(document.body,document.createElement('div'));
    plate.className='saint-name';
    plate.innerHTML=`<div><span class="old upper" aria-hidden="true">${before}</span><span class="old lower" aria-hidden="true">${before}</span><strong>${esc(L.saint.name)}</strong></div><p>${line}</p>`;
    plate.setAttribute('role','status');
    try{
      if(host.instant()){
        plate.classList.add('static');wake();
        await s.wait(2600);
        return;
      }
      const a=arena.getBoundingClientRect(),b=body.getBoundingClientRect();
      shade.style.setProperty('--x',b.left-a.left+b.width/2+'px');
      shade.style.setProperty('--y',b.top-a.top+b.height*.56+'px');
      arena.classList.add('saint-held','saint-scene');
      await s.wait(450);
      s.animate(shade,[{opacity:0},{opacity:1}],{duration:1300,easing:'ease-in-out'});
      await s.wait(900);
      gathering=70;glow();
      await s.wait(700);
      if(signal.aborted)return;
      gathering=170;
      const image=body.querySelector('.unit-sprite-image');
      if(image)s.animate(image,[{filter:'drop-shadow(0 0 0 #fff0)'},{filter:'drop-shadow(0 0 2px #fff) drop-shadow(0 0 16px #e5eeff)'}],{duration:1500});
      await s.wait(500);
      const [upper,lower]=Array.from(plate.querySelectorAll('.old')),name=plate.querySelector('strong')!,text=plate.querySelector('p')!;
      for(const el of [upper,lower])s.animate(el,[{opacity:0,filter:'blur(8px)'},{opacity:.85,filter:'blur(0)'}],{duration:700});
      await s.wait(1050);
      gathering=0;
      await s.wait(350);
      if(signal.aborted)return;
      host.sound('swing');
      s.slash([innerWidth*1.03,innerHeight*.04],[-innerWidth*.03,innerHeight*.9],5,130,160,420);
      await s.wait(110);
      s.flash(.3,260);
      for(const [el,way] of [[upper,1],[lower,-1]] as [Element,number][])
        s.animate(el,[{opacity:.85,translate:'0 0'},{opacity:.85,translate:`${14*way}px ${-7*way}px`,offset:.35},{opacity:0,translate:`${34*way}px ${-16*way}px`,filter:'blur(5px)'}],{duration:620,easing:'ease-out'});
      await s.wait(330);
      s.animate(name,[{opacity:0,filter:'brightness(3) blur(10px)',letterSpacing:'.3em'},{opacity:1,filter:'brightness(1) blur(0)',letterSpacing:'.14em'}],{duration:620,easing:'cubic-bezier(.1,.7,.2,1)'});
      await s.wait(750);
      s.animate(text,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:700,easing:'ease-out'});
      await s.wait(2500);
      wake();
      for(const el of [name,text])s.animate(el,[{opacity:1},{opacity:0}],{duration:550});
      s.animate(shade,[{opacity:1},{opacity:0}],{duration:750});
      await s.wait(750);
    }finally{gathering=0;s.close();wake();}
  }
  /** Outside playback: the passive woke while the turn was being prepared. */
  async function notice(unit:Combatant|undefined):Promise<void>{
    if(!unit?.saint||shown.has(unit)||unit.hp<=0)return glow();
    solo?.abort();
    sprite()?.closest('.battle-hero')?.classList.remove('saint');
    const mine=solo=new AbortController();
    if(!host.instant())screen.inert=true;
    try{await awaken(unit,mine.signal);}
    finally{if(solo===mine){solo=null;screen.inert=false;}}
  }
  function reset(){
    if(solo){solo.abort();solo=null;screen.inert=false;}
  }

  // ---- The space-cutting slash ------------------------------------------------------------------
  const side=(a:Point,b:Point,p:Point)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
  /** The part of a convex polygon on one side of a line. */
  function cut(shape:Point[],a:Point,b:Point,way:number):Point[]{
    const out:Point[]=[];
    shape.forEach((p,i)=>{
      const q=shape[(i+1)%shape.length],u=side(a,b,p)*way,v=side(a,b,q)*way;
      if(u>=0)out.push(p);
      if(u*v<0){const t=u/(u-v);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    });
    return out;
  }
  const area=(shape:Point[])=>Math.abs(shape.reduce((sum,p,i)=>{const q=shape[(i+1)%shape.length];return sum+p[0]*q[1]-q[0]*p[1];},0))/2;
  function piece(shape:Point[]):HTMLElement{
    const node=document.createElement('div');
    node.style.clipPath='polygon('+shape.map(([x,y])=>`${x}px ${y}px`).join(',')+')';
    const copy=scenery.cloneNode(true) as HTMLElement;
    copy.removeAttribute('style');
    node.append(copy);pieces.append(node);
    return node;
  }
  /** Stops the field and splits the backdrop. The returned function breaks it, together with the damage. */
  async function sever(targetId:string,signal:AbortSignal):Promise<()=>Promise<void>>{
    const s=scene(signal);
    const clear=()=>{pieces.replaceChildren();scenery.style.removeProperty('visibility');s.close();};
    const quit=async()=>{clear();};
    signal.addEventListener('abort',clear,{once:true});
    arena.classList.add('saint-held','saint-still');
    await s.wait(420);
    if(signal.aborted)return quit;
    const frame=arena.getBoundingClientRect(),[ox,oy]=[frame.left+arena.clientLeft,frame.top+arena.clientTop],w=arena.clientWidth,h=arena.clientHeight;
    const from:Point=[-innerWidth*.03,oy+h*.93],to:Point=[innerWidth*1.03,oy+h*.1];
    const a:Point=[from[0]-ox,from[1]-oy],b:Point=[to[0]-ox,to[1]-oy],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    host.sound('swing');
    s.slash(from,to,3,90,120,330);
    await s.wait(130);
    if(signal.aborted)return quit;
    const box:Point[]=[[0,0],[w,0],[w,h],[0,h]];
    const shift=(way:number)=>`${-way*(b[0]-a[0])/length*9}px ${-way*(b[1]-a[1])/length*9}px`;
    const halves=[-1,1].map(way=>({way,shape:cut(box,a,b,way)}));
    for(const half of halves)s.animate(piece(half.shape),[{translate:'0 0'},{translate:shift(half.way)}],{duration:170,easing:'cubic-bezier(.1,.9,.2,1)'});
    const crack=document.createElementNS(SVG,'path');
    crack.setAttribute('d',`M${from}L${to}`);crack.setAttribute('class','saint-crack');s.svg.append(crack);
    scenery.style.visibility='hidden';
    await s.wait(820);
    return async()=>{
      if(signal.aborted)return clear();
      const target=sprite(targetId)?.getBoundingClientRect(),x=target?target.left-ox+target.width/2:w*.8;
      const core:Point=[x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])];
      const near:Point=[core[0]-w*.33,core[1]+h*.2],far:Point=[core[0]-w*.6,core[1]+h*.34];
      let shards=halves;
      for(const [point,angle] of [[core,.35],[core,1.1],[core,1.95],[core,2.65],[near,1.25],[near,2.3],[far,1.75]] as [Point,number][]){
        const other:Point=[point[0]+Math.cos(angle),point[1]+Math.sin(angle)];
        shards=shards.flatMap(x=>[-1,1].map(way=>({way:x.way,shape:cut(x.shape,point,other,way)})).filter(x=>x.shape.length>2));
      }
      shards=shards.filter(x=>area(x.shape)>600);
      scenery.style.removeProperty('visibility');pieces.replaceChildren();crack.remove();
      const edges=document.createElementNS(SVG,'g');
      edges.setAttribute('class','saint-edges');
      edges.innerHTML=shards.map(x=>`<polygon points="${x.shape.map(p=>(p[0]+ox)+','+(p[1]+oy)).join(' ')}"/>`).join('');
      s.svg.append(edges);
      s.animate(edges,[{opacity:1},{opacity:0}],{duration:420,easing:'ease-out'});
      for(const {way,shape} of shards){
        const el=piece(shape),mid=[0,1].map(k=>shape.reduce((sum,p)=>sum+p[k]/shape.length,0));
        el.style.transformOrigin=`${mid[0]}px ${mid[1]}px`;
        const dx=mid[0]-core[0],dy=mid[1]-core[1],d=Math.hypot(dx,dy)||1,push=40+Math.random()*50;
        s.animate(el,[
          {translate:shift(way),rotate:'0deg',scale:1,opacity:1,filter:'brightness(1.7)'},
          {translate:`${dx/d*12}px ${dy/d*12}px`,scale:.97,opacity:1,offset:.22,filter:'brightness(1.15)'},
          {translate:`${dx/d*push}px ${dy/d*push+70}px`,rotate:(Math.random()-.5)*22+'deg',scale:.72,opacity:0,filter:'brightness(1)'}
        ],{duration:800+Math.random()*250,easing:'cubic-bezier(.4,0,.8,.6)'});
      }
      s.flash(.55,300);
      arena.classList.remove('saint-still','saint-held');
      await s.wait(1060);
      signal.removeEventListener('abort',clear);
      clear();
    };
  }
  return {awaken,notice,reset,sever,glow};
}
