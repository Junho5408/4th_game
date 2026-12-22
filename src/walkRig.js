// tools/art/make_walk.py 가 만든 파일. 고치지 말고 스크립트를 다시 실행하세요.
// 그림 픽셀 단위. hip/knee/ankle: 관절 높이, legX: 두 다리의 가로 위치
export const WALK_DENSITY = 4;
export const WALK_RIG = {
  down: {"w": 152, "h": 264, "hip": 185, "knee": 220, "ankle": 252, "legX": [64.0, 88.0]},
  up: {"w": 139, "h": 264, "hip": 185, "knee": 220, "ankle": 252, "legX": [57.5, 77.0]},
  side: {"w": 143, "h": 264, "hip": 185, "knee": 220, "ankle": 252, "legX": [75.0, 75.0]},
};
