# 리오 Live2D 스타일 리깅 테스트

`index.html` 하나로 돌아가는 테스트 페이지입니다. 외부 라이브러리 없이 HTML5 Canvas만 씁니다.
`parts/` 폴더의 투명 PNG 10장을 불러와 계층으로 연결하고 움직입니다.

## 실행

- `index.html` 을 브라우저(Chrome, Edge)로 더블클릭해서 열면 됩니다.
- 주소 뒤에 붙일 수 있는 옵션
  - `?auto` 마우스 없이 시선이 자동으로 움직임
  - `?pivots` 피벗 위치 표시
  - `?parts=폴더이름` 다른 파츠 폴더 쓰기

## 파츠와 계층

그리는 순서(뒤→앞): back_hair, hat_back, body, head, pupil, eyelid, front_hair, hat_front, arm, lantern

- body → head → (back_hair, pupil, eyelid, front_hair, hat_back, hat_front)
- body → arm → lantern

pupil, eyelid, front_hair 는 head.png 와 같은 크기 캔버스라 위치 0,0 에 겹칩니다.
arm.png 는 body.png 와 같은 크기 캔버스입니다.

## 파츠 출처

`art/rio-canva` 의 Canva AI 그림을 `tools/art/cut_rio_parts.py` 로 잘라 만들었습니다.
- back_hair, lantern: Canva 부위별 그림 그대로
- hat_front, hat_back: 모자 그림을 챙 윗면 경계선에서 나눔. 아래쪽(안쪽과 챙 테두리)은 머리 뒤, 위쪽(꼭대기, 띠, 챙 윗면)은 머리 앞
- head, front_hair, pupil: 얼굴(눈 뜸) 그림을 색으로 나눠서 잘라냄 (가려지던 이마와 눈 흰자는 채움)
- eyelid: 얼굴(눈 감음) 그림의 눈 부분을 옮겨 붙임
- body, arm: 몸 그림에서 오른쪽 팔을 잘라냄

파츠 PNG를 바꾸면 페이지는 그대로 새 그림을 씁니다. 위치가 어긋나면 오른쪽 패널에서 맞추고
"현재 설정을 JSON으로 보기" 값을 `index.html` 의 CONFIG 에 옮기면 됩니다.

## 적 몬스터 (`monsters.html`)

`monsters.html` 을 더블클릭하면 적 4종(이슬 젤리, 도깨비불, 심술 버섯, 수문장 돌거북)이 같은 방식으로 움직입니다.
파츠는 `parts/monsters/` 에 있고, 원화와 프롬프트는 `art/monsters-canva/README.md` 에 있습니다.

- 젤리: 눌렸다 튀는 탄성, 머리 물방울 스프링
- 도깨비불: 둥실 떠다니기, 일렁임, 불꽃 조각 깜빡임, 빛 번짐
- 버섯: 뒤뚱 걸음, 갓 스프링
- 돌거북: 숨쉬기, 머리 끄덕임
- 오른쪽 패널: 스프링/감쇠, 몬스터별 크기·움직임·속도, "맞는 모습"(뒤로 밀리며 하얗게 번쩍), "전부 맞기"
- `?parts=폴더이름` 로 다른 파츠 폴더를 쓸 수 있고, 그림이 없으면 자리 표시와 안내만 뜹니다.
