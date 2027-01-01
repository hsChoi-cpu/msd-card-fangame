# 마법소녀들의 도시 · Claude Code 개발 지침

## 역할과 작업 기준

사용자가 이 게임의 설계자다. 한국어로 소통한다. 설계와 밸런스 논의는 별도 ChatGPT 채팅에서 진행한다. Claude Code는 사용자가 전달한 최신 확정 명세를 현재 로컬 저장소에 구현하고 검증한다. 다른 채팅의 기록을 자동으로 알 수 있다고 가정하지 않는다.

- 새 요청에서 명시한 변경을 우선하고, 명시되지 않은 규칙은 현재 코드와 회귀 테스트로 확인해 유지한다. 이전 버전 보고서나 이 문서의 인계 시점 기록으로 최신 구현을 되돌리지 않는다.
- 기존 전투 규칙이 답을 주는 내용은 그대로 적용한다. 실제 플레이 결과를 바꾸는 미결 사항은 충돌 사례와 권장안을 짧게 정리해 사용자에게 전달한다. 무관한 리팩터링이나 밸런스 보정을 끼워 넣지 않는다.
- 확정 명칭, 카드 문구, 발동 시점, 플레이버 텍스트, 기호와 한자 표기를 보존한다. 새 그림은 사용자가 제공한 자산을 쓴다. 이미지가 없으면 필요한 파일명과 경로를 기록한다.
- 기본 결과물은 로컬 소스 수정과 검증 보고다. ZIP 패키징, 버전 변경, 커밋, 푸시, 배포는 사용자가 요청한 범위에서 한다. main 푸시는 Pages 배포를 유발한다.

## 첫 실행과 작업 보호

1. package.json, package-lock.json, index.html의 버전과 현재 브랜치를 확인한다. Git 저장소라면 git status --short -uall 및 git diff --stat, git diff --cached --stat을 확인한다. 작업 전부터 존재한 변경과 미추적 파일을 기록한다.
2. 인계본 magical_girl_city.zip은 V6.11.0이다. 이 시점의 README.md는 V6.9.0이고, Git main 작업 트리에 수정 파일 25개와 미추적 파일 108개가 있었다. src/reha.ts, src/city.ts, public/assets/keywords/ 및 여러 테스트도 포함된다. 현재 폴더 전체를 기준으로 삼는다. HEAD만 체크아웃하거나 git clean, reset --hard, 일괄 복원, 이전 ZIP 덮어쓰기로 작업물을 잃지 않도록 한다. .git이 없다면 원래 이력 유무를 먼저 확인한다.
3. Node.js 24 권장. 루트에 package.json이 있다. 처음 설치하거나 운영체제·잠금 파일이 달라지면 npm ci를 사용한다. 이 명령은 node_modules를 재생성한다. 첨부본에 포함된 Windows용 모듈, dist, .test-dist는 다른 환경에서 재사용할 필요가 없다.
4. 첫 작업 전 아래 기본 검증을 실행해 기존 실패와 새 회귀를 분리한다. 정보 확인만 요청받으면 게임 소스를 변경하지 않는다.

~~~sh
npm ci
npm test
npm run build
~~~

개발 화면은 npm run dev -- --host 127.0.0.1 로 연다. 터미널에 표시된 URL을 사용한다. 타입만 빠르게 확인하려면 npm run typecheck. 빌드에는 타입 검사가 포함된다. Vite의 상대 base와 public 경로를 유지한다.

## 소스 탐색 지도

| 작업 | 먼저 볼 파일과 지점 |
| --- | --- |
| 진입과 로딩 | index.html, src/main.ts. 전역 등록에 의존하는 모듈의 import 순서에 주의 |
| 전투 모델 | src/types.ts, src/engine.ts의 RaidBattle. startTurn, assignCard, manualTarget, autoAssign, resolveTurn, resolveLinked, dealAttack, endTurn |
| 편성·해금·저장 | src/raid.ts의 bosses, partyLimits, readProgress, recordClear, src/ui.ts의 RAID_SAVE 및 편성 화면 |
| 캐릭터 | src/heroes.ts, src/xenia.ts, src/whitney.ts, src/expansion.ts, src/ts-character.ts |
| 스카디·리퍼 및 소환물 | src/v690-data.ts, src/skadi-reaper.ts, src/summons.ts |
| 키호테·파벨·우시아 | src/v610-data.ts에 정의, src/city.ts에 기승·암기·작품 등 동작 |
| 녹투아 | src/noctua.ts에 정의와 동작. 메리앤 OMEN 고정 편성 |
| 몽트르 | src/montre.ts에 정의와 시간 정지 규칙(예약·취소·순서·해제·최면 자동 행동), src/time-stop-ui.ts에 전용 화면과 연출. 예약 데이터는 u.clock, 해제 뒤 그 턴에 남는 효과는 u.angle·u.voided·u.riposte·u.kinds에 두고 실제 손패는 바꾸지 않는다. 메리앤 OMEN 고정 편성 |
| 라퓌셀 | src/lapucelle.ts에 정의와 동작, src/lapucelle-ui.ts에 검성 활성화와 공간참 연출·외곽광. 이후 보스의 고정 편성으로 쓸 예정이며 그때까지는 훈련에서만 쓴다 |
| 보스 | src/abaddon.ts, src/expansion.ts(에덴), src/abraxas.ts, src/reha.ts, src/marian.ts. 등록은 src/raid.ts |
| 전투 화면 | src/ui.ts, src/battle-playback.ts, styles.css, index.html. 화면 재생과 실제 전투 계산을 분리 |
| 캐릭터별 별도 목록 탭 | src/ui.ts의 galleries. 우시아 '갤러리', 몽트르 '시간 정지', 메리앤 '꿈의 종류'. 여기에 등록하면 전투 정보창, 마법 소녀, 도감에 탭이 함께 생긴다 |
| 툴팁·이미지 | src/keywords.ts, src/references.ts, src/icons.ts, src/idle-sprites.ts, public/assets/ |
| 테스트 | package.json의 test 목록, tests.cjs, scripts/test-*.cjs, scripts/test-*-ui.py, tsconfig.test.json |

브라우저는 Vite로 실행한다. Node 테스트는 tsconfig.test.json의 명시적 include와 scripts/prepare-tests.cjs를 거쳐 .test-dist에서 CommonJS로 실행된다. 새 전투 모듈은 양쪽 등록과 의존 순서를 확인한다. 테스트 파일을 새로 만들어도 자동 실행되지 않는다. package.json의 test에 추가해 실제 실행을 확인한다. tests.js와 tests.cjs를 혼동하지 않는다.

## 전투 변경 시 지킬 경계

- 실제 전투 상태는 전투 인스턴스와 개체별 데이터에 둔다. 공유 카드 정의에 해당 전투의 위력, 소모량, 횟수, 예약 상태를 기록하지 않는다. 난수는 기존 전투 RNG를 사용한다.
- 최초 고정 덱은 캐릭터별 10장. 일반 손패 상한 7장. 생성 카드와 드로우 예외는 각 카드 규칙을 따른다. 행동 슬롯 증가, 추가 드로우, 마력 비용, 소환물 독립 슬롯을 함께 확인한다.
- 합과 일방 공격, 가로채기, 수동 재지정, 자동 지정을 구분한다. 자동 지정은 전투를 시작하지 않는다. 반격은 방어력과 위력 보정을 따르고 첫 발동 후 제거한다. 연속 공격에서 카드당 효과와 타격당 효과를 구분한다.
- 적을 직접 공격하는 별도 버튼(이전의 ◎ 버튼)은 구현하지 않는다. 합과 공격 지정은 아군 슬롯을 적 슬롯으로 끌어다 놓는 방식으로 한다. 행동 불능이거나 지정된 행동이 없는 적은 머리 위에 빈 슬롯을 띄워 같은 방식으로 지정한다.
- 위력·횟수형의 수치만 명시된 부여는 위력 증가로 처리한다. 최초 부여의 누락값과 키워드별 소멸 시점은 기존 처리기를 쓴다. 아이콘은 위력 왼쪽 아래, 횟수 오른쪽 아래, 단일 수치 오른쪽 아래, 최대 1이면 숫자 생략.
- 도발은 공용 키워드 TAUNT 하나를 쓰고 이름은 '도발-부여자의 이름'으로 표시한다. 기본은 다음 턴 예약이며 녹투아의 도발만 부여한 턴에 즉시 적용한다.
- 툴팁 연결은 src/references.ts의 UTF-16 위치, 표시 문자열, 대상 ID를 확인한다. 문구 변경 시 링크도 검증한다. '혼령 병사' 일부를 '혼령' 키워드로 잘못 연결하지 않는다.
- 보스 표시 순번과 배열 인덱스를 구분한다. 인계 당시 OMEN 고정 편성은 아래와 같고 순서 변경은 가능하다.

| 순번 | 보스 | OMEN |
| --- | --- | --- |
| 1 | 아바돈 | 제타, 이본느, 제니아 |
| 2 | 에덴 | 휘트니, 베로니카, 유니온 |
| 3 | 아브락사스 | 티에스, 리퍼, 스카디 |
| 4 | 량아 레하 | 키호테, 파벨, 우시아 |
| 5 | 메리앤 | 녹투아, 몽트르 (2명) |

- 캐릭터는 처음에 모두 미해금이며, 각 보스의 OMEN을 클리어하면 위 표의 고정 편성 캐릭터가 해금된다. 키호테, 파벨, 우시아도 량아 레하 OMEN 클리어로 해금된다.
- CALAMITY는 전용 능력치가 정해질 때까지 OMEN 전투를 그대로 쓰는 임시 구현이며 자유 편성(1~4번 보스 3명, 메리앤 4명)이다. CALAMITY를 클리어하면 다음 보스의 OMEN이 열린다. 전용 능력치를 넣을 때는 해당 보스의 encounters에 CALAMITY를 등록하면 임시 복사를 대신한다.
- 설정의 모든 보스 및 난이도 해금 버튼은 보스와 난이도만 열고 클리어나 캐릭터 보유를 기록하지 않는다.
- 최면으로 진영이 변할 수 있다. b.allies의 구성과 현재 아군은 다를 수 있다. 시전자 기준 friends, opponents, attackTargets와 슬롯·의도 조회 함수를 확인한다. 원래 편성, 현재 진영, 소환자, 생존 여부를 구분한다. 최면 10 고정 후 다음 턴 진입, 2턴 유지, 누적 체력 피해 15% 해제, 소환물 동행, 커튼콜을 회귀 검증한다.
- 메리앤의 수면은 키워드 MARIAN_SLEEP과 행동 불능을 함께 쓴다. u.sleep.own이 참일 때만 수면 해제와 함께 행동 불능을 없애고, 다른 원인의 행동 불능은 남긴다. 꿈은 u.dream에 개체별로 기록한다. 꿈구름은 최대치(10)에 도달하면 어떤 효과로도 줄지 않고 다음 턴 시작의 수면으로만 제거된다. 꿈구름의 체력 피해 감소는 모든 체력 피해가 지나가는 applyDamage에서 처리하므로 체력을 비용으로 지불하는 경로에는 걸지 않는다.
- 라퓌셀의 숨겨진 패시브는 조건을 만족해 활성화되기 전까지 어디에서도(마법 소녀, 도감, 전투 정보) 이름과 효과, 공간참을 보여 주지 않는다. 활성화는 u.saint, 공간참 생성 여부는 u.severed에 두고 u.passives만 바꾼다. 공유 패시브 정의는 바꾸지 않는다. 조건 확인은 모든 전투 이벤트 직후에 하며, 난이도는 RaidBattle의 difficulty로 전달한다(훈련은 없음).
- 라퓌셀의 공격이 적의 체력을 1에서 멈추는 효과는 공격과 반격의 피해(분담 피해 포함)에만 적용한다. 출혈 같은 키워드 피해로는 쓰러뜨릴 수 있다. 긴급 치유는 카드와 패시브의 직접 회복에만 적용하고 재생에는 적용하지 않는다.
- 영원한 꿈에 의한 영구 이탈은 사망이 아니다. RaidBattle.depart가 b.allies와 소환물 목록에서 빼서 b.departed로 옮기며 체력은 그대로 남고 사망 훅은 호출하지 않는다. getUnit으로 이탈자를 찾으면 이름 확인용으로 체력 0인 사본이 돌아온다. 실제 상태는 b.departed에서 읽는다.
- 보호막은 기존 키워드와 파란 체력바를 함께 유지한다. 기승 상태만 로시난테의 체력을 흰색으로 분리하고 독립 소환 시 빨간색으로 표시한다. 소환물 수 증가로 개체를 축소하지 않는다.
- 진행 저장 키는 인계 당시 magical-girls-city:raid-progress:v1이다. 실제 사용자 저장을 초기화하지 않는다. 해금·초기화 검증은 격리한 브라우저 프로필에서 진행한다.

## 검증과 전달

수정한 기능의 정상, 경계, 실패, 턴 경과, 재시작 사례를 검증한다. 반복 가능한 테스트를 추가하고 전체 npm test와 npm run build를 실행한다. 기존 테스트 실패를 숨기기 위해 검증을 삭제하지 않는다. UI나 전투 재생을 바꿨다면 관련 브라우저 테스트도 실행한다.

V6.11 브라우저 회귀는 npm test와 별도다. Python 환경에 playwright와 Chromium이 필요하다. 필요할 때 python -m pip install playwright 및 python -m playwright install chromium으로 준비한다. 기존 실행 파일은 CHROMIUM_PATH로 지정할 수 있다. 빌드 후 터미널 두 개에서 각각 실행한다.

~~~sh
python -m http.server 5018 --bind 127.0.0.1 --directory dist
~~~

~~~sh
python scripts/test-v611-ui.py
~~~

다른 버전의 브라우저 스크립트는 파일별 URL과 포트를 확인한다. 전투 UI는 1280×720, 1440×900, 1920×1080에서 슬롯 조작, 툴팁, 체력바, 소환물 배치 및 재시작을 점검한다.

완료 보고에는 기준 버전, 변경 파일, 실제 동작, 검증 명령과 결과, 미검증 항목, 사용자 판단이 필요한 차이를 포함한다. 새 버전이 확정되면 관련 버전 표기와 문서를 일치시킨다. 패치 ZIP 요청 시 작업 시작 직전과 비교한 변경·신규 파일만 루트 상대 경로로 담고 삭제·이동은 별도 안내한다. .git, node_modules, dist, .test-dist, 개인 설정은 제외한다.

### 설계 채팅으로 돌려줄 요약

- 적용 버전과 작업명
- 명세에서 달라진 동작과 이유
- 다른 캐릭터·보스와 상호작용하는 규칙
- 검증 결과와 재현 가능한 남은 문제
- 다음 설계에서 결정할 항목
