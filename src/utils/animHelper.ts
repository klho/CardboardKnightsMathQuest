import type Phaser from 'phaser';

interface AnimMeta {
  origin: [number, number];
  cycleSeconds?: number;
  strideHeights?: number;
  durationSeconds?: number;
}

export function getAnimMeta(scene: Phaser.Scene, animKey: string): AnimMeta {
  const raw = scene.cache.json.get(`${animKey}__anims`) as
    | {
        origin?: [number, number];
        cycleSeconds?: number;
        strideHeights?: number;
        durationSeconds?: number;
      }
    | undefined;
  return {
    origin: Array.isArray(raw?.origin) && raw.origin.length === 2 ? raw.origin : [0.5, 0.92],
    cycleSeconds: raw?.cycleSeconds,
    strideHeights: raw?.strideHeights,
    durationSeconds: raw?.durationSeconds,
  };
}

function playPackedAnim(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Sprite,
  animKey: string,
  ignoreIfPlaying = true,
  timeScale = 1,
): AnimMeta {
  const meta = getAnimMeta(scene, animKey);
  if (scene.anims.exists(animKey)) {
    sprite.setOrigin(meta.origin[0], meta.origin[1]);
    sprite.anims.timeScale = timeScale;
    sprite.play(animKey, ignoreIfPlaying);
  }
  return meta;
}

export function createPackedSprite(
  scene: Phaser.Scene,
  x: number,
  y: number,
  animKey: string,
  fallbackTexture: string,
): Phaser.GameObjects.Sprite {
  const firstFrameKey = `${animKey}__f000`;
  const hasAnim = scene.textures.exists(firstFrameKey) && scene.anims.exists(animKey);
  const sprite = scene.add.sprite(x, y, hasAnim ? firstFrameKey : fallbackTexture);
  if (hasAnim) {
    playPackedAnim(scene, sprite, animKey, false, 1);
  } else {
    sprite.setOrigin(0.5, 1.0);
  }
  return sprite;
}
