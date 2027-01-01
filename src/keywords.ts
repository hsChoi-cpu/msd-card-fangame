export interface KeywordInfo {
  name: string;
  tooltip: string;
  flavor?: string;
  color?: string;
  icon?: string;
  aliases?: readonly string[];
}

const tooltips: Record<string,string> = {
  ATTACK_UP: '공격·연속 공격·광역 공격 카드의 위력이 수치만큼 증가한다.',
  ATTACK_DOWN: '공격·연속 공격·광역 공격 카드의 위력이 수치만큼 감소한다.',
  DEFENSE_UP: '방어, 회피, 반격 카드의 위력이 수치만큼 증가한다.',
  DEFENSE_DOWN: '방어, 회피, 반격 카드의 위력이 수치만큼 감소한다.',
  POWER_UP: '카드 위력이 수치만큼 증가한다.',
  POWER_DOWN: '카드 위력이 수치만큼 감소한다.',
  HASTE: '다음 턴에 예약된 수치만큼 행동 슬롯 속도가 증가한다.',
  BIND: '다음 턴에 예약된 수치만큼 행동 슬롯 속도가 감소한다. 속도는 최소 1이다.',
  PROTECTION: '받는 일반 공격 피해량이 수치 1당 10% 감소한다.',
  VULNERABLE: '받는 일반 공격 피해량이 수치 1당 10% 증가한다.',
  EVADE: '회피 위력이 들어오는 타격의 위력 이상이면 해당 타격을 회피한다. 실패하면 회피 효과가 사라진다. 중복 부여 시 높은 회피 위력을 유지한다.',
  SHIELD: '받는 피해를 보호막 수치만큼 흡수한다. 흡수한 피해만큼 보호막이 줄고 남은 피해는 체력에 적용된다.',
  BURN: '턴 종료 시 위력만큼 고정 피해를 받고 횟수가 1 감소한다. 보호와 취약을 무시하며 보호막으로 흡수할 수 있다.',
  BLEED: '카드 행동 발동 시 위력만큼 고정 피해를 받고 횟수가 1 감소한다. 연속 공격은 타격마다 발동한다. 턴 종료 시에는 횟수가 줄지 않는다.',
  RUPTURE: '적중당할 때 위력만큼 고정 피해를 받고 횟수가 1 감소한다. 보호막이 공격 피해를 모두 흡수해도 발동한다. 회피나 가호로 무효화된 타격에는 발동하지 않는다.',
  POISON: '카드 사용 또는 연속 공격의 개별 타격 직전에 성장할 수 있다. 성장 확률은 위력과 횟수의 합(최대 50)%이며, 성공 시 위력과 횟수가 각각 합을 10으로 나눈 몫 +1(최대 5)만큼 증가한다. 턴 종료 시 보호막을 무시하고 위력만큼 피해를 주며 횟수가 1 감소한다.',
  CORROSION: '턴 시작 시 최대 체력의 수치%만큼 보호막을 무시하고 체력을 감소시킨 뒤 수치가 1 감소한다.',
  PARALYSIS: '다음 비특수 카드의 위력이 10 감소한다. 해당 카드를 사용하면 수치가 1 감소한다. 소모되지 않은 수치는 턴 종료 시 전부 소멸한다.',
  TAUNT: '다음 턴에 도발 부여자를 보스의 공격 대상으로 지정한다. 여러 도발이 예약되면 마지막 예약을 사용하며, 부여자가 전투 불능이면 무효화된다. 녹투아가 부여한 도발은 부여한 턴에 바로 적용되어 대상의 공격이 즉시 녹투아에게 향한다.',
  DISTRACTION: '다음 비특수 카드의 위력이 수치만큼 감소한다. 사용하거나 턴이 종료되면 사라진다.',
  DAMAGE_DOWN: '가하는 일반 공격 피해량이 위력 1당 10% 감소한다. 턴 종료 시 횟수가 1 감소한다.',
  LOCKDOWN: '다음 턴의 행동 슬롯 속도가 1로 고정된다. 적용된 턴이 끝나면 사라진다.',
  MANA_BACKFLOW: '자연 회복과 카드 효과에 의한 마력 회복을 막는다. 턴 종료 시 수치가 1 감소한다.',
  MANA_LEAK: '모든 카드의 마력 비용이 수치만큼 증가한다. 턴 종료 시 사라진다.',
  MARK: '부여자별로 따로 기록되는 표식이다. 구체적인 효과는 표식을 부여한 캐릭터나 카드에 따라 정해진다. 별도 지속 효과가 없는 표식은 턴 종료 시 제거된다.',
  BREATH: '타격이 적중할 때 위력 1당 5% 확률로 치명타가 발생한다. 성공 시 피해량이 1.2배가 되고 횟수가 1 감소한다. 턴 종료 시 횟수는 감소하지 않는다.',
  REGEN: '턴 시작 시 최대 체력의 수치%만큼 회복한 뒤 수치가 1 감소한다.',
  FOCUS: '다음 비특수 카드의 위력이 수치만큼 증가한다. 사용하거나 턴이 종료되면 사라진다.',
  DAMAGE_UP: '가하는 일반 공격 피해량이 위력 1당 10% 증가한다. 턴 종료 시 횟수가 1 감소한다.',
  MANA_EFFICIENCY: '모든 카드의 마력 비용이 수치만큼 감소한다. 턴 종료 시 사라진다.',
  BLESSING: '적중한 타격 하나의 피해와 적중 효과, 파열을 무효화하고 수치를 1 소모한다. 공격 시 효과는 유지되며 턴 종료 시 사라진다.',
  LIFESTEAL: '실제로 깎은 체력의 수치×10%만큼 자신을 회복한다. 턴 종료 시 사라진다.'
};

export function keywordCatalog(names:Record<string,string>, resourceGroups:readonly Record<string,KeywordInfo>[]):Map<string,KeywordInfo> {
  const catalog=new Map<string,KeywordInfo>(Object.entries(names).map(([id,name])=>[id,{name,tooltip:tooltips[id]??'등록된 상세 설명이 없습니다.'}]));
  for(const resources of resourceGroups)for(const [id,info] of Object.entries(resources))catalog.set(id,info);
  return catalog;
}

const word=/[\p{L}\p{M}\p{N}_]/u;
const number=/^(?:[x×]\s*)?\d+(?=$|[^\p{L}\p{M}_])/u;
const particle=/^(?:으로부터|에게서|한테서|에게|까지|부터|처럼|보다|에서|으로|이란|이라면|이라도|이면|이며|이며서|이다|이라는|라고|라도|인|은|는|이|가|을|를|의|에|와|과|도|만|로)(?=$|[^\p{L}\p{M}\p{N}_])/u;

export function keywordMatches(catalog:ReadonlyMap<string,KeywordInfo>) {
  const labels=new Map<string,string>();
  for(const [id,info] of catalog){
    for(const label of [info.name,...(info.aliases??[])])if(label)labels.set(label,id);
  }
  const pattern=Array.from(labels.keys()).sort((a,b)=>b.length-a.length)
    .map(label=>label.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')).join('|');
  return (sentence:string)=>{
    if(!pattern)return [];
    return Array.from(sentence.matchAll(new RegExp(pattern,'gu'))).flatMap(match=>{
      const index=match.index!;
      const label=match[0];
      const left=sentence[index-1]??'';
      const right=sentence.slice(index+label.length);
      if(word.test(left)||(word.test(right[0]??'')&&!particle.test(right)&&!number.test(right)))return [];
      return [{id:labels.get(label)!,label,index}];
    });
  };
}
