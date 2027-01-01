// Backdrop and art shared by the main menu, the boss selection and the formation screen.

interface ArtBounds {x:number;y:number;w:number;h:number;ratio:number}
const bounds=new Map<string,ArtBounds>();

// Sprites come with different transparent margins. Cropping to the drawn area lets every character stand at the same scale.
function measure(img:HTMLImageElement):ArtBounds {
  const full={x:0,y:0,w:1,h:1,ratio:img.naturalWidth/img.naturalHeight||1};
  const size=256,canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return full;
  ctx.drawImage(img,0,0,size,size);
  const data=ctx.getImageData(0,0,size,size).data;
  let left=size,top=size,right=-1,bottom=-1;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*size+x)*4+3]>12){
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  if(right<0)return full;
  const w=(right-left+1)/size,h=(bottom-top+1)/size;
  return {x:left/size,y:top/size,w,h,ratio:full.ratio*w/h};
}
const percent=(n:number)=>(n*100).toFixed(2)+'%';
const cropStyle=(b:ArtBounds)=>`left:${percent(-b.x/b.w)};top:${percent(-b.y/b.h)};width:${percent(1/b.w)};height:${percent(1/b.h)}`;

/** `src` must already be safe to place in an attribute. */
export function artMarkup(src:string):string {
  if(!src)return '';
  const b=bounds.get(src);
  return `<span class="night-art${b?' ready':''}"${b?` style="--ratio:${b.ratio.toFixed(4)}"`:''}><img src="${src}" alt="" draggable="false"${b?` style="${cropStyle(b)}"`:''}></span>`;
}
document.addEventListener('load',ev=>{
  const img=ev.target as HTMLImageElement,art=img.parentElement;
  if(!art?.classList.contains('night-art')||art.classList.contains('ready'))return;
  const src=img.getAttribute('src')!;
  if(!bounds.has(src))bounds.set(src,measure(img));
  const b=bounds.get(src)!;
  img.style.cssText=cropStyle(b);
  art.style.setProperty('--ratio',b.ratio.toFixed(4));
  art.classList.add('ready');
},true);

/** Draws the skyline. `lit` runs from 0 to 1 and turns more windows on. */
export function drawNightCity(canvas:HTMLCanvasElement,lit:number,moon:boolean):void {
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const dpr=Math.min(2,window.devicePixelRatio||1),w=window.innerWidth,h=window.innerHeight;
  canvas.width=w*dpr;canvas.height=h*dpr;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  let seed=77;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const vertical=(a:number,b:number,colors:string[])=>{
    const g=ctx.createLinearGradient(0,a,0,b);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  };
  const light=.05+.61*Math.max(0,Math.min(1,lit)),horizon=h*.73;
  ctx.fillStyle=vertical(0,horizon,['#070b1d','#131a44','#3a2f6b','#8a4f78']);ctx.fillRect(0,0,w,horizon);
  for(let i=0;i<170;i++){
    ctx.globalAlpha=.25+random()*.7;ctx.fillStyle='#fff';
    const size=random()<.1?2:1;
    ctx.fillRect(random()*w,random()*horizon*.6,size,size);
  }
  ctx.globalAlpha=1;
  if(moon){
    const x=w*.56,y=h*.2,r=h*.075,halo=ctx.createRadialGradient(x,y,r*.6,x,y,r*5);
    halo.addColorStop(0,'#ffe9b566');halo.addColorStop(1,'#ffe9b500');
    ctx.fillStyle=halo;ctx.fillRect(0,0,w,horizon);
    ctx.fillStyle='#fff0c9';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  }
  const row=(min:number,max:number,width:number,colors:string[],ww:number,wh:number,share:number)=>{
    for(let x=-20;x<w+20;){
      const bw=width*(.6+random()*.9),top=horizon-h*(min+random()*(max-min)),roof=random();
      ctx.fillStyle=vertical(top,horizon,colors);
      ctx.fillRect(x,top,bw,horizon-top+2);
      if(roof<.25)ctx.fillRect(x+bw*.3,top-h*.03,bw*.4,h*.03);
      else if(roof<.4)ctx.fillRect(x+bw*.5,top-h*.07,2,h*.07);
      for(let a=top+wh*1.4;a<horizon-wh*2;a+=wh*2)for(let b=x+ww;b<x+bw-ww*1.3;b+=ww*2){
        const on=random()<light*share,tone=random();
        ctx.fillStyle=!on?'#8f9ccf':tone<.72?'#ffcf7d':tone<.9?'#ffe9bd':'#9fd6ff';
        ctx.globalAlpha=on?.55+tone*.45:.07;
        ctx.fillRect(b,a,ww,wh);
      }
      ctx.globalAlpha=1;
      x+=bw+random()*width*.12;
    }
  };
  row(.2,.47,h*.1,['#2a2c62','#4b3a72'],h*.005,h*.006,.8);
  row(.12,.36,h*.15,['#171d47','#262654'],h*.009,h*.011,1);
  row(.05,.22,h*.24,['#0b112c','#12183a'],h*.016,h*.016,1.1);
  ctx.fillStyle=vertical(horizon-h*.18,horizon,['rgba(255,184,107,0)',`rgba(255,178,104,${.08+light*.34})`]);
  ctx.fillRect(0,horizon-h*.18,w,h*.18);
  ctx.fillStyle=vertical(horizon,h,['#1b2042','#0a0e20']);ctx.fillRect(0,horizon,w,h-horizon);
  for(let i=0;i<w/7*light*1.3;i++){
    const x=random()*w,length=h*(.03+random()*.14);
    ctx.globalAlpha=.05+random()*.13;ctx.fillStyle=random()<.8?'#ffc670':'#9fd6ff';
    ctx.fillRect(x,horizon+random()*h*.05,2+random()*5,length);
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='#ffd27d55';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,horizon);ctx.lineTo(w,horizon);ctx.stroke();
  for(let x=w*.07;x<w;x+=w*.215){
    const lx=x+h*.035,ly=horizon-h*.21;
    ctx.strokeStyle='#070b1b';ctx.lineWidth=h*.006;
    ctx.beginPath();ctx.moveTo(x,horizon+h*.02);ctx.lineTo(x,horizon-h*.2);ctx.lineTo(lx,horizon-h*.215);ctx.stroke();
    const lamp=ctx.createRadialGradient(lx,ly,0,lx,ly,h*.11);
    lamp.addColorStop(0,'#ffe3a6dd');lamp.addColorStop(.12,'#ffd27d77');lamp.addColorStop(1,'#ffd27d00');
    ctx.fillStyle=lamp;ctx.fillRect(lx-h*.13,ly-h*.12,h*.26,h*.24);
  }
}

/** Globe and ring behind the twelve boss positions. */
export function raidDialMarkup():string {
  const ticks=(count:number,inner:(i:number)=>number,outer:number)=>Array.from({length:count},(_,i)=>{
    const a=i*2*Math.PI/count,p=(r:number)=>`${(500+r*Math.sin(a)).toFixed(1)} ${(500-r*Math.cos(a)).toFixed(1)}`;
    return `M${p(inner(i))}L${p(outer)}`;
  }).join('');
  const R=250;
  const meridians=[.2,.5,.78].map(k=>`<ellipse cx="500" cy="500" rx="${R*k}" ry="${R}"/>`).join('');
  const parallels=[-.8,-.54,-.27,0,.27,.54,.8].map(k=>{
    const half=R*Math.sqrt(1-k*k),y=500+k*R;
    return `<path d="M${500-half} ${y}Q500 ${y+half*.2} ${500+half} ${y}"/>`;
  }).join('');
  return `<svg viewBox="0 0 1000 1000"><defs>
<radialGradient id="dialGlass"><stop stop-color="#1c2550"/><stop offset=".75" stop-color="#10173a"/><stop offset="1" stop-color="#090e22"/></radialGradient>
<radialGradient id="dialEarth" cx=".38" cy=".3" r=".8"><stop stop-color="#4a64b4"/><stop offset=".45" stop-color="#26357a"/><stop offset="1" stop-color="#0d1433"/></radialGradient>
<radialGradient id="dialEmber" cx=".38" cy=".3" r=".85"><stop stop-color="#ff7a4f"/><stop offset=".45" stop-color="#b3202f"/><stop offset="1" stop-color="#2c0716"/></radialGradient>
<linearGradient id="dialGold" x2="1" y2="1"><stop stop-color="#fff0c4"/><stop offset=".3" stop-color="#b98a45"/><stop offset=".55" stop-color="#f3d490"/><stop offset=".8" stop-color="#8d6330"/><stop offset="1" stop-color="#e5bd74"/></linearGradient>
<filter id="dialGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="20"/></filter></defs>
<circle cx="500" cy="500" r="484" fill="#080d20" fill-opacity=".72" stroke="url(#dialGold)" stroke-width="5"/>
<path d="${ticks(240,i=>i%20?472:466,480)}" stroke="#d8b878" stroke-width="2" opacity=".55"/>
<circle cx="500" cy="500" r="400" fill="none" stroke="#1b2346" stroke-width="30"/>
<g fill="none" stroke="#b88f4f" stroke-width="2"><circle cx="500" cy="500" r="416"/><circle cx="500" cy="500" r="384"/></g>
<circle class="raid-trail" cx="500" cy="500" r="400" pathLength="360" transform="rotate(-90 500 500)"/>
<circle cx="500" cy="500" r="312" fill="url(#dialGlass)" stroke="url(#dialGold)" stroke-width="7"/>
<path d="${ticks(180,()=>289,298)}" stroke="#d8b878" stroke-width="1.6" opacity=".4"/>
<circle cx="500" cy="500" r="${R+4}" fill="#5f83ff" opacity=".4" filter="url(#dialGlow)"/>
<g class="raid-ember"><circle cx="500" cy="500" r="${R+4}" fill="#ff4a35" opacity=".55" filter="url(#dialGlow)"/></g>
<circle cx="500" cy="500" r="${R}" fill="url(#dialEarth)"/><circle class="raid-ember" cx="500" cy="500" r="${R}" fill="url(#dialEmber)"/>
<g fill="none" stroke="#c3d0ff" stroke-width="1.7" opacity=".42"><circle cx="500" cy="500" r="${R}"/><path d="M500 250V750"/>${meridians}${parallels}</g>
<g fill="none" stroke="#e9d3a4" stroke-width="1.6" opacity=".45"><rect x="452" y="452" width="96" height="96"/><rect x="452" y="452" width="96" height="96" transform="rotate(45 500 500)"/></g></svg>`;
}
