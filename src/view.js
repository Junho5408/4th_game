// 화면 크기와 해상도.
// 게임 좌표는 960x640 그대로 쓰고, 실제 캔버스는 RES 배(1920x1280)로 그린다.
// 각 장면의 카메라를 RES 배로 확대해서 좌표는 그대로 두고 그림만 선명하게 만든다.
// (예전에는 960x640 으로 그린 뒤 창 크기만큼 늘려서 고화질 그림이 뭉개졌다.)
import Phaser from 'phaser';

export const VIEW_W = 960;
export const VIEW_H = 640;
export const RES = 2;
// 필드(World)는 카메라를 더 가까이: 캐릭터가 크게 보이도록
export const MAP_ZOOM = 1.5;

// 모든 장면에 자동으로 붙는 플러그인: 카메라 확대 + 화면 가운데 맞추기.
// 장면에 viewZoom 값을 두면 그만큼 더 확대한다 (World).
// World 처럼 카메라가 주인공을 따라가는 장면은 따라가기가 위치를 다시 정한다.
export class ViewPlugin extends Phaser.Plugins.ScenePlugin {
  boot() {
    this.systems.events.on('create', () => {
      const cam = this.systems.cameras.main;
      cam.setZoom(RES * (this.scene.viewZoom || 1));
      if (!cam._follow) cam.centerOn(VIEW_W / 2, VIEW_H / 2);
    });
  }
}
