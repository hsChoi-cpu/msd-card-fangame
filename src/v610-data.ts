(function(root:any){
 const cards:Record<string,CardDefinition>={
  "strike": {
    "id": "v610-strike",
    "name": "기사의 일격",
    "type": "ATTACK",
    "power": 11,
    "effects": [],
    "manaCost": 0,
    "description": "기승 상태라면 이 카드의 위력이 3 증가함.\n[합 승리 시] 호흡 2 얻음.\n[적중 시] 파열 2 부여.\n[적중 시] 기승 상태가 아니라면 모험심 1 얻음."
  },
  "wind": {
    "id": "v610-wind",
    "name": "풍차와 같은 거인",
    "type": "MULTI_ATTACK",
    "power": 12,
    "effects": [],
    "manaCost": 2,
    "hitCount": 3,
    "description": "기승 상태라면 이 카드의 위력이 4 증가함.\n[사용 시] 호흡 횟수 3 얻음.\n1타&2타\n[적중 시] 파열 횟수 1 부여.\n3타\n[적중 시] 파열 위력 3, 파열 횟수 1 부여.\n[적중 시] 기승 상태라면 다음 턴 시작 시 신속 2 얻음."
  },
  "duel": {
    "id": "v610-duel",
    "name": "명예로운 결투",
    "type": "ATTACK",
    "power": 12,
    "effects": [],
    "manaCost": 2,
    "description": "기승 상태라면 이 카드의 위력이 3 증가함.\n[합 시작 전] 상대 카드의 위력이 이 카드의 위력보다 높다면 모험심을 최대 3 소모하여 소모한 수치x2만큼 이 카드의 위력을 증가시킴.\n[합 승리 시] 호흡 위력 3, 호흡 횟수 2 얻음.\n[합 패배 시] 모험심 2 얻음.\n[적중 시] 대상에게 공격력 감소 1, 횟수 2 부여."
  },
  "leap": {
    "id": "v610-leap",
    "name": "공간 도약",
    "type": "ATTACK",
    "power": 13,
    "effects": [],
    "manaCost": 3,
    "description": "기승 상태라면 이 카드의 위력이 4 증가함.\n기승 상태라면 자신의 속도에 관계없이 적의 공격을 가로챌 수 있음.\n자신이 공격 대상으로 지정된 슬롯보다 속도가 높다면 속도 차이x5%만큼 이 카드가 가하는 피해량이 증가함.(최대 40%)\n[합 승리 시] 다음 턴 시작 시 신속 2 얻음.\n[적중 시] 파열 위력 2, 파열 횟수 2 부여.",
    "flavor": "\"로시난테! 저 너머로!\""
  },
  "lance": {
    "id": "v610-lance",
    "name": "정의의 랜스",
    "type": "ATTACK",
    "power": 16,
    "effects": [],
    "manaCost": 4,
    "description": "기승 상태라면 이 카드의 위력이 5 증가함.\n[합 시작 전] 모험심의 수치가 5 이상이라면 이 카드의 위력이 3 증가함.\n[합 승리 시] 모험심을 전부 소모하여 소모한 수치x5%만큼 이 카드의 피해량이 증가함.\n[적중 시] 파열 위력 5, 파열 횟수 3 부여.\n[적중 시] 다음 턴 시작 시 취약 2 부여.",
    "flavor": "\"사악한 악의 무리여! 이몸의 랜스를 받으시게나!!!\""
  },
  "hold": {
    "id": "v610-hold",
    "name": "물러서지 않으리!",
    "type": "GUARD",
    "power": 15,
    "effects": [],
    "manaCost": 1,
    "description": "기승 상태가 아니라면 이 카드의 위력이 4 증가함.\n[사용 시] 보호 2 얻음.\n[피격 시] 모험심 2 얻음.(턴 당 최대 1회)\n[피격 시] 기승 상태가 아니라면 마력 2 회복.(턴 당 최대 1회)",
    "flavor": "\"기사는 등을 보이지 않는다!\""
  },
  "riposte": {
    "id": "v610-riposte",
    "name": "받아쳐주마!",
    "type": "COUNTER",
    "power": 12,
    "effects": [],
    "manaCost": 1,
    "description": "기승 상태라면 이 카드의 위력이 2 증가함.\n피격 직전, 모험심의 수치만큼 보호막을 얻음.\n[적중 시] 파열 위력 2, 파열 횟수 2 부여.\n[적중 시] 기승 상태가 아니며 전장에 로시난테가 존재한다면 로시난테가 자신을 공격한 대상에게 '뒷발차기'로 일방 공격함."
  },
  "start": {
    "id": "v610-start",
    "name": "모험의 시작",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 1,
    "description": "[사용 시] 모험심 2 얻음.\n[사용 시] 기승 상태라면 다음 턴 시작 시 신속 2, 호흡 위력 2, 호흡 횟수 2 얻음.\n[사용 시] 기승 상태가 아니라면 로시난테의 체력을 10 회복하고 자신의 마력을 3 회복함."
  },
  "mount": {
    "id": "v610-mount",
    "name": "달리자! 로시난테!",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 2,
    "description": "전장에 로시난테가 존재해야 사용할 수 있음.\n[사용 시] 전장의 로시난테를 회수하고 로시난테 1을 얻음.\n[사용 시] 호흡 위력 2, 호흡 횟수 2 얻음.",
    "flavor": "\"우리가 함께라면 지평선 너머조차 두렵지 않다네, 로시난테여!\"",
    "freeHand": true
  },
  "release": {
    "id": "v610-release",
    "name": "가라! 로시난테!",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 0,
    "description": "기승 상태에서만 사용할 수 있음.\n[사용 시] 로시난테를 제거하고 전장에 로시난테를 소환함.\n[사용 시] 모험심 1 얻음.",
    "flavor": "\"그대에게 맡기겠다, 나의 벗이여!\"",
    "freeHand": true
  },
  "charge": {
    "id": "v610-charge",
    "name": "돌진",
    "type": "ATTACK",
    "power": 17,
    "effects": [],
    "description": "[합 승리 시] 다음 턴 시작 시 키호테가 신속 1 얻음.\n[적중 시] 취약 1 부여."
  },
  "kick": {
    "id": "v610-kick",
    "name": "뒷발차기",
    "type": "ATTACK",
    "power": 10,
    "effects": [],
    "description": "[적중 시] 파열 1 부여.\n[적중 시] 다음 턴 시작 시 속박 2 부여."
  },
  "compose": {
    "id": "v610-compose",
    "name": "가다듬기",
    "type": "GUARD",
    "power": 5,
    "effects": [],
    "description": "[사용 시] 보호 1 얻음. 다음 턴 시작 시 위력 증가 1 얻음."
  },
  "knife": {
    "id": "v610-knife",
    "name": "비수",
    "type": "ATTACK",
    "power": 14,
    "effects": [],
    "manaCost": 0,
    "description": "[적중 시] 암기 1 감소.\n[적중 시] 독 횟수 1 부여."
  },
  "blades": {
    "id": "v610-blades",
    "name": "비도술(飛刀術)",
    "type": "MULTI_ATTACK",
    "power": 16,
    "effects": [],
    "manaCost": 2,
    "hitCount": 3,
    "description": "암기의 수치가 3 이상이라면 이 카드의 위력이 2 증가함.\n모든 타수에 다음과 같은 효과가 적용됨.\n[타격 시작 시] 암기를 보유하고 있다면 암기 1 소모.\n[적중 시] 독 횟수 1 부여.\n3타\n[적중 시] 이 카드의 사용으로 암기를 3 소모하였다면 추가로 독 횟수 2 부여."
  },
  "forge": {
    "id": "v610-forge",
    "name": "야금술(冶金術)",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 암기를 3 얻음."
  },
  "herb": {
    "id": "v610-herb",
    "name": "독초 재배",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 1,
    "description": "[사용 시] 지정한 대상에게 독 횟수 2를 부여하고 자신이 독 3 얻음.",
    "specialTarget": "ENEMY"
  },
  "dodge": {
    "id": "v610-dodge",
    "name": "추뢰신법",
    "type": "EVADE",
    "power": 13,
    "effects": [],
    "manaCost": 2,
    "description": "자신에게 공격을 가하는 대상이 독을 보유하고 있다면 이 카드의 위력이 3 증가함.\n자신에게 공격을 가하는 대상이 신속을 보유하고 있다면 이 카드의 위력이 1 증가함.\n[회피 성공 시] 암기 1 얻음.(턴 당 최대 2회)\n[회피 성공 시] 독 1 부여."
  },
  "mist": {
    "id": "v610-mist",
    "name": "독무(毒霧)",
    "type": "GUARD",
    "power": 16,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 자신이 독 위력 3, 독 횟수 2 얻음.\n[피격 시] 자신을 공격한 대상에게 독 위력 1, 독 횟수 2 부여.\n[피격 시] 다음 턴 시작 시 자신을 공격한 대상에게 공격력 감소 1 부여.(턴 당 최대 1회)"
  },
  "rain": {
    "id": "v610-rain",
    "name": "만천화우",
    "type": "AREA_ATTACK",
    "power": 14,
    "effects": [],
    "manaCost": 1,
    "description": "암기의 수치가 5이상이라면 이 카드의 소모 마력이 1 증가함.\n[사용 시] 자신이 보유한 암기의 수치만큼 이 카드의 위력이 증가함.\n[적중 시] 자신이 보유한 암기를 전부 소모하고 대상에게 소모한 암기만큼 독 위력을 부여함.(최대 5)\n[적중 시] 독 횟수 3 부여. 다음 턴 시작 시 마비 1 부여."
  },
  "revenge": {
    "id": "v610-revenge",
    "name": "당가은원(唐家恩怨)",
    "type": "ATTACK",
    "power": 10,
    "effects": [],
    "manaCost": 0,
    "description": "대상이 보유한 원한(怨恨)의 수치만큼 이 카드의 위력이 증가함.\n[적중 시] 독 위력 2, 독 횟수 2 부여.\n[적중 시] 대상이 보유한 원한(怨恨)의 수치만큼 암기를 얻음.",
    "flavor": "\"당가의 은인에게 손을 댄 대가를 치르시게나!\""
  },
  "poison": {
    "id": "v610-poison",
    "name": "무형지독",
    "type": "ATTACK",
    "power": 14,
    "effects": [],
    "manaCost": 4,
    "description": "대상이 보유한 독 위력 5당 이 카드의 위력이 1 증가함.(최대 8)\n[합 승리 시] 대상이 보유한 독 횟수의 절반만큼 독 횟수 증가.(소수점 버림)\n[적중 시] 대상이 보유한 독 위력의 절반만큼 독 위력 증가.(소수점 버림)\n[적중 시] 대상이 보유한 독 횟수보다 독 위력이 높다면 독 횟수 5 추가 부여."
  },
  "red": {
    "id": "v610-red",
    "name": "붉은 붓질",
    "type": "ATTACK",
    "power": 15,
    "effects": [],
    "manaCost": 1,
    "description": "[사용 시] 적색 물감을 5 소모하여 캔버스에 적색을 칠함.\n[적중 시] 화상 2 부여."
  },
  "blue": {
    "id": "v610-blue",
    "name": "푸른 붓질",
    "type": "GUARD",
    "power": 20,
    "effects": [],
    "manaCost": 1,
    "description": "[사용 시] 청색 물감을 5 소모하여 캔버스에 청색을 칠함.\n[사용 시] 보호 2 얻음."
  },
  "yellow": {
    "id": "v610-yellow",
    "name": "노란 붓질",
    "type": "ATTACK",
    "power": 14,
    "effects": [],
    "manaCost": 0,
    "description": "[사용 시] 황색 물감을 5 소모하여 캔버스에 황색을 칠함.\n[합 승리 시] 마력 1 회복.\n[적중 시] 다음 턴 시작 시 신속 1 얻음."
  },
  "random": {
    "id": "v610-random",
    "name": "마구잡이로!",
    "type": "MULTI_ATTACK",
    "power": 15,
    "effects": [],
    "manaCost": 2,
    "hitCount": 3,
    "description": "[사용 시] 보유한 물감 중 수치가 5 이상인 무작위 색상 하나를 캔버스에 칠함.\n1타\n[적중 시] 적색 물감 1 얻음.\n2타\n[적중 시] 청색 물감 1 얻음.\n3타\n[적중 시] 황색 물감 1 얻음."
  },
  "sketch": {
    "id": "v610-sketch",
    "name": "밑그림",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 적색 물감, 청색 물감, 황색 물감을 각각 2 얻음."
  },
  "repaint": {
    "id": "v610-repaint",
    "name": "덧칠하기",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 1,
    "description": "캔버스에 칠해진 색상이 존재해야 사용할 수 있음.\n[사용 시] 캔버스에 마지막으로 칠해진 색상을 제거하고 해당 색상의 물감을 5 얻음.\n[사용 시] 보유한 물감 중 수치가 5 이상인 다른 색상 하나를 선택하여 캔버스에 칠함."
  },
  "splash": {
    "id": "v610-splash",
    "name": "물감 튀기기",
    "type": "EVADE",
    "power": 16,
    "effects": [],
    "manaCost": 1,
    "description": "[회피 성공 시] 무작위 색상의 물감 2 얻음.(턴 당 최대 3회)\n[회피 성공 시] 자신을 공격한 대상에게 다음 턴 시작 시 마비 1 부여.(턴 당 최대 1회)"
  },
  "redRoom": {
    "id": "v610-redRoom",
    "name": "붉은 방",
    "type": "AREA_ATTACK",
    "power": 26,
    "effects": [],
    "manaCost": 4,
    "description": "이 카드는 보호에 의해 피해량이 감소하지 않음.\n[사용 시] 모든 적에게 화상 위력 3, 화상 횟수 3 부여.\n[합 승리 시] 이 카드의 피해량 +30%\n[적중 시] 화상 위력 5, 화상 횟수 3 부여.\n[적중 시] 대상이 보유한 화상을 즉시 1회 발동시킴.",
    "flavor": "\"Ancora! 더, 더 붉게! 아직도 붉지 않은 게 남아있잖아! 그래, 바로 너 말이야!\"\n\"더 야성적으로! 붉게 칠해줄게!\"",
    "freeHand": true
  },
  "blueRoom": {
    "id": "v610-blueRoom",
    "name": "푸른 방",
    "type": "GUARD",
    "power": 20,
    "effects": [],
    "manaCost": 3,
    "description": "[사용 시] 모든 아군에게 보호막 24, 보호 3 부여.\n[사용 시] 다음 턴 시작 시 모든 아군에게 방어력 증가 2 부여.\n[피격 시] 자신을 공격한 대상에게 공격력 감소 2, 횟수 2 부여.(턴 당 최대 1회)",
    "flavor": "\"Shhh... 이곳은 나만의 작은 아틀리에야. 저 소란스러운 세상의 소음 따위가 감히 우리의 푸르름을 침범하게 둘 순 없지!\"",
    "freeHand": true
  },
  "sunflower": {
    "id": "v610-sunflower",
    "name": "해바라기",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 4,
    "description": "[사용 시] 모든 아군의 체력을 각자의 최대 체력의 25%만큼 회복함.\n[사용 시] 모든 아군에게 재생 위력 4, 재생 횟수 2 부여.\n[사용 시] 현재 체력이 최대 체력의 50% 미만인 아군에게 가호 1 추가 부여.",
    "flavor": "\"Splendido! 시들어버린 꽃이라도 상관없어! 내가 다시 피어나는 모습을 그려주면 그만이니까!\"",
    "freeHand": true
  },
  "scream": {
    "id": "v610-scream",
    "name": "절규",
    "type": "AREA_ATTACK",
    "power": 20,
    "effects": [],
    "manaCost": 3,
    "description": "[사용 시] 모든 적에게 사고 분산 2 부여.\n[합 승리 시] 다음 턴 시작 시 모든 적에게 위력 감소 2 부여.\n[적중 시] 다음 턴 시작 시 마비 3, 공격력 감소 2 부여.",
    "flavor": "\"Lo senti? 너도 들리지? 저 하늘이, 저 대지가, 저 바다가 내지르는 처절한 비명이!\"",
    "freeHand": true
  },
  "sunrise": {
    "id": "v610-sunrise",
    "name": "인상, 해돋이",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 3,
    "description": "[사용 시] 모든 아군에게 공격력 증가 2, 피해량 증가 2 부여.\n[사용 시] 모든 아군에게 호흡 위력 5, 호흡 횟수 3 부여.\n[사용 시] 다음 턴 시작 시 모든 아군에게 신속 2 부여.",
    "flavor": "\"Buongiorno! 태양이 떠오를 시간이야! 아직 밤이라고? 그럼 내가 태양을 그려주면 되겠네!\"",
    "freeHand": true
  },
  "memory": {
    "id": "v610-memory",
    "name": "기억의 지속",
    "type": "GUARD",
    "power": 24,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 자신을 제외한 모든 아군에게 보호막 12 부여.\n[피격 시] 다음 턴 시작 시 자신을 공격한 대상에게 속박 3 부여.(턴 당 최대 1회)\n[피격 시] 다음 턴 시작 시 자신을 공격한 대상의 모든 행동 슬롯의 속도 최댓값이 3으로 변경됨.(턴 당 최대 1회)",
    "flavor": "\"Piano, piano... 그렇게 서두르다가는 시간이 녹아내릴 거야! ...아, 벌써 녹아버렸네?\"",
    "freeHand": true
  },
  "star": {
    "id": "v610-star",
    "name": "별이 빛나는 밤",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 모든 아군의 마력을 5 회복함.\n[사용 시] 모든 아군에게 마력 효율 1 부여.\n[사용 시] 다음 턴 시작 시 모든 아군에게 신속 2, 호흡 위력 3, 호흡 횟수 2 부여.",
    "flavor": "\"Meraviglioso! 저 소용돌이치는 별들을 봐! 어때? 역시 밤하늘은 조금 휘저어줘야 제맛이라니까!\"",
    "freeHand": true
  },
  "kiss": {
    "id": "v610-kiss",
    "name": "키스",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 2,
    "description": "[사용 시] 지정한 대상의 체력을 20 회복함.\n[사용 시] 지정한 대상에게 위력 증가 3, 피해량 증가 3 부여.\n[사용 시] 지정한 대상에게 가호 1 부여.\n[사용 시] 다음 턴 시작 시 지정한 대상에게 공격력 증가 2 부여.",
    "flavor": "\"Amore! 사랑이라는 감정을 표현하기엔 이 황금빛조차 너무나도 초라하구나!\"\n\"그러니까 조금 더 가까이 붙어봐! 응? 부끄러워?\"",
    "specialTarget": "ALLY",
    "freeHand": true
  },
  "field": {
    "id": "v610-field",
    "name": "까마귀가 나는 밀밭",
    "type": "SPECIAL",
    "power": 0,
    "effects": [],
    "manaCost": 3,
    "description": "[사용 시] 전장에 '검은 새'를 최대 3개체 소환함.\n[사용 시] 모든 아군에게 신속 1 부여.",
    "flavor": "\"Volate! 날아가렴, 나의 작은 붓자국들아! 저 덧없는 하늘에 너희만의 흔적을 남기고 오렴!\"",
    "freeHand": true
  },
  "guernica": {
    "id": "v610-guernica",
    "name": "게르니카",
    "type": "AREA_ATTACK",
    "power": 19,
    "effects": [],
    "manaCost": 3,
    "description": "[사용 시] 모든 적에게 취약 1 부여.\n[합 승리 시] 이 카드의 피해량 +26%\n[적중 시] 화상 위력 3 부여.\n[적중 시] 출혈 위력 3 부여.\n[적중 시] 다음 턴 시작 시 피해량 감소 4 부여.",
    "flavor": "\"이토록 끔찍하고 추악한 광경이라니.\"\n\"나는 그저 눈앞에 펼쳐진 현실을 그대로 그렸을 뿐인데 말이야.\"",
    "freeHand": true
  },
  "peck": {
    "id": "v610-peck",
    "name": "쪼아먹기",
    "type": "ATTACK",
    "power": 12,
    "effects": [],
    "description": "[적중 시] 출혈 위력 2, 출혈 횟수 1 부여."
  }
};
 const passives={
  "quixote": [
    {
      "id": "quixote-passive-0",
      "name": "초월기동마-로시난테",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "전투 시작 시 로시난테를 얻음.\n로시난테를 보유하고 있는 상태를 기승 상태로 명명함.\n기승 상태에서는 다음과 같은 효과가 적용됨.\n-특정 카드의 위력과 속도가 크게 상승함.\n-키호테와 로시난테의 체력이 합산되어 계산되며, 로시난테의 체력이 우선적으로 감소 및 회복됨.\n-로시난테의 체력이 전부 소모되었다면 로시난테가 사망한 것으로 취급하며, 기승 상태가 해제됨.\n소환물 상태의 로시난테가 보유하고 있던 키워드는 기승 상태에서 효과가 비활성화되며, 그 수치가 변동하지 않음.\n기승 상태가 해제되면 해당 키워드의 효과가 복원됨.\n매 턴 패에 '달리자! 로시난테!' 카드가 들어옴.\n키호테가 기승 상태라면 대신 '가라! 로시난테!' 카드로 변경됨.\n('달리자! 로시난테!', '가라! 로시난테!'는 사용 시 카드 버림 목록으로 가지 않으며, 손패에 둘 중 하나의 카드만 보유하고 있을 수 있음.)"
    },
    {
      "id": "quixote-passive-1",
      "name": "기사도",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "전투 시작 시 모험심을 1 얻음."
    },
    {
      "id": "quixote-passive-2",
      "name": "이상주의",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "자신보다 위력이 높은 카드와 합을 진행하였다면 다음 턴 시작 시 공격력 증가 1을 얻음.\n기승 상태에서 위력이 20 이상인 적의 카드와 '정의의 랜스' 카드가 합을 진행하였다면 해당 카드의 위력이 5 증가함.\n이 합에서 승리하였다면 모험심을 최댓값이 되도록 얻음.",
      "flavor": "\"불가능이라... 그렇다면 더더욱 이 몸이 나서야겠군!\""
    },
    {
      "id": "quixote-passive-3",
      "name": "정정당당한 승부",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "합에서 승리한 공격이 가하는 피해량 +50%\n일방 공격의 피해량 -50%"
    },
    {
      "id": "quixote-passive-4",
      "name": "현명한 조언",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "기승 상태에서 매 턴 로시난테가 현재 손패의 공격 카드 1장을 추천함.\n추천한 카드를 사용하였다면 모험심 1을 얻음.\n추천한 카드가 합에서 승리하였다면 추가로 마력 1을 회복함.",
      "flavor": "\"주인님, 지금이라면 저 공격의 빈틈을 꿰뚫을 수 있습니다.\""
    }
  ],
  "rocinante": [
    {
      "id": "rocinante-passive-0",
      "name": "현명한 동반자",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "턴 시작 시 키호테가 보호 1, 호흡 횟수 1을 얻음.\n턴 종료 시 키호테가 기승 상태가 아니라면 자신의 체력을 4 회복함.\n키호테가 사망하였다면 해당 턴 종료시 함께 사망하며, 이후 전장에 다시 등장하지 않음.",
      "flavor": "\"주인님의 용기는 존경스럽습니다만, 가끔은 제 말도 들어주셨으면 합니다.\""
    },
    {
      "id": "rocinante-passive-1",
      "name": "초월기동마",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "매 턴 자신보다 속도가 낮은 적의 슬롯 중 무작위 슬롯 하나에 '돌진'을 사용함.\n조건을 만족하는 슬롯이 없다면 대신 '가다듬기'를 사용함.\n사망 시, 3턴 뒤 턴 시작 시 키호테의 마력을 3 소모하여 최대 체력으로 전장에 다시 등장함.\n(마력이 부족하다면 소모 가능한 마력을 전부 소모하여 등장함.)"
    },
    {
      "id": "rocinante-passive-2",
      "name": "주인을 위하여",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "자신이 합에서 승리하였다면 키호테가 모험심 1을 얻음."
    }
  ],
  "pavel": [
    {
      "id": "pavel-passive-0",
      "name": "독공(毒功)",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "자신의 공격 카드 적중 시 대상에게 독 1 추가 부여.\n파벨은 독에 의해서 피해를 입지 않으며, 피해량 감소에 의해 가하는 피해량이 감소하지 않음.",
      "flavor": "\"조심하시오, 대협. 소저의 독은 꽤 독하니 말일세.\""
    },
    {
      "id": "pavel-passive-1",
      "name": "사천당가(四川唐家)",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "전투 시작 시 암기를 1 얻음.\n암기를 소모하는 공격 카드 적중 시 소모한 암기당 3의 추가 피해를 입힘.\n턴 종료 시 암기가 최대치이며 손패에 '만천화우'가 존재하지 않는다면 다음 턴 시작 시 손패에 '만천화우'를 생성함.\n(이 효과로 인해 생성됨 카드는 덱에 포함되지 않으며 사용 시 카드 버림 목록으로 가지 않음.)",
      "flavor": "\"사천당문(四川唐門)은 독과 암기를 다루는 것에 능하다.\"\n\"약과 독은 서로 반대에 위치해있으나, 그렇기에 오히려 의술에도 능하며, 직접 독에 맞는 암기를 제조하여 사용하기에 야금술에도 능하다 알려져있다.\""
    },
    {
      "id": "pavel-passive-2",
      "name": "중원제일독문(中原第一毒門)",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "공격 적중 시 자신이 보유한 독을 대상에게 전부 이전함.\n독을 보유한 대상에게 가하는 피해량 +20%\n독 위력이 99이고, 독 횟수가 99인 대상에게 파벨의 공격 적중시 대상에게 500의 고정 피해를 입히고 대상이 보유한 독을 전부 제거함.\n-이 효과로 가해지는 고정 피해는 보호막을 무시함."
    },
    {
      "id": "pavel-passive-3",
      "name": "당가독심(唐家毒心)",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "이번 전투에서 자신에게 긍정적인 효과를 부여한 모든 아군에게 은혜(恩惠)를 부여함.\n은혜(恩惠)를 보유한 아군이 적에게 피격당할 시 해당 적에게 원한(怨恨)을 부여하고, '당가은원(唐家恩怨)'으로 일방 공격함.(턴 당 1회)",
      "flavor": "\"당가는 은혜와 원한을 잊지 않소!\""
    },
    {
      "id": "pavel-passive-4",
      "name": "협객(俠客)",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "턴 시작 시 무작위 아군 한 명이 보유하고 있는 화상, 출혈, 파열 중 무작위 키워드 하나의 위력을 2 감소시키고, 감소시킨 수치만큼 자신이 독을 얻음.\n-이 효과는 은혜(恩惠)를 보유한 대상에게 우선적으로 발동하며, 은혜(恩惠)를 보유한 아군에게 이 효과가 발동하였다면 추가로 체력을 5 회복함.",
      "flavor": "\"독으로 독을 다스린다. 이독제독(以毒制毒)이라 하지.\""
    }
  ],
  "ousia": [
    {
      "id": "ousia-passive-0",
      "name": "묘화실체",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "전투 시작 시 캔버스를 얻음.\n특정 카드 사용 시 해당 카드에 대응하는 색상의 물감을 5 소모하여 캔버스에 해당 색을 칠함.\n-대응하는 물감이 5 미만이라면 색을 칠하지 않으며, 카드의 나머지 효과는 정상적으로 발동함.\n-대응하는 물감이 5 이상이라면 반드시 물감을 소모하여 색을 칠함.\n캔버스에 총 3개의 색이 칠해졌다면 색상의 조합에 따라 작품이 완성됨.\n작품이 완성되었다면 즉시 손패에 해당 작품을 생성하고 캔버스를 초기화함.\n작품 카드는 덱에 포함되지 않으며 사용 시 소멸함.\n작품 카드의 사용으로는 캔버스에 색을 칠할 수 없음.",
      "flavor": "\"Attenzione! 지금부터 이 세상이라는 캔버스 위에 나의 위대한 걸작을 그려내도록 하겠어!\"\n\"응? 그림이 움직이는 게 이상하다고? 그럼 넌 왜 움직이는 건데?\""
    },
    {
      "id": "ousia-passive-1",
      "name": "공감각",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "전투 시작 시 적색 물감, 청색 물감, 황색 물감을 각각 2씩 얻음.\n아군의 공격 적중 시 적색 물감 1 얻음.(턴 당 최대 3회)\n아군 피격 시 청색 물감 1 얻음.(턴 당 최대 3회)\n아군의 합 승리 시 황색 물감 1 얻음.(턴 당 최대 3회)"
    },
    {
      "id": "ousia-passive-2",
      "name": "예술가의 변덕",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "이전에 완성한 작품과 동일한 작품을 연속으로 완성하였다면 사고 분산 3 얻음.\n이전에 완성한 작품과 다른 작품을 완성하였다면 마력 2 회복.",
      "flavor": "\"No, no, no! 이미 완성한 작품을 또 그리라니! 그런 건 예술가가 아니라 복사기한테나 부탁하라고!\""
    },
    {
      "id": "ousia-passive-3",
      "name": "비대칭의 미학",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "턴 시작 시 자신이 보유하고 있는 세 종류의 물감의 수치가 전부 일치하지 않는다면, 공격력 증가 1을 얻음.\n두 종류 이상의 물감의 수치가 일치한다면 이 효과는 발동하지 않음.",
      "flavor": "\"Assurdo! 말도 안돼! 아직도 이 무질서의 미학을 깨닫지 못한거야?\""
    }
  ],
  "bird": [
    {
      "id": "bird-passive-0",
      "name": "물감으로 그려진 생명",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "소환된 다음 턴 종료 시 소멸함."
    },
    {
      "id": "bird-passive-1",
      "name": "검은 날갯짓",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "매 턴 무작위 적에게 '쪼아먹기'를 사용함."
    },
    {
      "id": "bird-passive-2",
      "name": "흩어지는 물감",
      "type": "SPECIAL",
      "power": 0,
      "effects": [],
      "description": "사망하거나 소멸할 시 우시아가 무작위 색상의 물감 1을 얻음."
    }
  ]
};
 const keywords={
  "ROSINANTE": {
    "name": "로시난테",
    "tooltip": "-최댓값 1\n이 키워드는 외부 효과로 제거되지 않음.\n키호테가 이 키워드를 보유하고 있는 상태를 기승 상태로 명명함.\n기승 상태에서는 다음과 같은 효과가 적용됨.\n-모든 행동 슬롯의 속도 4 증가.\n-특정 카드의 위력이 상승함.\n로시난테가 생존해 있으며 키호테가 이 키워드를 보유하고 있지 않다면 로시난테가 독립적인 소환물로서 전투에 참여함."
  },
  "ADVENTUROUS_SPIRIT": {
    "name": "모험심",
    "tooltip": "-최댓값 10\n합을 진행할 때마다 수치 1 증가.\n합에서 승리하였다면 추가로 수치 1 증가.\n자신보다 위력이 높은 카드와 합을 진행하였다면 추가로 1 증가.\n수치에 따라 다음과 같은 효과를 얻음.\n-1~2:효과 없음\n-3~4:공격력 증가 1\n-5~6:공격력 증가 1, 신속 1\n-7~9:공격력 증가 2, 신속 2\n-10:공격력 증가 2, 신속 2, 피해량 증가 2\n특정 카드 사용 시 소모됨.",
    "flavor": "\"위험에 굴하지 않고, 정의를 위해 맞서 싸우는 어느 기사의 마음가짐.\""
  },
  "CONCEALED_NEEDLE": {
    "name": "암기",
    "tooltip": "-최댓값 10\n특정 카드 사용 시 소모됨.\n턴 종료 시 수치가 1 증가함."
  },
  "GRACE": {
    "name": "은혜(恩惠)",
    "tooltip": "-최댓값 1\n턴 시작 시 재생 1 얻음.\n턴 시작 시 현재 체력이 최대 체력의 50% 미만이라면 공격력 증가 1을 추가로 얻음.",
    "flavor": "\"이것으로 말하자면 예로부터 당가에서 전승되어온 비법으로 만든... 에이~ 사양하지 말고 이리 가까이오시게나, 대협!\""
  },
  "GRUDGE": {
    "name": "원한(怨恨)",
    "tooltip": "-최댓값 3\n수치당 받는 피해량 +5%\n수치가 최대치라면 파벨이 사용하는 '당가은원(唐家恩怨)'의 위력이 5 증가하며, 해당 카드 적중 시 원한(怨恨)을 전부 제거함.",
    "flavor": "\"은혜는 두 배로, 원한은 열 배로 갚는다.\""
  },
  "PAINT_RED": {
    "name": "적색 물감",
    "tooltip": "-최댓값 10\n특정 카드 사용 시 소모됨.",
    "flavor": "\"Rosso! 분노와 열정, 그리고 사랑! 전혀 다른 감정들이 같은 색이라니, 이 얼마나 모순적이고 아름다운 일이야!\""
  },
  "PAINT_BLUE": {
    "name": "청색 물감",
    "tooltip": "-최댓값 10\n특정 카드 사용 시 소모됨.",
    "flavor": "\"Blu... 네 슬픔은 참 아름다운 색을 띠고 있구나. 저기, 미안한데 조금만 더 울어줄 수 있을까?\""
  },
  "PAINT_YELLOW": {
    "name": "황색 물감",
    "tooltip": "-최댓값 10\n특정 카드 사용 시 소모됨.",
    "flavor": "\"Giallo! 그래, 바로 그 미소야! 움직이지 마! 그 찬란한 기쁨이 퇴색되기 전에 담아내야 하니까!\""
  },
  "CANVAS": {
    "name": "캔버스",
    "tooltip": "-최댓값 1\n특정 카드의 효과로 캔버스에 색을 추가할 수 있음.\n캔버스에 색이 3개 존재한다면 작품을 완성함.\n완성된 작품에 따라 묘화실체의 효과가 달라짐.\n작품을 실체화하였다면 캔버스에 존재하는 모든 색을 제거함.\n캔버스에 칠해진 색의 수만큼 우시아가 공격력 증가 1을 얻음."
  }
};
 root.CityData={cards,passives,keywords};
 if(typeof module!=="undefined")module.exports=root.CityData;
})(globalThis);
