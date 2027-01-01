// Every effect is synthesized, so the game ships without audio files.
export type SoundName='click'|'card'|'swing'|'clash'|'hit'|'heavy'|'guard'|'evade'|'burn'|'heal'|'defeat'|'win'|'lose'|'tick'|'clock'|'timestop'|'shot';
export interface SoundSettings {enabled:boolean;volume:number}

type Tone={wave:OscillatorType;from:number;to?:number;at?:number;length:number;gain:number};
type Noise={filter:BiquadFilterType;from:number;to?:number;at?:number;length:number;gain:number};
const recipes:Record<SoundName,{tones?:Tone[];noises?:Noise[]}>={
  click:{tones:[{wave:'triangle',from:720,to:520,length:.05,gain:.12}]},
  card:{noises:[{filter:'bandpass',from:2600,to:1200,length:.08,gain:.55}]},
  swing:{noises:[{filter:'bandpass',from:700,to:2400,length:.11,gain:.75}]},
  clash:{
    tones:[{wave:'square',from:760,to:560,length:.26,gain:.08},{wave:'triangle',from:1180,to:980,length:.36,gain:.14},{wave:'sine',from:125,to:42,length:.3,gain:.55}],
    noises:[{filter:'lowpass',from:2600,to:600,length:.14,gain:.4}]
  },
  hit:{tones:[{wave:'sine',from:190,to:62,length:.13,gain:.5}],noises:[{filter:'lowpass',from:2400,to:500,length:.1,gain:.42}]},
  heavy:{tones:[{wave:'sine',from:150,to:38,length:.28,gain:.7},{wave:'square',from:90,to:40,length:.12,gain:.12}],noises:[{filter:'lowpass',from:3200,to:260,length:.22,gain:.6}]},
  guard:{tones:[{wave:'triangle',from:620,to:430,length:.16,gain:.26},{wave:'sine',from:930,to:860,length:.2,gain:.12}],noises:[{filter:'bandpass',from:1500,length:.05,gain:.2}]},
  evade:{noises:[{filter:'bandpass',from:900,to:3600,length:.17,gain:.8}]},
  burn:{tones:[{wave:'sawtooth',from:170,to:90,length:.12,gain:.1}],noises:[{filter:'bandpass',from:1300,to:600,length:.18,gain:.6}]},
  heal:{tones:[{wave:'sine',from:660,length:.14,gain:.22},{wave:'sine',from:990,at:.08,length:.2,gain:.22}]},
  defeat:{tones:[{wave:'triangle',from:330,to:70,length:.5,gain:.34}],noises:[{filter:'lowpass',from:900,to:120,length:.4,gain:.3}]},
  win:{tones:[523,659,784,1047].map((from,i)=>({wave:'triangle' as const,from,at:i*.13,length:i===3?.6:.22,gain:.2}))},
  lose:{tones:[392,330,262,196].map((from,i)=>({wave:'triangle' as const,from,at:i*.19,length:i===3?.7:.28,gain:.2}))},
  tick:{tones:[{wave:'triangle',from:880,to:360,length:.09,gain:.12}]},
  clock:{tones:Array.from({length:7},(_,i)=>({wave:'square' as const,from:i%2?1500:1900,to:900,at:i*.07,length:.035,gain:.07}))},
  timestop:{tones:[{wave:'sine',from:880,to:55,length:.55,gain:.4},{wave:'triangle',from:1760,length:.7,gain:.1}],noises:[{filter:'lowpass',from:2200,to:120,length:.45,gain:.35}]},
  shot:{tones:[{wave:'triangle',from:1500,to:260,length:.16,gain:.2}],noises:[{filter:'bandpass',from:3200,to:700,length:.14,gain:.6}]}
};

export function createSoundBoard(settings:SoundSettings) {
  let context:AudioContext|undefined;
  let master:GainNode|undefined;
  let noise:AudioBuffer|undefined;
  const played=new Map<SoundName,number>();
  const level=()=>settings.enabled?settings.volume:0;
  function envelope(at:number,length:number,gain:number):GainNode {
    const node=context!.createGain();
    node.gain.setValueAtTime(.0001,at);
    node.gain.exponentialRampToValueAtTime(gain,at+.005);
    node.gain.exponentialRampToValueAtTime(.0001,at+length);
    node.connect(master!);
    return node;
  }
  function run(source:OscillatorNode|AudioBufferSourceNode,nodes:AudioNode[],at:number,length:number) {
    source.start(at);
    source.stop(at+length+.02);
    source.onended=()=>{for(const node of [source,...nodes])node.disconnect();};
  }
  return {
    // Browsers allow sound only after a gesture, so the context is created by one.
    unlock():void {
      try {
        if(!context){
          if(typeof AudioContext==='undefined')return;
          context=new AudioContext();
          master=context.createGain();
          master.gain.value=level();
          master.connect(context.destination);
          noise=context.createBuffer(1,Math.ceil(context.sampleRate*.5),context.sampleRate);
          const data=noise.getChannelData(0);
          for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        }
        if(context.state==='suspended')void context.resume().catch(()=>{});
      } catch {context=undefined;}
    },
    configure(next:SoundSettings):void {
      settings=next;
      if(master)master.gain.value=level();
    },
    play(name:SoundName):void {
      if(!context||!master||!noise||!level())return;
      const now=context.currentTime;
      // Simultaneous identical effects would only get louder.
      if(now-(played.get(name)??-1)<.04)return;
      played.set(name,now);
      const {tones=[],noises=[]}=recipes[name];
      for(const tone of tones){
        const at=now+(tone.at??0),source=context.createOscillator(),gain=envelope(at,tone.length,tone.gain);
        source.type=tone.wave;
        source.frequency.setValueAtTime(tone.from,at);
        if(tone.to)source.frequency.exponentialRampToValueAtTime(tone.to,at+tone.length);
        source.connect(gain);
        run(source,[gain],at,tone.length);
      }
      for(const burst of noises){
        const at=now+(burst.at??0),source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=envelope(at,burst.length,burst.gain);
        source.buffer=noise;
        filter.type=burst.filter;
        filter.frequency.setValueAtTime(burst.from,at);
        if(burst.to)filter.frequency.exponentialRampToValueAtTime(burst.to,at+burst.length);
        source.connect(filter).connect(gain);
        run(source,[filter,gain],at,burst.length);
      }
    }
  };
}
