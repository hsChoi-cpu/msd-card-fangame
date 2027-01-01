(function(root:any){
  const descriptions:Record<string,string>={
  "의지의 방패": "전투 시작 시 베로니카가 황금의 방패를 얻음.\n'황금의 의지' 카드를 통해 황금의 방패를 다른 아군에게 이전 할 수 있음.\n베로니카가 황금의 방패를 보유하고 있지 않다면, '황금의 의지' 카드가 '회수' 카드로 변경됨.\n\n매 턴 시작 시 베로니카가 보호 1, 보호막 10을 얻음.",
  "기사도": "전투 시작 시 고결함을 얻음.",
  "노블레스 오블리주(Noblesse oblige)": "현재 체력이 최대 체력의 50% 미만인 아군에게 가해지는 피해의 수치의 절반을 베로니카가 고정 피해로 대신 입음.\n(보호막에 가해지는 피해 및 기타 추가 피해를 전부 포함. 최종 피해량 기준.)\n-적의 공격, 또는 기타 효과에 의한 피해만 분담하며 자신의 카드로 인한 피해, 자연적인 키워드 발동으로 인한 피해는 분담하지 않는다.",
  "호위": "전투 시작 시 전장에 존재하는 자신을 제외한 무작위 아군 1명에게 표식-보호 대상을 부여함.\n(표식-보호 대상을 보유한 아군을 '보호 대상'으로 명명함.)\n자신의 속도에 관계 없이 보호 대상에게 가해지는 공격을 가로챌 수 있음.\n'당신의 방패가 되겠습니다.'를 사용하여 보호 대상을 변경할 수 있음.\n보호 대상이 사망하였다면 베로니카의 고결함을 제거하고 대신 균열을 얻음.",
  "황금의 방패": "-최댓값 1\n이 키워드는 외부 효과로 인해 제거되지 않음.\n해당 키워드를 보유한 대상이 베로니카라면 턴 시작 시 다음과 같은 효과를 얻음.\n-보호 3\n-신속 2\n-방어력 증가 1\n\n해당 키워드를 보유한 대상이 베로니카가 아니라면 턴 시작 시 다음과 같은 효과를 얻음.\n-보호 1\n-보호막 20\n-속박 1",
  "고결함": "-최댓값 1\n가하는 피해량 -30%\n위력 증가 2",
  "균열": "-최댓값 1\n받는 피해량 +20%\n위력 증가 1",
  "표식-보호 대상": "-받는 피해량 -5%\n보호막을 얻을 때 5의 보호막을 추가로 얻음.\n해당 키워드가 부여된 대상 사망시 베로니카가 부정적인 효과를 얻음.",
  "기사의 검": "[적중 시] 출혈 2 부여.",
  "방패 타격": "베로니카가 황금의 방패를 보유하고 있다면 이 카드의 위력 2 증가, 피해량 +10%\n[합 승리 시] 다음 턴 시작시 대상에게 위력 감소 1 부여.\n[적중 시] 출혈 위력 2, 출혈 횟수 2 증가.",
  "방패 밀기": "[피격 시] 자신이 보유한 보호막 만큼 대상에게 체력 피해를 입힘.(최대 20 피해, 턴 당 1회 발동.)",
  "대검 방호": "보호 대상에게 가해지는 공격을 이 카드로 가로챘다면, 이 카드의 위력 3 증가.\n[합 승리 시] 대상에게 공격력 감소 1, 횟수 2 부여.\n[적중 시] 출혈 1 부여.",
  "원호": "보호 대상에게 가해지는 공격을 이 카드로 가로챘다면, 이 카드의 소모 마력 1 감소.\n[피격 시] 다음 턴 시작 시 위력 증가 1 얻음.\n[피격 시] 보호 대상에게 가해지는 공격을 가로챘다면, 자신을 공격한 대상을 '기사의 검'으로 일방공격",
  "당신의 방패가 되겠습니다": "[사용 시] 지정한 아군에게 보호막 10을 부여하고 표식-보호 대상을 이전함.",
  "황금의 의지": "[사용 시] 지정한 아군에게 황금의 방패를 이전함.",
  "루나를 사랑해줘": "다음을 통틀어 루나의 관심이라고 명명함.\n-표식-애착 대상\n-표식-집착 대상\n\n전투 시작 시 무작위 적군 1명에게 표식-애착 대상 1 부여.\n표식-애착 대상의 수치가 최대치이면, 턴 종료 시 표식-집착 대상으로 변경됨.\n\n루나의 관심을 보유한 적의 공격이 유니온에게 적중 시 유니온이 멘탈 붕괴를 1 얻음.\n이번 턴에 루나의 관심을 보유한 대상에게 공격이 적중하지 않았다면, 턴 종료시 멘탈 붕괴를 1 얻음.",
  "슈팅 스타": "유니온의 공격 카드가 표식-애착 대상을 보유한 대상에게 적중 시 다음과 같은 효과가 발동함.\n-'작은 별' 카드로 대상을 일방 공격\n-체력 1 회복\n\n유니온의 공격 카드가 표식-집착 대상을 보유한 대상에게 적중 시 다음과 같은 효과가 발동함.\n-'유성우' 카드로 대상을 일방 공격\n-체력 2 회복\n\n이 패시브의 효과로 발동되는 추가 공격은 마력을 소모함.\n이 패시브의 효과로 발동되는 추가 공격으로는 체력이 회복되지 않음.",
  "불안정한 정신": "카드 사용시 현재 보유한 마력이 부족하다면 부족한 수치 만큼 자신의 체력을 소모함.",
  "집중 관찰": "전투 시작 시 관찰을 얻음.\n루나의 관심을 보유한 대상을 연속해서 공격 시 관찰의 수치가 1 증가함.\n관찰의 수치만큼 유니온의 모든 공격이 추가 피해를 입힘.\n관찰의 수치는 턴 종료시 0으로 초기화 됨.",
  "행동 불능": "-최댓값 1\n이 키워드를 얻은 대상의 행동을 즉시 종료함.\n패시브, 특정 카드의 효과등으로 인해 예약되어 있는 행동 또한 즉시 취소함.\n이 키워드를 보유하고 있는 대상은 모든 카드를 사용할 수 없으며, 특정 카드를 자동으로 사용하는 효과 역시 발동하지 않음.",
  "표식-애착 대상": "-최댓값 5\n턴 종료시 수치 1 상승\n이 키워드를 보유한 대상은 다음과 같은 효과를 얻음.\n-유니온에게 받는 피해량 +{10+(수치x2)}%\n-유니온에게 가하는 피해량 +5%\n-속박 1",
  "표식-집착 대상": "-최댓값 1\n이 키워드를 보유한 대상은 다음과 같은 효과를 얻음.\n-유니온에게 받는 피해량 +30%\n-유니온에게 가하는 피해량 +10%\n-속박 2",
  "멘탈 붕괴": "-최댓값 10\n이 키워드는 외부 효과로 인해 제거되지 않음.\n수치가 6 이상이면, 즉시 사고 분산 1 얻음.\n수치가 10이면, 즉시 행동 불능을 얻음.\n이 키워드의 효과로 얻은 행동 불능은 행동 불능을 얻은 다음 턴 종료시까지 지속됨.\n이 키워드의 효과로 얻은 행동 불능이 소멸하면 즉시 수치가 5 감소함.\n루나의 관심을 보유한 대상이 사망하였다면 수치를 영구적으로 9로 고정하고 유니온이 추가로 사고 분산을 2 얻음.",
  "관찰": "-최댓값 5\n이번 턴에 루나의 관심을 보유한 대상에게 유니온의 스킬이 연속해서 적중 시 수치 1 증가.(2번째 적중부터 수치가 증가함.)\n유니온의 모든 공격 적중 시 이 키워드의 수치만큼 추가 피해를 입힘.\n턴 종료시 수치가 0으로 초기화 됨.",
  "반짝~반짝~": "[공격 전] 루나의 관심을 보유한 대상을 타겟으로 삼았다면 이 카드의 위력 1 증가.\n1타&2타&3타\n[적중 시] 다음 턴 시작 시 유니온의 손패에 '아주 작은 별' 1장을 추가함.\n[적중 시] 파열 위력 2, 파열 횟수 1 부여.",
  "아주 작은 별": "이 카드는 공격 카드로 취급됨.\n이 카드는 패시브 '슈팅 스타'의 효과를 발동하지 않음.\n이 카드는 손패의 카드 수를 차지하지 않음.\n턴 종료시 손패에서 소멸함.\n[사용 시] 대상에게 2의 피해를 입힘.",
  "유성우": "이 카드와 합을 진행하지 않은 대상에게 가하는 피해량 -50%, 루나의 관심을 보유한 대상에게는 이 효과가 적용되지 않음.\n[합 승리 시] 합을 진행한 대상이 루나의 관심을 보유하고 있다면 이 카드의 위력 2 증가.\n[적중 시] 파열 2 부여.",
  "루나는 정말 귀여워~!": "[회피 성공 시] 다음 턴 시작시 대상에게 속박 2 부여.",
  "점점 커지는 별": "이 카드는 공격 카드로 취급됨.\n이 카드를 사용하면 턴 종료시 카드 버림 더미에서 소모 마력과 피해량이 2배 증가한 상태로 다시 손패로 돌아옴.\n위 효과가 발동하면 이 카드를 일시적으로 덱에서 제외하며, 다시 손패로 돌아온 카드는 손패의 카드 수를 차지하지 않음.\n손패로 돌아온 카드를 재사용 시, 소모 마력과 피해량이 2배 증가하는 효과가 반복적으로 적용됨.\n손패로 돌아온 카드를 재사용하지 않으면 수치가 초기화되고 이 카드가 버림 더미로 들어감.\n[사용 시] 대상에게 3의 피해를 입힘. 이 피해는 적중 시 효과를 적용 받는 일반 공격 카드와 동일하게 판정함.",
  "강박적 스토킹": "[사용 시] 다음 턴 시작 시 대상에게 속박 4 부여.\n1타&2타\n[적중 시] 다음 턴 시작 시 대상에게 취약 위력 1, 취약 횟수 1 부여.\n3타\n[적중 시] 취약 2 부여.\n4타\n[적중 시] 다음 턴 시작 시 방어력 감소 2 부여.\n[공격 종료 시] 공격력 증가 위력 1, 공격력 증가 횟수 2 얻음",
  "얌전히 따라오란 말이야!": "이 카드는 멘탈 붕괴가 5 이상일시 사용할 수 있음.\n[사용 시] 이 카드의 소모 마력이 영구적으로 2 증가.\n[공격 전] 루나의 관심을 보유한 대상을 타겟으로 삼았다면 이 카드의 피해량 +20%\n[적중 시] 파열 위력 3, 파열 횟수 2 부여.",
  "붉은 사슬 패시브": "턴 시작 시 전장에 붉은 사슬을 보유한 대상이 없다면 '붉은 사슬' 카드를 장착함.\n'붉은 사슬' 카드를 장착한 턴에 붉은 사슬을 부여하지 못했다면 계약의 위반을 1 얻음.\n적에게 붉은 사슬을 부여하였다면 즉시 계약의 위반을 전부 제거함.\n붉은 사슬을 보유하고 있는 대상이 사망하였다면 순조로운 업무를 1 얻음.\n\n전장에 붉은 사슬을 보유한 대상이 존재한다면 합 패배시 흔들림을 1 얻음.\n붉은 사슬을 보유한 대상에게 합 패배시 대신 흔들림이 3 증가함.\n턴 종료시 흔들림의 수치가 10이라면 전장에 존재하는 붉은 사슬이 제거됨.",
  "합리적 업무 수행": "에덴은 붉은 사슬을 보유한 대상을 우선적으로 공격함.\n턴 시작 시 전장에 붉은 사슬을 보유한 대상이 존재한다면 속박 4를 얻음.\n이번 전투에서 처음으로 붉은 사슬을 부여한 뒤, 매 3턴마다 '사막의 창'을 사용함.\n'사막의 창'을 사용한 턴 종료시, 전장에 붉은 사슬이 남아있다면 다음 턴에 강력한 카드 '사막의 분노'를 사용함.",
  "사막의 열기": "화상으로 입는 피해량 -15%(소수점 버림)\n공격 카드를 통해 화상을 부여 시 에덴이 화상 위력 1을 추가 부여.",
  "죽음에 대한 애도": "전장에서 사망한 인원이 발생할 경우, 다음 턴 시작 시 공격력 감소 1, 보호 2, 피해량 감소 3을 얻음.",
  "시간 외 노동": "30턴 종료 시 에덴이 퇴각함.\n이 패시브가 발동하면 마법소녀 진영의 패배로 취급함.",
  "붉은 사슬 키워드": "-최댓값 1\n이 키워드는 외부 효과로 인해 이전되지 않음.\n이 키워드를 보유한 대상에게 다음과 같은 효과가 적용됨.\n-매 턴 시작 시 봉쇄, 마력 역류, 위력 감소 2를 얻음.\n-고유 능력과 관련한 패시브가 모두 비활성화됨.\n-고유 키워드의 효과가 비활성화됨.\n-붉은 사슬을 보유한 대상의 고유 키워드를 참조하는 모든 기타 효과가 비활성화됨.\n\n기존에 보유하고 있던 고유 키워드의 수치는 붉은 사슬을 보유하고 있는 동안 고정되며, 그 수치가 변동하지 않음.",
  "계약의 위반": "-최댓값 3\n이 키워드를 보유하고 있다면 매 턴 시작 시 수치당 취약 1, 공격력 증가 1을 얻음.\n이 키워드의 수치가 최대치이면 '붉은 사슬' 카드가 합 불가능으로 변경됨.",
  "순조로운 업무": "-최댓값 5\n이 키워드의 수치에 따라 매 턴 시작 시 다음과 같은 효과를 얻음.\n-1:신속 1\n-2:공격력 증가 1, 신속 2\n-3:공격력 증가 2, 방어력 증가 2, 신속 2\n-4:공격력 증가 3, 방어력 증가 2, 신속 3, 피해량 증가 1\n-5:위력 증가 3, 신속 3, 피해량 증가 2",
  "흔들림": "-최댓값 10\n턴 종료시 수치가 최대치라면 전장에 존재하는 붉은 사슬을 제거함.\n전장의 붉은 사슬이 제거되었다면 수치가 0으로 초기화됨.",
  "붉은 사슬": "[턴 시작 시] 계약의 위반의 수치가 3이라면 이 카드가 [합 불가능]이 되고, 위력이 3 증가함.\n[적중 시] 붉은 사슬 부여.",
  "업무 개시": "[사용 시] 다음 턴 시작 시 신속 1 얻음\n[적중 시] 출혈 위력 1, 출혈 횟수 1 부여.",
  "꿰뚫기": "대상이 붉은 사슬을 보유하고 있다면 이 카드의 위력 1 증가\n[합 승리 시] 취약 1 부여.\n[적중 시] 화상 1 부여.",
  "기습": "[피격 시] 다음 턴 시작 시 신속 2 얻음.\n[적중 시] 출혈 위력 2, 출혈 횟수 2 부여.",
  "휩쓸기": "붉은 사슬을 보유한 대상에게 이 카드가 가하는 피해량 +20%\n[적중 시] 출혈 1, 화상 1 부여.  붉은 사슬을 보유한 대상이라면 대신 출혈 2, 화상 횟수 2 부여.\n[적중 시] 다음 턴 시작 시 속박 1 부여.",
  "사막의 창": "대상이 붉은 사슬을 보유하고 있다면 이 카드의 피해량 +20%\n1타\n[적중 시] 취약 1, 화상 2 부여.\n2타\n[적중 시] 보호막 15 얻음. 다음 턴 시작 시 마비 1 부여.",
  "사막의 분노": "붉은 사슬을 보유한 대상에게 이 카드가 가하는 피해량 +30%\n[합 패배 시] 전장에 존재하는 붉은 사슬 제거. 다음 턴 시작 시 취약 3 얻음.\n[합 승리 시] 합을 진행한 대상에게 화상 위력 3, 화상 횟수 2 부여. 이 카드의 위력 10 증가.\n[적중 시] 대상이 붉은 사슬을 보유하고 있다면, 최대 체력의 20%만큼 보호막을 무시하는 고정 피해를 입힘.\n[적중 시] 다음 턴 시작 시 사고 분산 1, 취약 1 부여.",
  "회수": "[사용 시] 황금의 방패가 베로니카에게 이전됨.",
  "작은 별": "-[적중 시] 파열 횟수 1 부여."
};

  const flavors:Partial<Record<string,string>>={
  "기사도": "\"기사로서의 명예는 물론 중요하지만, 저는 약자의 보호가 기사의 가장 중요한 덕목이라고 생각합니다.\"\n\"...아, 그렇다하여 그대가 잘못되었다고 말하는 것은 아닙니다. 키호테경.\"",
  "노블레스 오블리주(Noblesse oblige)": "\"제일 먼저 앞장서 약자를 보호하는 것, 그것이 우리의 의무입니다.\"",
  "황금의 방패": "\"꺾이지 않고 빛나는 의지를 상징하는 황금색 방패. 그 의지가 전해지는 것 만으로도 중압감이 느껴진다.\"\n\"...어쩌면 그냥 무게가 무거운 것 일지도.\"",
  "고결함": "\"약자를 보호하고, 불의를 보고 물러서지 않으며, 타인에 대한 예를 중시하는 어느 기사의 마음가짐\"",
  "균열": "\"지키지 못한 어느 기사의 흔들리는 마음\"",
  "표식-보호 대상": "\"제가 지켜드리겠습니다. 잠시 뒤로.\"",
  "황금의 의지": "\"당신의 앞에 방패를 세우고, 그대를 지키겠습니다.\"",
  "루나를 사랑해줘": "\"루나는 네가 마음에 들었어.\"",
  "슈팅 스타": "\"나만의 공주님... 루나랑 오래오래 같이있자?\"",
  "불안정한 정신": "\"마나와 피를 모두 매개로 사용하는 혈마법은 그 효율이 매우 저열하여 인간들 사이에서 사장되었다.\"\n\"이를 연구하여 혈마법을 다루거나, 무의식적으로 피에 담긴 마나를 사용하는 이들은 존재하나 그 효율은 절대 ■■■■라는 종족에 비하지 못한다.\"",
  "표식-애착 대상": "\"루나는 너를 좋아해. 그러니까 너는 루나를 사랑해야해.\"",
  "표식-집착 대상": "\"빠, 빨리 루나에게로 와! 그럼 아프게 하지 않을거야...\"",
  "멘탈 붕괴": "\"어째서...? 왜, 왜... 루나를 미워하는거야...!\"",
  "루나는 정말 귀여워~!": "\"그러니까 때리지마.\"",
  "합리적 업무 수행": "\"가장 약한 자부터 차례차례 처리한다. 그것이 다대일 상황에서의 합리적인 전투 방식이니까.\"",
  "죽음에 대한 애도": "\"그대들의 죽음에... 애도를 표하겠다.\"",
  "시간 외 노동": "\"여기서부터는 시간 외 노동이다.\"\n\"...그러니 이만 돌아가보도록 하지.\"",
  "계약의 위반": "\"...이대로 상태가 고착된다면 계약의 위반이다. 그건 용납할 수 없지.\"",
  "순조로운 업무": "\"수행하였다. 다음 업무를 이어가지.\"",
  "업무 개시": "\"계약에 따라 업무를 수행한다.\"",
  "사막의 분노": "\"끝을 낼 시간이다.\""
};

  const golden='VERONICA_GOLDEN', honor='VERONICA_HONOR', crack='VERONICA_CRACK', ward='VERONICA_WARD';
  const attach='UNION_ATTACHMENT', obsess='UNION_OBSESSION', mental='UNION_MENTAL', observe='UNION_OBSERVATION';
  const chain='EDEN_CHAIN', breach='EDEN_BREACH', work='EDEN_WORK', shake='EDEN_SHAKE', inactive='INCAPACITATED';
  const keywordIds={
    [golden]:'황금의 방패',[honor]:'고결함',[crack]:'균열',[ward]:'표식-보호 대상',
    [attach]:'표식-애착 대상',[obsess]:'표식-집착 대상',[mental]:'멘탈 붕괴',[observe]:'관찰',
    [chain]:'붉은 사슬',[breach]:'계약의 위반',[work]:'순조로운 업무',[shake]:'흔들림',[inactive]:'행동 불능'
  };
  const keywords=Object.fromEntries(Object.entries(keywordIds).map(([key,name])=>
    [key,{name,tooltip:descriptions[key===chain?'붉은 사슬 키워드':name],flavor:flavors[name]}]));
  const card=(id:string,name:string,type:CardType,power:number,manaCost=0,options:Partial<CardDefinition>={}):CardDefinition=>
    ({id,name,type,power,manaCost,description:descriptions[name],flavor:flavors[name],effects:[],...options});
  const passive=(id:string,name:string,desc=name)=>card(id,name,'SPECIAL',0,0,{description:descriptions[desc],flavor:flavors[desc]});
  const attack=(c:CardDefinition)=>['ATTACK','MULTI_ATTACK','AREA_ATTACK'].includes(c.type);
  const sword=card('veronica-sword','기사의 검','ATTACK',11);
  const bash=card('veronica-bash','방패 타격','ATTACK',13,2);
  const shove=card('veronica-shove','방패 밀기','GUARD',14,2,{reactiveGuard:true,flavor:'확정 규칙 · 사용한 카드마다 1회 발동'});
  const cover=card('veronica-cover','대검 방호','ATTACK',12,2);
  const support=card('veronica-support','원호','GUARD',22,3,{reactiveGuard:true});
  const protect=card('veronica-protect','당신의 방패가 되겠습니다','SPECIAL',0,2,{specialTarget:'ALLY',otherAlly:true});
  const pass=card('veronica-pass','황금의 의지','SPECIAL',0,3,{specialTarget:'ALLY',otherAlly:true});
  const recall=card('veronica-recall','회수','SPECIAL',0,0,{specialTarget:'SELF'});
  const veronica:PlayableHero={
    id:'veronica',name:'베로니카',role:'호위 · 피해 분담',symbol:'♜',color:'#ae9ad9',
    maxHp:130,maxMana:20,manaRegen:3,recoverAtEnd:true,speed:[2,6],
    deck:[sword,sword,bash,shove,shove,cover,cover,support,protect,pass],generatedCards:[recall],
    keywords:[golden,honor,crack,ward,'SHIELD','PROTECTION','BLEED'],
    passives:[passive('veronica-shield','의지의 방패'),passive('veronica-chivalry','기사도'),
      passive('veronica-noblesse','노블레스 오블리주(Noblesse oblige)'),passive('veronica-escort','호위')]
  };
  const twinkle=card('union-twinkle','반짝~반짝~','MULTI_ATTACK',11,2,{hitCount:3});
  const meteor=card('union-meteor','유성우','AREA_ATTACK',13,3);
  const cute=card('union-cute','루나는 정말 귀여워~!','EVADE',12,1);
  const growing=card('union-growing','점점 커지는 별','SPECIAL',3,1,{specialTarget:'ENEMY'});
  const stalk=card('union-stalk','강박적 스토킹','MULTI_ATTACK',20,4,{hitCount:4});
  const follow=card('union-follow','얌전히 따라오란 말이야!','ATTACK',18,3);
  const small=card('union-small','작은 별','ATTACK',5,1);
  const tiny=card('union-tiny','아주 작은 별','SPECIAL',2,0,{specialTarget:'ENEMY',expiresAtTurnEnd:true,freeHand:true});
  const union:PlayableHero={
    id:'union',name:'유니온',role:'연속 공격 · 표식',symbol:'✦',color:'#6ec5ac',
    maxHp:100,maxMana:25,manaRegen:1,recoverAtEnd:true,speed:[1,5],
    deck:[twinkle,twinkle,twinkle,meteor,meteor,cute,cute,growing,stalk,follow],generatedCards:[small,tiny],
    keywords:[attach,obsess,mental,observe,inactive,'BIND','RUPTURE'],
    passives:[passive('union-luna','루나를 사랑해줘'),passive('union-shooting','슈팅 스타'),
      passive('union-unstable','불안정한 정신'),passive('union-observe','집중 관찰')]
  };
  const red=card('eden-chain','붉은 사슬','ATTACK',12);
  const begin=card('eden-begin','업무 개시','ATTACK',11);
  const pierce=card('eden-pierce','꿰뚫기','ATTACK',11);
  const ambush=card('eden-ambush','기습','COUNTER',10);
  const sweep=card('eden-sweep','휩쓸기','AREA_ATTACK',15);
  const spear=card('eden-spear','사막의 창','MULTI_ATTACK',17,0,{hitCount:2});
  const fury=card('eden-fury','사막의 분노','AREA_ATTACK',20);
  const fixedParty=['whitney','veronica','union'];

  const raw=(u:Combatant|undefined,id:string)=>u?.keywords[id]?.potency??0;
  const sealed=(u:Combatant|undefined)=>raw(u,chain)>0;
  const protectedKeyword=(id:string)=>Object.prototype.hasOwnProperty.call(keywordIds,id)&&id!==inactive;
  const sealedPassives=new Set(['skadi-vision','skadi-support','reaper-spirit','reaper-warmth','reaper-memory','zeta-random-cast','zeta-pause','yvonne-botanical','yvonne-contemplation','yvonne-gardening',
    'xenia-luck','xenia-sacred-fire','xenia-blue-flame','whitney-augmentation','whitney-follow-up','veronica-shield','union-shooting','ts-acceleration','ts-peacemaker','ts-loathing','noctua-sense','noctua-ecstasy','noctua-iai','montre-stopwatch','montre-detective','montre-alibi','lapucelle-light','lapucelle-harmony','lapucelle-urgent','lapucelle-vow','lapucelle-hidden','lapucelle-saint']);
  const passiveSealed=(u:Combatant,c:CardDefinition)=>sealed(u)&&(sealedPassives.has(c.id)||/^(quixote|ousia|pavel)-passive-/.test(c.id));
  const put=(u:Combatant,id:string,potency:number,sourceId=u.id)=>{
    u.keywords[id]={potency,count:null,sourceId};
  };

  interface LunaState {
    streak:boolean; hit:boolean; tinyNext:number; returnCard?:CardDefinition; stunUntil?:number;
    distractionTurn?:number; lostTarget:boolean;
  }
  interface EdenState {first?:number; tried:boolean; succeeded:boolean; spearUsed:boolean; furyNext:boolean; mourn:boolean}
  const lunaStates=new WeakMap<Combatant,LunaState>();
  const edenStates=new WeakMap<Combatant,EdenState>();
  const luna=(u:Combatant)=>{
    let state=lunaStates.get(u);
    if(!state){state={streak:false,hit:false,tinyNext:0,lostTarget:false};lunaStates.set(u,state);}
    return state;
  };
  const eden=(u:Combatant)=>{
    let state=edenStates.get(u);
    if(!state){state={tried:false,succeeded:false,spearUsed:false,furyNext:false,mourn:false};edenStates.set(u,state);}
    return state;
  };
  const holder=(b:BossBattleContext,id:string)=>b.units().find((u:Combatant)=>(id!==chain||u.side==='ALLY')&&u.keywords[id]) as Combatant|undefined;
  const marked=(b:HeroBattleContext,u:Combatant)=>b.kw(u,attach)>0||b.kw(u,obsess)>0;
  const hasMark=(u:Combatant)=>raw(u,attach)>0||raw(u,obsess)>0;
  function keywordActive(b:HeroBattleContext,u:Combatant,id:string):boolean {
    if(id===chain||!(protectedKeyword(id)||id.startsWith('XENIA_')||id.startsWith('WHITNEY_')||id.startsWith('YVONNE_')||id.startsWith('TS_')||id.startsWith('SKADI_')||id.startsWith('REAPER_')||id.startsWith('NOCTUA_')||id.startsWith('MONTRE_')))return true;
    const source=u.keywords[id]?.sourceId??(id.startsWith('YVONNE_')?'yvonne':u.id);
    return !sealed(b.getUnit(source));
  }
  function transfer(b:HeroBattleContext,u:Combatant,target:Combatant):void {
    const old=holder(b,golden);
    for(const ally of b.units())delete ally.keywords[golden];
    put(target,golden,1,u.id);b.support?.(target,u);
    let changed=0;
    for(const c of [...u.deck,...u.hand,...u.discard,...u.exhaust]){
      if((c.id===pass.id&&target!==u)||(c.id===recall.id&&target===u)){
        Object.assign(c,target===u?pass:recall,{otherAlly:target===u});changed++;
      }
    }
    b.note(`${u.name}: [의지의 방패] 황금의 방패 ${old?.name??'미부여'} → ${target.name}${changed?` · ${target===u?'회수 → 황금의 의지':'황금의 의지 → 회수'} ${changed}장`:''}`);
  }
  function markWard(b:HeroBattleContext,u:Combatant,target:Combatant):void {
    const old=holder(b,ward);
    for(const ally of b.units())delete ally.keywords[ward];
    put(target,ward,1,u.id);b.support?.(target,u);
    if(old!==target)b.note(`${u.name}: [호위] 보호 대상 ${old?.name??'없음'} → ${target.name}`);
  }
  const interceptsWard=(b:HeroBattleContext,u:Combatant,intent?:BossIntent)=>u.id==='veronica'&&!!intent&&
    intent.targetId!==u.id&&b.getUnit(intent.targetId)?.side===u.side&&b.kw(b.getUnit(intent.targetId),ward)>0;
  const cardCost=(b:HeroBattleContext,u:Combatant,c:CardDefinition,intent?:BossIntent)=>c.id===support.id&&interceptsWard(b,u,intent)?-1:0;
  const cardPower=(b:HeroBattleContext,u:Combatant,c:CardDefinition,target?:Combatant,intent?:BossIntent)=>{
    if(c.id===bash.id&&b.kw(u,golden))return 2;
    if(c.id===cover.id&&interceptsWard(b,u,intent))return 3;
    if(c.id===pierce.id&&sealed(target))return 1;
    return 0;
  };
  function damageFactors(b:HeroBattleContext,from:Combatant,to:Combatant,c:CardDefinition|undefined,use?:AttackUse){
    let outgoing=b.kw(from,honor)?-.3:0;
    const mitigation=(b.kw(to,ward)?0.05:0)-(b.kw(to,crack)?0.20:0);
    if(from.id==='union'){
      if(b.kw(to,attach))outgoing+=.10+.02*b.kw(to,attach);
      if(b.kw(to,obsess))outgoing+=.30;
      if(c?.id===meteor.id&&use?.clashTargetId!==to.id&&!marked(b,to))outgoing-=.5;
      if(c?.id===follow.id&&marked(b,to))outgoing+=.2;
    }
    if(to.id==='union'){
      if(b.kw(from,attach))outgoing+=.05;
      if(b.kw(from,obsess))outgoing+=.10;
    }
    if(c?.id===bash.id&&b.kw(from,golden))outgoing+=.10;
    if(sealed(to)&&c){
      if(c.id===sweep.id||c.id===spear.id)outgoing+=.20;
      if(c.id===fury.id)outgoing+=.30;
    }
    return {outgoing,mitigation,flat:from.id==='union'&&c?b.kw(from,observe):0};
  }
  function bonuses(b:HeroBattleContext,u:Combatant):Record<string,number>{
    return {POWER_UP:b.kwRawActive(u,honor)?2:b.kwRawActive(u,crack)?1:0,
      BIND:b.kwRawActive(u,obsess)?2:b.kwRawActive(u,attach)?1:0};
  }
  const incapacitated=(u:Combatant)=>raw(u,inactive)>0;
  function endIncapacity(b:HeroBattleContext,u:Combatant){
    delete u.keywords[inactive];
    if(u.id==='union'&&luna(u).stunUntil!==undefined){
      const state=luna(u);
      if(sealed(u))return;
      state.stunUntil=undefined;
      if(!state.lostTarget)put(u,mental,5);
    }
  }
  function raiseMental(b:HeroBattleContext,u:Combatant,amount:number,lock=false,reason='미적중'){
    const state=luna(u);
    if(u.hp<=0)return;
    // A dead mark cannot be restored after the seal ends.
    if(lock)state.lostTarget=true;
    if(sealed(u))return;
    const old=raw(u,mental);
    if(state.lostTarget){
      if(old!==9||lock){b.note(`${u.name}: [루나를 사랑해줘] 표식 대상 사망 · 멘탈 붕괴 9 고정`);put(u,mental,9);b.apply(u,'DISTRACTION',{potency:2+Number(old<6)});state.distractionTurn=b.turn;}
      return;
    }
    if(state.stunUntil!==undefined)return;
    const next=Math.min(10,old+amount);
    if(next!==old)b.note(`${u.name}: [루나를 사랑해줘] ${reason} · 멘탈 붕괴 변화`);
    put(u,mental,next);
    if(old<6&&next>=6){b.apply(u,'DISTRACTION',{potency:1});state.distractionTurn=b.turn;}
    if(next===10){state.stunUntil=b.turn+1;b.note(`${u.name}: 멘탈 붕괴 최대치 10 고정 · ${state.stunUntil}턴 종료까지 행동 불능`);b.apply(u,inactive,{potency:1});}
  }
  // Every difficulty of Eden shares this move list.
  const isEden=(b:HeroBattleContext)=>b.encounter.moves===encounter.moves;
  function onDeath(b:HeroBattleContext,u:Combatant){
    if(isEden(b)){
      const state=eden(b.boss);
      state.mourn=true;
      if(sealed(u)){b.setBossResource(work,b.kw(b.boss,work)+1);clearChain(b,'표식 보유자 사망');}
    }
    if(raw(u,golden)&&u.id!=='veronica'&&b.getUnit('veronica')?.hp>0)b.note(`${u.name}: 사망 · 황금의 방패 반환 예약`);
    if(u.id==='veronica'){
      for(const ally of b.units()){delete ally.keywords[golden];delete ally.keywords[ward];}
    }else if(raw(u,ward)){
      delete u.keywords[ward];
      const knight=b.getUnit('veronica');
      if(knight?.hp>0){delete knight.keywords[honor];put(knight,crack,1);b.note(`${knight.name}: [호위] ${u.name} 사망 · 고결함 → 균열`);}
    }
    const caster=b.getUnit('union');
    if(u===caster){for(const v of b.opponents(u)){delete v.keywords[attach];delete v.keywords[obsess];}}
    else if(hasMark(u)){
      delete u.keywords[attach];delete u.keywords[obsess];
      if(caster)raiseMental(b,caster,0,true);
    }
  }

  // A unit left the battle alive. Shared keywords stop referring to it, without any death effect.
  function release(b:HeroBattleContext,u:Combatant){
    const knight=b.getUnit('veronica');
    if(raw(u,golden)&&u!==knight&&knight?.hp>0)transfer(b,knight,knight);
    if(u===knight)for(const ally of b.units()){if(ally!==u)delete ally.keywords[golden];delete ally.keywords[ward];}
    delete u.keywords[ward];
    if(u.id==='union')for(const v of b.opponents(u)){delete v.keywords[attach];delete v.keywords[obsess];}
  }

  function splitDamage(b:HeroBattleContext,source:Combatant,target:Combatant,damage:number):number{
    const v=b.getUnit('veronica');
    if(v?.hp>0&&target!==v&&source.side!==v.side&&target.side===v.side&&target.hp*2<target.maxHp&&damage>0){
      const own=Math.floor(damage/2);
      b.note(`${v.name}: [노블레스 오블리주] ${target.name}의 최종 피해량 ${damage} 분담 · ${target.name} ${own} / ${v.name} ${damage-own}`);
      b.dealEffectDamage(source,v,damage-own,{exact:true,noShare:true,kind:'SHARED',label:'노블레스 오블리주 · 분담 피해'});
      return own;
    }
    return damage;
  }

  function clearChain(b:HeroBattleContext,reason:string){
    const target=holder(b,chain);
    if(target)b.note(`${b.boss.name}: [붉은 사슬] ${target.name}의 봉인 해제 · ${reason}`);
    for(const u of b.units())delete u.keywords[chain];
    if(target?.id==='union'&&target.hp>0){
      if(luna(target).stunUntil!==undefined&&!incapacitated(target))endIncapacity(b,target);
      if(luna(target).lostTarget&&raw(target,mental)!==9)raiseMental(b,target,0);
    }
    b.setBossResource(shake,0);
    b.emit('EDEN_CHAIN_CLEARED');
  }
  function beginEdenTurn(b:HeroBattleContext){
    const state=eden(b.boss), target=holder(b,chain);
    b.note(`${b.boss.name}: [합리적 업무 수행] 붉은 사슬 보유 대상 ${target?.hp>0?target.name:'없음'}`);
    if(target?.hp>0){
      b.auditEffect(b.boss,'합리적 업무 수행',()=>b.apply(b.boss,'BIND',{potency:4,immediate:true}));
      b.note(`${b.boss.name}: [합리적 업무 수행] 속박 4 부여 · 적용 후 속박 ${b.kw(b.boss,'BIND')}`);
      b.apply(target,'LOCKDOWN',{potency:1,immediate:true});
      b.apply(target,'MANA_BACKFLOW',{potency:1});
      b.apply(target,'POWER_DOWN',{potency:2});
      b.note(`${b.boss.name}: [붉은 사슬] ${target.name} · 봉쇄, 마력 역류, 위력 감소 2 부여`);
    }
    const contracts=b.kw(b.boss,breach);
    if(contracts)b.auditEffect(b.boss,'계약의 위반',()=>{
      b.apply(b.boss,'VULNERABLE',{potency:contracts});
      b.apply(b.boss,'ATTACK_UP',{potency:contracts});
      b.note(`${b.boss.name}: [계약의 위반] 수치 ${contracts} · 취약 ${contracts}, 공격력 증가 ${contracts} 획득`);
    });
    const stages:Array<Record<string,number>>=[{}, {HASTE:1},{ATTACK_UP:1,HASTE:2},
      {ATTACK_UP:2,DEFENSE_UP:2,HASTE:2},{ATTACK_UP:3,DEFENSE_UP:2,HASTE:3,DAMAGE_UP:1},
      {POWER_UP:3,HASTE:3,DAMAGE_UP:2}];
    const stage=b.kw(b.boss,work);
    for(const [id,potency] of Object.entries(stages[stage]))b.auditEffect(b.boss,`순조로운 업무 ${stage}단계`,()=>b.apply(b.boss,id,{potency,immediate:true}));
    if(state.mourn){
      b.auditEffect(b.boss,'죽음에 대한 애도',()=>{
        for(const [id,potency] of Object.entries({ATTACK_DOWN:1,PROTECTION:2,DAMAGE_DOWN:3}))b.apply(b.boss,id,{potency});
      });
      state.mourn=false;
    }
  }
  function onStart(b:HeroBattleContext){
    if(isEden(b))beginEdenTurn(b);
    const v=b.getUnit('veronica');
    if(v?.hp>0){
      const current=holder(b,golden);
      if(current&&current.hp<=0&&!sealed(v))transfer(b,v,v);
      if(!sealed(v)){
        b.apply(v,'PROTECTION',{potency:1});b.apply(v,'SHIELD',{potency:10});
      }
      const bearer=holder(b,golden);
      if(bearer?.hp>0&&b.kw(bearer,golden)){
        b.support?.(bearer,v);
        b.apply(bearer,'PROTECTION',{potency:bearer===v?3:1});
        b.apply(bearer,bearer===v?'HASTE':'BIND',{potency:bearer===v?2:1,immediate:true});
        b.apply(bearer,bearer===v?'DEFENSE_UP':'SHIELD',{potency:bearer===v?1:20});
      }
    }
    const u=b.getUnit('union');
    if(u?.hp>0){
      const state=luna(u);
      if(!sealed(u)){
        if(state.stunUntil!==undefined&&!incapacitated(u))endIncapacity(b,u);
        if(state.lostTarget&&raw(u,mental)!==9)raiseMental(b,u,0);
        if(b.kw(u,mental)>=6&&state.distractionTurn!==b.turn){
          b.apply(u,'DISTRACTION',{potency:1});state.distractionTurn=b.turn;
        }
      }
      if(state.tinyNext)b.note(`${u.name}: [${twinkle.name}] 아주 작은 별 ${state.tinyNext}장 생성`);
      for(let i=0;i<state.tinyNext;i++)b.createCard(u,tiny);
      state.tinyNext=0;
    }
  }
  function onEnd(b:HeroBattleContext){
    const u=b.getUnit('union');
    if(u?.hp>0){
      const state=luna(u);
      if(!sealed(u)){
        if(!state.hit)raiseMental(b,u,1);
        for(const enemy of b.opponents(u))if(b.kw(enemy,attach)){
          const n=raw(enemy,attach)+1;
          if(n===5){b.note(`${u.name}: [루나를 사랑해줘] ${enemy.name}의 애착 5 도달 · 집착으로 전환`);delete enemy.keywords[attach];put(enemy,obsess,1,u.id);}
          else put(enemy,attach,n,u.id);
        }
        put(u,observe,0);
      }
      state.hit=false;state.streak=false;
      for(const c of [...u.hand]){
        if(c.id!==growing.id||!c.freeHand)continue;
        u.hand.splice(u.hand.indexOf(c),1);
        b.note(`${u.name}: [${c.name}] 미사용 강화 초기화 · 피해 ${c.power} → 3 · 마력 ${c.manaCost} → 1 · 버림`);
        c.power=3;c.manaCost=1;c.freeHand=false;
        u.discard.push(c);
      }
      const pending=state.returnCard;
      if(pending){
        state.returnCard=undefined;
        const position=u.discard.indexOf(pending);
        if(position>=0)u.discard.splice(position,1);
        b.note(`${u.name}: [${pending.name}] 손패 반환 · 피해 ${pending.power} → ${pending.power*2} · 마력 ${pending.manaCost} → ${pending.manaCost*2}`);
        pending.pendingReturn=false;pending.power*=2;pending.manaCost*=2;pending.freeHand=true;
        u.hand.push(pending);
      }
    }
    if(isEden(b)){
      const state=eden(b.boss);
      if(state.tried&&!state.succeeded)b.auditEffect(b.boss,'붉은 사슬 부여 실패',()=>b.setBossResource(breach,b.kw(b.boss,breach)+1));
      if(b.kw(b.boss,shake)>=10)clearChain(b,'흔들림 최대치 10');
      state.furyNext=state.spearUsed&&!!holder(b,chain);
      if(state.furyNext)b.note(`${b.boss.name}: [합리적 업무 수행] 사막의 분노 다음 턴 예약`);
    }
  }
  function canUse(b:HeroBattleContext,u:Combatant,c:CardDefinition):string{
    if(incapacitated(u))return '행동 불능 상태에서는 카드를 사용할 수 없습니다.';
    if(c.id===follow.id&&b.kw(u,mental)<5)return '멘탈 붕괴가 5 이상이어야 사용할 수 있습니다.';
    if(sealed(u)&&[pass.id,recall.id].includes(c.id))return '황금의 방패가 봉인되어 있습니다.';
    return '';
  }
  function paid(b:HeroBattleContext,u:Combatant,c:CardDefinition){
    if(c.id===follow.id){
      const before=b.manaCost(u,c);c.costModifier=(c.costModifier??0)+2;
      b.note(`${u.name}: [${c.name}] 영구 비용 보정 +2 · 현재 조건 비용 ${before} → ${b.manaCost(u,c)}`);
    }
  }
  function holdUsed(u:Combatant,c:CardDefinition):boolean{
    if(c.id!==growing.id||u.hp<=0)return false;
    c.pendingReturn=true;
    u.discard.push(c);
    luna(u).returnCard=c;
    return true;
  }
  const apply=(b:HeroBattleContext,u:Combatant,id:string,potency?:number,count?:number)=>b.apply(u,id,{potency,count});
  const reserve=(b:HeroBattleContext,u:Combatant,id:string,potency:number,count?:number)=>b.reserveKeyword(u,id,potency,count);
  function onHeroEffect(b:HeroBattleContext,u:Combatant,c:CardDefinition,trigger:EffectTrigger,target:Combatant,extra:any){
    if(trigger==='ON_BATTLE_START'){
      if(c.id==='veronica-shield')transfer(b,u,u);
      if(c.id==='veronica-chivalry')put(u,honor,1);
      if(c.id==='veronica-escort'){
        const allies=b.friends(u).filter((a:Combatant)=>a!==u&&a.hp>0);
        if(allies.length)markWard(b,u,allies[b.randint(0,allies.length-1)]);
      }
      if(c.id==='union-luna'){
        const targets=b.opponents(u);
        put(targets.length>1?targets[b.randint(0,targets.length-1)]:b.boss,attach,1,u.id);
      }
      if(c.id==='union-observe'){put(u,mental,0);put(u,observe,0);}
    }
    if(trigger==='ON_USE'){
      if(c.id===protect.id){
        apply(b,target,'SHIELD',10);
        if(!sealed(u))markWard(b,u,target);
      }
      if(c.id===pass.id&&!sealed(u))transfer(b,u,target);
      if(c.id===recall.id&&!sealed(u))transfer(b,u,u);
      if(c.id===stalk.id)reserve(b,target,'BIND',4);
      if(c.id===tiny.id||c.id===growing.id)b.dealAttack(u,target,c,{forcedPower:c.power});
    }
    if(trigger==='ON_CLASH_WIN'){
      if(c.id===bash.id)reserve(b,target,'POWER_DOWN',1);
      if(c.id===cover.id)apply(b,target,'ATTACK_DOWN',1,2);
      if(c.id===meteor.id&&extra.attackUse&&marked(b,target))extra.attackUse.powerBonus=2;
    }
    if(trigger==='BEFORE_ATTACK'&&c.id===twinkle.id&&marked(b,target))extra.attackUse.powerBonus=(extra.attackUse.powerBonus??0)+1;
    if(trigger==='ON_HIT'){
      if(c.id===sword.id)apply(b,target,'BLEED',2);
      if(c.id===bash.id)apply(b,target,'BLEED',2,2);
      if(c.id===cover.id)apply(b,target,'BLEED',1);
      if(c.id===twinkle.id){const count=++luna(u).tinyNext;b.note(`${u.name}: [${c.name}] 아주 작은 별 ${count}장 다음 턴 예약`);apply(b,target,'RUPTURE',2,1);}
      if(c.id===meteor.id)apply(b,target,'RUPTURE',2);
      if(c.id===small.id&&target.hp>0){
        const before=target.keywords.RUPTURE;
        const oldCount=before?.count??0;
        apply(b,target,'RUPTURE',undefined,1);
        b.note(`${target.name}: [작은 별] 파열 횟수 ${oldCount} → ${target.keywords.RUPTURE.count}${before?' · 기존 위력 유지':' · 최초 부여 기본 위력 1'}`);
      }
      if(c.id===follow.id)apply(b,target,'RUPTURE',3,2);
      if(c.id===stalk.id){
        if(extra.hitIndex<2)reserve(b,target,'VULNERABLE',1,1);
        else if(extra.hitIndex===2)apply(b,target,'VULNERABLE',2);
        else reserve(b,target,'DEFENSE_DOWN',2);
      }
    }
    if(trigger==='ON_ATTACK_END'&&c.id===stalk.id)apply(b,u,'ATTACK_UP',1,2);
    if(trigger==='ON_EVADE_SUCCESS'&&c.id===cute.id&&extra.attacker)reserve(b,extra.attacker,'BIND',2);
  }
  function onGuardHit(b:HeroBattleContext,u:Combatant,attacker:Combatant,c:CardDefinition){
    if(![shove.id,support.id].includes(c.id)||c.reactionSpent||u.hp<=0||incapacitated(u))return;
    c.reactionSpent=true;
    if(c.id===shove.id){
      const n=Math.min(20,b.kw(u,'SHIELD'));
      if(n){
        b.note(`${u.name}: [${c.name}] 보호막 ${b.kw(u,'SHIELD')} 참조 · 기본 피해 ${n}`);
        b.dealEffectDamage(u,attacker,n,{outgoing:true,kind:'CARD_EFFECT',label:c.name});
      }
    }else{
      reserve(b,u,'POWER_UP',1);
      if(c.wardIntercept&&b.kw(b.getUnit(c.wardIntercept),ward)>0&&attacker.hp>0){
        b.note(`${u.name}: [원호] ${attacker.name}에게 기사의 검 추가 공격`);
        b.executeAdditionalAttack(u,attacker,sword);
      }
    }
  }
  function onMiss(b:HeroBattleContext,u:Combatant){
    if(u.id==='union'&&luna(u).streak){luna(u).streak=false;b.note(`${u.name}: [집중 관찰] 미적중으로 연속 적중 초기화`);}
  }
  function onHit(b:HeroBattleContext,u:Combatant,target:Combatant,c:CardDefinition,wasMarked:boolean,wasSourceMarked:boolean,options:HitOptions){
    if(target.id==='union'&&wasSourceMarked)raiseMental(b,target,1,false,`${u.name}의 표식 대상 공격 적중`);
    if(u.id!=='union'||u.hp<=0||sealed(u))return;
    const state=luna(u);
    if(!wasMarked){
      if(c.type!=='AREA_ATTACK'||!b.opponents(u).some(enemy=>marked(b,enemy))){
        if(state.streak)b.note(`${u.name}: [집중 관찰] 다른 대상 타격 · 연속 적중 초기화`);
        state.streak=false;
      }
      return;
    }
    if(!state.lostTarget){
      if(state.streak){
        const before=raw(u,observe), after=Math.min(5,before+1);
        put(u,observe,after);
        b.note(`${u.name}: [관찰] ${before} → ${after}${after===5?' · 최대치 5':''}`);
      }
      state.streak=true;state.hit=true;
    }
    if(options.additional||c.id===tiny.id)return;
    const card=wasMarked&&options.markObsession?meteor:small;
    b.note(`${u.name}: [슈팅 스타] ${target.name} · ${card.name}${target.hp<=0?' 추가 공격 취소 · 대상 사망':` 추가 공격 · 비용 ${b.manaCost(u,card)} / 보유 마력 ${u.mana}`}`);
    b.auditEffect(u,'슈팅 스타',()=>b.executeEffectAction({action:'HEAL',value:card===meteor?2:1},u,u));
    const cost=b.manaCost(u,card);
    if(target.hp>0&&target.side!==u.side&&!incapacitated(u)&&b.payCard(u,card,cost))
      b.executeAdditionalAttack(u,target,card,card===small?cost:undefined);
  }
  function bossEffect(b:HeroBattleContext,c:CardDefinition,t:EffectTrigger,target:Combatant,x:any){
    const state=eden(b.boss);
    if(t==='ON_BATTLE_START'&&c.id==='eden-red-passive')for(const id of [breach,work,shake])b.setBossResource(id,0);
    if(t==='ON_USE'){
      if(c.id===begin.id)apply(b,b.boss,'HASTE',1);
      if(c.id===spear.id)state.spearUsed=true;
    }
    if(t==='ON_CLASH_LOSE'){
      if(c.id===fury.id){if(holder(b,chain))clearChain(b,'사막의 분노 합 패배');reserve(b,b.boss,'VULNERABLE',3);}
      else if(holder(b,chain))b.setBossResource(shake,b.kw(b.boss,shake)+(sealed(target)?3:1));
    }
    const burn=(potency?:number,count?:number)=>b.auditEffect(b.boss,`${c.name} · 사막의 열기 화상 +1`,()=>apply(b,target,'BURN',(potency??0)+1,count));
    if(t==='ON_CLASH_WIN'){
      if(c.id===pierce.id)apply(b,target,'VULNERABLE',1);
      if(c.id===fury.id){burn(3,2);if(x.attackUse)x.attackUse.powerBonus=10;}
    }
    if(c.id===ambush.id&&t==='ON_HIT_TAKEN')reserve(b,b.boss,'HASTE',2);
    if(t!=='ON_HIT'||!target)return;
    switch(c.id){
      case red.id:
        if(target.hp>0&&!holder(b,chain)){
          put(target,chain,1,'boss');
          state.first??=b.turn;state.succeeded=true;
          const passives=(target.passives??[]).filter(card=>passiveSealed(target,card)).map(card=>card.name);
          b.note(`${b.boss.name}: [붉은 사슬] ${target.name} 부여 성공 · 봉인 패시브 ${passives.join(', ')||'없음'} · 사막의 창 기준 ${state.first}턴`);
          b.setBossResource(breach,0);
          b.emit('EDEN_CHAIN_APPLIED',{targetId:target.id});
        }
        break;
      case begin.id:apply(b,target,'BLEED',1,1);break;
      case pierce.id:burn(1);break;
      case ambush.id:apply(b,target,'BLEED',2,2);break;
      case sweep.id:
        if(sealed(target)){apply(b,target,'BLEED',2);burn(undefined,2);}
        else{apply(b,target,'BLEED',1);burn(1);}
        apply(b,target,'BIND',1);
        break;
      case spear.id:
        if(x.hitIndex===0){apply(b,target,'VULNERABLE',1);burn(2);}
        else{apply(b,b.boss,'SHIELD',15);reserve(b,target,'PARALYSIS',1);}
        break;
      case fury.id:
        if(sealed(target))b.dealEffectDamage(b.boss,target,Math.floor(target.maxHp*.2),{exact:true,ignoreShield:true,kind:'EXTERNAL',label:'사막의 분노 · 사슬 고정 피해'});
        reserve(b,target,'DISTRACTION',1);reserve(b,target,'VULNERABLE',1);
    }
  }
  const encounter:BossEncounter={
    copyPreviewState(from,to){edenStates.set(to,{...edenStates.get(from)});},
    name:'에덴',maxHp:768,speed:[1,5],symbol:'◈',fixedParty,
    sprite:'assets/characters/idle/eden-idle.webp',portrait:'assets/characters/idle/eden-idle.webp',
    moves:[red,begin,pierce,ambush,sweep,spear,fury],
    resources:Object.fromEntries(([[breach,3],[work,5],[shake,10]] as const).map(([id,max])=>
      [id,{...keywords[id],min:0,max}])),
    passives:[passive('eden-red-passive','붉은 사슬','붉은 사슬 패시브'),passive('eden-pattern','합리적 업무 수행'),
      passive('eden-heat','사막의 열기'),passive('eden-mourn','죽음에 대한 애도'),passive('eden-retreat','시간 외 노동')],
    onEffect:bossEffect,
    planMoves(b,count){
      const state=eden(b.boss), moves:CardDefinition[]=[];
      state.tried=!holder(b,chain);state.succeeded=false;state.spearUsed=false;
      if(state.furyNext)moves.push(fury);
      if(state.tried){
        const enhanced=b.kw(b.boss,breach)===3;
        const base=red.power+(enhanced?3:0);
        moves.push(enhanced?{...red,power:base,unclashable:true}:red);
        b.note(`${b.boss.name}: [붉은 사슬] 활성 사슬 대상 없음 · 장착${enhanced?' · 계약 위반 최대치 3 · 합 불가능':''} · 기본 위력 ${base}`);
      }
      if(state.first!==undefined&&b.turn>state.first&&(b.turn-state.first)%3===0){moves.push(spear);b.note(`${b.boss.name}: [합리적 업무 수행] 사막의 창 주기 · 첫 부여 ${state.first}턴, 현재 ${b.turn}턴`);}
      while(moves.length<count){
        const choices=[begin,pierce,ambush,sweep].filter(c=>c!==ambush||!moves.includes(c))
          .filter(c=>c!==sweep||moves.filter(m=>m===sweep).length<2);
        moves.push(choices[b.randint(0,choices.length-1)]);
      }
      for(let i=moves.length-1;i>0;i--){const j=b.randint(0,i);[moves[i],moves[j]]=[moves[j],moves[i]];}
      return moves;
    }
  };
  const entry:RaidBossEntry={name:'에덴',portrait:encounter.portrait,encounters:{OMEN:encounter}};
  const incapacityUntil=(u:Combatant)=>u.id==='union'?luna(u).stunUntil:undefined;
  const api={release,veronica,union,entry,keywords,incapacityUntil,lockedIncapacity:(u:Combatant)=>incapacityUntil(u)!==undefined,protectedKeyword,keywordActive,passiveSealed,sealed,incapacitated,endIncapacity,
    onDeath,onStart,onEnd,interceptsWard,cardCost,cardPower,damageFactors,bonuses,splitDamage,canUse,paid,holdUsed,
    marked,onHeroEffect,onGuardHit,onMiss,onHit,chainTarget:(b:HeroBattleContext)=>holder(b,chain),resistsBurn:(b:HeroBattleContext,u:Combatant)=>isEden(b)&&u===b.boss,
    retreat:(b:HeroBattleContext)=>isEden(b)&&b.turn>=30};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.RaidExpansion=api;
})(typeof window!=='undefined'?window:globalThis);
