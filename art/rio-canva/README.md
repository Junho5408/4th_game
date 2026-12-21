# 리오 원화 (Canva AI 생성)

전투용 Live2D 스타일 리오를 만들기 위한 원화와 부위별 이미지입니다.
박준호님의 Canva 계정(Canva AI)으로 생성했고, 배경은 Canva 배경 지우기로 투명하게 만들었습니다.
게임 빌드에는 아직 들어가지 않습니다 (`public/` 밖에 둠).

| 파일 | 내용 | Canva 미디어 ID (투명 배경본) |
|---|---|---|
| base_full.png | 정면 전신 원화 (기준) | MAHeVQmtrTE (원본 MAHeVdwGUc0) |
| hat.png | 모자 | MAHeVXuN3bw |
| face_open.png | 얼굴 + 앞머리, 눈 뜸 | MAHeVYC3ZC0 |
| face_closed.png | 얼굴 + 앞머리, 눈 감음 (깜빡임용) | MAHeVaEfwG8 |
| hair_back.png | 뒷머리 | MAHeVR0xjVo |
| body.png | 목 아래 몸 (망토, 원피스, 다리) | MAHeVVako7Q |
| lantern.png | 등불 | MAHeVZA43Gs |
| _sheet.png | 한눈에 보는 시트 | |

## 기준 원화 프롬프트

```
2D game character illustration, cute anime witch girl wearing a pointed purple witch hat with a small star ornament, long brown hair, emerald green cloak over a cream dress, holding a glowing golden lantern in one hand.
Live2D model sheet style, straight front view, symmetrical standing pose, arms slightly away from the body, neutral gentle smile, clean crisp dark-brown lineart, soft cel shading, high quality mobile game art.
Isolated on a solid pure white background, no background elements, no text, no watermark, full body.
```

## 부위별 프롬프트 (기준 원화를 참고 이미지로 넣음)

공통 끝부분: `same art style, clean crisp dark-brown lineart, soft cel shading. Isolated on a solid pure white background, no text, no watermark.`

- 모자: `Using the reference character, draw ONLY her purple witch hat with the gold star ornament and purple band, by itself, front view ... No head, no hair, no body.`
- 얼굴(눈 뜸): `... draw ONLY her face and head (face, front bangs and the hair framing the face), without the hat, front view, eyes open, neutral gentle smile ... No body below the neck.`
- 얼굴(눈 감음): 위와 같고 `with both eyes gently closed as in a blink, soft smile`
- 뒷머리: `... draw ONLY her long brown back hair as seen from the front (the hair mass that hangs behind her head and shoulders), by itself, with no face, no hat, no body`
- 몸: `... draw ONLY her body from the neck down: emerald green cloak, cream dress, arms, black stockings and boots, standing front view, symmetrical pose, arms slightly away from the body, empty hands, no head, no hair, no hat, no lantern.`
- 등불: `... draw ONLY her ornate golden lantern with a warm glowing light inside, hanging from its ring handle, by itself, front view ... No hand, no character.`

## 주의

부위별 이미지는 따로 생성해서 크기와 위치가 기준 원화와 정확히 맞지 않습니다.
게임에 넣을 때는 기준 원화에 맞춰 크기와 위치를 맞춰야 합니다.
