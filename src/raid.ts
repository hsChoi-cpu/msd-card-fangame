type RaidDifficulty = 'OMEN' | 'CALAMITY' | 'OBLIVION';

interface RaidBossEntry {
  name: string;
  portrait?: string;
  encounters: Partial<Record<RaidDifficulty, BossEncounter>>;
}

interface RaidProgress {
  regularClears: number;
  oblivionClears: number[];
  announcedClears: number;
  announcedOblivion: number;
  developerUnlock?: true;
  extraClears?: string[];
}

(function (root: any) {
  const difficulties: readonly RaidDifficulty[] = ['OMEN', 'CALAMITY', 'OBLIVION'];
  // Each entry corresponds to one position, starting at 1 o'clock.
  const bosses: (RaidBossEntry | null)[] = [
    root.AbaddonRaid ?? null, (root.RaidExpansion??(typeof module!=='undefined'?require('./expansion.js'):null))?.entry??null, (root.Abraxas??(typeof module!=='undefined'?require('./abraxas.js'):null))?.entry??null, (root.Reha??(typeof module!=='undefined'?require('./reha.js'):null))?.entry??null, (root.Marian??(typeof module!=='undefined'?require('./marian.js'):null))?.entry??null, null, null, null, null, null, null, null
  ];
  // Temporary: until CALAMITY has its own numbers it reuses the OMEN encounter, with a free party.
  for(const boss of bosses)if(boss?.encounters.OMEN&&!boss.encounters.CALAMITY){
    const {fixedParty:_,...shared}=boss.encounters.OMEN;
    boss.encounters.CALAMITY=shared;
  }
  // Raid selection and progression share the same zero-based boss position.
  const partyLimits: readonly Readonly<Record<RaidDifficulty,number>>[] = [
    {OMEN:3,CALAMITY:3,OBLIVION:6}, // 1. Abaddon
    {OMEN:3,CALAMITY:3,OBLIVION:6},
    {OMEN:3,CALAMITY:3,OBLIVION:6},
    {OMEN:3,CALAMITY:3,OBLIVION:6},
    {OMEN:2,CALAMITY:4,OBLIVION:6},
    {OMEN:2,CALAMITY:4,OBLIVION:6},
    {OMEN:2,CALAMITY:4,OBLIVION:6},
    {OMEN:2,CALAMITY:5,OBLIVION:6},
    {OMEN:3,CALAMITY:5,OBLIVION:6},
    {OMEN:2,CALAMITY:6,OBLIVION:6},
    {OMEN:1,CALAMITY:6,OBLIVION:6},
    {OMEN:1,CALAMITY:6,OBLIVION:6}
  ];

  function partyLimit(index:number,difficulty:RaidDifficulty):number {
    if(!Number.isInteger(index)||!partyLimits[index]||!difficulties.includes(difficulty)){
      throw new RangeError('올바른 보스와 난이도를 선택해 주세요.');
    }
    return partyLimits[index][difficulty];
  }

  const regularClearCount = bosses.length * 2;

  function readProgress(value: unknown): RaidProgress {
    const raw = value as Partial<RaidProgress> | null | undefined;
    const count = (n: unknown, max: number) => typeof n === 'number' && Number.isInteger(n)
      ? Math.min(max, Math.max(0, n)) : 0;
    const regularClears = count(raw?.regularClears, regularClearCount);
    const oblivionClears = regularClears === regularClearCount && Array.isArray(raw?.oblivionClears)
      ? [...new Set(raw.oblivionClears.filter(n => Number.isInteger(n) && n >= 0 && n < bosses.length))]
      : [];
    return {
      regularClears, oblivionClears,
      ...(raw?.developerUnlock===true?{developerUnlock:true as const}:{}),
      ...(Array.isArray(raw?.extraClears)&&raw.extraClears.length?{extraClears:[...new Set(raw.extraClears.filter(key=>
        typeof key==='string'&&/^([0-9]|1[01]):(OMEN|CALAMITY|OBLIVION)$/.test(key)))]}:{}),
      announcedClears: count(raw?.announcedClears, regularClears),
      announcedOblivion: count(raw?.announcedOblivion, oblivionClears.length)
    };
  }

  function isUnlocked(progress: RaidProgress, index: number, difficulty: RaidDifficulty): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= bosses.length) return false;
    if(progress.developerUnlock&&difficulties.includes(difficulty))return true;
    switch (difficulty) {
      case 'OMEN': return progress.regularClears >= index * 2;
      case 'CALAMITY': return progress.regularClears >= index * 2 + 1;
      case 'OBLIVION': return progress.regularClears === regularClearCount;
      default: return false;
    }
  }

  function isCleared(progress: RaidProgress, index: number, difficulty: RaidDifficulty): boolean {
    if (!isUnlocked(progress, index, difficulty)) return false;
    if(progress.extraClears?.includes(`${index}:${difficulty}`))return true;
    if (difficulty === 'OBLIVION') return progress.oblivionClears.includes(index);
    return progress.regularClears > index * 2 + (difficulty === 'CALAMITY' ? 1 : 0);
  }

  function recordClear(progress: RaidProgress, index: number, difficulty: RaidDifficulty): RaidProgress {
    if (!isUnlocked(progress, index, difficulty) || isCleared(progress, index, difficulty)) return progress;
    const sequential=isUnlocked({...progress,developerUnlock:undefined},index,difficulty);
    if(!sequential)return {...progress,extraClears:[...(progress.extraClears??[]),`${index}:${difficulty}`]};
    if (difficulty === 'OBLIVION') return {...progress, oblivionClears: [...progress.oblivionClears, index]};
    let regularClears=progress.regularClears+1;
    while(regularClears<regularClearCount&&progress.extraClears?.includes(
      `${Math.floor(regularClears/2)}:${regularClears%2?'CALAMITY':'OMEN'}`))regularClears++;
    return {...progress, regularClears};
  }

  function isHeroUnlocked(progress:RaidProgress,id:string):boolean {
    return bosses.some((boss,index)=>boss?.encounters.OMEN?.fixedParty?.includes(id)&&isCleared(progress,index,'OMEN'));
  }

  const api = {isHeroUnlocked,difficulties, bosses, regularClearCount, partyLimit, readProgress, isUnlocked, isCleared, recordClear};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RaidCampaign = api;
})(typeof window !== 'undefined' ? window : globalThis);
